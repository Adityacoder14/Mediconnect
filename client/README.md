# MediConnect frontend

React 19 + TypeScript + Vite + Tailwind CSS v4. By default it talks to the real Express API
(`VITE_USE_MOCK=false` in `.env`, see [../docs/SETUP.md](../docs/SETUP.md)). With `VITE_USE_MOCK=true` it runs
**without a backend**: a mock API inside the app stores data in the browser, handy for UI work.

## 1. Requirements
- Node.js **22.12 or newer** (`node -v`)
- Internet for `npm install` (and once for the OCR model, ~4 MB, cached afterwards)

## 2. Run it
```bash
npm install        # downloads packages into node_modules (first time only)
npm run dev        # starts http://localhost:5173 and opens the browser
```
Other commands: `npm run build` (production build in `dist/`), `npm run preview` (serve the build),
`npm run typecheck`.

## 3. Demo accounts (password `Demo@123`)
| Role | Email | Name |
|---|---|---|
| Patient | patient@mediconnect.demo | Rahul Verma |
| Doctor | doctor@mediconnect.demo | Dr. Ananya Sharma |
| Receptionist | reception@mediconnect.demo | Pooja Shinde |
| Lab staff | lab@mediconnect.demo | Kiran More |
| Admin | admin@mediconnect.demo | Nikhil Deshmukh |

The login page has one-click buttons for each. **Reset demo data** (Admin > Settings; also on the login
page in mock mode) restores a fresh clinic day.

**Real-time demo:** open two browser windows (e.g. normal + another tab), sign in as Receptionist in
one and Doctor in the other. Check a patient in: the doctor's queue and bell update instantly.
Each tab keeps its own login unless you tick "Keep me signed in".

## 4. Settings (`.env`)
Copy `.env.example` to `.env`:
| Variable | Meaning |
|---|---|
| `VITE_USE_MOCK` | `false` = real Express API. `true` = built-in mock API (no backend needed) |
| `VITE_API_URL` | Real API base URL, e.g. `http://localhost:5000/api` |
| `VITE_SOCKET_URL` | Socket.IO server URL |
| `VITE_GOOGLE_CLIENT_ID` | Google OAuth client ID; empty = demo Google button |
| `VITE_SHOW_DEMO_LOGINS` | `true` shows the one-click demo accounts on the login page |

## 5. Folder structure
```
src/
  ai/            symptom checker engine + knowledge base, OCR pipeline, prescription parser
  components/
    ui/          design system: Button, Field, Modal, DataTable, Tabs, MonitorStrip...
    layout/      DashboardLayout (sidebar + top bar), NotificationBell, CommandPalette (Ctrl+K)...
    shared/      domain components: SlotPicker, MedicineEditor, PrescriptionModal, InvoiceModal...
  config/        env.ts (reads .env), constants.ts (roles, menus, statuses)
  context/       AuthContext, ThemeContext, NotificationContext
  hooks/         useApi, useRealtime, useDebounce, useFileUrl, useClinicSettings
  mock/          the mock backend: db.ts (localStorage), seed.ts (demo data), router.ts,
                 routes/*.ts (80 endpoints), adapter.ts (plugs into Axios), bus.ts (real-time)
  pages/         public/, shared/, patient/, doctor/, reception/, lab/, admin/
  routes/        AppRoutes.tsx (all URLs), ProtectedRoute.tsx (login + role guard)
  services/      http.ts (Axios + JWT), realtime.ts, *.service.ts (one per API area)
  types/         index.ts: every data shape (the contract with the backend)
  utils/         format, pdf (jsPDF), csv, ics, medicine, lab helpers
```

## 6. Deploy
See [../docs/DEPLOYMENT.md](../docs/DEPLOYMENT.md): Vercel with *Root directory* = `client`, build
`npm run build`, output `dist`, and the `VITE_*` variables pointing at your Render API.
`vercel.json` already sends every route to `index.html`.
