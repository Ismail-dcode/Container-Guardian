"""Linux host resource monitor using PSUtil with host /proc and / mounts."""

from __future__ import annotations

import logging
import os
import platform
import socket
import time
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional

import psutil

logger = logging.getLogger(__name__)

# Filesystem types to ignore when enumerating host disks
IGNORED_FS_TYPES = {
    "autofs",
    "binfmt_misc",
    "bpf",
    "cgroup",
    "cgroup2",
    "configfs",
    "debugfs",
    "devpts",
    "devtmpfs",
    "fusectl",
    "hugetlbfs",
    "mqueue",
    "nsfs",
    "overlay",
    "proc",
    "pstore",
    "rpc_pipefs",
    "securityfs",
    "selinuxfs",
    "squashfs",
    "sysfs",
    "tmpfs",
    "tracefs",
}

IGNORED_MOUNT_PREFIXES = (
    "/proc",
    "/sys",
    "/dev",
    "/run",
    "/var/lib/docker/overlay2",
    "/var/lib/docker/containers",
)


class SystemMonitor:
    """Monitors host CPU, memory, disks, network, OS, kernel, and uptime."""

    def __init__(self, host_proc_path: str = "/host/proc", host_root_path: str = "/host/root") -> None:
        self.host_proc_path = host_proc_path
        self.host_root_path = host_root_path
        self.using_host_proc = self._has_valid_host_proc()
        self.using_host_root = os.path.isdir(host_root_path)

        if self.using_host_proc:
            os.environ["PSUTIL_PROCFS_PATH"] = self.host_proc_path
            if hasattr(psutil, "PROCFS_PATH"):
                psutil.PROCFS_PATH = self.host_proc_path
            logger.info("SystemMonitor using host procfs at %s", self.host_proc_path)
        else:
            os.environ.pop("PSUTIL_PROCFS_PATH", None)
            if hasattr(psutil, "PROCFS_PATH"):
                psutil.PROCFS_PATH = "/proc"
            logger.info(
                "Host procfs %s not mounted; falling back to local /proc metrics.",
                self.host_proc_path,
            )

        # Prime cpu_percent so subsequent non-blocking calls return meaningful deltas
        try:
            psutil.cpu_percent(interval=None)
        except Exception:
            pass

        self._cached_disks: List[Dict[str, Any]] = []
        self._cached_disk_summary: Dict[str, Any] = {
            "disk_total_bytes": 0,
            "disk_used_bytes": 0,
            "disk_available_bytes": 0,
            "disk_percent": 0.0,
        }
        self._last_disk_refresh: float = 0.0

    def _has_valid_host_proc(self) -> bool:
        stat_file = os.path.join(self.host_proc_path, "stat")
        mem_file = os.path.join(self.host_proc_path, "meminfo")
        return os.path.isfile(stat_file) and os.path.isfile(mem_file)

    def _read_text_file(self, path: str) -> Optional[str]:
        try:
            p = Path(path)
            if p.is_file():
                return p.read_text(encoding="utf-8", errors="replace").strip()
        except OSError:
            return None
        return None

    def get_hostname(self) -> str:
        # Prefer host /etc/hostname via /host/root or /host/proc/sys/kernel/hostname
        for candidate in (
            os.path.join(self.host_proc_path, "sys", "kernel", "hostname"),
            os.path.join(self.host_root_path, "etc", "hostname"),
        ):
            val = self._read_text_file(candidate)
            if val:
                return val.splitlines()[0].strip()
        return socket.gethostname()

    def get_os_info(self) -> tuple[str, str]:
        os_release_paths = [
            os.path.join(self.host_root_path, "etc", "os-release"),
            "/etc/os-release",
        ]
        for path in os_release_paths:
            content = self._read_text_file(path)
            if not content:
                continue
            data: Dict[str, str] = {}
            for line in content.splitlines():
                if "=" in line and not line.strip().startswith("#"):
                    k, v = line.split("=", 1)
                    data[k.strip()] = v.strip().strip('"')
            pretty = data.get("PRETTY_NAME")
            name = data.get("NAME") or platform.system()
            version = data.get("VERSION_ID") or data.get("VERSION") or platform.release()
            return (pretty or name, version)
        return (platform.system(), platform.version())

    def get_kernel_version(self) -> str:
        if self.using_host_proc:
            osrelease = self._read_text_file(os.path.join(self.host_proc_path, "sys", "kernel", "osrelease"))
            if osrelease:
                return osrelease.splitlines()[0].strip()
        return platform.release()

    def get_uptime_and_boot_time(self) -> tuple[float, datetime]:
        now = time.time()
        if self.using_host_proc:
            uptime_raw = self._read_text_file(os.path.join(self.host_proc_path, "uptime"))
            if uptime_raw:
                try:
                    uptime_sec = float(uptime_raw.split()[0])
                    boot_ts = max(0.0, now - uptime_sec)
                    return round(uptime_sec, 1), datetime.fromtimestamp(boot_ts, tz=timezone.utc)
                except (ValueError, IndexError):
                    pass
        try:
            boot_ts = psutil.boot_time()
            uptime_sec = max(0.0, now - boot_ts)
            return round(uptime_sec, 1), datetime.fromtimestamp(boot_ts, tz=timezone.utc)
        except Exception:
            return 0.0, datetime.now(timezone.utc)

    def _discover_host_disks(self) -> tuple[Dict[str, Any], List[Dict[str, Any]]]:
        """Discover relevant host mount points and compute aggregate disk stats."""
        partitions: List[Dict[str, Any]] = []
        seen_devices: set[str] = set()
        seen_mounts: set[str] = set()

        mount_candidates: List[tuple[str, str, str]] = []

        # Parse host /proc/mounts when mounted to accurately see host mount points
        host_mounts_file = os.path.join(self.host_proc_path, "mounts")
        if self.using_host_proc and self.using_host_root and os.path.isfile(host_mounts_file):
            try:
                content = Path(host_mounts_file).read_text(encoding="utf-8", errors="replace")
                for line in content.splitlines():
                    parts = line.split()
                    if len(parts) < 3:
                        continue
                    device, mountpoint, fstype = parts[0], parts[1], parts[2]
                    if fstype in IGNORED_FS_TYPES:
                        continue
                    if not device.startswith("/dev/"):
                        continue
                    if any(mountpoint.startswith(prefix) for prefix in IGNORED_MOUNT_PREFIXES):
                        continue
                    mount_candidates.append((device, mountpoint, fstype))
            except OSError as exc:
                logger.debug("Failed reading host mounts: %s", exc)

        # Fallback to psutil disk_partitions
        if not mount_candidates:
            try:
                for p in psutil.disk_partitions(all=False):
                    if p.fstype in IGNORED_FS_TYPES:
                        continue
                    mount_candidates.append((p.device, p.mountpoint, p.fstype))
            except Exception as exc:
                logger.debug("psutil.disk_partitions failed: %s", exc)

        primary_root: Optional[Dict[str, Any]] = None
        for device, display_mount, fstype in mount_candidates:
            # Resolve actual accessible path inside container
            if self.using_host_root and not display_mount.startswith(self.host_root_path):
                probe_path = (
                    self.host_root_path
                    if display_mount == "/"
                    else os.path.join(self.host_root_path, display_mount.lstrip("/"))
                )
            else:
                probe_path = display_mount

            if device in seen_devices and display_mount != "/":
                continue
            if display_mount in seen_mounts:
                continue
            if not os.path.exists(probe_path):
                continue

            try:
                usage = psutil.disk_usage(probe_path)
            except (PermissionError, OSError):
                continue

            if usage.total <= 0:
                continue

            entry = {
                "device": device,
                "mountpoint": display_mount,
                "fstype": fstype,
                "total_bytes": int(usage.total),
                "used_bytes": int(usage.used),
                "free_bytes": int(usage.free),
                "percent": round(float(usage.percent), 2),
            }
            partitions.append(entry)
            seen_devices.add(device)
            seen_mounts.add(display_mount)
            if display_mount == "/":
                primary_root = entry

        # Ultimate fallback: measure /host/root or /
        if not partitions:
            fallback_path = self.host_root_path if self.using_host_root else (
                os.path.abspath(os.sep)
            )
            try:
                usage = psutil.disk_usage(fallback_path)
                entry = {
                    "device": fallback_path,
                    "mountpoint": "/",
                    "fstype": "unknown",
                    "total_bytes": int(usage.total),
                    "used_bytes": int(usage.used),
                    "free_bytes": int(usage.free),
                    "percent": round(float(usage.percent), 2),
                }
                partitions.append(entry)
                primary_root = entry
            except Exception as exc:
                logger.warning("Fallback disk_usage failed for %s: %s", fallback_path, exc)

        if primary_root is not None:
            summary = {
                "disk_total_bytes": primary_root["total_bytes"],
                "disk_used_bytes": primary_root["used_bytes"],
                "disk_available_bytes": primary_root["free_bytes"],
                "disk_percent": primary_root["percent"],
            }
        elif partitions:
            total = sum(p["total_bytes"] for p in partitions)
            used = sum(p["used_bytes"] for p in partitions)
            free = sum(p["free_bytes"] for p in partitions)
            summary = {
                "disk_total_bytes": total,
                "disk_used_bytes": used,
                "disk_available_bytes": free,
                "disk_percent": round((used / total) * 100.0, 2) if total > 0 else 0.0,
            }
        else:
            summary = {
                "disk_total_bytes": 0,
                "disk_used_bytes": 0,
                "disk_available_bytes": 0,
                "disk_percent": 0.0,
            }

        return summary, partitions

    def refresh_disks(self) -> tuple[Dict[str, Any], List[Dict[str, Any]]]:
        summary, partitions = self._discover_host_disks()
        self._cached_disk_summary = summary
        self._cached_disks = partitions
        self._last_disk_refresh = time.monotonic()
        return summary, partitions

    def collect_network_bytes(self) -> tuple[int, int]:
        try:
            net = psutil.net_io_counters(pernic=False)
            if net:
                return int(net.bytes_recv), int(net.bytes_sent)
        except Exception as exc:
            logger.debug("Failed to read host network counters: %s", exc)
        return 0, 0

    def collect_metrics(self, force_disk_refresh: bool = False, disk_max_age: float = 30.0) -> Dict[str, Any]:
        """Collect current host CPU, RAM, disk, and network metrics."""
        try:
            cpu_pct = round(float(psutil.cpu_percent(interval=None)), 2)
        except Exception:
            cpu_pct = 0.0

        cpu_count = psutil.cpu_count(logical=True) or 1
        cpu_freq_mhz: Optional[float] = None
        try:
            freq = psutil.cpu_freq()
            if freq and freq.current:
                cpu_freq_mhz = round(float(freq.current), 1)
        except Exception:
            pass

        try:
            mem = psutil.virtual_memory()
            ram_total = int(mem.total)
            ram_available = int(mem.available)
            ram_used = int(mem.used)
            ram_percent = round(float(mem.percent), 2)
        except Exception:
            ram_total = ram_available = ram_used = 0
            ram_percent = 0.0

        if force_disk_refresh or (time.monotonic() - self._last_disk_refresh) >= disk_max_age or not self._cached_disks:
            disk_summary, disks = self.refresh_disks()
        else:
            disk_summary, disks = self._cached_disk_summary, self._cached_disks

        rx_bytes, tx_bytes = self.collect_network_bytes()

        return {
            "cpu_percent": cpu_pct,
            "cpu_count": cpu_count,
            "cpu_freq_mhz": cpu_freq_mhz,
            "ram_total_bytes": ram_total,
            "ram_used_bytes": ram_used,
            "ram_available_bytes": ram_available,
            "ram_percent": ram_percent,
            "disk_total_bytes": disk_summary["disk_total_bytes"],
            "disk_used_bytes": disk_summary["disk_used_bytes"],
            "disk_available_bytes": disk_summary["disk_available_bytes"],
            "disk_percent": disk_summary["disk_percent"],
            "network_rx_bytes": rx_bytes,
            "network_tx_bytes": tx_bytes,
            "disks": disks,
            "using_host_proc": self.using_host_proc,
            "using_host_root": self.using_host_root,
            "timestamp": datetime.now(timezone.utc),
        }

    def collect_system_info(self, docker_available: bool = False, docker_version: Optional[str] = None) -> Dict[str, Any]:
        os_name, os_version = self.get_os_info()
        uptime_seconds, boot_time = self.get_uptime_and_boot_time()
        try:
            total_mem = int(psutil.virtual_memory().total)
        except Exception:
            total_mem = 0

        return {
            "hostname": self.get_hostname(),
            "os_name": os_name,
            "os_version": os_version,
            "kernel_version": self.get_kernel_version(),
            "architecture": platform.machine(),
            "uptime_seconds": uptime_seconds,
            "boot_time": boot_time,
            "cpu_count_logical": psutil.cpu_count(logical=True) or 1,
            "cpu_count_physical": psutil.cpu_count(logical=False),
            "total_memory_bytes": total_mem,
            "using_host_proc": self.using_host_proc,
            "using_host_root": self.using_host_root,
            "docker_available": docker_available,
            "docker_version": docker_version,
        }
