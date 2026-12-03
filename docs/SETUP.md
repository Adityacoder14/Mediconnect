# Run MediConnect on your laptop (step by step)

This guide connects the three parts: **React app → Express API → MongoDB**, plus the **Python AI service**.
Commands are for Windows (PowerShell in VS Code). On macOS/Linux use `cp` instead of `copy`
and `source .venv/bin/activate` instead of `.venv\Scripts\activate`.

---

## 0. Install once

| Tool | Version | Check with |
|---|---|---|
| Node.js | 22 LTS or newer | `node -v` |
| Python | 3.12 (tick **"Add python.exe to PATH"** in the installer) | `python --version` (or `py -3.12 --version`) |
| Git | any | `git --version` |
| VS Code | any | |
| MongoDB Compass | any (to look inside the database) | |

If PowerShell says *running scripts is disabled*, run once: `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned`.

Unzip the project to a short path without spaces, for example `D:\Projects\mediconnect`, and open
that folder in VS Code. You will use **three terminals** (Terminal > New Terminal, then the **+** button).

---

## 1. Create the database (choose A or B)

### A. MongoDB Atlas, free cloud database (recommended: you need it for deployment anyway)

1. Sign up at https://www.mongodb.com/cloud/atlas/register.
2. **Create a cluster**: choose **M0 (Free)**, provider AWS, region **Mumbai (ap-south-1)**. Click *Create Deployment*.
3. **Create a database user** (Atlas shows this screen right away, or *Security > Database Access > Add New Database User*):
   username `mediconnect`, click *Autogenerate Secure Password*, **copy the password** somewhere safe.
   Use letters and numbers only; if your password has `@ # / : ?` you must URL-encode them (`@` → `%40`, `#` → `%23`).
4. **Allow your computer to connect**: *Security > Network Access > Add IP Address > Allow access from anywhere* (`0.0.0.0/0`) > Confirm.
   (Render's servers have changing IPs, so this is also needed after deployment.)
5. **Get the connection string**: *Database > Connect > Drivers*. Copy the string; it looks like
   `mongodb+srv://mediconnect:<db_password>@cluster0.abcde.mongodb.net/?retryWrites=true&w=majority&appName=Cluster0`
6. Make it yours: replace `<db_password>` with the password, and put the database name **`mediconnect`** right after `.net/`:
   ```
   mongodb+srv://mediconnect:YourPassword123@cluster0.abcde.mongodb.net/mediconnect?retryWrites=true&w=majority&appName=Cluster0
   ```

### B. MongoDB on your laptop

1. Download **MongoDB Community Server** (MSI) from https://www.mongodb.com/try/download/community.
2. Run the installer: *Complete*, keep **"Install MongoDB as a Service"** ticked (it then starts with Windows), and keep *Install MongoDB Compass* ticked.
3. Your connection string is: `mongodb://127.0.0.1:27017/mediconnect`

---

## 2. Start the API (terminal 1)

```powershell
cd server
npm install
copy .env.example .env
```

Open `server\.env` in VS Code and set:

```ini
MONGO_URI=<your connection string from step 1>
JWT_SECRET=<a long random string>
```

Make a random secret with: `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"`.

Then:

```powershell
npm run check:db     # ✅ MongoDB connected ... The database is empty. Run "npm run seed" next.
npm run seed         # loads 5 demo logins, 15 doctors, 26 patients and 4 months of history
npm run dev          # 🏥 MediConnect API running on http://localhost:5000/api
```

Check it in the browser: http://localhost:5000/api/health should show `{"status":"ok", ...}` and
http://localhost:5000/api/doctors a list of doctors. Leave this terminal running.

---

## 3. Start the AI service (terminal 2)

```powershell
cd ai-service
py -3.12 -m venv .venv          # macOS/Linux: python3.12 -m venv .venv
.venv\Scripts\activate          # the prompt now starts with (.venv)
pip install -r requirements.txt # 2 to 5 minutes the first time
uvicorn app.main:app --reload --port 8000
```

You should see `AI service ready` and, a few seconds later, `OCR engine ready: PaddleOCR PP-OCR ...`.
Open http://localhost:8000/docs to try `/predict` and `/ocr` directly.

The API checks for the AI service when it starts. Restart terminal 1 (`Ctrl+C`, then `npm run dev`)
and it should print `AI service: connected at http://127.0.0.1:8000`.
(If the AI service is off, the symptom checker still works with the built-in TypeScript engine
and OCR falls back to Tesseract in the browser, so a demo never breaks.)

---

## 4. Start the web app (terminal 3)

```powershell
cd client
npm install
copy .env.example .env          # already has VITE_USE_MOCK=false and the API URLs
npm run dev
```

The browser opens http://localhost:5173. Click **Administrator** under *Demo accounts*.
Go to **Settings**: the *Integrations* card should show Database **MongoDB**, AI service **FastAPI online**,
Real-time **Socket.IO**. That means everything is connected.

---

## 5. Try the full flow (great for the demo)

Open two or three browser tabs side by side. Each tab keeps its own login, so you can be the receptionist in one and the doctor in another.

1. **Receptionist** (`reception@...`): Dashboard > *Check in* a patient. The doctor's queue updates instantly (Socket.IO).
2. **Doctor** (`doctor@...`): *Start* the patient > enter vitals, diagnosis, a medicine, tick a lab test > *Complete consultation*.
   This creates the consultation note, prescription, lab order and bill in one go.
3. **Lab staff** (`lab@...`): Orders > *Collect sample* > *Enter results* > Submit. Abnormal values are flagged automatically.
4. **Patient** (`patient@...`): Bills > Pay online. Lab reports and Prescriptions > *Download PDF* (has a QR code you can scan to verify).
5. **Patient**: *AI symptom checker* > type "fever since 3 days with pain behind my eyes and joint pain" > see Dengue, risk level and the suggested specialist > *Book*.
6. **Doctor**: *Prescription OCR* > pick the *Handwritten note* sample > *Read prescription* > check the medicines > save to the patient's record.
7. **Admin**: Dashboard charts and Audit log show everything that just happened.

Look inside the database with **MongoDB Compass**: paste the same connection string > Connect > `mediconnect`
database > collections like `appointments`, `prescriptions`, `invoices`.

---

## 6. Optional connections (do them when the basics work)

### Cloudinary (file uploads in the cloud)
1. Sign up at https://cloudinary.com (free).
2. *Dashboard* (or *Settings > API Keys*): copy **Cloud name**, **API Key**, **API Secret**.
3. Add to `server\.env`:
   ```ini
   CLOUDINARY_CLOUD_NAME=your_cloud_name
   CLOUDINARY_API_KEY=123456789012345
   CLOUDINARY_API_SECRET=your_secret
   ```
4. Restart the API. It prints `File uploads: Cloudinary`. Upload a lab report PDF as lab staff;
   the file link now starts with `https://res.cloudinary.com/...` and appears in Cloudinary's *Media Library*.

Without these keys, files are saved in `server/uploads` (fine on your laptop, but lost on Render after a restart).

### Google sign-in (OAuth)
1. Go to https://console.cloud.google.com > project picker > **New project** "MediConnect".
2. *APIs & Services > OAuth consent screen* (Google Auth Platform > Branding): app name MediConnect, your email as support and developer contact. Audience: **External**. Under *Test users* add the Gmail addresses you will log in with.
3. *Clients* (or *Credentials > Create credentials > OAuth client ID*): type **Web application**.
   - **Authorized JavaScript origins**: `http://localhost:5173` and `http://127.0.0.1:5173` (later also your Vercel URL).
   - No redirect URI is needed.
4. Copy the **Client ID** (ends with `.apps.googleusercontent.com`) into **both** files:
   - `server\.env` → `GOOGLE_CLIENT_ID=...`
   - `client\.env` → `VITE_GOOGLE_CLIENT_ID=...`
5. Restart both terminals. The login page now shows the real "Sign in with Google" button.
   A new Google user becomes a patient account automatically.

### Password-reset emails (Gmail)
1. Turn on 2-Step Verification on your Google account, then create an **App password** at https://myaccount.google.com/apppasswords.
2. In `server\.env`: `SMTP_HOST=smtp.gmail.com`, `SMTP_PORT=587`, `SMTP_USER=you@gmail.com`, `SMTP_PASS=<16-letter app password>`, `MAIL_FROM=MediConnect <you@gmail.com>`.
Without SMTP the "Forgot password" page shows the reset link on screen instead (demo mode).

### EasyOCR instead of PaddleOCR
`pip install -r requirements-easyocr.txt` (downloads PyTorch, about 2 GB), then create `ai-service\.env` with `OCR_ENGINE=easyocr` and restart. PaddleOCR is the default because it is faster and fits the free hosting plan.

---

## 7. Every day after that

```powershell
# terminal 1
cd server; npm run dev
# terminal 2
cd ai-service; .venv\Scripts\activate; uvicorn app.main:app --reload --port 8000
# terminal 3
cd client; npm run dev
```

Want a fresh demo day (new queue, pending tests, unpaid bills)? Admin > Settings > **Reset demo data**, or `npm run seed` in `server`.

---

## 8. When something goes wrong

| Message | Fix |
|---|---|
| `Could not connect to MongoDB ... bad auth` | Wrong username/password in `MONGO_URI`. Reset the user's password in Atlas > Database Access. |
| `... querySrv ENOTFOUND` / timeout | Typo in the cluster address, or your network blocks Atlas: try a mobile hotspot, or check Network Access has `0.0.0.0/0`. |
| `connect ECONNREFUSED 127.0.0.1:27017` | Local MongoDB is not running: Windows key > *Services* > **MongoDB Server** > Start. |
| Login page says *Network Error* | The API is not running (terminal 1), or `VITE_API_URL` in `client\.env` is wrong. Restart `npm run dev` after editing `.env`. |
| Browser console: *blocked by CORS policy* | Add the exact address you open the app with to `CLIENT_URL` in `server\.env` (comma-separated, no trailing `/`), restart the API. |
| *Incorrect email or password* for demo accounts | You have not run `npm run seed`, or you seeded a different database name than `MONGO_URI` uses. |
| `EADDRINUSE: address already in use :::5000` | The API is already running in another terminal. Close it, or set `PORT=5001` (and update `client\.env`). |
| `pip` fails, or says no matching version of rapidocr-onnxruntime | Use 64-bit Python **3.12** (3.13 and newer are not supported by the OCR package yet). Delete the `.venv` folder and create it again with `py -3.12 -m venv .venv`. |
| Admin Settings shows *AI service offline* | Start terminal 2, then restart the API. Check http://localhost:8000/health. |
| Google button: *origin is not allowed* | Add `http://localhost:5173` to *Authorized JavaScript origins* and wait 5 minutes. |
