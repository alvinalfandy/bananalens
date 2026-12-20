"""Install the official, versioned MediaPipe asset without bundling third-party weights."""
from pathlib import Path
import hashlib
import tempfile
import urllib.request

URL = 'https://storage.googleapis.com/mediapipe-models/object_detector/efficientdet_lite0/int8/1/efficientdet_lite0.tflite'
SHA = '0720bf247bd76e6594ea28fa9c6f7c5242be774818997dbbeffc4da460c723bb'
DEST = Path(__file__).resolve().parent / 'model' / 'efficientdet_lite0_int8.tflite'


def install():
    if DEST.exists() and hashlib.sha256(DEST.read_bytes()).hexdigest() == SHA:
        return
    with urllib.request.urlopen(URL, timeout=90) as source:
        data = source.read(5_000_000)
    if hashlib.sha256(data).hexdigest() != SHA:
        raise RuntimeError('Checksum EfficientDet-Lite0 berbeda. Instalasi dihentikan.')
    with tempfile.NamedTemporaryFile(dir=DEST.parent, delete=False) as handle:
        handle.write(data)
    path = Path(handle.name)
    path.chmod(0o644)
    path.replace(DEST)


if __name__ == '__main__':
    install()
    print('EfficientDet-Lite0 INT8 OK:', DEST)
