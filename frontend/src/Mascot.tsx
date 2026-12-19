// The mascot itself is shared with the Chrome extension, so Pip looks and moves the same in both.
import '../../extension/pip.js'
import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from 'react'
import aha from './voice/aha.mp3'
import line0 from './voice/0.mp3'
import line1 from './voice/1.mp3'
import line2 from './voice/2.mp3'
import line3 from './voice/3.mp3'
import line4 from './voice/4.mp3'

export type Mood = 'think' | 'listen' | 'zen' | 'cool' | 'talk' | null
interface PipHandle {
  say: (text?: string, ms?: number) => void
  mood: (mood: Mood) => void
  cheer: (text?: string) => void
  motion: () => void
  destroy: () => void
}
declare global {
  var Pip: {
    still: boolean
    LINES: string[]
    mount: (host: HTMLElement, options?: { side?: 'top' | 'left' | 'right'; bubble?: boolean; onSay?: (text: string, line: number) => void }) => PipHandle
  }
}

// Sound and motion, remembered on this device and shared by every Pip on the page.
const VOICE = [line0, line1, line2, line3, line4]
const listeners = new Set<() => void>()
const prefs = { sound: localStorage.getItem('sound') !== 'off', still: localStorage.getItem('motion') ? localStorage.getItem('motion') === 'off' : globalThis.Pip.still }
function apply() {
  globalThis.Pip.still = prefs.still
  document.documentElement.classList.toggle('still', prefs.still)
  listeners.forEach((l) => l())
}
apply()
const watch = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l) } }
const useSound = () => useSyncExternalStore(watch, () => prefs.sound)
const useStill = () => useSyncExternalStore(watch, () => prefs.still)

let playing: HTMLAudioElement | null = null
/** Plays one clip at a time. Resolves when it ends. */
export function play(src: string): Promise<void> {
  playing?.pause()
  const audio = (playing = new Audio(src))
  return new Promise((done) => {
    audio.onended = audio.onpause = audio.onerror = () => done()
    audio.play().catch(() => done())
  })
}
export const stopVoice = () => playing?.pause()

export function Controls() {
  const sound = useSound()
  const still = useStill()
  const button = 'text-[15px] font-semibold whitespace-nowrap hover:underline'
  return (
    <div className="flex flex-wrap gap-x-5 gap-y-1">
      <button className={button} onClick={() => { prefs.still = !still; localStorage.setItem('motion', prefs.still ? 'off' : 'on'); apply() }}>
        {still ? 'Motion off' : 'Motion on'}
      </button>
      <button className={button} onClick={() => { prefs.sound = !sound; localStorage.setItem('sound', prefs.sound ? 'on' : 'off'); if (sound) stopVoice(); apply() }}>
        {sound ? 'Sound on' : 'Sound off'}
      </button>
    </div>
  )
}

/** Pip. Raise `cheer` to make Pip celebrate. With `onSay` the words are shown by the page instead of a bubble. */
export function Mascot({ className = '', mood = null, cheer = 0, side, onSay }: {
  className?: string; mood?: Mood; cheer?: number; side?: 'top' | 'left' | 'right'; onSay?: (text: string) => void
}) {
  const host = useRef<HTMLDivElement>(null)
  const pip = useRef<PipHandle>(null)
  const tell = useRef(onSay)
  tell.current = onSay
  const still = useStill()
  useEffect(() => {
    const handle = globalThis.Pip.mount(host.current!, {
      side,
      bubble: !tell.current,
      onSay: (text, i) => { tell.current?.(text); if (prefs.sound) void play(VOICE[i]) },
    })
    pip.current = handle
    return () => handle.destroy()
  }, [side])
  useEffect(() => { pip.current?.mood(mood) }, [mood, side])
  useEffect(() => { pip.current?.motion() }, [still])
  useEffect(() => {
    if (!cheer) return
    pip.current?.cheer()
    if (prefs.sound) void play(aha)
  }, [cheer])
  return <div ref={host} className={`shrink-0 ${className}`} />
}

/** Pip with something useful to say. Tapping Pip interrupts it for a moment. */
export function Guide({ children, mood, size = 'w-16 sm:w-20', cheer }: { children: ReactNode; mood?: Mood; size?: string; cheer?: number }) {
  const [quip, setQuip] = useState('')
  useEffect(() => {
    if (!quip) return
    const t = setTimeout(() => setQuip(''), 2600)
    return () => clearTimeout(t)
  }, [quip])
  return (
    <div className="flex items-center gap-5">
      <Mascot className={size} mood={mood} cheer={cheer} onSay={setQuip} />
      <p className="relative max-w-[34ch] pop rounded-[18px] rounded-bl-[4px] bg-white px-4 py-3 text-[15px] leading-snug font-semibold" aria-live="polite">{quip || children}</p>
    </div>
  )
}

/** The top of every screen: what this page says, and Pip with the next step. `hero` puts it on the brand's lavender. */
export function PageHead({ label, title, children, guide, mood, cheer, side, hero }: {
  label?: ReactNode; title: ReactNode; children?: ReactNode; guide?: ReactNode; mood?: Mood; cheer?: number; side?: ReactNode; hero?: boolean
}) {
  return (
    <header className={hero ? 'stage-lav mb-8 p-6 sm:p-9' : 'mb-8'}>
      <div className="flex flex-wrap items-center justify-between gap-x-12 gap-y-6">
        <div className="max-w-[720px] min-w-0 flex-1 basis-[380px]">
          {label && <p className="label mb-2">{label}</p>}
          <h1 className="title">{title}</h1>
          {children && <div className="mt-3 text-[17px] leading-snug">{children}</div>}
        </div>
        {side}
        {guide && <Guide mood={mood} cheer={cheer}>{guide}</Guide>}
      </div>
    </header>
  )
}

/** The hand-drawn red line under a heading's key word. */
export function Underlined({ children }: { children: ReactNode }) {
  return (
    <em className="relative inline-block">
      {children}
      <svg viewBox="0 0 320 33" preserveAspectRatio="none" aria-hidden className="absolute -bottom-[8%] left-0 h-[0.24em] w-[106%]">
        <path d="M8 26 Q144 -5 308 13 Q221 10 95 29" stroke="var(--color-red)" strokeWidth="7" fill="none" strokeLinecap="round" />
      </svg>
    </em>
  )
}

export function Loading({ children = 'Loading…' }: { children?: ReactNode }) {
  return <div className="grid min-h-[50vh] place-items-center"><Guide mood="think">{children}</Guide></div>
}
