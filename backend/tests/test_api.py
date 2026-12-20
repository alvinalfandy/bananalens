"""Pengujian backend BananaLens. Jalankan: `pytest -q` dari folder backend/."""
from __future__ import annotations

import io
import json
import threading
import time
from pathlib import Path

import numpy as np
import pytest
import torch
import torchvision
from fastapi.testclient import TestClient
from PIL import Image, ImageDraw

from app.config import settings
from app.main import app


def synthetic_banana(color=(235, 200, 60), size=(480, 360), seed=0) -> Image.Image:
    """Gambar sintetis (BUKAN foto asli) untuk uji fungsional, bukan akurasi."""
    rng = np.random.default_rng(seed)
    bg = (rng.normal(225, 6, (size[1], size[0], 3))).clip(0, 255).astype(np.uint8)
    img = Image.fromarray(bg, "RGB")
    d = ImageDraw.Draw(img)
    d.arc((60, 20, size[0] - 60, size[1] + 160), 200, 340, fill=color, width=70)
    return img


def to_bytes(img: Image.Image, fmt="JPEG") -> bytes:
    b = io.BytesIO()
    img.save(b, format=fmt)
    return b.getvalue()


@pytest.fixture(scope="module")
def client():
    with TestClient(app) as c:
        yield c


@pytest.fixture(scope="module")
def engine(client):
    from app.main import state

    return state["engine"]


# ------------------------------------------------------------- model integrity
def test_strict_state_dict_and_param_count(engine):
    assert engine.param_count == 4_012_672
    sd = torch.load(settings.model_path, map_location="cpu", weights_only=True)
    ref = torchvision.models.efficientnet_b0(weights=None)
    ref.classifier[1] = torch.nn.Linear(1280, 4)
    res = ref.load_state_dict(sd, strict=True)
    assert not res.missing_keys and not res.unexpected_keys
    # bobot di engine identik dengan checkpoint
    for k, v in engine.model.state_dict().items():
        assert torch.equal(v, sd[k]), k


def test_class_order_and_eval_mode(engine):
    assert engine.classes == ["Unripe", "Half_Ripe", "Ripe", "Overripe"]
    assert not engine.model.training
    assert engine.size == (224, 224)


def test_preprocessing_matches_spec(engine):
    img = synthetic_banana()
    got = engine._to_tensor(img)
    # Implementasi manual independen dari spesifikasi metadata.json
    t = torchvision.transforms.functional.resize(
        img, [224, 224], interpolation=torchvision.transforms.InterpolationMode.BILINEAR, antialias=True
    )
    t = torchvision.transforms.functional.to_tensor(t)
    t = torchvision.transforms.functional.normalize(t, [0.485, 0.456, 0.406], [0.229, 0.224, 0.225]).unsqueeze(0)
    assert torch.equal(got, t)
    assert got.shape == (1, 3, 224, 224)


def test_probabilities_are_valid_softmax(engine):
    for s in range(3):
        p = engine.predict(synthetic_banana(seed=s))
        v = list(p.probabilities.values())
        assert abs(sum(v) - 1.0) < 1e-5 and all(0 <= x <= 1 for x in v)
        assert p.label == max(p.probabilities, key=p.probabilities.get)
        assert p.confidence == max(v)


def test_deterministic_inference(engine):
    img = synthetic_banana()
    a, b = engine.predict(img), engine.predict(img)
    assert a.probabilities == b.probabilities


# ---------------------------------------------------------------- endpoints
def test_health_and_model_info(client):
    r = client.get("/api/health")
    assert r.status_code == 200 and r.json()["status"] == "ok" and r.json()["model_loaded"]
    r = client.get("/api/model-info")
    j = r.json()
    assert j["parameters"] == 4_012_672 and j["classes"][0] == "Unripe" and j["evaluation"]["final_test"]["total"] == 296


def rendered(stage=2, size=(480, 360)):
    path = Path(__file__).resolve().parents[2] / 'frontend' / 'e2e' / 'fixtures' / f'render-stage{stage}.jpg'
    with Image.open(path) as photo:
        return photo.convert("RGB").resize(size)


def test_predict_valid_formats(client):
    img = rendered()
    for fmt, name in (("JPEG", "a.jpg"), ("PNG", "a.png"), ("WEBP", "a.webp")):
        r = client.post("/api/predict", files={"file": (name, to_bytes(img, fmt), "application/octet-stream")})
        assert r.status_code == 200, r.text
        j = r.json()
        assert set(j["probabilities"]) == {"Unripe", "Half_Ripe", "Ripe", "Overripe"}
        assert abs(sum(j["probabilities"].values()) - 1) < 1e-5
        assert j["inference_ms"] > 0 and j["architecture"] == "EfficientNet-B0"


def test_predict_matches_direct_engine(client, engine):
    img = rendered(1)
    r = client.post("/api/predict", files={"file": ("a.png", to_bytes(img, "PNG"), "image/png")}).json()
    d = engine.predict(Image.open(io.BytesIO(to_bytes(img, "PNG"))).convert("RGB"))
    for k, v in d.probabilities.items():
        assert abs(r["probabilities"][k] - v) < 1e-6


def test_rgba_and_palette_png(client):
    rgba = rendered().convert("RGBA")
    r = client.post("/api/predict", files={"file": ("a.png", to_bytes(rgba, "PNG"), "image/png")})
    assert r.status_code == 200
    pal = rendered().quantize()
    r = client.post("/api/predict", files={"file": ("p.png", to_bytes(pal, "PNG"), "image/png")})
    assert r.status_code == 200


@pytest.mark.parametrize(
    "payload,status,code",
    [
        (b"", 400, "empty_file"),
        (b"ini bukan gambar sama sekali" * 20, 422, "invalid_image"),
        (b"%PDF-1.4\n" + b"0" * 500, 422, "invalid_image"),
        (b"\xff\xd8\xff\xe0" + b"\x00" * 200, 422, "invalid_image"),  # header JPEG rusak
    ],
)
def test_invalid_uploads(client, payload, status, code):
    r = client.post("/api/predict", files={"file": ("x.jpg", payload, "image/jpeg")})
    assert r.status_code == status, r.text
    j = r.json()
    assert j["error"]["code"] == code and "Traceback" not in r.text


def test_truncated_jpeg(client):
    data = to_bytes(synthetic_banana(size=(800, 600)))
    r = client.post("/api/predict", files={"file": ("t.jpg", data[: len(data) // 2], "image/jpeg")})
    assert r.status_code == 422 and r.json()["error"]["code"] == "invalid_image"


def test_unsupported_format_gif_bmp(client):
    for fmt in ("GIF", "BMP"):
        r = client.post("/api/predict", files={"file": ("x.img", to_bytes(synthetic_banana(), fmt), "image/png")})
        assert r.status_code == 415 and r.json()["error"]["code"] == "unsupported_format"


def test_size_and_resolution_limits(client, monkeypatch):
    big = b"\xff\xd8" + b"0" * (settings.max_upload_bytes + 10)
    r = client.post("/api/predict", files={"file": ("b.jpg", big, "image/jpeg")})
    assert r.status_code == 413 and r.json()["error"]["code"] == "file_too_large"
    tiny = Image.new("RGB", (8, 8))
    r = client.post("/api/predict", files={"file": ("s.png", to_bytes(tiny, "PNG"), "image/png")})
    assert r.status_code == 422 and r.json()["error"]["code"] == "image_too_small"
    monkeypatch.setattr("app.imaging.settings", type("S", (), {**{k: getattr(settings, k) for k in ("max_upload_bytes", "min_side", "exif_transpose")}, "max_pixels": 10_000})())
    r = client.post("/api/predict", files={"file": ("m.png", to_bytes(Image.new("RGB", (300, 300)), "PNG"), "image/png")})
    assert r.status_code == 413 and r.json()["error"]["code"] == "image_too_large"


def test_missing_file_and_unknown_route(client):
    r = client.post("/api/predict")
    assert r.status_code == 422 and r.json()["error"]["code"] == "invalid_request"
    r = client.get("/api/tidak-ada")
    assert r.status_code == 404 and r.json()["error"]["code"] == "not_found"
    r = client.get("/api/predict")
    assert r.status_code == 405


def test_exif_orientation_applied(client):
    img = rendered(size=(200, 400)).transpose(Image.Transpose.ROTATE_90)
    exif = Image.Exif()
    exif[0x0112] = 6  # rotate 90 CW saat ditampilkan
    b = io.BytesIO()
    img.save(b, format="JPEG", exif=exif)
    r = client.post("/api/gradcam", files={"file": ("e.jpg", b.getvalue(), "image/jpeg")})
    j = r.json()
    assert (j["width"], j["height"]) == (200, 400)


# ------------------------------------------------------------------ grad-cam
def test_gradcam_response(client):
    img = rendered(size=(640, 480))
    r = client.post("/api/gradcam", files={"file": ("g.jpg", to_bytes(img), "image/jpeg")})
    assert r.status_code == 200, r.text
    j = r.json()
    import base64

    hm = Image.open(io.BytesIO(base64.b64decode(j["heatmap_png_base64"])))
    assert hm.mode == "RGBA" and hm.size == (640, 480) == (j["width"], j["height"])
    alpha = np.asarray(hm)[..., 3]
    assert alpha.max() == 255 and alpha.min() < 255  # ada variasi (bukan peta seragam)
    pred = client.post("/api/predict", files={"file": ("g.jpg", to_bytes(img), "image/jpeg")}).json()
    assert j["target_class"] == pred["label"] == j["predicted_class"]
    assert abs(j["target_probability"] - pred["probabilities"][pred["label"]]) < 1e-5


def test_gradcam_matches_hook_reference(engine):
    """Bandingkan dengan implementasi Grad-CAM klasik berbasis forward/backward hook."""
    img = synthetic_banana(seed=7, size=(224, 224))
    # referensi (hook pada model salinan agar tidak memengaruhi engine)
    import copy

    m = copy.deepcopy(engine.model).eval()
    for p in m.parameters():
        p.requires_grad_(True)
    store = {}
    layer = m.features[-1]
    h1 = layer.register_forward_hook(lambda mod, i, o: store.__setitem__("a", o))
    x = engine._to_tensor(img)
    out = m(x)
    tgt = int(out.argmax())
    a = store["a"]
    g = torch.autograd.grad(out[0, tgt], a)[0]
    h1.remove()
    cam = torch.relu((g.mean((2, 3), keepdim=True) * a).sum(1, keepdim=True)).detach()
    cam = torch.nn.functional.interpolate(cam, size=(224, 224), mode="bilinear", align_corners=False)[0, 0]
    ref = (cam / cam.max()).numpy()

    res = engine.gradcam(img, None, max_side=224)
    import base64

    hm = np.asarray(Image.open(io.BytesIO(base64.b64decode(res["heatmap_png_base64"]))))[..., 3] / 255.0
    # alpha = cam**0.9 ; bandingkan setelah dibalik (toleransi kuantisasi uint8 + bicubic identitas pada 224)
    mine = hm ** (1 / 0.9)
    assert np.abs(mine - ref).max() < 0.02
    assert res["target_class"] == engine.classes[tgt]


def test_gradcam_target_class_and_invalid(client):
    img = to_bytes(rendered())
    r = client.post("/api/gradcam", files={"file": ("g.jpg", img, "image/jpeg")}, data={"target_class": "Overripe"})
    assert r.status_code == 200 and r.json()["target_class"] == "Overripe"
    r = client.post("/api/gradcam", files={"file": ("g.jpg", img, "image/jpeg")}, data={"target_class": "Mangga"})
    assert r.status_code == 422 and r.json()["error"]["code"] == "invalid_target_class"


def test_gradcam_does_not_mutate_model_or_grads(engine):
    before = {k: v.clone() for k, v in engine.model.state_dict().items()}
    engine.gradcam(synthetic_banana(), None)
    for k, v in engine.model.state_dict().items():
        assert torch.equal(v, before[k])
    assert all(p.grad is None for p in engine.model.parameters())
    assert not engine.model.training


def test_concurrent_requests_consistent(client, engine):
    imgs = [rendered(i) for i in range(4)]
    expected = [engine.predict(i).probabilities for i in imgs]
    expected_cam = [engine.gradcam(i, None)["cam_grid_7x7"] for i in imgs]
    results: dict = {}

    def work(n):
        i = n % 4
        data = to_bytes(imgs[i])
        if n % 2:
            r = client.post("/api/predict", files={"file": ("c.jpg", data, "image/jpeg")}).json()
            results[n] = ("p", i, r)
        else:
            r = client.post("/api/gradcam", files={"file": ("c.jpg", data, "image/jpeg")}).json()
            results[n] = ("g", i, r)

    threads = [threading.Thread(target=work, args=(n,)) for n in range(16)]
    [t.start() for t in threads]
    [t.join() for t in threads]
    assert len(results) == 16
    for kind, i, r in results.values():
        if kind == "p":
            ref_img = Image.open(io.BytesIO(to_bytes(imgs[i]))).convert("RGB")
            ref = engine.predict(ref_img).probabilities
            for k in ref:
                assert abs(r["probabilities"][k] - ref[k]) < 1e-5
        else:
            assert r["cam_grid_7x7"] is not None
    assert all(p.grad is None for p in engine.model.parameters())


def test_no_files_persisted(client, tmp_path, monkeypatch):
    import tempfile

    before = set(Path(tempfile.gettempdir()).glob("*"))
    client.post("/api/predict", files={"file": ("a.jpg", to_bytes(rendered()), "image/jpeg")})
    after = set(Path(tempfile.gettempdir()).glob("*"))
    new = [p for p in after - before if p.suffix.lower() in {".jpg", ".png", ".webp"}]
    assert not new


def test_cpu_inference_latency(engine):
    img = synthetic_banana()
    engine.predict(img)
    ts = []
    for _ in range(10):
        t = time.perf_counter()
        engine.predict(img)
        ts.append((time.perf_counter() - t) * 1000)
    print(f"\npredict median={np.median(ts):.1f}ms p95={np.percentile(ts, 95):.1f}ms")
    g = []
    for _ in range(5):
        t = time.perf_counter()
        engine.gradcam(img, None)
        g.append((time.perf_counter() - t) * 1000)
    print(f"gradcam median={np.median(g):.1f}ms")
    assert np.median(ts) < 1000
