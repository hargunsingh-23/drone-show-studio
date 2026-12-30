<div align="center">

# Drone Show Studio

**Turn any portrait or group photo into a live, choreographed 3D drone light show.**

[![Next.js](https://img.shields.io/badge/Next.js-15.1.6-0B0D0E?style=flat-square&logo=next.js&logoColor=white)](https://nextjs.org/)
[![React](https://img.shields.io/badge/React-19.0.0-0B0D0E?style=flat-square&logo=react&logoColor=61DAFB)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.7.3-0B0D0E?style=flat-square&logo=typescript&logoColor=3178C6)](https://www.typescriptlang.org/)
[![Three.js](https://img.shields.io/badge/Three.js-0.188-0B0D0E?style=flat-square&logo=three.js&logoColor=D2FF00)](https://threejs.org/)
[![FastAPI](https://img.shields.io/badge/FastAPI-0.115.6-0B0D0E?style=flat-square&logo=fastapi&logoColor=009688)](https://fastapi.tiangolo.com/)
[![Python](https://img.shields.io/badge/Python-3.12%2B-0B0D0E?style=flat-square&logo=python&logoColor=3776AB)](https://www.python.org/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-3.4.17-0B0D0E?style=flat-square&logo=tailwindcss&logoColor=38BDF8)](https://tailwindcss.com/)
[![Cloud Run](https://img.shields.io/badge/Deploy-Cloud_Run-0B0D0E?style=flat-square&logo=googlecloud&logoColor=4285F4)](https://cloud.google.com/run)

[Overview](#overview) · [Architecture](#architecture) · [Features](#features) · [Quick Start](#quick-start) · [Structure](#project-structure) · [Roadmap](#roadmap)

</div>

---

## Overview

Creating a realistic drone-show preview from a normal photo usually fails in two ways: cluttered backgrounds turn into floating noise dots, and generic filters look flat instead of behaving like flying quadcopters. **Drone Show Studio** separates background cleanup, 3D choreography, and live playback into a single full-stack app—supporting optional framing, adjustable foreground isolation, real-time `InstancedMesh` 3D quadcopters, and self-contained HTML/PNG exports.

**Key design trade-offs:**
- **Graceful CV fallback:** `drone_vision.py` runs `rembg` (`u2net_human_seg` / `isnet-general-use`) + OpenCV connected-component pruning when heavy ML libraries are installed, and falls back to a zero-C-dependency pure-Pillow edge-aware k-means pipeline for slim Cloud Run runtimes.
- **Zero-config persistence fallback:** Uses PostgreSQL (`psycopg`) when `DATABASE_URL` is configured, and falls back automatically to an atomic local JSON store (`JsonFileShowRepository`) in local or Starter Tier environments.
- **Static frontend export:** Next.js exports a static bundle (`output: "export"`) served directly by FastAPI, removing a separate Node runtime in production while keeping local dev decoupled.

---

## Architecture

```mermaid
flowchart LR
    U["Browser (Next.js 15 + Three.js + GSAP)"] -->|"Optional Crop / Skip Crop"| UP["UploadStudio"]
    UP -->|"POST /api/uploads/signed-url"| API["FastAPI Router (shows.py)"]
    UP -->|"POST /api/vision/segment"| API
    UP -->|"POST /api/shows"| API

    API -->|"V4 signed PUT or local fallback"| GCS["GcpStorageService (GCS / Local)"]
    API --> SVC["DroneShowService"]
    SVC --> VIS["drone_vision.py (rembg + cv2 / Pillow fallback)"]
    SVC --> REPO["ShowRepository (PostgreSQL / JSON fallback)"]
    SVC --> EXP["PNG Preview & Standalone HTML Export"]

    VIS -->|"Isolated RGBA cutout + detected boxes"| U
    U -->|"3D coordinates & attack vectors"| SWARM["DroneSwarm3D / DroneFleet3D (InstancedMesh)"]
```

---

## Tech Stack

Exact versions verified from [`frontend/package.json`](frontend/package.json), [`backend/requirements.txt`](backend/requirements.txt), and [`backend/requirements-vision.txt`](backend/requirements-vision.txt).

| Category | Technology | Version | Purpose |
| :--- | :--- | :--- | :--- |
| **Languages** | TypeScript | `5.7.3` | Strict frontend typing (`tsc --noEmit`) |
| | Python | `3.12+` (Cloud Run `3.13`) | FastAPI backend & image-processing pipeline |
| **Frontend** | Next.js (App Router) | `15.1.6` | Static-export React app (`output: "export"`) |
| | React / React DOM | `19.0.0` | Component architecture |
| | Three.js | `^0.188.0` | `InstancedMesh` 3D quadcopters & orbit previews |
| | GSAP + ScrollTrigger | `3.12.7` | Scroll-scrubbed `DS` 3D monogram entrance & reveals |
| | Lenis | `^1.3.32` | Smooth scrolling synced with ScrollTrigger |
| | Tailwind CSS | `3.4.17` | Styling & monochrome/Acid Volt design tokens |
| | `react-easy-crop` | `^6.3.0` | Optional pan/zoom/rotate sky-frame cropper |
| | Lucide React | `0.469.0` | UI icon set |
| **Backend** | FastAPI | `0.115.6` | Layered REST API & static bundle serving |
| | Uvicorn | `0.34.0` | ASGI server |
| | Pydantic | `2.10.4` | Strict request/response validation |
| | `python-multipart` | `0.0.20` | Multipart image upload parsing |
| | Pillow | `11.0.0` | Image decoding, EXIF transpose, fallback segmentation & PNG export |
| **Optional Vision** | `rembg[cpu]` | `>=2.0.59` | Primary `u2net_human_seg` / `isnet-general-use` cutout model |
| | `opencv-python-headless` | `>=4.10.0.84` | `connectedComponentsWithStats` & morphological cleanup |
| | NumPy | `>=1.26.4` | Mask array ops for OpenCV pipeline |
| **Data / Storage** | PostgreSQL (`psycopg`) | `3.2.3` | Production persistence (see [`backend/db/schema.sql`](backend/db/schema.sql)) |
| | Local JSON store | built-in | Zero-dependency fallback when `DATABASE_URL` is unset |
| | Google Cloud Storage | optional | V4 signed URL uploads for large files (up to `MAX_UPLOAD_MB`) |
| **Tooling / CI** | GitHub Actions | `ci.yml` | TypeScript check, Next.js build, and Python `py_compile` |
| | Docker | multi-stage | Separate `frontend/Dockerfile` and `backend/Dockerfile` |

---

## Features

- **Scroll-Scrubbed 3D `DS` Monogram Entrance:** [`DsScatterHero.tsx`](frontend/src/components/studio/DsScatterHero.tsx) + [`DroneFleet3D.tsx`](frontend/src/components/studio/DroneFleet3D.tsx) + [`DsMonogramPaths.ts`](frontend/src/drone/DsMonogramPaths.ts) sample chamfered aerospace SVG paths into layered `#F5F7F8` shell and `#D2FF00` spine targets. Four `InstancedMesh` layers render chassis, X-frame arms, 4 spinning rotors per drone, and LED domes with velocity-based pitch/roll banking (`pin: true`, `scrub: 1`, `end: "+=200%"`).
- **Attack / Lock-On 3D Template Pack (12 Total Themes):** [`TemplateGallery3D.tsx`](frontend/src/components/studio/TemplateGallery3D.tsx) + [`formationMath.ts`](frontend/src/drone/formationMath.ts) provide hover-activated 3D previews for `Pincer Strike`, `Orbital Breach`, `Barrage Convergence`, `Diwali Breach`, `Holi Crossfire`, `Tiranga Lock-On`, `Birthday Strike`, and `Anniversary Strike`, alongside Indian festival and monochrome `Terminal Breach` presets. Live controls adjust **Attack Pattern**, **Approach Speed**, **Scatter Spread**, **Impact Hold**, and **Replay Strike**.
- **High-Limit Upload Studio with Strictly Optional Crop:** [`UploadStudio.tsx`](frontend/src/components/studio/UploadStudio.tsx) accepts JPEG, PNG, WebP, HEIC, and AVIF up to `MAX_UPLOAD_MB` (default `100` MB). Includes a **Skip Crop (Original Dimensions)** toggle defaulting ON, plus an optional [`ImageCropModal.tsx`](frontend/src/components/studio/ImageCropModal.tsx) drawer (`16:9`, `1:1`, `4:5`, `Free`).
- **Multi-Stage Subject Isolation & Noise Cleanup:** [`drone_vision.py`](backend/app/services/drone_vision.py) strips stray background islands (`< 1.5%` of primary subject area), runs `3x3` morphological open/close and outer rim feathering, and exposes an interactive `Soft ↔ Strict` **Cleanup / Detail** slider, multi-person toggles, and **Original | Mask | 3D Drones | Live Show** view switching.
- **Motion-Reactive Custom Cursor:** [`CustomCursor.tsx`](frontend/src/components/studio/CustomCursor.tsx) uses pure refs and `requestAnimationFrame` lerp smoothing (zero React state re-renders per mouse move), velocity-based stretch, magnetic CTA pull, and contextual `data-cursor` labels. Disabled automatically on touch devices and when `prefers-reduced-motion: reduce` is active.
- **Structured Error Handling & Exports:** FastAPI returns typed JSON error envelopes (`ErrorResponse`), supports `GET /api/shows/{id}/image` (PNG preview), and generates standalone downloadable HTML files (`GET /api/shows/{id}/download-html`).

---

## Quick Start

### 1. Backend (FastAPI)

```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate        # Windows: .venv\Scripts\activate
pip install -r requirements.txt

# Optional: enable full ONNX u2net_human_seg + OpenCV segmentation
# pip install -r requirements-vision.txt

cp .env.example .env             # Leave DATABASE_URL / GCS_* blank for local mode
python3 run.py
```

The API listens on `http://localhost:8080` (health check: `GET /api/health`).

### 2. Frontend (Next.js)

In a second terminal:

```bash
cd frontend
npm install
npm run dev
```

Open `http://localhost:3000`.

### Environment Variables

All config is read from typed env vars in [`backend/app/config.py`](backend/app/config.py) (see [`backend/.env.example`](backend/.env.example)):

| Variable | Default | Description |
| :--- | :--- | :--- |
| `PORT` | `8080` | HTTP server port |
| `MAX_UPLOAD_MB` | `100` | Max upload size in MB (`1`–`250`) |
| `CORS_ORIGINS` | `localhost:3000,8080` | Comma-separated allowed origins |
| `DATABASE_URL` | *(empty)* | Optional PostgreSQL DSN; falls back to local JSON if unset |
| `GCP_PROJECT_ID` | *(empty)* | Optional GCP project for GCS signed uploads |
| `GCS_UPLOAD_BUCKET` | *(empty)* | Optional GCS bucket; falls back to local direct upload if unset |
| `SIGNED_URL_TTL_SECONDS` | `900` | Expiration for V4 signed PUT URLs (`60`–`3600`) |

---

## Project Structure

```text
drone-show-studio/
├── .github/
│   ├── ISSUE_TEMPLATE/
│   │   ├── bug_report.yml          # Structured bug report form
│   │   └── feature_request.yml     # Structured feature request form
│   ├── workflows/
│   │   └── ci.yml                  # Read-only type-check, build, and Python compile CI
│   └── PULL_REQUEST_TEMPLATE.md    # Standard PR checklist
├── backend/
│   ├── app/
│   │   ├── repositories/
│   │   │   └── show_repository.py  # PostgreSQL + atomic JSON fallback storage
│   │   ├── routes/
│   │   │   └── shows.py            # /api/health, /api/shows, /api/vision/segment, /api/uploads/signed-url
│   │   ├── services/
│   │   │   ├── drone_service.py    # Validation, PNG preview renderer, standalone HTML exporter
│   │   │   ├── drone_vision.py     # rembg/OpenCV segmentation + pure-Pillow fallback
│   │   │   └── gcp_storage.py      # GCS V4 signed URL generator + local fallback
│   │   ├── config.py               # Typed environment configuration
│   │   ├── main.py                 # FastAPI factory, CORS, error handlers, static serving
│   │   └── schemas.py              # Strict Pydantic v2 schemas
│   ├── db/schema.sql               # PostgreSQL / Cloud SQL schema
│   ├── seed/group-cutout.png       # Default sample formation asset
│   ├── .env.example                # Safe dummy environment variable template
│   ├── Dockerfile                  # Backend container image
│   ├── requirements.txt            # Core slim runtime dependencies
│   ├── requirements-vision.txt     # Optional ONNX + OpenCV dependencies
│   └── run.py                      # Uvicorn entrypoint
├── frontend/
│   ├── src/
│   │   ├── app/                    # Next.js App Router (layout, globals.css, page.tsx)
│   │   ├── components/
│   │   │   ├── studio/             # DsScatterHero, DroneFleet3D, DroneSwarm3D, TemplateGallery3D,
│   │   │   │                       # UploadStudio, ImageCropModal, DroneVisionControls, CustomCursor
│   │   │   └── ui/                 # Minimal primitives (Badge, Button, Card, Input, Skeleton, ErrorBoundary)
│   │   ├── data/templates.ts       # Pure 3D formation catalog metadata
│   │   ├── drone/                  # DsMonogramPaths.ts & formationMath.ts (3D coordinates/vectors)
│   │   └── lib/                    # Typed API client, template metadata, shared types/utils
│   ├── Dockerfile                  # Multi-stage static frontend image
│   └── package.json
├── infra/gcp/
│   ├── README.md                   # GCS setup, least-privilege IAM roles, Cloud Run deploy flags
│   ├── cors.json                   # Bucket CORS policy for signed PUT uploads
│   └── lifecycle.json              # 2-day TTL rule for temporary raw uploads
├── CONTRIBUTING.md
└── README.md
```

---

## Screenshots / Demo

Real captures can be placed under `docs/assets/` (for example, `docs/assets/preview.png` and `docs/assets/demo.gif`) and linked here once recorded.

- **Live deployment:** https://drone-show-1029636049039.asia-south1.run.app

---

## Roadmap

- Wire end-to-end async job polling against `generation_jobs` in [`backend/db/schema.sql`](backend/db/schema.sql) when PostgreSQL is enabled.
- Add automated backend unit tests (`pytest`) covering `drone_vision.py` mask edge cases and `/api/shows` validation errors.
- Prune unused legacy hero/gallery components once the current `DsScatterHero` + `UploadStudio` flow is finalized.
- Add recorded demo GIF and mobile viewport captures under `docs/assets/`.

---

## Contributing & License

- Contributions are welcome—see [CONTRIBUTING.md](CONTRIBUTING.md) for local setup, branch naming, and PR guidelines.
- **License:** No `LICENSE` file is currently committed. Choose a license (MIT is recommended for open-source portfolios) to add one.
