import { useState, type FormEvent, type ReactNode } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { api, day, useApi, type Chapter, type Meeting, type People } from './api'
import { addChapter } from './Materials'
import { PageHead } from './Mascot'
import { useMe } from './me'
import { Names } from './Schedule'
import { Notice } from './ui'

export function AddClass() {
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const { data: config } = useApi<{ llm: boolean; stt: string | null }>('/config')
  const { data: people } = useApi<People>('/people')
  const { data: chapters, reload } = useApi<Chapter[]>('/chapters', (c) => c.some((x) => x.stage === 'reading'))
  const me = useMe()
  const { data: meetings } = useApi<Meeting[]>(params.has('meeting') ? '/meetings' : null)
  const meeting = meetings?.find((m) => m.id === params.get('meeting') && !m.session_id)
  const [typed, setForm] = useState({ tutor: me.role === 'teacher' ? me.name : '', student: me.role === 'student' ? me.name : '', subject: '', transcript: '' })
  const [picked, setPicked] = useState<string | null>(params.get('chapter'))
  const [mode, setMode] = useState<'paste' | 'audio'>('paste')
  const [file, setFile] = useState<File | null>(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState<'' | 'sending' | 'pdf'>('')

  const form = meeting ? { ...typed, tutor: meeting.teacher, student: meeting.student } : typed
  const asks = (['tutor', 'student'] as const).filter((r) => (r === 'tutor' ? me.role !== 'teacher' : me.role !== 'student'))
  const nobody = people && asks.find((r) => !people[r === 'tutor' ? 'teachers' : 'students'].length)

  // The newest chapter is the likely one. An empty string means the class has no chapter.
  const chapterId = picked ?? meeting?.chapter_id ?? chapters?.find((c) => c.stage === 'done')?.id ?? ''
  const reading = chapters?.find((c) => c.id === chapterId)?.stage === 'reading'
  const set = (key: keyof typeof form) => (e: { target: { value: string } }) => setForm((f) => ({ ...f, [key]: e.target.value }))
  const missing = [
    !form.tutor.trim() && 'the teacher',
    !form.student.trim() && 'the student',
    mode === 'paste' ? !form.transcript.trim() && 'the transcript' : !file && 'the recording',
  ].filter(Boolean)

  async function upload(pdf?: File) {
    if (!pdf) return
    setError('')
    setBusy('pdf')
    await addChapter(pdf).then((id) => { setPicked(id); reload() }, (e: Error) => setError(e.message))
    setBusy('')
  }
  async function readText(f?: File) {
    if (!f) return
    const transcript = await f.text()
    setForm((v) => ({ ...v, transcript }))
  }
  async function submit(e: FormEvent) {
    e.preventDefault()
    // Cloudflare turns away anything over 100 MB before it reaches Aha!.
    if (mode === 'audio' && file && file.size > 99e6 && location.hostname !== 'localhost') return setError('Online, a recording can be at most 100 MB. Save it as an MP3 to make it smaller.')
    setError('')
    setBusy('sending')
    const body = new FormData()
    body.set('tutor', form.tutor)
    body.set('student', form.student)
    body.set('chapter_id', chapterId)
    if (meeting) body.set('meeting_id', meeting.id)
    if (!chapterId) body.set('subject', form.subject)
    if (mode === 'paste') body.set('transcript', form.transcript)
    else if (file) body.set('audio', file)
    try {
      const { id } = await api<{ id: string }>('/sessions', { method: 'POST', body })
      navigate(me.role === 'student' ? '/schedule' : `/classes/${id}`)
    } catch (e) {
      setError((e as Error).message)
      setBusy('')
    }
  }

  if (nobody)
    return (
      <PageHead title={<>Who was <em>there?</em></>} guide="A class needs a teacher and a student.">
        <p>{me.role === 'owner' ? <>Add a {nobody === 'tutor' ? 'teacher' : 'student'} under <Link className="link" to="/people">People</Link> first.</> : `You have no ${nobody === 'tutor' ? 'teacher' : 'students'} yet. Ask the owner to assign you.`}</p>
      </PageHead>
    )

  return (
    <form onSubmit={submit}>
      <PageHead hero title={<>How did it <em>go?</em></>} mood={busy ? 'think' : null} guide="Give me the transcript. I will find the moment it clicked.">
        <p>Three steps. Pip grades the class against the chapter and quotes what was said.</p>
      </PageHead>
      <div className="mx-auto max-w-3xl">
      {config && !config.llm && (
        <div className="mt-4"><Notice tone="error">No analysis key is set. Add MANTHAN_API_KEY to backend/.env and restart.</Notice></div>
      )}

      <Step n={1} title="Which chapter was taught?">
        <div className="grid gap-3 sm:grid-cols-2" role="radiogroup" aria-label="Chapter">
          {chapters?.map((c) => (
            <Choice key={c.id} checked={chapterId === c.id} disabled={c.stage === 'failed'} onChange={() => setPicked(c.id)}>
              <span className="font-semibold">{c.title}</span>
              <span className="block text-[15px] text-soft">
                {c.stage === 'reading' ? 'Reading the chapter, about a minute…' : c.stage === 'failed' ? 'Could not be read. See Materials' : `${c.subject}, ${c.topics.length} topics`}
              </span>
            </Choice>
          ))}
          <Choice checked={chapterId === ''} onChange={() => setPicked('')}>
            <span className="font-semibold">No chapter</span>
            <span className="block text-[15px] text-soft">Graded on clarity and understanding only, not on what the book says</span>
          </Choice>
        </div>
        {me.role !== 'student' && <label className="link mt-3 inline-block cursor-pointer text-[15px] has-focus-visible:outline-2">
          <input type="file" accept="application/pdf" className="sr-only" disabled={!!busy} onChange={(e) => { void upload(e.target.files?.[0]); e.target.value = '' }} />
          {busy === 'pdf' ? 'Uploading the PDF…' : 'Add another chapter (PDF)'}
        </label>}
        {chapterId === '' && (
          <label className="mt-4 block">
            <span className="mb-1 block font-semibold">Subject <span className="font-normal text-soft">(optional)</span></span>
            <input className="field" maxLength={120} value={form.subject} onChange={set('subject')} placeholder="Maths, class 10: quadratic equations" />
          </label>
        )}
      </Step>

      <Step n={2} title="Who was there?">
        {meeting ? <p className="rounded-[16px] bg-mist px-5 py-4"><b>{me.role === 'teacher' ? meeting.student : me.role === 'student' ? meeting.teacher : `${meeting.teacher} with ${meeting.student}`}</b>, the class planned for {day(meeting.starts_at)}</p> : <div className="grid gap-4 sm:grid-cols-2">
          {asks.map((key) => (
            <label key={key} className="block">
              <span className="mb-1 block font-semibold">{key === 'student' ? 'Student' : 'Teacher'}</span>
              <Names names={people?.[key === 'tutor' ? 'teachers' : 'students']} value={form[key]} onChange={set(key)} />
            </label>
          ))}
        </div>}
      </Step>

      <Step n={3} title="What was said?">
        <fieldset className="inline-flex rounded-full bg-mist p-1 shadow-[inset_0_1px_3px_rgb(52_36_120/0.12)]">
          <legend className="sr-only">How to add the class</legend>
          {([['paste', 'Transcript'], ['audio', 'Recording']] as const).map(([value, label]) => (
            <label key={value} className="cursor-pointer rounded-full px-4 py-1.5 text-[15px] font-semibold has-checked:bg-ink has-checked:text-white has-checked:shadow-[0_6px_12px_-6px_rgb(22_20_27/0.6)] has-focus-visible:outline-2 has-focus-visible:outline-[#5752f8]">
              <input type="radio" name="mode" className="sr-only" checked={mode === value} onChange={() => setMode(value)} />{label}
            </label>
          ))}
        </fieldset>
        {mode === 'paste' ? (
          <div className="mt-3">
            <textarea
              aria-label="Transcript" className="field font-quote min-h-56 leading-relaxed" value={form.transcript} onChange={set('transcript')}
              placeholder={'Teacher: Why does a key keep its shape?\nStudent: Because its particles are stuck in their positions.'}
            />
            <p className="mt-1.5 text-[15px] text-soft">
              One turn per line, starting with Teacher or Student, or their names. Times are optional. You can also{' '}
              <label className="link cursor-pointer has-focus-visible:outline-2">
                <input type="file" accept=".txt,text/plain" className="sr-only" onChange={(e) => void readText(e.target.files?.[0])} />
                choose a text file
              </label>{me.role === 'student' ? '.' : ', or send a Google Meet class straight from the extension.'}
            </p>
          </div>
        ) : config && !config.stt ? (
          <div className="mt-3">
            <Notice>
              Recordings need a speech-to-text key. Add ELEVENLABS_API_KEY or DEEPGRAM_API_KEY to backend/.env and
              restart the server. Until then, use a transcript.
            </Notice>
          </div>
        ) : (
          <label
            className="mt-3 block cursor-pointer rounded-[22px] border-2 border-dashed border-[#b9b2d0] bg-canvas p-10 text-center hover:bg-mist has-focus-visible:outline-2 has-focus-visible:outline-[#5752f8]"
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => { e.preventDefault(); setFile(e.dataTransfer.files[0] ?? null) }}
          >
            <input type="file" accept="audio/*,.m4a,.mp4,.webm" className="sr-only" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
            <span className="font-semibold">{file ? file.name : 'Drop the recording here, or choose a file'}</span>
            <span className="mt-1 block text-[15px] text-soft">{file ? `${(file.size / 1048576).toFixed(1)} MB` : 'MP3, WAV or M4A with both voices audible'}</span>
          </label>
        )}
      </Step>

      {error && <div className="mt-5"><Notice tone="error">{error}</Notice></div>}
      <div className="panel pop sticky bottom-24 z-20 mt-8 flex flex-wrap items-center gap-4 px-5 py-4 lg:bottom-6">
        <button className="btn btn-main !px-6 !py-3" disabled={missing.length > 0 || !!busy || reading}>{busy === 'sending' ? 'Adding…' : 'Grade this class'}</button>
        <p className="text-[15px] text-soft">
          {reading ? 'Waiting for the chapter to be read' : missing.length > 0 ? `Still needed: ${missing.join(', ')}` : 'Takes about a minute'}
        </p>
      </div>
      </div>
    </form>
  )
}

function Step({ n, title, children }: { n: number; title: string; children: ReactNode }) {
  return (
    <section className="panel mt-5 p-5 first:mt-0 sm:p-7">
      <h2 className="heading mb-5 flex items-center gap-3">
        <span className="grid size-9 shrink-0 place-items-center rounded-full bg-ink text-lg tracking-normal text-white shadow-[0_6px_12px_-6px_rgb(22_20_27/0.6)]">{n}</span>{title}
      </h2>
      {children}
    </section>
  )
}

function Choice({ checked, disabled, onChange, children }: { checked: boolean; disabled?: boolean; onChange: () => void; children: ReactNode }) {
  return (
    <label className={`flex cursor-pointer items-start gap-3 rounded-[18px] bg-canvas px-4 py-3.5 shadow-[inset_0_0_0_1px_rgb(52_36_120/0.1)] transition-all has-checked:bg-lav has-checked:shadow-[inset_0_0_0_2px_var(--color-ink),0_12px_22px_-14px_rgb(52_36_120/0.6)] has-focus-visible:outline-2 has-focus-visible:outline-[#5752f8] ${disabled ? 'opacity-60' : 'hover:bg-mist'}`}>
      <input type="radio" name="chapter" className="mt-1.5 accent-[var(--color-ink)]" checked={checked} disabled={disabled} onChange={onChange} />
      <span>{children}</span>
    </label>
  )
}
