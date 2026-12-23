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

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1 \
    PSUTIL_PROCFS_PATH=/host/proc \
    HOST_PROC_PATH=/host/proc \
    HOST_ROOT_PATH=/host/root \
    DATABASE_URL=sqlite:////data/guardian.db \
    APP_HOST=0.0.0.0 \
    APP_PORT=8080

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

VOLUME ["/data"]

EXPOSE 8080

HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
    CMD python3 -c "import urllib.request; urllib.request.urlopen('http://127.0.0.1:8080/api/v1/health', timeout=3)" || exit 1

CMD ["uvicorn", "backend.main:app", "--host", "0.0.0.0", "--port", "8080", "--proxy-headers"]
