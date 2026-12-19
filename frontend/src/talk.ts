import { play, stopVoice } from './Mascot'

// Chrome, Edge and Safari can turn speech into text. TypeScript does not describe it yet.
interface Recognizer {
  lang: string; interimResults: boolean; start(): void; abort(): void
  onresult: (e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void
  onerror: (e: { error: string }) => void
  onend: () => void
}
type Maker = new () => Recognizer
const browser = globalThis as { SpeechRecognition?: Maker; webkitSpeechRecognition?: Maker }
const Recognition = browser.SpeechRecognition ?? browser.webkitSpeechRecognition

export const canHear = !!Recognition
export const canSpeak = 'speechSynthesis' in globalThis

let hearing: Recognizer | null = null

/** One spoken turn as text, or nothing if nobody spoke. `onWords` gets the words as they come. */
export function hear(onWords: (text: string) => void): Promise<string> {
  return new Promise((done, fail) => {
    const r = (hearing = new Recognition!())
    let text = ''
    r.lang = 'en-IN'
    r.interimResults = true
    r.onresult = (e) => {
      text = Array.from(e.results, (x) => x[0].transcript).join(' ').trim()
      onWords(text)
    }
    r.onerror = (e) => {
      if (e.error === 'not-allowed' || e.error === 'service-not-allowed') fail(new Error('Pip cannot hear you. Allow the microphone for this page, then try again.'))
      else if (e.error === 'audio-capture') fail(new Error('No microphone was found.'))
      else if (e.error === 'network') fail(new Error('Your browser could not turn speech into text. Check the internet connection, or type instead.'))
    }
    r.onend = () => done(text)
    r.start()
  })
}

/** Reads text aloud with Pip's voice if there is a key for it, or else with the device's own. Resolves when done. */
export async function say(text: string, pipVoice: boolean): Promise<void> {
  if (pipVoice) {
    const response = await fetch('/api/speak', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text: text.slice(0, 1500) }) })
    if (!response.ok) throw new Error((await response.json().catch(() => null))?.detail ?? 'The voice did not answer. Try again.')
    const url = URL.createObjectURL(await response.blob())
    await play(url)
    URL.revokeObjectURL(url)
    return
  }
  const voices = speechSynthesis.getVoices()
  const voice = voices.find((v) => v.lang === 'en-IN') ?? voices.find((v) => v.lang.startsWith('en'))
  speechSynthesis.cancel()
  // Long texts are cut off by some browsers, so it is read sentence by sentence.
  await Promise.all((text.match(/[^.!?\n]+[.!?]*/g) ?? [text]).map((part) => new Promise<void>((done) => {
    const u = new SpeechSynthesisUtterance(part)
    if (voice) u.voice = voice
    u.lang = voice?.lang ?? 'en-IN'
    u.onend = u.onerror = () => done()
    speechSynthesis.speak(u)
  })))
}

export function hush() {
  hearing?.abort()
  if (canSpeak) speechSynthesis.cancel()
  stopVoice()
}
