# MediConnect: Smart Healthcare Management Platform with AI

Final-year B.Tech (CSE) project. A full-stack platform that digitises a clinic: appointments,
electronic medical records (EMR), prescriptions, lab reports, billing, notifications and analytics,
with two AI modules: an **AI Symptom Checker** and **AI Prescription OCR**.

```
 Browser (React + TypeScript + Tailwind)                      http://localhost:5173
     │  REST (axios, JWT in "Authorization: Bearer ...")    ▲ live events (Socket.IO)
     ▼                                                       │
 Express API (Node.js)  ── Mongoose ──►  MongoDB (local or Atlas)    http://localhost:5000/api
     │        │
     │        └── uploads ──► Cloudinary (or server/uploads when no keys are set)
     ▼
 Python FastAPI AI service: OpenCV + PaddleOCR/EasyOCR + scikit-learn   http://localhost:8000/docs
```

| Folder | What |
|---|---|
| [`client/`](client/) | React 19 + TypeScript + Tailwind CSS v4. 5 role portals, 45 pages. Can also run alone with a built-in mock API (`VITE_USE_MOCK=true`). |
| [`server/`](server/) | Node.js + Express 5 + MongoDB (Mongoose). JWT + Google OAuth login, role-based access, Socket.IO, Cloudinary uploads, Nodemailer, aggregation analytics. |
| [`ai-service/`](ai-service/) | Python + FastAPI. Symptom checker (scikit-learn Logistic Regression + clinical rules) and prescription OCR (OpenCV preprocessing + PaddleOCR models, EasyOCR optional). |
| [`docs/`](docs/) | [SETUP.md](docs/SETUP.md) (run it on your laptop), [DEPLOYMENT.md](docs/DEPLOYMENT.md) (Atlas + Render + Vercel), [API.md](docs/API.md) (every endpoint). |
| `docker-compose.yml` | Whole stack (MongoDB + AI + API + web) with one command. |
| `render.yaml` | Render Blueprint for the API and the AI service. |

## Tech stack (as in the synopsis)

| Layer | Technology | Where |
|---|---|---|
| Frontend | React, TypeScript, Tailwind CSS | `client/` |
| Backend | Node.js, Express.js | `server/src/app.ts`, `routes/`, `controllers/` |
| Database | MongoDB with Mongoose (17 collections) | `server/src/models/` |
| Authentication | JWT (jsonwebtoken + bcrypt) and Google OAuth (google-auth-library) | `server/src/middleware/auth.ts`, `controllers/auth.controller.ts` |
| Real-time | Socket.IO (rooms per user and role) | `server/src/socket/`, `client/src/services/realtime.ts` |
| Cloud storage | Cloudinary (multer upload stream) | `server/src/services/storage.ts` |
| AI | Python, FastAPI, OpenCV, PaddleOCR (ONNX) / EasyOCR, scikit-learn | `ai-service/app/` |
| Deployment | Docker, Vercel (frontend), Render (API + AI) | `*/Dockerfile`, `docker-compose.yml`, `render.yaml`, `client/vercel.json` |

## Quick start (3 terminals)

Needs Node.js 22+, Python 3.12, and MongoDB (local or a free Atlas cluster). Full beginner steps: **[docs/SETUP.md](docs/SETUP.md)**.

```bash
# 1. AI service
cd ai-service
py -3.12 -m venv .venv          # needs Python 3.12 (macOS/Linux: python3.12 -m venv .venv)
.venv\Scripts\activate          # Windows   (macOS/Linux: source .venv/bin/activate)
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000

# 2. API (new terminal)
cd server
npm install
copy .env.example .env          # macOS/Linux: cp .env.example .env   -> then edit MONGO_URI
npm run seed                    # loads the demo clinic
npm run dev

# 3. Web app (new terminal)
cd client
npm install
copy .env.example .env          # VITE_USE_MOCK=false is already set
npm run dev
```

Open http://localhost:5173 and click a demo account (password for all: `Demo@123`):

| Role | Email |
|---|---|
| Patient | patient@mediconnect.demo |
| Doctor | doctor@mediconnect.demo |
| Receptionist | reception@mediconnect.demo |
| Lab staff | lab@mediconnect.demo |
| Administrator | admin@mediconnect.demo |

Or with Docker Desktop: `docker compose up --build`, then open http://localhost:8080.

## Features

- **Patient**: book / reschedule / cancel appointments (in-person or video), AI symptom checker that suggests a specialist and pre-fills the booking, medical records timeline, prescriptions as PDF with a QR verification code, lab reports with flagged values, medicine schedule with dose ticks, health tracker charts, online bill payment, ratings.
- **Doctor**: live queue, consultation screen (vitals, diagnosis, prescription, lab orders in one step), patient history, prescription OCR, lab results, weekly schedule and leave days.
- **Receptionist**: today's appointments, check-in with token numbers, walk-in registration, billing and payments, waiting-room TV screen (`/queue-display`).
- **Laboratory**: order queue with urgent first, sample tracking, result entry with automatic reference-range flags, report upload.
- **Administrator**: analytics dashboard (MongoDB aggregations), users and roles, doctors, departments, lab test catalogue, billing overview, audit log, clinic settings, system status.
- **Everywhere**: live notifications (Socket.IO), dark mode, mobile layout, command palette (Ctrl+K), PDF/CSV exports.
