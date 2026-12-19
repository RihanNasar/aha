import asyncio
import json

import httpx
import pytest

from app import chapters, grading, scoring, stt, transcript, voice
from app.config import settings
from app.schemas import ConceptReport, Covered, Differs, Evidence, KeyIdea, Outline, Serious, SessionReport, Tip, Topic

RAW = """[00:00] Tutor: Halve it, square it, add to both sides. Clear?
[00:08] Student: Okay, got it.
[00:10] Tutor: Try x squared plus 6x equals 7.
[00:15] Student: Umm... I add 3?
[00:20] Tutor: Why does factoring work?
[00:24] Student: Because one bracket has to be zero."""
LINES, _ = transcript.parse_transcript(RAW)


def ev(line, speaker, quote, signal):
    return Evidence(line=line, speaker=speaker, quote=quote, signal=signal)


def concept(evidence, name="Completing the square", comp=50, conf="high", first=0, last=5, pre=(), **kw):
    return ConceptReport(
        name=name, start_line=first, end_line=last, explanation_score=60, comprehension_score=comp, confidence=conf,
        finding="f", evidence=evidence, reteach_plan=None, summary="s", why="w", why_line=kw.get("why_line"),
        example_line=kw.get("example_line"), prerequisites=list(pre),
    )  # fmt: skip


def report(*concepts, well=None, better=()):
    return SessionReport(concepts=list(concepts), went_well=well, do_better=list(better))


TUTOR = ev(0, "tutor", "Halve it, square it", "clear_explanation")


def check(*evidence, **kw):
    return scoring.check_concept(concept([TUTOR, *evidence], **kw), LINES)


# Transcript parsing


@pytest.mark.parametrize(
    "raw",
    ["[00:05] Tutor: a b\n[00:09] Student: c", "Tutor (00:05): a b\nStudent (00:09): c", "00:05 Suresh: a b\n00:09 Rahul: c"],
)
def test_stamped_formats(raw):
    lines, timing = transcript.parse_transcript(raw, "Suresh K", "Rahul")
    assert timing == "stamped"
    assert [(u["speaker"], u["start"]) for u in lines] == [("tutor", 5), ("student", 9)]


def test_no_stamps_wrapped_lines_and_colons_in_speech():
    lines, timing = transcript.parse_transcript("Tutor: the ratio is 2:3\nand so on\nStudent: note this: ok")
    assert timing == "estimated"
    assert lines[0]["text"] == "the ratio is 2:3 and so on"
    assert lines[1]["start"] > lines[0]["end"]


@pytest.mark.parametrize(
    "raw", ["", "hello there", "Tutor: alone", "[00:09] Tutor: a\n[00:01] Student: b", "[0:01] Tutor: a\n[0:02] Priya: b"]
)
def test_bad_transcripts_are_explained(raw):
    with pytest.raises(transcript.TranscriptError):
        transcript.parse_transcript(raw)


@pytest.mark.parametrize("text", ["Okay.", "Yes sir, got it!", "ശരി ടീച്ചർ", "Manasilayi sir"])
def test_bare_ack(text):
    assert transcript.is_bare_ack(text)


@pytest.mark.parametrize("text", ["Okay. So 3?", "Yes it works", "2 and 3", "..."])
def test_not_bare_ack(text):
    assert not transcript.is_bare_ack(text)


def test_engagement_only_times_real_recordings():
    e = transcript.engagement(LINES, "stamped")
    assert (e["student_turns"], e["bare_acks"], e["median_delay_s"]) == (3, 1, None)
    assert transcript.engagement(LINES, "measured")["median_delay_s"] is not None


# Trust rules


def test_invented_and_misattributed_quotes_are_dropped():
    row, dropped = check(
        ev(3, "student", "I completely understand", "paraphrase"),
        ev(3, "tutor", "I add 3?", "example_given"),
        ev(3, "student", "dd 3", "wrong"),  # only whole words match
        ev(3, "student", "i add 3", "wrong"),
    )
    assert dropped == 3
    assert [(e["line"], e["timestamp_s"]) for e in row["evidence"]] == [(0, 0), (3, 15)]


def test_wrong_line_number_is_corrected_but_not_outside_the_concept():
    row, _ = check(ev(1, "student", "I add 3?", "wrong"))
    assert row["evidence"][-1]["timestamp_s"] == 15
    _, dropped = check(ev(5, "student", "one bracket has to be zero", "paraphrase"), last=3)
    assert dropped == 1


def test_okay_is_never_understanding():
    for signal in ("bare_ack", "correct", "paraphrase"):
        row, _ = check(ev(1, "student", "Okay, got it.", signal), comp=95)
        assert (row["status"], row["comprehension_score"], row["confidence"]) == ("insufficient", None, "low")


def test_no_green_without_a_demonstration():
    row, _ = check(ev(3, "student", "I add 3?", "question"), comp=90)
    assert (row["status"], row["comprehension_score"]) == ("amber", 69)


def test_clear_is_not_a_check_for_understanding():
    row, _ = check(ev(0, "tutor", "add to both sides. Clear?", "check_for_understanding"))
    assert [e["signal_type"] for e in row["evidence"]] == ["clear_explanation"]


@pytest.mark.parametrize("score,status", [(70, "green"), (69, "amber"), (40, "amber"), (39, "red"), (None, "insufficient")])
def test_status_boundaries(score, status):
    assert scoring.status_for(score) == status


def test_low_confidence_with_only_a_weak_signal_is_insufficient():
    row, _ = check(ev(3, "student", "I add 3?", "hesitation"), comp=30, conf="low")
    assert row["status"] == "insufficient"


def test_checked_wrong_answers_are_never_hidden_by_a_low_label():
    wrong = ev(3, "student", "I add 3?", "wrong")
    row, _ = check(wrong, comp=35, conf="low")
    assert (row["status"], row["confidence"]) == ("red", "medium")
    row, _ = check(wrong, ev(5, "student", "one bracket has to be zero", "wrong"), comp=35, conf="low")
    assert (row["status"], row["confidence"]) == ("red", "high")


def test_one_quote_keeps_its_most_telling_signal():
    row, _ = check(ev(3, "student", "I add 3?", "hesitation"), ev(3, "student", "I add 3?", "wrong"))
    assert [e["signal_type"] for e in row["evidence"]][1:] == ["wrong"]


def test_prerequisites_stay_inside_the_session_and_never_loop():
    a = concept([TUTOR], name="A", pre=["B", "Algebra", "A"])
    b = concept([TUTOR], name="B", pre=["a"])
    rows, _ = scoring.check_report(report(a, b), LINES)
    assert [r["prerequisites"] for r in rows] == [["B"], []]


def test_concept_without_any_real_quote_is_left_out():
    rows, dropped = scoring.check_report(report(concept([ev(0, "tutor", "never said", "clear_explanation")])), LINES)
    assert (rows, dropped) == ([], 1)


# Grading against a chapter

PAGES = [
    {"n": 98, "pdf": 1, "text": "You halve the number\nin front of x and square   it."},
    {"n": 99, "pdf": 2, "text": "Add the result to both sides of the equation."},
]


def idea(text, page, quote):
    return KeyIdea(text=text, page=page, quote=quote)


def chapter():
    outline = Outline(title="t", subject="s", topics=[
        Topic(name="Made up", summary="", why="", builds_on=[], ideas=[idea("x", 98, "this is nowhere in the book")]),
        Topic(name="Completing the square", summary="", why="", builds_on=[1, 2, 3], ideas=[
            idea("halve", 99, "halve the number in front of x and square it"), idea("add", 99, "Add the result to both sides"),
        ]),
        Topic(name="Factoring", summary="", why="", builds_on=[2], ideas=[idea("both", 99, "both sides of the equation")]),
    ])  # fmt: skip
    return {"pages": PAGES, "topics": chapters.check_outline(outline, PAGES)}


def test_outline_keeps_only_ideas_that_are_in_the_book():
    square, factoring = chapter()["topics"]
    assert (square["id"], square["builds_on"], factoring["builds_on"]) == ("1", [], ["1"])
    assert [i["page"] for i in square["ideas"]] == [98, 99]  # the wrong page number was corrected


def graded(taught=(), **kw):
    c = concept([TUTOR, ev(5, "student", "one bracket has to be zero", "paraphrase")], name="My name for it", comp=80)
    c = c.model_copy(update={"topic": "1", **kw})
    r = report(c).model_copy(update={"taught": list(taught)})
    return scoring.check_report(r, LINES, chapter())


def test_concept_takes_the_chapters_name_and_only_real_ideas():
    covered = [Covered(idea="1.1", line=0), Covered(idea="1.2", line=1), Covered(idea="9.9", line=0), Covered(idea="2.1", line=0)]
    [row], _ = graded(covered)
    assert row["name"] == "Completing the square"
    assert row["covered"] == [{"idea": "1.1", "line": 0}]  # line 1 is only an "okay"


def test_a_taught_topic_without_a_result_is_sent_back():
    from app.llm import topic_problems

    c = concept([TUTOR]).model_copy(update={"topic": "2"})
    r = report(c).model_copy(update={"taught": [Covered(idea="1.1", line=0), Covered(idea="1.2", line=2)]})
    assert len(topic_problems(r, chapter()["topics"])) == 1
    assert topic_problems(r.model_copy(update={"taught": r.taught[:1]}), chapter()["topics"]) == []


def test_a_topic_that_is_not_in_the_chapter_is_not_matched():
    [row], _ = graded(topic="7")
    assert (row["name"], row["topic"], row["covered"]) == ("My name for it", None, None)


def test_a_difference_needs_both_the_tutor_and_the_book():
    real = Differs(line=0, quote="add to both sides", page=98, book_quote="Add the result to both sides", note="n")
    found = [real, real.model_copy(update={"book_quote": "Subtract it from one side"}), real.model_copy(update={"quote": "never said this"})]
    [row], _ = graded()
    assert scoring.add_differences([row], found, LINES, chapter()) == 2
    assert [(d["line"], d["page"]) for d in row["differs"]] == [(0, 99)]


def test_a_difference_goes_to_the_concept_it_happened_in():
    rows = [{"start_line": a, "end_line": b, "differs": []} for a, b in ((0, 5), (2, 3), (4, 5))]
    d = Differs(line=2, quote="Try x squared plus 6x", page=98, book_quote="halve the number in front of x", note="n")
    scoring.add_differences(rows, [d], LINES, chapter())
    assert [len(r["differs"]) for r in rows] == [0, 1, 0]


def test_tips_must_point_at_the_tutor():
    r = report(well=Tip(text="a", line=0), better=[Tip(text="b", line=1), Tip(text="c", line=2), Tip(text="d", line=99)])
    assert scoring.check_tips(r, LINES) == {"went_well": {"text": "a", "line": 0}, "do_better": [{"text": "c", "line": 2}], "serious": []}


def test_only_a_real_question_with_a_real_answer_counts_as_checking():
    assert scoring.asked_at(LINES, 0, 1) is None  # "Clear?" "Okay, got it."
    assert scoring.asked_at(LINES, 0, 5) == 4  # "Why does factoring work?"
    assert scoring.asked_at(LINES, 5, 5) is None


def test_an_example_must_be_a_tutor_line_inside_the_concept():
    lines = [check(example_line=n, first=0, last=3)[0]["example_line"] for n in (0, 1, 4, 99)]
    assert lines == [0, None, None, None]


# Grades


def found(topic="1", explained=80, understood=None, covered=(), signals=(), differs=(), disputed=False, name="n"):
    return {
        "example_line": None, "check_line": None,
        "topic": topic, "name": name, "explanation_score": explained, "comprehension_score": understood, "disputed": disputed,
        "covered": [{"idea": i, "line": 0} for i in covered], "differs": list(differs),
        "evidence": [{"signal_type": s} for s in signals],
    }  # fmt: skip


TOPICS = {"1": {"ideas": [{"id": "1.1"}, {"id": "1.2"}]}, "2": {"ideas": [{"id": "2.1"}, {"id": "2.2"}]}}


def test_teaching_grade_adds_up():
    g = grading.teaching([found(covered=["1.1", "1.2"], signals=["correct", "example_given"]), found("2", 60, covered=["2.1"], differs=[1])], TOPICS)
    assert g["parts"] == {"clarity": 70, "coverage": 75, "checking": 50, "examples": 50, "accuracy": 50}
    assert (g["score"], g["letter"]) == (64, "C")  # 21 + 22.5 + 10 + 5 + 5 = 63.5


def test_a_topic_met_twice_is_expected_once():
    g = grading.teaching([found(covered=["1.1"]), found(covered=["1.1", "1.2"])], TOPICS)
    assert g["parts"]["coverage"] == 100


def test_without_a_chapter_the_rest_shares_the_weight():
    g = grading.teaching([found(None, 80, signals=["correct"])], {})
    assert g["parts"]["coverage"] is None and g["parts"]["accuracy"] is None
    assert g["score"] == 73  # (80*30 + 100*20 + 0*10) / 60


def test_disputed_findings_do_not_count():
    assert grading.teaching([found(disputed=True)], TOPICS)["score"] is None


def test_student_grade_uses_the_latest_thing_shown():
    s = [{"id": str(i), "chapter_id": "c"} for i in range(3)]
    latest = grading.latest_by_topic([(s[0], [found(understood=20)]), (s[1], [found(understood=90)]), (s[2], [found(), found("2")])])
    assert grading.understanding(latest) == {"score": 90, "letter": "A", "shown": 1, "topics": 2}


def test_same_topic_twice_in_a_class_keeps_the_harder_result():
    s = {"id": "a", "chapter_id": "c"}
    for order in ((80, 30), (30, 80)):
        assert grading.latest_by_topic([(s, [found(understood=u) for u in order])])["c:1"]["comprehension_score"] == 30


# Speech-to-text, against the response shapes in each provider's docs

SCRIBE = {
    "words": [
        {"text": "Half", "type": "word", "start": 0.0, "end": 0.4, "speaker_id": "speaker_0"},
        {"text": " ", "type": "spacing", "start": 0.4, "end": 0.5, "speaker_id": "speaker_0"},
        {"text": "of six is three.", "type": "word", "start": 0.5, "end": 3.0, "speaker_id": "speaker_0"},
        {"text": "(cough)", "type": "audio_event", "start": 3.0, "end": 3.2, "speaker_id": "speaker_1"},
        {"text": "Okay.", "type": "word", "start": 4.0, "end": 4.5, "speaker_id": "speaker_1"},
    ]
}
DEEPGRAM = {
    "results": {"channels": [{"alternatives": [{"words": [
        {"word": "half", "punctuated_word": "Half", "start": 0.0, "end": 3.0, "speaker": 0},
        {"word": "okay", "punctuated_word": "Okay.", "start": 4.0, "end": 4.5, "speaker": 1},
    ]}]}]}
}  # fmt: skip


@pytest.mark.parametrize("provider,body", [("elevenlabs", SCRIBE), ("deepgram", DEEPGRAM)])
def test_transcribe(provider, body, tmp_path, monkeypatch):
    import asyncio

    monkeypatch.setattr(settings, "elevenlabs_api_key", "k" if provider == "elevenlabs" else "")
    monkeypatch.setattr(settings, "deepgram_api_key", "k" if provider == "deepgram" else "")
    audio = tmp_path / "a.wav"
    audio.write_bytes(b"RIFF")
    seen = []

    def reply(request):
        seen.append(request)
        return httpx.Response(200, json=body)

    lines = asyncio.run(stt.transcribe(audio, httpx.MockTransport(reply)))
    assert [(u["speaker"], u["start"]) for u in lines] == [("tutor", 0.0), ("student", 4.0)]
    assert lines[0]["text"].startswith("Half")
    assert provider in seen[0].url.host


def test_one_voice_is_refused():
    with pytest.raises(transcript.TranscriptError):
        transcript.from_words([{"text": "a", "start": 0, "end": 1, "speaker": 0}])


def test_demo_transcripts_parse():
    from app.config import BACKEND
    from demo import SESSIONS

    for d in SESSIONS:
        text = (BACKEND / "demo" / d["file"]).read_text(encoding="utf-8")
        lines, timing = transcript.parse_transcript(text, d["tutor"], d["student"])
        assert timing in ("stamped", "estimated") and len(lines) > 10
        json.dumps(lines)


def test_pip_reads_aloud(monkeypatch):
    monkeypatch.setattr(settings, "elevenlabs_api_key", "k")

    def reply(request):
        assert request.headers["xi-api-key"] == "k"
        assert request.url.path.endswith(settings.elevenlabs_voice_id)
        assert json.loads(request.content)["text"] == "Aha!"
        return httpx.Response(200, content=b"mp3")

    assert asyncio.run(voice.speak("Aha!", httpx.MockTransport(reply))) == b"mp3"
    with pytest.raises(voice.VoiceError, match="did not accept the key"):
        asyncio.run(voice.speak("Aha!", httpx.MockTransport(lambda _: httpx.Response(401))))


from app.config import BACKEND  # noqa: E402


def words(*turns):
    """Diarised words, one second each."""
    flat = [(who, w) for who, said in turns for w in said.split()]
    return [{"text": w, "start": i, "end": i + 1, "speaker": who} for i, (who, w) in enumerate(flat)]


@pytest.mark.parametrize(
    "turns",
    [
        # A good class: the student says more, the teacher asks.
        [("a", "Why does ice melt?"), ("b", "Because heat makes the particles move faster until they slide past each other"), ("a", "And then?"), ("b", "It takes the shape of the glass")],
        # A lecture: the teacher says nearly everything, the student asks.
        [("a", "Today we look at solids and how their particles are packed so closely that they only vibrate in place"), ("b", "Why?"), ("a", "Because the attraction between them is strong and holds them in fixed positions"), ("b", "Always?")],
    ],
)
def test_the_teacher_is_found_in_a_recording(turns):
    assert transcript.from_words(words(*turns))[0]["speaker"] == "tutor"


def test_the_teacher_is_found_in_every_demo_class():
    for path in (BACKEND / "demo").glob("*.txt"):
        lines, _ = transcript.parse_transcript(path.read_text(encoding="utf-8"))
        found = transcript.from_words([{"text": u["text"], "start": u["start"], "end": u["end"], "speaker": u["speaker"]} for u in lines])
        assert found[0]["speaker"] == lines[0]["speaker"], path.name


def grade_of(score):
    return {"score": score, "parts": {"clarity": score, "examples": 60}}


def test_letting_someone_go_needs_several_classes_and_is_only_for_the_owner():
    from app.grading import verdict

    assert verdict(grade_of(22), [], 1)["label"] == "Poor start, speak to them now"
    assert verdict(grade_of(22), [], 3)["label"] == "Consider letting them go"
    assert "letting" not in str(verdict(grade_of(22), [], 9, owner=False))
    assert [verdict(grade_of(s), [], 5)["label"] for s in (90, 75, 60, 45)] == ["Excellent", "Good", "Alright, can do better", "Needs to improve"]
    assert verdict(grade_of(None), [], 1) is None


def test_a_rude_class_is_never_simply_excellent():
    from app.grading import verdict

    v = verdict(grade_of(95), [{"kind": "rude"}], 5)
    assert v["tone"] == "fair" and "tone" in v["label"]


def test_a_serious_remark_needs_the_teachers_own_words():
    said = [x for x in LINES if x["speaker"] == "tutor"][0]["text"]
    r = report()
    r.serious = [Serious(kind="rude", line=0, quote=q, note="n") for q in (said[:20], "words nobody ever said here")]
    assert [x["quote"] for x in scoring.check_tips(r, LINES)["serious"]] == [said[:20].strip()]


def test_inviting_a_question_is_not_checking_understanding():
    assert transcript.is_hollow_check("They may solve problems. Okay Manoj, what is your question?")
    assert transcript.is_hollow_check("Do you have any doubts?")
    assert not transcript.is_hollow_check("What is a qubit?")


def test_a_textbook_mistake_is_not_called_made_up():
    said = [x for x in LINES if x["speaker"] == "tutor"][0]["text"]
    r = report()
    r.serious = [Serious(kind=k, line=0, quote=said[:20], note="n") for k in ("made_up", "rude")]
    kinds = [x["kind"] for x in scoring.check_tips(r, LINES, [{"differs": [{"line": 0}]}])["serious"]]
    assert kinds == ["rude"]


def test_a_missing_list_of_ideas_is_asked_for_again(monkeypatch):
    from types import SimpleNamespace as Box

    from app import llm
    from app.schemas import Taught

    async def whole(*_, **__):
        return Box(output=report())

    async def only_list(*_, **__):
        return Box(output=Taught(taught=[Covered(idea="1.1", line=0)]))

    monkeypatch.setattr(llm, "_model", lambda: None)
    monkeypatch.setattr(llm, "analyst", Box(run=whole))
    monkeypatch.setattr(llm, "lister", Box(run=only_list))
    chapter = {"title": "t", "pages": [], "topics": []}
    assert [x.idea for x in asyncio.run(llm.analyse(LINES, "", chapter)).taught] == ["1.1"]
