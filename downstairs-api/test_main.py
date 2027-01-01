import json

import main
from fastapi.testclient import TestClient

c = TestClient(main.app)
H = {"origin": main.ORIGINS[0]}
main.KEY = "test"
q = {"ask": "Which?", "options": ["a", "b", "c"], "replies": ["x", "y", "z"]}
ROOM = {"open": ["one", "two"], "questions": [q, q, q], "thing_take": "You take it.", "thing_name": "the torch", "child_asks": "Is it me?",
        "you_answer": "It isn't.", "child_doubts": ["But one.", "But two."], "vent": "Say it.", "morning": "Light.", "letter": "I kept the torch for you."}


def fake(shape, value):
    async def post(self, url, **kw):
        class R:
            def raise_for_status(self): pass
            def json(self): return {"choices": [{"message": {"content": "```json\n" + json.dumps(value) + "\n```"}}]}
        return R()
    main.httpx.AsyncClient.post = post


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
