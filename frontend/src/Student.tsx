import { lazy, Suspense, useCallback, useState } from 'react'
import { useParams, useSearchParams } from 'react-router'
import { useApi, type StudentPage, type StudyTopic } from './api'
import { Chat, inSentence } from './Chat'
import { Loading, PageHead } from './Mascot'
import { MindMap } from './MindMap'
import { Revise } from './Revise'
import { NextClass, RecentClasses } from './Schedule'
import { Notice, PageLink, STATUS, StatusIcon } from './ui'

const TopicMap = lazy(() => import('./TopicMap'))
const TABS = { chat: 'Chat and talk', revise: 'Revise', map: 'Mind map' }

export function Student() {
  const { name = '' } = useParams()
  const [params, setParams] = useSearchParams()
  const { data, error } = useApi<StudentPage>(`/students/${encodeURIComponent(name)}`)
  const [chapterId, setChapterId] = useState<string | null | undefined>(undefined)
  const [asked, setAsked] = useState<{ text: string; n: number } | null>(null)
  const show = useCallback((tab: string) => setParams(tab === 'chat' ? {} : { tab }, { replace: true, preventScrollReset: true }), [setParams])
  const ask = useCallback((text: string) => { show('chat'); setAsked((a) => ({ text, n: (a?.n ?? 0) + 1 })) }, [show])
  const explain = useCallback((t: StudyTopic) => ask(`Explain ${inSentence(t.name)} to me simply.`), [ask])
  const quiz = useCallback((t: StudyTopic) => ask(`Quiz me on ${inSentence(t.name)}.`), [ask])

  if (!data) return error ? <Notice tone="error">{error}</Notice> : <Loading />
  const chapter = data.chapters.find((c) => c.id === chapterId) ?? data.chapters[0]
  if (!chapter)
    return (
      <>
        <PageHead label={`Hi ${name}`} title={<>Nothing to study <em>yet</em></>} guide="Once there is a chapter or a class, we can start.">
          <p>Your teacher adds the chapters. You can add a class you were in.</p>
          <NextClass />
        </PageHead>
        <RecentClasses limit={3} />
      </>
    )

  const picked = params.get('tab') ?? 'chat'
  const tab = picked in TABS ? (picked as keyof typeof TABS) : 'chat'
  const first = (status: StudyTopic['status']) => chapter.topics.find((t) => t.status === status)
  const got = chapter.topics.filter((t) => t.status === 'green').length
  const next = first('red') ?? first('amber') ?? first('insufficient')
  return (
    <>
      <PageHead
        hero
        label={`Hi ${name}`}
        title={next ? <>Let’s go over <em>{inSentence(next.name)}</em></> : <>What shall we <em>look at?</em></>}
        side={data.chapters.length > 1 && (
          <select aria-label="What to study" className="field !w-auto max-w-full !rounded-full font-bold" value={chapter.id ?? ''} onChange={(e) => setChapterId(e.target.value || null)}>
            {data.chapters.map((c) => <option key={c.id ?? ''} value={c.id ?? ''}>{c.title}</option>)}
          </select>
        )}
      >
        <p>You have got {got} of {chapter.topics.length} topics{chapter.id && ` in ${chapter.title}`} so far.</p>
        <NextClass />
      </PageHead>

      <div role="group" aria-label="Ways to study" className="mb-7 flex w-full gap-1 overflow-x-auto rounded-full bg-white p-1.5 shadow-(--lift) sm:w-fit">
        {Object.entries(TABS).map(([key, label]) => (
          <button key={key} aria-pressed={key === tab} onClick={() => show(key)} className={`flex-1 rounded-full px-3 py-2 text-[15px] font-bold whitespace-nowrap sm:px-6 ${key === tab ? 'bg-ink text-white' : 'text-soft hover:text-ink'}`}>{label}</button>
        ))}
      </div>

      {tab === 'chat' && (
        <div className="grid items-start gap-6 lg:grid-cols-[1.55fr_1fr]">
          <Chat key={`${name}:${chapter.id}`} student={name} chapterId={chapter.id} start={next ?? chapter.topics[0]} asked={asked} onAsked={() => setAsked(null)} />
          <section>
            <h2 className="heading">Your topics</h2>
            <ul className="panel mt-4 divide-y divide-line overflow-hidden">
              {chapter.topics.map((t) => (
                <li key={t.id}>
                  <details name="topic" className="px-5 py-3.5 open:bg-mist">
                    <summary className="flex cursor-pointer list-none items-center gap-2.5">
                      <StatusIcon status={t.status === 'red' ? 'amber' : t.status} size={20} />
                      <span className="flex-1 font-semibold">{t.name}</span>
                      <span className="text-sm whitespace-nowrap text-soft">{STATUS[t.status].student}</span>
                    </summary>
                    <div className="mt-2 pl-[30px] text-[15px]">
                      <p>{t.summary}</p>
                      <p className="mt-2"><b>Why?</b> {t.why}</p>
                      {chapter.id && t.page !== null && (
                        <p className="mt-2 text-soft">In your book from <PageLink chapter={chapter.id} page={t.page} pages={chapter.pages} /></p>
                      )}
                      <div className="mt-3 flex flex-wrap gap-2">
                        <button className="btn btn-quiet !px-3 !py-1.5" onClick={() => explain(t)}>Explain it</button>
                        <button className="btn btn-quiet !px-3 !py-1.5" onClick={() => quiz(t)}>Quiz me</button>
                      </div>
                    </div>
                  </details>
                </li>
              ))}
            </ul>
          </section>
        </div>
      )}
      {tab === 'revise' && <Revise key={chapter.id} chapter={chapter} onQuiz={quiz} />}
      {tab === 'map' && (
        <>
          <MindMap key={chapter.id} chapter={chapter} onExplain={explain} onQuiz={quiz} />
          {chapter.id && chapter.topics.length > 2 && (
            <section className="mt-12 hidden lg:block">
              <h2 className="heading">What to learn first</h2>
              <p className="text-soft">Each arrow runs from an idea to one that builds on it. Pick one to have it explained.</p>
              <Suspense fallback={<p className="mt-3 text-soft">Drawing the map…</p>}><TopicMap topics={chapter.topics} onPick={explain} /></Suspense>
            </section>
          )}
        </>
      )}

      <section className="mt-12">
        <h2 className="heading mb-4">Your recent classes</h2>
        <RecentClasses limit={3} />
      </section>
    </>
  )
}
