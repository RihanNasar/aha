# Architecture

Aha! takes a class and the chapter it taught, and reports what was explained well and what the student
showed they understood. One idea shapes the design: **the model proposes, the code checks.**

## The parts

```mermaid
flowchart LR
  Meet[Google Meet captions] --> Ext[Chrome extension with Pip]
  Ext --> API[FastAPI server]
  Paste[Transcript or recording] --> API
  PDF[Chapter PDF] --> API
  API --> STT[ElevenLabs or Deepgram]
  API --> LLM[Manthan gateway, DeepSeek]
  API <--> DB[(SQLite)]
  UI[Owner, Teacher and Student screens] <--> API
```

| Part | Folder | Job |
|---|---|---|
| Server | `backend/app` | Reads chapters, grades classes, answers the chat. Also serves the built screens |
| Screens | `frontend/src` | `Auth`, `Owner`, `People`, `Progress`, `Teacher`, `Schedule`, `Student`, `Report`, `Materials`, `AddClass` |
| Extension | `extension` | Puts Pip in the call, saves the captions and sends them to the server |

Everything runs on one computer at `http://localhost:8000`, apart from the model gateway and ElevenLabs.

## Accounts

`accounts.py` holds everything about who is who. An owner signs up and gets an institute (`orgs`). Teachers and
students are added by the owner and join with a one-time link. Every chapter, class and planned class belongs to
one institute, and the server checks each request, so hiding a button is never the only protection.

| | Owner | Teacher | Student |
|---|---|---|---|
| People, assignments, overview | Yes | No | No |
| Teacher page | Anyone's | Own | No |
| Study page and chat | Anyone's | No | Own |
| Class report | All | Own classes | Transcript and topics, no scores |
| Add a class | For anyone | With assigned students | With assigned teachers |
| Plan a class | For anyone | With assigned students | Sees own |
| Chapters | Add and delete | Add | Read |

Passwords are stored as scrypt hashes. Login cookies and join links are random, and only their hashes are stored.
Ten wrong passwords for an email block it for ten minutes. Classes refer to people by name, which is unique per
role within an institute. Removing a person ends their login and keeps their graded classes.

`meetings.py` holds planned classes. A transcript added to one takes its date, and each can have only one.

## A chapter

`chapters.py` reads the PDF's text with its printed page numbers. The model turns it into topics, each with
key ideas and a quote. Every quote is looked up in the PDF, and an idea that cannot be found is dropped.
This outline is what classes are graded against.

## A class

1. **Arrive.** `POST /api/sessions` stores it and returns at once. The page asks for progress.
2. **Transcribe** (`stt.py`), for recordings only.
3. **Grade** (`llm.py`). Two model calls run side by side. One lists the key ideas taught, scores each topic
   and writes advice. The other only looks for things the teacher said that the book contradicts.
4. **Check** (`scoring.py`). The rules below are applied. If the model skipped a topic that was taught, the
   report goes back to it once.
5. **Store** (`db.py`), replacing any earlier report for that class.

| Rule | Why |
|---|---|
| A quote must be in the transcript, inside its topic, said by that speaker | No invented evidence |
| A book quote must be on that page | No invented corrections |
| "Okay", "got it", "sheri" never count as understanding | This is the point of the product |
| With nothing informative from the student there is no score | No guessing |
| Green needs a right answer or an explanation in the student's own words | A high score alone is not proof |
| Landed is 70 or more, shaky 40 to 69, did not land under 40 | Kept out of the model's hands |

## Grades

`grading.py` is plain arithmetic. A part with no data is left out and the others share its weight. A finding
marked as wrong is left out of everything.

| Part of the teaching grade | Weight | From |
|---|---|---|
| Clear explanation | 30 | The model's score for each topic |
| Chapter covered | 30 | Key ideas taught, counted |
| Checked understanding | 20 | Topics where the student had to answer, counted |
| Used examples | 10 | Topics with an example, counted |
| Agrees with the book | 10 | Topics with no contradiction, counted |

A student's grade is the average of the latest result in each topic. A is 85 or more, B 70, C 55, and D below
that. Students never see scores, only "Got it" or "To revisit".

## Verdicts

`grading.verdict` turns a grade into a few blunt words: Excellent (85+), Good (70+), Alright, can do better (55+),
Needs to improve (40+) and below that a poor start. The owner sees "Consider letting them go" only after three or
more classes that average under 40. The teacher never sees those words. The model also reports rude remarks and
invented answers. Each one needs an exact quote from the teacher, and one is enough to stop a "Good" or "Excellent".

## Student chat

The chapter and the student's classes go into every question, so there are no embeddings or vector database.
A citation that points to a page or line that does not exist is removed. When the student answers a quiz
question the reply says if it was right, and Pip celebrates.

## Studying

- **Talk** (`talk.ts`) is the same chat with the browser's speech recognition in front and a voice behind it.
- **Revise** (`Revise.tsx`) and **Mind map** (`MindMap.tsx`) are drawn from the chapter's outline and the student's
  latest results. They need no model call. Which cards are known is not saved.

## Pip

`extension/pip.js` is the only copy. The web app imports it (`frontend/src/Mascot.tsx`) and the extension
loads it. Pip is drawn in a shadow root without `innerHTML` or style tags, because Meet blocks both.

| Extension file | Job |
|---|---|
| `captions.js` | Reads captions from Meet's page and joins them as Meet rewrites them |
| `coach.js` | Picks the live tips. It only counts, on this computer, and never says an answer was wrong |
| `content.js` | Draws Pip and the saving label, and saves the captions to the browser's storage |
| `sending.js` | Works out the teacher, student and chapter of a finished call, or says what is unclear |
| `background.js` | Sends a finished class with the Aha! login in this browser, and tries again if it cannot |
| `popup.js` | Start and stop, and asks who and which chapter when Pip could not tell |

The extension is enough for Meet. A separate bot would have to join the call as a visible guest, and Google's
own API gives transcripts only after the call and only on some paid plans.

## Brand

Colours, type and shapes are in `frontend/src/styles.css`, taken from the Aha! website. Chart colours were
checked for colour-blind readers. Results always have an icon and a word as well as a colour.

## Data and API

Tables are `orgs`, `users`, `logins`, `assignments`, `meetings`, `chapters`, `sessions`, `reports`, `concepts` and
`evidence`, in `backend/data/tracker.db`. New
columns are added by themselves at startup. `DATABASE_URL` can point to Postgres, which is not yet tested.

| Call | Does |
|---|---|
| `/api/signup`, `/api/login`, `/api/logout`, `/api/me`, `/api/invites/{token}` | Accounts |
| `/api/team` | The owner adds, assigns, invites and removes people |
| `/api/people` | Names this account can pick from |
| `/api/meetings` | List, plan and remove planned classes |
| `/api/chapters` | List, add, retry, delete and open chapters |
| `/api/sessions` | List, add, read, grade again and delete classes |
| `/api/overview`, `/api/teachers/{name}`, `/api/students/{name}` | The three screens |
| `POST /api/students/{name}/ask` | Student chat |
| `POST /api/speak` | Reads an answer aloud with ElevenLabs |
| `POST /api/concepts/{id}/dispute` | Marks a finding as wrong, or undoes it |

## Not there yet

- No emails: join links are copied by hand, and an owner cannot reset their own password.
- Talk has been tested with a stand-in microphone, not a real one.
- The extension saved captions in a real call once. Sending by itself has only been tested on a copy of Meet.
- Recordings have been tested with computer voices, not a real classroom.
- Grading the same class twice can move its grade a little, because the model's scores vary.
- Background work runs inside the server. Many classes at once would need a job queue.
