# REST API Documentation — Farm Finance & Subsidy Tracker

Base URL: `http://localhost:8000/api`

Authentication: JWT Bearer Token (`Authorization: Bearer <access_token>`) via `djangorestframework-simplejwt`.

---

## 1. Authentication (`/api/auth/`)
| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| `POST` | `/api/auth/register/` | Public | Register a new farmer account and `FarmerProfile`; returns JWT tokens + user |
| `POST` | `/api/auth/login/` | Public | Authenticate by `email` and `password`; returns `access`, `refresh`, `user` |
| `POST` | `/api/auth/refresh/` | Public | Exchange `refresh` token for a new `access` token |
| `GET` / `PATCH` | `/api/auth/me/` | Authenticated | Retrieve or update basic user info |
| `POST` | `/api/auth/change-password/` | Authenticated | Update password after verifying `current_password` |

## 2. Farmers (`/api/farmers/`)
| Method | Endpoint | Role | Description |
| --- | --- | --- | --- |
| `GET` / `PATCH` | `/api/farmers/me/` | Farmer | View or edit own farmer profile and landholding details |
| `GET` | `/api/farmers/` | Admin | List/search registered farmers (`?search=&state=`) |
| `GET` | `/api/farmers/{id}/` | Admin | View a farmer's profile details |

## 3. Farms (`/api/farms/`)
| Method | Endpoint | Role | Description |
| --- | --- | --- | --- |
| `GET` / `POST` | `/api/farms/` | Farmer | List own farms or create a new farm |
| `GET` / `PATCH` / `DELETE` | `/api/farms/{id}/` | Farmer | Retrieve, update, or delete an owned farm |

## 4. Crops (`/api/crops/`)
| Method | Endpoint | Role | Description |
| --- | --- | --- | --- |
| `GET` / `POST` | `/api/crops/` | Farmer | List own crops (`?farm=&season=&search=`) or add crop to a farm |
| `GET` / `PATCH` / `DELETE` | `/api/crops/{id}/` | Farmer | Retrieve, update harvest/yield, or delete a crop |

## 5. Income & Expenses (`/api/transactions/`)
| Method | Endpoint | Role | Description |
| --- | --- | --- | --- |
| `GET` / `POST` | `/api/transactions/` | Farmer | List/filter transactions (`?transaction_type=&category=&farm=&crop=&start_date=&end_date=&search=`) or create |
| `GET` / `PATCH` / `DELETE` | `/api/transactions/{id}/` | Farmer | Retrieve, update, or delete own transaction |
| `GET` | `/api/transactions/summary/` | Farmer | Aggregated `total_income`, `total_expenses`, `net_profit`, monthly trends, and breakdowns |

## 6. Loans & Repayments (`/api/loans/`, `/api/repayments/`)
| Method | Endpoint | Role | Description |
| --- | --- | --- | --- |
| `GET` / `POST` | `/api/loans/` | Farmer | List own loans (`?status=`) or add an agricultural loan |
| `GET` / `PATCH` / `DELETE` | `/api/loans/{id}/` | Farmer | Manage own loan (automatically recalculates balance & status) |
| `GET` | `/api/loans/summary/` | Farmer | Totals across principal, repaid, outstanding, and counts by status |
| `GET` / `POST` | `/api/repayments/` | Farmer | List (`?loan=`) or record a loan repayment (recalculates parent loan) |
| `DELETE` | `/api/repayments/{id}/` | Farmer | Delete repayment and recalculate parent loan balance |

## 7. Subsidies & Applications (`/api/subsidies/`, `/api/subsidy-applications/`)
| Method | Endpoint | Role | Description |
| --- | --- | --- | --- |
| `GET` | `/api/subsidies/` | Authenticated | List schemes (includes computed rule-based `eligibility` for farmers) |
| `POST` / `PATCH` / `DELETE` | `/api/subsidies/` | Admin | Create, edit, or delete government schemes |
| `GET` | `/api/subsidies/{id}/check-eligibility/` | Farmer | Run rule-based eligibility check with explicit disclaimer |
| `GET` / `POST` | `/api/subsidy-applications/` | Farmer / Admin | Farmers submit/list own applications; Admins list all (`?status=&scheme=&search=`) |
| `DELETE` | `/api/subsidy-applications/{id}/` | Farmer / Admin | Farmers can withdraw pending `submitted` applications |
| `PATCH` | `/api/subsidy-applications/{id}/review/` | Admin | Update `status`, `approved_amount`, `admin_remarks` and notify farmer |

## 8. Notifications (`/api/notifications/`)
| Method | Endpoint | Role | Description |
| --- | --- | --- | --- |
| `GET` | `/api/notifications/` | Authenticated | List notifications (auto-syncs loan & subsidy alerts for farmers) |
| `GET` | `/api/notifications/unread-count/` | Authenticated | Get unread notification count |
| `PATCH` | `/api/notifications/{id}/mark-read/` | Authenticated | Mark a single notification as read |
| `POST` | `/api/notifications/mark-all-read/` | Authenticated | Mark all notifications as read |
| `POST` | `/api/notifications/send/` | Admin | Send a general notice to a specific farmer (`user_id`) or all farmers |

## 9. Reports (`/api/reports/`)
| Method | Endpoint | Role | Description |
| --- | --- | --- | --- |
| `GET` | `/api/reports/summary/` | Farmer | Full financial dashboard report (income, expenses, loans, subsidies, crop/farm breakdowns) |
| `GET` | `/api/reports/admin-overview/` | Admin | Platform-wide statistics and recently registered farmers |

## 10. AI Financial Advisor (`/api/ai-advisor/`)
| Method | Endpoint | Role | Description |
| --- | --- | --- | --- |
| `GET` | `/api/ai-advisor/insights/` | Farmer | Generate monthly Gemini AI financial briefing from computed PostgreSQL metrics |
| `POST` | `/api/ai-advisor/chat/` | Farmer | Ask a natural-language question (`{"question": "..."}`) and persist conversation turn |
| `GET` / `DELETE` | `/api/ai-advisor/history/` | Farmer | Fetch or clear stored AI conversation history |
