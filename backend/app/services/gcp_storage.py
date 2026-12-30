"""Google Cloud Storage signed upload URL service with seamless local-dev fallback.

When `GCS_UPLOAD_BUCKET` and `google-cloud-storage` are available, issues V4 signed PUT URLs
so large images (up to 100 MB+) upload directly to GCS without buffering through the API.
Otherwise, returns a local-mode descriptor instructing the client to stream to `POST /api/shows`.
"""
from __future__ import annotations

import logging
import uuid
from dataclasses import dataclass
from datetime import timedelta
from pathlib import Path
from typing import Literal

from app.config import Settings

logger = logging.getLogger(__name__)


@dataclass(frozen=True)
class SignedUploadTarget:
    upload_id: str
    mode: Literal["gcs_signed", "local_direct"]
    upload_url: str
    object_path: str
    expires_in_seconds: int
    max_upload_bytes: int
    required_headers: dict[str, str]


class GcpStorageService:
    def __init__(self, settings: Settings) -> None:
        self._settings = settings

    @property
    def is_gcs_enabled(self) -> bool:
        return bool(self._settings.gcs_bucket)

    def create_signed_upload(self, filename: str, content_type: str) -> SignedUploadTarget:
        upload_id = uuid.uuid4().hex[:16]
        ext = Path(filename or "upload.png").suffix.lower()
        if ext not in {".jpg", ".jpeg", ".png", ".webp", ".heic", ".avif"}:
            ext = ".png"
        object_path = f"uploads/raw/{upload_id}{ext}"
        ttl = self._settings.signed_url_ttl_seconds

        if self._settings.gcs_bucket:
            try:
                from google.cloud import storage  # type: ignore[import-not-found]

                client = storage.Client(project=self._settings.gcp_project)
                bucket = client.bucket(self._settings.gcs_bucket)
                blob = bucket.blob(object_path)
                signed_url = blob.generate_signed_url(
                    version="v4",
                    expiration=timedelta(seconds=ttl),
                    method="PUT",
                    content_type=content_type,
                )
                return SignedUploadTarget(
                    upload_id=upload_id,
                    mode="gcs_signed",
                    upload_url=signed_url,
                    object_path=f"gs://{self._settings.gcs_bucket}/{object_path}",
                    expires_in_seconds=ttl,
                    max_upload_bytes=self._settings.max_upload_bytes,
                    required_headers={"Content-Type": content_type},
                )
            except Exception as exc:  # pragma: no cover - optional cloud SDK
                logger.warning("GCS signed URL generation unavailable (%s); falling back to local direct upload.", exc)

        # Zero-credential local / slim-container fallback
        return SignedUploadTarget(
            upload_id=upload_id,
            mode="local_direct",
            upload_url="/api/shows",
            object_path=f"local://{object_path}",
            expires_in_seconds=ttl,
            max_upload_bytes=self._settings.max_upload_bytes,
            required_headers={},
        )
