import { clock, type Concept, type Engagement, type Session } from './api'
import { SIGNAL, SignalMark, StatusIcon } from './ui'

export function Timeline({ session, selected, onSelect, onLine }: {
  session: Session; selected: Concept; onSelect: (c: Concept) => void; onLine: (line: number) => void
}) {
  const end = Math.max(session.transcript.at(-1)?.end ?? 1, 1)
  const pct = (s: number) => `${(s / end) * 100}%`
  return (
    <section className="panel px-5 pt-5 pb-4" aria-label="Class timeline">
      <div className="overflow-x-auto pb-2">
        <div className="relative h-[92px] min-w-[640px]">
          {session.concepts.map((c) => (
            <button
              key={c.id}
              onClick={() => onSelect(c)}
              title={`${c.name}, ${clock(c.start_s)} to ${clock(c.end_s)}`}
              className={`absolute top-0 flex h-[62px] items-start rounded-2xl border-2 px-2.5 pt-1 text-left ${c === selected ? 'border-lav bg-lav' : 'border-transparent bg-mist hover:border-lav'}`}
              style={{ left: pct(c.start_s), width: `calc(${pct(c.end_s - c.start_s)} - 3px)` }}
            >
              <span className="flex min-w-0 items-center gap-1.5 text-[15px] font-semibold">
                <StatusIcon status={c.status} size={16} /><span className="truncate">{c.name}</span>
              </span>
            </button>
          ))}
          {session.concepts.flatMap((c) =>
            c.evidence.filter((e) => e.speaker === 'student').map((e) => (
              <button
                key={e.id}
                onClick={() => onLine(e.line)}
                aria-label={`${SIGNAL[e.signal_type]} at ${clock(e.timestamp_s)}: ${e.quote}`}
                title={`${clock(e.timestamp_s)}  ${SIGNAL[e.signal_type]}: “${e.quote}”`}
                className="absolute top-[32px] grid size-6 -translate-x-1/2 place-items-center rounded-full hover:bg-line"
                style={{ left: pct((session.transcript[e.line].start + session.transcript[e.line].end) / 2) }}
              >
                <SignalMark signal={e.signal_type} />
              </button>
            )),
          )}
          <div className="absolute inset-x-0 top-[68px] flex justify-between text-sm text-soft">
            <span>0:00</span><span>{clock(end)}</span>
          </div>
        </div>
      </div>
      <p className="flex flex-wrap gap-x-5 gap-y-1 text-sm text-soft">
        <span>What {session.student} did:</span>
        <span className="flex items-center gap-1.5"><SignalMark signal="correct" />right answer or explained it back</span>
        <span className="flex items-center gap-1.5"><SignalMark signal="wrong" />wrong answer</span>
        <span className="flex items-center gap-1.5"><SignalMark signal="question" />hesitated or asked</span>
        <span className="flex items-center gap-1.5"><SignalMark signal="bare_ack" />just “okay”</span>
      </p>
    </section>
  )
}

export function Strip({ e, session }: { e: Engagement; session: Session }) {
  const share = Math.round((e.student_talk_s / Math.max(e.student_talk_s + e.tutor_talk_s, 1)) * 100)
  return (
    <section className="panel mt-6 grid gap-x-10 gap-y-5 p-5 sm:grid-cols-3" aria-label="Engagement">
      <div>
        <h3 className="text-[15px] text-soft">Talk time</h3>
        <p className="text-lg font-semibold">{session.student} {share}%, {session.tutor} {100 - share}%</p>
        <div className="mt-2 flex h-2 gap-0.5" aria-hidden>
          <span className="rounded-full bg-accent" style={{ width: `${share}%` }} />
          <span className="flex-1 rounded-full bg-line" />
        </div>
        {e.timing !== 'measured' && <p className="mt-1 text-sm text-soft">Estimated from how much each person said</p>}
      </div>
      <div>
        <h3 className="text-[15px] text-soft">Replies with nothing but “okay”</h3>
        <p className="text-lg font-semibold">{e.bare_acks} of {e.student_turns}</p>
      </div>
      <div>
        <h3 className="text-[15px] text-soft">Usual pause before answering</h3>
        <p className="text-lg font-semibold">{e.median_delay_s === null ? 'Not known' : `${e.median_delay_s} seconds`}</p>
        {e.timing !== 'measured' && <p className="text-sm text-soft">This needs a recording</p>}
      </div>
    </section>
  )
}
