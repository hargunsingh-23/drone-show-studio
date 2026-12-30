"""Strict Pydantic v2 schemas for all API requests and responses."""
from __future__ import annotations

from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator

IntroMode = Literal["hacked", "instant"]
DensityPreset = Literal["minimal", "balanced", "high"]
BgRemovalMode = Literal["off", "auto", "strong"]
TemplateId = Literal[
    "terminal_breach",
    "classic_fireworks",
    "diwali_lights",
    "holi_rangotsav",
    "tiranga_pride",
    "pongal_kite",
    "eid_lantern",
    "navratri_garba",
    "lohri_bonfire",
    "birthday_spark",
    "anniversary_rings",
    "blueprint_minimal",
]


class ErrorDetail(BaseModel):
    model_config = ConfigDict(strict=True)
    code: str
    message: str
    field: str | None = None


class ErrorResponse(BaseModel):
    model_config = ConfigDict(strict=True)
    error: ErrorDetail


class HealthResponse(BaseModel):
    model_config = ConfigDict(strict=True)
    status: Literal["ok"]
    storage_backend: Literal["postgresql", "json"]
    max_upload_mb: int
    total_shows: int


class ShowUpdateRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    name: str | None = Field(default=None, max_length=24)
    density: DensityPreset | None = None
    intro_mode: IntroMode | None = None
    template_id: TemplateId | None = None

    @field_validator("name")
    @classmethod
    def clean_name(cls, value: str | None) -> str | None:
        if value is None:
            return None
        cleaned = " ".join(value.strip().split())
        if len(cleaned) > 24:
            raise ValueError("Name must be 24 characters or fewer.")
        return cleaned


class ShowSummary(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    title: str
    name: str
    density: DensityPreset
    intro_mode: IntroMode
    template_id: TemplateId
    bg_removal: BgRemovalMode
    drone_count: int
    width: int
    height: int
    is_group: bool
    sequence_enabled: bool
    source_sha256: str
    image_url: str
    source_url: str
    download_html_url: str
    file_size_bytes: int
    created_at: datetime


class ShowListResponse(BaseModel):
    items: list[ShowSummary]
    total: int


class ShowDetail(ShowSummary):
    cutout_data_url: str


class DetectedPersonSchema(BaseModel):
    id: int
    label: str
    x: float
    y: float
    w: float
    h: float
    area_ratio: float


class SegmentPreviewResponse(BaseModel):
    mask_data_url: str
    engine: str
    foreground_ratio: float
    dropped_islands: int
    low_contrast: bool
    width: int
    height: int
    persons: list[DetectedPersonSchema]


class SignedUploadRequest(BaseModel):
    filename: str = Field(min_length=1, max_length=200)
    content_type: str = Field(default="image/png", max_length=80)
    file_size_bytes: int = Field(ge=1, le=250 * 1024 * 1024)


class SignedUploadResponse(BaseModel):
    upload_id: str
    mode: Literal["gcs_signed", "local_direct"]
    upload_url: str
    object_path: str
    expires_in_seconds: int
    max_upload_bytes: int
    required_headers: dict[str, str]
