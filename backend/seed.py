"""Load a chapter and the demo classes taught from it, and grade them for real.

    uv run python seed.py path/to/chapter.pdf

Anything already loaded is left alone, so it is safe to run again. The demo goes to the first institute that
signed up, or to the first one that signs up later."""

import asyncio
import shutil
import sys
import uuid
from datetime import datetime, timedelta, timezone
from pathlib import Path

from app import accounts, chapters, db, pipeline
from app.config import BACKEND, settings
from app.transcript import parse_transcript
from demo import SESSIONS


async def load_chapter(path: Path) -> str:
    found = db.one(db.select(db.chapters).where(db.chapters.c.filename == path.name, db.chapters.c.stage == "done"))
    if found:
        return found["id"]
    with path.open("rb") as f:
        pages = chapters.read_pdf(f)
    folder = settings.data_dir / "chapters"
    folder.mkdir(parents=True, exist_ok=True)
    name = f"{uuid.uuid4().hex}.pdf"
    shutil.copyfile(path, folder / name)
    chapter_id = db.create_chapter(title=path.stem, filename=path.name, file=name, pages=pages, topics=[], stage="reading")
    print(f"Reading {path.name}...")
    await pipeline.read_chapter(chapter_id)
    chapter = db.get_chapter(chapter_id)
    if chapter["stage"] != "done":
        sys.exit(chapter["error"])
    for t in chapter["topics"]:
        print(f"  {t['id']} {t['name']} ({len(t['ideas'])} key ideas)")
    return chapter_id


async def main(path: Path) -> None:
    db.init()
    chapter_id = await load_chapter(path)
    loaded = [s["transcript_json"] for s in db.rows(db.select(db.sessions))]
    ids = []
    for d in SESSIONS:
        lines, timing = parse_transcript((BACKEND / "demo" / d["file"]).read_text(encoding="utf-8"))
        if lines in loaded:
            continue
        when = datetime.now(timezone.utc) - timedelta(days=d["days_ago"])
        ids.append(
            db.create_session(
                tutor=d["tutor"], student=d["student"], subject=d["subject"], chapter_id=chapter_id, transcript_json=lines,
                timing=timing, stage="analysing", created_at=when.isoformat(timespec="seconds"),
            )
        )  # fmt: skip
    print(f"Grading {len(ids)} demo class(es)...")
    await asyncio.gather(*(pipeline.run(i) for i in ids))
    if org := db.one(db.select(db.orgs).order_by(db.orgs.c.created_at)):
        accounts.adopt(org["id"])
    concepts = db.concepts_for(ids)
    for i in ids:
        s = db.one(db.select(db.sessions).where(db.sessions.c.id == i))
        print(f"{s['tutor']} with {s['student']}: {s['stage']} {s['error'] or ''}")
        for c in concepts[i]:
            wrong = f", {len(c['differs'])} differs from the book" if c["differs"] else ""
            print(f"  {c['status']:12} {c['explanation_score']}/{c['comprehension_score']} topic {c['topic']} {c['name']}: {len(c['covered'] or [])} ideas{wrong}")


if __name__ == "__main__":
    if len(sys.argv) != 2 or not Path(sys.argv[1]).is_file():
        sys.exit(__doc__)
    asyncio.run(main(Path(sys.argv[1])))
