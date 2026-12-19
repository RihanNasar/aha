import { useEffect, useRef, useState, type PointerEvent } from 'react'
import { useNavigate } from 'react-router'
import { day, type SessionBrief } from './api'

// A pair checked for colour-blind readers. They always mean the same two things.
export const TAUGHT = '#5752f8'
export const UNDERSTOOD = '#e8730c'
const PAD = { top: 10, right: 12, bottom: 24, left: 30 }

function useWidth() {
  const ref = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(0)
  useEffect(() => {
    const watch = new ResizeObserver(([e]) => setWidth(e.contentRect.width))
    if (ref.current) watch.observe(ref.current)
    return () => watch.disconnect()
  }, [])
  return [ref, width] as const
}

export function TrendKey() {
  return (
    <p className="flex flex-wrap gap-x-5 gap-y-1 text-sm text-soft">
      {([[TAUGHT, 'Teaching grade'], [UNDERSTOOD, 'What the student understood']] as const).map(([color, label]) => (
        <span key={label} className="flex items-center gap-2">
          <svg width="20" height="10" aria-hidden><path d="M0 5h20" stroke={color} strokeWidth="2" /><circle cx="10" cy="5" r="4" fill={color} /></svg>
          {label}
        </span>
      ))}
    </p>
  )
}

/** One point per class, oldest first, on a shared 0 to 100 scale. `range` lines several charts up. */
export function Trend({ sessions, range, height = 170, label }: {
  sessions: SessionBrief[]; range?: [number, number]; height?: number; label: string
}) {
  const navigate = useNavigate()
  const [box, width] = useWidth()
  const [near, setNear] = useState<number | null>(null)
  const points = sessions
    .filter((s) => s.teaching)
    .map((s) => ({ s, t: new Date(s.created_at).getTime(), taught: s.teaching!.score, understood: s.understood }))
    .sort((a, b) => a.t - b.t)
  const [from, to] = range ?? [points[0]?.t ?? 0, points.at(-1)?.t ?? 0]
  const inner = { w: Math.max(width - PAD.left - PAD.right, 1), h: height - PAD.top - PAD.bottom }
  const x = (t: number) => PAD.left + (to > from ? ((t - from) / (to - from)) * inner.w : inner.w / 2)
  const y = (v: number) => PAD.top + (1 - v / 100) * inner.h
  const path = (key: 'taught' | 'understood') =>
    points.filter((p) => p[key] !== null).map((p, i) => `${i ? 'L' : 'M'}${x(p.t)} ${y(p[key]!)}`).join('')
  const shaded = points.filter((p) => p.taught !== null)
  const find = (e: PointerEvent<SVGSVGElement>) => {
    const px = e.clientX - e.currentTarget.getBoundingClientRect().left
    let best = 0
    points.forEach((p, i) => { if (Math.abs(x(p.t) - px) < Math.abs(x(points[best].t) - px)) best = i })
    return best
  }
  const p = near === null ? null : points[near]
  const short = (t: number) => new Date(t).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })

  return (
    <div ref={box} className="relative" style={{ height }}>
      {width > 0 && points.length > 0 && (
        <svg
          width={width} height={height} role="img" className="block cursor-pointer touch-pan-y"
          aria-label={`${label}: ${points.map((q) => `${day(q.s.created_at)}, teaching ${q.taught ?? 'not graded'}, understood ${q.understood ?? 'not shown'}`).join('; ')}`}
          onPointerMove={(e) => setNear(find(e))}
          onPointerLeave={() => setNear(null)}
          onClick={(e) => navigate(`/classes/${points[find(e as unknown as PointerEvent<SVGSVGElement>)].s.id}`)}
        >
          {[0, 50, 100].map((v) => (
            <g key={v}>
              <path d={`M${PAD.left} ${y(v)}H${width - PAD.right}`} stroke="var(--color-line)" />
              <text x={PAD.left - 8} y={y(v) + 4} textAnchor="end" fontSize="12" fill="var(--color-soft)">{v}</text>
            </g>
          ))}
          <text x={PAD.left} y={height - 5} fontSize="12" fill="var(--color-soft)" textAnchor="start">{to > from ? short(from) : ''}</text>
          <text x={to > from ? width - PAD.right : x(from)} y={height - 5} fontSize="12" fill="var(--color-soft)" textAnchor={to > from ? 'end' : 'middle'}>{short(to)}</text>
          {p && <path d={`M${x(p.t)} ${PAD.top}V${y(0)}`} stroke="var(--color-none)" />}
          <defs><linearGradient id="taught" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={TAUGHT} stopOpacity="0.22" /><stop offset="1" stopColor={TAUGHT} stopOpacity="0" /></linearGradient></defs>
          {shaded.length > 1 && <path d={`${path('taught')}L${x(shaded.at(-1)!.t)} ${y(0)}L${x(shaded[0].t)} ${y(0)}Z`} fill="url(#taught)" />}
          {([['taught', TAUGHT], ['understood', UNDERSTOOD]] as const).map(([key, color]) => (
            <g key={key}>
              <path d={path(key)} fill="none" stroke={color} strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />
              {points.map((q, i) => q[key] !== null && (
                <circle key={q.s.id} cx={x(q.t)} cy={y(q[key]!)} r={i === near ? 6 : 4.5} fill={color} stroke="#fff" strokeWidth="2" />
              ))}
            </g>
          ))}
        </svg>
      )}
      {p && (
        <div
          className="pointer-events-none absolute top-0 z-10 w-48 pop rounded-2xl bg-white px-3.5 py-2.5 text-sm"
          style={x(p.t) > width / 2 ? { right: width - x(p.t) + 12 } : { left: x(p.t) + 12 }}
        >
          <p className="font-semibold">{day(p.s.created_at)}</p>
          <p className="text-soft">{p.s.tutor} with {p.s.student}</p>
          <p className="mt-1 flex items-center gap-2"><i className="size-2.5 rounded-full" style={{ background: TAUGHT }} />Teaching <b className="ml-auto">{p.taught ?? 'None'}</b></p>
          <p className="flex items-center gap-2"><i className="size-2.5 rounded-full" style={{ background: UNDERSTOOD }} />Understood <b className="ml-auto">{p.understood ?? 'Not shown'}</b></p>
        </div>
      )}
    </div>
  )
}
