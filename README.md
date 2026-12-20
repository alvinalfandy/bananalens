# BananaLens

BananaLens is a computer vision application that detects bananas and estimates their ripeness from photographs or a live camera feed.

[Live Demo](https://banana.saburo.biz.id/) · [Scanner](https://banana.saburo.biz.id/scanner) · [Model Evaluation](https://banana.saburo.biz.id/evaluasi)

## Features

- Real-time banana detection with bounding boxes.
- Image uploads and mobile camera support.
- Automatic object and image quality validation.
- Four-stage ripeness classification.
- Interactive Grad-CAM visualization with zoom and opacity controls.
- Local scan history with optional storage.
- Downloadable PDF and PNG analysis reports.
- Interactive 3D ripeness visualization.
- Model evaluation charts and confusion matrix.

## Architecture

| Component | Technology |
| --- | --- |
| Frontend | React, TypeScript, Vite, Tailwind CSS |
| Animation | Motion, Three.js, React Three Fiber |
| Backend | FastAPI, Python |
| Object Detection | EfficientDet-Lite0 INT8 |
| Classification | EfficientNet-B0 |
| Deep Learning | PyTorch, torchvision |
| Explainability | Grad-CAM |
| Local Storage | IndexedDB |

## Inference Pipeline

1. Capture or upload an image.
2. Detect the banana and validate image quality.
3. Preprocess the image for classification.
4. Predict ripeness using EfficientNet-B0.
5. Generate a Grad-CAM heatmap.
6. Display the prediction and class probabilities.

## Model Performance

EfficientNet-B0 was initialized with Torchvision
`IMAGENET1K_V1` weights and fine-tuned on BananaID.

The dataset contains 1,960 original images.

| Dataset split | Images |
| --- | ---: |
| Training | 1,372 |
| Validation | 292 |
| Testing | 296 |

### Test Results

| Metric | Score |
| --- | ---: |
| Accuracy | 88.18% |
| Macro Precision | 89.30% |
| Macro Recall | 87.52% |
| Macro F1 | 88.01% |

### Classification Report

| Class | Precision | Recall | F1 | Support |
| --- | ---: | ---: | ---: | ---: |
| Unripe | 88.71% | 91.67% | 90.16% | 60 |
| Half-ripe | 88.57% | 86.11% | 87.32% | 72 |
| Ripe | 83.64% | 95.83% | 89.32% | 96 |
| Overripe | 96.30% | 76.47% | 85.25% | 68 |

These metrics describe the classification model evaluated on
296 held-out images. The complete detection and classification
pipeline has not been benchmarked on a separate test set.

## Getting Started

### Requirements

- Python 3.12
- Node.js 22
- npm

### Clone Repository

```bash
git clone https://github.com/alvinalfandy/bananalens.git
cd bananalens
```

### Backend

```bash
cd backend
python -m venv .venv
```

Activate the virtual environment.

Windows:

```cmd
.venv\Scripts\activate
```

Linux / macOS:

```bash
source .venv/bin/activate
```

Install dependencies and download the detector.

```bash
python -m pip install --upgrade pip
pip install torch torchvision --index-url https://download.pytorch.org/whl/cpu
pip install -r requirements-prod.txt
python fetch_detector.py
```

The fine-tuned classification checkpoint is distributed separately.
Place an authorized checkpoint at:

```text
backend/model/banana_model.pth
```

The expected checksum is available in
`backend/model/banana_model.pth.sha256`.

Start the API.

```bash
uvicorn app.main:app --port 8000
```

### Frontend

Open a second terminal.

```bash
cd frontend
npm ci
npm run dev
```

Open http://localhost:5173.

### Production Build

```bash
npm run build
```

The production assets are generated in `frontend/dist`.

Camera access requires HTTPS or localhost.

## API

| Method | Endpoint | Description |
| --- | --- | --- |
| GET | `/api/health` | Service and model status |
| POST | `/api/predict` | Ripeness classification |
| POST | `/api/gradcam` | Prediction heatmap |

## Dataset

BananaID — An image dataset of banana varieties and ripeness
stages in Indonesia designed for classification.

Siti Mutrofin, Chastine Fatichah, Anny Yuniarti,
and Eko Setiawan (2025). Mendeley Data, Version 1.

- [Dataset DOI](https://doi.org/10.17632/h6n5srjjyw.1)
- [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)

## Licensing

Original dataset images and trained classification weights are
excluded from this repository.

Pretrained model references are available in the
[Torchvision documentation](https://docs.pytorch.org/vision/main/models/generated/torchvision.models.efficientnet_b0.html).

Third-party notices are available in
[frontend/public/licenses](frontend/public/licenses/).

No separate reuse license is granted for the application source
code or trained checkpoint.