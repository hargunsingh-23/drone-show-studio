-- Production PostgreSQL (Cloud SQL) schema for Drone Show Studio

CREATE TABLE IF NOT EXISTS templates (
  id              TEXT PRIMARY KEY,
  name            TEXT NOT NULL,
  category        TEXT NOT NULL CHECK (category IN ('signature', 'festival', 'celebration', 'event')),
  default_intro   TEXT NOT NULL DEFAULT 'hacked' CHECK (default_intro IN ('hacked', 'instant')),
  palette_json    JSONB NOT NULL DEFAULT '[]'::jsonb,
  is_active       BOOLEAN NOT NULL DEFAULT TRUE,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS drone_shows (
  id                TEXT PRIMARY KEY,
  title             TEXT NOT NULL,
  name              TEXT NOT NULL DEFAULT '',
  density           TEXT NOT NULL CHECK (density IN ('minimal', 'balanced', 'high')),
  intro_mode        TEXT NOT NULL CHECK (intro_mode IN ('hacked', 'instant')),
  template_id       TEXT NOT NULL REFERENCES templates(id) ON UPDATE CASCADE,
  bg_removal        TEXT NOT NULL DEFAULT 'auto' CHECK (bg_removal IN ('off', 'auto', 'strong')),
  drone_count       INTEGER NOT NULL,
  width             INTEGER NOT NULL,
  height            INTEGER NOT NULL,
  is_group          BOOLEAN NOT NULL DEFAULT FALSE,
  sequence_enabled  BOOLEAN NOT NULL DEFAULT FALSE,
  source_sha256     TEXT NOT NULL,
  preview_path      TEXT NOT NULL,
  cutout_path       TEXT NOT NULL,
  gcs_raw_uri       TEXT,
  crop_meta_json    JSONB,
  file_size_bytes   BIGINT NOT NULL,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_drone_shows_created_at ON drone_shows (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_drone_shows_signature
  ON drone_shows (source_sha256, name, density, template_id, bg_removal);

CREATE TABLE IF NOT EXISTS generation_jobs (
  id                TEXT PRIMARY KEY,
  show_id           TEXT REFERENCES drone_shows(id) ON DELETE SET NULL,
  stage             TEXT NOT NULL CHECK (stage IN ('uploading', 'isolating', 'sampling', 'locking', 'ready', 'failed')),
  progress_pct      SMALLINT NOT NULL DEFAULT 0 CHECK (progress_pct BETWEEN 0 AND 100),
  engine            TEXT NOT NULL DEFAULT 'fallback:edge-kmeans',
  dropped_islands   INTEGER NOT NULL DEFAULT 0,
  error_message     TEXT,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS export_history (
  id                BIGSERIAL PRIMARY KEY,
  show_id           TEXT NOT NULL REFERENCES drone_shows(id) ON DELETE CASCADE,
  format            TEXT NOT NULL CHECK (format IN ('png', 'html', 'json_coords')),
  exported_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
