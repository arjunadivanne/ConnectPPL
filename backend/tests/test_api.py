import pytest
from fastapi.testclient import TestClient
from app.auth import (
    create_access_token,
    hash_password,
    verify_access_token,
    verify_password,
)
from app.main import app
from app.schemas import GroupConversationCreate, MessageCreate, ProfileUpdate
from app.ws_manager import ActiveCall, ConnectionManager

client = TestClient(app)


def test_health_endpoint():
    response = client.get("/health")
    assert response.status_code == 200
    data = response.json()
    assert data["status"] == "ok"
    assert data["service"] == "chatjo-api"
    assert "database_configured" in data


@pytest.mark.parametrize(
    "method,path",
    [
        ("GET", "/api/me"),
        ("GET", "/api/users"),
        ("GET", "/api/conversations"),
        ("GET", "/api/calls"),
        ("GET", "/api/conversations/conv-1/messages"),
    ],
)
def test_protected_routes_require_bearer_token(method: str, path: str):
    response = client.request(method, path)
    assert response.status_code == 401


def test_password_hashing_and_jwt_roundtrip():
    hashed = hash_password("s3cr3t-pass!")
    assert hashed != "s3cr3t-pass!"
    assert verify_password("s3cr3t-pass!", hashed)
    assert not verify_password("wrong-pass", hashed)

    token = create_access_token("user-123", "alice@example.com")
    user = verify_access_token(token)
    assert user.id == "user-123"
    assert user.email == "alice@example.com"


def test_schema_validation():
    msg = MessageCreate(content="Hello world!")
    assert msg.content == "Hello world!"

    group = GroupConversationCreate(title="Team", member_ids=["u2", "u3"])
    assert len(group.member_ids) == 2

    with pytest.raises(Exception):
        ProfileUpdate(username="bad username!")

    with pytest.raises(Exception):
        MessageCreate(content="")


def test_connection_manager_call_lifecycle():
    mgr = ConnectionManager()
    call = ActiveCall(
        id="call-1",
        conversation_id="conv-1",
        caller_id="alice",
        callee_id="bob",
    )
    mgr.register_call(call)
    assert mgr.is_user_in_call("alice")
    assert mgr.is_user_in_call("bob")
    assert call.peer_for("alice") == "bob"

    active = mgr.mark_call_active("call-1")
    assert active is not None
    assert active.status == "active"

    mgr.finish_call("call-1")
    assert not mgr.is_user_in_call("alice")
    assert not mgr.is_user_in_call("bob")
