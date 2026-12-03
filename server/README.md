# MediConnect API (Node.js + Express + MongoDB)

```bash
npm install
cp .env.example .env      # Windows: copy .env.example .env   -> set MONGO_URI
npm run check:db          # tests the database connection
npm run seed              # loads the demo clinic (deletes existing MediConnect data!)
npm run dev               # http://localhost:5000/api, restarts when you save a file
```

| Script | What it does |
|---|---|
| `npm run dev` | Development server with auto-restart (tsx watch) |
| `npm run build` / `npm start` | Compile TypeScript to `dist/` and run it (production) |
| `npm run seed` | Delete MediConnect collections and load 4 months of demo data |
| `npm run check:db` | Test `MONGO_URI` and list collections |
| `npm run typecheck` | Type errors only |
| `npm run export:ai-data` | Copy the symptom knowledge base to `ai-service/app/data/` |

## How a request flows

```
app.ts        helmet, cors, json, morgan  ->  loadUser (reads the JWT)  ->  routes/*.routes.ts
routes        URL + requireAuth('doctor', ...)   ->   controllers/*.controller.ts
controllers   validate, read/write MongoDB with models/*, call services (notify, audit, storage, AI)
services      activity.ts (notifications + Socket.IO push + audit log), storage.ts (Cloudinary),
              aiClient.ts (FastAPI), slots.ts (free appointment times), populate.ts (joins), mail.ts
middleware    auth.ts (JWT, roles), upload.ts (multer), error.ts ({ message } JSON errors)
```

## Folder structure

```
src/
  app.ts, server.ts      Express app and start-up (MongoDB + Socket.IO)
  config/                env.ts (all settings), db.ts (Mongoose connection)
  models/                17 Mongoose schemas (User, Patient, Doctor, Appointment, Prescription, ...)
  routes/                URL -> controller, with role checks
  controllers/           auth, people, appointment, clinical, lab, billing, misc (analytics, AI, ...)
  services/              shared logic (see above)
  socket/                Socket.IO rooms: user:<id>, role:<role>
  ai-fallback/           TypeScript symptom engine used when the Python service is offline
  seed/                  demo data generator and loader
  shared/types.ts        the same TypeScript types the React app uses
```

Data rules worth knowing for the viva:

- **No double booking**: an appointment stores `slotKey = doctorId|date|time` with a unique index, so MongoDB itself refuses a second booking of the same slot.
- **Atomic counters**: `APT-1001`, `RX-5001`, `INV-2026-7001` come from `$inc` on a counters collection.
- **Atomic payment**: `findOneAndUpdate({ _id, status: 'unpaid' })` makes double payment impossible.
- **Passwords**: bcrypt hashes (`select: false`, never sent to the browser). Reset links are JWTs that stop working after the password changes.
