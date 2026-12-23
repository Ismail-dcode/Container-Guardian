# Container Guardian V1

Self-hosted, single-container Docker and Linux host monitoring platform.

Deploy **one Docker container** on your Linux server to automatically monitor your host resources, every Docker container (running and stopped), historical metrics, and application logs through a dark-mode web dashboard.

## Features

- **Single Container Architecture** — FastAPI serves the compiled React frontend and runs the background metrics collector in the same process. No separate frontend, backend, or database containers.
- **Docker Container Monitoring** — Discovers all containers via `/var/run/docker.sock` (read-only), capturing status, health, CPU %, memory usage/limit/%, network RX/TX bytes, and restart counts.
- **Linux Host Monitoring** — Uses PSUtil with `PSUTIL_PROCFS_PATH=/host/proc`, `/proc:/host/proc:ro`, and `/:/host/root:ro` to report actual host CPU, RAM, discovered disk mounts, hostname, OS, kernel, uptime, and network traffic.
- **On-Demand Application Logs** — Fetches stdout/stderr logs with timestamps, tail limits (default 200, max 1000), search, INFO/WARNING/ERROR filtering, auto-refresh, and graceful handling of unsupported logging drivers.
- **Historical Metrics (SQLite)** — Stores 7 days of `containers`, `host_metrics`, and `container_metrics` in `/data/guardian.db` on a persistent Docker volume, with automatic hourly retention cleanup.
- **Authentication & Security** — Random initial administrator password generated on install, hashed with **Argon2**, stored in SQLite with server-side opaque sessions via `HttpOnly` cookies. No hardcoded default credentials and no privileged mode.

## Quick Installation (Linux)

```bash
git clone https://github.com/USERNAME/container-guardian.git
cd container-guardian
chmod +x install.sh uninstall.sh
./install.sh
```

`install.sh` checks Docker and socket access, creates the persistent volume, checks port `8080`, generates random credentials into `.env` (`chmod 600`), builds and starts the container, verifies `/api/v1/health`, detects your LAN IP, and prints the dashboard URL:

```text
http://SERVER-IP:8080
```

## Uninstall

Safely remove the container while keeping your metrics database intact:

```bash
./uninstall.sh
```

To also delete the persistent SQLite volume and `.env` file:

```bash
./uninstall.sh --purge
```

## Project Structure

```text
container-guardian/
├── agent/
│   ├── docker_monitor.py      # Docker SDK discovery, inspection & stats math
│   ├── system_monitor.py      # Host CPU, RAM, disks, network, OS/kernel/uptime
│   ├── log_collector.py       # On-demand stdout/stderr log fetcher & parser
│   └── metrics_collector.py   # Background collection & 7-day retention engine
├── backend/
│   ├── main.py                # FastAPI app, lifespan, security headers, SPA serving
│   ├── config.py              # Pydantic settings & PSUTIL_PROCFS_PATH setup
│   ├── database.py            # SQLite engine (WAL mode) & SQLAlchemy Base
│   ├── models.py              # containers, host_metrics, container_metrics, auth tables
│   ├── schemas.py             # Request/response Pydantic models
│   ├── routes/
│   │   ├── api.py             # Core monitoring REST APIs
│   │   └── auth.py            # Login, logout, session check
│   └── services/
│       ├── auth_service.py    # Argon2 hashing & session management
│       └── monitor_service.py # Shared monitor instances
├── frontend/                  # React + Vite + Tailwind CSS + Recharts + TanStack Query
├── tests/                     # Unit & API integration tests
├── Dockerfile                 # Multi-stage Node + Python 3.12 build
├── docker-compose.yml         # Single-container deployment with host mounts
├── install.sh                 # Automated installer
├── uninstall.sh               # Safe uninstaller
└── requirements.txt
```

## REST API Endpoints

| Endpoint | Auth | Purpose |
|---|---|---|
| `GET /api/v1/health` | Public | Application, DB, collector & Docker health |
| `POST /api/v1/auth/login` | Public | Authenticate admin and set session cookie |
| `POST /api/v1/auth/logout` | Cookie | Revoke current session |
| `GET /api/v1/auth/me` | Required | Current authenticated user |
| `GET /api/v1/overview` | Required | Summary counts, host metrics, history & recent containers |
| `GET /api/v1/containers` | Required | List all containers (supports `status` and `search`) |
| `GET /api/v1/containers/{id}` | Required | Detailed container inspection & metadata |
| `GET /api/v1/containers/{id}/stats` | Required | Live & historical container CPU/RAM/network metrics |
| `GET /api/v1/containers/{id}/logs` | Required | On-demand logs (`tail`, `search`, `level`) |
| `GET /api/v1/host` | Required | Current host CPU, RAM, disk partitions & network |
| `GET /api/v1/metrics/history` | Required | Historical host metrics (`hours`, 1–168) |
| `GET /api/v1/system/info` | Required | Hostname, OS, kernel, uptime & mount status |

## Collector Intervals

Configured via `.env` (defaults shown):

- Host CPU & RAM: `5s`
- Container metrics: `5s`
- Disk usage: `30s`
- Restart counts: `10s`
- Application logs: On demand
- Retention cleanup: Every `3600s` (removes records older than `7` days)

## Running Tests Locally

```bash
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
pytest -v
```

Frontend build:

```bash
cd frontend
npm install
npm run build
```

## Security Notes

- Access `/var/run/docker.sock` is mounted **read-only** (`:ro`) and is never exposed through any frontend API.
- The container does **not** use `privileged: true` and sets `no-new-privileges:true`.
- Keep Container Guardian on a trusted LAN/VPN or place it behind a TLS reverse proxy (set `COOKIE_SECURE=true` when serving over HTTPS).
- V1 is strictly **read-only monitoring** (no container start/stop/remove actions).
