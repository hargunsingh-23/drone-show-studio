"""FastAPI application factory, structured error handlers, and static Next.js frontend serving."""
from __future__ import annotations

from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles

from app.config import get_settings
from app.repositories.show_repository import build_repository
from app.routes.shows import router as shows_router
from app.services.drone_service import DroneShowService, ServiceError


def create_app() -> FastAPI:
    settings = get_settings()
    repo = build_repository(settings.database_url, settings.sqlite_path)
    service = DroneShowService(settings, repo)

    @asynccontextmanager
    async def lifespan(_app: FastAPI):
        repo.initialize()
        service.seed_default_if_empty()
        yield

    app = FastAPI(title=settings.app_name, lifespan=lifespan)
    app.state.settings = settings
    app.state.repo = repo
    app.state.service = service

    app.add_middleware(
        CORSMiddleware,
        allow_origins=list(settings.cors_origins),
        allow_credentials=False,
        allow_methods=["GET", "POST", "PATCH", "DELETE", "OPTIONS"],
        allow_headers=["*"],
    )

    @app.exception_handler(ServiceError)
    async def service_error_handler(_request: Request, exc: ServiceError) -> JSONResponse:
        return JSONResponse(
            status_code=exc.status_code,
            content={
                "error": {
                    "code": exc.code,
                    "message": exc.message,
                    "field": exc.field,
                }
            },
        )

    @app.exception_handler(Exception)
    async def unhandled_error_handler(_request: Request, _exc: Exception) -> JSONResponse:
        return JSONResponse(
            status_code=500,
            content={
                "error": {
                    "code": "INTERNAL_ERROR",
                    "message": "An unexpected server error occurred.",
                    "field": None,
                }
            },
        )

    app.include_router(shows_router)

    static_dir: Path = settings.static_dir
    if static_dir.exists():
        next_assets = static_dir / "_next"
        if next_assets.exists():
            app.mount("/_next", StaticFiles(directory=str(next_assets)), name="next_assets")

        @app.get("/{full_path:path}")
        async def serve_spa(full_path: str):
            if full_path.startswith("api/"):
                return JSONResponse(
                    status_code=404,
                    content={"error": {"code": "NOT_FOUND", "message": "API route not found.", "field": None}},
                )
            candidate = (static_dir / full_path).resolve()
            if full_path and candidate.is_file() and static_dir.resolve() in candidate.parents:
                return FileResponse(str(candidate))
            index_file = static_dir / "index.html"
            if index_file.exists():
                return FileResponse(str(index_file))
            return JSONResponse(status_code=404, content={"error": {"code": "NOT_FOUND", "message": "UI build missing.", "field": None}})

    return app


app = create_app()
