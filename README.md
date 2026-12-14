# BananaLens

BananaLens estimates banana ripeness from a photo. It pairs an EfficientNet-B0 classifier with Grad-CAM visualizations in a responsive web application.

**Live website:** [banana.saburo.biz.id](https://banana.saburo.biz.id/)

## Features

- Classifies images as unripe, half-ripe, ripe, or overripe.
- Accepts JPEG, PNG, and WebP uploads, and can capture a photo from a device camera.
- Shows per-class confidence scores and a Grad-CAM heatmap.
- Provides model evaluation charts and downloadable PNG and JSON reports.
- Runs inference on CPU; the website includes an interactive Three.js landing-page scene.

## Technology

- **Frontend:** React, TypeScript, Vite, Tailwind CSS, Motion, Three.js, and React Three Fiber.
- **Backend:** FastAPI, PyTorch, torchvision, Pillow, and NumPy.
- **Model:** fine-tuned EfficientNet-B0, initialized from `torchvision.models.EfficientNet_B0_Weights.DEFAULT` (`IMAGENET1K_V1`), 224 × 224 input, four ripeness classes. See the [official Torchvision weights documentation](https://docs.pytorch.org/vision/main/models/generated/torchvision.models.efficientnet_b0.html).
- **Deployment:** Docker Compose or systemd with Nginx as a reverse proxy.

## Model evaluation

The supplied BananaID experiment results report performance on a final test set of 296 images. These are the recorded experiment results, not a new independent evaluation.

The training run initialized from Torchvision's `IMAGENET1K_V1` weights and fine-tuned on BananaID. The trained checkpoint is not included in this repository: Torchvision says pretrained weights may have terms derived from their training datasets, while the ImageNet access agreement we reviewed does not explicitly settle redistribution of fine-tuned checkpoint weights. Obtain a separately authorized checkpoint and place it at `backend/model/banana_model.pth` before starting the API.

| Metric | Result |
| --- | ---: |
| Accuracy | 88.18% (261 / 296) |
| Macro precision | 89.30% |
| Macro recall | 87.52% |
| Macro F1 | 88.01% |

| Class | Precision | Recall | F1 | Test images |
| --- | ---: | ---: | ---: | ---: |
| Unripe | 88.71% | 91.67% | 90.16% | 60 |
| Half-ripe | 88.57% | 86.11% | 87.32% | 72 |
| Ripe | 83.64% | 95.83% | 89.32% | 96 |
| Overripe | 96.30% | 76.47% | 85.25% | 68 |

The model predicts one of the four classes for every image; it has not been evaluated to reject non-banana images. Confidence is a model score, not a guarantee that a prediction is correct. Grad-CAM highlights influential image regions and is not object detection.

## Run locally

Requirements: Python 3.12 or newer and Node.js 22 or newer.

Start the API in one terminal:

```bash
cd backend
python -m venv .venv
# Activate the virtual environment before continuing.
python -m pip install --upgrade pip
pip install torch torchvision --index-url https://download.pytorch.org/whl/cpu
pip install -r requirements-prod.txt
uvicorn app.main:app --port 8000
```

Before starting the API, place an authorized `banana_model.pth` at `backend/model/banana_model.pth`. The expected checksum is recorded in `backend/model/banana_model.pth.sha256`.

Start the frontend in a second terminal:

```bash
cd frontend
npm ci
npm run dev
```

Open [http://localhost:5173](http://localhost:5173). Vite proxies `/api` requests to the local API. The interactive API documentation is at [http://localhost:8000/api/docs](http://localhost:8000/api/docs).

To build the frontend for the API server, run `npm run build` from `frontend/`. The build creates `frontend/dist`; FastAPI serves it when frontend serving is enabled.

## Deployment

For Docker, place an authorized checkpoint at `backend/model/banana_model.pth`, copy `deploy/bananalens.env.example` to `deploy/bananalens.env`, then run:

```bash
docker compose up -d --build
```

The Compose service mounts the checkpoint read-only instead of copying it into the image. It binds the service to localhost. Put a TLS-enabled reverse proxy in front of it for public access; HTTPS is required for browser camera access. See [DEPLOYMENT.md](DEPLOYMENT.md) and the generic examples in `deploy/` for systemd and Nginx.

## Dataset attribution and project licensing

The supplied model metadata identifies BananaID as the training dataset. The checkpoint is a model trained from that dataset; the original dataset images are not included here.

BananaID: Siti Mutrofin, Chastine Fatichah, Anny Yuniarti, and Eko Setiawan (2025), *An image dataset of banana varieties and ripeness stages in Indonesia designed for classification*, Mendeley Data, Version 1, [DOI: 10.17632/h6n5srjjyw.1](https://doi.org/10.17632/h6n5srjjyw.1). The dataset is published under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).

Font and icon notices, including the font license text, are in [third-party-assets.txt](frontend/public/licenses/third-party-assets.txt); the frontend build copies this notice to `/licenses/third-party-assets.txt`. This repository does not assign a reuse license to the BananaLens source code or checkpoint.
