import type { ReactNode } from 'react'
import type { Concept, Grade as GradeT, Part, Signal, StudyStatus } from './api'

export const STATUS: Record<StudyStatus, { label: string; student: string; color: string }> = {
  green: { label: 'Landed', student: 'Got it', color: 'var(--color-good)' },
  amber: { label: 'Shaky', student: 'To revisit', color: 'var(--color-warn)' },
  red: { label: 'Did not land', student: 'To revisit', color: 'var(--color-bad)' },
  insufficient: { label: 'Not enough evidence', student: 'To try out', color: 'var(--color-none)' },
  untaught: { label: 'Not taught yet', student: 'Not taught yet', color: 'transparent' },
}

/** Each status has its own shape, so it never depends on colour alone. */
export function StatusIcon({ status, size = 18 }: { status: StudyStatus; size?: number }) {
  const line = { fill: 'none', strokeWidth: 2.2, strokeLinecap: 'round', strokeLinejoin: 'round' } as const
  return (
    <svg width={size} height={size} viewBox="0 0 20 20" aria-hidden className="shrink-0">
      {status === 'untaught'
        ? <circle cx="10" cy="10" r="8.5" fill="#fff" stroke="var(--color-none)" strokeWidth="1.6" strokeDasharray="3 3" />
        : <circle cx="10" cy="10" r="10" fill={STATUS[status].color} />}
      {status === 'green' && <path d="M5.8 10.4l2.9 2.9 5.6-6" stroke="#fff" {...line} />}
      {status === 'amber' && <path d="M5 11.5q2.5-4 5-1.5t5-1.5" stroke="#0b0b0b" {...line} />}
      {status === 'red' && <path d="M6.8 6.8l6.4 6.4M13.2 6.8l-6.4 6.4" stroke="#fff" {...line} />}
      {status === 'insufficient' && <path d="M6 10h8" stroke="#fff" {...line} />}
    </svg>
  )
}

export function StatusLabel({ status, forStudent }: { status: StudyStatus; forStudent?: boolean }) {
  return (
    <span className="inline-flex items-center gap-1.5 text-[15px] font-semibold whitespace-nowrap">
      <StatusIcon status={forStudent && status === 'red' ? 'amber' : status} />
      {forStudent ? STATUS[status].student : STATUS[status].label}
    </span>
  )
}

/** Explained and understood on one 0 to 100 track. The bar between them is the gap. */
export function GapTrack({ concept, large }: { concept: Concept; large?: boolean }) {
  const { explanation_score: e, comprehension_score: c, status } = concept
  const size = large ? 18 : 14
  const describe = `Explained ${e ?? 'not scored'}, understood ${c ?? 'not enough evidence'}, out of 100`
  const dot = (px: number) => ({ width: px, height: px, transform: 'translate(-50%,-50%)' })
  return (
    <div role="img" aria-label={describe} title={describe} className="relative" style={{ height: size + 12, marginInline: size / 2 + 3 }}>
      <div className="absolute top-1/2 h-px bg-line" style={{ left: -size / 2 - 3, right: -size / 2 - 3 }} />
      {e !== null && c !== null && (
        <div
          className="absolute top-1/2 -translate-y-1/2 rounded-full opacity-35"
          style={{ left: `${Math.min(e, c)}%`, width: `${Math.abs(e - c)}%`, height: large ? 6 : 4, background: STATUS[status].color }}
        />
      )}
      {e !== null && <span className="absolute top-1/2 rounded-full border-[2.5px] border-ink bg-white" style={{ left: `${e}%`, ...dot(size + 6) }} />}
      {c !== null && (
        <span className="absolute top-1/2 rounded-full ring-2 ring-white" style={{ left: `${c}%`, background: STATUS[status].color, ...dot(size - 2) }} />
      )}
    </div>
  )
}

export function GapKey() {
  return (
    <p className="flex flex-wrap gap-x-5 gap-y-1 text-sm text-soft">
      <span className="flex items-center gap-2"><i className="size-3.5 rounded-full border-2 border-ink bg-white" />How well it was explained</span>
      <span className="flex items-center gap-2"><i className="size-3 rounded-full bg-soft" />How well it was understood</span>
    </p>
  )
}

export const SIGNAL: Record<Signal, string> = {
  paraphrase: 'Explained it back',
  correct: 'Right answer',
  wrong: 'Wrong answer',
  hesitation: 'Hesitated',
  bare_ack: 'Just “okay”',
  question: 'Asked a question',
  clear_explanation: 'Clear step',
  unclear_explanation: 'Unclear step',
  example_given: 'Worked example',
  check_for_understanding: 'Checked understanding',
}

/** Marks on the timeline, one per thing the student said. */
export function SignalMark({ signal, size = 14 }: { signal: Signal; size?: number }) {
  const line = { fill: 'none', strokeWidth: 2.6, strokeLinecap: 'round', strokeLinejoin: 'round' } as const
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" aria-hidden className="shrink-0">
      {signal === 'correct' || signal === 'paraphrase' ? (
        <path d="M2.5 8.5l3.6 3.6 7.4-8" stroke="var(--color-good)" {...line} />
      ) : signal === 'wrong' ? (
        <path d="M3 3l10 10M13 3L3 13" stroke="var(--color-bad)" {...line} />
      ) : signal === 'bare_ack' ? (
        <circle cx="8" cy="8" r="5" stroke="var(--color-none)" {...line} strokeWidth={2} />
      ) : (
        <circle cx="8" cy="8" r="4" fill="var(--color-ink)" />
      )}
    </svg>
  )
}

export function Notice({ children, tone = 'plain' }: { children: ReactNode; tone?: 'plain' | 'error' }) {
  return (
    <div
      role={tone === 'error' ? 'alert' : undefined}
      className={`rounded-[18px] px-5 py-3.5 ${tone === 'error' ? 'bg-[#ffe4df]' : 'bg-mist'}`}
    >
      {children}
    </div>
  )
}

const MEDAL = { A: 'from-[#2aa67c] to-[#127050]', B: 'from-[#7a70ff] to-[#4640cf]', C: 'from-[#d9760a] to-[#a94f00]', D: 'from-[#f2503f] to-[#c02a1b]' }
/** A letter with its score, always both, so the colour never has to say it alone. */
export function Grade({ grade, size = 'md' }: { grade: GradeT; size?: 'sm' | 'md' }) {
  const box = { sm: 'size-8 text-[15px]', md: 'size-12 text-2xl' }[size]
  return (
    <span className="inline-flex items-center gap-2.5">
      <span className={`grid shrink-0 place-items-center rounded-full font-bold ${box} ${grade.letter ? `bg-linear-to-br text-white shadow-[inset_0_1px_0_rgb(255_255_255/0.4),0_8px_14px_-6px_rgb(34_24_74/0.5)] ${MEDAL[grade.letter as keyof typeof MEDAL] ?? 'from-ink to-ink'}` : 'border border-line bg-white text-soft'}`}>
        {grade.letter ?? '–'}
      </span>
      <span className={`font-bold ${size === 'md' ? 'text-2xl' : ''}`}>
        {grade.score ?? <span className="text-[15px] font-normal text-soft">No grade yet</span>}
      </span>
    </span>
  )
}

const TINTS = ['bg-lav', 'bg-butter', 'bg-[#ffd3cc]', 'bg-[#c9ecd9]', 'bg-[#cfe3ff]']
/** A person's first letter. The colour only helps to spot them again. */
export function Avatar({ name, size = 'size-10' }: { name: string; size?: string }) {
  const tint = TINTS[[...name].reduce((n, c) => n + c.charCodeAt(0), 0) % TINTS.length]
  return <span aria-hidden className={`grid shrink-0 place-items-center rounded-full font-bold text-ink shadow-[inset_0_-3px_6px_rgb(34_24_74/0.12),0_4px_8px_-3px_rgb(34_24_74/0.3)] ring-2 ring-white ${tint} ${size}`}>{name[0]?.toUpperCase()}</span>
}

/** A score as a ring that fills up. */
export function Dial({ value, color = 'var(--color-red)', size = 'size-28' }: { value: number | null; color?: string; size?: string }) {
  return (
    <div className={`relative grid shrink-0 place-items-center ${size}`}>
      <svg viewBox="0 0 120 120" className="absolute inset-0 -rotate-90" aria-hidden>
        <circle cx="60" cy="60" r="53" fill="none" stroke="var(--color-mist)" strokeWidth="9" />
        {value !== null && value > 0 && <circle className="arc" cx="60" cy="60" r="53" fill="none" stroke={color} strokeWidth="9" strokeLinecap="round" pathLength="100" strokeDasharray={`${value} 100`} />}
      </svg>
      <strong className="text-[34px] leading-none font-bold tracking-[-0.05em]">{value ?? '–'}</strong>
    </div>
  )
}

export const PARTS: { key: Part; label: string; weight: number; means: string }[] = [
  { key: 'clarity', label: 'Clear explanation', weight: 30, means: 'Clear steps, at a pace the student can follow' },
  { key: 'coverage', label: 'Chapter covered', weight: 30, means: 'Key ideas of each topic that were really taught' },
  { key: 'checking', label: 'Checked understanding', weight: 20, means: 'Topics where the student had to answer something' },
  { key: 'examples', label: 'Used examples', weight: 10, means: 'Topics with a worked example or demonstration' },
  { key: 'accuracy', label: 'Agrees with the book', weight: 10, means: 'Topics with nothing the chapter contradicts' },
]

export function Bar({ value }: { value: number | null }) {
  return (
    <span className="block h-2 overflow-hidden rounded-full bg-[#e6e1f4] shadow-[inset_0_1px_2px_rgb(34_24_74/0.15)]" aria-hidden>
      <span className="block h-full rounded-full bg-linear-to-r from-[#5752f8] to-[#9a7bff]" style={{ width: `${value ?? 0}%` }} />
    </span>
  )
}

/** Opens the PDF at the page a claim comes from. */
export function PageLink({ chapter, page, pages }: { chapter: string; page: number; pages?: { n: number; pdf: number }[] }) {
  const pdf = pages?.find((p) => p.n === page)?.pdf
  return (
    <a className="link whitespace-nowrap" href={`/api/chapters/${chapter}/file${pdf ? `#page=${pdf}` : ''}`} target="_blank" rel="noreferrer">
      page {page}
    </a>
  )
}

export function HowGraded() {
  return (
    <details className="panel mt-12 p-6">
      <summary className="cursor-pointer font-semibold">How grades are worked out</summary>
      <div className="mt-4 grid gap-x-10 gap-y-5 text-[15px] md:grid-cols-2">
        <div>
          <h3 className="font-bold">Teaching</h3>
          <ul className="mt-1.5 space-y-1.5">
            {PARTS.map((p) => (
              <li key={p.key} className="grid grid-cols-[3rem_1fr]"><b>{p.weight}%</b><span>{p.label}<span className="block text-soft">{p.means}</span></span></li>
            ))}
          </ul>
        </div>
        <div className="space-y-4">
          <div>
            <h3 className="font-bold">Understanding</h3>
            <p className="mt-1.5">The average over topics of the latest thing the student showed. A topic where they only said “okay” has no score and does not count for or against them.</p>
          </div>
          <div>
            <h3 className="font-bold">Letters</h3>
            <p className="mt-1.5">A from 85, B from 70, C from 55, D below that.</p>
          </div>
          <p className="text-soft">Scores for clarity and understanding are an AI’s judgement, backed by quotes you can open. Everything else is counted. Marking a finding as wrong takes it out of every grade.</p>
        </div>
      </div>
    </details>
  )
}

const TALLY_ICONS = {
  calendar: <path d="M4 9h16M8 3v4M16 3v4M6 5h12a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2zm3 9 2 2 4-4" />,
  again: <path d="M4 12a8 8 0 1 0 2.500-5.800L4 8.500M4 4v4.500h4.500" />,
  board: <path d="M3 5h18v11H3zM12 16v4M8 20h8M7 9h6M7 12h3" />,
  people: <path d="M9 11.500a3.500 3.500 0 1 0 0-7 3.500 3.500 0 0 0 0 7zM2.500 20c.4-3.800 3-6 6.500-6s6.100 2.200 6.500 6M16 4.800a3.500 3.500 0 0 1 0 6.400M18 14.500c2 .8 3.200 2.700 3.500 5.500" />,
  link: <path d="M10 14a4 4 0 0 0 5.700 0l3-3a4 4 0 0 0-5.700-5.700l-1 1M14 10a4 4 0 0 0-5.700 0l-3 3a4 4 0 0 0 5.700 5.700l1-1" />,
  book: <path d="M12 6.500C10 5 7 4.500 3.500 4.500v13.500c3.500 0 6.500.5 8.500 2 2-1.500 5-2 8.500-2V4.500C17 4.500 14 5 12 6.500zm0 0V20" />,
  clock: <path d="M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zm0-13v4.500l3 2" />,
}
const TALLY_TONES = { lav: 'bg-lav', coral: 'bg-[#ffc9bd]', butter: 'bg-butter', mint: 'bg-[#c9ecd9]', white: 'bg-white' }
/** One number that matters, in a brand colour, with a line saying what it counts. A link jumps to what is behind it. */
export function Tally({ n, one, more, icon, tone, to }: {
  n: number | string; one: string; more?: string; icon: keyof typeof TALLY_ICONS; tone: keyof typeof TALLY_TONES; to?: string
}) {
  const body = (
    <>
      <svg viewBox="0 0 24 24" aria-hidden fill="none" stroke="currentColor" strokeWidth="1.500" strokeLinecap="round" strokeLinejoin="round" className="absolute -right-3 -bottom-4 size-24 -rotate-12 opacity-15">{TALLY_ICONS[icon]}</svg>
      <b className="block text-[44px] leading-none tracking-[-0.05em]">{n}</b>
      <span className="mt-2 block leading-tight font-semibold">{n === 1 || !more ? one : more}</span>
    </>
  )
  const box = `relative block h-full overflow-hidden rounded-[24px] p-5 shadow-(--lift) ${TALLY_TONES[tone]}`
  return <li>{to ? <a href={to} className={`rise ${box}`}>{body}</a> : <div className={box}>{body}</div>}</li>
}

/** A paper slip with the day on it, for anything that happens at a time. */
export function DateTile({ at, tone = 'bg-white' }: { at: string; tone?: string }) {
  const d = new Date(at)
  return (
    <span className={`flex w-16 shrink-0 flex-col items-center rounded-[18px] pt-1.5 pb-2 shadow-(--lift) ${tone}`} aria-hidden>
      <span className="text-xs font-bold tracking-wider text-soft uppercase">{d.toLocaleDateString('en-IN', { month: 'short' })}</span>
      <span className="text-[30px] leading-none font-extrabold tracking-[-0.05em]">{d.getDate()}</span>
      <span className="text-xs font-semibold">{d.toLocaleDateString('en-IN', { weekday: 'short' })}</span>
    </span>
  )
}
