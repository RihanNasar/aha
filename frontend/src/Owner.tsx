import { Link } from 'react-router'
import { at, day, useApi, working, type Chapter, type Overview, type People, type SessionBrief } from './api'
import { TAUGHT, Trend, TrendKey, UNDERSTOOD } from './charts'
import { ClassList } from './ClassList'
import { Guide, Loading, PageHead, Underlined } from './Mascot'
import { useMe } from './me'
import { VerdictTag } from './Verdict'
import { Avatar, Bar, Dial, Grade, HowGraded, Notice, PARTS, STATUS, StatusIcon } from './ui'

export function Owner() {
  const { data, error } = useApi<Overview>('/overview')
  const { data: all } = useApi<SessionBrief[]>('/sessions', (s) => s.some(working))
  if (!data) return error ? <Notice tone="error">{error}</Notice> : <Loading />
  if (!data.classes)
    return <FirstSteps classes={all ?? []} />

  const times = data.sessions.map((s) => new Date(s.created_at).getTime())
  const range: [number, number] = [Math.min(...times), Math.max(...times)]
  const last = [...data.teachers].filter((t) => t.grade.score !== null).sort((a, b) => a.grade.score! - b.grade.score!)[0]
  const weakest = last && PARTS.filter((p) => last.grade.parts[p.key] !== null).sort((a, b) => last.grade.parts[a.key]! - last.grade.parts[b.key]!)[0]
  return (
    <>
      <header className="stage-lav grid gap-8 p-6 sm:p-9 xl:grid-cols-[1fr_auto] xl:items-center">
        <div>
          <h1 className="title">Is it <Underlined>clicking?</Underlined></h1>
          <p className="mt-4 max-w-[34em] text-[17px]">{summary(data)}</p>
          {weakest && <div className="mt-6"><Guide>Start with <Link className="link" to={at('teacher', last.name)}>{last.name}</Link>. “{weakest.label}” has the most room to grow.</Guide></div>}
        </div>
        <dl className="grid gap-x-9 gap-y-4 pop rounded-[24px] bg-white p-6 sm:grid-cols-2 sm:p-7">
          <Score label="Teaching" value={data.teaching} color={TAUGHT} />
          <Score label="Understanding" value={data.understanding} color={UNDERSTOOD} />
        </dl>
      </header>

      <ul className="mt-6 grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-4">
        <Count n={data.classes} one="class graded" more="classes graded" icon="calendar" tone="from-[#8f82ff] to-[#5a4fe0] text-white" to="#classes" />
        <Count n={data.reteach.length} one="topic to teach again" more="topics to teach again" icon="again" tone="from-[#ff8674] to-[#ffb199]" to="#stuck" />
        <Count n={data.teachers.length} one="teacher" more="teachers" icon="board" tone="from-[#ffd071] to-[#ffe5ab]" to="#teachers" />
        <Count n={data.students.length} one="student" more="students" icon="people" tone="from-[#7fd8b4] to-[#bdeed7]" to="#students" />
      </ul>

      <section id="teachers" className="mt-12 scroll-mt-6">
        <h2 className="heading">Teachers</h2>
        <ul className="mt-4 space-y-4">
          {data.teachers.map((t) => (
            <li key={t.name} className="panel rise relative grid grid-cols-[1fr_auto] items-center gap-x-5 gap-y-4 px-5 py-5 sm:px-6 lg:grid-cols-[270px_1fr_auto]">
              <div className="flex items-center gap-3.5">
                <Avatar name={t.name} size="size-12 text-xl" />
                <div className="min-w-0">
                  <Link to={at('teacher', t.name)} className="text-lg leading-tight font-bold after:absolute after:inset-0">{t.name}</Link>
                  <span className="ml-2 text-[15px] text-soft">{t.classes} {t.classes === 1 ? 'class' : 'classes'}</span>
                  {t.verdict && <span className="mt-1 block"><VerdictTag verdict={t.verdict} /></span>}
                </div>
              </div>
              <dl className="col-span-2 grid grid-cols-2 gap-x-5 gap-y-3 text-sm sm:grid-cols-5 lg:col-span-1">
                {PARTS.map((p) => {
                  const v = t.grade.parts[p.key]
                  return (
                    <div key={p.key} className="flex flex-col justify-end" title={p.means}>
                      <dt className="leading-tight text-soft">{p.label}</dt>
                      <dd className="mt-1">{v === null ? <span className="text-soft">No data</span> : <><b className="mb-1.5 block text-base">{v}</b><Bar value={v} /></>}</dd>
                    </div>
                  )
                })}
              </dl>
              <div className="col-start-2 row-start-1 lg:col-start-3"><Grade grade={t.grade} /></div>
            </li>
          ))}
        </ul>
      </section>

      <section className="mt-12">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <h2 className="heading">Class by class</h2>
          <TrendKey />
        </div>
        <div className="mt-4 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {data.teachers.map((t) => (
            <figure key={t.name} className="panel px-5 pt-4 pb-2">
              <figcaption className="mb-2 text-lg font-bold">{t.name}</figcaption>
              <Trend label={t.name} range={range} sessions={data.sessions.filter((s) => s.tutor === t.name)} />
            </figure>
          ))}
        </div>
        <details className="mt-3 text-[15px]">
          <summary className="cursor-pointer text-soft">Show as a table</summary>
          <table className="panel mt-2 w-full max-w-2xl text-left [&_td]:px-4 [&_td]:py-1.5 [&_th]:px-4 [&_th]:py-2">
            <thead><tr><th>Date</th><th>Class</th><th>Teaching</th><th>Understood</th></tr></thead>
            <tbody>
              {data.sessions.map((s) => (
                <tr key={s.id} className="border-t border-line">
                  <td>{day(s.created_at)}</td>
                  <td>{s.tutor} with {s.student}</td>
                  <td>{s.teaching?.score ?? 'None'}</td>
                  <td>{s.understood ?? 'Not shown'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </details>
      </section>

      <div className="mt-12 grid items-start gap-x-6 gap-y-10 lg:grid-cols-[1fr_1.7fr] [&>*]:min-w-0">
        <section id="students" className="scroll-mt-6">
          <h2 className="heading">Students</h2>
          <p className="text-[15px] text-soft">Graded on what they last showed in each topic.</p>
          <ul className="panel mt-3 divide-y divide-line overflow-hidden">
            {data.students.map((s) => (
              <li key={s.name} className="relative flex items-center justify-between gap-4 px-5 py-3.5 hover:bg-mist">
                <Avatar name={s.name} />
                <div className="flex-1">
                  <Link to={at('student', s.name)} className="font-semibold after:absolute after:inset-0">{s.name}</Link>
                  <p className="text-[15px] text-soft">
                    Showed {s.grade.shown} of {s.grade.topics} topics taught{s.revisit > 0 && `, ${s.revisit} to revisit`}
                  </p>
                </div>
                <Grade grade={s.grade} size="sm" />
              </li>
            ))}
          </ul>
        </section>
        <div id="stuck" className="scroll-mt-6 space-y-10">
          {data.grids.map((g) => <Grid key={g.id} grid={g} />)}
        </div>
      </div>

      <section id="classes" className="mt-12 scroll-mt-6">
        <h2 className="heading">Classes</h2>
        <div className="mt-3"><ClassList sessions={all ?? data.sessions} /></div>
      </section>
      <HowGraded />
    </>
  )
}

/** What a new institute does next. Each step ticks itself off. */
function FirstSteps({ classes }: { classes: SessionBrief[] }) {
  const me = useMe()
  const { data: people } = useApi<People>('/people')
  const { data: chapters } = useApi<Chapter[]>('/chapters')
  if (!people || !chapters) return <Loading />
  const steps = [
    { done: people.teachers.length > 0 && people.students.length > 0, title: 'Add your people', text: 'Add teachers and students, choose who teaches whom, and send each of them a link to join.', to: '/people' },
    { done: chapters.length > 0, title: 'Add a chapter', text: 'Upload the PDF you teach from. Classes are graded against it and students study from it.', to: '/materials' },
    { done: classes.length > 0, title: 'Add a class', text: 'Paste a transcript, upload a recording, or bring Pip along to Google Meet with the extension.', to: '/new' },
  ]
  const now = steps.findIndex((s) => !s.done)
  return (
    <>
      <PageHead label={me.institute} title={<>Three steps to <em>Aha!</em></>} guide={`Hi ${me.name}! ${now < 0 ? 'The first report is on its way.' : 'I will tick these off as you go.'}`}>
        <p>After that, grades and graphs for every teacher and student appear here.</p>
      </PageHead>
      <ol className="mx-auto max-w-3xl space-y-4">
        {steps.map((s, i) => (
          <li key={s.title} className="panel flex flex-wrap items-start gap-4 p-6">
            {s.done ? <StatusIcon status="green" size={32} /> : <span className="grid size-8 shrink-0 place-items-center rounded-full bg-lav font-bold">{i + 1}</span>}
            <div className="min-w-[200px] flex-1"><h2 className="text-xl font-bold">{s.title}</h2><p className="text-soft">{s.text}</p></div>
            {!s.done && <Link to={s.to} className={`btn ${i === now ? 'btn-main' : 'btn-quiet'}`}>{s.title}</Link>}
          </li>
        ))}
      </ol>
      {classes.length > 0 && <div className="mx-auto mt-10 max-w-3xl"><ClassList sessions={classes} /></div>}
    </>
  )
}

/** Topics down, students across, latest result in each cell. A whole red row is a teaching problem. */
function Grid({ grid: g }: { grid: Overview['grids'][number] }) {
  return (
    <section>
      <h2 className="heading">Where students get stuck</h2>
      <p className="text-[15px] text-soft">{g.title}. Pick a result to see what was said.</p>
      <div className="panel mt-3 overflow-x-auto">
        <table className="w-full text-left text-[15px]">
          <thead>
            <tr className="border-b border-line [&>th]:px-3 [&>th]:py-2.5">
              <th className="!pl-5 font-normal text-soft">Topic</th>
              {g.students.map((s) => <th key={s} className="font-semibold">{s}</th>)}
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {g.topics.map((t) => (
              <tr key={t.id}>
                <td className="py-2 pr-3 pl-5">{t.name}</td>
                {t.cells.map((c, i) => (
                  <td key={g.students[i]} className="p-1">
                    {c ? (
                      <Link
                        to={`/classes/${c.session_id}?concept=${c.concept_id}`}
                        className="flex items-center gap-2 rounded-md px-2 py-1.5 whitespace-nowrap hover:bg-canvas"
                        title={`${g.students[i]}, ${t.name}: ${STATUS[c.status].label}`}
                      >
                        <StatusIcon status={c.status} />
                        {c.score === null ? <span className="text-soft">Not shown</span> : <span className="font-semibold">{c.score}</span>}
                      </Link>
                    ) : <span className="px-2 whitespace-nowrap text-soft">Not taught</span>}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-sm text-soft">
        {(['green', 'amber', 'red', 'insufficient'] as const).map((s) => (
          <span key={s} className="flex items-center gap-1.5"><StatusIcon status={s} size={14} />{STATUS[s].label}</span>
        ))}
      </p>
    </section>
  )
}

const COUNT_ICONS = {
  calendar: <path d="M4 9h16M8 3v4M16 3v4M6 5h12a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2zm3 9 2 2 4-4" />,
  again: <path d="M4 12a8 8 0 1 0 2.500-5.800L4 8.500M4 4v4.500h4.500" />,
  board: <path d="M3 5h18v11H3zM12 16v4M8 20h8M7 9h6M7 12h3" />,
  people: <path d="M9 11.500a3.500 3.500 0 1 0 0-7 3.500 3.500 0 0 0 0 7zM2.500 20c.4-3.800 3-6 6.500-6s6.100 2.200 6.500 6M16 4.800a3.500 3.500 0 0 1 0 6.400M18 14.500c2 .8 3.200 2.700 3.500 5.500" />,
}
/** One number that matters, which jumps to the part of the page behind it. */
function Count({ n, one, more, icon, tone, to }: { n: number; one: string; more: string; icon: keyof typeof COUNT_ICONS; tone: string; to: string }) {
  return (
    <li>
      <a href={to} className={`rise relative block h-full overflow-hidden rounded-[24px] bg-linear-to-br p-5 shadow-(--lift) ${tone}`}>
        <svg viewBox="0 0 24 24" aria-hidden fill="none" stroke="currentColor" strokeWidth="1.500" strokeLinecap="round" strokeLinejoin="round" className="absolute -right-3 -bottom-4 size-24 -rotate-12 opacity-20">{COUNT_ICONS[icon]}</svg>
        <b className="block text-[44px] leading-none tracking-[-0.05em]">{n}</b>
        <span className="mt-2 block leading-tight font-semibold">{n === 1 ? one : more}</span>
      </a>
    </li>
  )
}

function Score({ label, value, color }: { label: string; value: number | null; color: string }) {
  return (
    <div className="flex items-center gap-4 sm:flex-col sm:gap-3">
      <dd className="order-first"><Dial value={value} color={color} size="size-24 sm:size-32" /></dd>
      <dt className="sm:text-center"><b className="block text-[17px]">{label}</b><span className="text-sm text-soft">{value === null ? 'nothing to grade yet' : 'average out of 100'}</span></dt>
    </div>
  )
}

/** The state of things in a sentence. */
function summary(d: Overview) {
  const n = d.reteach.length
  return n ? `${n} ${n === 1 ? 'topic has' : 'topics have'} not landed yet. Each one opens with a ready plan for the next class.` : 'Every topic your students were asked about has landed.'
}
