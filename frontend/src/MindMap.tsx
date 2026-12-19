import { useEffect, useRef, useState } from 'react'
import type { StudentPage, StudyTopic } from './api'
import { PageLink, StatusIcon, StatusLabel } from './ui'

type ChapterT = StudentPage['chapters'][number]
const TOPIC = { w: 190, h: 64, gap: 18 }
const ROOT = { w: 150, h: 110 }
const branch = (x1: number, y1: number, x2: number, y2: number) => `M${x1} ${y1}C${(x1 + x2) / 2} ${y1} ${(x1 + x2) / 2} ${y2} ${x2} ${y2}`

/** The chapter in the middle, its topics around it, and the key ideas of the one that is open. */
export function MindMap({ chapter, onExplain, onQuiz }: { chapter: ChapterT; onExplain: (t: StudyTopic) => void; onQuiz: (t: StudyTopic) => void }) {
  const box = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(0)
  const [openId, setOpenId] = useState(() => (chapter.topics.find((t) => t.status === 'red' || t.status === 'amber') ?? chapter.topics[0])?.id)
  useEffect(() => {
    const watch = new ResizeObserver(([e]) => setWidth(e.contentRect.width))
    watch.observe(box.current!)
    return () => watch.disconnect()
  }, [])
  const open = chapter.topics.find((t) => t.id === openId)
  return (
    <section aria-label="Mind map">
      <div ref={box}>
        {width >= 700 ? <Map chapter={chapter} open={open} width={width} onOpen={setOpenId} /> : width > 0 && <Tree chapter={chapter} open={open} onOpen={setOpenId} />}
      </div>
      {open && (
        <div className="panel pop mt-7 p-6">
          <div className="flex flex-wrap items-center justify-between gap-3"><h3 className="heading">{open.name}</h3><StatusLabel status={open.status} forStudent /></div>
          <p className="mt-3">{open.summary}</p>
          <p className="mt-2"><b>Why?</b> {open.why}</p>
          {chapter.id && open.page !== null && <p className="mt-2 text-[15px] text-soft">In your book from <PageLink chapter={chapter.id} page={open.page} pages={chapter.pages} /></p>}
          <div className="mt-4 flex flex-wrap gap-2">
            <button className="btn btn-main" onClick={() => onExplain(open)}>Explain it</button>
            <button className="btn btn-quiet" onClick={() => onQuiz(open)}>Quiz me</button>
          </div>
        </div>
      )}
    </section>
  )
}

const topicStyle = (t: StudyTopic, open?: StudyTopic) =>
  `flex items-center gap-2 rounded-[18px] border-2 px-3 text-left text-[15px] leading-tight font-bold ${t === open ? 'border-lav bg-lav' : t.status === 'untaught' ? 'border-dashed border-[#a9a5b8] bg-white hover:bg-mist' : 'border-line bg-white hover:bg-mist'}`
const shown = (s: StudyTopic['status']) => (s === 'red' ? 'amber' : s)

function Map({ chapter, open, width, onOpen }: { chapter: ChapterT; open?: StudyTopic; width: number; onOpen: (id: string) => void }) {
  const both = width >= 1080 && chapter.topics.length > 3
  const half = both ? Math.ceil(chapter.topics.length / 2) : chapter.topics.length
  const rootX = both ? width / 2 - ROOT.w / 2 : 0
  const gap = both ? 46 : 40
  const ideaX = rootX + ROOT.w + gap + TOPIC.w + 34
  const ideaW = Math.min(width - ideaX, 340)
  const ideaH = (text: string) => Math.ceil(text.length / ((ideaW - 26) / 7.4)) * 19 + 18

  // Work down from zero on each side, then move everything into view.
  const topics = chapter.topics.map((t, i) => {
    const right = i < half
    const n = right ? half : chapter.topics.length - half
    const row = right ? i : i - half
    return { t, right, x: right ? rootX + ROOT.w + gap : rootX - gap - TOPIC.w, y: (row - (n - 1) / 2) * (TOPIC.h + TOPIC.gap) }
  })
  const from = topics.find((p) => p.t === open)
  const heights = open?.ideas.map((i) => ideaH(i.text)) ?? []
  const total = heights.reduce((a, b) => a + b + 10, -10)
  const tallest = ((half - 1) / 2) * (TOPIC.h + TOPIC.gap) + TOPIC.h / 2
  // Ideas sit level with their topic, as far as the map's height allows.
  let y = from ? Math.max(-tallest, Math.min(from.y - total / 2, Math.max(tallest - total, -total / 2))) : 0
  const ideas = (open?.ideas ?? []).map((idea, i) => {
    const at = { idea, x: from!.right ? ideaX : width - ideaX - ideaW, y, h: heights[i] }
    y += heights[i] + 10
    return at
  })
  const top = Math.min(-tallest, -ROOT.h / 2, ...ideas.map((i) => i.y)) - 6
  const height = Math.max(tallest, ROOT.h / 2, ...ideas.map((i) => i.y + i.h)) - top + 6
  const line = { fill: 'none', stroke: '#b9b2d0', strokeWidth: 2 }
  return (
    <div className="relative" style={{ height }}>
      <svg className="absolute inset-0" width={width} height={height} aria-hidden>
        {topics.map(({ t, right, x, y }) => <path key={t.id} d={branch(rootX + (right ? ROOT.w : 0), -top, right ? x : x + TOPIC.w, y - top)} {...line} />)}
        {ideas.map(({ idea, x, y, h }) => <path key={idea.id} d={branch(from!.right ? from!.x + TOPIC.w : from!.x, from!.y - top, from!.right ? x : x + ideaW, y + h / 2 - top)} {...line} stroke="#5752f8" />)}
      </svg>
      <div className="absolute grid place-items-center rounded-[48%_52%_55%_45%/58%_52%_48%_42%] bg-red p-4 text-center text-[17px] leading-tight font-extrabold tracking-tight" style={{ left: rootX, top: -ROOT.h / 2 - top, width: ROOT.w, height: ROOT.h }}>{chapter.title}</div>
      {topics.map(({ t, x, y }) => (
        <button key={t.id} aria-expanded={t === open} className={`absolute ${topicStyle(t, open)}`} style={{ left: x, top: y - TOPIC.h / 2 - top, width: TOPIC.w, height: TOPIC.h }} onClick={() => onOpen(t.id)}>
          <StatusIcon status={shown(t.status)} />{t.name}
        </button>
      ))}
      {ideas.map(({ idea, x, y, h }) => (
        <p key={idea.id} className="absolute flex items-center rounded-[14px] bg-mist px-3 text-[14px] leading-[19px]" style={{ left: x, top: y - top, width: ideaW, minHeight: h }}>{idea.text}</p>
      ))}
    </div>
  )
}

/** The same map on a phone, branching downwards. */
function Tree({ chapter, open, onOpen }: { chapter: ChapterT; open?: StudyTopic; onOpen: (id: string) => void }) {
  return (
    <div>
      <p className="w-fit max-w-full rounded-[22px] bg-red px-5 py-3 text-lg font-extrabold tracking-tight">{chapter.title}</p>
      <ul className="ml-5 border-l-2 border-[#b9b2d0] pt-3 pl-5">
        {chapter.topics.map((t) => (
          <li key={t.id} className="relative pb-3 before:absolute before:top-6 before:-left-5 before:w-5 before:border-t-2 before:border-[#b9b2d0] last:pb-0">
            <button aria-expanded={t === open} className={`min-h-12 w-full py-2 ${topicStyle(t, open)}`} onClick={() => onOpen(t.id)}><StatusIcon status={shown(t.status)} />{t.name}</button>
            {t === open && t.ideas.length > 0 && (
              <ul className="mt-2 ml-4 space-y-2 border-l-2 border-[#5752f8] pl-3">
                {t.ideas.map((i) => <li key={i.id} className="rounded-[14px] bg-mist px-3 py-2 text-[14px] leading-snug">{i.text}</li>)}
              </ul>
            )}
          </li>
        ))}
      </ul>
    </div>
  )
}
