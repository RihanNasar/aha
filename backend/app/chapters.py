"""Chapters: reading a PDF, and checking its outline against the pages it came from."""

import re
from typing import IO

import pypdf

MAX_PAGES = 120


class ChapterError(ValueError):
    pass


def read_pdf(file: IO[bytes]) -> list[dict]:
    """Pages as {n, pdf, text}. n is the number printed in the book when the PDF knows it."""
    try:
        reader = pypdf.PdfReader(file)
        texts = [(p.extract_text() or "").strip() for p in reader.pages]
        labels = list(reader.page_labels)
    except Exception as e:
        raise ChapterError("This file could not be read as a PDF.") from e
    if not any(texts):
        raise ChapterError("This PDF has no readable text. It may be a scan.")
    if len(texts) > MAX_PAGES:
        raise ChapterError(f"This PDF has {len(texts)} pages. Upload one chapter at a time, up to {MAX_PAGES} pages.")
    printed = len(labels) == len(texts) == len(set(labels)) and all(x.isdigit() for x in labels)
    return [{"n": int(labels[i]) if printed else i + 1, "pdf": i + 1, "text": t} for i, t in enumerate(texts)]


def _letters(text: str) -> str:
    """PDF text has odd line breaks and spacing, so only letters and digits are compared."""
    return re.sub(r"[^\w]|_", "", text.lower())


def on_page(quote: str, claimed: int, pages: list[dict]) -> int | None:
    """Number of the page that really has the quote, trying the claimed one first."""
    needle = _letters(quote)
    if len(needle) < 12:
        return None
    for p in sorted(pages, key=lambda p: abs(p["n"] - claimed)):
        if needle in _letters(p["text"]):
            return p["n"]
    return None


def check_outline(outline, pages: list[dict]) -> list[dict]:
    """Keep ideas whose quote is in the chapter, give everything an id, and drop empty topics."""
    kept = []
    for number, t in enumerate(outline.topics, 1):
        ideas = []
        for idea in t.ideas:
            page = on_page(idea.quote, idea.page, pages)
            if page is not None:
                ideas.append({"text": idea.text.strip(), "page": page, "quote": " ".join(idea.quote.split())})
        if ideas:
            kept.append((number, t, ideas))
    ids = {number: str(i) for i, (number, _, _) in enumerate(kept, 1)}
    return [
        {
            "id": ids[number],
            "name": t.name.strip(),
            "summary": t.summary.strip(),
            "why": t.why.strip(),
            "ideas": [{"id": f"{ids[number]}.{j}", **idea} for j, idea in enumerate(ideas, 1)],
            "builds_on": [ids[b] for b in sorted(set(t.builds_on)) if b in ids and b < number],
        }
        for number, t, ideas in kept
    ]
