# ANPR – Automated Number Plate Recognition

A beginner-friendly full-stack ANPR demo:
- Frontend: HTML, CSS, JavaScript
- Backend: Node.js + Express
- Computer vision: Python + YOLOv8 + OpenCV + EasyOCR
- Model: community YOLOv8n license-plate detector downloaded from Hugging Face

> Important: This is an academic demonstration, not a production tolling/parking system. Test results on Indian registration plates before claiming accuracy. OCR output can be wrong; always verify it manually.

## 1. Requirements

Install:
- Git
- Node.js 18 or newer
- Python 3.10 or 3.11
- Visual Studio Code

Internet is needed for Python packages, OCR language files, and the model weights.

## 2. Open project

Extract the ZIP, open the `ANPR_Project` folder in VS Code.

Open a terminal in VS Code:
```powershell
cd ANPR_Project
```

## 3. Set up Python service (Terminal 1)

```powershell
cd python_service
python -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install --upgrade pip
pip install -r requirements.txt
python download_model.py
```

If PowerShell blocks activation, run this once in that terminal:
```powershell
Set-ExecutionPolicy -Scope Process -ExecutionPolicy Bypass
.\.venv\Scripts\Activate.ps1
```

The model script downloads `best.pt` from the Hugging Face repository `66777yui/yolov8-license-plate-detection` into `python_service/models/best.pt`.

Start Python service:
```powershell
uvicorn app:app --host 127.0.0.1 --port 8000
```
Leave this terminal running. The first EasyOCR run may download its OCR model files.

## 4. Set up Node website (Terminal 2)

Open a second VS Code terminal at the project root:
```powershell
cd ANPR_Project
npm install
npm start
```

Open:
http://localhost:5000

Upload a JPG, JPEG, or PNG vehicle image and click **Recognize plate**.

## 5. Git commands

Create your own empty repository on GitHub. Do not upload model weights, virtual environments, or uploaded images.

At the project root:
```powershell
git init
git add .
git commit -m "Initial ANPR project"
git branch -M main
git remote add origin https://github.com/YOUR-USERNAME/YOUR-REPOSITORY.git
git push -u origin main
```
Replace the remote URL with your own GitHub repository URL.

To download your project on another computer:
```powershell
git clone https://github.com/YOUR-USERNAME/YOUR-REPOSITORY.git
cd YOUR-REPOSITORY
```
Then repeat the Python and Node setup steps. The model is downloaded locally using `python download_model.py`.

## 6. Project structure

```text
ANPR_Project/
├── public/
│   ├── index.html
│   ├── styles.css
│   └── app.js
├── python_service/
│   ├── app.py
│   ├── download_model.py
│   ├── requirements.txt
│   └── models/             # created when model downloads
├── .gitignore
├── package.json
└── README.md
```

## 7. Pipeline

1. Browser sends the uploaded image to Node/Express.
2. Node forwards it to the Python FastAPI service.
3. YOLO detects number-plate bounding boxes.
4. OpenCV crops and enhances each detected plate (denoising, CLAHE, adaptive threshold).
5. EasyOCR reads text from original/enhanced/binary versions.
6. Python returns plate text, confidence scores, and annotated image.
7. Browser displays the results.

## 8. Troubleshooting

- **Model missing:** In `python_service`, activate `.venv` and run `python download_model.py`.
- **Python service unavailable:** Check Terminal 1 is running on port 8000.
- **Node service unavailable:** Check Terminal 2 and open `http://localhost:5000`.
- **PyTorch installation trouble on Windows:** Follow the official PyTorch install selector for your CPU/CUDA configuration, then reinstall EasyOCR/Ultralytics if needed.
- **No plate found:** Try a sharp, front-facing image with a large visible plate and good lighting.
- **Incorrect OCR:** This is expected with blur, glare, angled plates, unusual fonts, or a detector/OCR model not adapted to Indian plates. Try another image and manually verify output.

## 9. Training / fine-tuning

This starter project uses an existing detector; it does not train a new model automatically. Fine-tuning is optional and requires a properly annotated YOLO-format dataset with full vehicle images and plate bounding boxes. A dataset of cropped plates alone cannot train the detector to find plates in full vehicle images.

## 10. Academic note

Report the dataset/model source, hardware, test images, number of successful detections, OCR exact-match results, and limitations. Do not invent accuracy numbers. The included confidence scores are model confidence values, not a validated system accuracy metric.

## Model source and license

Model repository: https://huggingface.co/66777yui/yolov8-license-plate-detection
Check the model repository and the licenses of all dependencies before redistribution or commercial use.
