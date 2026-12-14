"""Validasi dan dekode gambar upload. Tidak ada yang ditulis ke disk."""
from __future__ import annotations

import io

from PIL import Image, ImageOps, UnidentifiedImageError

from .config import settings
from .errors import ApiError

ALLOWED_FORMATS = {"JPEG", "PNG", "WEBP"}


async def read_limited(upload) -> bytes:
    """Baca upload dengan batas ukuran (streaming, tidak memuat file raksasa)."""
    chunks: list[bytes] = []
    total = 0
    while True:
        chunk = await upload.read(1024 * 1024)
        if not chunk:
            break
        total += len(chunk)
        if total > settings.max_upload_bytes:
            raise ApiError(
                413,
                "file_too_large",
                f"Ukuran file melebihi batas {settings.max_upload_bytes // (1024 * 1024)} MB. Kecilkan gambar lalu coba lagi.",
            )
        chunks.append(chunk)
    if total == 0:
        raise ApiError(400, "empty_file", "File kosong. Pilih gambar JPG, PNG, atau WebP.")
    return b"".join(chunks)


def decode_image(data: bytes) -> Image.Image:
    """Validasi isi file (bukan sekadar ekstensi/content-type) dan kembalikan gambar RGB."""
    try:
        probe = Image.open(io.BytesIO(data))
        fmt = probe.format
        if fmt not in ALLOWED_FORMATS:
            raise ApiError(415, "unsupported_format", "Format tidak didukung. Gunakan JPG, PNG, atau WebP.")
        w, h = probe.size
        if w < settings.min_side or h < settings.min_side:
            raise ApiError(422, "image_too_small", f"Gambar terlalu kecil. Sisi minimum {settings.min_side} piksel.")
        if w * h > settings.max_pixels:
            raise ApiError(
                413,
                "image_too_large",
                f"Resolusi melebihi batas {settings.max_pixels // 1_000_000} megapiksel. Kecilkan gambar lalu coba lagi.",
            )
        probe.verify()  # deteksi file korup secara struktural
        img = Image.open(io.BytesIO(data))  # verify() membuat objek tidak bisa dipakai ulang
        img.load()  # dekode penuh: menangkap truncated/corrupt data
    except ApiError:
        raise
    except (UnidentifiedImageError, OSError, SyntaxError, ValueError, Image.DecompressionBombError, EOFError):
        raise ApiError(422, "invalid_image", "File bukan gambar yang valid atau rusak. Coba foto lain.") from None

    if settings.exif_transpose:
        img = ImageOps.exif_transpose(img)
    # Color mode identik dengan pipeline pelatihan: RGB.
    if img.mode in ("RGBA", "LA", "P"):
        rgba = img.convert("RGBA")
        bg = Image.new("RGBA", rgba.size, (255, 255, 255, 255))  # alpha di-flatten ke putih
        img = Image.alpha_composite(bg, rgba).convert("RGB")
    else:
        img = img.convert("RGB")
    return img
