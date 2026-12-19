"""Classes planned ahead. Once one is over, its transcript or recording is added to it and graded."""

from datetime import timezone
from typing import Annotated

from fastapi import APIRouter, HTTPException
from pydantic import AwareDatetime, BaseModel, Field, HttpUrl
from sqlalchemy import delete, insert, select

from . import accounts, db

router = APIRouter(prefix="/api/meetings")


def visible(user: dict) -> list[dict]:
    """This person's planned classes, soonest first, each with the class that was added to it."""
    m = db.meetings.c
    query = select(db.meetings).where(m.org_id == user["org_id"]).order_by(m.starts_at)
    if user["role"] != "owner":
        query = query.where(m[f"{user['role']}_id"] == user["id"])
    names = {p["id"]: p["name"] for p in accounts.members(user["org_id"])}
    titles = {c["id"]: c["title"] for c in db.rows(select(db.chapters.c.id, db.chapters.c.title))}
    s = db.sessions.c
    added = {x["meeting_id"]: x["id"] for x in db.rows(select(s.id, s.meeting_id).where(s.org_id == user["org_id"], s.meeting_id.is_not(None)))}
    return [
        {**{k: x[k] for k in ("id", "chapter_id", "starts_at", "minutes", "link", "note")},
         "teacher": names[x["teacher_id"]], "student": names[x["student_id"]], "chapter": titles.get(x["chapter_id"]), "session_id": added.get(x["id"])}
        for x in db.rows(query)
    ]  # fmt: skip


@router.get("")
def list_meetings(user: accounts.User):
    return visible(user)


class NewMeeting(BaseModel):
    teacher: str = Field("", max_length=80)  # the owner picks one, a teacher is always their own
    student: str = Field(max_length=80)
    chapter_id: str | None = None
    starts_at: AwareDatetime
    minutes: Annotated[int, Field(ge=5, le=480)] = 60
    link: HttpUrl | None = None
    note: str = Field("", max_length=500)


@router.post("", status_code=201)
def add_meeting(body: NewMeeting, user: accounts.Staff):
    teacher, student = accounts.pair(user, body.teacher, body.student)
    chapter = db.get_chapter(body.chapter_id)
    if body.chapter_id and (not chapter or chapter["org_id"] != user["org_id"]):
        raise HTTPException(422, "Choose a chapter from your materials.")
    accounts.assign(teacher["id"], student["id"])
    values = {
        "org_id": user["org_id"], "teacher_id": teacher["id"], "student_id": student["id"], "chapter_id": body.chapter_id or None,
        "starts_at": body.starts_at.astimezone(timezone.utc).isoformat(timespec="seconds"), "minutes": body.minutes,
        "link": str(body.link) if body.link else None, "note": body.note.strip(), "created_at": db.now(),
    }  # fmt: skip
    with db.engine.begin() as c:
        return {"id": c.execute(insert(db.meetings).values(**values)).inserted_primary_key[0]}


@router.delete("/{meeting_id}", status_code=204)
def cancel(meeting_id: str, user: accounts.Staff):
    if not any(m["id"] == meeting_id for m in visible(user)):
        raise HTTPException(404, "This class is not on your schedule.")
    with db.engine.begin() as c:
        c.execute(delete(db.meetings).where(db.meetings.c.id == meeting_id))
