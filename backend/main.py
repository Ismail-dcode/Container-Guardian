"""FastAPI entry point for Container Guardian V1."""

from __future__ import annotations

import logging
from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles

from backend.config import get_settings
from backend.database import SessionLocal, init_db
from backend.routes.api import router as api_router
from backend.routes.auth import router as auth_router
from backend.services.auth_service import bootstrap_admin_user
from backend.services.monitor_service import metrics_collector

settings = get_settings()

logging.basicConfig(
    level=getattr(logging, settings.log_level.upper(), logging.INFO),
    format="%(asctime)s | %(levelname)-7s | %(name)s | %(message)s",
)
logger = logging.getLogger("container_guardian")


@asynccontextmanager
async def lifespan(_app: FastAPI):
    logger.info("Starting %s v%s ...", settings.app_name, settings.app_version)
    init_db()
    db = SessionLocal()
    try:
        bootstrap_admin_user(db)
    finally:
        db.close()

    metrics_collector.start()
    yield
    logger.info("Shutting down %s ...", settings.app_name)
    metrics_collector.stop()


def create_app() -> FastAPI:
    app = FastAPI(
        title=settings.app_name,
        version=settings.app_version,
        description="Self-hosted Docker and Linux host monitoring platform",
        docs_url="/api/docs" if settings.app_env != "production" else None,
        redoc_url=None,
        lifespan=lifespan,
    )

    if settings.cors_origin_list:
        app.add_middleware(
            CORSMiddleware,
            allow_origins=settings.cors_origin_list,
            allow_credentials=True,
            allow_methods=["GET", "POST", "OPTIONS"],
            allow_headers=["*"],
        )

    @app.middleware("http")
    async def add_security_headers(request: Request, call_next):
        response = await call_next(request)
        response.headers.setdefault("X-Content-Type-Options", "nosniff")
        response.headers.setdefault("X-Frame-Options", "DENY")
        response.headers.setdefault("Referrer-Policy", "strict-origin-when-cross-origin")
        return response

    app.include_router(auth_router)
    app.include_router(api_router)

    # Serve compiled React frontend bundle if present
    dist_dir = Path(settings.frontend_dist_dir)
    assets_dir = dist_dir / "assets"
    if assets_dir.is_dir():
        app.mount("/assets", StaticFiles(directory=str(assets_dir)), name="assets")

    @app.get("/{full_path:path}", include_in_schema=False)
    async def serve_spa(full_path: str):
        if full_path.startswith("api/"):
            raise HTTPException(status_code=404, detail="API endpoint not found")
        if dist_dir.is_dir():
            candidate = (dist_dir / full_path).resolve()
            # Prevent path traversal outside frontend dist directory
            try:
                candidate.relative_to(dist_dir.resolve())
                if candidate.is_file():
                    return FileResponse(str(candidate))
            except ValueError:
                pass
            index_file = dist_dir / "index.html"
            if index_file.is_file():
                return FileResponse(str(index_file))
        return JSONResponse(
            status_code=200,
            content={
                "app": settings.app_name,
                "version": settings.app_version,
                "status": "backend_running",
                "message": "Frontend bundle not built yet. Run 'npm run build' in frontend/.",
            },
        )

    return app


app = create_app()
