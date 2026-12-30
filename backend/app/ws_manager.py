from dataclasses import dataclass, field
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional, Set
from fastapi import WebSocket


@dataclass
class ActiveCall:
    id: str
    conversation_id: str
    caller_id: str
    callee_id: str
    status: str = "ringing"  # ringing | active
    started_at: datetime = field(default_factory=lambda: datetime.now(timezone.utc))
    answered_at: Optional[datetime] = None

    def peer_for(self, user_id: str) -> Optional[str]:
        if user_id == self.caller_id:
            return self.callee_id
        if user_id == self.callee_id:
            return self.caller_id
        return None


class ConnectionManager:
    """Manages active WebSocket connections (multi-tab per user) and in-memory call state."""

    def __init__(self) -> None:
        self._connections: Dict[str, Set[WebSocket]] = {}
        self.active_calls: Dict[str, ActiveCall] = {}
        self._user_call: Dict[str, str] = {}

    async def connect(self, user_id: str, websocket: WebSocket) -> bool:
        """Accept and register a socket. Returns True if this is the user's first active socket."""
        await websocket.accept()
        sockets = self._connections.setdefault(user_id, set())
        was_offline = len(sockets) == 0
        sockets.add(websocket)
        return was_offline

    def disconnect(self, user_id: str, websocket: WebSocket) -> bool:
        """Remove a socket. Returns True if the user now has zero active sockets."""
        sockets = self._connections.get(user_id)
        if not sockets:
            return True
        sockets.discard(websocket)
        if not sockets:
            self._connections.pop(user_id, None)
            return True
        return False

    def is_online(self, user_id: str) -> bool:
        return bool(self._connections.get(user_id))

    def online_user_ids(self) -> List[str]:
        return list(self._connections.keys())

    async def send_to_user(self, user_id: str, payload: Dict[str, Any]) -> None:
        sockets = list(self._connections.get(user_id, set()))
        dead: List[WebSocket] = []
        for ws in sockets:
            try:
                await ws.send_json(payload)
            except Exception:
                dead.append(ws)
        for ws in dead:
            self.disconnect(user_id, ws)

    async def send_to_users(
        self,
        user_ids: List[str],
        payload: Dict[str, Any],
        exclude_user_id: Optional[str] = None,
    ) -> None:
        seen: Set[str] = set()
        for uid in user_ids:
            if uid in seen or uid == exclude_user_id:
                continue
            seen.add(uid)
            await self.send_to_user(uid, payload)

    async def broadcast_all(
        self,
        payload: Dict[str, Any],
        exclude_user_id: Optional[str] = None,
    ) -> None:
        for uid in list(self._connections.keys()):
            if uid == exclude_user_id:
                continue
            await self.send_to_user(uid, payload)

    # --- Active Call State Helpers ---

    def is_user_in_call(self, user_id: str) -> bool:
        return user_id in self._user_call

    def get_user_call(self, user_id: str) -> Optional[ActiveCall]:
        call_id = self._user_call.get(user_id)
        if not call_id:
            return None
        return self.active_calls.get(call_id)

    def register_call(self, call: ActiveCall) -> None:
        self.active_calls[call.id] = call
        self._user_call[call.caller_id] = call.id
        self._user_call[call.callee_id] = call.id

    def mark_call_active(self, call_id: str) -> Optional[ActiveCall]:
        call = self.active_calls.get(call_id)
        if not call:
            return None
        call.status = "active"
        call.answered_at = datetime.now(timezone.utc)
        return call

    def finish_call(self, call_id: str) -> Optional[ActiveCall]:
        call = self.active_calls.pop(call_id, None)
        if not call:
            return None
        if self._user_call.get(call.caller_id) == call_id:
            self._user_call.pop(call.caller_id, None)
        if self._user_call.get(call.callee_id) == call_id:
            self._user_call.pop(call.callee_id, None)
        return call


manager = ConnectionManager()
