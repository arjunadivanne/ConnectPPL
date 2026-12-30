from datetime import datetime, timezone
from typing import Optional
from fastapi import APIRouter, HTTPException, Query, WebSocket, WebSocketDisconnect
from app.auth import verify_access_token
from app.db import get_conn
from app.routers.auth import serialize_profile
from app.routers.conversations import get_member_ids
from app.routers.messages import attach_senders
from app.ws_manager import ActiveCall, manager

router = APIRouter(tags=["websocket"])


def _format_duration(seconds: int) -> str:
    mins, secs = divmod(max(0, seconds), 60)
    return f"{mins:02d}:{secs:02d}"


def _update_presence(user_id: str, is_online: bool) -> None:
    try:
        with get_conn() as conn:
            with conn.cursor() as cur:
                cur.execute(
                    """
                    update public.profiles
                    set is_online = %s, last_seen_at = now()
                    where id = %s
                    """,
                    (is_online, user_id),
                )
            conn.commit()
    except Exception:
        pass


def _get_profile(user_id: str) -> Optional[dict]:
    try:
        with get_conn() as conn:
            with conn.cursor() as cur:
                cur.execute(
                    """
                    select id, username, display_name, avatar_url, bio, is_online, last_seen_at
                    from public.profiles
                    where id = %s
                    limit 1
                    """,
                    (user_id,),
                )
                row = cur.fetchone()
                return serialize_profile(row) if row else None
    except Exception:
        return None


def _fetch_member_ids(conversation_id: str) -> list[str]:
    with get_conn() as conn:
        with conn.cursor() as cur:
            return get_member_ids(cur, conversation_id)


async def _record_call_log_message(
    conversation_id: str,
    sender_id: str,
    content: str,
) -> None:
    try:
        with get_conn() as conn:
            with conn.cursor() as cur:
                cur.execute(
                    """
                    insert into public.messages (conversation_id, sender_id, content, message_type)
                    values (%s, %s, %s, 'call_log')
                    returning *
                    """,
                    (conversation_id, sender_id, content),
                )
                row = cur.fetchone()
                msg = attach_senders(cur, [row])[0]
                cur.execute(
                    "update public.conversations set updated_at = now() where id = %s",
                    (conversation_id,),
                )
                member_ids = get_member_ids(cur, conversation_id)
            conn.commit()
        await manager.send_to_users(member_ids, {"type": "message:new", "message": msg})
    except Exception:
        pass


async def _finalize_call(call_id: str, status: str) -> None:
    call = manager.finish_call(call_id)
    if not call:
        return
    now = datetime.now(timezone.utc)
    duration = 0
    if call.answered_at and status == "ended":
        duration = max(0, int((now - call.answered_at).total_seconds()))

    try:
        with get_conn() as conn:
            with conn.cursor() as cur:
                cur.execute(
                    """
                    update public.calls
                    set status = %s, ended_at = now(), duration_seconds = %s
                    where id = %s
                    """,
                    (status, duration if status == "ended" else 0, call.id),
                )
            conn.commit()
    except Exception:
        pass

    label_map = {
        "ended": f"Audio call • {_format_duration(duration)}",
        "missed": "Missed audio call",
        "rejected": "Declined audio call",
        "busy": "Line busy — audio call",
    }
    await _record_call_log_message(
        call.conversation_id,
        call.caller_id,
        label_map.get(status, "Audio call"),
    )

    event = {
        "type": "call:ended",
        "call_id": call.id,
        "conversation_id": call.conversation_id,
        "status": status,
        "duration_seconds": duration,
    }
    await manager.send_to_users([call.caller_id, call.callee_id], event)


@router.websocket("/ws")
async def websocket_endpoint(
    websocket: WebSocket,
    token: str = Query(default=""),
):
    try:
        user = verify_access_token(token)
    except HTTPException:
        await websocket.close(code=4401)
        return

    was_offline = await manager.connect(user.id, websocket)
    if was_offline:
        _update_presence(user.id, True)
        await manager.broadcast_all(
            {"type": "presence:update", "user_id": user.id, "is_online": True},
            exclude_user_id=user.id,
        )

    await manager.send_to_user(
        user.id,
        {
            "type": "ws:ready",
            "user_id": user.id,
            "online_users": manager.online_user_ids(),
        },
    )

    try:
        while True:
            data = await websocket.receive_json()
            event_type = data.get("type")

            if event_type in ("typing:start", "typing:stop"):
                conv_id = data.get("conversation_id")
                if not conv_id:
                    continue
                member_ids = _fetch_member_ids(conv_id)
                if user.id in member_ids:
                    await manager.send_to_users(
                        member_ids,
                        {
                            "type": event_type,
                            "conversation_id": conv_id,
                            "user_id": user.id,
                        },
                        exclude_user_id=user.id,
                    )

            elif event_type == "call:invite":
                conv_id = data.get("conversation_id")
                callee_id = data.get("callee_id")
                if not conv_id or not callee_id or callee_id == user.id:
                    continue

                member_ids = _fetch_member_ids(conv_id)
                if user.id not in member_ids or callee_id not in member_ids:
                    await manager.send_to_user(
                        user.id,
                        {
                            "type": "call:error",
                            "message": "Not authorized to call this user in this conversation.",
                        },
                    )
                    continue

                if manager.is_user_in_call(user.id):
                    await manager.send_to_user(
                        user.id,
                        {"type": "call:error", "message": "You are already in a call."},
                    )
                    continue

                if not manager.is_online(callee_id):
                    with get_conn() as conn:
                        with conn.cursor() as cur:
                            cur.execute(
                                """
                                insert into public.calls (conversation_id, caller_id, callee_id, status, ended_at, duration_seconds)
                                values (%s, %s, %s, 'missed', now(), 0)
                                """,
                                (conv_id, user.id, callee_id),
                            )
                        conn.commit()
                    await _record_call_log_message(conv_id, user.id, "Missed audio call")
                    await manager.send_to_user(
                        user.id,
                        {
                            "type": "call:unavailable",
                            "conversation_id": conv_id,
                            "callee_id": callee_id,
                            "reason": "offline",
                        },
                    )
                    continue

                if manager.is_user_in_call(callee_id):
                    with get_conn() as conn:
                        with conn.cursor() as cur:
                            cur.execute(
                                """
                                insert into public.calls (conversation_id, caller_id, callee_id, status, ended_at, duration_seconds)
                                values (%s, %s, %s, 'busy', now(), 0)
                                """,
                                (conv_id, user.id, callee_id),
                            )
                        conn.commit()
                    await _record_call_log_message(conv_id, user.id, "Line busy — audio call")
                    await manager.send_to_user(
                        user.id,
                        {
                            "type": "call:busy",
                            "conversation_id": conv_id,
                            "callee_id": callee_id,
                        },
                    )
                    continue

                with get_conn() as conn:
                    with conn.cursor() as cur:
                        cur.execute(
                            """
                            insert into public.calls (conversation_id, caller_id, callee_id, status)
                            values (%s, %s, %s, 'ringing')
                            returning id
                            """,
                            (conv_id, user.id, callee_id),
                        )
                        new_call_id = str(cur.fetchone()["id"])
                    conn.commit()

                active_call = ActiveCall(
                    id=new_call_id,
                    conversation_id=conv_id,
                    caller_id=user.id,
                    callee_id=callee_id,
                )
                manager.register_call(active_call)

                caller_profile = _get_profile(user.id)
                callee_profile = _get_profile(callee_id)

                await manager.send_to_user(
                    user.id,
                    {
                        "type": "call:ringing",
                        "call_id": active_call.id,
                        "conversation_id": conv_id,
                        "peer": callee_profile,
                    },
                )
                await manager.send_to_user(
                    callee_id,
                    {
                        "type": "call:incoming",
                        "call_id": active_call.id,
                        "conversation_id": conv_id,
                        "peer": caller_profile,
                    },
                )

            elif event_type == "call:accept":
                call_id = data.get("call_id")
                call = manager.active_calls.get(call_id)
                if not call or call.callee_id != user.id:
                    continue
                manager.mark_call_active(call_id)
                try:
                    with get_conn() as conn:
                        with conn.cursor() as cur:
                            cur.execute(
                                """
                                update public.calls
                                set status = 'active', answered_at = now()
                                where id = %s
                                """,
                                (call.id,),
                            )
                        conn.commit()
                except Exception:
                    pass
                await manager.send_to_user(
                    call.caller_id,
                    {"type": "call:accepted", "call_id": call.id},
                )

            elif event_type == "call:reject":
                call_id = data.get("call_id")
                call = manager.active_calls.get(call_id)
                if call and call.callee_id == user.id:
                    await _finalize_call(call_id, "rejected")

            elif event_type == "call:cancel":
                call_id = data.get("call_id")
                call = manager.active_calls.get(call_id)
                if call and call.caller_id == user.id:
                    await _finalize_call(call_id, "missed")

            elif event_type == "call:hangup":
                call_id = data.get("call_id")
                call = manager.active_calls.get(call_id)
                if call and user.id in (call.caller_id, call.callee_id):
                    final_status = "ended" if call.status == "active" else "missed"
                    await _finalize_call(call_id, final_status)

            elif event_type in ("webrtc:offer", "webrtc:answer", "webrtc:ice-candidate"):
                call_id = data.get("call_id")
                call = manager.active_calls.get(call_id)
                if not call:
                    continue
                peer_id = call.peer_for(user.id)
                if not peer_id:
                    continue
                await manager.send_to_user(
                    peer_id,
                    {
                        "type": event_type,
                        "call_id": call_id,
                        "sdp": data.get("sdp"),
                        "candidate": data.get("candidate"),
                    },
                )

    except WebSocketDisconnect:
        pass
    finally:
        now_offline = manager.disconnect(user.id, websocket)
        if now_offline:
            _update_presence(user.id, False)
            await manager.broadcast_all(
                {"type": "presence:update", "user_id": user.id, "is_online": False},
                exclude_user_id=user.id,
            )
            active_call = manager.get_user_call(user.id)
            if active_call:
                final_status = "ended" if active_call.status == "active" else "missed"
                await _finalize_call(active_call.id, final_status)
