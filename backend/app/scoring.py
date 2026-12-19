"""The trust layer. Takes the LLM's report and keeps only what the transcript supports."""

import re
import unicodedata

from .chapters import on_page
from .schemas import ConceptReport, Covered, Differs, SessionReport, Tip
from .transcript import is_bare_ack, is_hollow_check

GREEN, AMBER = 70, 40
STRONG_POSITIVE = {"paraphrase", "correct"}
# Signals that say something about understanding. bare_ack is deliberately absent.
# When one quote carries two signals ("Umm... 3?" is hesitant and wrong), the telling one is kept.
PRIORITY = ["wrong", "correct", "paraphrase", "question", "hesitation", "bare_ack",
            "unclear_explanation", "example_given", "check_for_understanding", "clear_explanation"]
INFORMATIVE = STRONG_POSITIVE | {"wrong", "hesitation", "question"}
TUTOR_SIGNALS = {"clear_explanation", "unclear_explanation", "example_given", "check_for_understanding"}


def normalise(text: str) -> str:
    text = unicodedata.normalize("NFKC", text).lower()
    text = text.translate(str.maketrans({"’": "'", "‘": "'", "“": '"', "”": '"', "–": "-", "—": "-"}))
    return re.sub(r"\s+", " ", text).strip(" \"'.…")


def find_quote(quote: str, speaker: str, claimed: int, first: int, last: int, lines: list[dict]) -> int | None:
    """Index of the line that really contains the quote, spoken by that speaker, or None.

    Only lines inside the concept count, and the line the model named is tried first."""
    needle = normalise(quote)
    if not needle:
        return None
    pattern = re.compile(rf"(?<!\w){re.escape(needle)}(?!\w)")
    for i in sorted(range(first, last + 1), key=lambda i: abs(i - claimed)):
        if lines[i]["speaker"] == speaker and pattern.search(normalise(lines[i]["text"])):
            return i
    return None


def status_for(comprehension: int | None) -> str:
    if comprehension is None:
        return "insufficient"
    if comprehension >= GREEN:
        return "green"
    return "amber" if comprehension >= AMBER else "red"


def confidence_for(signals: list[str], claimed: str) -> str:
    """Counted from the checked student quotes. The model sometimes says "low" beside two clear
    wrong answers, which would hide a concept that needs re-teaching."""
    strong = [s for s in signals if s in STRONG_POSITIVE or s == "wrong"]
    if not strong:
        return "medium" if claimed != "low" and INFORMATIVE & set(signals) else "low"
    agree = len({s == "wrong" for s in strong}) == 1
    return "high" if len(strong) > 1 and agree else "medium"


def against_chapter(c: ConceptReport, taught: list[Covered], lines: list[dict], chapter: dict | None) -> dict:
    """Match the concept to a chapter topic, with the topic's key ideas that were taught anywhere in the class."""
    topic = next((t for t in (chapter or {}).get("topics", []) if t["id"] == c.topic), None)
    if not topic:
        return {"topic": None, "covered": None, "differs": []}
    covered: dict[str, int] = {}
    ids = {i["id"] for i in topic["ideas"]}
    for x in taught:
        if x.idea in ids and 0 <= x.line < len(lines) and not is_bare_ack(lines[x.line]["text"]):
            covered.setdefault(x.idea, x.line)
    return {"topic": topic["id"], "covered": [{"idea": i, "line": n} for i, n in sorted(covered.items())], "differs": []}


def add_differences(concepts: list[dict], differs: list[Differs], lines: list[dict], chapter: dict | None) -> int:
    """Attach contradictions to the concept they happened in. Return how many had a quote that is not real."""
    dropped = 0
    for d in differs if chapter and concepts else []:
        line = find_quote(d.quote, "tutor", d.line, 0, len(lines) - 1, lines)
        page = on_page(d.book_quote, d.page, chapter["pages"])
        if line is None or page is None:
            dropped += 1
            continue

        def far(c: dict, line: int = line) -> tuple:
            """Lines between the concept and the remark, then the tightest concept around it."""
            return max(c["start_line"] - line, line - c["end_line"], 0), c["end_line"] - c["start_line"]

        home = min(concepts, key=far)["differs"]
        if all(x["line"] != line for x in home):
            home.append({"line": line, "quote": d.quote.strip(), "page": page, "book_quote": " ".join(d.book_quote.split()), "note": d.note.strip()})
    return dropped


def check_tips(report: SessionReport, lines: list[dict], concepts: list[dict] = ()) -> dict:
    def row(tip: Tip | None) -> dict | None:
        if tip and 0 <= tip.line < len(lines) and lines[tip.line]["speaker"] == "tutor":
            return {"text": tip.text.strip(), "line": tip.line}
        return None

    # A textbook mistake is already shown as one. It is not the same as making something up.
    mistakes = {d["line"] for c in concepts for d in c["differs"]}
    serious = []
    for s in report.serious[:5]:
        i = find_quote(s.quote, "tutor", s.line, 0, len(lines) - 1, lines)
        if i is not None and not (s.kind == "made_up" and i in mistakes):
            serious.append({"kind": s.kind, "line": i, "quote": s.quote.strip(), "note": s.note.strip()})
    tips = {"went_well": row(report.went_well), "do_better": [t for t in map(row, report.do_better[:3]) if t]}
    return {**tips, "serious": serious}


def asked_at(lines: list[dict], first: int, last: int) -> int | None:
    """First real question to the student that got more than an "okay". Counted, not judged by the model."""
    for i in range(first, min(last, len(lines) - 2) + 1):
        question, reply = lines[i], lines[i + 1]
        if question["speaker"] != "tutor" or reply["speaker"] != "student":
            continue
        if "?" in question["text"] and not is_hollow_check(question["text"]) and not is_bare_ack(reply["text"]):
            return i
    return None


def check_concept(
    c: ConceptReport, lines: list[dict], chapter: dict | None = None, taught: list[Covered] = ()
) -> tuple[dict, int]:
    """Return (concept row, number of quotes dropped)."""
    last_line = len(lines) - 1
    first = min(max(c.start_line, 0), last_line)
    last = min(max(c.end_line, first), last_line)

    found: dict[tuple, dict] = {}
    dropped = 0
    for e in c.evidence:
        i = find_quote(e.quote, e.speaker, e.line, first, last, lines)
        if i is None or (e.signal in TUTOR_SIGNALS) != (e.speaker == "tutor"):
            dropped += 1
            continue
        signal = e.signal
        if signal == "check_for_understanding" and is_hollow_check(e.quote):
            continue
        if e.speaker == "student" and signal in STRONG_POSITIVE and is_bare_ack(lines[i]["text"]):
            # "Yes, got it" is no answer, but a correct "yes" to a real question can't be told
            # apart here, so it is held to the same rule.
            signal = "bare_ack"
        key = (i, normalise(e.quote))
        if key in found and PRIORITY.index(found[key]["signal_type"]) <= PRIORITY.index(signal):
            continue
        found[key] = {
            "speaker": e.speaker,
            "quote": e.quote.strip(),
            "timestamp_s": lines[i]["start"],
            "line": i,
            "signal_type": signal,
        }
    evidence = sorted(found.values(), key=lambda e: e["line"])

    student = [e["signal_type"] for e in evidence if e["speaker"] == "student"]
    confidence = confidence_for(student, c.confidence)
    explanation = c.explanation_score if any(e["speaker"] == "tutor" for e in evidence) else None
    comprehension: int | None = c.comprehension_score
    if confidence == "low":
        comprehension = None
    elif not STRONG_POSITIVE & set(student):
        comprehension = min(comprehension, GREEN - 1)  # no demonstration, no green

    status = status_for(comprehension)
    why_line = c.why_line if c.why_line is not None and 0 <= c.why_line <= last_line else None
    return {
        "name": c.name.strip(),
        "start_s": lines[first]["start"],
        "end_s": lines[last]["end"],
        "start_line": first,
        "end_line": last,
        "explanation_score": explanation,
        "comprehension_score": comprehension,
        "confidence": confidence,
        "status": status,
        "finding": c.finding.strip(),
        "reteach_plan": None if status == "green" or not c.reteach_plan else c.reteach_plan.model_dump(),
        "summary": c.summary.strip(),
        "why": c.why.strip(),
        "why_line": why_line,
        "prerequisites": c.prerequisites,
        "evidence": evidence,
        "example_line": c.example_line if c.example_line in range(first, last + 1) and lines[c.example_line]["speaker"] == "tutor" else None,
        "check_line": asked_at(lines, first, last),
        **against_chapter(c, taught, lines, chapter),
    }, dropped


def check_report(report: SessionReport, lines: list[dict], chapter: dict | None = None) -> tuple[list[dict], int]:
    concepts, dropped, names = [], 0, set()
    titles = {t["id"]: t["name"] for t in (chapter or {}).get("topics", [])}
    for c in report.concepts:
        row, n = check_concept(c, lines, chapter, report.taught)
        dropped += n
        # The chapter's own name is used, so the same topic lines up across classes and students.
        title = titles.get(row["topic"])
        if title and title.lower() not in names:
            row["name"] = title
        if row["evidence"] and row["name"].lower() not in names:
            names.add(row["name"].lower())
            concepts.append(row)
    concepts.sort(key=lambda c: c["start_line"])

    # Prerequisites may only name other concepts here, and may not form a loop.
    by_name = {c["name"].lower(): c["name"] for c in concepts}
    graph: dict[str, list[str]] = {c["name"]: [] for c in concepts}

    def reaches(a: str, b: str) -> bool:
        return a == b or any(reaches(p, b) for p in graph[a])

    for c in concepts:
        for p in c["prerequisites"]:
            real = by_name.get(p.strip().lower())
            if real and real not in graph[c["name"]] and not reaches(real, c["name"]):
                graph[c["name"]].append(real)
        c["prerequisites"] = graph[c["name"]]
    return concepts, dropped
