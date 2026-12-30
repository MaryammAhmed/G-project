"""
FILE: security.py
PURPOSE: the login-token check, the password rules and the rate limiter, shared by main.py and orgs.py.

Password rules follow NIST SP 800-63B-4: length first (15 when the password is the only strong factor;
an emailed code does not count as one), a blocklist, no "one uppercase, one number" rules, and no
silent cutting of long passwords.
"""

import hashlib
import hmac
import os
import re
from datetime import datetime, timedelta, timezone
from typing import Optional

import jwt
from fastapi import Depends, Header, HTTPException, Request
from passlib.context import CryptContext
from sqlalchemy import case
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.ext.asyncio import AsyncSession

from database import get_db
from models import RateLimit, User, utcnow

# bcrypt alone ignores everything after 72 bytes. bcrypt_sha256 does not. Old bcrypt hashes still verify.
pwd_context = CryptContext(schemes=["bcrypt_sha256", "bcrypt"], deprecated="auto")

SECRET_KEY = os.environ.get("JWT_SECRET_KEY")
if not SECRET_KEY:
    # Refuse to start without it: anyone could forge tokens signed with a known default.
    raise RuntimeError("JWT_SECRET_KEY is required. Set it in Backend/.env.")

# Online, a short key could be guessed offline from one captured token, and then every account is open.
if os.environ.get("VERCEL") and len(SECRET_KEY) < 32:
    raise RuntimeError("JWT_SECRET_KEY is too short. Make one with: python -c \"import secrets; print(secrets.token_urlsafe(48))\"")

TOKEN_HOURS = 12


# ---------------------------------------------------------------
# LOGIN TOKENS
# ---------------------------------------------------------------
def token_version(user: User) -> str:
    """Changes when the password changes, so a password reset signs out every old session."""
    return hmac.new(SECRET_KEY.encode(), user.hashed_password.encode(), hashlib.sha256).hexdigest()[:16]


def create_token(user: User) -> str:
    return jwt.encode(
        {"sub": str(user.id), "v": token_version(user),
         "exp": datetime.now(timezone.utc) + timedelta(hours=TOKEN_HOURS)},
        SECRET_KEY, algorithm="HS256",
    )


async def get_current_user(
    authorization: Optional[str] = Header(default=None),
    db: AsyncSession = Depends(get_db),
) -> User:
    """Reads "Authorization: Bearer <token>" and returns that user, or answers 401."""
    if not authorization or not authorization.lower().startswith("bearer "):
        raise HTTPException(status_code=401, detail="Missing token")
    try:
        # Only HS256 is accepted (blocks algorithm tricks). Expiry is checked here too.
        data = jwt.decode(authorization.split(" ", 1)[1].strip(), SECRET_KEY, algorithms=["HS256"],
                          options={"require": ["exp", "sub"]})
        user_id = int(data["sub"])
    except (jwt.InvalidTokenError, ValueError):
        raise HTTPException(status_code=401, detail="Invalid or expired token")
    user = await db.get(User, user_id)
    if not user or not hmac.compare_digest(str(data.get("v", "")), token_version(user)):
        raise HTTPException(status_code=401, detail="Invalid or expired token")
    return user


# ---------------------------------------------------------------
# PASSWORDS
# ---------------------------------------------------------------
PASSWORD_MIN = 15
PASSWORD_MAX = 128   # NIST asks for at least 64; the cap stops huge inputs from tying up the server

# Long passwords that attackers still try first, plus keyboard and counting runs.
_RUNS = ("01234567890123456789", "98765432109876543210", "abcdefghijklmnopqrstuvwxyz",
         "qwertyuiopasdfghjklzxcvbnm", "1qaz2wsx3edc4rfv5tgb6yhn7ujm")
_COMMON = {"correcthorsebatterystaple", "iloveyouiloveyou", "letmeinletmein", "administrator123",
           "thisismypassword", "trustno1trustno1"}
_CONTEXT = ("cyberguard", "password", "passphrase", "admin", "welcome", "letmein", "qwerty", "123456")


def validate_password_strength(password: str, username: str = "", email: str = "") -> None:
    """Raise ValueError with a message the player can act on. No composition rules, on purpose."""
    if len(password) < PASSWORD_MIN:
        raise ValueError(f"Password must be at least {PASSWORD_MIN} characters. Try four or more random words.")
    if len(password) > PASSWORD_MAX:
        raise ValueError(f"Password must be at most {PASSWORD_MAX} characters.")
    plain = re.sub(r"[\W_]+", "", password.lower())
    rest = plain
    # Take out the site name, the player's own details and very common words. Something must be left.
    for word in (*_CONTEXT, username.lower(), email.lower().split("@")[0]):
        if len(word) >= 3:
            rest = rest.replace(re.sub(r"[\W_]+", "", word) or word, "")
    if (plain in _COMMON or len(set(password)) < 5 or len(rest) < 8
            or any(plain in run * 2 for run in _RUNS)):
        raise ValueError("This password is too easy to guess. Try four or more random words.")


# ---------------------------------------------------------------
# RATE LIMITS (kept in PostgreSQL, so they also work on serverless hosting)
# ---------------------------------------------------------------
def client_ip(request: Request) -> str:
    # On Vercel the platform sets this header itself. Elsewhere it could be faked, so it is ignored.
    if os.environ.get("VERCEL"):
        forwarded = request.headers.get("x-vercel-forwarded-for", "").split(",")[0].strip()
        if forwarded:
            return forwarded
    return request.client.host if request.client else "local"


async def throttle(db: AsyncSession, action: str, who: str, limit: int, minutes: int) -> None:
    """Count one try. Answers 429 after `limit` tries in `minutes`. The key is hashed: no names or IPs are stored."""
    now = utcnow()
    key = hmac.new(SECRET_KEY.encode(), f"{action}:{who}".encode(), hashlib.sha256).hexdigest()
    expired = RateLimit.window_started_at < now - timedelta(minutes=minutes)
    # One atomic statement, so parallel requests cannot slip past the limit.
    count = await db.scalar(
        insert(RateLimit).values(key=key, window_started_at=now, request_count=1)
        .on_conflict_do_update(index_elements=[RateLimit.key], set_={
            "request_count": case((expired, 1), else_=RateLimit.request_count + 1),
            "window_started_at": case((expired, now), else_=RateLimit.window_started_at),
        }).returning(RateLimit.request_count)
    )
    await db.commit()
    if count > limit:
        raise HTTPException(status_code=429, detail="Too many tries. Wait a few minutes, then try again.")
