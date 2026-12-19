import { Link } from 'react-router'
import type { Verdict } from './api'
import { useMe } from './me'

const TONE = { good: 'bg-[#d9f3e4]', fair: 'bg-butter', poor: 'bg-[#ffd9d3]' }

export const VerdictTag = ({ verdict: v }: { verdict: Verdict }) => (
  <span className={`inline-block rounded-full px-2.5 py-0.5 text-sm font-semibold ${TONE[v.tone]}`}>{v.label}</span>
)

/** The short version, with the words behind anything serious. */
export function VerdictCard({ verdict: v, onLine }: { verdict: Verdict; onLine?: (line: number) => void }) {
  const me = useMe()
  return (
    <section className={`tint mb-8 rounded-[22px] p-6 sm:px-8 ${TONE[v.tone]}`} aria-label="The short version">
      <p className="text-[15px] font-semibold">TL;DR</p>
      <h2 className="title mt-2 !text-[clamp(27px,3vw,36px)]">{v.label}</h2>
      {v.text && <p className="mt-2 text-lg">{v.text}</p>}
      {v.serious.length > 0 && (
        <ul className="mt-4 space-y-2">
          {v.serious.slice(0, 4).map((s) => (
            <li key={s.session_id + s.line + s.quote} className="rounded-[16px] bg-white px-4 py-3">
              <b>{s.kind === 'rude' ? 'Rude to the student' : 'Made something up'}.</b> {s.note}{' '}
              <span className="font-quote">“{s.quote}”</span>{' '}
              {onLine ? <button className="link text-[15px]" onClick={() => onLine(s.line)}>See it</button> : <Link className="link text-[15px]" to={`/classes/${s.session_id}?line=${s.line}`}>See it</Link>}
            </li>
          ))}
        </ul>
      )}
      {v.tone === 'poor' && <p className="mt-4 text-[15px]">{me.role === 'owner' ? 'Pip worked this out from the transcript, and captions can mishear. Read it and hear the teacher’s side before you act.' : 'Captions can mishear. If this is not what you said, tell the owner.'}</p>}
    </section>
  )
}
