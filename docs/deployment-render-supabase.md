# Docker, Render & Supabase One-Tap Deployment Guide

This setup deploys both the **React/Nginx frontend** (`farm-finance-web`) and the **Django/Gunicorn backend** (`farm-finance-api`) as Docker containers on **Render**, backed by **Supabase PostgreSQL**.

---

## Files Included

- [render.yaml](../render.yaml) — Render Blueprint for one-tap multi-service deployment
- [backend/Dockerfile](../backend/Dockerfile) & [backend/entrypoint.sh](../backend/entrypoint.sh) — Python 3.12 + Gunicorn + WhiteNoise + auto-migrations
- [frontend/Dockerfile](../frontend/Dockerfile) & [frontend/entrypoint.sh](../frontend/entrypoint.sh) — Node 22 build + Nginx Alpine SPA & `/api/` reverse proxy
- [docker-compose.yml](../docker-compose.yml) — Local full-stack Docker testing

---

## Step 1: Prepare Supabase PostgreSQL

1. Create or open your project in [Supabase](https://supabase.com/).
2. Click **Connect** (or **Project Settings -> Database**) and select **Session pooler** or **Transaction pooler** (IPv4 compatible—required for Render Free web services).
3. Copy the PostgreSQL URI, replace `[YOUR-PASSWORD]` with your database password, and ensure `?sslmode=require` is appended:
   ```text
   postgresql://postgres.<PROJECT_REF>:<PASSWORD>@aws-0-<REGION>.pooler.supabase.com:6543/postgres?sslmode=require
   ```
   *(Django settings automatically configure `prepare_threshold=None` and `CONN_MAX_AGE=0` when using Supabase PgBouncer pooler URLs.)*

---

## Step 2: One-Tap Blueprint Deploy on Render

1. Push this repository to GitHub (make sure `backend/.env` is **not** committed—`.gitignore` already excludes it).
2. In the [Render Dashboard](https://dashboard.render.com/), click **New + -> Blueprint**.
3. Select your GitHub repository. Render automatically detects `render.yaml` at the root.
4. When prompted for secrets (`sync: false`), enter:
   - `DATABASE_URL`: Your Supabase Pooler URI from Step 1
   - `GEMINI_API_KEY`: Your Google Gemini API key
5. Click **Apply** (Deploy). Render builds both Docker images, runs `python manage.py migrate --noinput` automatically in `backend/entrypoint.sh`, and starts both services.

### Important Post-Deploy Check (If Render Suffixes Service Names)
Because `.onrender.com` subdomains are globally unique, if Render names your backend `farm-finance-api-xxxx.onrender.com` instead of `farm-finance-api.onrender.com`:
1. Open **`farm-finance-web` -> Environment** on Render and update `API_UPSTREAM` to `https://<your-actual-backend-subdomain>.onrender.com`.
2. Open **`farm-finance-api` -> Environment** and update `CORS_ALLOWED_ORIGINS` to `https://<your-actual-frontend-subdomain>.onrender.com`.
*(The frontend Nginx container reads `API_UPSTREAM` at startup without needing a rebuild.)*

---

## Step 3: Create an Admin User or Optional Demo Seed

In the Render Dashboard for **`farm-finance-api` -> Shell** (or locally pointed at `DATABASE_URL`):
- Create a production administrator:
  ```bash
  python manage.py createsuperuser
  python manage.py shell -c "from accounts.models import User; u = User.objects.order_by('-id').first(); u.role = 'admin'; u.save()"
  ```
- Optional demo data (for academic/demo preview only): set `RUN_DEMO_SEED=true` temporarily or run `python manage.py seed_demo_data` in the Shell.

---

## Optional: Test the Docker Setup Locally

With Docker Desktop running and `backend/.env` configured:

```bash
docker compose up --build
```

- Frontend (Nginx + `/api` proxy): `http://localhost:3000`
- Backend API health check: `http://localhost:8000/api/health/`
