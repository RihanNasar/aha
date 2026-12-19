"""What the LLM returns. Everything here is untrusted until scoring.py has checked it."""

from typing import Literal

from pydantic import BaseModel, Field

Speaker = Literal["tutor", "student"]
Signal = Literal[
    "paraphrase",
    "correct",
    "wrong",
    "hesitation",
    "bare_ack",
    "question",
    "clear_explanation",
    "unclear_explanation",
    "example_given",
    "check_for_understanding",
]


class Evidence(BaseModel):
    line: int = Field(description="Number of the transcript line the quote is copied from")
    speaker: Speaker
    quote: str = Field(description="Copied character for character from that one line")
    signal: Signal


class Check(BaseModel):
    ask: str = Field(description="A quick question to put to the student")
    answer: str = Field(description="The answer, checked")


class ReteachPlan(BaseModel):
    opener: str = Field(description="What to say or work through first, with the actual numbers")
    checks: list[Check] = Field(description="Exactly two quick questions")


class Covered(BaseModel):
    idea: str = Field(description="Id of a key idea from the chapter outline, e.g. '2.3'")
    line: int = Field(description="Transcript line where that idea was actually taught")


class Differs(BaseModel):
    line: int = Field(description="Transcript line where the tutor said it")
    quote: str = Field(description="The tutor's words, copied exactly from that line")
    page: int = Field(description="Chapter page that says otherwise")
    book_quote: str = Field(description="The chapter's words, copied exactly from that page")
    note: str = Field(description="One plain sentence on the difference")


class Tip(BaseModel):
    text: str = Field(description="One or two plain sentences")
    line: int = Field(description="The tutor's transcript line this is about")


class Taught(BaseModel):
    taught: list[Covered] = Field(description="Every key idea in the outline that was really taught, with its line")


class Serious(BaseModel):
    kind: Literal["rude", "made_up"]
    line: int = Field(description="Transcript line where the tutor said it")
    quote: str = Field(description="The tutor's words, copied exactly from that one line")
    note: str = Field(description="What is wrong with it, in one short plain sentence")


class ConceptReport(BaseModel):
    name: str = Field(description="Short name, e.g. 'Completing the square'")
    start_line: int
    end_line: int
    explanation_score: int = Field(ge=0, le=100)
    comprehension_score: int = Field(ge=0, le=100)
    confidence: Literal["low", "medium", "high"]
    finding: str = Field(
        description="One or two plain sentences for the centre owner: what happened with this concept"
    )
    evidence: list[Evidence]
    reteach_plan: ReteachPlan | None = Field(
        description="A concrete five-minute opener for the next session; null if it landed"
    )
    summary: str = Field(description="One sentence for the student: what this concept is")
    why: str = Field(description="Two or three sentences for the student: why it works")
    why_line: int | None = Field(
        description="Transcript line that supports `why`, or null if it is general knowledge"
    )
    prerequisites: list[str] = Field(
        description="Names of other concepts in this same list that this one builds on"
    )
    example_line: int | None = Field(description="TUTOR line where a concrete example of this concept is used, or null")
    topic: str | None = Field(None, description="Id of the chapter topic this is, e.g. '2', or null")


class SessionReport(BaseModel):
    taught: list[Covered] = Field([], description="Every key idea in the chapter outline that was taught, in any topic")
    concepts: list[ConceptReport]
    went_well: Tip | None = Field(description="The most effective thing the tutor did")
    do_better: list[Tip] = Field(description="Up to three changes that would help most, biggest first")
    serious: list[Serious] = Field([], description="Things the owner must know about. Nearly always empty")


class FactCheck(BaseModel):
    differs: list[Differs] = Field(description="Where the tutor contradicted the chapter. Empty if nowhere")


class KeyIdea(BaseModel):
    text: str = Field(description="One idea a student must take away, in one short sentence")
    page: int
    quote: str = Field(description="The chapter's words for it, copied exactly from that page")


class Topic(BaseModel):
    name: str = Field(description="Two to five words, like a heading")
    summary: str = Field(description="One sentence for the student: what this is")
    why: str = Field(description="One or two sentences for the student: why it is so")
    ideas: list[KeyIdea]
    builds_on: list[int] = Field(description="Numbers of earlier topics in this list it needs, from 1")


class Outline(BaseModel):
    title: str = Field(description="Title of the chapter or notes")
    subject: str = Field(description="For example 'Science, class 8'")
    topics: list[Topic]


class Citation(BaseModel):
    source: Literal["book", "class"]
    page: int | None = Field(None, description="Page number, for the book")
    session: int | None = Field(None, description="Class number, for a class")
    line: int | None = Field(None, description="Transcript line number, for a class")


class ChatAnswer(BaseModel):
    answer: str
    found: bool = Field(description="False only when the book and classes do not cover what was asked")
    right: bool | None = Field(None, description="Only when the student just answered your quiz question: was the answer right? Otherwise null")
    citations: list[Citation]
