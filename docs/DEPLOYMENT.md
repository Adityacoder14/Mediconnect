# Deploy MediConnect (MongoDB Atlas + Render + Vercel)

```
Vercel (React app)  ──►  Render: mediconnect-api (Express + Socket.IO)  ──►  MongoDB Atlas
                                    │
                                    └──►  Render: mediconnect-ai (FastAPI, Docker)
```

All three have free plans. Free Render services **sleep after 15 minutes without visits**; the first
request after that takes about a minute. Open the site 2 minutes before a demo.

## 1. Before you start

- The app works on your laptop with Atlas (docs/SETUP.md, option A).
- Atlas > Network Access contains `0.0.0.0/0`.
- The whole project is on GitHub (one repository with `client/`, `server/`, `ai-service/` in it):
  ```powershell
  git init
  git add .
  git commit -m "MediConnect full stack"
  git branch -M main
  git remote add origin https://github.com/YOUR-USERNAME/mediconnect.git
  git push -u origin main
  ```
  `.env` files are ignored by Git on purpose: secrets are typed into Render and Vercel instead.

## 2. Render: API and AI service (Blueprint)

1. Sign in at https://render.com with GitHub.
2. **New > Blueprint** > pick your `mediconnect` repository. Render reads `render.yaml` and shows two services:
   `mediconnect-ai` (Docker) and `mediconnect-api` (Node).
3. It asks for the values marked `sync: false`. Fill in:
   | Key | Value |
   |---|---|
   | `MONGO_URI` | your Atlas connection string (with `/mediconnect`) |
   | `CLIENT_URL` | `http://localhost:5173` for now (you change it in step 4) |
   | `AI_SERVICE_URL` | `https://mediconnect-ai.onrender.com` (the AI service's URL; check the exact name on its page) |
   | `GOOGLE_CLIENT_ID`, `CLOUDINARY_*` | same as your `server/.env`, or leave empty |
4. Click **Apply**. The AI image takes 5 to 10 minutes to build the first time.
5. Test: `https://mediconnect-ai.onrender.com/health` and `https://mediconnect-api.onrender.com/api/health`.
   With `SEED_IF_EMPTY=true` the API loads the demo clinic automatically if the database is empty.

Manual alternative (no Blueprint): *New > Web Service* > your repo:
- API: Root Directory `server`, Runtime Node, Build `npm ci --include=dev && npm run build`, Start `npm start`, add the environment variables from `server/.env.example` (set `NODE_ENV=production` and a long `JWT_SECRET`).
- AI: Root Directory `ai-service`, Runtime **Docker**.

## 3. Vercel: the React app

1. Sign in at https://vercel.com with GitHub > **Add New > Project** > import `mediconnect`.
2. **Root Directory**: `client`. Framework: Vite (detected). Build `npm run build`, Output `dist`.
3. **Environment Variables**:
   | Key | Value |
   |---|---|
   | `VITE_USE_MOCK` | `false` |
   | `VITE_API_URL` | `https://mediconnect-api.onrender.com/api` |
   | `VITE_SOCKET_URL` | `https://mediconnect-api.onrender.com` |
   | `VITE_GOOGLE_CLIENT_ID` | your Client ID (or empty) |
4. **Deploy**. You get a URL such as `https://mediconnect-yourname.vercel.app`.

## 4. Connect them

1. Render > `mediconnect-api` > Environment > set `CLIENT_URL` to your Vercel URL
   (several allowed: `https://mediconnect-yourname.vercel.app,http://localhost:5173`). Save (it redeploys).
2. Google Cloud > your OAuth client > add the Vercel URL to **Authorized JavaScript origins**.
3. Open the Vercel URL > log in as Administrator > Settings: Database, AI service and Socket.IO should be green.

Vercel *preview* deployments (one per Git branch) get different URLs; only the production URL is in `CLIENT_URL`, so test previews against your laptop API or add their URL too.

## 5. Docker (one machine, any cloud VM or your laptop)

```bash
docker compose up --build
```

Starts MongoDB, the AI service, the API (loads demo data on first start) and the web app at http://localhost:8080.
To use Atlas instead of the bundled MongoDB, change `MONGO_URI` in `docker-compose.yml`.
To build only one image: `docker build -t mediconnect-api ./server`.

## 6. After a demo

- Admin > Settings > **Reset demo data** gives you a fresh clinic day.
- For a real clinic: set `ALLOW_DEMO_RESET=false`, `SEED_IF_EMPTY=false` on Render and `VITE_SHOW_DEMO_LOGINS=false` on Vercel, and change the demo passwords.
