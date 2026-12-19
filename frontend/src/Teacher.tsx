import { Link, useParams } from 'react-router'
import { clock, day, useApi, working, type Chapter, type TeacherPage } from './api'
import { TAUGHT, Trend, TrendKey } from './charts'
import { ClassList } from './ClassList'
import { Loading, PageHead } from './Mascot'
import { VerdictCard } from './Verdict'
import { Bar, Dial, HowGraded, Notice, PageLink, PARTS, StatusIcon } from './ui'

export function Teacher() {
  const { name = '' } = useParams()
  const { data, error } = useApi<TeacherPage>(`/teachers/${encodeURIComponent(name)}`, (t) => t.sessions.some(working))
  const { data: chapters } = useApi<Chapter[]>('/chapters')
  if (!data) return error ? <Notice tone="error">{error}</Notice> : <Loading />

  const graded = data.sessions.filter((s) => s.teaching)
  if (!graded.length)
    return (
      <>
        <PageHead label="Teacher" title={name} mood="listen" guide="Advice appears here once a class has been graded." />
        {data.sessions.length ? <ClassList sessions={data.sessions} forTeacher /> : <p>No classes yet. <Link className="link" to="/new">Add a class</Link> or <Link className="link" to="/schedule">plan one</Link>.</p>}
      </>
    )

  const { parts } = data.grade
  const known = PARTS.filter((p) => parts[p.key] !== null)
  const weakest = known.length ? known.reduce((a, b) => (parts[b.key]! < parts[a.key]! ? b : a)) : null
  const pages = (id: string) => chapters?.find((c) => c.id === id)?.pages
  const chapterOf = (session: string) => data.sessions.find((s) => s.id === session)?.chapter_id ?? ''

  return (
    <>
      <PageHead
        hero
        label={name}
        title={<>Tomorrow’s <em>opener</em></>}
        guide={weakest ? <>“{weakest.label}” has the most room to grow. One small change is plenty.</> : 'One small change is plenty.'}
      >
        <p>{name}, here is what to work on next.</p>
      </PageHead>
      {data.verdict && <VerdictCard verdict={data.verdict} />}
      <div className="grid items-start gap-6 lg:grid-cols-[1.5fr_1fr]">
        <section>
          <h2 className="heading">Try this in your next class</h2>
          {data.tips.length === 0 ? (
            <div className="mt-3"><Notice>No advice from your graded classes yet. Grade an older class again to get some.</Notice></div>
          ) : (
            <ol className="panel pop mt-4 divide-y divide-line">
              {data.tips.map((t, i) => (
                <li key={t.text} className="grid grid-cols-[32px_1fr] gap-x-4 p-6">
                  <span className="grid size-8 place-items-center rounded-full bg-lav font-bold">{i + 1}</span>
                  <div>
                    <p className="text-[17px]">{t.text}</p>
                    <p className="mt-2 text-[15px] text-soft">
                      With {t.student} at <Link className="link" to={`/classes/${t.session_id}?line=${t.line}`}>{clock(t.said.start)}</Link> you said{' '}
                      <span className="font-quote">“{short(t.said.text)}”</span>
                    </p>
                  </div>
                </li>
              ))}
            </ol>
          )}
          {data.went_well && (
            <div className="panel mt-5 flex gap-4 tint !bg-[#d9f3e4] p-6">
              <StatusIcon status="green" size={28} />
              <div>
                <h3 className="font-bold">Keep doing this</h3>
                <p className="mt-0.5">
                  {data.went_well.text}{' '}
                  <Link className="link text-[15px]" to={`/classes/${data.went_well.session_id}?line=${data.went_well.line}`}>See it</Link>
                </p>
              </div>
            </div>
          )}
        </section>

        <section className="panel p-6">
          <div className="flex items-center gap-5">
            <Dial value={data.grade.score} color={TAUGHT} />
            <div>
              <h2 className="heading">Grade {data.grade.letter}</h2>
              <p className="text-[15px] text-soft">Your teaching, out of 100, from {graded.length} {graded.length === 1 ? 'class' : 'classes'}</p>
            </div>
          </div>
          <ul className="mt-5 space-y-3.5">
            {PARTS.map((p) => (
              <li key={p.key}>
                <p className="mb-1 flex justify-between gap-3 text-[15px] font-semibold">
                  <span>{p.label}{p === weakest && <span className="ml-2 rounded-full bg-butter px-2.5 py-0.5 text-sm font-normal whitespace-nowrap">Most room to grow</span>}</span>
                  <span>{parts[p.key] ?? 'No data'}</span>
                </p>
                <Bar value={parts[p.key]} />
                <p className="mt-1 text-sm text-soft">{p.means}</p>
              </li>
            ))}
          </ul>
        </section>
      </div>

      {data.differs.length > 0 && (
        <section className="mt-12">
          <h2 className="heading">Put right with your students</h2>
          <ul className="mt-3 grid gap-3 md:grid-cols-2">
            {data.differs.map((d) => (
              <li key={d.session_id + d.line} className="panel p-5">
                <p className="font-semibold">{d.note}</p>
                <dl className="mt-3 space-y-2 text-[15px]">
                  <div>
                    <dt className="text-soft">You said to {d.student} (<Link className="link" to={`/classes/${d.session_id}?line=${d.line}`}>see it</Link>)</dt>
                    <dd className="font-quote">“{d.quote}”</dd>
                  </div>
                  <div>
                    <dt className="text-soft">The book, <PageLink chapter={chapterOf(d.session_id)} page={d.page} pages={pages(chapterOf(d.session_id))} /></dt>
                    <dd className="font-quote">“{d.book_quote}”</dd>
                  </div>
                </dl>
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="mt-12 grid items-start gap-x-6 gap-y-10 lg:grid-cols-2">
        <section>
          <h2 className="heading">Teach again</h2>
          {data.reteach.length === 0 ? <p className="mt-2 text-soft">Nothing waiting right now.</p> : (
            <ul className="panel mt-3 divide-y divide-line overflow-hidden">
              {data.reteach.map((r) => (
                <li key={r.id} className="relative flex items-center gap-3 px-5 py-3 hover:bg-mist">
                  <StatusIcon status={r.status} size={20} />
                  <div>
                    <Link to={`/classes/${r.session_id}?concept=${r.id}`} className="font-semibold after:absolute after:inset-0">{r.name}</Link>
                    <p className="text-[15px] text-soft">{r.student}, {day(r.created_at)}. Opens with a ready plan</p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
        <section>
          <h2 className="heading">Still to cover</h2>
          {data.to_cover.length === 0 ? <p className="mt-2 text-soft">Nothing left over from the chapters you have started.</p> : (
            <ul className="panel mt-3 divide-y divide-line">
              {data.to_cover.map((t) => (
                <li key={t.student + t.chapter_id + t.topic}>
                  <details className="px-5 py-3">
                    <summary className="cursor-pointer">
                      <span className="font-semibold">{t.topic}</span>{' '}
                      <span className="text-[15px] text-soft">{t.student}, {t.ideas.length} {t.ideas.length === 1 ? 'idea' : 'ideas'} left</span>
                    </summary>
                    <ul className="mt-2 list-disc space-y-1.5 pl-8 text-[15px]">
                      {t.ideas.map((i) => <li key={i.id}>{i.text} <PageLink chapter={t.chapter_id} page={i.page} pages={pages(t.chapter_id)} /></li>)}
                    </ul>
                  </details>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {graded.length > 1 && (
        <section className="mt-12">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <h2 className="heading">How your classes are moving</h2>
            <TrendKey />
          </div>
          <div className="panel mt-3 px-4 pt-4 pb-2"><Trend label="Your classes" sessions={graded} height={200} /></div>
        </section>
      )}
      <section className="mt-12">
        <h2 className="heading">Your classes</h2>
        <div className="mt-3"><ClassList sessions={data.sessions} forTeacher /></div>
      </section>
      <HowGraded />
    </>
  )
}

const short = (s: string) => (s.length > 130 ? `${s.slice(0, 130).trimEnd()}…` : s)
