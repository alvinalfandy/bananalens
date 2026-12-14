#!/usr/bin/env bash
# Instalasi systemd di Ubuntu/Debian. Jalankan sebagai root dari folder hasil ekstrak.
set -euo pipefail
SRC="$(cd "$(dirname "$0")/.." && pwd)"
apt-get update && apt-get install -y python3 python3-venv nginx
id bananalens &>/dev/null || useradd -r -s /usr/sbin/nologin bananalens
mkdir -p /opt/bananalens && cp -r "$SRC/backend" "$SRC/frontend" /opt/bananalens/
rm -rf /opt/bananalens/frontend/{node_modules,e2e}   # hanya dist yang dibutuhkan
python3 -m venv /opt/bananalens/venv
/opt/bananalens/venv/bin/pip install torch torchvision --index-url https://download.pytorch.org/whl/cpu
/opt/bananalens/venv/bin/pip install -r /opt/bananalens/backend/requirements-prod.txt
(cd /opt/bananalens/backend && sha256sum -c model/banana_model.pth.sha256)
[ -f /etc/bananalens.env ] || cp "$SRC/deploy/bananalens.env.example" /etc/bananalens.env
cp "$SRC/deploy/bananalens.service" /etc/systemd/system/
systemctl daemon-reload && systemctl enable --now bananalens
sleep 10; curl -fs http://127.0.0.1:8000/api/health && echo " <- OK"
echo "Selanjutnya: pasang deploy/nginx.conf dan sertifikat HTTPS (lihat DEPLOYMENT.md)."
