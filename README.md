# Aha!

Did it really click? Aha! listens to a class and shows, topic by topic, whether it was taught clearly and
whether the student understood it. Classes are graded against the chapter you upload, and every finding
comes with a quote and a time.

| Screen | For | Shows |
|---|---|---|
| Owner | The business owner | Grades and charts for every teacher and student, where students get stuck, and who teaches whom |
| Teacher | Each teacher | What to try next class, what to put right, what to teach again, and the schedule |
| Student | Each student | Chat and talk with Pip, revision cards, a mind map, the next class and recent classes |

How it works inside: [ARCHITECTURE.md](ARCHITECTURE.md).

## Run it

You need [uv](https://docs.astral.sh/uv/) and Node. Build the screens once, and again after changing them:

```powershell
cd frontend; npm install; npm run build
```

Start the app:

```powershell
cd backend; uv run uvicorn app.main:app --port 8000
```

Open http://localhost:8000. Keys are in `backend/.env`, which git ignores. On another machine, copy
`backend/.env.example` to `backend/.env` and fill it in.

| Task | Command |
|---|---|
| Load the demo chapter and its seven classes, from `backend` | `uv run python seed.py path\to\hecu107.pdf` |
| Test the server, from `backend` | `uv run pytest` |
| Test the extension, from `extension` | `node --test` |
| Work on the screens with live reload, from `frontend` | `npm run dev` |

## Accounts

1. **The owner signs up** at http://localhost:8000. The first owner also gets every class and chapter that was
   there before accounts existed, with the teachers and students in them.
2. **Under People** the owner adds teachers and students, picks who teaches whom, and copies a join link for
   each. Aha! does not send emails, so send the link yourself. It works once, for 7 days.
3. **Each person** opens their link and chooses an email and a password. If someone forgets theirs, the owner
   makes a new link. To try it on one computer, open the link in a private window.

Under **Schedule** the owner or a teacher plans a class and pastes its Meet link. Afterwards the owner, the
teacher or the student can add its transcript or recording. An owner who forgets their own password has no way
back in yet.


## Host it on Railway

The `Dockerfile` builds the website and the server into one container, and `railway.json` tells Railway how to run it.
Create a service from this repository, set `MANTHAN_API_KEY` and `ELEVENLABS_API_KEY` as variables, attach a volume at
`/app/backend/data` (without it every deploy starts with an empty database) and generate a domain.

## Put it online with Cloudflare

The app stays on this computer and Cloudflare gives it a public https address. Install `cloudflared` once:

```powershell
winget install --id Cloudflare.cloudflared
```

Start the app, then in a second terminal:

```powershell
cloudflared tunnel --url http://localhost:8000
```

It prints an address ending in `trycloudflare.com`. In the extension, open **Where Aha! runs** and paste it. The address
works while both programs and the computer are on, and it changes each time the tunnel starts. For an address that stays
the same, use a named tunnel with a domain in a Cloudflare account. Online, a recording can be at most 100 MB.
Visitors from the internet have daily limits, set in `backend/app/limits.py`.

## When a Meet class is sent

Pip offers to save each Google Meet call with a card on the page. With **Start my planned classes by themselves** turned on
in the extension, calls whose link is on the Schedule start without asking. Meet's captions are switched on if they are off.
The class ends ten seconds after leaving the call, or when the tab is closed or goes elsewhere (up to a minute), and is then
sent. It waits behind a red "!" only if Pip cannot tell who was there or fewer than four lines were said.

## ElevenLabs

Add `ELEVENLABS_API_KEY` to `backend/.env` and restart. That turns on two things:

- **Recordings.** Upload audio under Add a class. The teacher is recognised by who
  talks, asks and starts more; the
  report has a link to swap them.
- **Pip's voice.** Listen and Talk in the student chat use it. Set `ELEVENLABS_VOICE_ID` to change it. Without
  a key they use the computer's own voice.

Talk needs Chrome, Edge or Safari. The browser turns speech into text, and may send the sound to its maker to do so.

What Pip says when tapped is already recorded in `frontend/src/voice` and needs no key.

## Pip in Google Meet

1. Open `chrome://extensions`, turn on **Developer mode**, choose **Load unpacked** and pick the
   `extension` folder. After an update, press the reload arrow on its card.
2. Start Aha!, log in to it in the same browser as the call (Chrome or Brave), then join the class in Meet. Reload the Meet tab if it was already open. Pip appears.
3. Turn on captions, click the Aha! button, confirm that everyone knows, and press **Start saving captions**.
4. While you teach, Pip gives quiet tips, such as when every reply has been "okay". Drag Pip anywhere.
5. The class is sent to Aha! by itself when you press **Stop and send**, leave the call or close the tab. The owner
   and the teacher who taught it both get the report.

If Pip cannot tell which student or chapter it was, the Aha! button shows **!** and asks. Plan the class with its Meet
link under Schedule to avoid that. If Aha! is closed or you are logged out, the captions wait in Chrome and are sent later.
Saving never starts by itself: someone has to confirm that everyone knows.

Only you see Pip, unless you share the Meet tab or your whole screen. Pip makes no sound in a call. Meet
has no API for captions, so they are read from the page. If Google changes it, fix `extension/captions.js`.

## Before real students use it

Aha! runs on one computer, so join links open only there. To let others in, put it on a server with HTTPS.
Classes contain children's voices and words. Transcripts go to the Manthan gateway, and
recordings and spoken answers go to ElevenLabs, so get consent from parents first.
