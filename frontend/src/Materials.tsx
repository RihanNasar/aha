import { useRef, useState } from 'react'
import { Link } from 'react-router'
import { api, useApi, type Chapter } from './api'
import { Loading, PageHead } from './Mascot'
import { useMe } from './me'
import { Notice, PageLink, Tally } from './ui'

/** Uploads a PDF and returns the new chapter's id. */
export async function addChapter(file: File): Promise<string> {
  const body = new FormData()
  body.set('file', file)
  return (await api<{ id: string }>('/chapters', { method: 'POST', body })).id
}

export function Materials() {
  const { data, error, reload } = useApi<Chapter[]>('/chapters', (c) => c.some((x) => x.stage === 'reading'))
  const me = useMe()
  const [problem, setProblem] = useState('')
  const [busy, setBusy] = useState(false)
  const input = useRef<HTMLInputElement>(null)
  if (!data) return error ? <Notice tone="error">{error}</Notice> : <Loading />

  async function act(work: Promise<unknown>) {
    setProblem('')
    setBusy(true)
    await work.then(reload, (e: Error) => setProblem(e.message))
    setBusy(false)
  }
  const remove = (c: Chapter) => {
    const classes = c.classes === 1 ? '1 class keeps its report but is' : `${c.classes} classes keep their reports but are`
    const note = c.classes ? ` ${classes} no longer compared with it, and students can no longer study from it.` : ''
    if (confirm(`Delete “${c.title}”?${note} This cannot be undone.`)) void act(api(`/chapters/${c.id}`, { method: 'DELETE' }))
  }
  return (
    <>
      <PageHead
        hero
        title={<>What Pip <em>reads</em></>}
        mood={data.some((c) => c.stage === 'reading') ? 'think' : null}
        guide="I only know what is in here. Feed me a chapter."
      >
        <p>The chapters you teach from. Classes are graded against them, and the students’ chat answers from them.</p>
        <button className="btn btn-main mt-6" disabled={busy} onClick={() => input.current?.click()}>{busy ? 'Uploading…' : 'Add a chapter (PDF)'}</button>
        <input
          ref={input} type="file" accept="application/pdf" className="hidden" aria-label="Chapter PDF"
          onChange={(e) => {
            const file = e.target.files?.[0]
            if (file) void act(addChapter(file))
            e.target.value = ''
          }}
        />
      </PageHead>
      {data.length > 0 && (
        <ul className="-mt-2 mb-10 grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-3">
          <Tally n={data.length} one="chapter" more="chapters" icon="book" tone="butter" />
          <Tally n={data.reduce((n, c) => n + c.topics.length, 0)} one="topic to teach" more="topics to teach" icon="board" tone="mint" />
          <Tally n={data.reduce((n, c) => n + c.classes, 0)} one="class graded against them" more="classes graded against them" icon="calendar" tone="white" />
        </ul>
      )}
      {(problem || error) && <div className="mt-4"><Notice tone="error">{problem || error}</Notice></div>}
      {data.length === 0 && <div className="mt-6"><Notice>No chapters yet. Add the PDF of one to start. One chapter per file works best.</Notice></div>}
      <ul className="space-y-5">
        {data.map((c) => (
          <li key={c.id} className="panel p-5 sm:p-7">
            <div className="flex flex-wrap items-start gap-x-6 gap-y-4">
              <a href={`/api/chapters/${c.id}/file`} target="_blank" rel="noreferrer" aria-label={`Open the PDF of ${c.title}`} className="rise relative grid h-[104px] w-[80px] shrink-0 place-items-end overflow-hidden rounded-[10px] rounded-tr-[26px] bg-butter p-2 shadow-(--lift)">
                <span aria-hidden className="absolute top-0 right-0 size-[26px] rounded-bl-[10px] bg-[#f0c977]" />
                <span aria-hidden className="absolute top-4 left-2.5 space-y-1.5"><i className="block h-1.5 w-10 rounded bg-ink/70" /><i className="block h-1.5 w-7 rounded bg-ink/30" /><i className="block h-1.5 w-9 rounded bg-ink/30" /></span>
                <span className="rounded-md bg-ink px-1.5 py-0.5 text-xs font-bold text-white">PDF</span>
              </a>
              <div className="min-w-[200px] flex-1">
                <h2 className="heading">{c.title}</h2>
                <p className="mt-2 flex flex-wrap gap-2 text-sm font-semibold">
                  {[c.subject, `${c.pages.length} pages`, `${c.topics.length} topics`, `used in ${c.classes} ${c.classes === 1 ? 'class' : 'classes'}`].filter(Boolean).map((x) => <span key={x} className="rounded-full bg-mist px-2.5 py-0.5">{x}</span>)}
                </p>
                <a className="link mt-2 inline-block text-[15px]" href={`/api/chapters/${c.id}/file`} target="_blank" rel="noreferrer">Open the PDF</a>
              </div>
              {c.stage === 'done' && <Link to={`/new?chapter=${c.id}`} className="btn btn-quiet">Add a class on this</Link>}
            </div>
            {c.stage === 'reading' && (
              <p role="status" className="mt-4 flex items-center gap-3">
                <span className="size-[18px] shrink-0 animate-spin rounded-full border-[3px] border-line border-t-accent" />
                Reading the chapter and finding its key ideas. This takes about a minute.
              </p>
            )}
            {c.stage === 'failed' && (
              <div className="mt-4">
                <Notice tone="error">{c.error} <button className="link" onClick={() => act(api(`/chapters/${c.id}/retry`, { method: 'POST' }))}>Try again</button></Notice>
              </div>
            )}
            {c.topics.length > 0 && (
              <ol className="mt-6 grid gap-2.5 md:grid-cols-2">
                {c.topics.map((t, i) => (
                  <li key={t.id}>
                    <details className="rounded-[16px] bg-canvas px-4 py-3 shadow-[inset_0_0_0_1px_rgb(52_36_120/0.08)] open:bg-white open:shadow-(--lift)">
                      <summary className="flex cursor-pointer list-none items-center gap-3">
                        <span className="grid size-7 shrink-0 place-items-center rounded-full bg-lav text-sm font-bold">{i + 1}</span>
                        <span className="flex-1 font-semibold leading-tight">{t.name}</span>
                        <span className="text-sm whitespace-nowrap text-soft">{t.ideas.length} ideas</span>
                      </summary>
                      <ul className="mt-3 list-disc space-y-1.5 pl-[52px] text-[15px]">
                        {t.ideas.map((i) => <li key={i.id} title={`“${i.quote}”`}>{i.text} <PageLink chapter={c.id} page={i.page} pages={c.pages} /></li>)}
                      </ul>
                    </details>
                  </li>
                ))}
              </ol>
            )}
            {me.role === 'owner' && c.stage !== 'reading' && <button className="link mt-4 text-[15px]" disabled={busy} onClick={() => remove(c)}>Delete chapter</button>}
          </li>
        ))}
      </ul>
    </>
  )
}
