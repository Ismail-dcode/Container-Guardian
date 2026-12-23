"""Pydantic response and request schemas for Container Guardian V1."""

from __future__ import annotations

from datetime import datetime
from typing import Any, List, Optional

from pydantic import BaseModel, ConfigDict, Field


class HealthResponse(BaseModel):
    status: str
    version: str
    docker_connected: bool
    collector_running: bool
    database_ok: bool
    uptime_seconds: float
    timestamp: datetime


class LoginRequest(BaseModel):
    username: str = Field(..., min_length=1, max_length=64)
    password: str = Field(..., min_length=1, max_length=256)


class AuthUserResponse(BaseModel):
    username: str
    authenticated: bool = True
    last_login_at: Optional[datetime] = None


class LoginResponse(BaseModel):
    user: AuthUserResponse
    expires_at: datetime


class DiskPartition(BaseModel):
    device: str
    mountpoint: str
    fstype: str
    total_bytes: int
    used_bytes: int
    free_bytes: int
    percent: float


class HostMetricsResponse(BaseModel):
    cpu_percent: float
    cpu_count: int
    cpu_freq_mhz: Optional[float] = None
    ram_total_bytes: int
    ram_used_bytes: int
    ram_available_bytes: int
    ram_percent: float
    disk_total_bytes: int
    disk_used_bytes: int
    disk_available_bytes: int
    disk_percent: float
    network_rx_bytes: int
    network_tx_bytes: int
    disks: List[DiskPartition] = Field(default_factory=list)
    using_host_proc: bool = False
    using_host_root: bool = False
    timestamp: datetime


class SystemInfoResponse(BaseModel):
    hostname: str
    os_name: str
    os_version: str
    kernel_version: str
    architecture: str
    uptime_seconds: float
    boot_time: datetime
    cpu_count_logical: int
    cpu_count_physical: Optional[int] = None
    total_memory_bytes: int
    using_host_proc: bool = False
    using_host_root: bool = False
    docker_available: bool = False
    docker_version: Optional[str] = None


class ContainerSummary(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    container_id: str
    short_id: str
    name: str
    image: str
    status: str
    health: str = "none"
    cpu_percent: Optional[float] = None
    memory_mb: Optional[float] = None
    memory_limit_mb: Optional[float] = None
    memory_percent: Optional[float] = None
    restart_count: int = 0
    network_rx_bytes: Optional[int] = None
    network_tx_bytes: Optional[int] = None
    created_at: Optional[datetime] = None
    last_seen: Optional[datetime] = None


class ContainerDetailResponse(ContainerSummary):
    started_at: Optional[datetime] = None
    finished_at: Optional[datetime] = None
    exit_code: Optional[int] = None
    ports: List[str] = Field(default_factory=list)
    mounts: List[str] = Field(default_factory=list)
    networks: List[str] = Field(default_factory=list)
    logging_driver: Optional[str] = None
    command: Optional[str] = None
    restart_policy: Optional[str] = None


class ContainerMetricPoint(BaseModel):
    cpu: Optional[float] = None
    memory_mb: Optional[float] = None
    memory_limit_mb: Optional[float] = None
    memory_percent: Optional[float] = None
    network_rx_bytes: Optional[int] = None
    network_tx_bytes: Optional[int] = None
    timestamp: datetime


class ContainerStatsResponse(BaseModel):
    container_id: str
    name: str
    status: str
    current: ContainerMetricPoint
    history: List[ContainerMetricPoint] = Field(default_factory=list)


class LogEntry(BaseModel):
    timestamp: Optional[str] = None
    stream: str = "stdout"
    level: str = "INFO"
    message: str


class ContainerLogsResponse(BaseModel):
    container_id: str
    container_name: str
    logging_driver: Optional[str] = None
    supported: bool = True
    message: Optional[str] = None
    total_lines: int = 0
    tail: int = 200
    logs: List[LogEntry] = Field(default_factory=list)
    fetched_at: datetime


class HostMetricPoint(BaseModel):
    cpu: float
    ram: float
    disk: float
    network_rx_bytes: int
    network_tx_bytes: int
    timestamp: datetime


class MetricsHistoryResponse(BaseModel):
    range_hours: int
    points: List[HostMetricPoint] = Field(default_factory=list)


class OverviewResponse(BaseModel):
    total_containers: int
    running_containers: int
    stopped_containers: int
    unhealthy_containers: int
    host: HostMetricsResponse
    history: List[HostMetricPoint] = Field(default_factory=list)
    recent_containers: List[ContainerSummary] = Field(default_factory=list)
    docker_connected: bool
    docker_error: Optional[str] = None
    collector_last_run: Optional[datetime] = None


class ErrorResponse(BaseModel):
    detail: str
    code: Optional[str] = None
    extra: Optional[dict[str, Any]] = None
