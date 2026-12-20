"""CPU gate for the pinned MediaPipe EfficientDet-Lite0 INT8 v1 graph."""
import hashlib
from math import exp, sqrt
from threading import Lock
from time import perf_counter
from zipfile import ZipFile

import numpy as np
from PIL import Image
from ai_edge_litert.interpreter import Interpreter

if __package__ == 'backend.app':
    from ..fetch_detector import DEST, SHA
else:
    from fetch_detector import DEST, SHA
from .errors import ApiError

THRESHOLD = 0.40
MIN_AREA = 0.055
MIN_SHARPNESS = 9.0


def _anchors():
    # P3–P7, scale 3, three octaves and three aspect ratios per grid point.
    # Normalized coordinates in the order of the 19,206 anchors in model metadata.
    for n in (40, 20, 10, 5, 3):
        for row in range(n):
            for col in range(n):
                for octave in range(3):
                    size = 3 * 2 ** (octave / 3) / n
                    for ratio in (1, 2, 0.5):
                        yield ((row + .5) / n, (col + .5) / n, size / sqrt(ratio), size * sqrt(ratio))


def _overlap(a, b):
    left, top = max(a[0], b[0]), max(a[1], b[1])
    area = max(0, min(a[2], b[2]) - left) * max(0, min(a[3], b[3]) - top)
    sa = (a[2] - a[0]) * (a[3] - a[1])
    sb = (b[2] - b[0]) * (b[3] - b[1])
    return area / (sa + sb - area + 1e-9)


def _sharpness(img):
    # Heuristic only. Normalize resolution before measuring Laplacian variance.
    gray = img.convert('L')
    gray.thumbnail((384, 384), Image.Resampling.BILINEAR)
    p = np.asarray(gray, dtype=np.float32)
    if min(p.shape) < 3:
        return 0.
    lap = 4*p[1:-1, 1:-1] - p[2:, 1:-1] - p[:-2, 1:-1] - p[1:-1, :-2] - p[1:-1, 2:]
    return float(lap.var())


class BananaDetector:
    def __init__(self):
        if not DEST.is_file() or hashlib.sha256(DEST.read_bytes()).hexdigest() != SHA:
            raise RuntimeError('Detektor tidak tersedia atau rusak. Jalankan python fetch_detector.py.')
        with ZipFile(DEST) as model:
            self.banana = model.read('labels.txt').decode().splitlines().index('banana')
        self.anchors = tuple(_anchors())
        self.lock = Lock()
        self.model = Interpreter(model_path=str(DEST), num_threads=1)
        self.model.allocate_tensors()
        self.input = self.model.get_input_details()[0]['index']
        self.outputs = {tuple(t['shape']): t['index'] for t in self.model.get_output_details()}
        self.scores = self.outputs[(1, len(self.anchors), 90)]
        self.offsets = self.outputs[(1, len(self.anchors), 4)]

    def boxes(self, img):
        pixels = np.asarray(img.resize((320, 320), Image.Resampling.BILINEAR), dtype=np.uint8)
        with self.lock:
            self.model.set_tensor(self.input, pixels[None])
            self.model.invoke()
            # The graph already applies sigmoid. Only copy candidate regressions.
            scores = self.model.tensor(self.scores)()[0, :, self.banana].copy()
            ids = np.flatnonzero(scores >= THRESHOLD)
            ids = ids[np.argsort(-scores[ids])[:100]]
            offsets = self.model.tensor(self.offsets)()[0, ids].copy()
        keep = []
        for i, (dy, dx, dh, dw) in zip(ids, offsets):
            cy, cx, h, w = self.anchors[i]
            cy, cx = cy + float(dy)*h, cx + float(dx)*w
            rh, rw = h * exp(float(dh)) / 2, w * exp(float(dw)) / 2
            box = (max(0., cx-rw), max(0., cy-rh), min(1., cx+rw), min(1., cy+rh))
            if box[2] <= box[0] or box[3] <= box[1]:
                continue
            if all(_overlap(box, prev) < .45 for prev in keep):
                keep.append(box)
        return keep

    def validate(self, img):
        start = perf_counter()
        boxes = self.boxes(img)
        if not boxes:
            if _sharpness(img) < MIN_SHARPNESS:
                raise ApiError(422, 'blurry', 'Pisang belum terlihat jelas. Fokuskan kamera dan gunakan cahaya yang merata.')
            raise ApiError(422, 'no_banana', 'Pisang belum terdeteksi. Pilih foto yang memperlihatkan satu pisang dengan jelas.')
        if len(boxes) > 1:
            raise ApiError(422, 'multiple_bananas', 'Terdeteksi lebih dari satu pisang. Pisahkan satu buah lalu ambil foto ulang agar tingkat kematangannya tidak tercampur.')
        x1, y1, x2, y2 = boxes[0]
        if (x2-x1)*(y2-y1) < MIN_AREA or min((x2-x1)*img.width, (y2-y1)*img.height) < 40:
            raise ApiError(422, 'too_small', 'Pisang terlalu kecil dalam foto. Dekatkan kamera sampai seluruh buah terlihat jelas.')
        region = img.crop((round(x1*img.width), round(y1*img.height), round(x2*img.width), round(y2*img.height)))
        if _sharpness(region) < MIN_SHARPNESS:
            raise ApiError(422, 'blurry', 'Area pisang tampak buram. Stabilkan kamera dan fokuskan pada kulit pisang.')
        return {'detector': 'EfficientDet-Lite0 INT8', 'box': boxes[0],
                'detection_ms': round((perf_counter()-start)*1000, 2)}
