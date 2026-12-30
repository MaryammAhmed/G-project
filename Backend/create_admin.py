"""
Create one admin user from environment variables.

Set ADMIN_USERNAME, ADMIN_EMAIL, and ADMIN_PASSWORD in Backend/.env first.
This script does not print the password.
"""

import asyncio
import os

from dotenv import load_dotenv

from database import SessionLocal
from models import User
from security import pwd_context, validate_password_strength

load_dotenv()


async def create_admin():
    username = os.environ.get("ADMIN_USERNAME")
    email = os.environ.get("ADMIN_EMAIL")
    password = os.environ.get("ADMIN_PASSWORD")
    if not username or not email or not password:
        raise SystemExit("Set ADMIN_USERNAME, ADMIN_EMAIL, and ADMIN_PASSWORD in the environment.")
    validate_password_strength(password, username, email)   # the admin account needs the strongest password of all
    async with SessionLocal() as db:
        user = User(
            username=username,
            email=email.strip().lower(),
            hashed_password=pwd_context.hash(password),
            is_admin=True,
        )
        db.add(user)
        await db.commit()
        print("Admin created")


asyncio.run(create_admin())
