# ==============================================================================
# Stage 1: Build React + Vite frontend
# ==============================================================================
FROM node:20-alpine AS frontend-builder

WORKDIR /build/frontend

COPY frontend/package.json ./
RUN npm install --no-audit --no-fund

COPY frontend/ ./
RUN npm run build

# ==============================================================================
# Stage 2: Python 3.12 runtime with FastAPI, monitoring agent & static frontend
# ==============================================================================
FROM python:3.12-slim AS runtime

# Bake all default configuration into the image so no -e flags are required.
# Note: SystemMonitor automatically sets PSUTIL_PROCFS_PATH=/host/proc when
# /proc:/host/proc:ro is mounted, and safely falls back to /proc otherwise.
ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1 \
    APP_NAME="Container Guardian" \
    APP_ENV=production \
    APP_HOST=0.0.0.0 \
    APP_PORT=8080 \
    LOG_LEVEL=INFO \
    DOCKER_HOST_SOCKET=/var/run/docker.sock \
    HOST_PROC_PATH=/host/proc \
    HOST_ROOT_PATH=/host/root \
    DATABASE_URL=sqlite:////data/guardian.db \
    METRICS_RETENTION_DAYS=7 \
    CONTAINER_METRICS_INTERVAL=5 \
    HOST_METRICS_INTERVAL=5 \
    DISK_METRICS_INTERVAL=30 \
    RESTART_COUNT_INTERVAL=10 \
    RETENTION_CLEANUP_INTERVAL=3600 \
    DEFAULT_LOG_TAIL=200 \
    MAX_LOG_TAIL=1000 \
    ADMIN_USERNAME=admin \
    COOKIE_SECURE=false \
    SESSION_COOKIE_NAME=cg_session \
    SESSION_EXPIRE_HOURS=24

WORKDIR /app

# Install Python dependencies
COPY requirements.txt ./
RUN pip install --upgrade pip && pip install -r requirements.txt

# Copy backend and monitoring agent
COPY agent/ ./agent/
COPY backend/ ./backend/

# Copy compiled frontend static files from Stage 1
COPY --from=frontend-builder /build/frontend/dist ./frontend/dist

# Ensure persistent SQLite directory exists
RUN mkdir -p /data

# Declare persistent volume for SQLite database and generated credentials
VOLUME ["/data"]

EXPOSE 8080

HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
    CMD python3 -c "import urllib.request; urllib.request.urlopen('http://127.0.0.1:8080/api/v1/health', timeout=3)" || exit 1

CMD ["uvicorn", "backend.main:app", "--host", "0.0.0.0", "--port", "8080", "--proxy-headers"]
