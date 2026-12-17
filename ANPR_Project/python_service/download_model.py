from pathlib import Path
import shutil
from huggingface_hub import hf_hub_download

ROOT = Path(__file__).resolve().parent
MODEL_DIR = ROOT / "models"
MODEL_DIR.mkdir(parents=True, exist_ok=True)
DESTINATION = MODEL_DIR / "best.pt"

if DESTINATION.exists() and DESTINATION.stat().st_size > 1_000_000:
    print(f"Model already exists: {DESTINATION}")
else:
    print("Downloading YOLOv8 license-plate detector weights...")
    downloaded = hf_hub_download(
        repo_id="66777yui/yolov8-license-plate-detection",
        filename="best.pt"
    )
    shutil.copy2(downloaded, DESTINATION)
    print(f"Model saved to: {DESTINATION}")
