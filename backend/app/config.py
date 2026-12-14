"""Konfigurasi runtime BananaLens (dibaca dari environment variable)."""
from __future__ import annotations

import os
from dataclasses import dataclass
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent.parent


def _int(name: str, default: int) -> int:
    try:
        return int(os.getenv(name, default))
    except ValueError:
        return default


def _bool(name: str, default: bool) -> bool:
    v = os.getenv(name)
    if v is None:
        return default
    return v.strip().lower() in {"1", "true", "yes", "on"}


@dataclass(frozen=True)
class Settings:
    model_path: Path = Path(os.getenv("BANANALENS_MODEL_PATH", BASE_DIR / "model" / "banana_model.pth"))
    metadata_path: Path = Path(os.getenv("BANANALENS_METADATA_PATH", BASE_DIR / "model" / "metadata.json"))
    frontend_dist: Path = Path(os.getenv("BANANALENS_FRONTEND_DIST", BASE_DIR.parent / "frontend" / "dist"))

    max_upload_bytes: int = _int("BANANALENS_MAX_UPLOAD_MB", 8) * 1024 * 1024
    max_pixels: int = _int("BANANALENS_MAX_MEGAPIXELS", 25) * 1_000_000
    min_side: int = _int("BANANALENS_MIN_SIDE", 32)

    # Jumlah inferensi paralel maksimum. Pada VPS 2 vCPU gunakan 1-2.
    max_concurrency: int = _int("BANANALENS_MAX_CONCURRENCY", 2)
    queue_timeout_s: int = _int("BANANALENS_QUEUE_TIMEOUT_S", 20)
    torch_threads: int = _int("BANANALENS_TORCH_THREADS", 0)  # 0 = default torch

    # Orientasi EXIF diterapkan agar foto ponsel tidak terbaring dan agar
    # overlay Grad-CAM sejajar dengan gambar yang dilihat pengguna.
    # Set false untuk perilaku identik dengan PIL.Image.open() polos di Colab.
    exif_transpose: bool = _bool("BANANALENS_EXIF_TRANSPOSE", True)

    cors_origins: tuple[str, ...] = tuple(
        o.strip() for o in os.getenv("BANANALENS_CORS_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173").split(",") if o.strip()
    )
    serve_frontend: bool = _bool("BANANALENS_SERVE_FRONTEND", True)


settings = Settings()
