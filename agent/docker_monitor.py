"""Docker Engine container discovery and metrics collector."""

from __future__ import annotations

import logging
import os
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional

import docker
from docker.errors import APIError, DockerException, NotFound

logger = logging.getLogger(__name__)


def _parse_iso_timestamp(value: Optional[str]) -> Optional[datetime]:
    if not value or value.startswith("0001-01-01"):
        return None
    try:
        normalized = value.replace("Z", "+00:00")
        # Docker can return nanosecond precision; Python 3.12 handles microseconds safely
        if "." in normalized:
            head, tail = normalized.split(".", 1)
            tz_pos = -1
            for sep in ("+", "-"):
                idx = tail.find(sep)
                if idx != -1:
                    tz_pos = idx
                    break
            if tz_pos != -1:
                frac = tail[:tz_pos][:6]
                tz = tail[tz_pos:]
                normalized = f"{head}.{frac}{tz}"
            else:
                normalized = f"{head}.{tail[:6]}"
        dt = datetime.fromisoformat(normalized)
        if dt.tzinfo is None:
            dt = dt.replace(tzinfo=timezone.utc)
        return dt
    except ValueError:
        return None


def calculate_cpu_percent(stats: Dict[str, Any]) -> Optional[float]:
    """Calculate container CPU percentage using the standard Docker CLI formula."""
    try:
        cpu_stats = stats.get("cpu_stats") or {}
        precpu_stats = stats.get("precpu_stats") or {}

        cpu_usage = cpu_stats.get("cpu_usage") or {}
        precpu_usage = precpu_stats.get("cpu_usage") or {}

        cpu_total = cpu_usage.get("total_usage")
        precpu_total = precpu_usage.get("total_usage")
        system_cpu = cpu_stats.get("system_cpu_usage")
        presystem_cpu = precpu_stats.get("system_cpu_usage")

        if None in (cpu_total, precpu_total, system_cpu, presystem_cpu):
            return None

        cpu_delta = float(cpu_total) - float(precpu_total)
        system_delta = float(system_cpu) - float(presystem_cpu)

        if system_delta <= 0.0 or cpu_delta < 0.0:
            return 0.0

        online_cpus = cpu_stats.get("online_cpus")
        if not online_cpus:
            percpu = cpu_usage.get("percpu_usage")
            if isinstance(percpu, list) and len(percpu) > 0:
                online_cpus = len(percpu)
            else:
                online_cpus = 1

        pct = (cpu_delta / system_delta) * float(online_cpus) * 100.0
        return round(max(0.0, pct), 2)
    except (TypeError, ValueError, ZeroDivisionError):
        return None


def calculate_memory_stats(stats: Dict[str, Any]) -> tuple[Optional[float], Optional[float], Optional[float]]:
    """Return (memory_mb, memory_limit_mb, memory_percent)."""
    try:
        mem = stats.get("memory_stats") or {}
        raw_usage = mem.get("usage")
        raw_limit = mem.get("limit")
        if raw_usage is None or raw_limit is None or raw_limit <= 0:
            return None, None, None

        mem_detail = mem.get("stats") or {}
        # cgroups v2 reports inactive_file; cgroups v1 reports total_inactive_file or cache
        cache = (
            mem_detail.get("inactive_file")
            or mem_detail.get("total_inactive_file")
            or mem_detail.get("cache")
            or 0
        )
        effective_usage = max(0.0, float(raw_usage) - float(cache))
        limit = float(raw_limit)

        usage_mb = round(effective_usage / (1024 * 1024), 2)
        limit_mb = round(limit / (1024 * 1024), 2)
        pct = round((effective_usage / limit) * 100.0, 2)
        return usage_mb, limit_mb, pct
    except (TypeError, ValueError, ZeroDivisionError):
        return None, None, None


def calculate_network_bytes(stats: Dict[str, Any]) -> tuple[Optional[int], Optional[int]]:
    """Aggregate (rx_bytes, tx_bytes) across all container network interfaces."""
    networks = stats.get("networks")
    if not isinstance(networks, dict) or not networks:
        return None, None
    rx_total = 0
    tx_total = 0
    for iface_stats in networks.values():
        if not isinstance(iface_stats, dict):
            continue
        rx_total += int(iface_stats.get("rx_bytes") or 0)
        tx_total += int(iface_stats.get("tx_bytes") or 0)
    return rx_total, tx_total


def _extract_image_name(container: Any) -> str:
    attrs = getattr(container, "attrs", {}) or {}
    config = attrs.get("Config") or {}
    tags = getattr(container.image, "tags", None) if getattr(container, "image", None) else None
    if tags:
        return str(tags[0])
    if config.get("Image"):
        return str(config["Image"])
    image_id = attrs.get("Image")
    if isinstance(image_id, str) and image_id:
        return image_id.replace("sha256:", "")[:12]
    return "unknown"


def _extract_health_status(attrs: Dict[str, Any]) -> str:
    state = attrs.get("State") or {}
    health = state.get("Health")
    if isinstance(health, dict) and health.get("Status"):
        return str(health["Status"]).lower()
    return "none"


def _format_ports(attrs: Dict[str, Any]) -> List[str]:
    ports_map = (attrs.get("NetworkSettings") or {}).get("Ports") or {}
    formatted: List[str] = []
    for container_port, bindings in ports_map.items():
        if bindings:
            for bind in bindings:
                host_ip = bind.get("HostIp") or "0.0.0.0"
                host_port = bind.get("HostPort") or ""
                formatted.append(f"{host_ip}:{host_port}->{container_port}")
        else:
            formatted.append(f"{container_port} (exposed)")
    return sorted(formatted)


def _format_mounts(attrs: Dict[str, Any]) -> List[str]:
    mounts = attrs.get("Mounts") or []
    result: List[str] = []
    for m in mounts:
        src = m.get("Source") or m.get("Name") or ""
        dst = m.get("Destination") or ""
        mode = "rw" if m.get("RW", True) else "ro"
        result.append(f"{src}:{dst}:{mode}")
    return result


class DockerMonitor:
    """Thread-safe wrapper around the Docker SDK for read-only container monitoring."""

    def __init__(self, socket_path: str = "/var/run/docker.sock", timeout: int = 10) -> None:
        self.socket_path = socket_path
        self.timeout = timeout
        self._client: Optional[docker.DockerClient] = None
        self.last_error: Optional[str] = None
        self.connected: bool = False

    @property
    def base_url(self) -> str:
        if self.socket_path.startswith(("unix://", "tcp://", "http://", "https://")):
            return self.socket_path
        return f"unix://{self.socket_path}"

    def _get_client(self) -> Optional[docker.DockerClient]:
        if self._client is not None:
            return self._client
        try:
            if not self.socket_path.startswith(("tcp://", "http://", "https://")):
                raw_path = self.socket_path.replace("unix://", "")
                if not os.path.exists(raw_path):
                    self.connected = False
                    self.last_error = f"Docker socket not found at {raw_path}"
                    return None
            self._client = docker.DockerClient(base_url=self.base_url, timeout=self.timeout)
            self._client.ping()
            self.connected = True
            self.last_error = None
            return self._client
        except (DockerException, OSError) as exc:
            self._client = None
            self.connected = False
            self.last_error = str(exc)
            logger.debug("Docker connection failed: %s", exc)
            return None

    def get_client(self) -> Optional[docker.DockerClient]:
        """Public accessor for log collector and version queries."""
        return self._get_client()

    def ping(self) -> bool:
        client = self._get_client()
        if client is None:
            return False
        try:
            client.ping()
            self.connected = True
            self.last_error = None
            return True
        except (DockerException, OSError) as exc:
            self._client = None
            self.connected = False
            self.last_error = str(exc)
            return False

    def get_version(self) -> Optional[str]:
        client = self._get_client()
        if client is None:
            return None
        try:
            info = client.version()
            return info.get("Version")
        except (DockerException, OSError):
            return None

    def list_containers(self, include_stats: bool = True) -> List[Dict[str, Any]]:
        """Discover all host containers (running and stopped)."""
        client = self._get_client()
        if client is None:
            return []

        results: List[Dict[str, Any]] = []
        now = datetime.now(timezone.utc)
        try:
            containers = client.containers.list(all=True)
            self.connected = True
            self.last_error = None
        except (DockerException, OSError) as exc:
            self._client = None
            self.connected = False
            self.last_error = str(exc)
            logger.warning("Failed to list Docker containers: %s", exc)
            return []

        for container in containers:
            try:
                attrs = container.attrs or {}
                state = attrs.get("State") or {}
                status_str = str(getattr(container, "status", None) or state.get("Status") or "unknown").lower()
                raw_name = getattr(container, "name", "") or attrs.get("Name", "")
                name = raw_name.lstrip("/") or container.short_id

                item: Dict[str, Any] = {
                    "container_id": container.id,
                    "short_id": container.short_id,
                    "name": name,
                    "image": _extract_image_name(container),
                    "status": status_str,
                    "health": _extract_health_status(attrs),
                    "restart_count": int(attrs.get("RestartCount") or 0),
                    "cpu_percent": None,
                    "memory_mb": None,
                    "memory_limit_mb": None,
                    "memory_percent": None,
                    "network_rx_bytes": None,
                    "network_tx_bytes": None,
                    "created_at": _parse_iso_timestamp(attrs.get("Created")),
                    "last_seen": now,
                }

                if include_stats and status_str == "running":
                    try:
                        stats = container.stats(stream=False)
                        item["cpu_percent"] = calculate_cpu_percent(stats)
                        mem_mb, mem_limit_mb, mem_pct = calculate_memory_stats(stats)
                        item["memory_mb"] = mem_mb
                        item["memory_limit_mb"] = mem_limit_mb
                        item["memory_percent"] = mem_pct
                        rx, tx = calculate_network_bytes(stats)
                        item["network_rx_bytes"] = rx
                        item["network_tx_bytes"] = tx
                    except (NotFound, APIError, DockerException, OSError) as exc:
                        logger.debug("Unable to fetch stats for container %s: %s", name, exc)

                results.append(item)
            except NotFound:
                # Container disappeared mid-iteration
                continue
            except Exception as exc:
                logger.warning("Error reading container metadata: %s", exc)
                continue

        return results

    def get_container_detail(self, container_id: str) -> Optional[Dict[str, Any]]:
        """Fetch detailed inspection data for a single container by ID or name."""
        client = self._get_client()
        if client is None:
            return None
        try:
            container = client.containers.get(container_id)
            attrs = container.attrs or {}
            state = attrs.get("State") or {}
            config = attrs.get("Config") or {}
            host_config = attrs.get("HostConfig") or {}
            status_str = str(getattr(container, "status", None) or state.get("Status") or "unknown").lower()

            cpu_pct: Optional[float] = None
            mem_mb: Optional[float] = None
            mem_limit_mb: Optional[float] = None
            mem_pct: Optional[float] = None
            rx: Optional[int] = None
            tx: Optional[int] = None

            if status_str == "running":
                try:
                    stats = container.stats(stream=False)
                    cpu_pct = calculate_cpu_percent(stats)
                    mem_mb, mem_limit_mb, mem_pct = calculate_memory_stats(stats)
                    rx, tx = calculate_network_bytes(stats)
                except (NotFound, APIError, DockerException, OSError):
                    pass

            cmd = config.get("Cmd")
            cmd_str = " ".join(cmd) if isinstance(cmd, list) else (str(cmd) if cmd else None)
            restart_pol = (host_config.get("RestartPolicy") or {}).get("Name") or "no"
            log_driver = (host_config.get("LogConfig") or {}).get("Type")

            networks = list(((attrs.get("NetworkSettings") or {}).get("Networks") or {}).keys())

            return {
                "container_id": container.id,
                "short_id": container.short_id,
                "name": (getattr(container, "name", "") or attrs.get("Name", "")).lstrip("/"),
                "image": _extract_image_name(container),
                "status": status_str,
                "health": _extract_health_status(attrs),
                "restart_count": int(attrs.get("RestartCount") or 0),
                "cpu_percent": cpu_pct,
                "memory_mb": mem_mb,
                "memory_limit_mb": mem_limit_mb,
                "memory_percent": mem_pct,
                "network_rx_bytes": rx,
                "network_tx_bytes": tx,
                "created_at": _parse_iso_timestamp(attrs.get("Created")),
                "started_at": _parse_iso_timestamp(state.get("StartedAt")),
                "finished_at": _parse_iso_timestamp(state.get("FinishedAt")),
                "exit_code": state.get("ExitCode"),
                "ports": _format_ports(attrs),
                "mounts": _format_mounts(attrs),
                "networks": networks,
                "logging_driver": log_driver,
                "command": cmd_str,
                "restart_policy": restart_pol,
                "last_seen": datetime.now(timezone.utc),
            }
        except NotFound:
            return None
        except (DockerException, OSError) as exc:
            self.last_error = str(exc)
            logger.warning("Failed to inspect container %s: %s", container_id, exc)
            return None

    def get_restart_counts(self) -> Dict[str, int]:
        """Lightweight lookup of container_id -> restart_count."""
        client = self._get_client()
        if client is None:
            return {}
        counts: Dict[str, int] = {}
        try:
            for container in client.containers.list(all=True):
                try:
                    attrs = container.attrs or {}
                    counts[container.id] = int(attrs.get("RestartCount") or 0)
                except (NotFound, AttributeError):
                    continue
        except (DockerException, OSError) as exc:
            self.last_error = str(exc)
        return counts
