"""
FILE: database.py
PURPOSE: 
This file acts as the permanent bridge between our Python backend and the 
PostgreSQL database. It holds the connection credentials, builds the async engine 
(the vehicle for transferring data), and provides a secure way to open and close 
database sessions whenever a user tries to interact with CyberGuard.

BIG PICTURE (read this first):
  .env  ->  DATABASE_URL  ->  to_async_url()  ->  engine  ->  SessionLocal  ->  get_db()
  The URL says WHERE the database is, the engine holds the connections, a session is one
  "conversation" with the database, and get_db() hands one session to each web request.
"""

import os                                                      # read environment variables and file paths
import ssl                                                     # TLS context creation for secure cloud connections
from urllib.parse import parse_qsl, urlencode, urlsplit, urlunsplit   # take a URL apart and put it back together

from uuid import uuid4

from dotenv import load_dotenv                                 # loads the .env file
from sqlalchemy.ext.asyncio import create_async_engine, AsyncSession   # async versions of engine + session
from sqlalchemy.pool import NullPool
from sqlalchemy.orm import sessionmaker, declarative_base      # session factory + base class for tables

# Load Backend/.env from the same folder as this file, so it works no matter where the
# server is started from.
load_dotenv(os.path.join(os.path.dirname(__file__), ".env"))


def to_async_url(url: str) -> str:
    """Use the asyncpg driver. Neon URLs often arrive as plain postgresql:// with params asyncpg rejects.

    SSL hardening / query cleanup: strips libpq-only parameters (like sslmode, ssl, channel_binding)
    so asyncpg does not receive conflicting or unsupported arguments in the URL string.
    """
    # Some providers give "postgres://"; SQLAlchemy wants "postgresql://", so rename it.
    if url.startswith("postgres://"):
        url = "postgresql://" + url[len("postgres://"):]
    # Add "+asyncpg" so SQLAlchemy uses the asynchronous PostgreSQL driver.
    if url.startswith("postgresql://"):
        url = "postgresql+asyncpg://" + url[len("postgresql://"):]
    parts = urlsplit(url)   # split into scheme, host, path, query (?a=b), fragment
    query = []              # the cleaned list of ?key=value options we will keep
    # Go through each ?key=value option in the URL and strip libpq specific query args
    for key, value in parse_qsl(parts.query, keep_blank_values=True):
        if key in ("channel_binding", "sslmode", "ssl"):
            # Not handled as URL query params by asyncpg; stripped here and handled via connect_args.
            continue
        query.append((key, value))   # any other option is kept as it was
    # Reassemble the URL from its (cleaned) pieces.
    return urlunsplit((parts.scheme, parts.netloc, parts.path, urlencode(query), parts.fragment))


# The password stays in Backend/.env, which is gitignored. There is no fallback URL in source.
DATABASE_URL = os.environ.get("DATABASE_URL")
if not DATABASE_URL:
    # Stop the server at startup with a clear message instead of failing later.
    raise RuntimeError("DATABASE_URL is required. Set it in Backend/.env.")

# Inspect raw URL query parameters to determine SSL / TLS requirements safely
raw_parts = urlsplit(DATABASE_URL)
raw_qs = dict(parse_qsl(raw_parts.query, keep_blank_values=True))
ssl_mode = raw_qs.get("sslmode", raw_qs.get("ssl", "")).lower()
host = (raw_parts.hostname or "").lower()

local_hosts = {"localhost", "127.0.0.1", "::1"}
is_local_host = host in local_hosts or not host or host.endswith(".local")

# Determine whether to enforce strict SSL verification with full cert & hostname checks.
# - Explicit sslmode=disable or ssl=disable bypasses SSL.
# - Local hosts without explicit strict sslmode (require, verify-ca, verify-full) default to non-SSL (local dev friendly).
# - Remote cloud hosts (Neon, AWS, etc.) or explicit strict sslmode enforce full server certificate and hostname verification.
connect_args = {}
if ssl_mode != "disable" and (not is_local_host or ssl_mode in ("require", "verify-ca", "verify-full", "prefer") or "neon.tech" in host):
    ssl_context = ssl.create_default_context()
    ssl_context.check_hostname = True
    ssl_context.verify_mode = ssl.CERT_REQUIRED
    connect_args["ssl"] = ssl_context

DATABASE_URL = to_async_url(DATABASE_URL)   # convert it to the format asyncpg understands

# The engine that drives the connection. echo is off so queries are not printed during a demo.
# pool_pre_ping=True tests a connection before using it, which avoids errors when a cloud
# database (like Neon) has quietly closed an idle connection.
engine_args = {"pool_pre_ping": True}
if "-pooler" in host:
    # Neon's pooled address (PgBouncer) shares connections, so prepared statements must not be reused.
    connect_args["statement_cache_size"] = 0
    connect_args["prepared_statement_name_func"] = lambda: f"__asyncpg_{uuid4()}__"
if os.environ.get("VERCEL"):
    # Serverless: many short-lived copies of this program. Each request opens and closes its own connection.
    engine_args = {"poolclass": NullPool}
engine = create_async_engine(DATABASE_URL, echo=False, connect_args=connect_args, **engine_args)

# The session maker that opens and closes the vault door.
# expire_on_commit=False keeps objects usable after db.commit() (otherwise reading
# user.username after a commit would trigger another database query, which fails in async code).
# STUDY NOTE: newer SQLAlchemy also offers async_sessionmaker; this older style still works.
SessionLocal = sessionmaker(engine, class_=AsyncSession, expire_on_commit=False)

# Every table class in models.py inherits from this Base. SQLAlchemy uses it to know
# which classes are database tables.
Base = declarative_base()

# A helper function we will use later to fetch data safely
async def get_db():
    # Opens a session for ONE web request. FastAPI calls this through Depends(get_db),
    # gives the session to the route, and when the route finishes, the "async with" block
    # closes the session automatically (even if the route raised an error).
    # "yield" (instead of "return") is what lets the cleanup run after the route is done.
    async with SessionLocal() as session:
        yield session

        