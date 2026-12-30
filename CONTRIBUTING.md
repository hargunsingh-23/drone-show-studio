# Contributing to Drone Show Studio

Thanks for contributing. Keep changes small, typed, and aligned with the existing architecture.

## Local Setup

1. **Backend:**
   ```bash
   cd backend
   python3 -m venv .venv && source .venv/bin/activate
   pip install -r requirements.txt
   cp .env.example .env
   python3 run.py
   ```
2. **Frontend:**
   ```bash
   cd frontend
   npm install
   npm run dev
   ```

## Branch & Commit Conventions

- Never commit directly to `main` (or `master`). Create a descriptive branch:
  - `feat/<short-name>` — new functionality
  - `fix/<short-name>` — bug fixes
  - `chore/<short-name>` — tooling, hygiene, dependency updates
  - `docs/<short-name>` — documentation only
- Use [Conventional Commits](https://www.conventionalcommits.org/):
  - `feat: add pincer strike shockwave timing control`
  - `fix: preserve low-contrast silhouettes during mask cleanup`
  - `docs: update Cloud Run IAM checklist`

## Checks Before Opening a PR

- **Frontend:** Run `npm run lint` (`tsc --noEmit`) and `npm run build` in `frontend/`.
- **Backend:** Run `python3 -m py_compile $(find app -name '*.py')` in `backend/`.
- Confirm no secrets, `.env` files, `node_modules/`, `backend/vendor/`, or build artifacts appear in `git status`.
- Open a **draft PR** first if work is still in progress.
