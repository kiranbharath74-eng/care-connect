# CARE CONNECT — Full-Stack Rural Digital Healthcare Platform

CARE CONNECT is a commercial-grade, low-bandwidth digital healthcare web application built to connect patients in remote villages with verified medical specialists through an intuitive, responsive, and 3D-enhanced interface backed by a Python FastAPI REST/WebSocket API and relational SQL database.

> **Academic Prototype Notice:** All patient profiles, doctor records, medical reports, and consultations included in the seed script are fictional demonstration data. This platform does not provide automated medical diagnoses or automated prescriptions.

---

## Technology Stack

- **Frontend:** React 18, Vite, React Router v6, Tailwind CSS, Three.js, React Three Fiber (`@react-three/fiber`), Drei (`@react-three/drei`), Framer Motion, Recharts, Lucide React
- **Backend:** Python 3.13, FastAPI, Uvicorn, SQLAlchemy 2.0, Pydantic v2, Alembic Migrations, Pillow (server-side image compression), WebSockets
- **Database:** PostgreSQL (primary production schema & Alembic migrations), with optional SQLite configuration for local offline development
- **Authentication & Security:** JWT (`PyJWT`), `bcrypt` password hashing, Role-Based Access Control (`patient`, `doctor`, `admin`), protected file downloads, and SQL `audit_logs`

---

## Project Structure

```text
CARE-CONNECT/
├── frontend/
│   ├── public/assets/
│   ├── src/
│   │   ├── admin/          # Admin Dashboard, Manage Patients/Doctors, Verify, Analytics, Support, Audit
│   │   ├── components/     # CareConnectLogo3D, FloatingMedicalScene3D, Calendar3D, DoctorCard3D, BookingConfirmation3D
│   │   ├── doctor/         # Doctor Dashboard, Profile & Availability, Patients, Appointments, Reports, Consultations
│   │   ├── hooks/          # AuthContext (JWT + Low-Data Mode), Network status hook
│   │   ├── layouts/        # Responsive PortalLayout sidebar shell
│   │   ├── pages/          # Login, Register, About, Services, Public Doctors, Contact + shared Messages/Notifications/Settings
│   │   ├── patient/        # Patient Dashboard, Profile, Find Doctors, 3D Booking, Upload Reports, Medical Records
│   │   ├── services/       # API client, XHR upload progress, WebSocket URL builder, offline public cache
│   │   ├── styles/         # Tailwind CSS & glassmorphic 3D utility styles
│   │   ├── App.jsx
│   │   └── main.jsx
│   └── package.json
├── backend/
│   ├── app/
│   │   ├── api/            # auth, public, patient, doctor, appointments, messages (REST + WS), reports, notifications, admin
│   │   ├── core/           # Settings & JWT/bcrypt RBAC security
│   │   ├── database/       # SQLAlchemy engine & SessionLocal
│   │   ├── models/         # 12 relational SQL tables
│   │   ├── schemas/        # Pydantic v2 request/response models
│   │   ├── services/       # Slot generator, audit logger, notifications, WebSocket connection manager
│   │   └── main.py
│   ├── migrations/         # Alembic migration scripts (PostgreSQL & SQLite compatible)
│   ├── tests/              # Automated pytest API integration tests
│   ├── uploads/            # Protected uploaded medical reports & avatars
│   ├── seed.py             # Fictional dataset seeder (10 doctors, 15 patients, 20 appointments, 15 reports, 10 chats)
│   └── requirements.txt
├── .env.example
├── .gitignore
└── README.md
```

---

## Database Schema (12 Relational Tables)

1. `users`
2. `patient_profiles`
3. `doctor_profiles`
4. `doctor_availability`
5. `appointments`
6. `conversations`
7. `messages`
8. `medical_reports`
9. `consultations`
10. `notifications`
11. `support_requests`
12. `audit_logs`

---

## Setup & Installation Instructions

### 1. Configure Environment Variables

Copy `.env.example` to `backend/.env` and configure your PostgreSQL connection string:

```env
DATABASE_URL=postgresql+psycopg://postgres:your_password@localhost:5432/care_connect
SECRET_KEY=replace-with-a-strong-random-secret-key
CORS_ORIGINS=http://localhost:5173,http://127.0.0.1:5173
```

*(For quick local testing without a PostgreSQL server, you may set `DATABASE_URL=sqlite:///./care_connect.db`.)*

### 2. Backend Setup (Python FastAPI)

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe -m alembic upgrade head
.\.venv\Scripts\python.exe seed.py
.\.venv\Scripts\python.exe -m uvicorn app.main:app --reload --port 8000
```

API documentation will be available at `http://localhost:8000/docs`.

### 3. Frontend Setup (React + Vite)

```powershell
cd frontend
npm.cmd install
npm.cmd run dev
```

*(Using `npm.cmd` avoids Windows PowerShell `npm.ps1` execution policy blocks. `@rollup/wasm-node` is configured in `package.json` so Vite runs cleanly without blocked native `.node` addons on Windows.)*

Open `http://localhost:5173` in your browser.

---

## Demo Login Accounts

| Role | Email | Password | Notes |
| --- | --- | --- | --- |
| **Patient** | `ramesh.kumar@patient.demo` | `Patient@123` | 15 seeded rural patients (`Patient@123`) |
| **Doctor** | `aarav.sharma@careconnect.org` | `Doctor@123` | 10 seeded doctors across 8 specializations (`Doctor@123`) |
| **Doctor (Unverified)** | `nikhil.verma@careconnect.org` | `Doctor@123` | Ready for Admin verification demo |
| **Admin** | `admin@careconnect.org` | `Admin@123` | Full oversight, verification & analytics |

---

## Automated Verification

Run backend integration tests from `backend/`:

```powershell
.\.venv\Scripts\python.exe -m pytest -v
```

Tests verify health/DB connectivity, patient registration & duplicate email rejection, invalid login handling, 3D slot availability & double-booking prevention, doctor acceptance & consultation recording, authorized medical report uploads/downloads/deletions, real-time messaging persistence, admin doctor verification, support ticket resolution, and audit logging.
