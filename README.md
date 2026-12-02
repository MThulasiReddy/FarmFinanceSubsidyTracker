# Farm Finance & Subsidy Tracker

A full-stack, three-tier web application for managing farm plots, crops, agricultural income and expenses, loans and repayments, internal government subsidy scheme applications, in-app alerts, and a Google Gemini-powered AI Farm Financial Advisor.

## Architecture & Tech Stack

- **Presentation Layer (Tier 1):** React.js, Vite, Tailwind CSS, React Router DOM, Axios, Recharts, Lucide React
- **Application Layer (Tier 2):** Python, Django, Django REST Framework, SimpleJWT, `python-dotenv`, Google Gen AI SDK (`google-genai`)
- **Data Layer (Tier 3):** Supabase PostgreSQL (`psycopg[binary]`, `dj-database-url`) using `NUMERIC(12,2)` for monetary precision

Additional documentation:
- [Architecture Overview](docs/architecture.md)
- [Database Schema](docs/database-schema.md)
- [REST API Documentation](docs/api-documentation.md)
- [Docker, Render & Supabase Deployment Guide](docs/deployment-render-supabase.md)

---

## Project Structure

```text
MiniProject1/
├── backend/
│   ├── config/          # Settings, root URLs, pagination, WSGI/ASGI
│   ├── accounts/        # Custom User model, JWT auth, role permissions
│   ├── farmers/         # FarmerProfile & seed_demo_data management command
│   ├── farms/           # Farm CRUD scoped to farmer
│   ├── crops/           # Crop & harvest tracking
│   ├── transactions/    # Unified income/expense ledger & decimal reporting
│   ├── loans/           # Loans, repayments, frequency-aware balance math
│   ├── subsidies/       # Government schemes, rule-based eligibility, applications
│   ├── notifications/   # Loan due/overdue, subsidy deadline, status alerts
│   ├── ai_advisor/      # Isolated Gemini AI financial advisor
│   ├── tests/           # End-to-end API & security test suite
│   ├── manage.py
│   ├── requirements.txt
│   └── .env.example
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   ├── context/
│   │   ├── layouts/
│   │   ├── pages/
│   │   ├── services/
│   │   ├── utils/
│   │   ├── App.jsx
│   │   └── main.jsx
│   ├── package.json
│   └── .env.example
└── docs/
```

---

## Setup & Installation

### 1. Database Setup (Supabase PostgreSQL)

1. Create a Supabase project at [supabase.com](https://supabase.com).
2. In **Project Settings -> Database**, copy the PostgreSQL connection string (`URI`).
3. Ensure `?sslmode=require` is included in `DATABASE_URL`.

> For offline local testing without PostgreSQL, set `USE_SQLITE_FALLBACK=True` in `backend/.env`. Do not use SQLite in production.

### 2. Backend Setup (Django + DRF)

```bash
cd backend
python -m venv .venv
# Windows PowerShell:
.venv\Scripts\Activate.ps1
# macOS/Linux:
# source .venv/bin/activate

pip install -r requirements.txt
```

Create `backend/.env` from `backend/.env.example`:

```bash
cp .env.example .env
```

Update `backend/.env` with your values:

```env
DJANGO_SECRET_KEY=replace-with-a-strong-random-secret-key
DJANGO_DEBUG=True
DJANGO_ALLOWED_HOSTS=localhost,127.0.0.1
DATABASE_URL=postgresql://postgres.<PROJECT_REF>:<PASSWORD>@aws-0-<REGION>.pooler.supabase.com:6543/postgres?sslmode=require
USE_SQLITE_FALLBACK=False
CORS_ALLOWED_ORIGINS=http://localhost:5173,http://127.0.0.1:5173
GEMINI_API_KEY=your_api_key_here
GEMINI_MODEL=gemini-3.5-flash-lite
```

Apply migrations and start the backend server:

```bash
python manage.py migrate
python manage.py runserver 8000
```

#### Optional: Development Demo Data

To populate sample farmer/admin accounts, farms, crops, transactions, loans, and subsidy schemes for local demonstration only:

```bash
python manage.py seed_demo_data
```

Demo accounts created by the seed command (development only):
- **Farmer:** `ramesh@farmtracker.demo` / `FarmerDemo@123`
- **Admin:** `admin@farmtracker.demo` / `AdminDemo@123`

To create a real administrator account in production, use:

```bash
python manage.py createsuperuser
```
*(Set `role = "admin"` in Django admin or shell for custom admin accounts.)*

### 3. Frontend Setup (React + Vite)

```bash
cd frontend
cp .env.example .env
npm install
npm run dev
```

Open `http://localhost:5173` in your browser.

---

## Google Gemini AI Advisor Setup

1. Obtain an API key from [Google AI Studio](https://aistudio.google.com/).
2. Set `GEMINI_API_KEY` inside `backend/.env` (never expose it in `frontend/.env` or React source code).
3. Restart the Django server.
4. How it works (`backend/ai_advisor/`):
   - All financial figures (monthly income, expenses, net profit, loan balances, upcoming repayments, crop profitability, and subsidies) are computed deterministically in Python from PostgreSQL records.
   - Sanitized financial summaries—excluding passwords, tokens, email addresses, and phone numbers—are passed to the official `google-genai` SDK.
   - Errors such as missing API keys (`503`), rate limits (`429`), or invalid model outputs (`502`) are handled gracefully while still returning the computed Python financial summary.
   - AI responses include an advisory disclaimer and never execute financial transactions automatically.

---

## Running Tests & Verification

Run the Django backend test suite (9 tests covering auth, farmer data isolation, financial calculations, loan repayments, subsidy workflows, notifications, and Gemini AI error/sanitization handling):

```bash
cd backend
python manage.py test tests -v 2
```

Verify the frontend production bundle:

```bash
cd frontend
npm run build
```

---

## Production Deployment Notes (Docker + Render + Supabase)

This repository includes [render.yaml](render.yaml), [backend/Dockerfile](backend/Dockerfile), [frontend/Dockerfile](frontend/Dockerfile), and [docker-compose.yml](docker-compose.yml) for one-tap Render Blueprint + Supabase PostgreSQL deployment. See [docs/deployment-render-supabase.md](docs/deployment-render-supabase.md) for step-by-step instructions.
