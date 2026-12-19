import asyncio
import importlib
import logging

from . import chapters, db, scoring, stt
from .config import settings
from .transcript import TranscriptError, engagement

log = logging.getLogger("tracker")


async def load_llm():
    """The LLM libraries take ten seconds or more to import on a slow laptop. Loading them in a
    thread lets the dashboard open at once."""
    return await asyncio.to_thread(importlib.import_module, "app.llm")


def explain(e: Exception, wanted: str) -> str:
    code = getattr(e, "status_code", None)
    if code in (401, 403):
        return "The analysis service rejected the key. Check MANTHAN_API_KEY in backend/.env and restart."
    if code in (402, 429):
        return "The analysis service says the usage limit is reached. Wait a little, then try again."
    return f"The analysis service did not return {wanted}. Try again."


async def run(session_id: str) -> None:
    """Transcribe if needed, analyse, check, store. Failures land on the session for the user to see."""
    session = db.one(db.select(db.sessions).where(db.sessions.c.id == session_id))
    if not session:
        return
    try:
        lines, timing = session["transcript_json"], session["timing"]
        if not lines:
            db.update_session(session_id, stage="transcribing", error=None)
            lines, timing = await stt.transcribe(settings.data_dir / "audio" / session["audio_url"]), "measured"
            db.update_session(session_id, transcript_json=lines, timing=timing)
        db.update_session(session_id, stage="analysing", error=None)
        llm = await load_llm()
        chapter = db.get_chapter(session["chapter_id"])
        report, differs = await asyncio.gather(llm.analyse(lines, session["subject"], chapter), llm.check_facts(lines, chapter))
        concepts, dropped = scoring.check_report(report, lines, chapter)
        dropped += scoring.add_differences(concepts, differs, lines, chapter)
        if not concepts:
            raise TranscriptError("No concept in this session could be backed by a quote from the transcript.")
        db.save_report(session_id, engagement(lines, timing), concepts, dropped, scoring.check_tips(report, lines, concepts))
    except (TranscriptError, stt.SttError) as e:
        db.update_session(session_id, stage="failed", error=str(e))
    except Exception as e:
        log.exception("analysis failed for %s", session_id)
        db.update_session(session_id, stage="failed", error=explain(e, "a usable report"))


async def read_chapter(chapter_id: str) -> None:
    """Work out the topics and key ideas of an uploaded chapter."""
    chapter = db.get_chapter(chapter_id)
    if not chapter:
        return
    try:
        llm = await load_llm()
        outline = await llm.outline(chapter)
        topics = chapters.check_outline(outline, chapter["pages"])
        if not topics:
            db.update_chapter(chapter_id, stage="failed", error="No topics could be found in this PDF.")
            return
        title = outline.title.strip() or chapter["title"]
        db.update_chapter(chapter_id, title=title, subject=outline.subject.strip(), topics=topics, stage="done", error=None)
    except Exception as e:
        log.exception("reading chapter failed for %s", chapter_id)
        db.update_chapter(chapter_id, stage="failed", error=explain(e, "an outline"))
