"""Shared monitoring service registry."""

from __future__ import annotations

from agent.docker_monitor import DockerMonitor
from agent.log_collector import LogCollector
from agent.metrics_collector import MetricsCollector
from agent.system_monitor import SystemMonitor
from backend.config import get_settings
from backend.database import SessionLocal

_cfg = get_settings()

docker_monitor = DockerMonitor(socket_path=_cfg.docker_host_socket)
system_monitor = SystemMonitor(
    host_proc_path=_cfg.host_proc_path,
    host_root_path=_cfg.host_root_path,
)
log_collector = LogCollector(
    docker_monitor=docker_monitor,
    default_tail=_cfg.default_log_tail,
    max_tail=_cfg.max_log_tail,
)
metrics_collector = MetricsCollector(
    docker_monitor=docker_monitor,
    system_monitor=system_monitor,
    session_factory=SessionLocal,
    container_interval=_cfg.container_metrics_interval,
    host_interval=_cfg.host_metrics_interval,
    disk_interval=_cfg.disk_metrics_interval,
    restart_interval=_cfg.restart_count_interval,
    retention_days=_cfg.metrics_retention_days,
    cleanup_interval=_cfg.retention_cleanup_interval,
)
