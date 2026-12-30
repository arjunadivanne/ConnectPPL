from typing import Dict, List
from fastapi import APIRouter, Depends, HTTPException, status
from app.auth import AuthenticatedUser, get_current_user
from app.db import get_conn
from app.routers.auth import serialize_profile
from app.schemas import (
    ConversationOut,
    DirectConversationCreate,
    GroupConversationCreate,
)
from app.ws_manager import manager

router = APIRouter(prefix="/api/conversations", tags=["conversations"])


def serialize_message(row: dict, profiles_map: Dict[str, dict]) -> dict:
    sender_id = str(row["sender_id"]) if row.get("sender_id") else None
    return {
        "id": str(row["id"]),
        "conversation_id": str(row["conversation_id"]),
        "sender_id": sender_id,
        "content": row["content"],
        "message_type": row["message_type"],
        "reply_to_id": str(row["reply_to_id"]) if row.get("reply_to_id") else None,
        "deleted_at": row["deleted_at"].isoformat() if row.get("deleted_at") else None,
        "created_at": row["created_at"].isoformat(),
        "sender": profiles_map.get(sender_id) if sender_id else None,
    }


def get_member_ids(cur, conversation_id: str) -> List[str]:
    cur.execute(
        "select user_id from public.conversation_members where conversation_id = %s",
        (conversation_id,),
    )
    return [str(r["user_id"]) for r in cur.fetchall()]


def verify_membership(cur, conversation_id: str, user_id: str) -> List[str]:
    members = get_member_ids(cur, conversation_id)
    if user_id not in members:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You are not a member of this conversation",
        )
    return members


def build_conversation_payload(cur, conv: dict, current_user_id: str) -> dict:
    conv_id = str(conv["id"])
    cur.execute(
        """
        select cm.user_id, cm.last_read_at,
               p.id, p.username, p.display_name, p.avatar_url, p.bio, p.is_online, p.last_seen_at
        from public.conversation_members cm
        join public.profiles p on p.id = cm.user_id
        where cm.conversation_id = %s
        """,
        (conv_id,),
    )
    member_rows = cur.fetchall()
    profiles_map: Dict[str, dict] = {}
    my_last_read = None
    for r in member_rows:
        uid = str(r["user_id"])
        profiles_map[uid] = serialize_profile(r)
        if uid == current_user_id:
            my_last_read = r["last_read_at"]

    cur.execute(
        """
        select *
        from public.messages
        where conversation_id = %s
        order by created_at desc
        limit 1
        """,
        (conv_id,),
    )
    last_row = cur.fetchone()
    last_message = serialize_message(last_row, profiles_map) if last_row else None

    unread_count = 0
    if my_last_read:
        cur.execute(
            """
            select count(*) as cnt
            from public.messages
            where conversation_id = %s
              and sender_id <> %s
              and created_at > %s
              and deleted_at is null
            """,
            (conv_id, current_user_id, my_last_read),
        )
        unread_count = int(cur.fetchone()["cnt"])

    return {
        "id": conv_id,
        "is_group": bool(conv["is_group"]),
        "title": conv.get("title"),
        "avatar_url": conv.get("avatar_url"),
        "created_by": str(conv["created_by"]) if conv.get("created_by") else None,
        "created_at": conv["created_at"].isoformat(),
        "updated_at": conv["updated_at"].isoformat(),
        "members": list(profiles_map.values()),
        "last_message": last_message,
        "unread_count": unread_count,
    }


@router.get("", response_model=List[ConversationOut])
def list_conversations(user: AuthenticatedUser = Depends(get_current_user)):
    with get_conn() as conn:
        with conn.cursor() as cur:
            cur.execute(
                """
                select c.*
                from public.conversations c
                join public.conversation_members cm on cm.conversation_id = c.id
                where cm.user_id = %s
                order by c.updated_at desc
                """,
                (user.id,),
            )
            convs = cur.fetchall()
            items = [build_conversation_payload(cur, c, user.id) for c in convs]

    items.sort(
        key=lambda c: (
            (c["last_message"] or {}).get("created_at") or c.get("updated_at") or ""
        ),
        reverse=True,
    )
    return items


@router.post("/direct", response_model=ConversationOut)
async def create_or_get_direct_conversation(
    payload: DirectConversationCreate,
    user: AuthenticatedUser = Depends(get_current_user),
):
    peer_id = payload.peer_user_id
    if peer_id == user.id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Cannot start a direct conversation with yourself",
        )

    created_new = False
    with get_conn() as conn:
        with conn.cursor() as cur:
            cur.execute("select id from public.profiles where id = %s limit 1", (peer_id,))
            if not cur.fetchone():
                raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found")

            cur.execute(
                """
                select c.*
                from public.conversations c
                join public.conversation_members cm1 on cm1.conversation_id = c.id and cm1.user_id = %s
                join public.conversation_members cm2 on cm2.conversation_id = c.id and cm2.user_id = %s
                where c.is_group = false
                limit 1
                """,
                (user.id, peer_id),
            )
            conv = cur.fetchone()
            if not conv:
                cur.execute(
                    """
                    insert into public.conversations (is_group, created_by)
                    values (false, %s)
                    returning *
                    """,
                    (user.id,),
                )
                conv = cur.fetchone()
                cur.execute(
                    """
                    insert into public.conversation_members (conversation_id, user_id, role)
                    values (%s, %s, 'member'), (%s, %s, 'member')
                    """,
                    (conv["id"], user.id, conv["id"], peer_id),
                )
                created_new = True

            caller_payload = build_conversation_payload(cur, conv, user.id)
            peer_payload = (
                build_conversation_payload(cur, conv, peer_id) if created_new else None
            )
        conn.commit()

    if created_new and peer_payload:
        await manager.send_to_user(
            peer_id,
            {"type": "conversation:created", "conversation": peer_payload},
        )
    return caller_payload


@router.post("/group", response_model=ConversationOut)
async def create_group_conversation(
    payload: GroupConversationCreate,
    user: AuthenticatedUser = Depends(get_current_user),
):
    unique_members = list({uid for uid in payload.member_ids if uid != user.id})
    if not unique_members:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Select at least one other member",
        )

    peer_payloads: List[tuple[str, dict]] = []
    with get_conn() as conn:
        with conn.cursor() as cur:
            cur.execute(
                "select id from public.profiles where id = any(%s::uuid[])",
                (unique_members,),
            )
            valid_ids = [str(r["id"]) for r in cur.fetchall()]
            if not valid_ids:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail="No valid member IDs provided",
                )

            cur.execute(
                """
                insert into public.conversations (is_group, title, created_by)
                values (true, %s, %s)
                returning *
                """,
                (payload.title.strip(), user.id),
            )
            conv = cur.fetchone()
            cur.execute(
                """
                insert into public.conversation_members (conversation_id, user_id, role)
                values (%s, %s, 'admin')
                """,
                (conv["id"], user.id),
            )
            for uid in valid_ids:
                cur.execute(
                    """
                    insert into public.conversation_members (conversation_id, user_id, role)
                    values (%s, %s, 'member')
                    """,
                    (conv["id"], uid),
                )

            caller_payload = build_conversation_payload(cur, conv, user.id)
            for uid in valid_ids:
                peer_payloads.append((uid, build_conversation_payload(cur, conv, uid)))
        conn.commit()

    for uid, p in peer_payloads:
        await manager.send_to_user(
            uid, {"type": "conversation:created", "conversation": p}
        )
    return caller_payload


@router.post("/{conversation_id}/read")
def mark_conversation_read(
    conversation_id: str,
    user: AuthenticatedUser = Depends(get_current_user),
):
    with get_conn() as conn:
        with conn.cursor() as cur:
            verify_membership(cur, conversation_id, user.id)
            cur.execute(
                """
                update public.conversation_members
                set last_read_at = now()
                where conversation_id = %s and user_id = %s
                returning last_read_at
                """,
                (conversation_id, user.id),
            )
            row = cur.fetchone()
        conn.commit()
    return {"ok": True, "last_read_at": row["last_read_at"].isoformat() if row else None}
