"""
FILE: orgs.py
PURPOSE: company accounts. A manager creates a company and shares its join code. Members join by
choice and can leave at any time. Managers see training progress for their OWN company only.

THE RULE THAT KEEPS COMPANIES APART: no route takes a company id. The company always comes from
the signed-in user's own row, and every query filters on it.
"""

import csv
import hashlib
import hmac
import io
import secrets
from typing import Literal, Optional

from fastapi import APIRouter, Depends, HTTPException, Response
from pydantic import BaseModel, Field, field_validator
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from database import get_db
from models import LEVELS_PER_REALM, REALMS, Organisation, User, UserProgress
from security import SECRET_KEY, get_current_user, throttle

router = APIRouter(prefix="/api")

REALM_NAMES = {1: "Locked Out", 2: "Phished", 3: "Manipulated", 4: "Overshared", 6: "Breached"}
_CODE_LETTERS = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"   # no 0/O or 1/I/L, so codes are easy to read aloud


def new_join_code() -> str:
    return "".join(secrets.choice(_CODE_LETTERS) for _ in range(10))   # about 49 bits, and joining is rate limited


def _clean(value: Optional[str]) -> Optional[str]:
    """Collapse spaces and drop control characters."""
    if value is None:
        return None
    return " ".join("".join(c if c.isprintable() else " " for c in value).split())


class OrgCreate(BaseModel):
    name: str = Field(max_length=80)

    @field_validator("name")
    @classmethod
    def tidy(cls, value: str) -> str:
        value = _clean(value) or ""
        if len(value) < 2:
            raise ValueError("Name is too short")
        return value


class OrgJoin(BaseModel):
    code: str = Field(max_length=20)
    department: Optional[str] = Field(default=None, max_length=60)
    _tidy = field_validator("department")(_clean)


class MemberEdit(BaseModel):
    role: Optional[Literal["member", "manager"]] = None
    department: Optional[str] = Field(default=None, max_length=60)
    _tidy = field_validator("department")(_clean)


async def get_manager(user: User = Depends(get_current_user)) -> User:
    if not user.org_id or user.org_role != "manager":
        raise HTTPException(status_code=403, detail="Manager access required")
    return user


async def org_view(db: AsyncSession, user: User) -> dict:
    if not user.org_id:
        return {"org": None}
    org = await db.get(Organisation, user.org_id)
    manager = user.org_role == "manager"
    return {"org": {"name": org.name, "role": user.org_role, "department": user.department,
                    "join_code": org.join_code if manager else None}}


async def other_managers(db: AsyncSession, user: User) -> int:
    # Lock the company row first, so two managers leaving at once cannot both see "one more is left".
    await db.get(Organisation, user.org_id, with_for_update=True)
    return await db.scalar(select(func.count()).select_from(User).where(
        User.org_id == user.org_id, User.org_role == "manager", User.id != user.id))


def set_membership(user: User, org_id: Optional[int], role: Optional[str], department: Optional[str]) -> None:
    user.org_id, user.org_role, user.department = org_id, role, department


@router.get("/org")
async def my_org(user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    return await org_view(db, user)


@router.post("/org")
async def create_org(payload: OrgCreate, user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    if user.org_id:
        raise HTTPException(status_code=409, detail="Leave your current company first")
    await throttle(db, "org-create", str(user.id), limit=5, minutes=60)
    org = Organisation(name=payload.name, join_code=new_join_code())
    db.add(org)
    await db.flush()   # gives org.id
    set_membership(user, org.id, "manager", None)
    await db.commit()
    return await org_view(db, user)


@router.post("/org/join")
async def join_org(payload: OrgJoin, user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    if user.org_id:
        raise HTTPException(status_code=409, detail="Leave your current company first")
    await throttle(db, "org-join", str(user.id), limit=10, minutes=15)   # stops guessing codes
    code = "".join(payload.code.upper().split()).replace("-", "")
    org = await db.scalar(select(Organisation).where(Organisation.join_code == code))
    if not org:
        raise HTTPException(status_code=404, detail="No company uses this code")
    set_membership(user, org.id, "member", payload.department or None)
    await db.commit()
    return await org_view(db, user)


@router.post("/org/leave")
async def leave_org(user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    if not user.org_id:
        return {"org": None}
    org_id = user.org_id
    if user.org_role == "manager" and not await other_managers(db, user):
        members = await db.scalar(select(func.count()).select_from(User).where(User.org_id == org_id))
        if members > 1:
            raise HTTPException(status_code=409, detail="Make someone else a manager first")
        set_membership(user, None, None, None)
        await db.flush()
        await db.delete(await db.get(Organisation, org_id))   # the last person closes the company
    else:
        set_membership(user, None, None, None)
    await db.commit()
    return {"org": None}


@router.post("/org/code")
async def rotate_code(manager: User = Depends(get_manager), db: AsyncSession = Depends(get_db)):
    """New join code. The old one stops working at once."""
    org = await db.get(Organisation, manager.org_id)
    org.join_code = new_join_code()
    await db.commit()
    return await org_view(db, manager)


async def company_member(db: AsyncSession, manager: User, user_id: int) -> User:
    member = await db.scalar(select(User).where(User.id == user_id, User.org_id == manager.org_id))
    if not member:   # same answer for "no such user" and "another company's user"
        raise HTTPException(status_code=404, detail="Member not found")
    return member


@router.patch("/org/members/{user_id}")
async def edit_member(user_id: int, payload: MemberEdit, manager: User = Depends(get_manager), db: AsyncSession = Depends(get_db)):
    member = await company_member(db, manager, user_id)
    if payload.role == "member" and member.id == manager.id and not await other_managers(db, manager):
        raise HTTPException(status_code=409, detail="Make someone else a manager first")
    if payload.role:
        member.org_role = payload.role
    if payload.department is not None:
        member.department = payload.department or None
    await db.commit()
    return {"status": "ok"}


@router.delete("/org/members/{user_id}")
async def remove_member(user_id: int, manager: User = Depends(get_manager), db: AsyncSession = Depends(get_db)):
    """Takes someone out of the company. Their account and progress stay theirs."""
    member = await company_member(db, manager, user_id)
    if member.id == manager.id:
        raise HTTPException(status_code=409, detail="Use leave to remove yourself")
    set_membership(member, None, None, None)
    await db.commit()
    return {"status": "ok"}


async def build_report(db: AsyncSession, org_id: int) -> dict:
    """Completion only: who finished what. Chat messages and single answers are never shown to managers."""
    members = list(await db.scalars(select(User).where(User.org_id == org_id).order_by(User.username)))
    done: dict[int, dict[int, int]] = {m.id: {} for m in members}
    last: dict[int, object] = {}
    rows = await db.execute(
        select(UserProgress.user_id, UserProgress.module, func.count(), func.max(UserProgress.completed_at))
        .join(User, User.id == UserProgress.user_id)
        .where(User.org_id == org_id, UserProgress.completed.is_(True), UserProgress.module.in_(REALMS))
        .group_by(UserProgress.user_id, UserProgress.module))
    for user_id, module, count, latest in rows:
        done[user_id][module] = count
        if latest and (user_id not in last or latest > last[user_id]):
            last[user_id] = latest

    total = len(REALMS) * LEVELS_PER_REALM

    def percent(people: list[User], realms=REALMS) -> int:
        possible = len(people) * len(realms) * LEVELS_PER_REALM
        return round(100 * sum(done[p.id].get(r, 0) for p in people for r in realms) / possible) if possible else 0

    departments: dict[str, list[User]] = {}
    for m in members:
        departments.setdefault(m.department or "", []).append(m)

    return {
        "members": [{
            "id": m.id, "username": m.username, "email": m.email, "department": m.department, "role": m.org_role,
            "levels_done": sum(done[m.id].values()), "levels_total": total,
            "realms": {str(r): done[m.id].get(r, 0) for r in REALMS},
            "finished": all(done[m.id].get(r, 0) >= LEVELS_PER_REALM for r in REALMS),
            "last_completed_at": last[m.id].isoformat() if m.id in last else None,
        } for m in members],
        "completion": percent(members),
        "realms": [{"module": r, "completion": percent(members, (r,))} for r in REALMS],
        "departments": [{
            "name": name or None, "members": len(people), "completion": percent(people),
            "weakest_module": min(REALMS, key=lambda r: percent(people, (r,))),
        } for name, people in sorted(departments.items())],
    }


@router.get("/org/report")
async def org_report(manager: User = Depends(get_manager), db: AsyncSession = Depends(get_db)):
    return await build_report(db, manager.org_id)


def csv_safe(value) -> str:
    """Excel runs cells that start with these characters as formulas. A leading quote makes them plain text."""
    text = "" if value is None else str(value)
    return "'" + text if text[:1] in ("=", "+", "-", "@", "\t", "\r") else text


@router.get("/org/report.csv")
async def org_report_csv(manager: User = Depends(get_manager), db: AsyncSession = Depends(get_db)):
    report = await build_report(db, manager.org_id)
    out = io.StringIO()
    writer = csv.writer(out)
    writer.writerow(["Username", "Email", "Department", "Role", "Levels done", "Levels total",
                     *(REALM_NAMES[r] for r in REALMS), "Finished", "Last level completed (UTC)"])
    for m in report["members"]:
        writer.writerow([csv_safe(v) for v in (
            m["username"], m["email"], m["department"], m["role"], m["levels_done"], m["levels_total"],
            *(m["realms"][str(r)] for r in REALMS), "yes" if m["finished"] else "no", m["last_completed_at"])])
    # The BOM makes Excel read Arabic names correctly.
    return Response("\ufeff" + out.getvalue(), media_type="text/csv; charset=utf-8",
                    headers={"Content-Disposition": 'attachment; filename="cyberguard-report.csv"',
                             "Cache-Control": "no-store"})


# ---------------------------------------------------------------
# CERTIFICATE OF COMPLETION
# ---------------------------------------------------------------
async def certificate_for(db: AsyncSession, user: User) -> Optional[dict]:
    """None until all five realms are finished. The code is a signature, so it cannot be made up."""
    rows = (await db.execute(select(UserProgress.module, UserProgress.completed_at).where(
        UserProgress.user_id == user.id, UserProgress.completed.is_(True), UserProgress.module.in_(REALMS)))).all()
    if len(rows) < len(REALMS) * LEVELS_PER_REALM:
        return None
    date = max(completed_at for _, completed_at in rows).date().isoformat()
    signature = hmac.new(SECRET_KEY.encode(), f"certificate:{user.id}:{date}".encode(), hashlib.sha256).hexdigest()[:20]
    return {"name": user.username, "date": date, "code": f"{user.id}-{signature}"}


@router.get("/certificate")
async def my_certificate(user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    return {"certificate": await certificate_for(db, user)}


@router.get("/certificate/verify")
async def verify_certificate(code: str, db: AsyncSession = Depends(get_db)):
    """Public: anyone holding a certificate can check it. Shows only what is printed on it."""
    user_id = code.split("-", 1)[0]
    if len(code) <= 40 and user_id.isascii() and user_id.isdigit() and int(user_id) < 2**31:
        user = await db.get(User, int(user_id))
        certificate = await certificate_for(db, user) if user else None
        if certificate and hmac.compare_digest(certificate["code"].encode(), code.encode()):
            return {"valid": True, "name": certificate["name"], "date": certificate["date"]}
    return {"valid": False}
