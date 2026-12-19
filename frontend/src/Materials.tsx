import { useRef, useState } from 'react'
import { Link } from 'react-router'
import { api, useApi, type Chapter } from './api'
import { Loading, PageHead } from './Mascot'
import { useMe } from './me'
import { Notice, PageLink } from './ui'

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
      {(problem || error) && <div className="mt-4"><Notice tone="error">{problem || error}</Notice></div>}
      {data.length === 0 && <div className="mt-6"><Notice>No chapters yet. Add the PDF of one to start. One chapter per file works best.</Notice></div>}
      <ul className="space-y-5">
        {data.map((c) => (
          <li key={c.id} className="panel p-5 sm:p-6">
            <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
              <div>
                <h2 className="heading">{c.title}</h2>
                <p className="text-[15px] text-soft">
                  {c.subject && `${c.subject}, `}{c.pages.length} pages, used in {c.classes} {c.classes === 1 ? 'class' : 'classes'}.{' '}
                  <a className="link" href={`/api/chapters/${c.id}/file`} target="_blank" rel="noreferrer">Open the PDF</a>
                </p>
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
              <ol className="mt-4 divide-y divide-line border-y border-line">
                {c.topics.map((t) => (
                  <li key={t.id}>
                    <details className="py-2.5">
                      <summary className="cursor-pointer">
                        <span className="font-semibold">{t.name}</span> <span className="text-[15px] text-soft">{t.ideas.length} key ideas</span>
                      </summary>
                      <ul className="mt-2 list-disc space-y-1.5 pl-8 text-[15px]">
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
