"""Unit tests for Docker monitor math, log parsing, and system monitoring."""

from agent.docker_monitor import (
    calculate_cpu_percent,
    calculate_memory_stats,
    calculate_network_bytes,
)
from agent.log_collector import detect_log_level, parse_log_line
from agent.system_monitor import SystemMonitor


def test_calculate_cpu_percent_normal():
    stats = {
        "cpu_stats": {
            "cpu_usage": {"total_usage": 200_000_000},
            "system_cpu_usage": 1_000_000_000,
            "online_cpus": 4,
        },
        "precpu_stats": {
            "cpu_usage": {"total_usage": 100_000_000},
            "system_cpu_usage": 500_000_000,
        },
    }
    # (100M / 500M) * 4 * 100 = 80.0%
    assert calculate_cpu_percent(stats) == 80.0


def test_calculate_cpu_percent_missing_fields():
    assert calculate_cpu_percent({}) is None
    assert calculate_cpu_percent({"cpu_stats": {}}) is None


def test_calculate_memory_stats_subtracts_inactive_file():
    stats = {
        "memory_stats": {
            "usage": 500 * 1024 * 1024,
            "limit": 1000 * 1024 * 1024,
            "stats": {"inactive_file": 100 * 1024 * 1024},
        }
    }
    usage_mb, limit_mb, pct = calculate_memory_stats(stats)
    assert usage_mb == 400.0
    assert limit_mb == 1000.0
    assert pct == 40.0


def test_calculate_memory_stats_unavailable():
    assert calculate_memory_stats({}) == (None, None, None)
    assert calculate_memory_stats({"memory_stats": {"usage": 100, "limit": 0}}) == (None, None, None)


def test_calculate_network_bytes():
    stats = {
        "networks": {
            "eth0": {"rx_bytes": 1024, "tx_bytes": 2048},
            "eth1": {"rx_bytes": 512, "tx_bytes": 256},
        }
    }
    assert calculate_network_bytes(stats) == (1536, 2304)
    assert calculate_network_bytes({}) == (None, None)


def test_detect_log_level_and_parse_line():
    raw = "2026-12-23T10:15:30.123456789Z ERROR Database connection failed"
    entry = parse_log_line(raw, stream="stderr")
    assert entry["timestamp"] == "2026-12-23T10:15:30.123456789Z"
    assert entry["level"] == "ERROR"
    assert entry["stream"] == "stderr"
    assert entry["message"] == "ERROR Database connection failed"

    assert detect_log_level("WARNING disk space low") == "WARNING"
    assert detect_log_level("Server started on port 8080") == "INFO"


def test_system_monitor_returns_valid_metrics():
    monitor = SystemMonitor(host_proc_path="/nonexistent/proc", host_root_path="/nonexistent/root")
    metrics = monitor.collect_metrics(force_disk_refresh=True)
    assert metrics["ram_total_bytes"] > 0
    assert 0.0 <= metrics["ram_percent"] <= 100.0
    assert metrics["cpu_count"] >= 1
    assert isinstance(metrics["disks"], list)
