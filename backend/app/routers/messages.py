from typing import Dict, List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query, status
from app.auth import AuthenticatedUser, get_current_user
from app.db import get_conn
from app.routers.auth import serialize_profile
from app.routers.conversations import serialize_message, verify_membership
from app.schemas import MessageCreate, MessageOut
from app.ws_manager import manager

router = APIRouter(prefix="/api", tags=["messages"])


def attach_senders(cur, rows: List[dict]) -> List[dict]:
    sender_ids = list({str(r["sender_id"]) for r in rows if r.get("sender_id")})
    profiles_map: Dict[str, dict] = {}
    if sender_ids:
        cur.execute(
            """
            select id, username, display_name, avatar_url, bio, is_online, last_seen_at
            from public.profiles
            where id = any(%s::uuid[])
            """,
            (sender_ids,),
        )
        for p in cur.fetchall():
            profiles_map[str(p["id"])] = serialize_profile(p)
    return [serialize_message(r, profiles_map) for r in rows]


@router.get("/conversations/{conversation_id}/messages", response_model=List[MessageOut])
def list_messages(
    conversation_id: str,
    before: Optional[str] = Query(default=None),
    limit: int = Query(default=50, ge=1, le=100),
    user: AuthenticatedUser = Depends(get_current_user),
):
    with get_conn() as conn:
        with conn.cursor() as cur:
            verify_membership(cur, conversation_id, user.id)
            if before:
                cur.execute(
                    """
                    select * from public.messages
                    where conversation_id = %s and created_at < %s
                    order by created_at desc
                    limit %s
                    """,
                    (conversation_id, before, limit),
                )
            else:
                cur.execute(
                    """
                    select * from public.messages
                    where conversation_id = %s
                    order by created_at desc
                    limit %s
                    """,
                    (conversation_id, limit),
                )
            rows = list(reversed(cur.fetchall()))
            return attach_senders(cur, rows)


@router.post("/conversations/{conversation_id}/messages", response_model=MessageOut)
async def send_message(
    conversation_id: str,
    payload: MessageCreate,
    user: AuthenticatedUser = Depends(get_current_user),
):
    content = payload.content.strip()
    if not content:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Message content cannot be empty",
        )

    with get_conn() as conn:
        with conn.cursor() as cur:
            member_ids = verify_membership(cur, conversation_id, user.id)
            cur.execute(
                """
                insert into public.messages (conversation_id, sender_id, content, message_type, reply_to_id)
                values (%s, %s, %s, 'text', %s)
                returning *
                """,
                (conversation_id, user.id, content, payload.reply_to_id),
            )
            msg_row = cur.fetchone()
            msg = attach_senders(cur, [msg_row])[0]

            cur.execute(
                "update public.conversations set updated_at = now() where id = %s",
                (conversation_id,),
            )
            cur.execute(
                """
                update public.conversation_members
                set last_read_at = %s
                where conversation_id = %s and user_id = %s
                """,
                (msg_row["created_at"], conversation_id, user.id),
            )
        conn.commit()

    await manager.send_to_users(member_ids, {"type": "message:new", "message": msg})
    return msg


@router.delete("/messages/{message_id}")
async def delete_message(
    message_id: str,
    user: AuthenticatedUser = Depends(get_current_user),
):
    with get_conn() as conn:
        with conn.cursor() as cur:
            cur.execute(
                "select * from public.messages where id = %s limit 1",
                (message_id,),
            )
            existing = cur.fetchone()
            if not existing:
                raise HTTPException(
                    status_code=status.HTTP_404_NOT_FOUND, detail="Message not found"
                )
            if str(existing["sender_id"]) != user.id:
                raise HTTPException(
                    status_code=status.HTTP_403_FORBIDDEN,
                    detail="You can only delete your own messages",
                )

            cur.execute(
                """
                update public.messages
                set deleted_at = now(), content = 'This message was deleted'
                where id = %s
                returning deleted_at, conversation_id
                """,
                (message_id,),
            )
            updated = cur.fetchone()
            conv_id = str(updated["conversation_id"])
            deleted_at = updated["deleted_at"].isoformat()
            member_ids = verify_membership(cur, conv_id, user.id)
        conn.commit()

    await manager.send_to_users(
        member_ids,
        {
            "type": "message:deleted",
            "conversation_id": conv_id,
            "message_id": message_id,
            "deleted_at": deleted_at,
        },
    )
    return {"ok": True, "message_id": message_id, "deleted_at": deleted_at}
