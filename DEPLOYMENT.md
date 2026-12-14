# Deployment

BananaLens can run as a single FastAPI process that serves both the API and the built frontend. The deployment examples in this repository are generic templates; replace placeholder hostnames and paths for your environment.

## Docker Compose

Create the local environment file and build the image:

```bash
cp deploy/bananalens.env.example deploy/bananalens.env
# Place an authorized checkpoint at backend/model/banana_model.pth.
docker compose up -d --build
```

The checkpoint is mounted read-only from the host and is not copied into the image. The service listens on `127.0.0.1:8000`. Keep it behind a reverse proxy when exposing the website publicly. The Docker image builds the frontend and installs CPU-only PyTorch.

## systemd and Nginx

On a supported Linux host, first place an authorized checkpoint at `backend/model/banana_model.pth`. Then `deploy/install-vps.sh` installs the application under `/opt/bananalens` and registers the `bananalens` systemd service. Run it from the project directory with the appropriate administrator privileges. Review the script before use and set runtime options in `/etc/bananalens.env`.

`deploy/nginx.conf` is a template for a reverse proxy. Replace `bananalens.example.com` and certificate paths with values for the deployment, then validate the Nginx configuration before reloading the service. HTTPS is required for browser camera access.

## Environment settings

Start from `deploy/bananalens.env.example`. Common settings include upload size, maximum image resolution, inference concurrency, queue timeout, and EXIF orientation handling. Do not commit the deployment-specific environment file.

## Health check

After startup, verify the API at `/api/health`. The interactive API documentation is available at `/api/docs` unless disabled by the deployment.
