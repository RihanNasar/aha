"""Who is signed in, and what they may see.

An owner signs up and gets an institute. Only the owner adds teachers and students. Each of them opens a
private link once to choose their own email and password, so the owner never knows it."""

import hashlib
import hmac
import secrets
import time
from datetime import datetime, timedelta, timezone
from typing import Annotated, Literal

from fastapi import APIRouter, Depends, HTTPException, Request, Response
from pydantic import BaseModel, Field, StringConstraints
from sqlalchemy import delete, insert, select, update

from . import db

router = APIRouter(prefix="/api")
COOKIE = "aha"
STAY_DAYS = 30
LINK_DAYS = 7

Name = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=80)]
Email = Annotated[str, StringConstraints(strip_whitespace=True, to_lower=True, max_length=200, pattern=r"^[^@\s]+@[^@\s]+\.[^@\s]+$")]
Password = Annotated[str, Field(min_length=8, max_length=200)]


def hash_password(password: str) -> str:
    salt = secrets.token_bytes(16)
    return f"{salt.hex()}:{hashlib.scrypt(password.encode(), salt=salt, n=2**14, r=8, p=1).hex()}"


NOBODY = hash_password(secrets.token_hex())


def password_matches(password: str, stored: str | None) -> bool:
    # An unknown email takes as long as a wrong password, so neither can be told from the other.
    salt, digest = (stored or NOBODY).split(":")
    given = hashlib.scrypt(password.encode(), salt=bytes.fromhex(salt), n=2**14, r=8, p=1).hex()
    return hmac.compare_digest(given, digest) and stored is not None


def _digest(token: str) -> str:
    return hashlib.sha256(token.encode()).hexdigest()


def _in_days(days: int) -> str:
    return (datetime.now(timezone.utc) + timedelta(days=days)).isoformat(timespec="seconds")


# Who is asking


def current_user(request: Request) -> dict:
    token = request.cookies.get(COOKIE)
    user = token and db.one(
        select(db.users)
        .join(db.logins, db.logins.c.user_id == db.users.c.id)
        .where(db.logins.c.token == _digest(token), db.logins.c.expires_at > db.now())
    )
    if not user:
        raise HTTPException(401, "Sign in first.")
    return user


User = Annotated[dict, Depends(current_user)]


def allow(*roles: str):
    def check(user: User) -> dict:
        if user["role"] not in roles:
            raise HTTPException(403, "Your account cannot do this.")
        return user

    return Depends(check)


Owner = Annotated[dict, allow("owner")]
Staff = Annotated[dict, allow("owner", "teacher")]


def members(org_id: str, role: str | None = None) -> list[dict]:
    query = select(db.users).where(db.users.c.org_id == org_id).order_by(db.users.c.name)
    return db.rows(query.where(db.users.c.role == role) if role else query)


def assigned(user: dict) -> list[dict]:
    """A teacher's students, or a student's teachers."""
    mine, theirs = ("teacher_id", "student_id") if user["role"] == "teacher" else ("student_id", "teacher_id")
    link = db.assignments.c
    return db.rows(select(db.users).join(db.assignments, link[theirs] == db.users.c.id).where(link[mine] == user["id"]).order_by(db.users.c.name))


def circle(user: dict) -> dict[str, list[dict]]:
    """The teachers and students this person can add or schedule a class for."""
    if user["role"] == "owner":
        return {"teachers": members(user["org_id"], "teacher"), "students": members(user["org_id"], "student")}
    if user["role"] == "teacher":
        return {"teachers": [user], "students": assigned(user)}
    return {"teachers": assigned(user), "students": [user]}


def pair(user: dict, teacher: str, student: str) -> tuple[dict, dict]:
    """The two people in a class, by name. A teacher or student is always one of them."""
    found = circle(user)
    if user["role"] != "owner":
        teacher, student = (user["name"], student) if user["role"] == "teacher" else (teacher, user["name"])
    pick = lambda people, name: next((p for p in people if p["name"].lower() == " ".join(name.split()).lower()), None)  # noqa: E731
    t, s = pick(found["teachers"], teacher), pick(found["students"], student)
    if not t or not s:
        who = "teacher" if not t else "student"
        hint = "Add them under People first." if user["role"] == "owner" else "Ask the owner to assign them to you."
        raise HTTPException(422, f"Choose a {who} from the list. {hint}")
    return t, s


def assign(teacher_id: str, student_id: str) -> None:
    link = db.assignments.c
    if not db.one(select(db.assignments).where(link.teacher_id == teacher_id, link.student_id == student_id)):
        with db.engine.begin() as c:
            c.execute(insert(db.assignments).values(teacher_id=teacher_id, student_id=student_id))


# Signing up and in


def _sign_in(request: Request, response: Response, user_id: str) -> None:
    token = secrets.token_urlsafe(32)
    with db.engine.begin() as c:
        c.execute(delete(db.logins).where(db.logins.c.expires_at < db.now()))
        c.execute(insert(db.logins).values(token=_digest(token), user_id=user_id, expires_at=_in_days(STAY_DAYS)))
    response.set_cookie(COOKIE, token, max_age=STAY_DAYS * 86400, httponly=True, samesite="lax", secure=request.url.scheme == "https")


def _free_email(email: str, but: str | None = None) -> None:
    taken = db.one(select(db.users.c.id).where(db.users.c.email == email))
    if taken and taken["id"] != but:
        raise HTTPException(409, "This email already has an account. Log in instead.")


class SignUp(BaseModel):
    institute: Name
    name: Name
    email: Email
    password: Password


@router.post("/signup", status_code=201)
def sign_up(body: SignUp, request: Request, response: Response):
    _free_email(body.email)
    first = not db.one(select(db.orgs.c.id))
    with db.engine.begin() as c:
        org_id = c.execute(insert(db.orgs).values(name=body.institute, created_at=db.now())).inserted_primary_key[0]
        values = {"org_id": org_id, "role": "owner", "name": body.name, "email": body.email, "password": hash_password(body.password)}
        user_id = c.execute(insert(db.users).values(**values, created_at=db.now())).inserted_primary_key[0]
    if first:
        adopt(org_id)
    _sign_in(request, response, user_id)


def adopt(org_id: str) -> None:
    """Classes and chapters from before there were accounts go to one institute, with the people in them."""
    with db.engine.begin() as c:
        for table in (db.sessions, db.chapters):
            c.execute(update(table).where(table.c.org_id.is_(None)).values(org_id=org_id))
    pairs = {(s["tutor"], s["student"]) for s in db.rows(select(db.sessions).where(db.sessions.c.org_id == org_id))}
    people = {(m["role"], m["name"]): m["id"] for m in members(org_id)}
    for role, name in sorted({("teacher", t) for t, _ in pairs} | {("student", s) for _, s in pairs}):
        if (role, name) not in people:
            people[role, name] = _add_member(org_id, role, name)
    for t, s in pairs:
        assign(people["teacher", t], people["student", s])


class LogIn(BaseModel):
    email: Annotated[str, StringConstraints(strip_whitespace=True, to_lower=True, max_length=200)]
    password: str = Field(max_length=200)


TRIES, WINDOW = 10, 600
_failed: dict[str, list[float]] = {}


@router.post("/login", status_code=204)
def log_in(body: LogIn, request: Request, response: Response):
    recent = [t for t in _failed.get(body.email, []) if time.time() - t < WINDOW]
    if len(recent) >= TRIES:
        raise HTTPException(429, "Too many tries. Wait ten minutes, then try again.")
    user = db.one(select(db.users).where(db.users.c.email == body.email))
    if not password_matches(body.password, user and user["password"]):
        _failed[body.email] = [*recent, time.time()]
        raise HTTPException(401, "That email and password do not match.")
    _failed.pop(body.email, None)
    _sign_in(request, response, user["id"])


@router.post("/logout", status_code=204)
def log_out(request: Request, response: Response):
    if token := request.cookies.get(COOKIE):
        with db.engine.begin() as c:
            c.execute(delete(db.logins).where(db.logins.c.token == _digest(token)))
    response.delete_cookie(COOKIE)


@router.get("/me")
def me(user: User):
    org = db.one(select(db.orgs).where(db.orgs.c.id == user["org_id"]))
    return {"id": user["id"], "name": user["name"], "role": user["role"], "email": user["email"], "institute": org["name"]}


# Joining with a link


def _invited(token: str) -> dict:
    user = db.one(select(db.users).where(db.users.c.invite == _digest(token), db.users.c.invite_expires > db.now()))
    if not user:
        raise HTTPException(404, "This link has been used or is too old. Ask for a new one.")
    return user


@router.get("/invites/{token}")
def read_invite(token: str):
    user = _invited(token)
    org = db.one(select(db.orgs).where(db.orgs.c.id == user["org_id"]))
    return {"name": user["name"], "role": user["role"], "email": user["email"], "institute": org["name"]}


class Join(BaseModel):
    email: Email
    password: Password


@router.post("/invites/{token}", status_code=204)
def join(token: str, body: Join, request: Request, response: Response):
    user = _invited(token)
    _free_email(body.email, but=user["id"])
    with db.engine.begin() as c:
        c.execute(delete(db.logins).where(db.logins.c.user_id == user["id"]))
        c.execute(update(db.users).where(db.users.c.id == user["id"]).values(email=body.email, password=hash_password(body.password), invite=None, invite_expires=None))
    _sign_in(request, response, user["id"])


# The owner's people


def _add_member(org_id: str, role: str, name: str) -> str:
    with db.engine.begin() as c:
        return c.execute(insert(db.users).values(org_id=org_id, role=role, name=name, created_at=db.now())).inserted_primary_key[0]


def _new_link(user_id: str) -> str:
    token = secrets.token_urlsafe(24)
    with db.engine.begin() as c:
        c.execute(update(db.users).where(db.users.c.id == user_id).values(invite=_digest(token), invite_expires=_in_days(LINK_DAYS)))
    return token


def _member(owner: dict, user_id: str, role: str | None = None) -> dict:
    found = next((m for m in members(owner["org_id"], role) if m["id"] == user_id and m["role"] != "owner"), None)
    if not found:
        raise HTTPException(404, "This person is not in your institute.")
    return found


@router.get("/people")
def people(user: User):
    """Names this account can pick from."""
    return {role: [p["name"] for p in found] for role, found in circle(user).items()}


@router.get("/team")
def team(user: Owner):
    everyone = [m for m in members(user["org_id"]) if m["role"] != "owner"]
    links = db.rows(select(db.assignments).join(db.users, db.users.c.id == db.assignments.c.student_id).where(db.users.c.org_id == user["org_id"]))
    return [
        {"id": m["id"], "name": m["name"], "role": m["role"], "email": m["email"], "joined": m["password"] is not None,
         "teachers": [x["teacher_id"] for x in links if x["student_id"] == m["id"]]}
        for m in everyone
    ]  # fmt: skip


class NewPerson(BaseModel):
    role: Literal["teacher", "student"]
    name: Name
    teachers: list[str] = Field([], max_length=100)


@router.post("/team", status_code=201)
def add_person(body: NewPerson, user: Owner):
    name = " ".join(body.name.split())
    if any(m["name"].lower() == name.lower() for m in members(user["org_id"], body.role)):
        raise HTTPException(409, f"There is already a {body.role} called {name}. Add a surname or an initial.")
    teachers = [_member(user, t, "teacher")["id"] for t in body.teachers] if body.role == "student" else []
    user_id = _add_member(user["org_id"], body.role, name)
    for t in teachers:
        assign(t, user_id)
    return {"id": user_id, "token": _new_link(user_id)}


@router.post("/team/{user_id}/link")
def make_link(user_id: str, user: Owner):
    """A fresh link, for joining or for choosing a new password. Any earlier one stops working."""
    return {"token": _new_link(_member(user, user_id)["id"])}


class Teachers(BaseModel):
    teachers: list[str] = Field(max_length=100)


@router.put("/team/{user_id}/teachers", status_code=204)
def set_teachers(user_id: str, body: Teachers, user: Owner):
    student = _member(user, user_id, "student")
    teachers = [_member(user, t, "teacher")["id"] for t in dict.fromkeys(body.teachers)]
    with db.engine.begin() as c:
        c.execute(delete(db.assignments).where(db.assignments.c.student_id == student["id"]))
        for t in teachers:
            c.execute(insert(db.assignments).values(teacher_id=t, student_id=student["id"]))


@router.delete("/team/{user_id}", status_code=204)
def remove_person(user_id: str, user: Owner):
    """Their login, assignments and scheduled classes go. Graded classes stay in the owner's reports."""
    with db.engine.begin() as c:
        c.execute(delete(db.users).where(db.users.c.id == _member(user, user_id)["id"]))
