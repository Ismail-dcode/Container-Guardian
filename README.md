# Container-Guardian

Self-hosted, single-container Docker and Linux host monitoring platform. Runs FastAPI, a background metrics collector, SQLite storage, and a compiled React dashboard inside one container.

- **Repository:** https://github.com/Ismail-dcode/Container-Guardian
- **Author:** [Ismail Shaikh](https://www.ismailshaikh.in/#work) ([@Ismail-dcode](https://github.com/Ismail-dcode))

---

## Screenshots

| Overview | Containers |
|---|---|
| ![Overview](assets/images/overview.png) | ![Containers](assets/images/containers.png) |

| Application Logs | System Monitoring |
|---|---|
| ![Logs](assets/images/logs.png) | ![System](assets/images/system.png) |

---

## For Users

### Run with Docker

**Dashboard + SQLite only:**
```bash
docker run -d -p 8080:8080 ismaildcode/container-guardian:latest
```

**Full host & container monitoring (recommended on Linux):**
```bash
docker run -d -p 8080:8080 \
  --name container-guardian \
  --restart unless-stopped \
  --pid host \
  -v /var/run/docker.sock:/var/run/docker.sock:ro \
  -v /proc:/host/proc:ro \
  -v /:/host/root:ro \
  -v container-guardian-data:/data \
  ismaildcode/container-guardian:latest
```

**Or use the installer script:**
```bash
git clone https://github.com/Ismail-dcode/Container-Guardian.git
cd Container-Guardian
chmod +x install.sh uninstall.sh
./install.sh
```

### Credentials & Access
- Dashboard: `http://SERVER-IP:8080`
- Username: `admin`
- Initial random password (when `ADMIN_PASSWORD` is not set) is generated on first boot and saved at `/data/.initial_admin_password`:
  ```bash
  docker exec container-guardian cat /data/.initial_admin_password
  ```
- Uninstall while keeping data: `./uninstall.sh` (`--purge` deletes the volume and `.env`).

---

## How It Is Built

### Architecture
- **Single Container (`Dockerfile`):** Multi-stage build. Stage 1 (`node:20-alpine`) compiles `frontend/` into static assets. Stage 2 (`python:3.12-slim`) runs `uvicorn backend.main:app` on port `8080`, serving `/api/v1/*` and the React SPA from `frontend/dist`.
- **Monitoring Agent (`agent/`):**
  - `docker_monitor.py` — Docker SDK client reading `/var/run/docker.sock` (CPU %, memory minus inactive file cache, network RX/TX, health, restarts).
  - `system_monitor.py` — PSUtil reading `/host/proc` (`PSUTIL_PROCFS_PATH`) and `/host/root` for actual host CPU, RAM, disks, network, OS, kernel, and uptime (falls back to `/proc` if unmounted).
  - `log_collector.py` — On-demand stdout/stderr log fetcher (`tail` up to 1000, search, level parsing).
  - `metrics_collector.py` — Daemon thread collecting host (5s), containers (5s), disks (30s), restarts (10s), persisting to `/data/guardian.db` (SQLite WAL), and pruning records older than 7 days.
- **Backend (`backend/`):** FastAPI + SQLAlchemy (`containers`, `host_metrics`, `container_metrics`, `admin_users`, `auth_sessions`), Argon2 password hashing, `HttpOnly` session cookies.
- **Frontend (`frontend/`):** React 18, Vite, Tailwind CSS, TanStack Query, Recharts, GSAP, Lucide icons.

### Project Map (For Tool Agents)

```text
agent/
  docker_monitor.py       # Docker Engine discovery & stats math
  system_monitor.py       # Host procfs/rootfs metrics & disk discovery
  log_collector.py        # On-demand container log parsing & filtering
  metrics_collector.py    # Background polling loop & 7-day SQLite retention
backend/
  main.py                 # FastAPI app, lifespan, security headers, SPA fallback
  config.py               # Pydantic settings (env-backed)
  database.py             # SQLite WAL engine & SessionLocal
  models.py               # ORM tables
  schemas.py              # Pydantic request/response schemas
  routes/auth.py          # POST /api/v1/auth/login|logout, GET /api/v1/auth/me
  routes/api.py           # GET /api/v1/{health,overview,containers,host,metrics/history,system/info}
  services/auth_service.py
frontend/src/
  services/api.js         # Fetch client for /api/v1/*
  hooks/useAuth.jsx       # Auth context
  hooks/useGsapReveal.js  # Reduced-motion-safe GSAP mount reveal
  pages/                  # LoginPage, OverviewPage, ContainersPage, ContainerDetailPage, LogsPage, SystemPage
tests/
  test_monitors.py        # Unit tests for monitor math & log parsing
  test_api.py             # Integration tests for auth, APIs & retention
```

- `GET /api/v1/health` is public; all other `/api/v1/*` monitoring endpoints require a valid session cookie or Bearer token.
- Read-only monitoring only: no container lifecycle actions (`start`/`stop`/`rm`).

---

## For Open-Source Contributors

### Local Development

**1. Backend:**
```bash
python3 -m venv .venv
source .venv/bin/activate   # Windows: .venv\Scripts\activate
pip install -r requirements.txt
export DATABASE_URL="sqlite:///./data/guardian.db"
export ADMIN_PASSWORD="devpassword"
uvicorn backend.main:app --host 127.0.0.1 --port 8080 --reload
```

**2. Frontend (hot-reload on `:5173`, proxies `/api` to `:8080`):**
```bash
cd frontend
npm install
npm run dev
```

**3. Tests & Build:**
```bash
pytest -v
cd frontend && npm run build
docker build -t ismaildcode/container-guardian:latest .
```

### Contributing
1. Fork [Ismail-dcode/Container-Guardian](https://github.com/Ismail-dcode/Container-Guardian) and create a feature branch.
2. Keep V1 read-only and single-container; ensure `pytest -v` and `npm run build` pass.
3. Open a pull request with a concise description of the change.
