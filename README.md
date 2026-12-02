# VeriGram — Social Media Platform Protected by DeepGuard

A full-stack **MySQL + Django + React** social media platform built to demonstrate **[DeepGuard](https://github.com/HARIRAJAN44/deep_guard.git)** AI-image detection in a real-world social feed.

Every image uploaded by any user is automatically sent to your **DeepGuard** backend (`POST /api/v1/analyze/image`) using the API key configured in the Admin Panel. If DeepGuard detects AI generation or manipulation, the post is **publicly flagged** for everyone to see, complete with confidence score and forensic details.

---

## Screenshots

### Live Social Feed with DeepGuard AI Detection
![VeriGram Feed](docs/screenshots/verigram-feed.png)

### Platform Home View
![VeriGram Home](docs/screenshots/verigram-home.png)

---

## How It Works

```text
User Registers (Email 6-Digit OTP via Gmail SMTP)
        │
        ▼
User Uploads Image (React + Vite)
        │
        ▼
VeriGram Backend (Django + MySQL)
        │  POST /api/v1/analyze/image
        │  Authorization: Bearer dg_...
        ▼
DeepGuard Forensic Pipeline (C2PA Provenance + EXIF + 5-Model ML Ensemble)
        │  Returns assessment, confidence, explanation & reasons
        ▼
Public Verification Banner on Post (Live Auto-Refresh Every 4s)
```

---

## Features

- **Email OTP Registration & Authentication**:
  - New users register with **Username**, **Email**, **Password**, and **Bio**, then verify a **6-digit OTP** sent via **Google Gmail SMTP** (`OTP_DEV_MODE=false`) or printed to the console in dev mode (`OTP_DEV_MODE=true`).
  - Sign in using either **Email or Username**.
- **Role-Gated Admin Panel (`admin@gmail.com` / `admin123`)**:
  - Signing in as admin opens the **Admin Panel** to configure the DeepGuard Server URL (`http://localhost:8000`), paste the `dg_...` API key, test connectivity, view platform-wide verification stats, and rescan unverified posts.
  - Normal registered/logged-in users see a clean social media UI without any API key or admin controls.
- **Seamless Live Feed & Community Updates**:
  - Background polling every 4 seconds automatically displays new posts, likes, comments, verification updates, and newly registered Community Members without manual page refreshes.
- **Social Interactions & Filtering**:
  - Upload images with captions, **Like**, **Comment**, **Follow / Unfollow**, view user profiles, and filter by **All Posts**, **Following**, **AI-Flagged**, and **Verified Authentic**.
- **Public AI-Generated Flags & Forensic Reports**:
  - Displays `AI-GENERATED IMAGE FLAGGED BY DEEPGUARD`, `Verified Authentic by DeepGuard`, etc., with an expandable **Forensic Report**.
- **Cloudflare Tunnel Ready**:
  - Configured with `allowedHosts: true` and `/api` + `/media` proxy in Vite for instant `*.trycloudflare.com` sharing.

---

## Tech Stack
- **Frontend**: React 18, TypeScript, Vite 5, Lucide Icons
- **Backend**: Django 5, Django REST Framework, django-cors-headers, PyMySQL, Pillow, Requests, python-dotenv
- **Database**: MySQL 8.0 (`verigram_db`)
- **AI Verification**: [DeepGuard](https://github.com/HARIRAJAN44/deep_guard.git) (`POST /api/v1/analyze/image`)

---

## Setup & Run

### 1. Configure Environment (`backend/.env`)
Copy `backend/.env.example` to `backend/.env` and set your MySQL and Gmail SMTP credentials:
```env
DB_NAME=verigram_db
DB_USER=root
DB_PASSWORD=your_mysql_password
DB_HOST=127.0.0.1
DB_PORT=3306

DEEPGUARD_DEFAULT_URL=http://localhost:8000
DEEPGUARD_DEFAULT_API_KEY=

OTP_DEV_MODE=false
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USE_TLS=true
SMTP_USERNAME=your_email@gmail.com
SMTP_PASSWORD=your_16_char_google_app_password
SMTP_FROM=VeriGram <your_email@gmail.com>
```

### 2. Start DeepGuard
Make sure your **DeepGuard** backend is running on `http://localhost:8000` and generate an API key (`dg_...`).

### 3. Start VeriGram Backend (Django + MySQL on port 8001)
```powershell
.\start_backend.ps1
```

### 4. Start VeriGram Frontend (React + Vite on port 5174)
```powershell
cd frontend
npm install
npm run dev -- --port 5174 --host
```

### 5. Configure DeepGuard API Key (Admin)
1. Open VeriGram in your browser (`http://localhost:5174` or your Cloudflare Tunnel URL).
2. Sign in with `admin@gmail.com` / `admin123` to open the **Admin Panel**.
3. Set **DeepGuard Server URL** to `http://localhost:8000`, paste your `dg_...` key, click **Test Connection**, and click **Save API Key**.
4. Normal users can now register (via Email OTP), sign in, and upload images that are automatically verified by DeepGuard!
