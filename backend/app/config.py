"""Typed environment configuration. Zero hardcoded secrets."""
from __future__ import annotations

import os
from dataclasses import dataclass
from pathlib import Path


@dataclass(frozen=True)
class Settings:
    app_name: str
    port: int
    max_upload_bytes: int
    max_upload_mb: int
    max_name_length: int
    database_url: str | None
    sqlite_path: Path
    storage_dir: Path
    static_dir: Path
    cors_origins: tuple[str, ...]
    seed_group_path: Path | None
    gcp_project: str | None
    gcs_bucket: str | None
    signed_url_ttl_seconds: int

    @classmethod
    def from_env(cls) -> "Settings":
        base_dir = Path(__file__).resolve().parents[1]
        # High-limit uploads (default 100 MB, configurable up to 250 MB)
        max_mb = max(1, min(250, int(os.environ.get("MAX_UPLOAD_MB", "100"))))
        raw_origins = os.environ.get(
            "CORS_ORIGINS",
            "http://localhost:3000,http://localhost:8080,http://127.0.0.1:3000,http://127.0.0.1:8080",
        )
        origins = tuple(o.strip() for o in raw_origins.split(",") if o.strip())
        storage = Path(os.environ.get("STORAGE_DIR", str(base_dir / "data" / "media")))
        sqlite_path = Path(os.environ.get("SQLITE_PATH", str(base_dir / "data" / "drone_studio.db")))
        static_dir = Path(os.environ.get("STATIC_DIR", str(base_dir / "static")))
        seed_env = os.environ.get("SEED_GROUP_PATH", "")
        default_seed = base_dir / "seed" / "group-cutout.png"
        seed_path: Path | None = Path(seed_env) if seed_env else (default_seed if default_seed.exists() else None)
        db_url = os.environ.get("DATABASE_URL", "").strip() or None
        gcp_project = os.environ.get("GCP_PROJECT_ID", "").strip() or None
        gcs_bucket = os.environ.get("GCS_UPLOAD_BUCKET", "").strip() or None
        ttl = max(60, min(3600, int(os.environ.get("SIGNED_URL_TTL_SECONDS", "900"))))

        return cls(
            app_name="Drone Show Studio API",
            port=int(os.environ.get("PORT", "8080")),
            max_upload_bytes=max_mb * 1024 * 1024,
            max_upload_mb=max_mb,
            max_name_length=24,
            database_url=db_url,
            sqlite_path=sqlite_path,
            storage_dir=storage,
            static_dir=static_dir,
            cors_origins=origins,
            seed_group_path=seed_path,
            gcp_project=gcp_project,
            gcs_bucket=gcs_bucket,
            signed_url_ttl_seconds=ttl,
        )


def get_settings() -> Settings:
    return Settings.from_env()
