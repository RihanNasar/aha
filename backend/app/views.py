"""What each screen shows. Everything is worked out from stored findings when asked, so a finding
marked as wrong changes every grade at once."""

from sqlalchemy import select

from . import db, grading

SEVERITY = {"red": 0, "amber": 1, "insufficient": 2, "green": 3}


def rank(c: dict) -> tuple:
    return SEVERITY[c["status"]], c["comprehension_score"] or 0


class Data:
    """One read of the database, shared by the parts of a screen."""

    def __init__(self, org_id: str) -> None:
        self.sessions = db.rows(select(db.sessions).where(db.sessions.c.org_id == org_id).order_by(db.sessions.c.created_at.desc()))
        ids = [s["id"] for s in self.sessions]
        self.concepts = db.concepts_for(ids)
        quotes = db.evidence_for([c["id"] for found in self.concepts.values() for c in found])
        for found in self.concepts.values():
            for c in found:
                c["evidence"] = quotes[c["id"]]
        self.reports = {r["session_id"]: r for r in db.rows(select(db.reports))}
        self.chapters = {c["id"]: c for c in db.rows(select(db.chapters).where(db.chapters.c.org_id == org_id).order_by(db.chapters.c.created_at))}
        self.grades = {s["id"]: grading.teaching(self.concepts[s["id"]], self.topics(s)) for s in self.sessions}

    def topics(self, session: dict) -> dict[str, dict]:
        chapter = self.chapters.get(session["chapter_id"])
        return {t["id"]: t for t in chapter["topics"]} if chapter else {}

    def done(self, **match) -> list[dict]:
        """Graded classes, newest first."""
        return [s for s in self.sessions if s["stage"] == "done" and all(s[k] == v for k, v in match.items())]

    def latest(self, student: str, chapter_id: str | None = None) -> dict[str, dict]:
        found = [s for s in self.done(student=student) if chapter_id is None or s["chapter_id"] == chapter_id]
        return grading.latest_by_topic([(s, self.concepts[s["id"]]) for s in reversed(found)])

    def brief(self, s: dict) -> dict:
        concepts = self.concepts[s["id"]]
        worst = min((c for c in concepts if not c["disputed"]), key=rank, default=None)
        chapter = self.chapters.get(s["chapter_id"])
        scores = [c["comprehension_score"] for c in concepts if c["comprehension_score"] is not None and not c["disputed"]]
        return {
            **{k: s[k] for k in ("id", "tutor", "student", "subject", "stage", "error", "created_at", "chapter_id", "added_by")},
            "chapter": chapter["title"] if chapter else None,
            "teaching": self.grades[s["id"]] if s["stage"] == "done" else None,
            "understood": round(sum(scores) / len(scores)) if scores else None,
            "worst": {"name": worst["name"], "status": worst["status"]} if worst else None,
        }

    def briefs(self, sessions: list[dict] | None = None) -> list[dict]:
        return [self.brief(s) for s in (self.sessions if sessions is None else sessions)]

    def serious(self, s: dict) -> list[dict]:
        return [{**x, "session_id": s["id"]} for x in (self.reports[s["id"]]["tips"] or {}).get("serious") or []]

    def verdict(self, name: str, owner: bool) -> dict | None:
        mine = self.done(tutor=name)
        serious = [x for s in mine for x in self.serious(s)]
        return grading.verdict(grading.overall([self.grades[s["id"]] for s in mine]), serious, len(mine), owner)

    def full(self, session_id: str, owner: bool = True) -> dict:
        s = next(s for s in self.sessions if s["id"] == session_id)
        report = self.reports.get(session_id)
        topics = self.topics(s)
        concepts = []
        for c in self.concepts[session_id]:
            lines = {x["idea"]: x["line"] for x in c["covered"] or []}
            ideas = topics[c["topic"]]["ideas"] if c["topic"] in topics else []
            concepts.append({**c, "ideas": [{**i, "line": lines.get(i["id"])} for i in ideas], "differs": c["differs"] or []})
        return {
            **self.brief(s),
            "has_audio": bool(s["audio_url"]),
            "timing": s["timing"],
            "transcript": s["transcript_json"] or [],
            "engagement": report["engagement_json"] if report else None,
            "quotes_dropped": report["quotes_dropped"] if report else 0,
            "tips": (report or {}).get("tips") or {"went_well": None, "do_better": []},
            "verdict": grading.verdict(self.grades[session_id], self.serious(s), owner=owner) if s["stage"] == "done" else None,
            "concepts": concepts,
        }

    # What a student may see of a class: what went on, never a score or a grade.

    def recap(self, s: dict, words: bool = False) -> dict:
        chapter = self.chapters.get(s["chapter_id"])
        return {
            **{k: s[k] for k in ("id", "tutor", "student", "subject", "stage", "created_at", "chapter_id")},
            "chapter": chapter["title"] if chapter else None,
            "topics": [{"name": c["name"], "status": "amber" if c["status"] == "red" else c["status"]} for c in self.concepts[s["id"]] if not c["disputed"]],
            **({"transcript": s["transcript_json"] or [], "has_audio": bool(s["audio_url"])} if words else {}),
        }

    # Teacher

    def teacher(self, name: str, owner: bool = True) -> dict:
        classes = self.done(tutor=name)
        students = sorted({s["student"] for s in classes})
        tips = [
            {**tip, "session_id": s["id"], "student": s["student"], "created_at": s["created_at"], "said": (s["transcript_json"] or [])[tip["line"]]}
            for s in classes
            for tip in ((self.reports[s["id"]]["tips"] or {}).get("do_better") or [])
        ]
        praise = next(
            ({**t, "session_id": s["id"], "student": s["student"], "said": s["transcript_json"][t["line"]]}
             for s in classes if (t := (self.reports[s["id"]]["tips"] or {}).get("went_well"))),
            None,
        )  # fmt: skip
        return {
            "name": name,
            "grade": grading.overall([self.grades[s["id"]] for s in classes]),
            "verdict": self.verdict(name, owner),
            "tips": tips[:3],
            "went_well": praise,
            "reteach": self.reteach(students, tutor=name),
            "to_cover": self.to_cover(classes),
            "differs": [
                {**d, "session_id": s["id"], "student": s["student"], "concept": c["name"]}
                for s in classes
                for c in self.concepts[s["id"]]
                if not c["disputed"]
                for d in c["differs"] or []
            ],
            "sessions": self.briefs([s for s in self.sessions if s["tutor"] == name]),
        }

    def reteach(self, students: list[str], tutor: str | None = None) -> list[dict]:
        """Topics whose latest result did not land or is shaky, worst first."""
        by_id = {s["id"]: s for s in self.sessions}
        rows = []
        for student in students:
            for c in self.latest(student).values():
                s = by_id[c["session_id"]]
                if c["status"] in ("red", "amber") and (tutor is None or s["tutor"] == tutor):
                    rows.append(
                        {"id": c["id"], "name": c["name"], "status": c["status"], "comprehension_score": c["comprehension_score"],
                         "student": student, "tutor": s["tutor"], "session_id": s["id"], "created_at": s["created_at"]}
                    )  # fmt: skip
        return sorted(rows, key=rank)

    def to_cover(self, classes: list[dict]) -> list[dict]:
        """Key ideas of topics already taught to a student that no class with them has covered yet."""
        rows = []
        for student in sorted({s["student"] for s in classes}):
            met: dict[tuple, set] = {}
            for s in self.done(student=student):
                for c in self.concepts[s["id"]]:
                    if c["topic"] in self.topics(s) and not c["disputed"]:
                        met.setdefault((s["chapter_id"], c["topic"]), set()).update(x["idea"] for x in c["covered"] or [])
            mine = {(s["chapter_id"], c["topic"]) for s in classes if s["student"] == student for c in self.concepts[s["id"]]}
            for (chapter_id, topic_id), covered in met.items():
                if (chapter_id, topic_id) not in mine:
                    continue
                topic = next(t for t in self.chapters[chapter_id]["topics"] if t["id"] == topic_id)
                left = [i for i in topic["ideas"] if i["id"] not in covered]
                if left:
                    rows.append({"student": student, "chapter_id": chapter_id, "topic": topic["name"], "ideas": left})
        return rows

    # Student

    def student(self, name: str) -> dict:
        classes = self.done(student=name)
        groups = []
        for chapter_id in dict.fromkeys(s["chapter_id"] for s in classes):
            chapter = self.chapters.get(chapter_id)
            latest = self.latest(name, chapter_id) if chapter else {}
            if chapter:
                topics = [self._topic(t, latest.get(f"{chapter_id}:{t['id']}")) for t in chapter["topics"]]
            else:
                topics = []
                for c in grading.latest_by_topic([(s, self.concepts[s["id"]]) for s in reversed(classes) if not self.chapters.get(s["chapter_id"])]).values():
                    topics.append({"id": c["id"], "name": c["name"], "status": c["status"], "summary": c["summary"], "why": c["why"], "builds_on": [], "page": None, "ideas": []})
            groups.append({"id": chapter["id"] if chapter else None, "title": chapter["title"] if chapter else "Other topics from class", "topics": topics,
                           "pages": [{"n": p["n"], "pdf": p["pdf"]} for p in chapter["pages"]] if chapter else []})
        groups = [g for i, g in enumerate(groups) if g["id"] or i == next(j for j, x in enumerate(groups) if not x["id"])]
        # Chapters no class has touched yet can be studied too.
        for chapter in self.chapters.values():
            if chapter["stage"] == "done" and all(g["id"] != chapter["id"] for g in groups):
                pages = [{"n": p["n"], "pdf": p["pdf"]} for p in chapter["pages"]]
                groups.append({"id": chapter["id"], "title": chapter["title"], "topics": [self._topic(t, None) for t in chapter["topics"]], "pages": pages})
        return {"name": name, "chapters": groups}

    @staticmethod
    def _topic(t: dict, result: dict | None) -> dict:
        return {
            **{k: t[k] for k in ("id", "name", "summary", "why", "builds_on", "ideas")},
            "page": t["ideas"][0]["page"],
            "status": result["status"] if result else "untaught",
        }

    # Owner

    def overview(self) -> dict:
        classes = self.done()
        students = sorted({s["student"] for s in classes})
        teachers = []
        for name in sorted({s["tutor"] for s in classes}):
            mine = self.done(tutor=name)
            teachers.append(
                {"name": name, "classes": len(mine), "students": len({s["student"] for s in mine}),
                 "grade": grading.overall([self.grades[s["id"]] for s in mine]),
                 "understood": _mean([self.brief(s)["understood"] for s in mine]),
                 "verdict": self.verdict(name, True),
                 "differs": sum(len(c["differs"] or []) for s in mine for c in self.concepts[s["id"]] if not c["disputed"])}
            )  # fmt: skip
        learners = []
        for name in students:
            mine = self.done(student=name)
            latest = self.latest(name)
            learners.append(
                {"name": name, "classes": len(mine), "grade": grading.understanding(latest),
                 "revisit": sum(c["status"] in ("red", "amber") for c in latest.values()),
                 "did": self.did(mine)}
            )  # fmt: skip
        grids = []
        for chapter in self.chapters.values():
            taught = [n for n in students if any(s["chapter_id"] == chapter["id"] for s in self.done(student=n))]
            if not taught:
                continue
            results = {n: self.latest(n, chapter["id"]) for n in taught}
            grids.append(
                {"id": chapter["id"], "title": chapter["title"], "students": taught,
                 "topics": [
                     {"id": t["id"], "name": t["name"],
                      "cells": [self._cell(results[n].get(f"{chapter['id']}:{t['id']}")) for n in taught]}
                     for t in chapter["topics"]
                 ]}
            )  # fmt: skip
        loose = {n: grading.latest_by_topic([(s, self.concepts[s["id"]]) for s in reversed(self.done(student=n)) if s["chapter_id"] not in self.chapters]) for n in students}
        loose = {n: found for n, found in loose.items() if found}
        if loose:
            named = {key: c["name"] for found in loose.values() for key, c in found.items()}
            grids.append({"id": "other", "title": "Topics outside your chapters", "students": list(loose),
                          "topics": [{"id": k, "name": v, "cells": [self._cell(found.get(k)) for found in loose.values()]} for k, v in named.items()]})
        return {
            "classes": len(classes),
            "teaching": _mean([self.grades[s["id"]]["score"] for s in classes]),
            "understanding": _mean([x["grade"]["score"] for x in learners]),
            "teachers": sorted(teachers, key=lambda t: -(t["grade"]["score"] or 0)),
            "students": sorted(learners, key=lambda t: -(t["grade"]["score"] or 0)),
            "sessions": self.briefs(classes),
            "grids": grids,
            "reteach": self.reteach(students),
        }  # fmt: skip

    def did(self, classes: list[dict]) -> dict:
        """What a student did in class, counted from the quotes in the reports."""
        signals = [e["signal_type"] for s in classes for c in self.concepts[s["id"]] if not c["disputed"] for e in {e["line"]: e for e in c["evidence"] if e["speaker"] == "student"}.values()]
        count = lambda *kinds: sum(x in kinds for x in signals)  # noqa: E731
        return {"right": count("correct", "paraphrase"), "wrong": count("wrong"), "asked": count("question"), "okay": count("bare_ack")}

    @staticmethod
    def _cell(c: dict | None) -> dict | None:
        return c and {"status": c["status"], "score": c["comprehension_score"], "session_id": c["session_id"], "concept_id": c["id"]}


def _mean(values: list) -> int | None:
    known = [v for v in values if v is not None]
    return round(sum(known) / len(known)) if known else None
