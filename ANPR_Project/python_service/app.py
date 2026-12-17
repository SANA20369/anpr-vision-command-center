from pathlib import Path
import base64
import re

import cv2
import easyocr
import numpy as np
from fastapi import FastAPI, File, HTTPException, UploadFile
from ultralytics import YOLO

BASE_DIR = Path(__file__).resolve().parent
MODEL_PATH = BASE_DIR / "models" / "best.pt"

app = FastAPI(title="ANPR Python Recognition Service")

detector = None
reader = None

INDIAN_PLATE_REGEX = re.compile(r"^[A-Z]{2}[0-9]{1,2}[A-Z]{1,3}[0-9]{4}$")
DICT_CHAR_TO_INT = {
    "O": "0", "Q": "0", "D": "0",
    "I": "1", "L": "1",
    "Z": "2",
    "E": "3",
    "A": "4",
    "S": "5",
    "G": "6",
    "T": "7",
    "B": "8",
}
DICT_INT_TO_CHAR = {
    "0": "O",
    "1": "I",
    "2": "Z",
    "3": "E",
    "4": "A",
    "5": "S",
    "6": "G",
    "8": "B",
}


def load_models():
    global detector, reader
    if detector is None:
        if not MODEL_PATH.exists():
            raise RuntimeError(
                f"Model file not found at {MODEL_PATH}. Run: python download_model.py"
            )
        detector = YOLO(str(MODEL_PATH))
    if reader is None:
        # CPU mode is selected for broad compatibility.
        reader = easyocr.Reader(["en"], gpu=False)


def to_base64(image):
    ok, encoded = cv2.imencode(".jpg", image)
    if not ok:
        raise RuntimeError("Could not encode processed image.")
    return base64.b64encode(encoded.tobytes()).decode("utf-8")


def enhance_plate(plate):
    gray = cv2.cvtColor(plate, cv2.COLOR_BGR2GRAY)
    denoised = cv2.bilateralFilter(gray, 9, 50, 50)
    clahe = cv2.createCLAHE(clipLimit=2.0, tileGridSize=(8, 8))
    contrast = clahe.apply(denoised)
    binary = cv2.adaptiveThreshold(
        contrast, 255, cv2.ADAPTIVE_THRESH_GAUSSIAN_C,
        cv2.THRESH_BINARY, 31, 11
    )
    return contrast, binary


def clean_indian_plate(raw_text: str) -> str:
    cleaned = re.sub(r"[^A-Z0-9]", "", raw_text.upper())
    if cleaned.startswith("IND") and len(cleaned) > 7:
        cleaned = cleaned[3:]
    if INDIAN_PLATE_REGEX.fullmatch(cleaned):
        return cleaned
    if len(cleaned) in (9, 10):
        chars = list(cleaned)
        for i in (0, 1):
            chars[i] = DICT_INT_TO_CHAR.get(chars[i], chars[i])
        chars[2] = DICT_CHAR_TO_INT.get(chars[2], chars[2])
        for i in range(len(chars) - 4, len(chars)):
            chars[i] = DICT_CHAR_TO_INT.get(chars[i], chars[i])
        return "".join(chars)
    return cleaned


def read_plate(plate, enhanced, binary):
    candidates = []
    allowlist = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789"
    for candidate_image in (plate, enhanced, binary):
        try:
            ocr_results = reader.readtext(
                candidate_image, detail=1, paragraph=False, allowlist=allowlist
            )
        except Exception:
            continue
        for result in ocr_results:
            raw_text = result[1]
            confidence = float(result[2])
            cleaned = clean_indian_plate(raw_text)
            if cleaned:
                is_valid = bool(INDIAN_PLATE_REGEX.fullmatch(cleaned))
                candidates.append((cleaned, confidence, is_valid))
    if not candidates:
        return "Not recognized", 0.0
    best = max(candidates, key=lambda item: (item[2], item[1]))
    return best[0], best[1]


@app.get("/health")
def health():
    return {"status": "ok", "service": "python-anpr"}


@app.post("/recognize")
async def recognize(file: UploadFile = File(...)):
    if file.content_type not in ("image/jpeg", "image/png", "image/jpg"):
        raise HTTPException(status_code=400, detail="Only JPG and PNG files are supported.")

    raw = await file.read()
    if not raw:
        raise HTTPException(status_code=400, detail="Uploaded image is empty.")
    if len(raw) > 10 * 1024 * 1024:
        raise HTTPException(status_code=413, detail="Image exceeds 10 MB.")

    np_buffer = np.frombuffer(raw, dtype=np.uint8)
    image = cv2.imdecode(np_buffer, cv2.IMREAD_COLOR)
    if image is None:
        raise HTTPException(status_code=400, detail="Could not decode this image.")

    try:
        load_models()
        predictions = detector.predict(image, conf=0.25, imgsz=640, verbose=False)
    except Exception as exc:
        raise HTTPException(status_code=500, detail=str(exc))

    annotated = image.copy()
    output_plates = []
    height, width = image.shape[:2]

    for prediction in predictions:
        if prediction.boxes is None:
            continue
        for box in prediction.boxes:
            x1, y1, x2, y2 = [int(v) for v in box.xyxy[0].tolist()]
            x1, y1 = max(0, x1), max(0, y1)
            x2, y2 = min(width, x2), min(height, y2)
            if x2 <= x1 or y2 <= y1:
                continue

            crop = image[y1:y2, x1:x2]
            if crop.size == 0:
                continue

            scale = max(1, min(3, 160 // max(1, crop.shape[0])))
            if scale > 1:
                crop = cv2.resize(
                    crop, None, fx=scale, fy=scale,
                    interpolation=cv2.INTER_CUBIC
                )

            enhanced, binary = enhance_plate(crop)
            text, ocr_conf = read_plate(crop, enhanced, binary)
            det_conf = float(box.conf[0])

            cv2.rectangle(annotated, (x1, y1), (x2, y2), (40, 220, 90), 2)
            label = text if text != "Not recognized" else "Plate"
            cv2.putText(
                annotated, label, (x1, max(22, y1 - 8)),
                cv2.FONT_HERSHEY_SIMPLEX, 0.65, (40, 220, 90), 2
            )

            output_plates.append({
                "text": text,
                "detection_confidence": round(det_conf, 4),
                "ocr_confidence": round(ocr_conf, 4),
                "crop_image": to_base64(crop),
                "enhanced_image": to_base64(enhanced),
                "segmented_image": to_base64(binary),
            })

    return {
        "total_plates": len(output_plates),
        "plates": output_plates,
        "annotated_image": to_base64(annotated),
    }