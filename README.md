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
- **Model:** fine-tuned EfficientNet-B0, 224 × 224 input, four ripeness classes.
- **Deployment:** Docker Compose or systemd with Nginx as a reverse proxy.

## Model evaluation

The supplied BananaID experiment results report performance on a final test set of 296 images. These are the recorded experiment results, not a new independent evaluation.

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

Start the frontend in a second terminal:

```bash
cd frontend
npm ci
npm run dev
```

Open [http://localhost:5173](http://localhost:5173). Vite proxies `/api` requests to the local API. The interactive API documentation is at [http://localhost:8000/api/docs](http://localhost:8000/api/docs).

To build the frontend for the API server, run `npm run build` from `frontend/`. The build creates `frontend/dist`; FastAPI serves it when frontend serving is enabled.

## Deployment

For Docker, copy `deploy/bananalens.env.example` to `deploy/bananalens.env`, then run:

```bash
docker compose up -d --build
```

The compose file binds the service to localhost. Put a TLS-enabled reverse proxy in front of it for public access; HTTPS is required for browser camera access. See [DEPLOYMENT.md](DEPLOYMENT.md) and the generic examples in `deploy/` for systemd and Nginx.

## Repository notes

The project does not currently include a reuse license. Third-party packages and assets remain subject to their respective licenses. Confirm publication rights for the trained model and project assets before redistributing them.
