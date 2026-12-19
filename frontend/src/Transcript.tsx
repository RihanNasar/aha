import { useEffect, useRef } from 'react'
import { clock, type Session } from './api'

/** The whole conversation in a side drawer, opened at the line that backs a finding. */
export function Transcript({ session, line, onClose }: { session: Session; line: number; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const target = useRef<HTMLLIElement>(null)
  const audio = useRef<HTMLAudioElement>(null)
  useEffect(() => {
    if (!dialog.current?.open) dialog.current?.showModal()
    target.current?.scrollIntoView({ block: 'center' })
  }, [])
  const play = (at: number) => {
    if (!audio.current) return
    audio.current.currentTime = at
    void audio.current.play()
  }
  return (
    <dialog
      ref={dialog}
      onClose={onClose}
      onClick={(e) => e.target === dialog.current && dialog.current.close()}
      aria-label="Transcript"
      className="fixed inset-y-0 right-0 left-auto m-0 h-dvh max-h-none w-full max-w-xl bg-white backdrop:bg-ink/30"
    >
      <div className="flex h-full flex-col">
        <div className="flex items-center justify-between gap-4 bg-lav px-5 py-4">
          <h2 className="heading">Transcript</h2>
          <button className="btn btn-quiet !py-1.5" onClick={() => dialog.current?.close()}>Close</button>
        </div>
        {session.has_audio && (
          <audio ref={audio} controls preload="metadata" src={`/api/sessions/${session.id}/audio#t=${session.transcript[line]?.start ?? 0}`} className="w-full px-5 pt-3" />
        )}
        <ol className="flex-1 overflow-y-auto px-2 py-3">
          {session.transcript.map((u, i) => (
            <li
              key={i}
              ref={i === line ? target : undefined}
              aria-current={i === line || undefined}
              className={`grid grid-cols-[52px_1fr] gap-3 rounded-2xl px-3 py-2 ${i === line ? 'bg-butter' : ''}`}
            >
              {session.has_audio ? (
                <button className="link self-start text-left text-sm leading-7" onClick={() => play(u.start)} aria-label={`Play from ${clock(u.start)}`}>{clock(u.start)}</button>
              ) : (
                <span className="text-sm leading-7 text-soft">{clock(u.start)}</span>
              )}
              <div>
                <span className="text-sm font-semibold text-soft">{u.speaker === 'tutor' ? session.tutor : session.student}</span>
                <p className="quote">{u.text}</p>
              </div>
            </li>
          ))}
        </ol>
      </div>
    </dialog>
  )
}
