# CHATJO

Real-time chat and 1:1 WebRTC audio calling app built with **React + TypeScript + Vite**, **FastAPI (REST + WebSockets)**, and **Supabase Postgres (`DATABASE_URL` only)**.

No Supabase API keys (`SUPABASE_URL`, `anon`, or `service_role`) are needed — the backend connects directly to your Postgres pooler URL, auto-creates the tables on startup, and handles salted PBKDF2 password hashing + JWT authentication.

## 1. Set Your Database Password
Open `backend/.env` and replace `[YOUR-DATABASE-PASSWORD]` with your Supabase Postgres password:
```env
DATABASE_URL=postgresql://postgres.phackhvofcblkblipobh:[YOUR-DATABASE-PASSWORD]@aws-1-ap-northeast-1.pooler.supabase.com:5432/postgres
```

## 2. Start Backend (FastAPI)
```powershell
cd backend
.\.venv\Scripts\python.exe -m uvicorn app.main:app --reload --reload-dir app --port 8001
```
Tables are created automatically on first startup (and [`supabase/migrations/0001_init_chatjo.sql`](supabase/migrations/0001_init_chatjo.sql) contains the exact schema if you prefer running it manually).

Run backend tests:
```powershell
.\.venv\Scripts\python.exe -m pytest -v
```

## 3. Start Frontend (React + Vite)
```powershell
cd frontend
npm.cmd run dev
```
Open `http://localhost:5173`. No `.env` is required for local development because it defaults to `http://localhost:8001` and `ws://localhost:8001/ws`.
