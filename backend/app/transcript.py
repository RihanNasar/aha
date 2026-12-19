"""Turn pasted text or speech-to-text output into utterances: {speaker, start, end, text}."""

import re
from statistics import median

WORDS_PER_SECOND = 2.5

TUTOR_LABELS = {"tutor", "teacher", "sir", "miss", "maam", "ma'am", "t"}
STUDENT_LABELS = {"student", "pupil", "s"}

STAMP = r"[\[(]?(?P<stamp>\d{1,2}:\d{2}(?::\d{2})?(?:\.\d+)?)[\])]?"
LABEL = r"(?P<label>[^\W\d_][^:\[\]()]{0,39}?)"
LINE_PATTERNS = [
    re.compile(rf"^\s*{STAMP}\s*[-–]?\s*{LABEL}\s*:\s*(?P<text>.+)$"),  # [00:12] Tutor: hi
    re.compile(rf"^\s*{LABEL}\s*{STAMP}\s*:\s*(?P<text>.+)$"),  # Tutor (00:12): hi
    re.compile(rf"^\s*{LABEL}\s*:\s*(?P<text>.+)$"),  # Tutor: hi
]

# "Okay" in the ways Kerala students say it. Never counted as understanding.
ACK_WORDS = {
    "ok", "okay", "k", "yes", "yeah", "yep", "ya", "yah", "ha", "haan", "hmm", "mm", "mhm", "right",
    "sure", "fine", "alright", "got", "it", "i", "understood", "understand", "clear", "sir", "miss",
    "teacher", "maam", "ma'am", "thank", "you", "thanks", "athe", "sheri", "shari", "manasilayi",
    "അതെ", "ശരി", "മനസ്സിലായി", "സാർ", "ടീച്ചർ", "ഓക്കേ", "ഓക്കെ",
}  # fmt: skip


class TranscriptError(ValueError):
    pass


def parse_stamp(stamp: str) -> float:
    seconds = 0.0
    for part in stamp.split(":"):
        seconds = seconds * 60 + float(part)
    return seconds


def words(text: str) -> list[str]:
    return [w for w in (t.strip(".,!?;:\"'“”‘’…-–—()") for t in text.lower().split()) if w]


def is_bare_ack(text: str) -> bool:
    tokens = words(text)
    return bool(tokens) and all(t in ACK_WORDS for t in tokens)


# "What is your question?" invites a question. It does not test anything.
INVITES = re.compile(r"\b(your|any|a) (questions?|doubts?)\b", re.I)


def is_hollow_check(text: str) -> bool:
    """"Clear?", "Okay, got it?", "See?": asks for an okay, not for understanding."""
    last = re.split(r"(?<=[.!?])\s+", text.strip())[-1]
    if INVITES.search(last):
        return True
    return last.endswith("?") and all(w in ACK_WORDS | {"see", "no", "any", "doubts"} for w in words(last))


def _role(label: str, tutor: str, student: str) -> str | None:
    key = label.strip().lower()
    if key in TUTOR_LABELS or (tutor and key in {tutor.lower(), tutor.lower().split()[0]}):
        return "tutor"
    if key in STUDENT_LABELS or (student and key in {student.lower(), student.lower().split()[0]}):
        return "student"
    return None


def parse_transcript(raw: str, tutor: str = "", student: str = "") -> tuple[list[dict], str]:
    """Return (utterances, timing). timing is 'stamped' or 'estimated'."""
    rows: list[dict] = []
    for number, line in enumerate(raw.splitlines(), 1):
        if not line.strip():
            continue
        match = next((m for p in LINE_PATTERNS if (m := p.match(line))), None)
        role = _role(match["label"], tutor, student) if match else None
        if role:
            stamp = match.groupdict().get("stamp")
            rows.append(
                {
                    "speaker": role,
                    "start": parse_stamp(stamp) if stamp else None,
                    "text": match["text"].strip(),
                }
            )
        elif match and match.groupdict().get("stamp"):
            raise TranscriptError(
                f"Line {number}: “{match['label'].strip()}” is neither the tutor nor the student. "
                "Label lines Tutor: and Student:, or use the names entered above."
            )
        elif rows:
            rows[-1]["text"] += " " + line.strip()  # wrapped line
        else:
            raise TranscriptError(
                f"Line {number} has no speaker. Start each turn with Tutor: or Student:."
            )
    speakers = {r["speaker"] for r in rows}
    if speakers != {"tutor", "student"}:
        missing = "student" if "tutor" in speakers else "tutor"
        raise TranscriptError(
            f"No {missing} lines found. The report needs both sides of the conversation."
            if rows
            else "The transcript is empty."
        )

    stamped = all(r["start"] is not None for r in rows)
    clock = 0.0
    for i, row in enumerate(rows):
        length = max(0.6, len(row["text"].split()) / WORDS_PER_SECOND)
        if not stamped:
            row["start"] = clock
        elif i and row["start"] < rows[i - 1]["start"]:
            raise TranscriptError(f"Timestamps go backwards at “{row['text'][:40]}”.")
        row["end"] = row["start"] + length
        if stamped and i + 1 < len(rows) and rows[i + 1]["start"] >= row["start"]:
            row["end"] = min(row["end"], rows[i + 1]["start"])
        row["start"], row["end"] = round(row["start"], 1), round(row["end"], 1)
        clock = row["end"] + 0.5
    return rows, "stamped" if stamped else "estimated"


def from_words(tokens: list[dict]) -> list[dict]:
    """Group diarised words {text, start, end, speaker} into turns and name the two roles.

    Teachers usually talk more, ask more and open the class. In a good class the student may
    talk more, so all three count. The report has a swap button for when that is wrong."""
    turns: list[dict] = []
    for t in tokens:
        last = turns[-1] if turns else None
        if last and last["speaker"] == t["speaker"] and t["start"] - last["end"] < 2.0:
            last["text"] += " " + t["text"]
            last["end"] = t["end"]
        else:
            turns.append(dict(t))
    talk: dict = {}
    for t in turns:
        talk[t["speaker"]] = talk.get(t["speaker"], 0) + t["end"] - t["start"]
    if len(talk) < 2:
        raise TranscriptError(
            "Only one voice was found in the recording. Check that both people are audible, "
            "or paste a transcript instead."
        )
    asked = {who: sum(t["text"].count("?") for t in turns if t["speaker"] == who) for who in talk}
    spoken, questions = sum(talk.values()) or 1, sum(asked.values()) or 1
    tutor = max(talk, key=lambda who: talk[who] / spoken + asked[who] / questions / 2 + (who == turns[0]["speaker"]) / 10)
    for t in turns:
        t["speaker"] = "tutor" if t["speaker"] == tutor else "student"
        t["start"], t["end"] = round(t["start"], 1), round(t["end"], 1)
    return turns


def swap_speakers(utterances: list[dict]) -> list[dict]:
    other = {"tutor": "student", "student": "tutor"}
    return [{**u, "speaker": other[u["speaker"]]} for u in utterances]


def engagement(utterances: list[dict], timing: str) -> dict:
    """Talk split, reply delay and reply quality, all counted in code."""
    talk = {"tutor": 0.0, "student": 0.0}
    delays, replies, bare = [], 0, 0
    for i, u in enumerate(utterances):
        talk[u["speaker"]] += u["end"] - u["start"]
        if u["speaker"] == "student":
            replies += 1
            bare += is_bare_ack(u["text"])
            before = utterances[i - 1] if i else None
            if before and before["speaker"] == "tutor" and before["text"].rstrip().endswith("?"):
                delays.append(max(0.0, u["start"] - before["end"]))
    return {
        "tutor_talk_s": round(talk["tutor"]),
        "student_talk_s": round(talk["student"]),
        "student_turns": replies,
        "bare_acks": bare,
        # A pasted transcript never says when a turn ended, so a delay would be made up.
        "median_delay_s": round(median(delays), 1) if delays and timing == "measured" else None,
        "timing": timing,
    }
