import { useState } from 'react'
import type { StudentPage, StudyTopic } from './api'
import { Guide } from './Mascot'
import { PageLink, StatusLabel } from './ui'

const FIRST = { red: 0, amber: 1, insufficient: 2, green: 3, untaught: 4 }

/** Flip cards, one per topic, starting with what needs another look. Recall first, then check against the book. */
export function Revise({ chapter, onQuiz }: { chapter: StudentPage['chapters'][number]; onQuiz: (t: StudyTopic) => void }) {
  const fresh = () => [...chapter.topics].sort((a, b) => FIRST[a.status] - FIRST[b.status]).map((t) => t.id)
  const [deck, setDeck] = useState(fresh)
  const [known, setKnown] = useState<string[]>([])
  const [open, setOpen] = useState(false)
  const topic = chapter.topics.find((t) => t.id === deck[0])

  if (!topic)
    return (
      <section className="panel pop mx-auto max-w-2xl p-8 text-center">
        <div className="mx-auto w-fit"><Guide cheer={1}>All {known.length} cards. Look at you!</Guide></div>
        <button className="btn btn-main mt-7" onClick={() => { setDeck(fresh()); setKnown([]) }}>Go through them again</button>
      </section>
    )

  const next = (knew: boolean) => {
    setOpen(false)
    setDeck(([now, ...rest]) => (knew ? rest : [...rest, now]))
    if (knew) setKnown((k) => [...k, topic.id])
  }
  return (
    <section className="mx-auto max-w-2xl" aria-label="Revision cards">
      <div className="flex items-center gap-4 text-[15px] font-bold">
        <span className="h-2.5 flex-1 overflow-hidden rounded-full bg-line"><span className="block h-full bg-[#5752f8] transition-[width]" style={{ width: `${(known.length / chapter.topics.length) * 100}%` }} /></span>
        <span role="status">{known.length} of {chapter.topics.length} known</span>
      </div>
      <article key={topic.id + open} className={`panel pop mt-5 flex min-h-[340px] flex-col p-7 sm:p-9 ${open ? '' : '!bg-butter'}`}>
        <div className="flex items-center justify-between gap-4"><StatusLabel status={topic.status} forStudent />{open && chapter.id && topic.page !== null && <span className="text-[15px]">Book, <PageLink chapter={chapter.id} page={topic.page} pages={chapter.pages} /></span>}</div>
        <h2 className="title mt-5 !text-[clamp(30px,4vw,44px)]">{topic.name}</h2>
        {open ? (
          <div className="mt-5 flex-1">
            <p className="text-lg">{topic.summary}</p>
            {topic.ideas.length > 0 && (
              <ul className="mt-4 space-y-2.5">
                {topic.ideas.map((i) => <li key={i.id} className="flex gap-3"><span className="mt-2 size-2.5 shrink-0 rounded-full bg-red" aria-hidden /><span>{i.text}</span></li>)}
              </ul>
            )}
            <p className="mt-4"><b>Why?</b> {topic.why}</p>
          </div>
        ) : (
          <p className="mt-5 flex-1 text-lg">
            Say it out loud, as if you were teaching a friend.{topic.ideas.length > 1 && ` There are ${topic.ideas.length} key ideas. How many can you get?`}
          </p>
        )}
        <div className="mt-8 flex flex-wrap items-center gap-3">
          {open ? (
            <>
              <button className="btn btn-main" onClick={() => next(true)}>I knew it</button>
              <button className="btn btn-quiet" onClick={() => next(false)}>Show me again later</button>
            </>
          ) : <button className="btn btn-main" onClick={() => setOpen(true)}>Turn it over</button>}
          <button className="link ml-auto" onClick={() => onQuiz(topic)}>Quiz me on this</button>
        </div>
      </article>
    </section>
  )
}
