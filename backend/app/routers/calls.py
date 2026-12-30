from typing import Dict, List
from fastapi import APIRouter, Depends, Query
from app.auth import AuthenticatedUser, get_current_user
from app.db import get_conn
from app.routers.auth import serialize_profile
from app.schemas import CallOut

router = APIRouter(prefix="/api/calls", tags=["calls"])


@router.get("", response_model=List[CallOut])
def list_calls(
    limit: int = Query(default=30, ge=1, le=100),
    user: AuthenticatedUser = Depends(get_current_user),
):
    with get_conn() as conn:
        with conn.cursor() as cur:
            cur.execute(
                """
                select * from public.calls
                where caller_id = %s or callee_id = %s
                order by started_at desc
                limit %s
                """,
                (user.id, user.id, limit),
            )
            rows = cur.fetchall()
            user_ids = list(
                {str(uid) for r in rows for uid in (r.get("caller_id"), r.get("callee_id")) if uid}
            )
            profiles_map: Dict[str, dict] = {}
            if user_ids:
                cur.execute(
                    """
                    select id, username, display_name, avatar_url, bio, is_online, last_seen_at
                    from public.profiles
                    where id = any(%s::uuid[])
                    """,
                    (user_ids,),
                )
                for p in cur.fetchall():
                    profiles_map[str(p["id"])] = serialize_profile(p)

    out: List[dict] = []
    for r in rows:
        caller_id = str(r["caller_id"])
        callee_id = str(r["callee_id"])
        out.append(
            {
                "id": str(r["id"]),
                "conversation_id": str(r["conversation_id"]),
                "caller_id": caller_id,
                "callee_id": callee_id,
                "status": r["status"],
                "started_at": r["started_at"].isoformat(),
                "answered_at": r["answered_at"].isoformat() if r.get("answered_at") else None,
                "ended_at": r["ended_at"].isoformat() if r.get("ended_at") else None,
                "duration_seconds": r.get("duration_seconds"),
                "caller": profiles_map.get(caller_id),
                "callee": profiles_map.get(callee_id),
            }
        )
    return out
