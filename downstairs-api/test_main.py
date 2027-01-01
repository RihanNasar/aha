import json

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent / "src"))
import main  # noqa: E402
from fastapi.testclient import TestClient

c = TestClient(main.app)
H = {"origin": main.ORIGINS[0]}
main.KEY = "test"
q = {"ask": "Which?", "options": ["a", "b", "c"], "replies": ["x", "y", "z"]}
ROOM = {"open": ["one", "two"], "questions": [q, q, q], "thing_take": "You take it.", "thing_name": "the torch", "child_asks": "Is it me?",
        "you_answer": "It isn't.", "child_doubts": ["But one.", "But two."], "vent": "Say it.", "morning": "Light.", "letter": "I kept the torch for you."}


def fake(shape, value):
    async def call(key, body):
        return {"choices": [{"message": {"content": "```json\n" + json.dumps(value) + "\n```"}}]}
    main.call_model = call


def test_room():
    fake(main.Room, ROOM)
    r = c.post("/v1/room", json={"age": "25", "choices": [["q", "a"]]}, headers=H)
    assert r.status_code == 200 and len(r.json()["questions"]) == 3


def test_bad_model_output_is_refused():
    fake(main.Room, {**ROOM, "questions": [{**q, "replies": ["x"]}] * 3})
    assert c.post("/v1/room", json={}, headers=H).status_code == 502


def test_guards():
    assert c.post("/v1/room", json={}, headers={"origin": "https://example.com"}).status_code == 403
    assert c.post("/v1/nope", json={}, headers=H).status_code == 422
    assert c.post("/v1/room", json={"typed": [["a", "x" * 2000]]}, headers=H).status_code == 422
    main.recent.clear()
    fake(main.Child, {"lines": ["a b c", "d e f"]})
    codes = [c.post("/v1/child", json={}, headers=H).status_code for _ in range(main.PER_MINUTE + 1)]
    assert codes[-1] == 429 and codes[0] == 200


def test_reply_never_repeats_what_was_said_to_them():
    typed = [["What did somebody say to you", "you are too much"]]
    assert main.throws_it_back("You are still too much for the hall.", typed)
    assert not main.throws_it_back("That sentence has been in the wallpaper a long time.", typed)
    main.recent.clear()
    fake(main.Reply, {"line": "You were too much for this room."})
    assert c.post("/v1/reply", json={"typed": typed}, headers=H).status_code == 502
