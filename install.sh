#!/usr/bin/env bash
set -euo pipefail

# Container Guardian V1 - Installer
# Installs and starts Container Guardian as a single Docker container.

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$SCRIPT_DIR"

CONTAINER_NAME="container-guardian"
VOLUME_NAME="container-guardian-data"
ENV_FILE="${SCRIPT_DIR}/.env"
DEFAULT_PORT="${APP_PORT:-8080}"
HEALTH_TIMEOUT=60

# Colors (disabled if not a TTY)
if [ -t 1 ]; then
  RED='\033[0;31m'
  GREEN='\033[0;32m'
  YELLOW='\033[1;33m'
  BLUE='\033[0;34m'
  CYAN='\033[0;36m'
  BOLD='\033[1m'
  NC='\033[0m'
else
  RED='' GREEN='' YELLOW='' BLUE='' CYAN='' BOLD='' NC=''
fi

info()    { echo -e "${BLUE}[INFO]${NC} $*"; }
success() { echo -e "${GREEN}[OK]${NC} $*"; }
warn()    { echo -e "${YELLOW}[WARN]${NC} $*"; }
error()   { echo -e "${RED}[ERROR]${NC} $*" >&2; }
die()     { error "$*"; exit 1; }

generate_secret() {
  local length="${1:-32}"
  if command -v openssl >/dev/null 2>&1; then
    openssl rand -base64 "$length" | tr -d '/+=\n' | cut -c1-"$length"
  elif command -v python3 >/dev/null 2>&1; then
    python3 -c "import secrets; print(secrets.token_urlsafe($length)[:$length])"
  elif [ -r /dev/urandom ]; then
    LC_ALL=C tr -dc 'A-Za-z0-9' </dev/urandom | head -c "$length"
  else
    die "Unable to generate random secret (missing openssl, python3, and /dev/urandom)."
  fi
}

detect_lan_ip() {
  local ip=""
  if command -v hostname >/dev/null 2>&1; then
    ip="$(hostname -I 2>/dev/null | awk '{print $1}' || true)"
  fi
  if [ -z "$ip" ] && command -v ip >/dev/null 2>&1; then
    ip="$(ip route get 1.1.1.1 2>/dev/null | awk '{for(i=1;i<=NF;i++) if($i=="src") print $(i+1)}' | head -n1 || true)"
  fi
  if [ -z "$ip" ]; then
    ip="127.0.0.1"
  fi
  echo "$ip"
}

check_port_available() {
  local port="$1"
  if command -v ss >/dev/null 2>&1; then
    if ss -ltnH "sport = :${port}" 2>/dev/null | grep -q .; then
      return 1
    fi
  elif command -v netstat >/dev/null 2>&1; then
    if netstat -ltn 2>/dev/null | awk '{print $4}' | grep -qE "[:.]${port}$"; then
      return 1
    fi
  elif command -v python3 >/dev/null 2>&1; then
    if python3 -c "import socket,sys; s=socket.socket(); sys.exit(0 if s.connect_ex(('127.0.0.1', ${port}))==0 else 1)" 2>/dev/null; then
      return 1
    fi
  fi
  return 0
}

echo -e "${BOLD}${CYAN}"
echo "============================================"
echo "     Container Guardian V1 - Installer      "
echo "============================================"
echo -e "${NC}"

# 1. Check Linux and Docker availability
info "Step 1/9: Checking Linux environment and Docker availability..."
OS_NAME="$(uname -s)"
if [ "$OS_NAME" != "Linux" ]; then
  warn "Detected OS '${OS_NAME}'. Container Guardian is designed for Linux hosts (host /proc and / mounts)."
fi

if ! command -v docker >/dev/null 2>&1; then
  die "Docker is not installed. Please install Docker first: https://docs.docker.com/engine/install/"
fi

COMPOSE_CMD=()
if docker compose version >/dev/null 2>&1; then
  COMPOSE_CMD=(docker compose)
elif command -v docker-compose >/dev/null 2>&1; then
  COMPOSE_CMD=(docker-compose)
else
  die "Docker Compose is not available. Please install the docker-compose-plugin."
fi
success "Docker and Compose are available ($("${COMPOSE_CMD[@]}" version --short 2>/dev/null || echo "detected"))."

# 2. Check Docker socket access
info "Step 2/9: Checking Docker socket access..."
if [ ! -S /var/run/docker.sock ]; then
  die "Docker socket not found at /var/run/docker.sock. Is the Docker daemon running?"
fi
if ! docker info >/dev/null 2>&1; then
  die "Cannot communicate with Docker daemon. Run as a user in the 'docker' group or with sudo."
fi
DOCKER_GID="$(stat -c '%g' /var/run/docker.sock 2>/dev/null || echo "0")"
success "Docker socket is accessible (GID: ${DOCKER_GID})."

# 3. Configure persistent storage
info "Step 3/9: Configuring persistent SQLite storage volume..."
if ! docker volume inspect "$VOLUME_NAME" >/dev/null 2>&1; then
  docker volume create "$VOLUME_NAME" >/dev/null
  success "Created Docker volume '${VOLUME_NAME}'."
else
  success "Using existing Docker volume '${VOLUME_NAME}'."
fi

# 4. Check port availability
APP_PORT="$DEFAULT_PORT"
if [ -f "$ENV_FILE" ]; then
  EXISTING_PORT="$(grep -E '^APP_PORT=' "$ENV_FILE" | head -n1 | cut -d'=' -f2- | tr -d '"' || true)"
  if [ -n "$EXISTING_PORT" ]; then
    APP_PORT="$EXISTING_PORT"
  fi
fi

info "Step 4/9: Checking port ${APP_PORT} availability..."
ALREADY_RUNNING=false
if docker ps --format '{{.Names}}' | grep -qx "$CONTAINER_NAME"; then
  ALREADY_RUNNING=true
  warn "Existing '${CONTAINER_NAME}' container is already running; proceeding with update/restart."
elif ! check_port_available "$APP_PORT"; then
  die "Port ${APP_PORT} is already in use. Set APP_PORT=<free-port> ./install.sh to use another port."
else
  success "Port ${APP_PORT} is available."
fi

# 5. Generate administrator credentials
GENERATED_CREDS=false
ADMIN_USER="admin"
ADMIN_PASS=""
info "Step 5/9: Configuring administrator credentials and secrets..."
if [ ! -f "$ENV_FILE" ]; then
  ADMIN_PASS="$(generate_secret 20)"
  SESSION_SECRET="$(generate_secret 48)"
  cat > "$ENV_FILE" <<EOF
# Auto-generated by Container Guardian install.sh
APP_NAME=Container Guardian
APP_ENV=production
APP_HOST=0.0.0.0
APP_PORT=${APP_PORT}
LOG_LEVEL=INFO

SESSION_SECRET_KEY=${SESSION_SECRET}
SESSION_COOKIE_NAME=cg_session
SESSION_EXPIRE_HOURS=24
COOKIE_SECURE=false

ADMIN_USERNAME=${ADMIN_USER}
ADMIN_PASSWORD=${ADMIN_PASS}

DATABASE_URL=sqlite:////data/guardian.db
METRICS_RETENTION_DAYS=7

DOCKER_HOST_SOCKET=/var/run/docker.sock
HOST_PROC_PATH=/host/proc
PSUTIL_PROCFS_PATH=/host/proc
HOST_ROOT_PATH=/host/root

CONTAINER_METRICS_INTERVAL=5
HOST_METRICS_INTERVAL=5
DISK_METRICS_INTERVAL=30
RESTART_COUNT_INTERVAL=10
RETENTION_CLEANUP_INTERVAL=3600

DEFAULT_LOG_TAIL=200
MAX_LOG_TAIL=1000
CORS_ORIGINS=
EOF
  chmod 600 "$ENV_FILE"
  GENERATED_CREDS=true
  success "Generated secure .env configuration with random credentials (mode 600)."
else
  success "Using existing .env configuration."
  ADMIN_USER="$(grep -E '^ADMIN_USERNAME=' "$ENV_FILE" | head -n1 | cut -d'=' -f2- || echo "admin")"
fi

# 6. Build or pull the image
info "Step 6/9: Building Container Guardian Docker image..."
if [ -n "${CG_IMAGE:-}" ]; then
  info "Pulling prebuilt image: ${CG_IMAGE}"
  docker pull "$CG_IMAGE"
else
  "${COMPOSE_CMD[@]}" build
fi
success "Container image is ready."

# 7. Start Container Guardian
info "Step 7/9: Starting '${CONTAINER_NAME}'..."
"${COMPOSE_CMD[@]}" up -d --remove-orphans
success "Container '${CONTAINER_NAME}' started."

# 8. Verify application health
info "Step 8/9: Verifying application health at http://127.0.0.1:${APP_PORT}/api/v1/health ..."
HEALTH_OK=false
for i in $(seq 1 "$HEALTH_TIMEOUT"); do
  if command -v curl >/dev/null 2>&1; then
    if curl -fsS "http://127.0.0.1:${APP_PORT}/api/v1/health" >/dev/null 2>&1; then
      HEALTH_OK=true
      break
    fi
  elif command -v wget >/dev/null 2>&1; then
    if wget -qO- "http://127.0.0.1:${APP_PORT}/api/v1/health" >/dev/null 2>&1; then
      HEALTH_OK=true
      break
    fi
  elif command -v python3 >/dev/null 2>&1; then
    if python3 -c "import urllib.request; urllib.request.urlopen('http://127.0.0.1:${APP_PORT}/api/v1/health', timeout=2)" >/dev/null 2>&1; then
      HEALTH_OK=true
      break
    fi
  else
    warn "No HTTP client (curl/wget/python3) found to probe health endpoint."
    HEALTH_OK=true
    break
  fi
  sleep 1
done

if [ "$HEALTH_OK" != "true" ]; then
  error "Health check timed out after ${HEALTH_TIMEOUT}s. Recent container logs:"
  docker logs --tail 40 "$CONTAINER_NAME" || true
  exit 1
fi
success "Application health check passed."

# 9. Detect server LAN IP & display summary
info "Step 9/9: Detecting server LAN IP..."
LAN_IP="$(detect_lan_ip)"

echo ""
echo -e "${BOLD}${GREEN}============================================${NC}"
echo -e "${BOLD}${GREEN}  Container Guardian V1 is up and running!  ${NC}"
echo -e "${BOLD}${GREEN}============================================${NC}"
echo ""
echo -e "  Dashboard URL : ${BOLD}${CYAN}http://${LAN_IP}:${APP_PORT}${NC}"
echo -e "  Local URL     : http://127.0.0.1:${APP_PORT}"
echo -e "  Container     : ${CONTAINER_NAME}"
echo -e "  Data Volume   : ${VOLUME_NAME}"
echo ""
if [ "$GENERATED_CREDS" = "true" ]; then
  echo -e "  ${BOLD}${YELLOW}Initial Administrator Credentials (save these now):${NC}"
  echo -e "  Username      : ${BOLD}${ADMIN_USER}${NC}"
  echo -e "  Password      : ${BOLD}${ADMIN_PASS}${NC}"
  echo ""
  echo -e "  ${YELLOW}Note:${NC} Credentials are stored in ${ENV_FILE} (mode 600)."
  echo -e "  The password is hashed with Argon2 inside SQLite on first startup."
else
  echo -e "  Username      : ${BOLD}${ADMIN_USER}${NC}"
  echo -e "  Password      : (stored in existing ${ENV_FILE} / database)"
fi
echo ""
echo -e "  Check logs    : docker logs -f ${CONTAINER_NAME}"
echo -e "  Uninstall     : ./uninstall.sh"
echo ""
