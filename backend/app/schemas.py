from typing import List, Optional
from pydantic import BaseModel, Field


class SignupRequest(BaseModel):
    email: str = Field(..., min_length=5, max_length=255)
    password: str = Field(..., min_length=6, max_length=128)
    display_name: str = Field(..., min_length=1, max_length=80)
    username: str = Field(
        ...,
        min_length=3,
        max_length=30,
        pattern=r"^[a-zA-Z0-9_]+$",
    )


class LoginRequest(BaseModel):
    email: str = Field(..., min_length=5, max_length=255)
    password: str = Field(..., min_length=1, max_length=128)


class ProfileOut(BaseModel):
    id: str
    username: str
    display_name: str
    avatar_url: Optional[str] = None
    bio: str = ""
    is_online: bool = False
    last_seen_at: Optional[str] = None


class AuthResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    profile: ProfileOut


class ProfileUpdate(BaseModel):
    display_name: Optional[str] = Field(default=None, min_length=1, max_length=80)
    username: Optional[str] = Field(
        default=None,
        min_length=3,
        max_length=30,
        pattern=r"^[a-zA-Z0-9_]+$",
    )
    bio: Optional[str] = Field(default=None, max_length=300)
    avatar_url: Optional[str] = Field(default=None, max_length=500)


class DirectConversationCreate(BaseModel):
    peer_user_id: str = Field(..., min_length=1)


class GroupConversationCreate(BaseModel):
    title: str = Field(..., min_length=1, max_length=80)
    member_ids: List[str] = Field(..., min_length=1)


class MessageCreate(BaseModel):
    content: str = Field(..., min_length=1, max_length=4000)
    reply_to_id: Optional[str] = None


class MessageOut(BaseModel):
    id: str
    conversation_id: str
    sender_id: Optional[str] = None
    content: str
    message_type: str = "text"
    reply_to_id: Optional[str] = None
    deleted_at: Optional[str] = None
    created_at: str
    sender: Optional[ProfileOut] = None


class ConversationOut(BaseModel):
    id: str
    is_group: bool
    title: Optional[str] = None
    avatar_url: Optional[str] = None
    created_by: Optional[str] = None
    created_at: str
    updated_at: str
    members: List[ProfileOut] = []
    last_message: Optional[MessageOut] = None
    unread_count: int = 0


class CallOut(BaseModel):
    id: str
    conversation_id: str
    caller_id: str
    callee_id: str
    status: str
    started_at: str
    answered_at: Optional[str] = None
    ended_at: Optional[str] = None
    duration_seconds: Optional[int] = None
    caller: Optional[ProfileOut] = None
    callee: Optional[ProfileOut] = None
