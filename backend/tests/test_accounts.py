"""Two institutes, every role, and what each of them must not reach."""

import pytest
from fastapi.testclient import TestClient

from app import accounts, db, pipeline
from app.main import app

PASSWORD = "test-only-password"
TALK = "Teacher: Why does a key keep its shape?\nStudent: Because its particles stay in their places."


@pytest.fixture(autouse=True)
def world(monkeypatch):
    db.init()
    with db.engine.begin() as c:
        for table in reversed(db.meta.sorted_tables):
            c.execute(db.delete(table))

    async def nothing(_):
        return None

    monkeypatch.setattr(pipeline, "run", nothing)
    accounts._failed.clear()


def sign_up(email="owner@a.test", institute="A"):
    web = TestClient(app)
    assert web.post("/api/signup", json={"institute": institute, "name": "Olive", "email": email, "password": PASSWORD}).status_code == 201
    return web


def add(owner, role, name, **more):
    """Adds a person, joins as them, and returns (their browser, their id)."""
    made = owner.post("/api/team", json={"role": role, "name": name, **more}).json()
    web = TestClient(app)
    assert web.post(f"/api/invites/{made['token']}", json={"email": f"{name}{made['id'][:6]}@a.test", "password": PASSWORD}).status_code == 204
    return web, made["id"]


def school():
    owner = sign_up()
    teacher, tid = add(owner, "teacher", "Tara")
    student, sid = add(owner, "student", "Sam", teachers=[tid])
    return owner, teacher, student, tid, sid


def finish(session_id):
    """Stores a small report, as grading would."""
    concept = {
        "name": "Solids", "start_s": 0, "end_s": 9, "start_line": 0, "end_line": 1, "explanation_score": 50, "comprehension_score": 20,
        "confidence": "high", "status": "red", "finding": "f", "reteach_plan": None, "summary": "s", "why": "w", "why_line": None, "prerequisites": [],
        "evidence": [{"speaker": "student", "quote": "q", "timestamp_s": 1, "line": 1, "signal_type": "wrong"}],
    }  # fmt: skip
    db.save_report(session_id, {"student_turns": 1}, [concept], 0, {"went_well": None, "do_better": []})


def test_every_address_needs_a_login():
    open_to_all = {"/api/signup", "/api/login", "/api/logout", "/api/config", "/api/invites/{token}"}
    web, seen = TestClient(app), 0
    for path, methods in app.openapi()["paths"].items():
        if path in open_to_all:
            continue
        for method in methods:
            url = path.replace("{name}", "x").replace("{", "").replace("}", "")
            assert web.request(method, url).status_code == 401, (method, path)
            seen += 1
    assert seen > 20


def test_wrong_password_and_too_many_tries():
    sign_up()
    web = TestClient(app)
    for _ in range(accounts.TRIES):
        assert web.post("/api/login", json={"email": "owner@a.test", "password": "wrong"}).status_code == 401
    assert web.post("/api/login", json={"email": "owner@a.test", "password": PASSWORD}).status_code == 429
    accounts._failed.clear()
    assert web.post("/api/login", json={"email": " Owner@A.test", "password": PASSWORD}).status_code == 204
    assert web.get("/api/me").json()["role"] == "owner"
    web.post("/api/logout")
    assert web.get("/api/me").status_code == 401


def test_passwords_and_tokens_are_not_stored():
    web = sign_up()
    stored = str(db.rows(db.select(db.users)) + db.rows(db.select(db.logins)))
    assert PASSWORD not in stored and web.cookies["aha"] not in stored


def test_a_link_works_once_and_can_reset_a_password():
    owner, teacher, _, tid, _ = school()
    token = owner.post(f"/api/team/{tid}/link").json()["token"]
    assert TestClient(app).get(f"/api/invites/{token}").json()["name"] == "Tara"
    email = teacher.get("/api/me").json()["email"]
    web = TestClient(app)
    assert web.post(f"/api/invites/{token}", json={"email": "owner@a.test", "password": PASSWORD}).status_code == 409
    assert web.post(f"/api/invites/{token}", json={"email": email, "password": PASSWORD + "2"}).status_code == 204
    assert web.post(f"/api/invites/{token}", json={"email": email, "password": PASSWORD}).status_code == 404
    assert teacher.get("/api/me").status_code == 401  # signed out everywhere else


def test_only_the_owner_manages_people():
    owner, teacher, student, tid, sid = school()
    for web in (teacher, student):
        assert web.get("/api/team").status_code == 403
        assert web.post("/api/team", json={"role": "student", "name": "X"}).status_code == 403
        assert web.get("/api/overview").status_code == 403
    assert owner.post("/api/team", json={"role": "student", "name": "sam"}).status_code == 409
    assert teacher.get("/api/people").json() == {"teachers": ["Tara"], "students": ["Sam"]}
    owner.put(f"/api/team/{sid}/teachers", json={"teachers": []})
    assert teacher.get("/api/people").json()["students"] == []
    other = sign_up("owner@b.test", "B")
    assert other.delete(f"/api/team/{tid}").status_code == 404
    assert other.put(f"/api/team/{sid}/teachers", json={"teachers": []}).status_code == 404


@pytest.mark.parametrize("who", ["owner", "teacher", "student"])
def test_all_three_can_add_a_class(who):
    owner, teacher, student, *_ = school()
    web = {"owner": owner, "teacher": teacher, "student": student}[who]
    made = web.post("/api/sessions", data={"tutor": "Tara", "student": "Sam", "transcript": TALK})
    assert made.status_code == 201
    row = db.one(db.select(db.sessions))
    assert (row["tutor"], row["student"], row["added_by"]) == ("Tara", "Sam", {"owner": "Olive", "teacher": "Tara", "student": "Sam"}[who])


def test_nobody_can_add_a_class_for_someone_else():
    owner, teacher, student, *_ = school()
    owner.post("/api/team", json={"role": "teacher", "name": "Uma"})
    owner.post("/api/team", json={"role": "student", "name": "Zed"})
    assert teacher.post("/api/sessions", data={"tutor": "Uma", "student": "Zed", "transcript": TALK}).status_code == 422
    assert student.post("/api/sessions", data={"tutor": "Uma", "student": "Sam", "transcript": TALK}).status_code == 422
    teacher.post("/api/sessions", data={"tutor": "Uma", "student": "Sam", "transcript": TALK})
    assert db.one(db.select(db.sessions))["tutor"] == "Tara"


def test_a_student_never_receives_scores():
    owner, teacher, student, *_ = school()
    sid = teacher.post("/api/sessions", data={"student": "Sam", "transcript": TALK}).json()["id"]
    finish(sid)
    seen = student.get(f"/api/sessions/{sid}").text + student.get("/api/sessions").text + student.get("/api/students/Sam").text
    assert "Solids" in seen and '"red"' not in student.get("/api/sessions").text
    for word in ("score", "grade", "teaching", "finding", "tips", "understood"):
        assert word not in seen
    assert student.post(f"/api/sessions/{sid}/rerun", json={}).status_code == 403
    assert student.delete(f"/api/sessions/{sid}").status_code == 403
    assert student.get("/api/teachers/Tara").status_code == 404
    concept = db.one(db.select(db.concepts))["id"]
    assert student.post(f"/api/concepts/{concept}/dispute", json={"disputed": True}).status_code == 403
    assert teacher.post(f"/api/concepts/{concept}/dispute", json={"disputed": True}).status_code == 204


def test_classes_stay_inside_the_institute_and_the_pair():
    owner, teacher, student, *_ = school()
    sid = teacher.post("/api/sessions", data={"student": "Sam", "transcript": TALK}).json()["id"]
    finish(sid)
    concept = db.one(db.select(db.concepts))["id"]
    uma, _ = add(owner, "teacher", "Uma")
    zed, _ = add(owner, "student", "Zed")
    rival = sign_up("owner@b.test", "B")
    for web in (uma, zed, rival):
        assert web.get(f"/api/sessions/{sid}").status_code == 404
        assert web.get(f"/api/sessions/{sid}/audio").status_code == 404
        assert web.get("/api/sessions").json() == []
        assert web.get("/api/students/Sam").status_code == 404
    for web in (uma, rival):
        assert web.delete(f"/api/sessions/{sid}").status_code == 404
        assert web.post(f"/api/concepts/{concept}/dispute", json={"disputed": True}).status_code == 404
    assert rival.get("/api/overview").json()["classes"] == 0
    assert owner.get("/api/overview").json()["classes"] == 1


def test_materials_stay_inside_the_institute():
    owner, teacher, student, *_ = school()
    org = db.one(db.select(db.users).where(db.users.c.role == "owner"))["org_id"]
    cid = db.create_chapter(title="Matter", filename="a.pdf", file="a.pdf", pages=[], topics=[], stage="done", org_id=org)
    rival = sign_up("owner@b.test", "B")
    assert rival.get("/api/chapters").json() == []
    assert rival.get(f"/api/chapters/{cid}/file").status_code == 404
    assert rival.delete(f"/api/chapters/{cid}").status_code == 404
    rival.post("/api/team", json={"role": "teacher", "name": "T"})
    rival.post("/api/team", json={"role": "student", "name": "S"})
    assert rival.post("/api/sessions", data={"tutor": "T", "student": "S", "chapter_id": cid, "transcript": TALK}).status_code == 422
    assert [c["id"] for c in student.get("/api/chapters").json()] == [cid]
    assert teacher.delete(f"/api/chapters/{cid}").status_code == 403


def test_a_planned_class_gets_its_transcript():
    owner, teacher, student, *_ = school()
    plan = {"student": "Sam", "starts_at": "2026-12-01T10:00:00+05:30", "link": "https://meet.google.com/abc-defg-hij"}
    assert student.post("/api/meetings", json=plan).status_code == 403
    assert teacher.post("/api/meetings", json={**plan, "link": "javascript:alert(1)"}).status_code == 422
    assert teacher.post("/api/meetings", json={**plan, "starts_at": "2026-12-01T10:00:00"}).status_code == 422
    mid = teacher.post("/api/meetings", json=plan).json()["id"]
    assert student.get("/api/meetings").json()[0]["starts_at"] == "2026-12-01T04:30:00+00:00"
    uma, _ = add(owner, "teacher", "Uma")
    assert uma.get("/api/meetings").json() == [] and uma.delete(f"/api/meetings/{mid}").status_code == 404
    sid = student.post("/api/sessions", data={"tutor": "Tara", "meeting_id": mid, "transcript": TALK}).json()["id"]
    assert teacher.get("/api/meetings").json()[0]["session_id"] == sid
    assert db.one(db.select(db.sessions))["created_at"] == "2026-12-01T04:30:00+00:00"
    assert teacher.post("/api/sessions", data={"student": "Sam", "meeting_id": mid, "transcript": TALK}).status_code == 409


def test_the_first_owner_takes_over_older_classes():
    db.create_session(tutor="Suresh", student="Rahul", stage="failed", transcript_json=[])
    owner = sign_up()
    assert owner.get("/api/people").json() == {"teachers": ["Suresh"], "students": ["Rahul"]}
    team = owner.get("/api/team").json()
    assert next(p for p in team if p["role"] == "student")["teachers"] == [next(p for p in team if p["role"] == "teacher")["id"]]
    assert owner.get("/api/teachers/Suresh").status_code == 200
    assert sign_up("owner@b.test", "B").get("/api/people").json() == {"teachers": [], "students": []}


def test_new_people_have_pages_before_their_first_class():
    owner, teacher, student, *_ = school()
    assert teacher.get("/api/teachers/Tara").json()["sessions"] == []
    assert student.get("/api/students/Sam").json()["chapters"] == []


def test_removing_a_person_ends_their_login_but_keeps_the_class():
    owner, teacher, _, tid, _ = school()
    teacher.post("/api/sessions", data={"student": "Sam", "transcript": TALK})
    assert owner.delete(f"/api/team/{tid}").status_code == 204
    assert teacher.get("/api/me").status_code == 401
    assert len(owner.get("/api/sessions").json()) == 1


def test_a_class_without_a_chapter_still_shows_for_the_student():
    owner, teacher, student, *_ = school()
    finish(teacher.post("/api/sessions", data={"student": "Sam", "transcript": TALK}).json()["id"])
    data = owner.get("/api/overview").json()
    assert data["grids"][0]["topics"][0]["name"] == "Solids" and data["students"][0]["did"]["wrong"] == 1
    org = db.one(db.select(db.orgs))["id"]
    db.create_chapter(title="Untouched", filename="a.pdf", file="a.pdf", pages=[], topics=[], stage="done", org_id=org)
    assert student.get("/api/students/Sam").json()["chapters"][0]["topics"][0]["name"] == "Solids"


def test_visitors_from_the_internet_are_limited_but_this_computer_is_not():
    from app import limits

    limits._seen.clear()
    here, body = TestClient(app), {"email": "nobody@example.com", "password": "wrong-password"}
    assert all(limits.allowed("/api/sessions", "1.1.1.1", now=0) for _ in range(40))
    assert not limits.allowed("/api/sessions", "1.1.1.1", now=1)
    assert limits.allowed("/api/sessions", "2.2.2.2", now=1) and limits.allowed("/api/sessions", "1.1.1.1", now=limits.DAY + 1)
    for _ in range(10):
        limits.allowed("/api/signup", "3.3.3.3")
    assert here.post("/api/signup", json=body, headers={"cf-connecting-ip": "3.3.3.3"}).status_code == 429
    assert here.post("/api/signup", json=body).status_code == 422
    limits._seen.clear()
