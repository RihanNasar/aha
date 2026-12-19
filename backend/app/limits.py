"""Limits for visitors from the internet, so a stranger cannot run up the bill for grading and speech.

They apply only to requests from the internet. Cloudflare and Railway each name the visitor's address in their own
header, and only the one we run behind can be trusted."""

import os
import re
import time
from collections import deque

from starlette.requests import Request
from starlette.responses import JSONResponse

HOUR, DAY = 3600, 86400
VISITOR = "x-real-ip" if os.getenv("RAILWAY_ENVIRONMENT_ID") else "cf-connecting-ip"
# (what it covers, per visitor, per everyone, in this many seconds)
RULES = [
    (re.compile(r"/api/signup$"), 10, 50, HOUR),
    (re.compile(r"/api/login$|/api/invites/"), 60, 600, HOUR),
    (re.compile(r"/api/speak$|/api/students/[^/]+/ask$"), 200, 2000, DAY),
    (re.compile(r"/api/sessions$|/api/sessions/[^/]+/rerun$|/api/chapters$|/api/chapters/[^/]+/retry$"), 40, 200, DAY),
]
_seen: dict[tuple, deque] = {}


def allowed(path: str, visitor: str, now: float | None = None) -> bool:
    now = time.time() if now is None else now
    for i, (pattern, each, everyone, window) in enumerate(RULES):
        if not pattern.search(path):
            continue
        counts = [(_seen.setdefault((i, who), deque()), most) for who, most in ((visitor, each), (None, everyone))]
        for times, _ in counts:
            while times and now - times[0] >= window:
                times.popleft()
        if any(len(times) >= most for times, most in counts):
            return False
        for times, _ in counts:
            times.append(now)
        return True
    return True


async def limit(request: Request, call_next):
    visitor = request.headers.get(VISITOR)
    if visitor and request.method == "POST" and not allowed(request.url.path, visitor):
        return JSONResponse({"detail": "That is a lot of requests from here. Try again later."}, 429)
    return await call_next(request)
