"""Chapters that classes are graded against and students study from."""

import uuid
from pathlib import Path

from fastapi import APIRouter, BackgroundTasks, File, HTTPException, UploadFile
from fastapi.responses import FileResponse
from sqlalchemy import select

from . import accounts, db, pipeline
from .chapters import ChapterError, read_pdf
from .config import settings

MAX_PDF = 40 * 1024 * 1024
FOLDER = settings.data_dir / "chapters"
router = APIRouter(prefix="/api/chapters")


def show(c: dict, uses: int = 0) -> dict:
    keep = ("id", "title", "subject", "filename", "topics", "stage", "error", "created_at")
    return {**{k: c[k] for k in keep}, "pages": [{"n": p["n"], "pdf": p["pdf"]} for p in c["pages"]], "classes": uses}


def get(chapter_id: str, user: dict) -> dict:
    chapter = db.get_chapter(chapter_id)
    if not chapter or chapter["org_id"] != user["org_id"]:
        raise HTTPException(404, "This chapter does not exist.")
    return chapter


@router.get("")
def list_chapters(user: accounts.User):
    uses = [s["chapter_id"] for s in db.rows(select(db.sessions.c.chapter_id).where(db.sessions.c.org_id == user["org_id"]))]
    found = db.rows(select(db.chapters).where(db.chapters.c.org_id == user["org_id"]).order_by(db.chapters.c.created_at.desc()))
    return [show(c, uses.count(c["id"])) for c in found]


@router.post("", status_code=201)
def add_chapter(user: accounts.Staff, background: BackgroundTasks, file: UploadFile = File()):
    if (file.size or 0) > MAX_PDF:
        raise HTTPException(413, "The PDF is over 40 MB.")
    try:
        pages = read_pdf(file.file)
    except ChapterError as e:
        raise HTTPException(422, str(e)) from e
    FOLDER.mkdir(parents=True, exist_ok=True)
    name = f"{uuid.uuid4().hex}.pdf"
    file.file.seek(0)
    (FOLDER / name).write_bytes(file.file.read())
    original = Path(file.filename or "chapter.pdf").name
    chapter_id = db.create_chapter(title=Path(original).stem, filename=original, file=name, pages=pages, topics=[], stage="reading", org_id=user["org_id"])
    background.add_task(pipeline.read_chapter, chapter_id)
    return {"id": chapter_id}


@router.post("/{chapter_id}/retry", status_code=202)
def retry(chapter_id: str, user: accounts.Staff, background: BackgroundTasks):
    if get(chapter_id, user)["stage"] != "failed":
        raise HTTPException(409, "This chapter does not need another try.")
    db.update_chapter(chapter_id, stage="reading", error=None)
    background.add_task(pipeline.read_chapter, chapter_id)


@router.delete("/{chapter_id}", status_code=204)
def delete_chapter(chapter_id: str, user: accounts.Owner):
    chapter = get(chapter_id, user)
    db.delete_chapter(chapter_id)
    (FOLDER / chapter["file"]).unlink(missing_ok=True)


@router.get("/{chapter_id}/file")
def chapter_file(chapter_id: str, user: accounts.User):
    chapter = get(chapter_id, user)
    return FileResponse(FOLDER / chapter["file"], media_type="application/pdf", filename=chapter["filename"], content_disposition_type="inline")
