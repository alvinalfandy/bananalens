"""BananaLens API (FastAPI)."""
from __future__ import annotations

import asyncio
import json
import logging
import time
from contextlib import asynccontextmanager
from anyio.to_thread import run_sync
from fastapi.responses import StreamingResponse
from .detector import BananaDetector, DEST, THRESHOLD
from typing import Annotated

from fastapi import FastAPI, File, Form, Request, UploadFile
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles
from starlette.exceptions import HTTPException as StarletteHTTPException

from .config import settings
from .engine import BananaEngine
from .errors import ApiError, api_error_handler, error_body
from .imaging import decode_image, read_limited

log = logging.getLogger("bananalens")
logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s: %(message)s")

state: dict = {}


@asynccontextmanager
async def lifespan(_: FastAPI):
    t0 = time.perf_counter()
    state["detector"] = BananaDetector()
    state["engine"] = BananaEngine()  # dimuat sekali saat startup
    state["sem"] = asyncio.Semaphore(settings.max_concurrency)
    state["started"] = time.time()
    log.info("Model dimuat dalam %.2fs (%d parameter)", time.perf_counter() - t0, state["engine"].param_count)
    yield
    state.clear()


app = FastAPI(
    title="BananaLens API",
    version="2.0.0",
    description="Validasi pisang dengan EfficientDet-Lite0, klasifikasi kematangan dengan EfficientNet-B0 dan visualisasi Grad-CAM.",
    lifespan=lifespan,
    docs_url="/api/docs",
    redoc_url=None,
    openapi_url="/api/openapi.json",
)

if settings.cors_origins:
    app.add_middleware(
        CORSMiddleware, allow_origins=list(settings.cors_origins), allow_methods=["GET", "POST"], allow_headers=["*"]
    )


@app.middleware("http")
async def security_headers(request: Request, call_next):
    resp = await call_next(request)
    resp.headers.setdefault("X-Content-Type-Options", "nosniff")
    resp.headers.setdefault("Referrer-Policy", "no-referrer")
    resp.headers.setdefault("Permissions-Policy", "camera=(self)")
    if request.url.path.startswith("/api/") and request.url.path not in ("/api/docs", "/api/openapi.json", "/api/detector-v1.tflite"):
        resp.headers.setdefault("Cache-Control", "no-store")
    return resp


app.add_exception_handler(ApiError, api_error_handler)


@app.exception_handler(RequestValidationError)
async def validation_handler(_: Request, exc: RequestValidationError):
    return JSONResponse(status_code=422, content=error_body("invalid_request", "Parameter permintaan tidak valid."))


@app.exception_handler(StarletteHTTPException)
async def http_handler(_: Request, exc: StarletteHTTPException):
    code = {404: "not_found", 405: "method_not_allowed"}.get(exc.status_code, "http_error")
    msg = {404: "Endpoint tidak ditemukan.", 405: "Metode HTTP tidak diizinkan."}.get(exc.status_code, "Permintaan gagal.")
    return JSONResponse(status_code=exc.status_code, content=error_body(code, msg))


@app.exception_handler(Exception)
async def unhandled(_: Request, exc: Exception):
    log.exception("Unhandled error")  # stack trace hanya di log server
    return JSONResponse(status_code=500, content=error_body("internal_error", "Terjadi kesalahan pada server. Coba lagi."))


async def _run_limited(fn):
    """Jalankan pekerjaan CPU di thread pool dengan batas konkurensi dan antrean berbatas waktu."""
    sem: asyncio.Semaphore = state["sem"]
    try:
        await asyncio.wait_for(sem.acquire(), timeout=settings.queue_timeout_s)
    except asyncio.TimeoutError:
        raise ApiError(503, "server_busy", "Server sedang sibuk. Coba lagi beberapa saat.") from None
    try:
        return await run_sync(fn)
    finally:
        sem.release()


# ------------------------------------------------------------------ endpoints
@app.get("/api/health", tags=["system"])
async def health():
    eng: BananaEngine = state["engine"]
    return {
        "status": "ok",
        "model_loaded": True,
        "detector_loaded": "detector" in state,
        "detector": "EfficientDet-Lite0 INT8",
        "detector_threshold": THRESHOLD,
        "architecture": eng.meta["architecture"],
        "device": "cpu",
        "uptime_s": round(time.time() - state["started"], 1),
        "max_concurrency": settings.max_concurrency,
    }


@app.get("/api/model-info", tags=["system"])
async def model_info():
    eng: BananaEngine = state["engine"]
    info = eng.info()
    info["object_validation"] = {
        "detector": "EfficientDet-Lite0 INT8", "score_threshold": THRESHOLD,
        "required_objects": 1, "evaluation_scope": "classifier_only",
    }
    info["limitations"] = [
        "Model mengklasifikasikan kematangan tanpa menentukan varietas pisang.",
        "Detektor bisa keliru atau menggabungkan beberapa buah yang saling menutupi.",
        "Akurasi dan macro F1 mengukur klasifikasi kematangan saja.",
        "Confidence adalah skor softmax model dan tidak menjamin prediksi benar.",
    ]
    try:
        info["evaluation"] = json.loads((settings.model_path.parent / "evaluation.json").read_text(encoding="utf-8"))
    except FileNotFoundError:
        info["evaluation"] = None
    return info


ImageUpload = Annotated[UploadFile, File(description="Gambar JPG, PNG, atau WebP (maks. 8 MB, 25 MP).")]


@app.get("/api/detector-v1.tflite", include_in_schema=False)
async def live_model():
    return FileResponse(DEST, media_type="application/octet-stream",
                        headers={"Cache-Control": "public, max-age=604800"})


def _validated(data):
    img = decode_image(data)
    detection = state["detector"].validate(img)
    # Only the quality check uses a crop. Pass the full original RGB image onward.
    return img, detection


def _prediction(img, detection):
    eng: BananaEngine = state["engine"]
    t0 = time.perf_counter()
    pred = eng.predict(img)
    total_ms = (time.perf_counter() - t0) * 1000
    probs = pred.probabilities
    return {
        "validation": detection,
        "label": pred.label,
        "label_id": eng.info()["class_labels_id"][pred.label],
        "confidence": pred.confidence,
        "probabilities": probs,
        "ranking": sorted(probs, key=probs.get, reverse=True),
        "inference_ms": pred.inference_ms,
        "request_ms": round(total_ms, 2),
        "architecture": "EfficientNet-B0",
        "input_size": list(eng.size),
        "image": {"width": img.size[0], "height": img.size[1]},
    }


@app.post("/api/predict", tags=["inference"])
async def predict(file: ImageUpload):
    data = await read_limited(file)
    return await _run_limited(lambda: _prediction(*_validated(data)))


@app.post("/api/analyze", tags=["inference"])
async def analyze(file: ImageUpload):
    """One upload, one gate. Events describe completed stages only."""
    data = await read_limited(file)

    async def stream():
        def event(kind, payload):
            return json.dumps({"type": kind, "data": payload}, separators=(",", ":")) + "\n"

        async def run():
            img, validation = await run_sync(_validated, data)
            yield event("detected", validation)
            prediction = await run_sync(_prediction, img, validation)
            yield event("prediction", prediction)
            cam = await run_sync(state["engine"].gradcam, img)
            yield event("gradcam", cam)

        try:
            try:
                await asyncio.wait_for(state["sem"].acquire(), timeout=settings.queue_timeout_s)
            except asyncio.TimeoutError:
                raise ApiError(503, "server_busy", "Server sedang sibuk. Silakan coba lagi.") from None
            try:
                async for line in run():
                    yield line
            finally:
                state["sem"].release()
        except ApiError as exc:
            yield event("error", {"code": exc.code, "message": exc.message, "status": exc.status})
        except Exception:
            log.exception("Analisis gagal")
            yield event("error", {"code": "internal_error", "message": "Analisis terhenti. Silakan coba lagi.", "status": 500})

    return StreamingResponse(stream(), media_type="application/x-ndjson",
                             headers={"X-Accel-Buffering": "no", "Cache-Control": "no-store, no-transform"})


@app.post("/api/gradcam", tags=["inference"])
async def gradcam(file: ImageUpload, target_class: Annotated[str | None, Form()] = None):
    eng: BananaEngine = state["engine"]
    target = None
    if target_class:
        if target_class not in eng.classes:
            raise ApiError(422, "invalid_target_class", f"target_class harus salah satu dari: {', '.join(eng.classes)}.")
        target = eng.classes.index(target_class)
    data = await read_limited(file)
    return await _run_limited(lambda: eng.gradcam(_validated(data)[0], target))


# --------------------------------------------------------------- static / SPA
if settings.serve_frontend and settings.frontend_dist.exists():
    dist = settings.frontend_dist
    app.mount("/assets", StaticFiles(directory=dist / "assets"), name="assets")

    @app.get("/{full_path:path}", include_in_schema=False)
    async def spa(full_path: str):
        if full_path.startswith("api/"):
            # Path API yang ada tetapi dengan metode lain -> 405 (bukan 404).
            for route in app.routes:
                rx = getattr(route, "path_regex", None)
                if rx is not None and getattr(route, "path", "") != "/{full_path:path}" and rx.match("/" + full_path):
                    raise ApiError(405, "method_not_allowed", "Metode HTTP tidak diizinkan.")
            raise ApiError(404, "not_found", "Endpoint tidak ditemukan.")
        candidate = (dist / full_path).resolve()
        if full_path and candidate.is_file() and dist.resolve() in candidate.parents:
            return FileResponse(candidate)
        return FileResponse(dist / "index.html", headers={"Cache-Control": "no-cache"})
