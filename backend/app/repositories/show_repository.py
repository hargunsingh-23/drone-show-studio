"""Database access layer: PostgreSQL primary repository with zero-dependency JSON file fallback."""
from __future__ import annotations

import json
import threading
from dataclasses import asdict, dataclass
from datetime import datetime, timezone
from pathlib import Path
from typing import Protocol


@dataclass(frozen=True)
class ShowRecord:
    id: str
    title: str
    name: str
    density: str
    intro_mode: str
    template_id: str
    bg_removal: str
    drone_count: int
    width: int
    height: int
    is_group: bool
    sequence_enabled: bool
    source_sha256: str
    preview_path: str
    cutout_path: str
    file_size_bytes: int
    created_at: str


class ShowRepository(Protocol):
    backend_name: str

    def initialize(self) -> None: ...
    def count(self) -> int: ...
    def list_shows(self, limit: int = 24, offset: int = 0) -> list[ShowRecord]: ...
    def get_by_id(self, show_id: str) -> ShowRecord | None: ...
    def get_by_signature(
        self,
        source_sha256: str,
        name: str,
        density: str,
        template_id: str,
        bg_removal: str,
    ) -> ShowRecord | None: ...
    def create(self, record: ShowRecord) -> ShowRecord: ...
    def update(
        self,
        show_id: str,
        *,
        name: str | None = None,
        density: str | None = None,
        intro_mode: str | None = None,
        template_id: str | None = None,
        drone_count: int | None = None,
    ) -> ShowRecord | None: ...
    def delete(self, show_id: str) -> bool: ...


POSTGRES_SCHEMA_SQL = """
CREATE TABLE IF NOT EXISTS drone_shows (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    name TEXT NOT NULL DEFAULT '',
    density TEXT NOT NULL,
    intro_mode TEXT NOT NULL,
    template_id TEXT NOT NULL DEFAULT 'terminal_breach',
    bg_removal TEXT NOT NULL DEFAULT 'auto',
    drone_count INTEGER NOT NULL,
    width INTEGER NOT NULL,
    height INTEGER NOT NULL,
    is_group BOOLEAN NOT NULL DEFAULT FALSE,
    sequence_enabled BOOLEAN NOT NULL DEFAULT FALSE,
    source_sha256 TEXT NOT NULL,
    preview_path TEXT NOT NULL,
    cutout_path TEXT NOT NULL,
    file_size_bytes INTEGER NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_drone_shows_created_at ON drone_shows (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_drone_shows_sha ON drone_shows (source_sha256);
"""


def _row_to_record(row: tuple[object, ...]) -> ShowRecord:
    created_raw = row[16]
    created_iso = (
        created_raw.astimezone(timezone.utc).isoformat()
        if isinstance(created_raw, datetime)
        else str(created_raw)
    )
    return ShowRecord(
        id=str(row[0]),
        title=str(row[1]),
        name=str(row[2]),
        density=str(row[3]),
        intro_mode=str(row[4]),
        template_id=str(row[5]),
        bg_removal=str(row[6]),
        drone_count=int(row[7]),
        width=int(row[8]),
        height=int(row[9]),
        is_group=bool(row[10]),
        sequence_enabled=bool(row[11]),
        source_sha256=str(row[12]),
        preview_path=str(row[13]),
        cutout_path=str(row[14]),
        file_size_bytes=int(row[15]),
        created_at=created_iso,
    )


_SELECT_COLS = (
    "id, title, name, density, intro_mode, template_id, bg_removal, drone_count, width, height, "
    "is_group, sequence_enabled, source_sha256, preview_path, cutout_path, file_size_bytes, created_at"
)


class PostgresShowRepository:
    backend_name = "postgresql"

    def __init__(self, database_url: str) -> None:
        self._database_url = database_url

    def _connect(self):
        import psycopg

        return psycopg.connect(self._database_url, autocommit=True)

    def initialize(self) -> None:
        with self._connect() as conn:
            with conn.cursor() as cur:
                cur.execute(POSTGRES_SCHEMA_SQL)

    def count(self) -> int:
        with self._connect() as conn:
            with conn.cursor() as cur:
                cur.execute("SELECT COUNT(*) FROM drone_shows")
                row = cur.fetchone()
                return int(row[0]) if row else 0

    def list_shows(self, limit: int = 24, offset: int = 0) -> list[ShowRecord]:
        with self._connect() as conn:
            with conn.cursor() as cur:
                cur.execute(
                    f"SELECT {_SELECT_COLS} FROM drone_shows ORDER BY created_at DESC LIMIT %s OFFSET %s",
                    (limit, offset),
                )
                return [_row_to_record(r) for r in cur.fetchall()]

    def get_by_id(self, show_id: str) -> ShowRecord | None:
        with self._connect() as conn:
            with conn.cursor() as cur:
                cur.execute(f"SELECT {_SELECT_COLS} FROM drone_shows WHERE id = %s", (show_id,))
                row = cur.fetchone()
                return _row_to_record(row) if row else None

    def get_by_signature(
        self,
        source_sha256: str,
        name: str,
        density: str,
        template_id: str,
        bg_removal: str,
    ) -> ShowRecord | None:
        with self._connect() as conn:
            with conn.cursor() as cur:
                cur.execute(
                    f"SELECT {_SELECT_COLS} FROM drone_shows "
                    "WHERE source_sha256 = %s AND name = %s AND density = %s AND template_id = %s AND bg_removal = %s "
                    "LIMIT 1",
                    (source_sha256, name, density, template_id, bg_removal),
                )
                row = cur.fetchone()
                return _row_to_record(row) if row else None

    def create(self, record: ShowRecord) -> ShowRecord:
        with self._connect() as conn:
            with conn.cursor() as cur:
                cur.execute(
                    f"INSERT INTO drone_shows ({_SELECT_COLS}) "
                    "VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)",
                    (
                        record.id,
                        record.title,
                        record.name,
                        record.density,
                        record.intro_mode,
                        record.template_id,
                        record.bg_removal,
                        record.drone_count,
                        record.width,
                        record.height,
                        record.is_group,
                        record.sequence_enabled,
                        record.source_sha256,
                        record.preview_path,
                        record.cutout_path,
                        record.file_size_bytes,
                        record.created_at,
                    ),
                )
        return record

    def update(
        self,
        show_id: str,
        *,
        name: str | None = None,
        density: str | None = None,
        intro_mode: str | None = None,
        template_id: str | None = None,
        drone_count: int | None = None,
    ) -> ShowRecord | None:
        existing = self.get_by_id(show_id)
        if not existing:
            return None
        with self._connect() as conn:
            with conn.cursor() as cur:
                cur.execute(
                    "UPDATE drone_shows SET name = %s, density = %s, intro_mode = %s, template_id = %s, drone_count = %s "
                    "WHERE id = %s",
                    (
                        existing.name if name is None else name,
                        existing.density if density is None else density,
                        existing.intro_mode if intro_mode is None else intro_mode,
                        existing.template_id if template_id is None else template_id,
                        existing.drone_count if drone_count is None else drone_count,
                        show_id,
                    ),
                )
        return self.get_by_id(show_id)

    def delete(self, show_id: str) -> bool:
        with self._connect() as conn:
            with conn.cursor() as cur:
                cur.execute("DELETE FROM drone_shows WHERE id = %s", (show_id,))
                return cur.rowcount > 0


class JsonFileShowRepository:
    """Thread-safe JSON metadata store used when DATABASE_URL is unset (no libsqlite3 dependency)."""

    backend_name = "json"

    def __init__(self, json_path: Path) -> None:
        self._path = json_path
        self._lock = threading.Lock()
        self._records: list[ShowRecord] = []

    def _load(self) -> None:
        if not self._path.exists():
            self._records = []
            return
        try:
            raw = json.loads(self._path.read_text(encoding="utf-8"))
            if isinstance(raw, list):
                parsed: list[ShowRecord] = []
                for item in raw:
                    if not isinstance(item, dict):
                        continue
                    item.setdefault("template_id", "terminal_breach")
                    item.setdefault("bg_removal", "auto")
                    parsed.append(ShowRecord(**item))
                self._records = parsed
        except (OSError, ValueError, TypeError):
            self._records = []

    def _save(self) -> None:
        self._path.parent.mkdir(parents=True, exist_ok=True)
        tmp = self._path.with_suffix(".tmp")
        tmp.write_text(json.dumps([asdict(r) for r in self._records], indent=2), encoding="utf-8")
        tmp.replace(self._path)

    def initialize(self) -> None:
        with self._lock:
            self._path.parent.mkdir(parents=True, exist_ok=True)
            self._load()

    def count(self) -> int:
        with self._lock:
            return len(self._records)

    def list_shows(self, limit: int = 24, offset: int = 0) -> list[ShowRecord]:
        with self._lock:
            ordered = sorted(self._records, key=lambda r: r.created_at, reverse=True)
            return ordered[offset : offset + limit]

    def get_by_id(self, show_id: str) -> ShowRecord | None:
        with self._lock:
            return next((r for r in self._records if r.id == show_id), None)

    def get_by_signature(
        self,
        source_sha256: str,
        name: str,
        density: str,
        template_id: str,
        bg_removal: str,
    ) -> ShowRecord | None:
        with self._lock:
            for r in self._records:
                if (
                    r.source_sha256 == source_sha256
                    and r.name == name
                    and r.density == density
                    and r.template_id == template_id
                    and r.bg_removal == bg_removal
                ):
                    return r
            return None

    def create(self, record: ShowRecord) -> ShowRecord:
        with self._lock:
            self._records.append(record)
            self._save()
        return record

    def update(
        self,
        show_id: str,
        *,
        name: str | None = None,
        density: str | None = None,
        intro_mode: str | None = None,
        template_id: str | None = None,
        drone_count: int | None = None,
    ) -> ShowRecord | None:
        with self._lock:
            for idx, r in enumerate(self._records):
                if r.id == show_id:
                    updated = ShowRecord(
                        id=r.id,
                        title=r.title,
                        name=r.name if name is None else name,
                        density=r.density if density is None else density,
                        intro_mode=r.intro_mode if intro_mode is None else intro_mode,
                        template_id=r.template_id if template_id is None else template_id,
                        bg_removal=r.bg_removal,
                        drone_count=r.drone_count if drone_count is None else drone_count,
                        width=r.width,
                        height=r.height,
                        is_group=r.is_group,
                        sequence_enabled=r.sequence_enabled,
                        source_sha256=r.source_sha256,
                        preview_path=r.preview_path,
                        cutout_path=r.cutout_path,
                        file_size_bytes=r.file_size_bytes,
                        created_at=r.created_at,
                    )
                    self._records[idx] = updated
                    self._save()
                    return updated
            return None

    def delete(self, show_id: str) -> bool:
        with self._lock:
            before = len(self._records)
            self._records = [r for r in self._records if r.id != show_id]
            if len(self._records) != before:
                self._save()
                return True
            return False


def build_repository(database_url: str | None, sqlite_path: Path) -> ShowRepository:
    if database_url:
        return PostgresShowRepository(database_url)
    return JsonFileShowRepository(sqlite_path.with_suffix(".json"))
