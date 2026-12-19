"""The owner's overview, a teacher's page, a student's page, and the student's chat."""

import logging
from typing import Literal

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field

from . import accounts, db, pipeline
from .views import Data

log = logging.getLogger("tracker")
router = APIRouter(prefix="/api")


def known(user: dict, role: str, name: str, data: Data) -> str:
    """The owner can open anyone in the institute. Everyone else can open only themselves."""
    if user["role"] == "owner":
        there = any(m["name"] == name for m in accounts.members(user["org_id"], role))
        if there or any(s["tutor" if role == "teacher" else role] == name for s in data.sessions):
            return name
    elif user["role"] == role and user["name"] == name:
        return name
    raise HTTPException(404, f"There is no {role} called {name} here.")


@router.get("/overview")
def overview(user: accounts.Owner):
    return Data(user["org_id"]).overview()


@router.get("/teachers/{name}")
def teacher(name: str, user: accounts.User):
    data = Data(user["org_id"])
    return data.teacher(known(user, "teacher", name, data), user["role"] == "owner")


@router.get("/students/{name}")
def student(name: str, user: accounts.User):
    data = Data(user["org_id"])
    return data.student(known(user, "student", name, data))


class ChatTurn(BaseModel):
    role: Literal["user", "assistant"]
    text: str = Field(max_length=6000)


class Question(BaseModel):
    question: str = Field(min_length=1, max_length=1000)
    chapter_id: str | None = None
    history: list[ChatTurn] = Field(default=[], max_length=60)


WORDS = {"green": "got it", "amber": "to revisit", "red": "to revisit", "insufficient": "not shown yet", "untaught": "not taught yet"}


@router.post("/students/{name}/ask")
async def ask(name: str, body: Question, user: accounts.User):
    data = Data(user["org_id"])
    known(user, "student", name, data)
    group = next((g for g in data.student(name)["chapters"] if g["id"] == body.chapter_id), None)
    if not group:
        raise HTTPException(404, "There is nothing to study here yet.")
    chapter = db.get_chapter(body.chapter_id)
    classes = [s for s in reversed(data.done(student=name)) if s["chapter_id"] == body.chapter_id]
    progress = "\n".join(f"- {t['name']}: {WORDS[t['status']]}" for t in group["topics"])
    try:
        llm = await pipeline.load_llm()
        reply = await llm.answer(body.question, [t.model_dump() for t in body.history], chapter, classes, progress)
    except Exception as e:
        log.exception("chat failed")
        raise HTTPException(502, "The answer did not come through. Ask again.") from e

    # Only citations that point at something real are shown.
    pages = {p["n"]: p["pdf"] for p in chapter["pages"]} if chapter else {}
    citations: list[dict] = []
    for c in reply.citations if reply.found else []:
        if c.source == "book" and c.page in pages:
            item = {"source": "book", "page": c.page, "pdf": pages[c.page]}
        elif c.source == "class" and c.session and c.session <= len(classes) and c.line is not None and 0 <= c.line < len(classes[c.session - 1]["transcript_json"]):
            s = classes[c.session - 1]
            u = s["transcript_json"][c.line]
            item = {"source": "class", "session_id": s["id"], "date": s["created_at"], "line": c.line, "timestamp_s": u["start"], "quote": u["text"]}
        else:
            continue
        if item not in citations:
            citations.append(item)
    return {"answer": reply.answer, "found": reply.found, "right": reply.right, "citations": citations}
