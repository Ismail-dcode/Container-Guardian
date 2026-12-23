"""Background metrics collector running independently of API requests."""

from __future__ import annotations

import logging
import threading
import time
from datetime import datetime, timedelta, timezone
from typing import Any, Callable, Dict, List, Optional

from sqlalchemy import delete
from sqlalchemy.orm import Session

from agent.docker_monitor import DockerMonitor
from agent.system_monitor import SystemMonitor
from backend.models import Container, ContainerMetric, HostMetric
from backend.services.auth_service import purge_expired_sessions

logger = logging.getLogger(__name__)


class MetricsCollector:
    """Periodically collects host and container metrics and stores them in SQLite."""

    def __init__(
        self,
        docker_monitor: DockerMonitor,
        system_monitor: SystemMonitor,
        session_factory: Callable[[], Session],
        container_interval: int = 5,
        host_interval: int = 5,
        disk_interval: int = 30,
        restart_interval: int = 10,
        retention_days: int = 7,
        cleanup_interval: int = 3600,
    ) -> None:
        self.docker_monitor = docker_monitor
        self.system_monitor = system_monitor
        self.session_factory = session_factory

        self.container_interval = max(2, int(container_interval))
        self.host_interval = max(2, int(host_interval))
        self.disk_interval = max(5, int(disk_interval))
        self.restart_interval = max(5, int(restart_interval))
        self.retention_days = max(1, int(retention_days))
        self.cleanup_interval = max(60, int(cleanup_interval))

        self._stop_event = threading.Event()
        self._thread: Optional[threading.Thread] = None
        self._lock = threading.Lock()

        self._latest_host_metrics: Optional[Dict[str, Any]] = None
        self._latest_containers: List[Dict[str, Any]] = []
        self._last_run_at: Optional[datetime] = None

    @property
    def is_running(self) -> bool:
        return self._thread is not None and self._thread.is_alive()

    @property
    def last_run_at(self) -> Optional[datetime]:
        with self._lock:
            return self._last_run_at

    def get_latest_host_metrics(self) -> Dict[str, Any]:
        with self._lock:
            if self._latest_host_metrics is not None:
                return dict(self._latest_host_metrics)
        return self.system_monitor.collect_metrics(disk_max_age=self.disk_interval)

    def get_latest_containers(self) -> List[Dict[str, Any]]:
        with self._lock:
            return [dict(item) for item in self._latest_containers]

    def start(self) -> None:
        if self.is_running:
            return
        self._stop_event.clear()
        self._thread = threading.Thread(
            target=self._run_loop,
            name="cg-metrics-collector",
            daemon=True,
        )
        self._thread.start()
        logger.info(
            "Background metrics collector started (host=%ss, containers=%ss, disk=%ss, restarts=%ss, retention=%sd)",
            self.host_interval,
            self.container_interval,
            self.disk_interval,
            self.restart_interval,
            self.retention_days,
        )

    def stop(self, timeout: float = 5.0) -> None:
        self._stop_event.set()
        if self._thread is not None and self._thread.is_alive():
            self._thread.join(timeout=timeout)
        self._thread = None
        logger.info("Background metrics collector stopped.")

    def collect_host_once(self, force_disk: bool = False) -> None:
        try:
            metrics = self.system_monitor.collect_metrics(
                force_disk_refresh=force_disk,
                disk_max_age=self.disk_interval,
            )
            with self._lock:
                self._latest_host_metrics = metrics
                self._last_run_at = datetime.now(timezone.utc)

            db = self.session_factory()
            try:
                row = HostMetric(
                    cpu=metrics["cpu_percent"],
                    ram=metrics["ram_percent"],
                    disk=metrics["disk_percent"],
                    network_rx_bytes=metrics["network_rx_bytes"],
                    network_tx_bytes=metrics["network_tx_bytes"],
                    ram_used_bytes=metrics["ram_used_bytes"],
                    ram_total_bytes=metrics["ram_total_bytes"],
                    disk_used_bytes=metrics["disk_used_bytes"],
                    disk_total_bytes=metrics["disk_total_bytes"],
                    timestamp=metrics["timestamp"],
                )
                db.add(row)
                db.commit()
            finally:
                db.close()
        except Exception as exc:
            logger.warning("Host metrics collection failed: %s", exc)

    def collect_containers_once(self) -> None:
        try:
            items = self.docker_monitor.list_containers(include_stats=True)
            now = datetime.now(timezone.utc)

            # Update in-memory snapshot even if list is empty (e.g., all removed or Docker down)
            with self._lock:
                self._latest_containers = items
                self._last_run_at = now

            if not items:
                return

            db = self.session_factory()
            try:
                for item in items:
                    cid = item["container_id"]
                    existing = db.get(Container, cid)
                    if existing is None:
                        existing = Container(
                            container_id=cid,
                            short_id=item["short_id"],
                            name=item["name"],
                            image=item["image"],
                            status=item["status"],
                            health=item["health"],
                            restart_count=item["restart_count"],
                            last_seen=now,
                        )
                        db.add(existing)
                    else:
                        existing.short_id = item["short_id"]
                        existing.name = item["name"]
                        existing.image = item["image"]
                        existing.status = item["status"]
                        existing.health = item["health"]
                        existing.restart_count = item["restart_count"]
                        existing.last_seen = now

                    metric_row = ContainerMetric(
                        container_id=cid,
                        cpu=item["cpu_percent"],
                        memory=item["memory_mb"],
                        memory_limit=item["memory_limit_mb"],
                        memory_percent=item["memory_percent"],
                        network_rx_bytes=item["network_rx_bytes"],
                        network_tx_bytes=item["network_tx_bytes"],
                        timestamp=now,
                    )
                    db.add(metric_row)

                db.commit()
            finally:
                db.close()
        except Exception as exc:
            logger.warning("Container metrics collection failed: %s", exc)

    def refresh_restart_counts_once(self) -> None:
        try:
            counts = self.docker_monitor.get_restart_counts()
            if not counts:
                return

            with self._lock:
                for item in self._latest_containers:
                    cid = item["container_id"]
                    if cid in counts:
                        item["restart_count"] = counts[cid]

            db = self.session_factory()
            try:
                for cid, count in counts.items():
                    row = db.get(Container, cid)
                    if row is not None and row.restart_count != count:
                        row.restart_count = count
                db.commit()
            finally:
                db.close()
        except Exception as exc:
            logger.debug("Restart count refresh failed: %s", exc)

    def cleanup_expired_metrics(self) -> Dict[str, int]:
        """Delete host and container metric records older than retention_days."""
        cutoff = datetime.now(timezone.utc) - timedelta(days=self.retention_days)
        removed_host = 0
        removed_container = 0
        removed_sessions = 0
        db = self.session_factory()
        try:
            res_host = db.execute(delete(HostMetric).where(HostMetric.timestamp < cutoff))
            res_cont = db.execute(delete(ContainerMetric).where(ContainerMetric.timestamp < cutoff))
            removed_host = res_host.rowcount or 0
            removed_container = res_cont.rowcount or 0
            db.commit()
            removed_sessions = purge_expired_sessions(db)
            if removed_host or removed_container or removed_sessions:
                logger.info(
                    "Retention cleanup removed %d host_metrics, %d container_metrics, %d expired sessions (older than %d days).",
                    removed_host,
                    removed_container,
                    removed_sessions,
                    self.retention_days,
                )
        except Exception as exc:
            logger.warning("Retention cleanup failed: %s", exc)
        finally:
            db.close()
        return {
            "host_metrics": removed_host,
            "container_metrics": removed_container,
            "sessions": removed_sessions,
        }

    def _run_loop(self) -> None:
        # Initial synchronous sweep so dashboard immediately has real data
        self.collect_host_once(force_disk=True)
        self.collect_containers_once()
        self.cleanup_expired_metrics()

        now = time.monotonic()
        next_host = now + self.host_interval
        next_containers = now + self.container_interval
        next_disk = now + self.disk_interval
        next_restarts = now + self.restart_interval
        next_cleanup = now + self.cleanup_interval

        while not self._stop_event.is_set():
            now = time.monotonic()

            if now >= next_disk:
                try:
                    self.system_monitor.refresh_disks()
                except Exception as exc:
                    logger.debug("Disk refresh failed: %s", exc)
                next_disk = now + self.disk_interval

            if now >= next_host:
                self.collect_host_once(force_disk=False)
                next_host = now + self.host_interval

            if now >= next_containers:
                self.collect_containers_once()
                next_containers = now + self.container_interval

            if now >= next_restarts:
                self.refresh_restart_counts_once()
                next_restarts = now + self.restart_interval

            if now >= next_cleanup:
                self.cleanup_expired_metrics()
                next_cleanup = now + self.cleanup_interval

            self._stop_event.wait(timeout=1.0)
