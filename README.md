# CHESSIQ — Chess Analysis & Fair-Play Intelligence

CHESSIQ is a full-stack chess analysis and statistical fair-play investigation platform built with **React + TypeScript + Tailwind CSS** and **FastAPI + python-chess + Stockfish + OpenCV/Tesseract**.

## Key Features

- **3 Game Import Channels**: Upload `.pgn` files, paste PGN notation, or upload a scoresheet photo (JPG/PNG) for OpenCV + Tesseract OCR extraction with mandatory human review/editing.
- **Stockfish Engine Analysis**: Asynchronous `MultiPV=3` analysis via `python-chess`, White-normalized evaluation bar, move classifications (`Best`, `Excellent`, `Good`, `Inaccuracy`, `Mistake`, `Blunder`, `Book/Forced`), best-move arrows, and advantage trajectory chart.
- **Responsible Fair-Play Investigation**: Computes a normalized **0–100 Review-Priority Score** (`Low`, `Moderate`, `Elevated`, `High concern`) from non-forced engine agreement, ACPL & variance, critical-position precision, and optional `[%clk]` timing patterns—with explicit methodological limitations.
- **Session-Scoped Game History**: Persistent SQLite (dev) / PostgreSQL (prod) storage scoped by an anonymous `X-Client-Token`.

---

## Local Development (Windows)

### 1. Backend Setup

```powershell
cd backend
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
# Copy .env.example to .env and verify STOCKFISH_PATH points to your binary in ../stockfish/
.\.venv\Scripts\python.exe -m uvicorn app.main:app --reload --port 8000
```

> **Optional Local OCR:** Install [Tesseract OCR for Windows](https://github.com/UB-Mannheim/tesseract/wiki) and set `TESSERACT_CMD` in `backend/.env` if `tesseract` is not on your `PATH`.

### 2. Frontend Setup

```powershell
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173`. Vite proxies `/api/*` requests directly to `http://127.0.0.1:8000`.

### 3. Running Tests

```powershell
# Backend
cd backend
.\.venv\Scripts\python.exe -m pytest -v

# Frontend
cd frontend
npm test
npm run build
```

---

## Public Deployment Guide

### 1. Database (Free PostgreSQL)
Create a free PostgreSQL database on **Neon** or **Supabase** and copy its connection string (`postgresql+psycopg://...`).

### 2. Backend (Hugging Face Spaces Docker — Recommended Free Tier)
Hugging Face Spaces provides **2 vCPU / 16 GB RAM** and only sleeps after **48 hours** of inactivity:
1. Create a new **Space** on `huggingface.co/spaces` → choose **Docker** SDK (Blank).
2. Upload/push the contents of `backend/` to your Space repo (`Dockerfile`, `requirements.txt`, `app/`, `README.md`).
3. In **Space Settings → Variables & Secrets**, add:
   - `ENVIRONMENT=production`
   - `DEBUG=false`
   - `DATABASE_URL=<your-neon-or-supabase-url>`
   - `CORS_ORIGINS=https://<your-vercel-app>.vercel.app`
   - `STOCKFISH_PATH=/usr/games/stockfish`
   - `MAX_CONCURRENT_ENGINES=2`
4. Your backend URL will be `https://<hf-username>-<space-name>.hf.space`.

*(Alternative: `render.yaml` is also included if you prefer Render.)*

### 3. Frontend (Vercel / Cloudflare Pages)
Deploy `frontend/`:
- Set `VITE_API_BASE_URL=https://<your-backend-url>`
- `frontend/vercel.json` is included for client-side React Router fallback.
