"""Application configuration for Container Guardian V1."""

from __future__ import annotations

import os
import secrets
from functools import lru_cache
from pathlib import Path
from typing import List

from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Environment-backed runtime settings."""

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
        case_sensitive=False,
    )

    # Application
    app_name: str = "Container Guardian"
    app_version: str = "1.0.0"
    app_env: str = "production"
    app_host: str = "0.0.0.0"
    app_port: int = 8080
    log_level: str = "INFO"

    # Security / Authentication
    session_secret_key: str = Field(default_factory=lambda: secrets.token_urlsafe(48))
    session_cookie_name: str = "cg_session"
    session_expire_hours: int = 24
    cookie_secure: bool = False
    admin_username: str = "admin"
    admin_password: str = ""

    # Database
    database_url: str = "sqlite:////data/guardian.db"
    metrics_retention_days: int = 7

    # Monitoring paths
    docker_host_socket: str = "/var/run/docker.sock"
    host_proc_path: str = "/host/proc"
    psutil_procfs_path: str = "/host/proc"
    host_root_path: str = "/host/root"

    # Collector intervals (seconds)
    container_metrics_interval: int = Field(default=5, ge=2, le=300)
    host_metrics_interval: int = Field(default=5, ge=2, le=300)
    disk_metrics_interval: int = Field(default=30, ge=5, le=3600)
    restart_count_interval: int = Field(default=10, ge=5, le=3600)
    retention_cleanup_interval: int = Field(default=3600, ge=60, le=86400)

    # Logs
    default_log_tail: int = Field(default=200, ge=1, le=1000)
    max_log_tail: int = Field(default=1000, ge=1, le=5000)

    # Frontend static bundle path
    frontend_dist_dir: str = str(Path(__file__).resolve().parent.parent / "frontend" / "dist")

    # CORS (keep empty for same-origin default)
    cors_origins: str = ""

    @property
    def cors_origin_list(self) -> List[str]:
        if not self.cors_origins.strip():
            return []
        return [origin.strip() for origin in self.cors_origins.split(",") if origin.strip()]

    @property
    def sqlite_file_path(self) -> Path | None:
        prefix = "sqlite:///"
        if self.database_url.startswith(prefix):
            raw = self.database_url[len(prefix) :]
            if raw == ":memory:":
                return None
            return Path(raw)
        return None


@lru_cache
def get_settings() -> Settings:
    """Return cached settings and ensure PSUTIL_PROCFS_PATH is configured when mounted."""
    cfg = Settings()
    if cfg.psutil_procfs_path and os.path.isdir(cfg.psutil_procfs_path):
        os.environ.setdefault("PSUTIL_PROCFS_PATH", cfg.psutil_procfs_path)
    return cfg


settings = get_settings()
