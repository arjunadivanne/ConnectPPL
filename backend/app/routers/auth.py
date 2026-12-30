from fastapi import APIRouter, HTTPException, status
import psycopg
from app.auth import create_access_token, hash_password, verify_password
from app.db import get_conn
from app.schemas import AuthResponse, LoginRequest, SignupRequest
from app.ws_manager import manager

router = APIRouter(prefix="/api/auth", tags=["auth"])


def serialize_profile(row: dict) -> dict:
    return {
        "id": str(row["id"]),
        "username": row["username"],
        "display_name": row["display_name"],
        "avatar_url": row.get("avatar_url"),
        "bio": row.get("bio") or "",
        "is_online": manager.is_online(str(row["id"])),
        "last_seen_at": row["last_seen_at"].isoformat() if row.get("last_seen_at") else None,
    }


@router.post("/signup", response_model=AuthResponse, status_code=status.HTTP_201_CREATED)
def signup(payload: SignupRequest):
    email = payload.email.strip().lower()
    username = payload.username.strip().lower()
    display_name = payload.display_name.strip()
    if "@" not in email:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Please enter a valid email address",
        )

    pw_hash = hash_password(payload.password)

    try:
        with get_conn() as conn:
            with conn.cursor() as cur:
                cur.execute(
                    """
                    insert into public.profiles (email, password_hash, username, display_name)
                    values (%s, %s, %s, %s)
                    returning id, email, username, display_name, avatar_url, bio, is_online, last_seen_at
                    """,
                    (email, pw_hash, username, display_name),
                )
                row = cur.fetchone()
            conn.commit()
    except RuntimeError as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=str(exc),
        ) from exc
    except psycopg.errors.UniqueViolation as exc:
        msg = str(exc).lower()
        detail = (
            "That username is already taken"
            if "username" in msg
            else "An account with that email already exists"
        )
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=detail) from exc

    profile = serialize_profile(row)
    token = create_access_token(profile["id"], email)
    return {"access_token": token, "token_type": "bearer", "profile": profile}


@router.post("/login", response_model=AuthResponse)
def login(payload: LoginRequest):
    email = payload.email.strip().lower()
    try:
        with get_conn() as conn:
            with conn.cursor() as cur:
                cur.execute(
                    """
                    select id, email, password_hash, username, display_name, avatar_url, bio, is_online, last_seen_at
                    from public.profiles
                    where lower(email) = %s
                    limit 1
                    """,
                    (email,),
                )
                row = cur.fetchone()
    except RuntimeError as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=str(exc),
        ) from exc

    if not row or not verify_password(payload.password, row["password_hash"]):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password",
        )

    profile = serialize_profile(row)
    token = create_access_token(profile["id"], row["email"])
    return {"access_token": token, "token_type": "bearer", "profile": profile}
