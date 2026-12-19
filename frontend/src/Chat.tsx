import { useEffect, useRef, useState, type FormEvent } from 'react'
import { api, clock, day, useApi, type ChatReply, type Session, type StudyTopic } from './api'
import { Mascot } from './Mascot'
import { canHear, canSpeak, hear, hush, say } from './talk'
import { Transcript } from './Transcript'
import { Notice } from './ui'

interface Turn { role: 'user' | 'assistant'; text: string; reply?: ChatReply }

function saved(key: string): Turn[] {
  try {
    return JSON.parse(localStorage.getItem(key) ?? '[]')
  } catch {
    return []
  }
}

export function Chat({ student, chapterId, start, asked, onAsked }: {
  student: string
  chapterId: string | null
  /** The topic the suggested questions are about. */
  start?: StudyTopic
  /** A question asked from a button elsewhere on the page. `n` grows with each one. */
  asked: { text: string; n: number } | null
  onAsked: () => void
}) {
  const key = `chat:${student}:${chapterId ?? ''}`
  const [turns, setTurns] = useState<Turn[]>(() => saved(key))
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [source, setSource] = useState<{ id: string; line: number } | null>(null)
  const list = useRef<HTMLDivElement>(null)
  const box = useRef<HTMLElement>(null)
  const talking = useRef(false)
  const [talk, setTalk] = useState<'' | 'hearing' | 'thinking' | 'speaking'>('')
  const [words, setWords] = useState('')
  const [cheer, setCheer] = useState(0)
  const [speaking, setSpeaking] = useState<number | null>(null)
  const { data: config } = useApi<{ voice: boolean }>('/config')

  useEffect(() => { localStorage.setItem(key, JSON.stringify(turns.slice(-40))) }, [key, turns])

  /** Keep the latest question at the top so its answer reads from the start. */
  const scroll = () => setTimeout(() => {
    const last = [...(list.current?.querySelectorAll<HTMLElement>('[data-asked]') ?? [])].at(-1)
    if (last) list.current?.scrollTo({ top: last.offsetTop - 16 })
  }, 30)
  useEffect(() => { scroll() }, [])

  const latest = useRef(turns)
  latest.current = turns
  useEffect(() => () => { talking.current = false; hush() }, [])

  async function ask(question: string): Promise<ChatReply | undefined> {
    if (!question.trim() || busy) return
    const history = latest.current.slice(-40).map(({ role, text }) => ({ role, text }))
    setTurns((t) => [...t, { role: 'user', text: question }])
    setText('')
    setError('')
    setBusy(true)
    scroll()
    try {
      const reply = await api<ChatReply>(`/students/${encodeURIComponent(student)}/ask`, { json: { question, history, chapter_id: chapterId } })
      setTurns((t) => [...t, { role: 'assistant', text: reply.answer, reply }])
      if (reply.right) setCheer((n) => n + 1)
      setBusy(false)
      scroll()
      return reply
    } catch (e) {
      setTurns((t) => t.slice(0, -1))
      setText(question)
      setError((e as Error).message)
    }
    setBusy(false)
    scroll()
  }

  async function listen(i: number) {
    if (speaking !== null) return hush()
    setSpeaking(i)
    setError('')
    await say(turns[i].text, !!config?.voice).catch((e: Error) => setError(e.message))
    setSpeaking(null)
  }

  /** A spoken conversation: Pip listens, answers aloud, and listens again until someone ends it. */
  async function converse() {
    talking.current = true
    setError('')
    hush()
    try {
      while (talking.current) {
        setTalk('hearing')
        setWords('')
        const heard = await hear(setWords)
        if (!heard || !talking.current) break
        setTalk('thinking')
        const reply = await ask(heard)
        if (!reply || !talking.current) break
        setTalk('speaking')
        await say(reply.answer, !!config?.voice)
      }
    } catch (e) {
      setError((e as Error).message)
    }
    talking.current = false
    setTalk('')
  }
  const endTalk = () => { talking.current = false; hush() }

  useEffect(() => {
    if (!asked) return
    onAsked()
    box.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    void ask(asked.text)
  }, [asked])

  const starters = [
    ...(start ? [`Quiz me on ${inSentence(start.name)}.`, `Explain ${inSentence(start.name)} to me simply.`] : []),
    'What did I get wrong in my classes, and what is the right answer?',
    'What should I study first?',
  ]
  return (
    <section ref={box} className="panel pop flex h-[min(700px,calc(100dvh-150px))] min-h-[460px] scroll-mt-4 flex-col" aria-label="Study chat">
      <div className="flex items-center gap-4 rounded-t-[22px] bg-linear-to-r from-butter to-[#ffc9a8] px-5 py-3">
        <Mascot className="w-14" side="right" mood={busy ? 'think' : talk === 'hearing' ? 'listen' : speaking !== null || talk === 'speaking' ? 'talk' : null} cheer={cheer} />
        <p className="flex-1 text-[15px] leading-snug"><b className="block text-lg">Pip</b>Answers come only from {chapterId ? 'your book and your classes' : 'your classes'}.</p>
        {turns.length > 0 && <button className="link text-[15px] whitespace-nowrap" disabled={busy} onClick={() => setTurns([])}>Start over</button>}
      </div>
      <div ref={list} className="relative flex-1 space-y-5 overflow-y-auto px-5 py-5" aria-live="polite">
        {turns.length === 0 && (
          <div className="flex min-h-full flex-col justify-center">
            <h2 className="heading mb-4">Ask me anything <em>from class</em></h2>
            <ul className="space-y-2">
              {starters.map((q) => <li key={q}><button className="btn btn-quiet !justify-start !rounded-[20px] text-left" onClick={() => ask(q)}>{q}</button></li>)}
            </ul>
          </div>
        )}
        {turns.map((t, i) =>
          t.role === 'user' ? (
            <p key={i} data-asked className="ml-auto w-fit max-w-[85%] rounded-[20px] rounded-br-[4px] bg-lav px-4 py-2.5">{t.text}</p>
          ) : (
            <div key={i} className="max-w-[92%]">
              {t.reply && typeof t.reply.right === 'boolean' && (
                <p className={`mb-1.5 w-fit rounded-full px-3 py-1 text-[15px] font-bold ${t.reply.right ? 'bg-[#b6eccb]' : 'bg-butter'}`}>{t.reply.right ? 'That clicked!' : 'Take another look'}</p>
              )}
              <p className="rounded-[20px] rounded-bl-[4px] bg-mist px-4 py-3 text-[17px] whitespace-pre-line">{t.text}</p>
              {t.reply && t.reply.citations.length > 0 && (
                <ul className="mt-2.5 flex flex-wrap gap-2 text-sm" aria-label="Where this comes from">
                  {t.reply.citations.map((c, j) => (
                    <li key={j}>
                      {c.source === 'book' ? (
                        <a className="block rounded-full bg-mist px-3 py-1 font-semibold hover:bg-lav" href={`/api/chapters/${chapterId}/file#page=${c.pdf}`} target="_blank" rel="noreferrer">
                          Book, page {c.page}
                        </a>
                      ) : (
                        <button className="block rounded-full bg-mist px-3 py-1 font-semibold hover:bg-lav" title={`“${c.quote}”`} onClick={() => setSource({ id: c.session_id, line: c.line })}>
                          Class on {day(c.date)}, {clock(c.timestamp_s)}
                        </button>
                      )}
                    </li>
                  ))}
                </ul>
              )}
              {(config?.voice || canSpeak) && !talk && <button className="link mt-2 text-[15px]" onClick={() => void listen(i)}>{speaking === i ? 'Stop' : 'Listen'}</button>}
              {t.reply && !t.reply.found && <p className="mt-1.5 text-[15px] text-soft">This is not in your {chapterId ? 'book or ' : ''}classes</p>}
            </div>
          ),
        )}
        {busy && <p className="text-soft">Pip is checking your {chapterId ? 'book and ' : ''}classes…</p>}
        {error && <Notice tone="error">{error}</Notice>}
      </div>
      {talk ? (
        <div className="flex items-center gap-4 rounded-b-[22px] bg-lav p-4">
          <p className="min-w-0 flex-1" role="status"><b className="block">{{ hearing: 'Pip is listening. Go ahead.', thinking: 'Pip is thinking…', speaking: 'Pip is answering.' }[talk]}</b><span className="line-clamp-2 text-[15px]">{talk === 'hearing' ? words || 'Pause when you are done.' : ''}</span></p>
          {talk === 'speaking' && <button className="btn btn-quiet" onClick={hush}>Skip</button>}
          <button className="btn btn-main" onClick={endTalk}>End talk</button>
        </div>
      ) : <form className="flex gap-2 border-t border-line p-4" onSubmit={(e: FormEvent) => { e.preventDefault(); void ask(text) }}>
        <input className="field" value={text} maxLength={1000} onChange={(e) => setText(e.target.value)} aria-label="Your message" placeholder="Type a question or an answer" />
        <button className="btn btn-main" disabled={!text.trim() || busy}>Send</button>
        {canHear && <button type="button" className="btn btn-quiet !px-4" disabled={busy} onClick={() => void converse()} title="Speak with Pip. Your browser’s speech service turns your voice into text.">Talk</button>}
      </form>}
      {source && <Source {...source} onClose={() => setSource(null)} />}
    </section>
  )
}

function Source({ id, line, onClose }: { id: string; line: number; onClose: () => void }) {
  const { data } = useApi<Session>(`/sessions/${id}`)
  return data ? <Transcript session={data} line={line} onClose={onClose} /> : null
}

/** "The Solid State" reads naturally mid-sentence as "the solid state"; "Ohm's law" keeps its capital. */
export const inSentence = (name: string) =>
  name.split(' ').map((w) => (/['’]/.test(w) || /[A-Z].*[A-Z]/.test(w) ? w : w.toLowerCase())).join(' ')
