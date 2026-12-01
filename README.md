# VeriGram — Social Media Platform Protected by DeepGuard

A full-stack **MySQL + Django + React** social media platform built to demonstrate **[DeepGuard](https://github.com/HARIRAJAN44/deep_guard.git)** AI-image detection in a real-world social feed.

Every image uploaded by any user is automatically sent to your **DeepGuard** backend (`POST /api/v1/analyze/image`) using the API key you paste into VeriGram. If DeepGuard detects AI generation or manipulation, the post is **publicly flagged** for everyone to see, complete with confidence score and forensic details.

## Screenshot

![VeriGram Feed with DeepGuard AI Detection](docs/screenshots/verigram-feed.png)

## How It Works

```text
User Uploads Image (React)
        │
        ▼
VeriGram Backend (Django + MySQL)
        │  POST /api/v1/analyze/image
        │  Authorization: Bearer dg_...
        ▼
DeepGuard AI Forensic Pipeline
        │  Returns assessment, confidence, explanation & reasons
        ▼
Public Verification Banner on Post (Visible to Everyone)
```

## Features
- **User Accounts & Profiles**: Register, sign in, view user profiles, bios, follower/following counts, and post history.
- **Social Interactions**: Upload images with captions, **Like**, **Comment**, and **Follow / Unfollow** users.
- **DeepGuard API Key Integration**: Paste your `dg_...` API key and DeepGuard server URL (default `http://localhost:8000`) directly in the UI, test the connection, and scan unverified posts.
- **Public AI-Generated Flags**: Every post displays a public verification banner visible to everyone (`AI-GENERATED IMAGE FLAGGED BY DEEPGUARD`, `Verified Authentic`, etc.) and an expandable **Forensic Report** (`assessment`, `confidence`, `explanation`, `reasons`, `request_id`, `processing_time_ms`).
- **Feed Filtering**: Switch between **All Posts**, **Following**, **AI-Flagged**, and **Verified Authentic**.

## Tech Stack
- **Frontend**: React 18, TypeScript, Vite, Lucide Icons
- **Backend**: Django 5, Django REST Framework, PyMySQL, Requests
- **Database**: MySQL 8.0
- **AI Verification**: [DeepGuard](https://github.com/HARIRAJAN44/deep_guard.git) (`POST /api/v1/analyze/image`)

## Setup & Run

### 1. Configure MySQL
Copy `backend/.env.example` to `backend/.env` and set your MySQL credentials:
```env
DB_NAME=verigram_db
DB_USER=root
DB_PASSWORD=your_mysql_password
DB_HOST=127.0.0.1
DB_PORT=3306
```

### 2. Start DeepGuard
Make sure your **DeepGuard** backend is running on `http://localhost:8000` and generate an API key (`dg_...`) from DeepGuard.

### 3. Start VeriGram Backend (Django + MySQL on port 8001)
```powershell
.\start_backend.ps1
```

### 4. Start VeriGram Frontend (React + Vite on port 5173)
```powershell
.\start_frontend.ps1
```

### 5. Connect DeepGuard API Key
1. Open `http://localhost:5173` in your browser and register/sign in.
2. Click **"Paste DeepGuard API Key"** in the top bar.
3. Paste your `dg_...` key, click **Test Connection**, and click **Save API Key**.
4. Upload an image — VeriGram will send it to DeepGuard and publicly flag the post if it is AI-generated!
