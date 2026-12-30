from typing import List
import psycopg
from fastapi import APIRouter, Depends, HTTPException, Query, status
from app.auth import AuthenticatedUser, get_current_user
from app.db import get_conn
from app.routers.auth import serialize_profile
from app.schemas import ProfileOut, ProfileUpdate

router = APIRouter(prefix="/api", tags=["profiles"])


@router.get("/me", response_model=ProfileOut)
def get_me(user: AuthenticatedUser = Depends(get_current_user)):
    with get_conn() as conn:
        with conn.cursor() as cur:
            cur.execute(
                """
                select id, username, display_name, avatar_url, bio, is_online, last_seen_at
                from public.profiles
                where id = %s
                limit 1
                """,
                (user.id,),
            )
            row = cur.fetchone()
    if not row:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Profile not found")
    return serialize_profile(row)


@router.put("/me", response_model=ProfileOut)
def update_me(
    payload: ProfileUpdate,
    user: AuthenticatedUser = Depends(get_current_user),
):
    updates = {
        k: v for k, v in payload.model_dump(exclude_unset=True).items() if v is not None
    }
    if "username" in updates:
        updates["username"] = updates["username"].lower().strip()
    if not updates:
        return get_me(user)

    allowed_cols = {"display_name", "username", "bio", "avatar_url"}
    set_clauses = []
    values = []
    for key, val in updates.items():
        if key in allowed_cols:
            set_clauses.append(f"{key} = %s")
            values.append(val)
    set_clauses.append("updated_at = now()")
    values.append(user.id)

    try:
        with get_conn() as conn:
            with conn.cursor() as cur:
                cur.execute(
                    f"""
                    update public.profiles
                    set {", ".join(set_clauses)}
                    where id = %s
                    returning id, username, display_name, avatar_url, bio, is_online, last_seen_at
                    """,
                    values,
                )
                row = cur.fetchone()
            conn.commit()
    except psycopg.errors.UniqueViolation as exc:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="That username is already taken",
        ) from exc

    if not row:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Profile not found")
    return serialize_profile(row)


@router.get("/users", response_model=List[ProfileOut])
def search_users(
    q: str = Query(default="", max_length=60),
    user: AuthenticatedUser = Depends(get_current_user),
):
    cleaned = q.strip()
    with get_conn() as conn:
        with conn.cursor() as cur:
            if cleaned:
                pattern = f"%{cleaned}%"
                cur.execute(
                    """
                    select id, username, display_name, avatar_url, bio, is_online, last_seen_at
                    from public.profiles
                    where id <> %s
                      and (username ilike %s or display_name ilike %s)
                    order by display_name
                    limit 25
                    """,
                    (user.id, pattern, pattern),
                )
            else:
                cur.execute(
                    """
                    select id, username, display_name, avatar_url, bio, is_online, last_seen_at
                    from public.profiles
                    where id <> %s
                    order by display_name
                    limit 25
                    """,
                    (user.id,),
                )
            rows = cur.fetchall()
    return [serialize_profile(r) for r in rows]
