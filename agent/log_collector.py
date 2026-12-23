"""On-demand Docker container stdout/stderr log collector with parsing and filtering."""

from __future__ import annotations

import logging
import re
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional

from docker.errors import APIError, DockerException, NotFound

from agent.docker_monitor import DockerMonitor

logger = logging.getLogger(__name__)

# Matches Docker's RFC3339Nano timestamp prefix when timestamps=True
TIMESTAMP_RE = re.compile(r"^(\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?Z)\s*(.*)$")

ERROR_RE = re.compile(r"\b(error|err|fatal|critical|crit|panic|exception|traceback)\b", re.IGNORECASE)
WARN_RE = re.compile(r"\b(warn|warning|deprecated)\b", re.IGNORECASE)
DEBUG_RE = re.compile(r"\b(debug|trace)\b", re.IGNORECASE)

UNSUPPORTED_DRIVERS = {"none", "syslog", "gelf", "fluentd", "awslogs", "splunk", "etwlogs", "gcplogs", "logentries"}


def detect_log_level(message: str) -> str:
    """Best-effort log level detection for filtering."""
    if ERROR_RE.search(message):
        return "ERROR"
    if WARN_RE.search(message):
        return "WARNING"
    if DEBUG_RE.search(message):
        return "DEBUG"
    return "INFO"


def parse_log_line(raw_line: str, stream: str = "stdout") -> Dict[str, Any]:
    """Parse a single Docker log line into timestamp, stream, level, and message."""
    timestamp: Optional[str] = None
    message = raw_line.rstrip("\r\n")

    match = TIMESTAMP_RE.match(message)
    if match:
        timestamp = match.group(1)
        message = match.group(2)

    level = detect_log_level(message)
    if stream == "stderr" and level == "INFO":
        level = "WARNING"

    return {
        "timestamp": timestamp,
        "stream": stream,
        "level": level,
        "message": message,
    }


def _decode_multiplexed_stream(raw_bytes: bytes) -> List[tuple[str, str]]:
    """Decode Docker multiplexed stdout/stderr frames if present, else plain UTF-8 lines."""
    if not raw_bytes:
        return []

    # Check whether the stream uses Docker's 8-byte multiplexed frame header:
    # byte 0: stream type (1=stdout, 2=stderr), bytes 1-3: zero padding, bytes 4-7: big-endian payload length
    if len(raw_bytes) >= 8 and raw_bytes[0] in (1, 2) and raw_bytes[1:4] == b"\x00\x00\x00":
        entries: List[tuple[str, str]] = []
        offset = 0
        total_len = len(raw_bytes)
        while offset + 8 <= total_len:
            stream_type = raw_bytes[offset]
            payload_len = int.from_bytes(raw_bytes[offset + 4 : offset + 8], byteorder="big")
            offset += 8
            if offset + payload_len > total_len:
                break
            chunk = raw_bytes[offset : offset + payload_len].decode("utf-8", errors="replace")
            offset += payload_len
            stream_name = "stderr" if stream_type == 2 else "stdout"
            for line in chunk.splitlines():
                if line:
                    entries.append((stream_name, line))
        if entries:
            return entries

    # TTY containers return unmultiplexed plain text
    text = raw_bytes.decode("utf-8", errors="replace")
    return [("stdout", line) for line in text.splitlines() if line]


class LogCollector:
    """Fetches, parses, searches, and filters Docker logs on demand."""

    def __init__(self, docker_monitor: DockerMonitor, default_tail: int = 200, max_tail: int = 1000) -> None:
        self.docker_monitor = docker_monitor
        self.default_tail = default_tail
        self.max_tail = max_tail

    def fetch_logs(
        self,
        container_id: str,
        tail: Optional[int] = None,
        search: Optional[str] = None,
        level: Optional[str] = None,
    ) -> Dict[str, Any]:
        """Fetch container logs with graceful handling for unsupported drivers."""
        effective_tail = self.default_tail if tail is None else max(1, min(int(tail), self.max_tail))
        now = datetime.now(timezone.utc)

        client = self.docker_monitor.get_client()
        if client is None:
            return {
                "container_id": container_id,
                "container_name": container_id,
                "logging_driver": None,
                "supported": False,
                "message": f"Docker Engine unavailable: {self.docker_monitor.last_error or 'not connected'}",
                "total_lines": 0,
                "tail": effective_tail,
                "logs": [],
                "fetched_at": now,
            }

        try:
            container = client.containers.get(container_id)
        except NotFound:
            raise LookupError(f"Container '{container_id}' not found")
        except (DockerException, OSError) as exc:
            return {
                "container_id": container_id,
                "container_name": container_id,
                "logging_driver": None,
                "supported": False,
                "message": f"Failed to query Docker daemon: {exc}",
                "total_lines": 0,
                "tail": effective_tail,
                "logs": [],
                "fetched_at": now,
            }

        attrs = container.attrs or {}
        name = (getattr(container, "name", "") or attrs.get("Name", "")).lstrip("/")
        log_driver = ((attrs.get("HostConfig") or {}).get("LogConfig") or {}).get("Type")

        if log_driver and log_driver.lower() == "none":
            return {
                "container_id": container.id,
                "container_name": name,
                "logging_driver": log_driver,
                "supported": False,
                "message": "This container uses the 'none' logging driver; logs are disabled.",
                "total_lines": 0,
                "tail": effective_tail,
                "logs": [],
                "fetched_at": now,
            }

        try:
            # demux=False returns raw stream; detect TTY mode first for reliable stdout/stderr tagging
            is_tty = bool((attrs.get("Config") or {}).get("Tty", False))
            if is_tty:
                raw_bytes = container.logs(stdout=True, stderr=True, timestamps=True, tail=effective_tail)
                raw_pairs = _decode_multiplexed_stream(raw_bytes)
            else:
                stdout_bytes, stderr_bytes = container.logs(
                    stdout=True,
                    stderr=True,
                    timestamps=True,
                    tail=effective_tail,
                    demux=True,
                )
                raw_pairs = []
                if stdout_bytes:
                    for line in stdout_bytes.decode("utf-8", errors="replace").splitlines():
                        if line:
                            raw_pairs.append(("stdout", line))
                if stderr_bytes:
                    for line in stderr_bytes.decode("utf-8", errors="replace").splitlines():
                        if line:
                            raw_pairs.append(("stderr", line))
        except APIError as exc:
            err_text = str(exc)
            if "configured logging driver does not support reading" in err_text.lower():
                return {
                    "container_id": container.id,
                    "container_name": name,
                    "logging_driver": log_driver,
                    "supported": False,
                    "message": (
                        f"Logging driver '{log_driver or 'unknown'}' does not support reading logs via Docker API."
                    ),
                    "total_lines": 0,
                    "tail": effective_tail,
                    "logs": [],
                    "fetched_at": now,
                }
            return {
                "container_id": container.id,
                "container_name": name,
                "logging_driver": log_driver,
                "supported": False,
                "message": f"Unable to read logs: {err_text}",
                "total_lines": 0,
                "tail": effective_tail,
                "logs": [],
                "fetched_at": now,
            }
        except (DockerException, OSError) as exc:
            return {
                "container_id": container.id,
                "container_name": name,
                "logging_driver": log_driver,
                "supported": False,
                "message": f"Error fetching logs: {exc}",
                "total_lines": 0,
                "tail": effective_tail,
                "logs": [],
                "fetched_at": now,
            }

        parsed = [parse_log_line(line, stream=stream) for stream, line in raw_pairs]

        # Sort chronologically when timestamps are available
        if any(entry["timestamp"] for entry in parsed):
            parsed.sort(key=lambda e: e["timestamp"] or "")

        if search and search.strip():
            needle = search.strip().lower()
            parsed = [e for e in parsed if needle in e["message"].lower()]

        if level and level.strip().upper() not in ("ALL", ""):
            wanted = level.strip().upper()
            parsed = [e for e in parsed if e["level"] == wanted]

        return {
            "container_id": container.id,
            "container_name": name,
            "logging_driver": log_driver,
            "supported": True,
            "message": None,
            "total_lines": len(parsed),
            "tail": effective_tail,
            "logs": parsed,
            "fetched_at": now,
        }
