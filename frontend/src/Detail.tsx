import { clock, type Chapter, type Concept, type Session } from './api'
import { Mascot } from './Mascot'
import { GapTrack, PageLink, SIGNAL, SignalMark, StatusIcon, StatusLabel } from './ui'

export function Detail({ concept: c, session, chapter, onLine, onDispute }: {
  concept: Concept; session: Session; chapter?: Chapter; onLine: (line: number) => void; onDispute: () => void
}) {
  const gap = c.explanation_score !== null && c.comprehension_score !== null ? c.explanation_score - c.comprehension_score : 0
  return (
    <article id="detail" className="panel scroll-mt-4 p-6 sm:p-7">
      <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-2">
        <h2 className="heading">{c.name}</h2>
        <StatusLabel status={c.status} />
      </div>
      <p className="mt-3 max-w-[62ch] text-[17px]">{c.finding}</p>

      <div className="mt-6 max-w-xl">
        <dl className="mb-1 flex flex-wrap gap-x-8 gap-y-1">
          <Figure label="Explained" value={c.explanation_score ?? 'Not scored'} />
          <Figure label="Understood" value={c.comprehension_score ?? 'Not scored'} />
          {gap > 0 && <Figure label="Gap" value={gap} />}
          <Figure label="Confidence" value={c.confidence[0].toUpperCase() + c.confidence.slice(1)} />
        </dl>
        <GapTrack concept={c} large />
        {(c.check_line !== null || c.example_line !== null) && (
          <p className="mt-2 flex flex-wrap gap-x-6 text-[15px]">
            {([['Example used', c.example_line], ['First real question', c.check_line]] as const).map(([label, line]) => line !== null && (
              <span key={label}><span className="text-soft">{label} at</span> <button className="link" onClick={() => onLine(line)}>{clock(session.transcript[line].start)}</button></span>
            ))}
          </p>
        )}
        {c.status === 'insufficient' && (
          <p className="mt-2 text-[15px] text-soft">
            Nothing {session.student} said shows whether this was understood, so there is no score. Saying “okay” does not count.
          </p>
        )}
      </div>

      {c.differs.map((d) => (
        <section key={d.line} className="mt-6 rounded-[20px] bg-butter p-5">
          <h3 className="font-bold">Not what the book says</h3>
          <p className="mt-1">{d.note}</p>
          <dl className="mt-3 grid gap-x-6 gap-y-3 text-[15px] sm:grid-cols-2">
            <div>
              <dt className="text-soft">{session.tutor}, <button className="link" onClick={() => onLine(d.line)}>{clock(session.transcript[d.line].start)}</button></dt>
              <dd className="font-quote">“{d.quote}”</dd>
            </div>
            <div>
              <dt className="text-soft">The book, {chapter ? <PageLink chapter={chapter.id} page={d.page} pages={chapter.pages} /> : `page ${d.page}`}</dt>
              <dd className="font-quote">“{d.book_quote}”</dd>
            </div>
          </dl>
        </section>
      ))}

      {c.ideas.length > 0 && (
        <>
          <h3 className="mt-8 text-lg font-bold">{c.ideas.filter((i) => i.line !== null).length} of {c.ideas.length} key ideas on this topic were taught</h3>
          <ul className="mt-2 space-y-2">
            {c.ideas.map((i) => (
              <li key={i.id} className="flex gap-2.5">
                <span className="mt-1" title={i.line === null ? 'Not taught' : 'Taught'}><StatusIcon status={i.line === null ? 'untaught' : 'green'} size={16} /></span>
                <span className={i.line === null ? 'text-soft' : ''}>
                  {i.text}{' '}
                  <span className="text-[15px] whitespace-nowrap">
                    {i.line !== null && <><button className="link" onClick={() => onLine(i.line!)}>{clock(session.transcript[i.line].start)}</button>, </>}
                    {chapter && <PageLink chapter={chapter.id} page={i.page} pages={chapter.pages} />}
                  </span>
                </span>
              </li>
            ))}
          </ul>
        </>
      )}

      <h3 className="mt-8 text-lg font-bold">What was said</h3>
      <ul className="mt-2">
        {c.evidence.map((e) => (
          <li key={e.id} className="grid grid-cols-[48px_1fr] gap-x-3 border-t border-line py-3 first:border-0">
            <button className="link self-start text-left text-[15px] leading-7" onClick={() => onLine(e.line)} aria-label={`Show ${clock(e.timestamp_s)} in the transcript`}>
              {clock(e.timestamp_s)}
            </button>
            <div>
              <p className={`quote ${e.speaker === 'student' ? 'font-semibold' : ''}`}>“{e.quote}”</p>
              <p className="mt-0.5 flex items-center gap-3 text-[15px] text-soft">
                {e.speaker === 'student' ? session.student : session.tutor}
                <span className="flex items-center gap-1.5 text-ink">
                  {e.speaker === 'student' && <SignalMark signal={e.signal_type} size={13} />}
                  {SIGNAL[e.signal_type]}
                </span>
              </p>
            </div>
          </li>
        ))}
      </ul>

      {c.reteach_plan && (
        <section className="tint mt-8 rounded-[20px] bg-lav p-6">
          <h3 className="heading flex items-center gap-4"><Mascot className="w-14" side="right" />Open the next class with this</h3>
          <p className="mt-2 max-w-[62ch]">{c.reteach_plan.opener}</p>
          {c.reteach_plan.checks.length > 0 && (
            <>
              <p className="mt-4 font-semibold">Then ask {session.student}</p>
              <ol className="mt-1 list-decimal space-y-2 pl-5">
                {c.reteach_plan.checks.map((q) => (
                  <li key={q.ask}>{q.ask}<span className="block text-[15px] text-soft">Answer: {q.answer}</span></li>
                ))}
              </ol>
            </>
          )}
        </section>
      )}
      <p className="mt-6 text-[15px] text-soft">
        {c.disputed ? 'You marked this finding as wrong, so it is left out of every grade.' : 'Does this not match what happened?'}{' '}
        <button className="link" onClick={onDispute}>{c.disputed ? 'Put it back' : 'Mark as wrong'}</button>
      </p>
    </article>
  )
}

function Figure({ label, value }: { label: string; value: string | number }) {
  return (
    <div>
      <dt className="text-sm text-soft">{label}</dt>
      <dd className="text-xl font-semibold">{value}</dd>
    </div>
  )
}
