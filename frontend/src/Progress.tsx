import { Link, useParams } from 'react-router'
import { useApi, type Overview } from './api'
import { Trend, TrendKey, UNDERSTOOD } from './charts'
import { ClassList } from './ClassList'
import { Loading, PageHead } from './Mascot'
import { Dial, Notice, STATUS, StatusIcon } from './ui'

/** One student as the owner sees them: the grade, how it moves, and every topic's latest result. */
export function Progress() {
  const { name = '' } = useParams()
  const { data, error } = useApi<Overview>('/overview')
  if (!data) return error ? <Notice tone="error">{error}</Notice> : <Loading />
  const student = data.students.find((s) => s.name === name)
  if (!student)
    return (
      <PageHead label="Student" title={name} mood="listen" guide="I know more once a class has been graded.">
        <p>No graded classes yet. <Link className="link" to="/new">Add a class</Link></p>
      </PageHead>
    )
  const sessions = data.sessions.filter((s) => s.student === name)
  const again = data.reteach.filter((r) => r.student === name)
  const grids = data.grids.filter((g) => g.students.includes(name))
  return (
    <>
      <PageHead hero label="Student" title={<>How {name} is <em>doing</em></>} guide={again.length ? <>“{again[0].name}” is the one to go over first.</> : student.grade.shown ? 'Everything shown so far has landed.' : <>I cannot tell yet. Nobody asked {name} to show it.</>}>
        <p>Taught by {[...new Set(sessions.map((s) => s.tutor))].join(' and ')}.</p>
      </PageHead>
      <div className="grid items-start gap-6 lg:grid-cols-[1fr_1.7fr] [&>*]:min-w-0">
        <section className="panel p-6">
          <div className="flex items-center gap-5">
            <Dial value={student.grade.score} color={UNDERSTOOD} />
            <div>
              <h2 className="heading">{student.grade.letter ? `Grade ${student.grade.letter}` : 'Not enough to grade'}</h2>
              <p className="text-[15px] text-soft">Understanding, out of 100. Showed {student.grade.shown} of {student.grade.topics} topics taught</p>
            </div>
          </div>
          {!student.grade.shown && <p className="mt-4 rounded-[16px] bg-butter px-4 py-3 text-[15px]">{name} never had to answer or explain anything, so there is nothing to grade. That is about the teaching, not about {name}.</p>}
          <h3 className="mt-6 font-bold">In class</h3>
          <dl className="mt-2 grid grid-cols-2 gap-2 text-[15px]">
            {([['right', 'Right answers'], ['wrong', 'Wrong answers'], ['asked', 'Questions asked'], ['okay', 'Just “okay”']] as const).map(([key, label]) => (
              <div key={key} className="rounded-[14px] bg-mist px-3 py-2"><dd className="text-2xl leading-tight font-bold">{student.did[key]}</dd><dt>{label}</dt></div>
            ))}
          </dl>
          <p className="mt-1.5 text-sm text-soft">Counted from the quotes in the reports</p>
          <h3 className="mt-6 font-bold">To go over again</h3>
          {again.length === 0 ? <p className="text-[15px] text-soft">Nothing right now.</p> : (
            <ul className="mt-2 space-y-2">
              {again.map((r) => (
                <li key={r.id} className="flex items-start gap-2.5"><span className="mt-0.5"><StatusIcon status={r.status} /></span><Link className="link" to={`/classes/${r.session_id}?concept=${r.id}`}>{r.name}</Link></li>
              ))}
            </ul>
          )}
        </section>
        <figure className="panel p-6">
          <figcaption className="mb-3 flex flex-wrap items-end justify-between gap-3"><span className="heading">Class by class</span><TrendKey /></figcaption>
          <Trend label={name} sessions={sessions} height={230} />
        </figure>
      </div>
      {grids.map((g) => {
        const i = g.students.indexOf(name)
        return (
          <section key={g.id} className="mt-12">
            <h2 className="heading">{g.title}</h2>
            <ul className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {g.topics.filter((t) => g.id !== 'other' || t.cells[i]).map((t) => {
                const c = t.cells[i]
                const status = c?.status ?? 'untaught'
                const body = (
                  <>
                    <StatusIcon status={status} size={24} />
                    <span className="flex-1"><b className="block leading-snug">{t.name}</b><span className="text-[15px] text-soft">{STATUS[status].label}</span></span>
                    {c?.score != null && <b className="text-2xl tracking-tight">{c.score}</b>}
                  </>
                )
                const box = 'panel flex h-full items-center gap-3 px-4 py-3.5'
                return <li key={t.id}>{c ? <Link className={`${box} hover:bg-mist`} to={`/classes/${c.session_id}?concept=${c.concept_id}`}>{body}</Link> : <div className={`${box} opacity-70`}>{body}</div>}</li>
              })}
            </ul>
          </section>
        )
      })}
      <section className="mt-12">
        <h2 className="heading">Classes</h2>
        <div className="mt-3"><ClassList sessions={sessions} /></div>
      </section>
    </>
  )
}
