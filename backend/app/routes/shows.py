"""Thin HTTP controller layer for /api endpoints."""
from __future__ import annotations

from fastapi import APIRouter, File, Form, Query, Request, Response, UploadFile
from fastapi.responses import HTMLResponse

from app.schemas import (
    BgRemovalMode,
    DensityPreset,
    ErrorResponse,
    HealthResponse,
    IntroMode,
    SegmentPreviewResponse,
    ShowDetail,
    ShowListResponse,
    ShowUpdateRequest,
    SignedUploadRequest,
    SignedUploadResponse,
    TemplateId,
)
from app.services.drone_service import DroneShowService
from app.services.gcp_storage import GcpStorageService

router = APIRouter(prefix="/api", tags=["shows"])


def _get_service(request: Request) -> DroneShowService:
    return request.app.state.service  # type: ignore[no-any-return]


@router.get("/health", response_model=HealthResponse)
def health_check(request: Request) -> HealthResponse:
    repo = request.app.state.repo
    settings = request.app.state.settings
    return HealthResponse(
        status="ok",
        storage_backend=repo.backend_name,
        max_upload_mb=settings.max_upload_mb,
        total_shows=repo.count(),
    )


@router.post("/uploads/signed-url", response_model=SignedUploadResponse)
def create_signed_upload_url(request: Request, payload: SignedUploadRequest) -> SignedUploadResponse:
    storage = GcpStorageService(request.app.state.settings)
    target = storage.create_signed_upload(filename=payload.filename, content_type=payload.content_type)
    return SignedUploadResponse(
        upload_id=target.upload_id,
        mode=target.mode,
        upload_url=target.upload_url,
        object_path=target.object_path,
        expires_in_seconds=target.expires_in_seconds,
        max_upload_bytes=target.max_upload_bytes,
        required_headers=target.required_headers,
    )


@router.post(
    "/vision/segment",
    response_model=SegmentPreviewResponse,
    responses={400: {"model": ErrorResponse}, 413: {"model": ErrorResponse}, 415: {"model": ErrorResponse}},
)
async def preview_segmentation(
    request: Request,
    file: UploadFile = File(...),
    bg_removal: BgRemovalMode = Form(default="auto"),
    tightness: float = Form(default=0.55),
    selected_person_ids: str = Form(default=""),
) -> SegmentPreviewResponse:
    raw = await file.read()
    parsed_ids = [int(p.strip()) for p in selected_person_ids.split(",") if p.strip().isdigit()] or None
    return _get_service(request).preview_segmentation(
        raw=raw,
        content_type=file.content_type,
        bg_removal=bg_removal,
        tightness=max(0.0, min(1.0, tightness)),
        selected_person_ids=parsed_ids,
    )


@router.get("/shows", response_model=ShowListResponse)
def list_shows(
    request: Request,
    limit: int = Query(default=24, ge=1, le=50),
    offset: int = Query(default=0, ge=0),
) -> ShowListResponse:
    items, total = _get_service(request).list_shows(limit=limit, offset=offset)
    return ShowListResponse(items=items, total=total)


@router.post(
    "/shows",
    response_model=ShowDetail,
    status_code=201,
    responses={
        400: {"model": ErrorResponse},
        413: {"model": ErrorResponse},
        415: {"model": ErrorResponse},
        422: {"model": ErrorResponse},
    },
)
async def create_show(
    request: Request,
    file: UploadFile = File(...),
    name: str = Form(default=""),
    density: DensityPreset = Form(default="balanced"),
    intro_mode: IntroMode = Form(default="hacked"),
    template_id: TemplateId = Form(default="terminal_breach"),
    bg_removal: BgRemovalMode = Form(default="auto"),
    tightness: float = Form(default=0.55),
    selected_person_ids: str = Form(default=""),
) -> ShowDetail:
    raw = await file.read()
    parsed_ids = [int(p.strip()) for p in selected_person_ids.split(",") if p.strip().isdigit()] or None
    return _get_service(request).create_show_from_bytes(
        raw=raw,
        filename=file.filename or "upload.png",
        content_type=file.content_type,
        name=name,
        density=density,
        intro_mode=intro_mode,
        template_id=template_id,
        bg_removal=bg_removal,
        tightness=max(0.0, min(1.0, tightness)),
        selected_person_ids=parsed_ids,
    )


@router.get("/shows/{show_id}", response_model=ShowDetail, responses={404: {"model": ErrorResponse}})
def get_show(request: Request, show_id: str) -> ShowDetail:
    return _get_service(request).get_show(show_id)


@router.patch("/shows/{show_id}", response_model=ShowDetail, responses={404: {"model": ErrorResponse}})
def update_show(request: Request, show_id: str, payload: ShowUpdateRequest) -> ShowDetail:
    return _get_service(request).update_show(show_id, payload)


@router.delete("/shows/{show_id}", status_code=204, responses={404: {"model": ErrorResponse}})
def delete_show(request: Request, show_id: str) -> Response:
    _get_service(request).delete_show(show_id)
    return Response(status_code=204)


@router.get("/shows/{show_id}/image", responses={404: {"model": ErrorResponse}})
def get_show_preview_image(request: Request, show_id: str) -> Response:
    data = _get_service(request).get_preview_bytes(show_id)
    return Response(content=data, media_type="image/png", headers={"Cache-Control": "no-cache"})


@router.get("/shows/{show_id}/source", responses={404: {"model": ErrorResponse}})
def get_show_source_image(request: Request, show_id: str) -> Response:
    data = _get_service(request).get_source_bytes(show_id)
    return Response(content=data, media_type="image/png", headers={"Cache-Control": "public, max-age=3600"})


@router.get("/shows/{show_id}/download-html", responses={404: {"model": ErrorResponse}})
def download_show_html(request: Request, show_id: str) -> HTMLResponse:
    html, filename = _get_service(request).build_download_html(show_id)
    return HTMLResponse(
        content=html,
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )
