"""Integration tests for FastAPI endpoints, authentication, and retention cleanup."""

from datetime import datetime, timedelta, timezone

import pytest
from fastapi.testclient import TestClient

from agent.metrics_collector import MetricsCollector
from backend.config import get_settings
from backend.database import SessionLocal, create_db_engine, init_db
from backend.main import create_app
from backend.models import AdminUser, Container, ContainerMetric, HostMetric
from backend.services.auth_service import hash_password, verify_password
from backend.services.monitor_service import docker_monitor, system_monitor


@pytest.fixture()
def client(tmp_path, monkeypatch):
    db_path = tmp_path / "test_guardian.db"
    monkeypatch.setenv("DATABASE_URL", f"sqlite:///{db_path}")
    monkeypatch.setenv("ADMIN_USERNAME", "testadmin")
    monkeypatch.setenv("ADMIN_PASSWORD", "StrongTestPass!123")
    get_settings.cache_clear()

    # Re-bind engine/session for isolated test database
    import backend.database as db_mod

    test_engine = create_db_engine(f"sqlite:///{db_path}")
    db_mod.engine = test_engine
    db_mod.SessionLocal.configure(bind=test_engine)
    init_db(test_engine)

    app = create_app()
    with TestClient(app) as tc:
        yield tc

    get_settings.cache_clear()


def test_argon2_hashing():
    pw = "MyS3cur3P@ss!"
    hashed = hash_password(pw)
    assert hashed != pw
    assert hashed.startswith("$argon2")
    assert verify_password(pw, hashed) is True
    assert verify_password("wrong", hashed) is False


def test_health_is_public(client):
    res = client.get("/api/v1/health")
    assert res.status_code == 200
    body = res.json()
    assert body["database_ok"] is True
    assert "version" in body


def test_protected_routes_require_auth(client):
    for path in (
        "/api/v1/overview",
        "/api/v1/containers",
        "/api/v1/host",
        "/api/v1/metrics/history",
        "/api/v1/system/info",
    ):
        res = client.get(path)
        assert res.status_code == 401, f"Expected 401 for {path}, got {res.status_code}"


def test_login_access_and_logout(client):
    # Invalid password rejected
    bad = client.post("/api/v1/auth/login", json={"username": "testadmin", "password": "wrong"})
    assert bad.status_code == 401

    # Valid login sets HttpOnly cookie
    ok = client.post(
        "/api/v1/auth/login",
        json={"username": "testadmin", "password": "StrongTestPass!123"},
    )
    assert ok.status_code == 200
    assert ok.json()["user"]["username"] == "testadmin"

    # Protected endpoint succeeds with session cookie
    overview = client.get("/api/v1/overview")
    assert overview.status_code == 200
    data = overview.json()
    assert "host" in data
    assert "total_containers" in data

    # System info succeeds
    sys_info = client.get("/api/v1/system/info")
    assert sys_info.status_code == 200
    assert "hostname" in sys_info.json()

    # Logout revokes session
    logout = client.post("/api/v1/auth/logout")
    assert logout.status_code == 200
    assert client.get("/api/v1/auth/me").status_code == 401


def test_metrics_retention_cleanup(tmp_path):
    db_path = tmp_path / "retention.db"
    eng = create_db_engine(f"sqlite:///{db_path}")
    init_db(eng)
    from sqlalchemy.orm import sessionmaker

    LocalSession = sessionmaker(bind=eng, autocommit=False, autoflush=False)
    now = datetime.now(timezone.utc)
    old_ts = now - timedelta(days=10)

    db = LocalSession()
    db.add(Container(container_id="abc123", short_id="abc123", name="web", image="nginx:latest", status="running"))
    db.add(HostMetric(cpu=10.0, ram=20.0, disk=30.0, timestamp=old_ts))
    db.add(HostMetric(cpu=15.0, ram=25.0, disk=30.0, timestamp=now))
    db.add(ContainerMetric(container_id="abc123", cpu=1.0, memory=50.0, timestamp=old_ts))
    db.add(ContainerMetric(container_id="abc123", cpu=2.0, memory=55.0, timestamp=now))
    db.commit()
    db.close()

    collector = MetricsCollector(
        docker_monitor=docker_monitor,
        system_monitor=system_monitor,
        session_factory=LocalSession,
        retention_days=7,
    )
    removed = collector.cleanup_expired_metrics()
    assert removed["host_metrics"] == 1
    assert removed["container_metrics"] == 1

    db = LocalSession()
    assert db.query(HostMetric).count() == 1
    assert db.query(ContainerMetric).count() == 1
    db.close()
