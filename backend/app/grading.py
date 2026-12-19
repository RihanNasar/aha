"""Grades. Plain arithmetic over checked findings, so any grade can be explained by its parts."""

from statistics import mean

# What a teaching grade is made of. Parts that cannot be known are left out and the rest share the weight.
WEIGHTS = {"clarity": 30, "coverage": 30, "checking": 20, "examples": 10, "accuracy": 10}
ASKED = {"check_for_understanding", "correct", "wrong"}
LETTERS = [(85, "A"), (70, "B"), (55, "C"), (0, "D")]


def letter(score: float | None) -> str | None:
    return None if score is None else next(name for floor, name in LETTERS if score >= floor)


def _mean(values) -> float | None:
    values = [v for v in values if v is not None]
    return mean(values) if values else None


def _share(flags: list[bool]) -> float | None:
    return 100 * sum(flags) / len(flags) if flags else None


def combine(parts: dict) -> dict:
    known = {k: v for k, v in parts.items() if v is not None}
    weight = sum(WEIGHTS[k] for k in known)
    # Coverage or tidy examples alone do not make a grade: there must be an explanation to judge.
    score = round(sum(v * WEIGHTS[k] for k, v in known.items()) / weight) if "clarity" in known else None
    return {"score": score, "letter": letter(score), "parts": {k: None if v is None else round(v) for k, v in parts.items()}}


def teaching(concepts: list[dict], topics: dict[str, dict]) -> dict:
    """Grade for one class. Each concept needs its `evidence`. `topics` is the chapter's, by id."""
    used = [c for c in concepts if not c["disputed"]]
    in_book = [c for c in used if c["topic"] in topics]
    # Counted per topic, so a topic that came up twice in a class is not expected twice.
    ideas = sum(len(topics[t]["ideas"]) for t in {c["topic"] for c in in_book})
    covered = len({x["idea"] for c in in_book for x in c["covered"] or []})
    signals = [{e["signal_type"] for e in c["evidence"]} for c in used]
    return combine(
        {
            "clarity": _mean(c["explanation_score"] for c in used),
            "coverage": 100 * covered / ideas if ideas else None,
            # Transcripts without punctuation have no question marks, so quoted evidence counts as well.
            "checking": _share([c["check_line"] is not None or bool(s & ASKED) for c, s in zip(used, signals)]),
            "examples": _share([c["example_line"] is not None or "example_given" in s for c, s in zip(used, signals)]),
            "accuracy": _share([not c["differs"] for c in used if c in in_book or c["differs"]]),
        }
    )


def overall(classes: list[dict]) -> dict:
    """A teacher's grade: the average of their classes, part by part."""
    parts = {k: _mean(c["parts"][k] for c in classes) for k in WEIGHTS}
    score = _mean(c["score"] for c in classes)
    score = None if score is None else round(score)
    return {"score": score, "letter": letter(score), "parts": {k: None if v is None else round(v) for k, v in parts.items()}}


PART_NAMES = {
    "clarity": "clear explanation", "coverage": "covering the chapter", "checking": "checking understanding",
    "examples": "using examples", "accuracy": "agreeing with the book",
}  # fmt: skip
ENOUGH = 3  # classes before anyone's job is mentioned


def verdict(grade: dict, serious: list[dict], classes: int | None = None, owner: bool = True) -> dict | None:
    """The grade in a few blunt words. `classes` is how many it rests on, or None for a single class report.

    Letting someone go is only ever raised with the owner, and only after several poor classes."""
    score = grade["score"]
    if score is None:
        return None
    rude = any(s["kind"] == "rude" for s in serious)
    if score >= 85:
        label, tone = "Excellent", "good"
    elif score >= 70:
        label, tone = "Good", "good"
    elif score >= 55:
        label, tone = "Alright, can do better", "fair"
    elif score >= 40:
        label, tone = "Needs to improve", "fair"
    elif not owner:
        label, tone = "A lot of room to improve", "poor"
    elif classes is None:
        label, tone = "Poor class", "poor"
    elif classes >= ENOUGH:
        label, tone = "Consider letting them go", "poor"
    else:
        label, tone = "Poor start, speak to them now", "poor"
    if serious and tone == "good":
        label, tone = ("Good teaching, but watch the tone" if rude else "Good, but made something up"), "fair"

    known = sorted((v, k) for k, v in grade["parts"].items() if v is not None)
    words = []
    if known and known[0][0] < 85:
        words.append(f"Weakest at {PART_NAMES[known[0][1]]} ({known[0][0]}).")
    if len(known) > 1 and known[-1][0] >= 70:
        words.append(f"Best at {PART_NAMES[known[-1][1]]} ({known[-1][0]}).")
    if classes is not None and classes < ENOUGH:
        words.append(f"Based on only {classes} {'class' if classes == 1 else 'classes'}, so it may change.")
    return {"label": label, "tone": tone, "text": " ".join(words), "serious": serious}


def latest_by_topic(classes: list[tuple[dict, list[dict]]]) -> dict[str, dict]:
    """The newest real result for each topic a student met. `classes` is (session, concepts), oldest first.

    A later class where nothing was shown does not wipe out an earlier result."""
    latest: dict[str, dict] = {}
    for session, concepts in classes:
        for c in concepts:
            if c["disputed"]:
                continue
            key = f"{session['chapter_id']}:{c['topic']}" if c["topic"] and session["chapter_id"] else c["name"].lower()
            new, old = c["comprehension_score"], latest.get(key)
            if old and old["comprehension_score"] is not None:
                same_class = old["session_id"] == session["id"]
                # Twice in one class: keep the harder result, so nothing to revisit is hidden.
                if new is None or (same_class and new >= old["comprehension_score"]):
                    continue
            latest[key] = {**c, "session_id": session["id"]}
    return latest


def understanding(latest: dict[str, dict]) -> dict:
    """A student's grade: the average over topics of the latest thing they showed."""
    shown = [c["comprehension_score"] for c in latest.values() if c["comprehension_score"] is not None]
    score = round(mean(shown)) if shown else None
    return {"score": score, "letter": letter(score), "shown": len(shown), "topics": len(latest)}
