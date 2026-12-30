from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.config import get_settings
from app.db import close_pool, init_db
from app.routers import auth, calls, conversations, messages, profiles, ws

settings = get_settings()


@asynccontextmanager
async def lifespan(_app: FastAPI):
    if settings.is_configured:
        try:
            init_db()
        except Exception as exc:
            print(f"[CHATJO] Warning: could not initialize DB schema on startup: {exc}")
    yield
    close_pool()


app = FastAPI(
    title="CHATJO API",
    version="1.0.0",
    description="Real-time chat and WebRTC audio calling backend powered by FastAPI and Supabase Postgres.",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router)
app.include_router(profiles.router)
app.include_router(conversations.router)
app.include_router(messages.router)
app.include_router(calls.router)
app.include_router(ws.router)


@app.get("/health", tags=["system"])
def health_check():
    return {
        "status": "ok",
        "service": "chatjo-api",
        "database_configured": settings.is_configured,
    }
