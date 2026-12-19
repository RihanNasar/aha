import { useCallback, useEffect, useState } from 'react'

export type Status = 'green' | 'amber' | 'red' | 'insufficient'
export type Role = 'owner' | 'teacher' | 'student'
export type Stage = 'transcribing' | 'analysing' | 'done' | 'failed'
export type Signal =
  | 'paraphrase' | 'correct' | 'wrong' | 'hesitation' | 'bare_ack' | 'question'
  | 'clear_explanation' | 'unclear_explanation' | 'example_given' | 'check_for_understanding'

export type Part = 'clarity' | 'coverage' | 'checking' | 'examples' | 'accuracy'
export type Letter = 'A' | 'B' | 'C' | 'D'
export interface Grade { score: number | null; letter: Letter | null }
export interface TeachingGrade extends Grade { parts: Record<Part, number | null> }
export interface StudentGrade extends Grade { shown: number; topics: number }

export interface SessionBrief {
  id: string
  tutor: string
  student: string
  subject: string
  stage: Stage
  error: string | null
  created_at: string
  chapter_id: string | null
  chapter: string | null
  added_by: string | null
  teaching: TeachingGrade | null
  understood: number | null
  worst: { name: string; status: Status } | null
}
export interface Evidence {
  id: string
  speaker: 'tutor' | 'student'
  quote: string
  timestamp_s: number
  line: number
  signal_type: Signal
}
export interface Idea { id: string; text: string; page: number; quote: string }
export interface Difference { line: number; quote: string; page: number; book_quote: string; note: string }
export interface Concept {
  id: string
  name: string
  status: Status
  explanation_score: number | null
  comprehension_score: number | null
  disputed: boolean
  topic: string | null
  /** The chapter's key ideas for this topic, with the line where each was taught, if it was. */
  ideas: (Idea & { line: number | null })[]
  differs: Difference[]
  example_line: number | null
  check_line: number | null
  start_s: number
  end_s: number
  start_line: number
  end_line: number
  confidence: 'low' | 'medium' | 'high'
  finding: string
  reteach_plan: { opener: string; checks: { ask: string; answer: string }[] } | null
  summary: string
  why: string
  why_line: number | null
  prerequisites: string[]
  evidence: Evidence[]
}
export interface Utterance { speaker: 'tutor' | 'student'; start: number; end: number; text: string }
export interface Engagement {
  tutor_talk_s: number
  student_talk_s: number
  student_turns: number
  bare_acks: number
  median_delay_s: number | null
  timing: 'measured' | 'stamped' | 'estimated'
}
export interface Verdict {
  label: string; tone: 'good' | 'fair' | 'poor'; text: string
  serious: { kind: 'rude' | 'made_up'; line: number; quote: string; note: string; session_id: string }[]
}
export interface Tip { text: string; line: number }
export interface Session extends SessionBrief {
  concepts: Concept[]
  has_audio: boolean
  timing: Engagement['timing'] | null
  transcript: Utterance[]
  engagement: Engagement | null
  quotes_dropped: number
  tips: { went_well: Tip | null; do_better: Tip[] }
  verdict: Verdict | null
}
export type Citation =
  | { source: 'book'; page: number; pdf: number }
  | { source: 'class'; session_id: string; date: string; line: number; timestamp_s: number; quote: string }
export interface ChatReply { answer: string; found: boolean; right?: boolean | null; citations: Citation[] }

export interface Topic { id: string; name: string; summary: string; why: string; builds_on: string[]; ideas: Idea[] }
export interface Chapter {
  id: string
  title: string
  subject: string
  filename: string
  topics: Topic[]
  stage: 'reading' | 'done' | 'failed'
  error: string | null
  pages: { n: number; pdf: number }[]
  classes: number
}
/** A class as its student sees it: no scores and no grades. */
export interface Recap extends Pick<SessionBrief, 'id' | 'tutor' | 'student' | 'subject' | 'stage' | 'created_at' | 'chapter_id' | 'chapter'> {
  topics: { name: string; status: Status }[]
}
export interface Meeting {
  id: string; teacher: string; student: string; chapter_id: string | null; chapter: string | null
  starts_at: string; minutes: number; link: string | null; note: string
  /** The class that was added to it afterwards. */
  session_id: string | null
}
export interface People { teachers: string[]; students: string[] }

export interface Reteach {
  id: string; name: string; status: Status; comprehension_score: number | null
  student: string; tutor: string; session_id: string; created_at: string
}
export interface TeacherPage {
  name: string
  verdict: Verdict | null
  grade: TeachingGrade
  tips: (Tip & { session_id: string; student: string; created_at: string; said: Utterance })[]
  went_well: (Tip & { session_id: string; student: string; said: Utterance }) | null
  reteach: Reteach[]
  to_cover: { student: string; chapter_id: string; topic: string; ideas: Idea[] }[]
  differs: (Difference & { session_id: string; student: string; concept: string })[]
  sessions: SessionBrief[]
}
export type StudyStatus = Status | 'untaught'
export interface StudyTopic extends Topic { status: StudyStatus; page: number | null }
export interface StudentPage {
  name: string
  chapters: { id: string | null; title: string; topics: StudyTopic[]; pages: Chapter['pages'] }[]
}
export interface Overview {
  classes: number
  teaching: number | null
  understanding: number | null
  teachers: { name: string; classes: number; students: number; grade: TeachingGrade; understood: number | null; differs: number; verdict: Verdict | null }[]
  students: { name: string; classes: number; grade: StudentGrade; revisit: number; did: { right: number; wrong: number; asked: number; okay: number } }[]
  sessions: SessionBrief[]
  grids: {
    id: string; title: string; students: string[]
    topics: { id: string; name: string; cells: ({ status: Status; score: number | null; session_id: string; concept_id: string } | null)[] }[]
  }[]
  reteach: Reteach[]
}

export const SIGNED_OUT = 'Sign in first.'

export async function api<T>(path: string, init?: RequestInit & { json?: unknown }): Promise<T> {
  const { json, ...rest } = init ?? {}
  let response: Response
  try {
    response = await fetch(`/api${path}`, {
      ...rest,
      ...(json !== undefined && {
        method: rest.method ?? 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(json),
      }),
    })
  } catch {
    throw new Error('The server is not reachable. Check that it is running.')
  }
  if (!response.ok) {
    const body = await response.json().catch(() => null)
    if (response.status === 401 && body?.detail === SIGNED_OUT) dispatchEvent(new Event('signed-out'))
    throw new Error(typeof body?.detail === 'string' ? body.detail : `Something went wrong (${response.status}).`)
  }
  const text = await response.text()
  return (text ? JSON.parse(text) : null) as T
}

/** Load a path (or nothing yet, if null), and keep reloading while `busy` says the server is still working on it. */
export function useApi<T>(path: string | null, busy?: (data: T) => boolean) {
  const [state, setState] = useState<{ path: string | null; data?: T; error?: string }>({ path })
  const [tick, setTick] = useState(0)
  const reload = useCallback(() => setTick((t) => t + 1), [])
  const current = state.path === path ? state : { path }
  const waiting = current.data !== undefined && !!busy?.(current.data)

  useEffect(() => {
    if (path === null) return
    let live = true
    api<T>(path).then(
      (data) => live && setState({ path, data }),
      (e: Error) => live && setState((s) => ({ path, data: s.path === path ? s.data : undefined, error: e.message })),
    )
    return () => { live = false }
  }, [path, tick])

  useEffect(() => {
    if (!waiting) return
    const timer = setInterval(reload, 1500)
    return () => clearInterval(timer)
  }, [waiting, reload])

  return { data: current.data, error: current.error, reload }
}

export const working = (s: { stage: Stage }) => s.stage === 'transcribing' || s.stage === 'analysing'
export const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`
export const at = (role: 'teacher' | 'student', name: string) => `/${role}/${encodeURIComponent(name)}`
export const day = (iso: string) =>
  new Date(iso).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' })
