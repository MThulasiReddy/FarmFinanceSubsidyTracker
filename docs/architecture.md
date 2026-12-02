# Architecture — Farm Finance & Subsidy Tracker

## 1. Three-Tier Architecture

The system follows a clean three-tier architecture with strict separation of concerns:

```
┌───────────────────────────────────────────┐
│   Tier 1: Presentation Layer (React/Vite) │
│   - Tailwind CSS + Recharts + Lucide      │
│   - Role-based Farmer & Admin UI          │
│   - Axios REST Client with JWT Auth       │
└─────────────────────┬─────────────────────┘
                      │ HTTPS / REST JSON
                      ▼
┌───────────────────────────────────────────┐
│   Tier 2: Application Layer (Django/DRF)  │
│   - JWT Authentication (SimpleJWT)        │
│   - Role & Ownership Permissions          │
│   - Financial & Loan Calculation Engine   │
│   - Rule-Based Subsidy Eligibility        │
│   - AI Advisor Service (Google GenAI SDK) │
└─────────────────────┬─────────────────────┘
                      │ Django ORM (psycopg)
                      ▼
┌───────────────────────────────────────────┐
│   Tier 3: Data Layer (Supabase Postgres)  │
│   - Managed PostgreSQL Database           │
│   - NUMERIC(12,2) Monetary Precision      │
│   - Indexed Foreign Keys & Constraints    │
└───────────────────────────────────────────┘
```

### Key Architectural Rules
1. **React never connects directly to PostgreSQL or Gemini.** All data access, authentication, financial calculations, and AI queries pass through Django REST Framework endpoints.
2. **Farmer Data Isolation:** Every farmer-owned entity (`Farm`, `Crop`, `Transaction`, `Loan`, `LoanRepayment`, `SubsidyApplication`, `Notification`, `AIConversationHistory`) is scoped to `request.user` on the backend. Client-supplied farmer IDs are never trusted.
3. **Deterministic Financial Math:** All monetary calculations (`Net Profit`, `Outstanding Loan Balance`, monthly aggregates, crop-wise profitability) use Python `decimal.Decimal` and PostgreSQL `NUMERIC(12,2)` fields before any data is returned to the UI or passed to Gemini.
4. **AI Isolation & Grounding:** All Gemini API logic lives inside `backend/ai_advisor/`. Only sanitized, aggregated financial summaries (never passwords, tokens, or unnecessary PII) are sent to Gemini, and responses are validated before returning to the frontend.

## 2. Django Modular Apps

| App | Responsibility |
| --- | --- |
| `config` | Django project settings, root URL routing, WSGI/ASGI entrypoints |
| `accounts` | Custom `User` model (`farmer` / `admin` roles), JWT login/register/profile |
| `farmers` | `FarmerProfile` model (landholding, state, district, category) and admin farmer directory |
| `farms` | `Farm` CRUD scoped to the authenticated farmer |
| `crops` | `Crop` CRUD, harvest tracking, and farm-level crop history |
| `transactions` | Unified `Transaction` table (`income`/`expense`), filtering, and decimal financial summaries |
| `loans` | `Loan` and `LoanRepayment` models, frequency-aware balance & schedule math |
| `subsidies` | `GovernmentScheme`, `SubsidyApplication`, rule-based eligibility checker, and admin review workflow |
| `notifications` | In-app alerts for loan dues/overdues, closing subsidies, and application status updates |
| `ai_advisor` | Gemini API client (`google-genai`), prompt engineering, financial context builder, and chat persistence |

## 3. Loan Calculation Assumptions

- Agricultural loans support `monthly`, `quarterly`, `half_yearly`, `yearly`, and `lump_sum` repayment frequencies.
- Total payable amount is modeled using simple annual interest over the loan tenure (`start_date` to `due_date`):
  $$\text{Total Interest} = \text{Principal} \times \frac{\text{Annual Rate}}{100} \times \frac{\text{Tenure Days}}{365}$$
  $$\text{Total Payable} = \text{Principal} + \text{Total Interest}$$
- If the user leaves `installment_amount` blank when creating a loan, the backend computes the suggested installment by dividing `Total Payable` by the number of periods implied by the selected `repayment_frequency` and loan tenure.
- When repayments are recorded, edited, or deleted, `total_repaid`, `outstanding_balance = max(0, Total Payable - total_repaid)`, `next_due_date`, and `status` (`active`, `overdue`, `completed`) are recalculated atomically on the server.
