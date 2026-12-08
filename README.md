# CampusMess — College Hostel Mess Food Booking & Verification System

A full-stack, production-quality College Hostel Mess Food Booking and QR Verification System built with **FastAPI**, **SQLAlchemy**, **Alembic**, **React.js (Vite)**, **Tailwind CSS**, and **Recharts**.

---

## Key Features

- **Admin-Only Student Registry**: Students cannot self-register. Admins create, edit, deactivate, search, filter, and bulk-import students via CSV or Excel (`.xlsx`).
- **Role-Based JWT Authentication**: Dedicated portals and protected API routes for **Admin**, **Hostel Student**, and **Mess Staff** with bcrypt password hashing and rate limiting on login and verification endpoints.
- **Daily Food Menu Management**: Date- and meal-wise menus (`BREAKFAST`, `LUNCH`, `SNACKS`, `DINNER`) with menu items, dietary tags, booking windows, collection windows, and portion caps.
- **Race-Safe Meal Booking & Cancellation**: Database-enforced uniqueness (`active_slot_key`) and atomic quantity updates prevent duplicate bookings and overbooking.
- **Signed Opaque QR Passes**: Each booking generates an unpredictable HMAC-signed opaque token (`CMQR.<nonce>.<sig>`) containing zero student PII, downloadable as a PNG pass.
- **Counter Verification (QR Scan + Manual Lookup)**: Mess staff scan student QR codes via camera/scanner or verify by Booking ID. Atomic database transactions prevent double collection.
- **Analytics, Notifications & Reports**: Recharts visualizations, in-app notifications, audit logs, and downloadable CSV / Excel reports (Daily, Weekly, Monthly, Collection, Uncollected Food, Participation, Hostel-wise).

---

## Demo Credentials

> All demo accounts use synthetic placeholder records.

| Role | Identifier | Email | Password |
| :--- | :--- | :--- | :--- |
| **Admin** | `ADMIN001` | `admin@college.edu` | `Admin@123` |
| **Mess Staff 1** | `STAFF001` | `staff1@college.edu` | `Staff@123` |
| **Mess Staff 2** | `STAFF002` | `staff2@college.edu` | `Staff@123` |
| **Student (Active)** | `STU2026001` .. `STU2026022` | `aarav.sharma@college.edu` | `Student@123` |
| **Student (Inactive Test)** | `STU2026023` | `inactive.student@college.edu` | `Student@123` |

---

## Project Structure

```text
college-mess-booking/
├── backend/
│   ├── app/
│   │   ├── main.py
│   │   ├── config.py
│   │   ├── database.py
│   │   ├── seed.py
│   │   ├── models/
│   │   ├── schemas/
│   │   ├── routes/
│   │   ├── services/
│   │   ├── middleware/
│   │   ├── utils/
│   │   └── dependencies/
│   ├── migrations/
│   ├── tests/
│   ├── requirements.txt
│   └── .env.example
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   ├── context/
│   │   ├── layouts/
│   │   ├── pages/
│   │   ├── routes/
│   │   ├── services/
│   │   ├── App.jsx
│   │   └── main.jsx
│   ├── package.json
│   └── vite.config.js
├── database/
│   ├── schema.sql
│   └── seed.sql
├── docs/
│   └── ARCHITECTURE.md
└── README.md
```

---

## Quick Start

### 1. Backend Setup (FastAPI + Alembic + SQLite/PostgreSQL/MySQL)

```bash
cd backend
pip install -r requirements.txt
cp .env.example .env
python -m alembic upgrade head
python -m app.seed
python -m uvicorn app.main:app --reload --port 8000
```

Backend API & Swagger Docs: `http://127.0.0.1:8000/docs`

To switch from local SQLite to **PostgreSQL** or **MySQL**, update `DATABASE_URL` in `backend/.env` and install `psycopg2-binary` or `pymysql`, then run `python -m alembic upgrade head` and `python -m app.seed`.

### 2. Frontend Setup (React + Vite + Tailwind CSS)

```bash
cd frontend
npm install
npm run dev
```

Frontend App: `http://localhost:5173` (Vite proxies `/api` requests to `http://127.0.0.1:8000`).

---

## Running Tests

### Backend Tests (Pytest)
```bash
cd backend
python -m pytest -v
```

### Frontend Tests (Vitest + React Testing Library)
```bash
cd frontend
npm test
```
