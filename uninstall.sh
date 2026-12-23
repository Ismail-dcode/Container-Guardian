#!/usr/bin/env bash
set -euo pipefail

# Container Guardian V1 - Uninstaller
# Safely removes the Container Guardian container without deleting user data
# unless explicitly requested via --purge or interactive confirmation.

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$SCRIPT_DIR"

CONTAINER_NAME="container-guardian"
VOLUME_NAME="container-guardian-data"
PURGE_DATA=false
REMOVE_ENV=false
REMOVE_IMAGE=false

if [ -t 1 ]; then
  RED='\033[0;31m'
  GREEN='\033[0;32m'
  YELLOW='\033[1;33m'
  BLUE='\033[0;34m'
  BOLD='\033[1m'
  NC='\033[0m'
else
  RED='' GREEN='' YELLOW='' BLUE='' BOLD='' NC=''
fi

info()    { echo -e "${BLUE}[INFO]${NC} $*"; }
success() { echo -e "${GREEN}[OK]${NC} $*"; }
warn()    { echo -e "${YELLOW}[WARN]${NC} $*"; }

for arg in "$@"; do
  case "$arg" in
    --purge)
      PURGE_DATA=true
      REMOVE_ENV=true
      ;;
    --remove-image)
      REMOVE_IMAGE=true
      ;;
    -h|--help)
      echo "Usage: ./uninstall.sh [--purge] [--remove-image]"
      echo "  --purge         Also delete persistent SQLite volume and .env file"
      echo "  --remove-image  Also remove the local Container Guardian Docker image"
      exit 0
      ;;
    *)
      echo "Unknown option: $arg" >&2
      echo "Usage: ./uninstall.sh [--purge] [--remove-image]" >&2
      exit 1
      ;;
  esac
done

echo -e "${BOLD}Container Guardian V1 - Uninstaller${NC}"
echo ""

# Stop and remove container
if command -v docker >/dev/null 2>&1; then
  if docker compose version >/dev/null 2>&1 && [ -f docker-compose.yml ]; then
    info "Stopping Container Guardian via docker compose..."
    docker compose down --remove-orphans || true
  elif docker ps -a --format '{{.Names}}' | grep -qx "$CONTAINER_NAME"; then
    info "Stopping and removing container '${CONTAINER_NAME}'..."
    docker stop "$CONTAINER_NAME" >/dev/null 2>&1 || true
    docker rm "$CONTAINER_NAME" >/dev/null 2>&1 || true
  else
    warn "Container '${CONTAINER_NAME}' was not found."
  fi
  success "Container removed."

  if [ "$REMOVE_IMAGE" = "true" ]; then
    IMAGE_IDS="$(docker images -q 'container-guardian*' 2>/dev/null || true)"
    if [ -n "$IMAGE_IDS" ]; then
      info "Removing Container Guardian Docker image(s)..."
      docker rmi $IMAGE_IDS || true
      success "Image(s) removed."
    fi
  fi

  # Data volume handling
  if [ "$PURGE_DATA" = "false" ] && [ -t 0 ]; then
    if docker volume inspect "$VOLUME_NAME" >/dev/null 2>&1; then
      echo ""
      read -r -p "Delete persistent metrics & auth database volume '${VOLUME_NAME}'? [y/N]: " REPLY
      if [[ "$REPLY" =~ ^[Yy]$ ]]; then
        PURGE_DATA=true
      fi
    fi
  fi

  if [ "$PURGE_DATA" = "true" ]; then
    if docker volume inspect "$VOLUME_NAME" >/dev/null 2>&1; then
      info "Removing persistent volume '${VOLUME_NAME}'..."
      docker volume rm "$VOLUME_NAME" >/dev/null
      success "Volume '${VOLUME_NAME}' deleted."
    fi
    if [ "$REMOVE_ENV" = "true" ] && [ -f "${SCRIPT_DIR}/.env" ]; then
      rm -f "${SCRIPT_DIR}/.env"
      success "Removed .env configuration file."
    fi
  else
    success "Persistent volume '${VOLUME_NAME}' was preserved."
    echo "       To delete it later, run: docker volume rm ${VOLUME_NAME}"
  fi
else
  warn "Docker CLI not found. Nothing removed."
fi

echo ""
success "Container Guardian uninstall complete."
