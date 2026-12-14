"""Model EfficientNet-B0: pemuatan strict, inferensi softmax, dan Grad-CAM.

Desain thread-safety
--------------------
* Model dimuat sekali dan hanya dipakai dalam mode eval; bobot tidak pernah diubah.
* Grad-CAM TIDAK memakai hook pada modul bersama. Fitur konvolusi terakhir
  (`features[-1]`, 1280 x 7 x 7) dihitung dalam `no_grad`, lalu dijadikan leaf
  tensor lokal yang memerlukan gradien. Head (avgpool -> classifier) dijalankan
  ulang pada tensor lokal itu. Gradien dihitung dengan `torch.autograd.grad`
  sehingga tidak ada state bersama (.grad / hook) antar-request.
"""
from __future__ import annotations

import base64
import io
import json
import time
from dataclasses import dataclass
from pathlib import Path

import numpy as np
import torch
import torch.nn as nn
import torchvision
from PIL import Image
from torchvision import transforms

from .config import settings

EXPECTED_PARAMS = 4_012_672  # dari ringkasan model yang diberikan


class ModelConfigError(RuntimeError):
    pass


def _build_preprocess(size: tuple[int, int]):
    # Identik dengan string `preprocessing` pada metadata.json:
    # Resize((224,224), bilinear, antialias=True) -> ToTensor -> Normalize(ImageNet)
    return transforms.Compose(
        [
            transforms.Resize(size, interpolation=transforms.InterpolationMode.BILINEAR, antialias=True),
            transforms.ToTensor(),
            transforms.Normalize(mean=[0.485, 0.456, 0.406], std=[0.229, 0.224, 0.225]),
        ]
    )


def _heat_lut() -> np.ndarray:
    """LUT 256x3 (uint8): gelap-hijau -> lime -> emas -> oranye -> merah. Alpha diatur terpisah."""
    stops = np.array(
        [
            [0.00, 16, 42, 29],
            [0.30, 67, 141, 70],
            [0.55, 212, 244, 120],
            [0.78, 245, 206, 66],
            [1.00, 226, 72, 40],
        ]
    )
    x = np.linspace(0, 1, 256)
    lut = np.stack([np.interp(x, stops[:, 0], stops[:, c + 1]) for c in range(3)], axis=1)
    return lut.astype(np.uint8)


_LUT = _heat_lut()


@dataclass
class Prediction:
    label: str
    index: int
    confidence: float
    probabilities: dict[str, float]
    inference_ms: float


class BananaEngine:
    def __init__(self) -> None:
        if settings.torch_threads > 0:
            torch.set_num_threads(settings.torch_threads)
        self.meta = self._read_metadata(settings.metadata_path)
        self.classes: list[str] = list(self.meta["classes"])
        self.size: tuple[int, int] = tuple(self.meta["input_size"])  # type: ignore[assignment]
        self.preprocess = _build_preprocess(self.size)
        self.model = self._load_model(settings.model_path)
        self.model.eval()
        for p in self.model.parameters():
            p.requires_grad_(False)
        self.param_count = sum(p.numel() for p in self.model.parameters())
        self.loaded_at = time.time()
        self._warmup()

    # ------------------------------------------------------------------ load
    @staticmethod
    def _read_metadata(path: Path) -> dict:
        if not path.exists():
            raise ModelConfigError(f"metadata.json tidak ditemukan: {path}")
        meta = json.loads(path.read_text(encoding="utf-8"))
        for key in ("architecture", "classes", "input_size", "classifier_dropout"):
            if key not in meta:
                raise ModelConfigError(f"metadata.json tidak memiliki kunci wajib '{key}'. Minta notebook asli.")
        if meta["architecture"] != "efficientnet_b0":
            raise ModelConfigError(f"Arsitektur tidak didukung: {meta['architecture']}")
        return meta

    def _load_model(self, path: Path) -> nn.Module:
        if not path.exists():
            raise ModelConfigError(f"Checkpoint tidak ditemukan: {path}")
        model = torchvision.models.efficientnet_b0(weights=None)
        in_f = model.classifier[1].in_features  # 1280
        model.classifier = nn.Sequential(
            nn.Dropout(p=float(self.meta["classifier_dropout"]), inplace=True),
            nn.Linear(in_f, len(self.classes)),
        )
        # weights_only=True: tidak mengeksekusi pickle arbitrer.
        state = torch.load(path, map_location="cpu", weights_only=True)
        if isinstance(state, dict) and "state_dict" in state and not any(k.startswith("features.") for k in state):
            state = state["state_dict"]
        model.load_state_dict(state, strict=True)  # strict: kunci & shape harus identik
        return model

    def _warmup(self) -> None:
        x = torch.zeros(1, 3, *self.size)
        with torch.inference_mode():
            self.model(x)

    # --------------------------------------------------------------- predict
    def _to_tensor(self, img: Image.Image) -> torch.Tensor:
        return self.preprocess(img).unsqueeze(0)

    def predict(self, img: Image.Image) -> Prediction:
        x = self._to_tensor(img)
        t0 = time.perf_counter()
        with torch.inference_mode():
            logits = self.model(x)
            probs = torch.softmax(logits, dim=1)[0]
        ms = (time.perf_counter() - t0) * 1000.0
        p = probs.tolist()
        idx = int(np.argmax(p))
        return Prediction(
            label=self.classes[idx],
            index=idx,
            confidence=float(p[idx]),
            probabilities={c: float(p[i]) for i, c in enumerate(self.classes)},
            inference_ms=round(ms, 2),
        )

    # -------------------------------------------------------------- grad-cam
    def gradcam(self, img: Image.Image, target: int | None = None, max_side: int = 768) -> dict:
        x = self._to_tensor(img)
        t0 = time.perf_counter()
        with torch.no_grad():
            feats = self.model.features(x)  # (1,1280,7,7) = keluaran blok konvolusi terakhir
            logits0 = self.model.classifier(torch.flatten(self.model.avgpool(feats), 1))
            probs = torch.softmax(logits0, dim=1)[0]
        pred_idx = int(torch.argmax(probs))
        tgt = pred_idx if target is None else int(target)

        with torch.enable_grad():
            f = feats.detach().clone().requires_grad_(True)
            logits = self.model.classifier(torch.flatten(self.model.avgpool(f), 1))
            score = logits[0, tgt]  # skor logit kelas target (sebelum softmax)
            (grad,) = torch.autograd.grad(score, f)

        weights = grad.mean(dim=(2, 3), keepdim=True)  # global-average-pooled gradients
        cam = torch.relu((weights * f.detach()).sum(dim=1, keepdim=True))  # (1,1,7,7)
        cam_up = torch.nn.functional.interpolate(cam, size=self.size, mode="bilinear", align_corners=False)[0, 0]
        cmax = float(cam_up.max())
        cam_np = (cam_up / cmax).numpy() if cmax > 1e-12 else np.zeros(self.size, dtype=np.float32)
        ms = (time.perf_counter() - t0) * 1000.0

        w, h = img.size
        scale = min(1.0, max_side / max(w, h))
        ow, oh = max(1, round(w * scale)), max(1, round(h * scale))
        # Input model adalah resize penuh (tanpa crop), sehingga peta 224x224 sejajar
        # dengan seluruh gambar asli; cukup di-resize ke ukuran tampilan.
        cam_img = Image.fromarray((cam_np * 255).astype(np.uint8), mode="L").resize((ow, oh), Image.BICUBIC)
        c = np.asarray(cam_img)
        rgb = _LUT[c]
        alpha = (np.clip(c / 255.0, 0, 1) ** 0.9 * 255).astype(np.uint8)
        rgba = np.dstack([rgb, alpha])
        buf = io.BytesIO()
        Image.fromarray(rgba, mode="RGBA").save(buf, format="PNG", optimize=True)

        return {
            "target_class": self.classes[tgt],
            "target_index": tgt,
            "predicted_class": self.classes[pred_idx],
            "target_probability": float(probs[tgt]),
            "target_layer": "features[8] (Conv2dNormActivation 320->1280, keluaran 1280x7x7)",
            "heatmap_png_base64": base64.b64encode(buf.getvalue()).decode("ascii"),
            "width": ow,
            "height": oh,
            "cam_grid_7x7": [[round(float(v), 4) for v in row] for row in (cam[0, 0] / max(float(cam.max()), 1e-12)).tolist()],
            "gradcam_ms": round(ms, 2),
        }

    # ------------------------------------------------------------------ info
    def info(self) -> dict:
        return {
            "name": "EfficientNet-B0",
            "architecture": self.meta["architecture"],
            "framework": f"PyTorch {torch.__version__.split('+')[0]} / torchvision {torchvision.__version__.split('+')[0]}",
            "trained_with": {
                "pytorch": self.meta.get("pytorch_version"),
                "torchvision": self.meta.get("torchvision_version"),
            },
            "classes": self.classes,
            "class_labels_id": {
                "Unripe": "Mentah",
                "Half_Ripe": "Setengah matang",
                "Ripe": "Matang",
                "Overripe": "Terlalu matang",
            },
            "input_size": list(self.size),
            "parameters": self.param_count,
            "classifier_dropout": self.meta["classifier_dropout"],
            "preprocessing": self.meta["preprocessing"],
            "best_epoch": self.meta.get("best_epoch"),
            "device": "cpu",
            "checkpoint_loaded": "strict",
            "gradcam_target_layer": "features[8]",
            "limitations": [
                "Model hanya memprediksi tingkat kematangan, bukan varietas pisang.",
                "Model belum dievaluasi untuk menolak objek selain pisang; objek lain tetap akan mendapat salah satu dari empat kelas.",
                "Confidence adalah skor softmax model, bukan jaminan kebenaran.",
            ],
        }
