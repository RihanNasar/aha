import { useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { api, day, useApi, working, type Chapter, type Meeting, type People, type Recap, type Session, type SessionBrief } from './api'
import { Loading, PageHead } from './Mascot'
import { useMe } from './me'
import { Transcript } from './Transcript'
import { DateTile, Grade, Notice, STATUS, StatusIcon, Tally } from './ui'

const start = (m: Meeting) => new Date(m.starts_at).getTime()
const isOver = (m: Meeting) => start(m) + m.minutes * 60_000 < Date.now()
const when = (m: Meeting) => new Date(m.starts_at).toLocaleString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })

/** Classes coming up and classes that have been, for whoever is signed in. */
export function Schedule() {
  const me = useMe()
  const staff = me.role !== 'student'
  const { data: meetings, error, reload } = useApi<Meeting[]>('/meetings')
  const [problem, setProblem] = useState('')
  if (!meetings) return error ? <Notice tone="error">{error}</Notice> : <Loading />

  const next = meetings.filter((m) => !isOver(m) && !m.session_id)
  const waiting = meetings.filter((m) => isOver(m) && !m.session_id).reverse()
  const cancel = (m: Meeting) => {
    if (!confirm(`Remove the class with ${me.role === 'teacher' ? m.student : `${m.teacher} and ${m.student}`} on ${when(m)}?`)) return
    api(`/meetings/${m.id}`, { method: 'DELETE' }).then(reload, (e: Error) => setProblem(e.message))
  }
  return (
    <>
      <PageHead
        hero
        title={staff ? <>What’s <em>next?</em></> : <>Your <em>classes</em></>}
        guide={waiting.length ? 'A class is over and has no transcript yet. Add it and I will get to work.' : next.length ? <>Next up: {when(next[0])}.</> : staff ? 'Nothing planned yet. Pick a time below.' : 'Nothing planned yet. Good time to revise.'}
      />
      {staff && (
        <ul className="-mt-2 mb-10 grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-3">
          <Tally n={next.length} one="class coming up" more="classes coming up" icon="calendar" tone="lav" to="#next" />
          <Tally n={waiting.length} one="waiting for a transcript" icon="clock" tone={waiting.length ? 'butter' : 'white'} to="#waiting" />
          <li className="col-span-2 lg:col-span-1">
            <a href="#plan" className="rise flex h-full items-center justify-between gap-4 rounded-[24px] bg-ink p-5 text-white shadow-(--lift)">
              <span><b className="block text-xl leading-tight">Plan a class</b><span className="text-[15px] text-[#c9c5d6]">Pick a time and a Meet link</span></span>
              <span aria-hidden className="grid size-11 shrink-0 place-items-center rounded-full bg-lav text-2xl text-ink">+</span>
            </a>
          </li>
        </ul>
      )}
      {problem && <div className="mb-5"><Notice tone="error">{problem}</Notice></div>}
      <div className={staff ? 'grid items-start gap-x-6 gap-y-12 lg:grid-cols-[1.5fr_1fr] [&>*]:min-w-0' : ''}>
        <div className="space-y-12">
          <section id="next" className="scroll-mt-6">
            <h2 className="heading">Coming up</h2>
            {next.length === 0 ? <p className="mt-2 text-soft">No classes planned.</p> : (
              <ul className="mt-4 space-y-3">
                {next.map((m) => (
                  <li key={m.id} className="panel rise flex flex-wrap items-center gap-x-5 gap-y-3 p-4 pr-5">
                    <DateTile at={m.starts_at} tone="bg-lav" />
                    <MeetingText m={m} />
                    <div className="ml-auto flex flex-wrap items-center justify-end gap-x-4 gap-y-2">
                      <a className="link text-[15px]" href={calendar(m)} target="_blank" rel="noreferrer">Add to Google Calendar</a>
                      {staff && <button className="link text-[15px]" onClick={() => cancel(m)}>Remove</button>}
                      {m.link && <a className="btn btn-main" href={m.link} target="_blank" rel="noreferrer">Join</a>}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
          {waiting.length > 0 && (
            <section id="waiting" className="scroll-mt-6">
              <h2 className="heading">Waiting for a transcript</h2>
              <ul className="mt-4 space-y-3">
                {waiting.map((m) => (
                  <li key={m.id} className="panel tint flex flex-wrap items-center gap-x-5 gap-y-3 !bg-butter p-4 pr-5">
                    <DateTile at={m.starts_at} />
                    <MeetingText m={m} />
                    <div className="ml-auto flex items-center gap-4">
                      {staff && <button className="link text-[15px]" onClick={() => cancel(m)}>Remove</button>}
                      <Link className="btn btn-main" to={`/new?meeting=${m.id}`}>Add transcript</Link>
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          )}
          <section>
            <h2 className="heading">Recent classes</h2>
            <div className="mt-4">{staff ? <StaffRecent /> : <RecentClasses />}</div>
          </section>
        </div>
        {staff && <Plan onDone={reload} />}
      </div>
    </>
  )
}

function MeetingText({ m }: { m: Meeting }) {
  const me = useMe()
  return (
    <div className="min-w-[200px]">
      <p className="text-lg font-bold">{new Date(m.starts_at).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })}<span className="sr-only">, {when(m)}</span></p>
      <p>{me.role === 'student' ? m.teacher : me.role === 'teacher' ? m.student : `${m.teacher} with ${m.student}`}, {m.minutes} minutes</p>
      {(m.chapter || m.note) && <p className="text-[15px] text-soft">{[m.chapter, m.note].filter(Boolean).join('. ')}</p>}
    </div>
  )
}

function calendar(m: Meeting) {
  const stamp = (t: number) => new Date(t).toISOString().replace(/[-:]|\.\d+/g, '')
  return `https://calendar.google.com/calendar/render?${new URLSearchParams({
    action: 'TEMPLATE', text: m.chapter ? `Class: ${m.chapter}` : 'Class', dates: `${stamp(start(m))}/${stamp(start(m) + m.minutes * 60_000)}`, location: m.link ?? '', details: m.note,
  })}`
}

function StaffRecent() {
  const me = useMe()
  const { data } = useApi<SessionBrief[]>('/sessions', (s) => s.some(working))
  if (!data) return <p className="text-soft">Loading…</p>
  if (!data.length) return <p className="text-soft">Classes appear here once a transcript or recording is added. <Link className="link" to="/new">Add a class</Link></p>
  return (
    <ul className="panel divide-y divide-line overflow-hidden">
      {data.slice(0, 12).map((s) => (
        <li key={s.id} className="relative flex items-center justify-between gap-4 px-5 py-3.5 hover:bg-mist">
          <div>
            <Link to={`/classes/${s.id}`} className="font-bold after:absolute after:inset-0">{me.role === 'owner' ? `${s.tutor} with ${s.student}` : s.student}</Link>
            <p className="text-[15px] text-soft">{day(s.created_at)}{s.chapter && `, ${s.chapter}`}{s.added_by && `. Added by ${s.added_by}`}</p>
          </div>
          {s.teaching ? <Grade grade={s.teaching} size="sm" /> : <span className="text-[15px] text-soft">{s.stage === 'failed' ? 'Could not be graded' : 'Grading…'}</span>}
        </li>
      ))}
    </ul>
  )
}

/** The classes a student was in: what came up and how it went, in words and never in scores. */
export function RecentClasses({ limit }: { limit?: number }) {
  const { data } = useApi<Recap[]>('/sessions', (s) => s.some(working))
  const [open, setOpen] = useState<string | null>(null)
  const { data: session } = useApi<Session>(open ? `/sessions/${open}` : null)
  if (!data) return <p className="text-soft">Loading…</p>
  if (!data.length) return <p className="text-soft">Your classes appear here once a transcript or recording is added. <Link className="link" to="/new">Add one</Link></p>
  return (
    <>
      <ul className="grid gap-4 md:grid-cols-3">
        {data.slice(0, limit).map((s) => (
          <li key={s.id} className="panel rise flex flex-col p-5">
            <p className="text-lg font-bold">{day(s.created_at)}</p>
            <p className="text-[15px] text-soft">With {s.tutor}{(s.chapter || s.subject) && `, ${s.chapter ?? s.subject}`}</p>
            {s.stage === 'done' ? (
              <ul className="mt-3 flex-1 space-y-1.5 text-[15px]">
                {s.topics.map((t, i) => (
                  <li key={i} className="flex items-start gap-2"><span className="mt-0.5"><StatusIcon status={t.status} /></span><span>{t.name}<span className="sr-only">: {STATUS[t.status].student}</span></span></li>
                ))}
              </ul>
            ) : <p className="mt-3 flex-1 text-[15px]">{s.stage === 'failed' ? 'This one could not be read. Ask your teacher to try again.' : 'Pip is going through it…'}</p>}
            {s.stage !== 'transcribing' && <button className="link mt-4 self-start text-[15px]" onClick={() => setOpen(s.id)}>Read what was said</button>}
          </li>
        ))}
      </ul>
      {open && session?.id === open && <Transcript session={session} line={0} onClose={() => setOpen(null)} />}
    </>
  )
}

function Plan({ onDone }: { onDone: () => void }) {
  const me = useMe()
  const { data: people } = useApi<People>('/people')
  const { data: chapters } = useApi<Chapter[]>('/chapters')
  const blank = { teacher: '', student: '', chapter_id: '', at: '', minutes: '60', link: '', note: '' }
  const [form, setForm] = useState(blank)
  const [error, setError] = useState('')
  const [saved, setSaved] = useState(false)
  const set = (key: keyof typeof form) => (e: { target: { value: string } }) => { setSaved(false); setForm((f) => ({ ...f, [key]: e.target.value })) }
  async function submit(e: FormEvent) {
    e.preventDefault()
    setError('')
    const { at: time, ...rest } = form
    try {
      await api('/meetings', { json: { ...rest, chapter_id: form.chapter_id || null, link: form.link.trim() || null, minutes: Number(form.minutes), starts_at: new Date(time).toISOString() } })
      setForm({ ...blank, teacher: form.teacher })
      setSaved(true)
      onDone()
    } catch (e) {
      setError((e as Error).message)
    }
  }
  if (people && !people.students.length)
    return <Notice>{me.role === 'owner' ? <>Add a teacher and a student under <Link className="link" to="/people">People</Link> to plan a class.</> : 'You have no students yet. Ask the owner to assign them to you.'}</Notice>
  const label = 'mb-1 block font-bold'
  return (
    <form id="plan" onSubmit={submit} className="panel pop scroll-mt-6 space-y-4 overflow-hidden p-6 lg:sticky lg:top-6">
      <h2 className="heading -mx-6 -mt-6 mb-5 bg-butter px-6 py-4">Plan a class</h2>
      {me.role === 'owner' && <label className="block"><span className={label}>Teacher</span><Names names={people?.teachers} value={form.teacher} onChange={set('teacher')} /></label>}
      <label className="block"><span className={label}>Student</span><Names names={people?.students} value={form.student} onChange={set('student')} /></label>
      <label className="block">
        <span className={label}>Chapter</span>
        <select className="field" value={form.chapter_id} onChange={set('chapter_id')}>
          <option value="">Decide later</option>
          {chapters?.filter((c) => c.stage === 'done').map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}
        </select>
      </label>
      <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_110px] sm:gap-3 [&>*]:min-w-0">
        <label className="block"><span className={label}>Starts</span><input className="field !px-3" type="datetime-local" required value={form.at} onChange={set('at')} /></label>
        <label className="block"><span className={label}>Length</span><select className="field !px-3" value={form.minutes} onChange={set('minutes')}>{[30, 45, 60, 90, 120].map((n) => <option key={n} value={n}>{n} min</option>)}</select></label>
      </div>
      <label className="block">
        <span className={label}>Meeting link <span className="font-normal text-soft">(optional)</span></span>
        <input className="field" type="url" value={form.link} onChange={set('link')} placeholder="https://meet.google.com/…" />
      </label>
      <p className="!mt-1.5 text-[15px] text-soft"><a className="link" href="https://meet.google.com/new" target="_blank" rel="noreferrer">Open a new Google Meet</a>, then paste its address here.</p>
      <label className="block"><span className={label}>Note <span className="font-normal text-soft">(optional)</span></span><input className="field" maxLength={500} value={form.note} onChange={set('note')} placeholder="Bring your lab notebook" /></label>
      {error && <Notice tone="error">{error}</Notice>}
      <button className="btn btn-main w-full">Plan this class</button>
      {saved && <p role="status" className="text-center font-bold">Planned. They will see it when they log in.</p>}
    </form>
  )
}

export function Names({ names, value, onChange }: { names?: string[]; value: string; onChange: (e: { target: { value: string } }) => void }) {
  return (
    <select className="field" required value={value} onChange={onChange}>
      <option value="" disabled>Choose</option>
      {names?.map((n) => <option key={n}>{n}</option>)}
    </select>
  )
}

/** A student's next class, for the top of their study page. */
export function NextClass() {
  const { data } = useApi<Meeting[]>('/meetings')
  const m = data?.find((x) => !isOver(x) && !x.session_id)
  if (!m) return null
  return (
    <p className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2">
      <span><b>Next class:</b> {when(m)} with <span>{m.teacher}</span></span>
      {m.link ? <a className="btn btn-main !px-4 !py-1.5" href={m.link} target="_blank" rel="noreferrer">Join</a> : <Link className="link" to="/schedule">See it</Link>}
    </p>
  )
}

