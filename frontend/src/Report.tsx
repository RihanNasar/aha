import { useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router'
import { api, at, clock, day, useApi, working, type Chapter, type Concept, type Session, type Status } from './api'
import { Detail } from './Detail'
import { Loading, PageHead } from './Mascot'
import { useMe } from './me'
import { Strip, Timeline } from './Timeline'
import { Transcript } from './Transcript'
import { VerdictCard } from './Verdict'
import { GapKey, GapTrack, Grade, Notice, PARTS, StatusIcon, StatusLabel } from './ui'

const ORDER: Status[] = ['red', 'amber', 'insufficient', 'green']

export function Report() {
  const { id = '' } = useParams()
  const navigate = useNavigate()
  const me = useMe()
  const [params, setParams] = useSearchParams()
  const { data: session, error, reload } = useApi<Session>(`/sessions/${id}`, working)
  const { data: chapters } = useApi<Chapter[]>('/chapters')
  // Advice on the teacher's screen links straight to the line it is about.
  const [line, setLine] = useState<number | null>(() => (params.has('line') ? Number(params.get('line')) : null))
  const [problem, setProblem] = useState('')

  if (!session) return error ? <Notice tone="error">{error}</Notice> : <Loading />

  const act = (work: Promise<unknown>) => {
    setProblem('')
    return work.then(reload, (e: Error) => setProblem(e.message))
  }
  const rerun = (swap: boolean) => act(api(`/sessions/${id}/rerun`, { json: { swap_speakers: swap } }))
  const compare = (chapter_id: string) => act(api(`/sessions/${id}/rerun`, { json: { chapter_id } }))
  const ready = chapters?.filter((c) => c.stage === 'done') ?? []
  const remove = () => {
    if (!confirm(`Delete this class with ${session.student}? The transcript, recording and report go too. This cannot be undone.`)) return
    api(`/sessions/${id}`, { method: 'DELETE' }).then(() => navigate('/'), (e: Error) => setProblem(e.message))
  }

  const worst = session.concepts
    .filter((c) => !c.disputed)
    .sort((a, b) => ORDER.indexOf(a.status) - ORDER.indexOf(b.status) || (a.comprehension_score ?? 0) - (b.comprehension_score ?? 0))[0]
  const selected = session.concepts.find((c) => c.id === params.get('concept')) ?? worst ?? session.concepts[0]
  const select = (c: Concept) => {
    setParams({ concept: c.id }, { replace: true, preventScrollReset: true })
    // On a phone the detail sits below the list, so bring it into view.
    if (innerWidth < 1024) setTimeout(() => document.getElementById('detail')?.scrollIntoView({ behavior: 'smooth' }), 30)
  }

  return (
    <>
      <PageHead
        label={`Class on ${day(session.created_at)}`}
        title={headline(session, worst)}
        mood={working(session) ? 'think' : worst?.status === 'green' ? 'cool' : null}
        guide={working(session) ? 'Reading every line. This is the fun part.' : worst && nudge(worst)}
        side={session.teaching && <div><p className="mb-1.5 text-[15px]">Teaching grade</p><Grade grade={session.teaching} /></div>}
      >
        <p>
          <Link className="link" to={at('teacher', session.tutor)}>{session.tutor}</Link> with{' '}
          {me.role === 'owner' ? <Link className="link" to={at('student', session.student)}>{session.student}</Link> : <b>{session.student}</b>}
          {(session.chapter || session.subject) && `, ${session.chapter ?? session.subject}`}
          {session.added_by && `. Added by ${session.added_by}`}
        </p>
      </PageHead>
      {(problem || error) && <div className="mt-4"><Notice tone="error">{problem || error}</Notice></div>}

      {working(session) && <Progress session={session} />}
      {session.stage === 'failed' && (
        <div className="mt-6 max-w-2xl">
          <Notice tone="error">{session.error}</Notice>
          <div className="mt-4 flex gap-3">
            <button className="btn btn-main" onClick={() => rerun(false)}>Run it again</button>
            <button className="btn btn-quiet" onClick={remove}>Delete class</button>
          </div>
        </div>
      )}

      {session.stage === 'done' && selected && (
        <>
          {!session.chapter_id && ready.length > 0 && (
            <div className="panel mb-6 flex flex-wrap items-center gap-x-4 gap-y-2 px-5 py-4">
              <label className="contents"><span className="flex-1 basis-64"><b>Which chapter was this?</b> Pick it and the class is graded against the book.</span>
                <select className="field !w-auto max-w-full" value="" onChange={(e) => void compare(e.target.value)}>
                  <option value="" disabled>Choose a chapter</option>
                  {ready.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}
                </select>
              </label>
            </div>
          )}
          {session.verdict && <VerdictCard verdict={session.verdict} onLine={setLine} />}
          <Timeline session={session} selected={selected} onSelect={select} onLine={setLine} />
          <div className="mt-6 grid items-start gap-6 lg:grid-cols-[340px_1fr]">
            <nav aria-label="Concepts" className="lg:sticky lg:top-6">
              <ul className="panel space-y-1 p-2">
                {session.concepts.map((c) => (
                  <li key={c.id}>
                    <button
                      onClick={() => select(c)}
                      aria-current={c === selected || undefined}
                      className={`w-full rounded-[18px] px-4 py-3 text-left transition-colors ${c === selected ? 'bg-lav' : 'hover:bg-mist'} ${c.disputed ? 'opacity-55' : ''}`}
                    >
                      <span className="block text-[17px] font-semibold">{c.name}</span>
                      <span className="mt-1 mb-2 block">
                        {c.disputed ? <span className="text-[15px]">Marked as wrong</span> : <StatusLabel status={c.status} />}
                      </span>
                      <GapTrack concept={c} />
                    </button>
                  </li>
                ))}
              </ul>
              <div className="mt-3 px-1"><GapKey /></div>
            </nav>
            <Detail
              key={selected.id}
              concept={selected}
              chapter={chapters?.find((c) => c.id === session.chapter_id)}
              session={session}
              onLine={setLine}
              onDispute={() => {
                // Stay on this concept: once disputed it is no longer the default one.
                setParams({ concept: selected.id }, { replace: true, preventScrollReset: true })
                void act(api(`/concepts/${selected.id}/dispute`, { json: { disputed: !selected.disputed } }))
              }}
            />
          </div>
          <Feedback session={session} onLine={setLine} />
          {session.engagement && <Strip e={session.engagement} session={session} />}
          <footer className="mt-8 flex flex-wrap items-center gap-x-5 gap-y-2 text-[15px]">
            <button className="link" onClick={() => setLine(selected.start_line)}>Read the transcript</button>
            <button className="link" onClick={() => rerun(false)}>Grade it again</button>
            {session.has_audio && <button className="link" onClick={() => rerun(true)}>Teacher and student are swapped</button>}
            <button className="link" onClick={remove}>Delete class</button>
            <span className="text-soft">
              Every quote was matched to the transcript.
              {session.quotes_dropped > 0 && ` ${session.quotes_dropped} that did not match ${session.quotes_dropped === 1 ? 'was' : 'were'} removed.`}
            </span>
          </footer>
        </>
      )}
      {line !== null && <Transcript session={session} line={line} onClose={() => setLine(null)} />}
    </>
  )
}

function Feedback({ session: { tips, teaching, tutor, transcript }, onLine }: { session: Session; onLine: (line: number) => void }) {
  if (!tips.went_well && !tips.do_better.length) return null
  const where = (line: number) => <button className="link text-[15px]" onClick={() => onLine(line)}>at {clock(transcript[line].start)}</button>
  return (
    <section className="mt-14">
      <h2 className="heading">For {tutor}’s next class</h2>
      <div className="mt-3 grid items-start gap-6 lg:grid-cols-[1fr_340px]">
        <ul className="panel divide-y divide-line">
          {tips.went_well && (
            <li className="p-5"><h3 className="font-bold">Keep doing this</h3><p className="mt-0.5">{tips.went_well.text} {where(tips.went_well.line)}</p></li>
          )}
          {tips.do_better.map((t, i) => (
            <li key={t.text} className="p-5">{i === 0 && <h3 className="mb-0.5 font-bold">Try this</h3>}<p>{t.text} {where(t.line)}</p></li>
          ))}
        </ul>
        {teaching && (
          <div className="panel p-5">
            <h3 className="font-bold">What made the grade</h3>
            <dl className="mt-2 space-y-1.5 text-[15px]">
              {PARTS.map((p) => (
                <div key={p.key} className="flex justify-between gap-4" title={p.means}><dt>{p.label}</dt><dd className="font-semibold">{teaching.parts[p.key] ?? 'No data'}</dd></div>
              ))}
            </dl>
          </div>
        )}
      </div>
    </section>
  )
}

function headline(session: Session, worst?: Concept) {
  if (session.stage !== 'done') return session.stage === 'failed' ? 'This class could not be graded' : 'Grading this class'
  if (!worst) return 'Class report'
  if (worst.status === 'red') return <>{worst.name} <em>did not land</em></>
  if (worst.status === 'amber') return <>{worst.name} <em>is still shaky</em></>
  if (worst.status === 'insufficient') return <>{worst.name}: <em>not enough evidence</em></>
  return <>It all <em>clicked!</em></>
}

function nudge({ status, reteach_plan }: Concept) {
  if (status === 'green') return 'Aha! Every topic landed.'
  if (status === 'insufficient') return '“Okay” is not an answer. Ask for it in their own words.'
  return reteach_plan ? 'There is a ready opener for the next class below.' : 'Worth another go next class.'
}

function Progress({ session }: { session: Session }) {
  const steps = [
    ...(session.has_audio ? [['transcribing', 'Writing out the recording and separating the two voices']] : []),
    ['analysing', session.chapter_id ? 'Comparing the class with the chapter and checking every quote' : 'Finding the concepts and checking every quote against the transcript'],
  ]
  const at = steps.findIndex(([s]) => s === session.stage)
  return (
    <div className="panel mt-6 max-w-2xl p-6" role="status">
      <ol className="space-y-3">
        {steps.map(([stage, label], i) => (
          <li key={stage} className={`flex items-center gap-3 ${i > at ? 'text-soft' : 'font-semibold'}`}>
            {i < at ? <StatusIcon status="green" /> : (
              <span className={`size-[18px] shrink-0 rounded-full border-[3px] border-line ${i === at ? 'animate-spin border-t-accent' : ''}`} />
            )}
            {label}
          </li>
        ))}
      </ol>
      <p className="mt-4 text-soft">This usually takes about a minute. You can leave this page and come back.</p>
    </div>
  )
}
