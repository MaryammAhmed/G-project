"""
Account security and company accounts, tested against a REAL PostgreSQL (row locks, upserts and
cascades cannot be faked well). Skipped unless TEST_DATABASE_URL points to an EMPTY throwaway database:

    TEST_DATABASE_URL=postgresql://postgres@127.0.0.1:5544/test python -m pytest tests/test_accounts_db.py

The database is built with the migrations, so this also proves they work from zero.
"""

import asyncio
import csv
import io
import os
import subprocess
import sys
from datetime import timedelta

import pytest

URL = os.environ.get("TEST_DATABASE_URL")
if not URL:
    pytest.skip("TEST_DATABASE_URL is not set", allow_module_level=True)

BACKEND = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, BACKEND)
os.environ.setdefault("DATABASE_URL", URL)
os.environ.setdefault("JWT_SECRET_KEY", "test-secret-for-gates")
os.environ.setdefault("GROQ_API_KEY", "test")

from fastapi.testclient import TestClient  # noqa: E402
from sqlalchemy import select, text, update  # noqa: E402
from sqlalchemy.ext.asyncio import AsyncSession, create_async_engine  # noqa: E402
from sqlalchemy.pool import NullPool  # noqa: E402

import main  # noqa: E402
import orgs  # noqa: E402
from database import Base, get_db, to_async_url  # noqa: E402
from models import REALMS, User, UserProgress, utcnow  # noqa: E402
from security import create_token, validate_password_strength  # noqa: E402

engine = create_async_engine(to_async_url(URL), poolclass=NullPool)
GOOD = "river tulip lamp 92"


def db(work):
    """Run `await work(session)` in one transaction."""
    async def go():
        async with AsyncSession(engine, expire_on_commit=False) as session:
            result = await work(session)
            await session.commit()
            return result
    return asyncio.run(go())


@pytest.fixture(scope="module", autouse=True)
def schema():
    result = subprocess.run([sys.executable, "-m", "alembic", "upgrade", "head"], cwd=BACKEND,
                            env={**os.environ, "DATABASE_URL": URL}, capture_output=True, text=True)
    assert result.returncode == 0, result.stderr[-1500:]


@pytest.fixture
def api(monkeypatch):
    db(lambda s: s.execute(text("TRUNCATE users, organisations, user_progress, otp_source_rate_limits RESTART IDENTITY CASCADE")))
    codes = {}

    async def real_db():
        async with AsyncSession(engine, expire_on_commit=False) as session:
            yield session

    monkeypatch.setitem(main.app.dependency_overrides, get_db, real_db)
    monkeypatch.setattr(main, "send_otp_email", lambda to, code: codes.__setitem__(to, code))
    monkeypatch.setattr(main, "send_reset_otp_email", lambda to, code: codes.__setitem__("reset:" + to, code))
    client = TestClient(main.app)
    client.codes = codes
    return client


def person(name, **fields):
    """A saved user and their login header."""
    async def make(s):
        user = User(username=name, email=f"{name}@example.com", hashed_password="x" + name, **fields)
        s.add(user)
        await s.flush()
        return user
    user = db(make)
    return user.id, {"Authorization": "Bearer " + create_token(user)}


def finish(user_id, realms=REALMS, levels=5):
    async def add(s):
        s.add_all([UserProgress(user_id=user_id, module=m, level=lv, scenario="x", completed=True, completed_at=utcnow())
                   for m in realms for lv in range(1, levels + 1)])
    db(add)


# ---------------------------------------------------------------- database

def test_migrations_create_every_column_the_models_use():
    async def columns(s):
        rows = await s.execute(text("select table_name, column_name from information_schema.columns where table_schema='public'"))
        return {tuple(r) for r in rows}
    have = db(columns)
    want = {(t.name, c.name) for t in Base.metadata.tables.values() for c in t.columns}
    assert want - have == set()


# ---------------------------------------------------------------- passwords and accounts

@pytest.mark.parametrize("password", [
    "Sh0rt!Pass", "aaaaaaaaaaaaaaaaaaaa", "123456789012345678", "qwertyuiopasdfgh",
    "CyberGuardPassword", "layla layla layla", "correct horse battery staple",
])
def test_weak_passwords_are_refused(password):
    with pytest.raises(ValueError):
        validate_password_strength(password, "layla", "layla@example.com")


@pytest.mark.parametrize("password", [GOOD, "all lowercase words here", "قمر شجرة نافذة قهوة", "é" * 3 + "xk29 vortex plum" + "z" * 90])
def test_long_passwords_need_no_symbols_or_digits(password):
    validate_password_strength(password, "layla", "layla@example.com")


def test_long_passwords_are_not_cut_at_72_bytes():
    from security import pwd_context
    assert not pwd_context.verify("a" * 72 + "WRONG", pwd_context.hash("a" * 72 + "right"))


def register(api, name="layla", email=None, password=GOOD):
    return api.post("/api/register", json={"username": name, "email": email or f"{name}@example.com", "password": password})


def test_register_checks_input_and_duplicates(api):
    assert register(api).status_code == 200
    assert register(api).status_code == 409
    assert register(api, "other", "LAYLA@example.com").status_code == 409   # was a server error before
    assert register(api, "ليلى", "l2@example.com").status_code == 200
    for bad in ("a", "has space", "<b>x</b>"):
        assert register(api, bad, "q@example.com").status_code == 400
    for bad in ("nope", "a@b", "a b@example.com", "a@example.com,b@example.com"):
        assert register(api, "fresh", bad).status_code == 400
    assert register(api, "fresh", password="Weak1234").status_code == 400


def sign_in(api, name="layla", password=GOOD):
    assert api.post("/api/login", json={"username": name, "password": password}).status_code == 200
    reply = api.post("/api/verify-otp", json={"username": name, "code": api.codes[f"{name}@example.com"]})
    assert reply.status_code == 200
    return {"Authorization": "Bearer " + reply.json()["token"]}


def test_login_needs_the_password_and_the_emailed_code(api):
    register(api)
    # No password yet: asking for a code must send nothing and leave nothing to guess.
    assert api.post("/api/resend-otp", json={"username": "layla"}).status_code == 200
    assert api.codes == {}
    assert api.post("/api/verify-otp", json={"username": "layla", "code": "123456"}).status_code == 400
    assert api.post("/api/login", json={"username": "layla", "password": "wrong"}).status_code == 401
    assert api.get("/api/progress", headers=sign_in(api)).status_code == 200


def test_login_tries_are_limited(api):
    register(api)
    codes = [api.post("/api/login", json={"username": "layla", "password": "wrong"}).status_code for _ in range(11)]
    assert codes == [401] * 10 + [429]
    assert api.post("/api/login", json={"username": "layla", "password": GOOD}).status_code == 429
    # The limit ends by itself.
    db(lambda s: s.execute(text("update otp_source_rate_limits set window_started_at = :t"), {"t": utcnow() - timedelta(minutes=16)}))
    assert api.post("/api/login", json={"username": "layla", "password": GOOD}).status_code == 200


def test_code_guesses_are_limited(api):
    register(api)
    api.post("/api/login", json={"username": "layla", "password": GOOD})
    right = api.codes["layla@example.com"]
    wrong = "000000"   # real codes never start with 0
    for path, body in (("/api/verify-otp", {"username": "layla", "code": wrong}),
                       ("/api/auth/reset-password", {"email": "layla@example.com", "otp_code": wrong, "new_password": GOOD})):
        answers = [api.post(path, json=body).status_code for _ in range(21)]
        assert answers == [400] * 20 + [429], path
    db(lambda s: s.execute(text("truncate otp_source_rate_limits")))
    # Five wrong guesses destroyed the code, so even the right one is refused now.
    assert api.post("/api/verify-otp", json={"username": "layla", "code": right}).status_code == 400


def test_ai_limits_are_per_user_and_shared_by_all_servers(api):
    async def tries(s, user_id, n):
        return [await main.under_limit(s, "chat", user_id, limit=3, minutes=1) for _ in range(n)]

    assert db(lambda s: tries(s, 42, 4)) == [True] * 3 + [False]   # each db() call is a new connection
    assert db(lambda s: tries(s, 42, 1)) == [False]
    assert db(lambda s: tries(s, 43, 1)) == [True]


def test_password_reset_signs_out_old_sessions(api):
    register(api)
    old = sign_in(api)
    api.post("/api/auth/forgot-password", json={"email": "Layla@Example.com"})
    body = {"email": "layla@example.com", "otp_code": api.codes["reset:layla@example.com"], "new_password": "seven quiet paper boats"}
    assert api.post("/api/auth/reset-password", json=body).status_code == 200
    assert api.get("/api/progress", headers=old).status_code == 401
    assert api.get("/api/progress", headers=sign_in(api, password="seven quiet paper boats")).status_code == 200


def test_forgot_password_hides_email_failures(api, monkeypatch):
    register(api)

    def broken(*_):
        raise main.HTTPException(status_code=502, detail="down")
    monkeypatch.setattr(main, "send_reset_otp_email", broken)
    known = api.post("/api/auth/forgot-password", json={"email": "layla@example.com"})
    unknown = api.post("/api/auth/forgot-password", json={"email": "nobody@example.com"})
    assert (known.status_code, known.json()) == (unknown.status_code, unknown.json())


# ---------------------------------------------------------------- companies

@pytest.fixture
def two_companies(api):
    """Company A: boss_a + sara. Company B: boss_b + omar."""
    people = {}
    for boss, worker in (("boss_a", "sara"), ("boss_b", "omar")):
        people[boss], people[worker] = person(boss), person(worker)
        code = api.post("/api/org", json={"name": boss + " Ltd"}, headers=people[boss][1]).json()["org"]["join_code"]
        reply = api.post("/api/org/join", json={"code": f" {code[:5].lower()}-{code[5:]} ", "department": "Sales"}, headers=people[worker][1])
        assert reply.json()["org"]["role"] == "member"
        assert reply.json()["org"]["join_code"] is None   # members never see the code
    return people


def test_managers_see_only_their_own_company(api, two_companies):
    report = api.get("/api/org/report", headers=two_companies["boss_a"][1]).json()
    assert [m["username"] for m in report["members"]] == ["boss_a", "sara"]
    omar = two_companies["omar"][0]
    for call in (api.delete, lambda u, headers: api.patch(u, json={"role": "member"}, headers=headers)):
        assert call(f"/api/org/members/{omar}", headers=two_companies["boss_a"][1]).status_code == 404
    csv_text = api.get("/api/org/report.csv", headers=two_companies["boss_a"][1]).text
    assert "sara" in csv_text and "omar" not in csv_text


def test_members_and_outsiders_cannot_use_manager_routes(api, two_companies):
    loner = person("loner")
    for headers in (two_companies["sara"][1], loner[1]):
        sara = two_companies["sara"][0]
        assert api.get("/api/org/report", headers=headers).status_code == 403
        assert api.get("/api/org/report.csv", headers=headers).status_code == 403
        assert api.post("/api/org/code", headers=headers).status_code == 403
        assert api.patch(f"/api/org/members/{sara}", json={"role": "manager"}, headers=headers).status_code == 403
        assert api.delete(f"/api/org/members/{sara}", headers=headers).status_code == 403
    assert api.get("/api/org/report").status_code == 401


def test_join_code_can_be_changed_and_cannot_be_guessed(api, two_companies):
    boss = two_companies["boss_a"][1]
    old = api.get("/api/org", headers=boss).json()["org"]["join_code"]
    new = api.post("/api/org/code", headers=boss).json()["org"]["join_code"]
    late = person("late")[1]
    assert old != new and api.post("/api/org/join", json={"code": old}, headers=late).status_code == 404
    tries = [api.post("/api/org/join", json={"code": "AAAAAAAAAA"}, headers=late).status_code for _ in range(10)]
    assert tries == [404] * 9 + [429]


def test_a_company_always_keeps_a_manager(api, two_companies):
    boss_id, boss = two_companies["boss_a"]
    sara_id, sara = two_companies["sara"]
    assert api.post("/api/org/leave", headers=boss).status_code == 409
    assert api.patch(f"/api/org/members/{boss_id}", json={"role": "member"}, headers=boss).status_code == 409
    assert api.patch(f"/api/org/members/{sara_id}", json={"role": "manager"}, headers=boss).status_code == 200
    assert api.post("/api/org/leave", headers=boss).status_code == 200
    assert api.get("/api/org/report", headers=boss).status_code == 403   # access ends at once
    assert api.post("/api/org/leave", headers=sara).status_code == 200   # the last one out closes it
    assert db(lambda s: s.scalar(select(orgs.Organisation).where(orgs.Organisation.name == "boss_a Ltd"))) is None


def test_report_numbers_and_csv(api, two_companies):
    sara_id = two_companies["sara"][0]
    finish(sara_id, realms=(1, 2, 3, 4))
    db(lambda s: s.execute(update(User).where(User.id == sara_id).values(department="=1+1")))
    report = api.get("/api/org/report", headers=two_companies["boss_a"][1]).json()
    sara = next(m for m in report["members"] if m["username"] == "sara")
    assert (sara["levels_done"], sara["levels_total"], sara["finished"]) == (20, 25, False)
    assert report["completion"] == 40   # 20 of 50 levels
    assert {d["name"]: (d["completion"], d["weakest_module"]) for d in report["departments"]}["=1+1"] == (80, 6)
    text_ = api.get("/api/org/report.csv", headers=two_companies["boss_a"][1]).content.decode("utf-8-sig")
    row = next(r for r in csv.DictReader(io.StringIO(text_)) if r["Username"] == "sara")
    assert row["Department"] == "'=1+1" and row["Breached"] == "0" and row["Finished"] == "no"


def test_removed_member_keeps_account_and_progress(api, two_companies):
    sara_id, sara = two_companies["sara"]
    finish(sara_id, realms=(1,))
    assert api.delete(f"/api/org/members/{sara_id}", headers=two_companies["boss_a"][1]).status_code == 200
    assert api.get("/api/org", headers=sara).json() == {"org": None}
    assert api.get("/api/progress", headers=sara).json()["modules"][0]["completed"] is True


# ---------------------------------------------------------------- certificate

def test_certificate_needs_every_level_and_can_be_checked(api):
    user_id, me = person("layla")
    finish(user_id, realms=(1, 2, 3, 4))
    assert api.get("/api/certificate", headers=me).json() == {"certificate": None}
    finish(user_id, realms=(6,))
    code = api.get("/api/certificate", headers=me).json()["certificate"]["code"]
    good = api.get("/api/certificate/verify", params={"code": code}).json()
    assert good == {"valid": True, "name": "layla", "date": utcnow().date().isoformat()}
    for bad in (code[:-1] + ("0" if code[-1] != "0" else "1"), f"{user_id}-", "x", "99999999999999-a", "²-a", ""):
        assert api.get("/api/certificate/verify", params={"code": bad}).json() == {"valid": False}
