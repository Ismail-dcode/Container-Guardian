"""Core monitoring REST API endpoints for Container Guardian V1."""

from __future__ import annotations

import time
from datetime import datetime, timedelta, timezone
from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import select, text
from sqlalchemy.orm import Session

from backend.config import get_settings
from backend.database import get_db
from backend.models import AdminUser, Container, ContainerMetric, HostMetric
from backend.schemas import (
    ContainerDetailResponse,
    ContainerLogsResponse,
    ContainerMetricPoint,
    ContainerStatsResponse,
    ContainerSummary,
    HealthResponse,
    HostMetricPoint,
    HostMetricsResponse,
    MetricsHistoryResponse,
    OverviewResponse,
    SystemInfoResponse,
)
from backend.services.auth_service import get_current_user
from backend.services.monitor_service import (
    docker_monitor,
    log_collector,
    metrics_collector,
    system_monitor,
)

router = APIRouter(prefix="/api/v1", tags=["Monitoring"])

_APP_START_TIME = time.monotonic()


def _downsample_rows(rows: List, max_points: int = 180) -> List:
    if len(rows) <= max_points:
        return rows
    step = len(rows) / float(max_points)
    sampled = [rows[int(i * step)] for i in range(max_points - 1)]
    sampled.append(rows[-1])
    return sampled


def _query_host_history(db: Session, hours: int = 1, max_points: int = 180) -> List[HostMetricPoint]:
    cutoff = datetime.now(timezone.utc) - timedelta(hours=hours)
    stmt = (
        select(HostMetric)
        .where(HostMetric.timestamp >= cutoff)
        .order_by(HostMetric.timestamp.asc())
    )
    rows = list(db.execute(stmt).scalars().all())
    rows = _downsample_rows(rows, max_points=max_points)
    return [
        HostMetricPoint(
            cpu=round(float(r.cpu or 0.0), 2),
            ram=round(float(r.ram or 0.0), 2),
            disk=round(float(r.disk or 0.0), 2),
            network_rx_bytes=int(r.network_rx_bytes or 0),
            network_tx_bytes=int(r.network_tx_bytes or 0),
            timestamp=r.timestamp,
        )
        for r in rows
    ]


def _get_containers_snapshot(db: Session) -> List[ContainerSummary]:
    """Return latest in-memory container snapshot, falling back to SQLite if collector is warming up."""
    live_items = metrics_collector.get_latest_containers()
    if live_items:
        return [ContainerSummary(**item) for item in live_items]

    rows = list(db.execute(select(Container).order_by(Container.name.asc())).scalars().all())
    return [
        ContainerSummary(
            container_id=r.container_id,
            short_id=r.short_id,
            name=r.name,
            image=r.image,
            status=r.status,
            health=r.health,
            restart_count=r.restart_count,
            last_seen=r.last_seen,
        )
        for r in rows
    ]


@router.get("/health", response_model=HealthResponse)
def health_check(db: Session = Depends(get_db)) -> HealthResponse:
    """Public health check endpoint for Docker HEALTHCHECK and installer verification."""
    cfg = get_settings()
    db_ok = True
    try:
        db.execute(text("SELECT 1"))
    except Exception:
        db_ok = False

    docker_ok = docker_monitor.ping()
    return HealthResponse(
        status="ok" if db_ok else "degraded",
        version=cfg.app_version,
        docker_connected=docker_ok,
        collector_running=metrics_collector.is_running,
        database_ok=db_ok,
        uptime_seconds=round(time.monotonic() - _APP_START_TIME, 1),
        timestamp=datetime.now(timezone.utc),
    )


@router.get("/overview", response_model=OverviewResponse)
def get_overview(
    hours: int = Query(default=1, ge=1, le=168),
    db: Session = Depends(get_db),
    _user: AdminUser = Depends(get_current_user),
) -> OverviewResponse:
    containers = _get_containers_snapshot(db)
    total = len(containers)
    running = sum(1 for c in containers if c.status == "running")
    stopped = total - running
    unhealthy = sum(1 for c in containers if c.health == "unhealthy")

    host_data = metrics_collector.get_latest_host_metrics()
    history = _query_host_history(db, hours=hours, max_points=120)

    # Sort recent containers: running first, then by name
    sorted_containers = sorted(
        containers,
        key=lambda c: (0 if c.status == "running" else 1, c.name.lower()),
    )

    return OverviewResponse(
        total_containers=total,
        running_containers=running,
        stopped_containers=stopped,
        unhealthy_containers=unhealthy,
        host=HostMetricsResponse(**host_data),
        history=history,
        recent_containers=sorted_containers[:10],
        docker_connected=docker_monitor.connected,
        docker_error=docker_monitor.last_error,
        collector_last_run=metrics_collector.last_run_at,
    )


@router.get("/containers", response_model=List[ContainerSummary])
def list_containers(
    status_filter: Optional[str] = Query(default=None, alias="status"),
    search: Optional[str] = Query(default=None),
    db: Session = Depends(get_db),
    _user: AdminUser = Depends(get_current_user),
) -> List[ContainerSummary]:
    items = _get_containers_snapshot(db)

    if status_filter and status_filter.lower() not in ("all", ""):
        wanted = status_filter.lower()
        if wanted == "stopped":
            items = [c for c in items if c.status != "running"]
        elif wanted == "unhealthy":
            items = [c for c in items if c.health == "unhealthy"]
        else:
            items = [c for c in items if c.status == wanted]

    if search and search.strip():
        needle = search.strip().lower()
        items = [
            c
            for c in items
            if needle in c.name.lower() or needle in c.short_id.lower() or needle in c.image.lower()
        ]

    items.sort(key=lambda c: (0 if c.status == "running" else 1, c.name.lower()))
    return items


@router.get("/containers/{container_id}", response_model=ContainerDetailResponse)
def get_container_detail(
    container_id: str,
    db: Session = Depends(get_db),
    _user: AdminUser = Depends(get_current_user),
) -> ContainerDetailResponse:
    detail = docker_monitor.get_container_detail(container_id)
    if detail is not None:
        return ContainerDetailResponse(**detail)

    # Fall back to last persisted metadata if Docker temporarily lost contact
    row = db.execute(
        select(Container).where(
            (Container.container_id == container_id)
            | (Container.short_id == container_id)
            | (Container.name == container_id)
        )
    ).scalar_one_or_none()
    if row is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Container '{container_id}' not found",
        )
    return ContainerDetailResponse(
        container_id=row.container_id,
        short_id=row.short_id,
        name=row.name,
        image=row.image,
        status=row.status,
        health=row.health,
        restart_count=row.restart_count,
        last_seen=row.last_seen,
    )


@router.get("/containers/{container_id}/stats", response_model=ContainerStatsResponse)
def get_container_stats(
    container_id: str,
    hours: int = Query(default=1, ge=1, le=168),
    db: Session = Depends(get_db),
    _user: AdminUser = Depends(get_current_user),
) -> ContainerStatsResponse:
    detail = docker_monitor.get_container_detail(container_id)
    resolved_id = container_id
    name = container_id
    c_status = "unknown"
    current_point = ContainerMetricPoint(timestamp=datetime.now(timezone.utc))

    if detail is not None:
        resolved_id = detail["container_id"]
        name = detail["name"]
        c_status = detail["status"]
        current_point = ContainerMetricPoint(
            cpu=detail["cpu_percent"],
            memory_mb=detail["memory_mb"],
            memory_limit_mb=detail["memory_limit_mb"],
            memory_percent=detail["memory_percent"],
            network_rx_bytes=detail["network_rx_bytes"],
            network_tx_bytes=detail["network_tx_bytes"],
            timestamp=detail["last_seen"] or datetime.now(timezone.utc),
        )
    else:
        row = db.execute(
            select(Container).where(
                (Container.container_id == container_id)
                | (Container.short_id == container_id)
                | (Container.name == container_id)
            )
        ).scalar_one_or_none()
        if row is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Container '{container_id}' not found",
            )
        resolved_id = row.container_id
        name = row.name
        c_status = row.status

    cutoff = datetime.now(timezone.utc) - timedelta(hours=hours)
    stmt = (
        select(ContainerMetric)
        .where(
            ContainerMetric.container_id == resolved_id,
            ContainerMetric.timestamp >= cutoff,
        )
        .order_by(ContainerMetric.timestamp.asc())
    )
    rows = list(db.execute(stmt).scalars().all())
    rows = _downsample_rows(rows, max_points=180)
    history = [
        ContainerMetricPoint(
            cpu=r.cpu,
            memory_mb=r.memory,
            memory_limit_mb=r.memory_limit,
            memory_percent=r.memory_percent,
            network_rx_bytes=r.network_rx_bytes,
            network_tx_bytes=r.network_tx_bytes,
            timestamp=r.timestamp,
        )
        for r in rows
    ]

    return ContainerStatsResponse(
        container_id=resolved_id,
        name=name,
        status=c_status,
        current=current_point,
        history=history,
    )


@router.get("/containers/{container_id}/logs", response_model=ContainerLogsResponse)
def get_container_logs(
    container_id: str,
    tail: int = Query(default=200, ge=1, le=1000),
    search: Optional[str] = Query(default=None, max_length=200),
    level: Optional[str] = Query(default=None),
    _user: AdminUser = Depends(get_current_user),
) -> ContainerLogsResponse:
    try:
        data = log_collector.fetch_logs(
            container_id=container_id,
            tail=tail,
            search=search,
            level=level,
        )
        return ContainerLogsResponse(**data)
    except LookupError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)) from exc


@router.get("/host", response_model=HostMetricsResponse)
def get_host_metrics(
    _user: AdminUser = Depends(get_current_user),
) -> HostMetricsResponse:
    return HostMetricsResponse(**metrics_collector.get_latest_host_metrics())


@router.get("/metrics/history", response_model=MetricsHistoryResponse)
def get_metrics_history(
    hours: int = Query(default=6, ge=1, le=168),
    db: Session = Depends(get_db),
    _user: AdminUser = Depends(get_current_user),
) -> MetricsHistoryResponse:
    points = _query_host_history(db, hours=hours, max_points=240)
    return MetricsHistoryResponse(range_hours=hours, points=points)


@router.get("/system/info", response_model=SystemInfoResponse)
def get_system_info(
    _user: AdminUser = Depends(get_current_user),
) -> SystemInfoResponse:
    docker_ok = docker_monitor.ping()
    docker_ver = docker_monitor.get_version() if docker_ok else None
    info = system_monitor.collect_system_info(
        docker_available=docker_ok,
        docker_version=docker_ver,
    )
    return SystemInfoResponse(**info)
