import asyncio
import logging
import uuid
from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import BackgroundTasks, FastAPI, File, Form, HTTPException, Request, UploadFile
from fastapi.responses import FileResponse, Response
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field
from sqlalchemy import select

from . import accounts, db, library, limits, meetings, people, pipeline, views, voice
from .config import BACKEND, settings
from .transcript import TranscriptError, parse_transcript, swap_speakers

log = logging.getLogger("tracker")
AUDIO_TYPES = {".mp3", ".wav", ".m4a", ".mp4", ".ogg", ".opus", ".webm", ".flac", ".aac"}
MAX_AUDIO = 500 * 1024 * 1024


@asynccontextmanager
async def lifespan(_: FastAPI):
    db.init()
    warm = asyncio.create_task(pipeline.load_llm())
    yield
    warm.cancel()


app = FastAPI(title="Comprehension Tracker", lifespan=lifespan, openapi_url=None)
app.middleware("http")(limits.limit)
app.include_router(accounts.router)
app.include_router(people.router)
app.include_router(meetings.router)
app.include_router(library.router)


def check_chapter(user: dict, chapter_id: str | None) -> str | None:
    if not chapter_id:
        return None
    chapter = db.get_chapter(chapter_id)
    if not chapter or chapter["org_id"] != user["org_id"] or chapter["stage"] != "done":
        raise HTTPException(422, "This chapter is not ready yet. Pick another one, or wait until it has been read.")
    return chapter_id


def get_session(session_id: str | None, user: dict) -> dict:
    """The class, if this person was in it or owns the institute."""
    session = db.one(select(db.sessions).where(db.sessions.c.id == session_id))
    mine = session and session["org_id"] == user["org_id"]
    if user["role"] != "owner":
        mine = mine and session["tutor" if user["role"] == "teacher" else "student"] == user["name"]
    if not mine:
        raise HTTPException(404, "This class does not exist.")
    return session


@app.get("/api/config")
def config():
    return {"llm": bool(settings.manthan_api_key), "stt": settings.stt_provider, "voice": bool(settings.elevenlabs_api_key)}


class Speech(BaseModel):
    text: str = Field(min_length=1, max_length=1500)


@app.post("/api/speak")
async def speak(body: Speech, _: accounts.User):
    if not settings.elevenlabs_api_key:
        raise HTTPException(422, "Reading aloud needs ELEVENLABS_API_KEY in backend/.env.")
    try:
        return Response(await voice.speak(body.text), media_type="audio/mpeg")
    except voice.VoiceError as e:
        raise HTTPException(502, str(e)) from e


@app.post("/api/sessions", status_code=201)
async def create_session(
    user: accounts.User,
    background: BackgroundTasks,
    tutor: str = Form("", max_length=80),
    student: str = Form("", max_length=80),
    meeting_id: str = Form(""),
    subject: str = Form("", max_length=120),
    chapter_id: str = Form(""),
    transcript: str = Form("", max_length=500_000),
    audio: UploadFile | None = File(None),
):
    teacher, learner = accounts.pair(user, tutor, student)
    tutor, student = teacher["name"], learner["name"]
    values: dict = {
        "org_id": user["org_id"], "added_by": user["name"], "tutor": tutor, "student": student,
        "subject": subject.strip(), "chapter_id": check_chapter(user, chapter_id),
    }  # fmt: skip
    if meeting_id:
        meeting = next((m for m in meetings.visible(user) if m["id"] == meeting_id), None)
        if not meeting or (meeting["teacher"], meeting["student"]) != (tutor, student):
            raise HTTPException(422, "That planned class was with someone else. Choose the right one.")
        if meeting["session_id"]:
            raise HTTPException(409, "This planned class already has its transcript.")
        values |= {"meeting_id": meeting_id, "created_at": meeting["starts_at"]}
    if values["chapter_id"] and not values["subject"]:
        values["subject"] = db.get_chapter(values["chapter_id"])["subject"]
    if transcript.strip():
        try:
            lines, timing = parse_transcript(transcript, tutor, student)
        except TranscriptError as e:
            raise HTTPException(422, str(e)) from e
        values |= {"transcript_json": lines, "timing": timing, "stage": "analysing"}
    elif audio and audio.filename:
        if not settings.stt_provider:
            raise HTTPException(422, "Audio needs a speech-to-text key. Paste the transcript instead.")
        suffix = Path(audio.filename).suffix.lower()
        if suffix not in AUDIO_TYPES:
            raise HTTPException(422, "Use an audio file such as MP3, WAV or M4A.")
        folder = settings.data_dir / "audio"
        folder.mkdir(parents=True, exist_ok=True)
        path, size = folder / f"{uuid.uuid4().hex}{suffix}", 0
        with path.open("wb") as out:
            while chunk := await audio.read(1 << 20):
                size += len(chunk)
                if size > MAX_AUDIO:
                    break
                out.write(chunk)
        if size > MAX_AUDIO:
            path.unlink()
            raise HTTPException(413, "The recording is over 500 MB.")
        values |= {"audio_url": path.name, "stage": "transcribing"}
    else:
        raise HTTPException(422, "Add a recording or paste a transcript.")
    session_id = db.create_session(**values)
    accounts.assign(teacher["id"], learner["id"])
    background.add_task(pipeline.run, session_id)
    return {"id": session_id}


@app.get("/api/sessions")
def list_sessions(user: accounts.User):
    data = views.Data(user["org_id"])
    if user["role"] == "student":
        return [data.recap(s) for s in data.sessions if s["student"] == user["name"]]
    return data.briefs([s for s in data.sessions if user["role"] == "owner" or s["tutor"] == user["name"]])


@app.get("/api/sessions/{session_id}")
def read_session(session_id: str, user: accounts.User):
    session = get_session(session_id, user)
    data = views.Data(user["org_id"])
    return data.recap(session, words=True) if user["role"] == "student" else data.full(session_id, user["role"] == "owner")


class Rerun(BaseModel):
    swap_speakers: bool = False
    chapter_id: str | None = None  # None keeps the chapter, "" removes it


@app.post("/api/sessions/{session_id}/rerun", status_code=202)
def rerun(session_id: str, body: Rerun, user: accounts.Staff, background: BackgroundTasks):
    session = get_session(session_id, user)
    if session["stage"] in ("transcribing", "analysing"):
        raise HTTPException(409, "This class is already being graded.")
    if body.chapter_id is not None:
        db.update_session(session_id, chapter_id=check_chapter(user, body.chapter_id))
    lines = session["transcript_json"]
    if body.swap_speakers and lines:
        db.update_session(session_id, transcript_json=swap_speakers(lines))
    db.update_session(session_id, stage="analysing" if lines else "transcribing", error=None)
    background.add_task(pipeline.run, session_id)


@app.delete("/api/sessions/{session_id}", status_code=204)
def delete_session(session_id: str, user: accounts.Staff):
    session = get_session(session_id, user)
    db.delete_session(session_id)
    if session["audio_url"]:
        (settings.data_dir / "audio" / session["audio_url"]).unlink(missing_ok=True)


@app.get("/api/sessions/{session_id}/audio")
def audio_file(session_id: str, user: accounts.User):
    name = get_session(session_id, user)["audio_url"]
    if not name:
        raise HTTPException(404, "This class has no recording.")
    return FileResponse(settings.data_dir / "audio" / name)


class Dispute(BaseModel):
    disputed: bool


@app.post("/api/concepts/{concept_id}/dispute", status_code=204)
def dispute(concept_id: str, body: Dispute, user: accounts.Staff):
    found = db.one(select(db.reports.c.session_id).join(db.concepts).where(db.concepts.c.id == concept_id))
    get_session(found and found["session_id"], user)
    db.set_disputed(concept_id, body.disputed)


DIST = BACKEND.parent / "frontend" / "dist"
if DIST.exists():
    app.mount("/assets", StaticFiles(directory=DIST / "assets"), name="assets")
    app.mount("/welcome", StaticFiles(directory=DIST / "welcome", html=True), name="welcome")

    @app.get("/", include_in_schema=False)
    def front(request: Request):
        """Visitors get the landing page. Anyone with a login gets the app."""
        page = "index.html" if accounts.COOKIE in request.cookies else "welcome/index.html"
        return FileResponse(DIST / page, headers={"Cache-Control": "no-store"})

    @app.get("/{path:path}", include_in_schema=False)
    def spa(path: str):
        if path.startswith("api/"):
            raise HTTPException(404, "Not found.")
        return FileResponse(DIST / "index.html")
