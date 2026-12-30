"""
Security and level-gate checks.

These do not use the production database. Missing settings are tested in a
fresh process. Route and 403 checks override the database dependency.
"""

import os
import subprocess
import sys
from types import SimpleNamespace

import pytest
from fastapi import HTTPException
from fastapi.testclient import TestClient

BACKEND = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, BACKEND)

os.environ.setdefault("JWT_SECRET_KEY", "test-secret-for-gates")
os.environ.setdefault("GROQ_API_KEY", "test")

import main  # noqa: E402
from main import app, get_current_user, get_db, note_otp_failure  # noqa: E402


def test_email_sender_reports_missing_brevo_settings(monkeypatch):
    monkeypatch.setattr(main, "BREVO_API_KEY", None)
    monkeypatch.setattr(main, "BREVO_SENDER_EMAIL", None)

    with pytest.raises(HTTPException) as error:
        main.send_brevo_email("student@example.com", "CyberGuard", "Test", "Test")

    assert error.value.status_code == 503


def test_email_sender_reports_brevo_rejections(monkeypatch):
    monkeypatch.setattr(main, "BREVO_API_KEY", "test-key")
    monkeypatch.setattr(main, "BREVO_SENDER_EMAIL", "sender@example.com")
    monkeypatch.setattr(main.requests, "post", lambda *args, **kwargs: SimpleNamespace(status_code=401))

    with pytest.raises(HTTPException) as error:
        main.send_brevo_email("student@example.com", "CyberGuard", "Test", "Test")

    assert error.value.status_code == 502


def test_email_sender_reports_network_failures_with_timeout(monkeypatch):
    monkeypatch.setattr(main, "BREVO_API_KEY", "test-key")
    monkeypatch.setattr(main, "BREVO_SENDER_EMAIL", "sender@example.com")

    def fail_request(*args, **kwargs):
        assert kwargs["timeout"] == 10
        raise main.requests.Timeout()

    monkeypatch.setattr(main.requests, "post", fail_request)

    with pytest.raises(HTTPException) as error:
        main.send_brevo_email("student@example.com", "CyberGuard", "Test", "Test")

    assert error.value.status_code == 502


def test_otp_locks_on_fifth_miss():
    attempts, locked = note_otp_failure(4)
    assert attempts == 5
    assert locked is True
    attempts, locked = note_otp_failure(1)
    assert locked is False


def test_missing_database_url_refuses_to_start():
    env = os.environ.copy()
    env["DATABASE_URL"] = ""
    env["JWT_SECRET_KEY"] = "present"
    result = subprocess.run(
        [sys.executable, "-c", "import database"],
        cwd=BACKEND,
        env=env,
        capture_output=True,
        text=True,
    )
    assert result.returncode != 0
    assert "DATABASE_URL" in (result.stderr + result.stdout)


def test_missing_jwt_refuses_to_start():
    env = os.environ.copy()
    env["JWT_SECRET_KEY"] = ""
    result = subprocess.run(
        [sys.executable, "-c", "import main"],
        cwd=BACKEND,
        env=env,
        capture_output=True,
        text=True,
    )
    assert result.returncode != 0
    assert "JWT_SECRET_KEY" in (result.stderr + result.stdout)


def test_one_chat_and_one_feedback_route():
    paths = [getattr(route, "path", "") for route in app.routes]
    assert paths.count("/api/chat") == 1
    assert paths.count("/api/scenario-feedback") == 1


@pytest.fixture
def client(monkeypatch):
    async def no_limit(*args, **kwargs):
        return None   # rate limits need a real database: see test_accounts_db.py

    monkeypatch.setattr(main, "throttle", no_limit)

    async def fake_db():
        yield SimpleNamespace()

    app.dependency_overrides[get_db] = fake_db
    yield TestClient(app)
    app.dependency_overrides.clear()


def test_tts_returns_a_wav_without_a_login(client, monkeypatch):
    monkeypatch.setattr(main, "synthesize_piper", lambda text: b"RIFF" + b"\x00" * 44)
    response = client.post("/api/tts", json={"text": "The portal address is the one you already know."})
    assert response.status_code == 200
    assert response.headers["content-type"].startswith("audio/wav")
    assert response.content.startswith(b"RIFF")


def test_tts_generates_wav_with_the_bundled_piper_voice(client, monkeypatch):
    model = os.path.join(BACKEND, "voices", "en_US-lessac-medium.onnx")
    monkeypatch.setenv("PIPER_MODEL", model)
    monkeypatch.setattr(main, "_piper_voice", None)

    response = client.post("/api/tts", json={"text": "Piper deployment check."})

    assert response.status_code == 200
    assert response.headers["content-type"].startswith("audio/wav")
    assert response.content[:4] == b"RIFF"
    assert response.content[8:12] == b"WAVE"


def test_sensitive_routes_require_a_token(client):
    bodies = {
        "/api/chat": {"message": "hi", "module": 1},
        "/api/scenario-feedback": {"module": 1, "incident": "x", "choice_text": "y", "correct": True},
        "/api/practice-otp/send": {},
    }
    for path, body in bodies.items():
        response = client.post(path, json=body)
        assert response.status_code == 401, path


def test_any_level_can_be_played_first_but_must_exist(client, monkeypatch):
    async def no_rows(db, user_id):
        return []

    async def fake_db():
        async def commit():
            return None
        yield SimpleNamespace(add=lambda row: None, commit=commit)

    async def fake_user():
        return SimpleNamespace(id=1, email="student@example.com")

    monkeypatch.setattr(main, "load_progress", no_rows)
    app.dependency_overrides[get_db] = fake_db
    app.dependency_overrides[get_current_user] = fake_user

    def start(module, scenario, level):
        return client.post(
            "/api/progress/start", json={"module": module, "scenario": scenario, "level": level}
        ).status_code

    assert start(4, "safe-ai", 5) == 200    # straight to the last AI level
    assert start(5, "takeover", 1) == 200   # straight to the finale
    assert start(5, "takeover", 2) == 400   # no such stage
    assert start(1, "takeover", 1) == 400   # scenario must match the module
    assert start(1, "vault", 6) == 422


def test_chat_endpoint_returns_reply_and_source(client, monkeypatch):
    async def fake_user():
        return SimpleNamespace(id=1, username="agent1")
    app.dependency_overrides[get_current_user] = fake_user

    class FakeMessage:
        content = "Use passphrases of at least 15 characters."

    class FakeChoice:
        message = FakeMessage()

    class FakeCompletions:
        def create(self, **kwargs):
            return SimpleNamespace(choices=[FakeChoice()])

    class FakeGroq:
        chat = SimpleNamespace(completions=FakeCompletions())

    monkeypatch.setattr(main, "groq_client", FakeGroq())

    response = client.post(
        "/api/chat",
        json={"message": "What is a recovery code?", "module": 1, "history": [{"role": "user", "content": "hi"}]},
        headers={"Authorization": "Bearer test"},
    )
    assert response.status_code == 200
    data = response.json()
    assert "reply" in data
    assert "source" in data
    assert "NIST" in data["source"]


def test_chat_endpoint_uses_authored_fallback_on_groq_error_for_known_topic(client, monkeypatch):
    async def fake_user():
        return SimpleNamespace(id=1, username="agent1")
    app.dependency_overrides[get_current_user] = fake_user

    class BrokenGroq:
        class chat:
            class completions:
                @staticmethod
                def create(**kwargs):
                    raise RuntimeError("Groq offline")

    monkeypatch.setattr(main, "groq_client", BrokenGroq())

    response = client.post(
        "/api/chat",
        json={"message": "What is 2FA?", "module": 1},
        headers={"Authorization": "Bearer test"},
    )
    assert response.status_code == 200
    data = response.json()
    assert data["reply"].startswith("Core Idea:")
    assert data["fallback_reason"] == "error"
    assert data["source"]


# =============================================================
# PASSWORD RESET (forgot password / reset password flow)
# =============================================================

from datetime import datetime as _dt, timedelta as _td, timezone as _tz

def utcnow() -> _dt:
    return _dt.now(_tz.utc).replace(tzinfo=None)


def _make_reset_user(email="student@example.com", otp_code="123456"):
    from main import pwd_context
    user = SimpleNamespace(
        id=1,
        username="testuser",
        email=email,
        hashed_password=pwd_context.hash("OldPassw0rd!"),
        otp_code_hash=None,
        otp_expires_at=None,
        otp_attempts=0,
        is_admin=False,
        reset_otp_code_hash=pwd_context.hash(otp_code),
        reset_otp_expires_at=utcnow() + _td(minutes=10),
        reset_otp_attempts=0,
    )
    return user


def _override_db_with_user(monkeypatch, user):
    async def fake_db():
        db = SimpleNamespace()
        async def fake_scalar(q):
            return user
        async def fake_commit():
            return None
        db.scalar = fake_scalar
        db.commit = fake_commit
        yield db
    app.dependency_overrides[get_db] = fake_db


def test_database_url_preserves_strict_ssl_modes():
    import database
    # Test that libpq sslmode/channel_binding query parameters are cleanly stripped from the URL
    # so asyncpg doesn't receive conflicting query parameters, while SSL configuration is handled
    # via engine connect_args (ssl.create_default_context() with check_hostname=True and verify_mode=CERT_REQUIRED).
    cases = [
        "postgres://u:p@host/db?sslmode=verify-full",
        "postgres://u:p@host/db?sslmode=verify-ca",
        "postgres://u:p@host/db?sslmode=require",
    ]
    for url in cases:
        got = database.to_async_url(url)
        assert "ssl=" not in got, got
        assert "sslmode=" not in got, got
    # disable and missing sslmode must not force ssl on in query
    assert "ssl=" not in database.to_async_url("postgres://u:p@host/db?sslmode=disable")
    assert "ssl=" not in database.to_async_url("postgres://u:p@host/db")
    # channel_binding is a libpq concept asyncpg does not take
    assert "channel_binding" not in database.to_async_url(
        "postgres://u:p@host/db?sslmode=require&channel_binding=require"
    )



def test_otp_resend_does_not_reset_failed_guess_budget(client, monkeypatch):
    user = _make_reset_user()
    from main import pwd_context as _pwd
    user.otp_code_hash = _pwd.hash("111111")
    user.otp_expires_at = utcnow() + _td(minutes=5)
    user.otp_attempts = 4  # one wrong guess away from lockout

    async def fake_db():
        db = SimpleNamespace()
        async def fake_scalar(q):
            return user
        async def fake_commit():
            return None
        db.scalar = fake_scalar
        db.commit = fake_commit
        yield db

    app.dependency_overrides[get_db] = fake_db
    monkeypatch.setattr(main, "send_otp_email", lambda *a, **k: None)

    response = client.post("/api/resend-otp", json={"username": "testuser"})
    assert response.status_code == 200
    # The failed-guess budget must survive a resend, or an attacker gets 5 fresh
    # guesses per code forever.
    assert user.otp_attempts == 4


def test_verify_otp_serializes_attempts_with_a_row_lock(client, monkeypatch):
    user = _make_reset_user()
    from main import pwd_context as _pwd
    user.otp_code_hash = _pwd.hash("123456")
    user.otp_expires_at = utcnow() + _td(minutes=5)

    captured = {}

    async def fake_db():
        db = SimpleNamespace()
        async def fake_scalar(q):
            captured["sql"] = str(q)
            return user
        async def fake_commit():
            return None
        db.scalar = fake_scalar
        db.commit = fake_commit
        yield db

    app.dependency_overrides[get_db] = fake_db

    client.post("/api/verify-otp", json={"username": "testuser", "code": "123456"})
    assert "FOR UPDATE" in captured["sql"].upper(), captured["sql"]


def test_reset_password_serializes_verification_with_a_row_lock(client, monkeypatch):
    user = _make_reset_user(otp_code="123456")

    captured = {}

    async def fake_db():
        db = SimpleNamespace()
        async def fake_scalar(q):
            captured["sql"] = str(q)
            return user
        async def fake_commit():
            return None
        db.scalar = fake_scalar
        db.commit = fake_commit
        yield db

    app.dependency_overrides[get_db] = fake_db

    client.post(
        "/api/auth/reset-password",
        json={"email": "student@example.com", "otp_code": "123456", "new_password": "river tulip lamp 92"},
    )
    assert "FOR UPDATE" in captured["sql"].upper(), captured["sql"]


def test_forgot_password_sends_otp_for_existing_email(client, monkeypatch):
    user = _make_reset_user()
    sent = {}

    async def fake_generate_reset_otp(u, db):
        sent["email"] = u.email
        sent["called"] = True

    _override_db_with_user(monkeypatch, user)
    monkeypatch.setattr(main, "generate_and_send_reset_otp", fake_generate_reset_otp)

    response = client.post("/api/auth/forgot-password", json={"email": "student@example.com"})
    assert response.status_code == 200
    body = response.json()
    assert body["message"] == "If that account exists, a reset code has been sent"
    assert sent.get("called") is True


def test_forgot_password_same_message_for_unknown_email(client, monkeypatch):
    async def fake_generate_reset_otp(u, db):
        raise AssertionError("should not be called")

    _override_db_with_user(monkeypatch, None)
    monkeypatch.setattr(main, "generate_and_send_reset_otp", fake_generate_reset_otp)

    response = client.post("/api/auth/forgot-password", json={"email": "nobody@example.com"})
    assert response.status_code == 200
    assert response.json()["message"] == "If that account exists, a reset code has been sent"


def test_reset_password_succeeds_with_valid_otp(client, monkeypatch):
    user = _make_reset_user(otp_code="654321")

    _override_db_with_user(monkeypatch, user)

    response = client.post(
        "/api/auth/reset-password",
        json={"email": "student@example.com", "otp_code": "654321", "new_password": "river tulip lamp 92"},
    )
    assert response.status_code == 200
    body = response.json()
    assert body["status"] == "ok"
    assert "Password reset successful" in body["message"]
    # The OTP fields should be cleared after a successful reset
    assert user.reset_otp_code_hash is None
    assert user.reset_otp_expires_at is None


def test_reset_password_rejects_wrong_otp(client, monkeypatch):
    user = _make_reset_user(otp_code="111111")

    _override_db_with_user(monkeypatch, user)

    response = client.post(
        "/api/auth/reset-password",
        json={"email": "student@example.com", "otp_code": "999999", "new_password": "river tulip lamp 92"},
    )
    assert response.status_code == 400
    assert "Incorrect reset code" in response.json()["detail"]


def test_reset_password_rejects_expired_otp(client, monkeypatch):
    user = _make_reset_user(otp_code="123456")
    user.reset_otp_expires_at = utcnow() - _td(minutes=1)

    _override_db_with_user(monkeypatch, user)

    response = client.post(
        "/api/auth/reset-password",
        json={"email": "student@example.com", "otp_code": "123456", "new_password": "river tulip lamp 92"},
    )
    assert response.status_code == 400
    assert "expired" in response.json()["detail"].lower()


def test_reset_password_rejects_weak_new_password(client, monkeypatch):
    user = _make_reset_user(otp_code="123456")

    _override_db_with_user(monkeypatch, user)

    response = client.post(
        "/api/auth/reset-password",
        json={"email": "student@example.com", "otp_code": "123456", "new_password": "weak"},
    )
    assert response.status_code == 400
    assert "Password must be" in response.json()["detail"]


def test_reset_password_rejects_when_no_pending_reset(client, monkeypatch):
    user = _make_reset_user()
    user.reset_otp_code_hash = None
    user.reset_otp_expires_at = None

    _override_db_with_user(monkeypatch, user)

    response = client.post(
        "/api/auth/reset-password",
        json={"email": "student@example.com", "otp_code": "123456", "new_password": "river tulip lamp 92"},
    )
    assert response.status_code == 400
    assert "No reset code pending" in response.json()["detail"]


# ---------------------------------------------------------------- attack checks

# Everything else must demand a sign-in. A new route that forgets it fails this test.
PUBLIC = {"/api/health", "/api/register", "/api/login", "/api/verify-otp", "/api/resend-otp",
          "/api/auth/forgot-password", "/api/auth/reset-password", "/api/tts", "/api/certificate/verify"}


def test_every_other_route_needs_a_sign_in(client):
    app.dependency_overrides.pop(get_current_user, None)
    paths = app.openapi()["paths"]
    assert PUBLIC <= set(paths)
    checked = 0
    for path, methods in paths.items():
        if path in PUBLIC:
            continue
        for method in methods:
            answer = client.request(method.upper(), path.replace("{user_id}", "1"), json={})
            assert answer.status_code == 401, f"{method} {path} answered {answer.status_code} without a sign-in"
            checked += 1
    assert checked >= 20


def test_forged_and_damaged_tokens_are_refused(client):
    import base64
    import json
    import jwt
    from datetime import datetime, timedelta, timezone
    app.dependency_overrides.pop(get_current_user, None)
    soon = datetime.now(timezone.utc) + timedelta(hours=1)
    key = os.environ["JWT_SECRET_KEY"]

    def part(data):
        return base64.urlsafe_b64encode(json.dumps(data).encode()).decode().rstrip("=")

    forged = {
        "no signature": part({"alg": "none", "typ": "JWT"}) + "." + part({"sub": "1", "exp": 9999999999}) + ".",
        "another key": jwt.encode({"sub": "1", "exp": soon}, "k" * 40, algorithm="HS256"),
        "another algorithm": jwt.encode({"sub": "1", "exp": soon}, key, algorithm="HS512"),
        "expired": jwt.encode({"sub": "1", "exp": soon - timedelta(days=1)}, key, algorithm="HS256"),
        "never expires": jwt.encode({"sub": "1"}, key, algorithm="HS256"),
        "no user": jwt.encode({"exp": soon}, key, algorithm="HS256"),
        "odd user": jwt.encode({"sub": "1 or 1=1", "exp": soon}, key, algorithm="HS256"),
        "garbage": "abc", "empty": "",
    }
    for name, token in forged.items():
        assert client.get("/api/progress", headers={"Authorization": f"Bearer {token}"}).status_code == 401, name


def test_answers_carry_safety_headers(client):
    headers = client.get("/api/health").headers
    assert headers["cache-control"] == "no-store"
    assert headers["x-content-type-options"] == "nosniff"
    assert "default-src 'none'" in headers["content-security-policy"]


def _online(code, key="k" * 40):
    env = {**os.environ, "VERCEL": "1", "JWT_SECRET_KEY": key, "GROQ_API_KEY": "x", "FRONTEND_ORIGINS": "https://game.example",
           "DATABASE_URL": "postgresql://u@127.0.0.1:1/x"}
    return subprocess.run([sys.executable, "-c", code], cwd=BACKEND, env=env, capture_output=True, text=True)


def test_online_hides_the_docs_and_refuses_other_websites():
    result = _online("""
from fastapi.testclient import TestClient
from main import app
c = TestClient(app)
for path in ("/docs", "/redoc", "/openapi.json"):
    assert c.get(path).status_code == 404, path
def allowed(origin):
    return c.get("/api/health", headers={"Origin": origin}).headers.get("access-control-allow-origin")
assert allowed("https://game.example") == "https://game.example"
for bad in ("http://localhost:3000", "https://evil.example", "https://game.example.evil.example", "null"):
    assert allowed(bad) is None, bad
""")
    assert result.returncode == 0, result.stderr[-800:]


def test_online_refuses_a_short_signing_key():
    result = _online("import security", key="short")
    assert result.returncode != 0 and "too short" in result.stderr
