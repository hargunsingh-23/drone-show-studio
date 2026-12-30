# Drone Show Studio

Full-stack **Drone Show Studio** built with **Next.js 15 (App Router, TypeScript)**, **Three.js (`InstancedMesh` quadcopters)**, **GSAP + ScrollTrigger**, **Lenis**, and a **Python FastAPI** backend.

**Live Demo:** https://drone-show-1029636049039.asia-south1.run.app

## Features

- **3D Quadcopter `DS` Monogram Scroll Entrance** (`DsScatterHero.tsx` + `DroneFleet3D.tsx` + `DsMonogramPaths.ts`): GSAP ScrollTrigger pinned hero with 4-part instanced quadcopters (matte-graphite chassis, X-frame arms, 4 spinning rotors, LED domes + wingtip strobes), velocity-based pitch & roll banking, and multi-vector 3D scatter.
- **Attack / Lock-On 3D Template Pack** (`TemplateGallery3D.tsx` + `formationMath.ts`): Hover-activated 3D strike previews (`Pincer Strike`, `Orbital Vortex / Breach`, `Barrage Convergence`, `Diwali Breach`, `Holi Crossfire`, `Tiranga Lock-On`, `Birthday Strike`, `Anniversary Strike`) plus 12 total themes including Indian festivals and monochrome `Terminal Breach`.
- **High-Limit Upload Studio (Optional Crop)** (`UploadStudio.tsx` + `ImageCropModal.tsx`): Supports JPEG, PNG, WebP, HEIC, and AVIF up to **100 MB** (`MAX_UPLOAD_MB`), direct-drop bypass ("Skip Crop" toggle), optional `react-easy-crop` framing drawer, and live upload progress.
- **Foreground Segmentation & Noise Cleanup** (`backend/app/services/drone_vision.py`): Supports `rembg` (`u2net_human_seg` / `isnet-general-use`) + OpenCV `connectedComponentsWithStats` island pruning with a zero-dependency pure-Pillow fallback for slim runtimes, interactive `Soft ↔ Strict` threshold slider, multi-person toggles, and live `Original / Mask / 3D Drones / Live Show` switching.
- **Custom Motion-Reactive Cursor** (`CustomCursor.tsx`): GPU-composited `requestAnimationFrame` lerp visor cursor with velocity stretch, magnetic CTA pull, and contextual labels (`VIEW`, `CROP`, `3D DRONE`, `UPLOAD`, `SKIP CROP`). Disabled on touch devices and `prefers-reduced-motion`.
- **Production-Ready Cloud Setup** (`backend/app/services/gcp_storage.py`, `backend/db/schema.sql`, `infra/gcp/`): Optional GCS V4 signed URL uploads, PostgreSQL (Cloud SQL) schema, Dockerfiles, CORS/lifecycle policies, and least-privilege IAM checklist.

## Project Structure

```text
drone-show-studio/
├── frontend/                 # Next.js 15 + React 19 + TypeScript + Tailwind + Three.js + GSAP
│   ├── src/app/              # App Router layout, globals.css, page.tsx
│   ├── src/components/       # Studio & UI components
│   ├── src/data/             # 3D preset templates catalog
│   ├── src/drone/            # DS SVG vector sampler & 3D formation/attack math
│   ├── src/lib/              # Types, templates metadata, API client
│   └── Dockerfile
├── backend/                  # FastAPI + Pydantic v2 layered API
│   ├── app/
│   │   ├── routes/           # HTTP controllers (/api/shows, /api/vision/segment, /api/uploads/signed-url)
│   │   ├── services/         # drone_vision.py, drone_service.py, gcp_storage.py
│   │   └── repositories/     # PostgreSQL & JSON fallback repositories
│   ├── db/schema.sql         # Cloud SQL / PostgreSQL schema
│   ├── seed/                 # Default sample formation cutout
│   ├── .env.example
│   ├── requirements.txt
│   ├── requirements-vision.txt
│   └── Dockerfile
└── infra/gcp/                # GCS CORS, lifecycle TTL, and least-privilege IAM/deploy guide
```

## Local Development

### Backend (FastAPI)

```bash
cd backend
cp .env.example .env
pip install -r requirements.txt
# Optional for full ONNX u2net_human_seg + OpenCV segmentation:
# pip install -r requirements-vision.txt
python3 run.py
```

### Frontend (Next.js)

```bash
cd frontend
npm install
npm run dev
```

Open `http://localhost:3000` (backend runs on `http://localhost:8080`).

## Google Cloud Deployment

See [infra/gcp/README.md](infra/gcp/README.md) for GCS bucket setup, CORS/lifecycle policies, least-privilege IAM roles, and Cloud Run deployment flags.
