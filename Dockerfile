# BananaLens: image produksi CPU-only. Build: docker build -t bananalens .
FROM node:22-slim AS web
WORKDIR /web
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci
COPY frontend/ ./
RUN npm run build

FROM python:3.12-slim
ENV PYTHONUNBUFFERED=1 PIP_NO_CACHE_DIR=1 \
    BANANALENS_FRONTEND_DIST=/app/frontend/dist \
    BANANALENS_CORS_ORIGINS=""
WORKDIR /app/backend
COPY backend/requirements-prod.txt .
RUN pip install torch torchvision --index-url https://download.pytorch.org/whl/cpu \
 && pip install -r requirements-prod.txt
COPY backend/app app
COPY backend/model model
COPY --from=web /web/dist /app/frontend/dist
RUN useradd -r -u 10001 bananalens && chown -R bananalens /app
USER bananalens
EXPOSE 8000
HEALTHCHECK --interval=30s --timeout=5s --start-period=30s \
  CMD python -c "import urllib.request as u;u.urlopen('http://127.0.0.1:8000/api/health',timeout=4)"
# 1 worker: model dimuat sekali; konkurensi diatur BANANALENS_MAX_CONCURRENCY.
CMD ["uvicorn","app.main:app","--host","0.0.0.0","--port","8000","--workers","1","--proxy-headers","--forwarded-allow-ips","*"]
