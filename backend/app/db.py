"""Storage. Plain tables, the same on SQLite and on Supabase's Postgres."""

import uuid
from datetime import datetime, timezone

from sqlalchemy import JSON, Boolean, Column, Float, ForeignKey, Integer, MetaData, String, Table, Text
from sqlalchemy import create_engine, delete, event, insert, inspect, select, text, update

from .config import settings

meta = MetaData()


def _id():
    return Column("id", String(32), primary_key=True, default=lambda: uuid.uuid4().hex)


def _parent(table: str):
    name = table.rstrip("s") + "_id"
    return Column(name, ForeignKey(f"{table}.id", ondelete="CASCADE"), nullable=False, index=True)


sessions = Table(
    "sessions", meta, _id(),
    Column("tutor", String, nullable=False),
    Column("student", String, nullable=False, index=True),
    Column("subject", String, nullable=False, default=""),
    Column("audio_url", String),
    Column("transcript_json", JSON),
    Column("timing", String),  # measured | stamped | estimated
    Column("stage", String, nullable=False),  # transcribing | analysing | done | failed
    Column("chapter_id", String(32)),  # what the class is graded against
    Column("error", Text),
    Column("created_at", String, nullable=False),
    Column("org_id", String(32), index=True),
    Column("meeting_id", String(32)),  # the planned class this is the transcript of
    Column("added_by", String),  # name of whoever added it
)  # fmt: skip
reports = Table(
    "reports", meta, _id(), _parent("sessions"),
    Column("engagement_json", JSON, nullable=False),
    Column("quotes_dropped", Integer, nullable=False, default=0),
    Column("tips", JSON),  # {went_well, do_better}
    Column("created_at", String, nullable=False),
)  # fmt: skip
concepts = Table(
    "concepts", meta, _id(), _parent("reports"),
    Column("position", Integer, nullable=False),
    Column("name", String, nullable=False),
    Column("start_s", Float, nullable=False),
    Column("end_s", Float, nullable=False),
    Column("start_line", Integer, nullable=False),
    Column("end_line", Integer, nullable=False),
    Column("explanation_score", Integer),
    Column("comprehension_score", Integer),
    Column("confidence", String, nullable=False),
    Column("status", String, nullable=False),
    Column("finding", Text, nullable=False),
    Column("reteach_plan", JSON),
    Column("summary", Text, nullable=False),
    Column("why", Text, nullable=False),
    Column("why_line", Integer),
    Column("prerequisites", JSON, nullable=False),
    Column("disputed", Boolean, nullable=False, default=False),
    Column("example_line", Integer),  # where the tutor made it concrete
    Column("check_line", Integer),  # first real question the student answered
    Column("topic", String),  # topic id in the chapter
    Column("covered", JSON),  # [{idea, line}]
    Column("differs", JSON),  # [{line, quote, page, book_quote, note}]
)  # fmt: skip
evidence = Table(
    "evidence", meta, _id(), _parent("concepts"),
    Column("speaker", String, nullable=False),
    Column("quote", Text, nullable=False),
    Column("timestamp_s", Float, nullable=False),
    Column("line", Integer, nullable=False),
    Column("signal_type", String, nullable=False),
)  # fmt: skip
chapters = Table(
    "chapters", meta, _id(),
    Column("title", String, nullable=False),
    Column("subject", String, nullable=False, default=""),
    Column("filename", String, nullable=False),
    Column("file", String, nullable=False),  # name under data/chapters
    Column("pages", JSON, nullable=False),
    Column("topics", JSON, nullable=False, default=list),
    Column("stage", String, nullable=False),  # reading | done | failed
    Column("error", Text),
    Column("created_at", String, nullable=False),
    Column("org_id", String(32), index=True),
)  # fmt: skip
orgs = Table(
    "orgs", meta, _id(),
    Column("name", String, nullable=False),
    Column("created_at", String, nullable=False),
)  # fmt: skip
users = Table(
    "users", meta, _id(), _parent("orgs"),
    Column("role", String, nullable=False),  # owner | teacher | student
    Column("name", String, nullable=False),  # classes refer to people by name, unique per role in an institute
    Column("email", String, unique=True),  # empty until the person has joined
    Column("password", String),
    Column("invite", String, index=True),  # hash of the link's token
    Column("invite_expires", String),
    Column("created_at", String, nullable=False),
)  # fmt: skip
logins = Table(
    "logins", meta,
    Column("token", String, primary_key=True),  # hash of the cookie
    _parent("users"),
    Column("expires_at", String, nullable=False),
)  # fmt: skip
assignments = Table(
    "assignments", meta, _id(),
    Column("teacher_id", ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True),
    Column("student_id", ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True),
)  # fmt: skip
meetings = Table(
    "meetings", meta, _id(), _parent("orgs"),
    Column("teacher_id", ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True),
    Column("student_id", ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True),
    Column("chapter_id", String(32)),
    Column("starts_at", String, nullable=False),  # UTC
    Column("minutes", Integer, nullable=False),
    Column("link", String),
    Column("note", Text, nullable=False, default=""),
    Column("created_at", String, nullable=False),
)  # fmt: skip

settings.data_dir.mkdir(parents=True, exist_ok=True)
engine = create_engine(settings.database_url)

if engine.dialect.name == "sqlite":

    @event.listens_for(engine, "connect")
    def _foreign_keys(conn, _):
        conn.execute("PRAGMA foreign_keys=ON")


def now() -> str:
    return datetime.now(timezone.utc).isoformat(timespec="seconds")


def _add_missing_columns() -> None:
    """Databases from before chapters existed gain the new columns, which are all nullable."""
    have = inspect(engine)
    with engine.begin() as c:
        for table in meta.tables.values():
            names = {col["name"] for col in have.get_columns(table.name)}
            for col in table.columns:
                if col.name not in names:
                    kind = col.type.compile(engine.dialect)
                    c.execute(text(f'ALTER TABLE {table.name} ADD COLUMN "{col.name}" {kind}'))


def init() -> None:
    meta.create_all(engine)
    _add_missing_columns()
    # A restart kills background work, so say so instead of showing a spinner forever.
    with engine.begin() as c:
        c.execute(
            update(sessions)
            .where(sessions.c.stage.in_(["transcribing", "analysing"]))
            .values(stage="failed", error="The server restarted during processing. Run it again.")
        )
        c.execute(
            update(chapters)
            .where(chapters.c.stage == "reading")
            .values(stage="failed", error="The server restarted while reading this. Upload it again.")
        )


def rows(query) -> list[dict]:
    with engine.connect() as c:
        return [dict(r) for r in c.execute(query).mappings()]


def one(query) -> dict | None:
    return next(iter(rows(query)), None)


def create_session(**values) -> str:
    values = {"created_at": now(), **values}
    with engine.begin() as c:
        return c.execute(insert(sessions).values(**values)).inserted_primary_key[0]


def update_session(session_id: str, **values) -> None:
    with engine.begin() as c:
        c.execute(update(sessions).where(sessions.c.id == session_id).values(**values))


def delete_session(session_id: str) -> None:
    with engine.begin() as c:
        c.execute(delete(sessions).where(sessions.c.id == session_id))


def save_report(session_id: str, engagement: dict, concept_rows: list[dict], dropped: int, tips: dict) -> None:
    """Replace the session's report in one transaction."""
    with engine.begin() as c:
        c.execute(delete(reports).where(reports.c.session_id == session_id))
        report_id = c.execute(
            insert(reports).values(
                session_id=session_id, engagement_json=engagement, quotes_dropped=dropped, tips=tips, created_at=now()
            )
        ).inserted_primary_key[0]
        for position, concept in enumerate(concept_rows):
            values = {k: v for k, v in concept.items() if k != "evidence"}
            concept_id = c.execute(
                insert(concepts).values(report_id=report_id, position=position, **values)
            ).inserted_primary_key[0]
            c.execute(insert(evidence), [{"concept_id": concept_id, **e} for e in concept["evidence"]])
        c.execute(update(sessions).where(sessions.c.id == session_id).values(stage="done", error=None))


def concepts_for(session_ids: list[str]) -> dict[str, list[dict]]:
    grouped: dict[str, list[dict]] = {s: [] for s in session_ids}
    query = (
        select(concepts, reports.c.session_id)
        .join(reports)
        .where(reports.c.session_id.in_(session_ids))
        .order_by(concepts.c.position)
    )
    for row in rows(query):
        grouped[row["session_id"]].append(row)
    return grouped


def evidence_for(concept_ids: list[str]) -> dict[str, list[dict]]:
    grouped: dict[str, list[dict]] = {c: [] for c in concept_ids}
    for row in rows(select(evidence).where(evidence.c.concept_id.in_(concept_ids)).order_by(evidence.c.line)):
        grouped[row["concept_id"]].append(row)
    return grouped


def set_disputed(concept_id: str, disputed: bool) -> bool:
    with engine.begin() as c:
        return c.execute(update(concepts).where(concepts.c.id == concept_id).values(disputed=disputed)).rowcount > 0


def create_chapter(**values) -> str:
    with engine.begin() as c:
        return c.execute(insert(chapters).values(created_at=now(), **values)).inserted_primary_key[0]


def update_chapter(chapter_id: str, **values) -> None:
    with engine.begin() as c:
        c.execute(update(chapters).where(chapters.c.id == chapter_id).values(**values))


def delete_chapter(chapter_id: str) -> None:
    """Classes graded against it keep their reports, which then stand without the chapter."""
    with engine.begin() as c:
        c.execute(update(sessions).where(sessions.c.chapter_id == chapter_id).values(chapter_id=None))
        c.execute(update(meetings).where(meetings.c.chapter_id == chapter_id).values(chapter_id=None))
        c.execute(delete(chapters).where(chapters.c.id == chapter_id))


def get_chapter(chapter_id: str | None) -> dict | None:
    return one(select(chapters).where(chapters.c.id == chapter_id)) if chapter_id else None
