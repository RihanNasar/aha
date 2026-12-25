import { useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { api, at, useApi } from './api'
import { Loading, PageHead } from './Mascot'
import { Avatar, Notice, Tally } from './ui'

interface Person { id: string; name: string; role: 'teacher' | 'student'; email: string | null; joined: boolean; teachers: string[] }
interface Invite { name: string; url: string; joined: boolean }

/** Where the owner adds teachers and students, and says who teaches whom. */
export function People() {
  const { data, error, reload } = useApi<Person[]>('/team')
  const [problem, setProblem] = useState('')
  const [invite, setInvite] = useState<Invite | null>(null)
  if (!data) return error ? <Notice tone="error">{error}</Notice> : <Loading />

  const act = (work: Promise<unknown>) => {
    setProblem('')
    return work.then(reload, (e: Error) => setProblem(e.message))
  }
  const show = (name: string, token: string, joined = false) => setInvite({ name, joined, url: `${location.origin}/join/${token}` })
  const link = (p: Person) => act(api<{ token: string }>(`/team/${p.id}/link`, { method: 'POST' }).then((r) => show(p.name, r.token, p.joined)))
  const remove = (p: Person) => {
    if (!confirm(`Remove ${p.name}? They can no longer log in, and their scheduled classes are cancelled. Classes already graded stay in your reports.`)) return
    setInvite(null)
    void act(api(`/team/${p.id}`, { method: 'DELETE' }))
  }
  const teachers = data.filter((p) => p.role === 'teacher')
  const students = data.filter((p) => p.role === 'student')
  const alone = students.filter((s) => !s.teachers.length)
  const guide = !teachers.length ? 'Start with a teacher. Then add students and pick who teaches them.'
    : !students.length ? 'Now the students. Pick their teacher as you add them.'
    : alone.length ? `${alone[0].name} has no teacher yet. Pick one below.`
    : 'Everyone has a seat. Send each person their own link.'

  return (
    <>
      <PageHead hero title={<>Who is in <em>the room?</em></>} guide={guide}>
        <p>Add your teachers and students, and choose who teaches whom.</p>
      </PageHead>
      <ul className="-mt-2 mb-10 grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-4">
        <Tally n={teachers.length} one="teacher" more="teachers" icon="board" tone="butter" to="#teachers" />
        <Tally n={students.length} one="student" more="students" icon="people" tone="mint" to="#students" />
        <Tally n={`${data.filter((p) => p.joined).length}/${data.length}`} one="have joined" icon="link" tone="white" />
        <Tally n={alone.length} one="student without a teacher" more="students without a teacher" icon="again" tone={alone.length ? 'coral' : 'white'} to="#students" />
      </ul>
      {problem && <div className="mb-5"><Notice tone="error">{problem}</Notice></div>}
      {invite && <InviteBox invite={invite} onClose={() => setInvite(null)} />}
      <div className="grid items-start gap-x-6 gap-y-12 lg:grid-cols-[1fr_1.35fr]">
        <section id="teachers" className="scroll-mt-6">
          <h2 className="heading">Teachers</h2>
          <AddPerson role="teacher" teachers={[]} onAdded={(n, t) => { show(n, t); reload() }} onError={setProblem} />
          {teachers.length > 0 && (
            <ul className="mt-4 space-y-3">
              {teachers.map((t) => {
                const theirs = students.filter((s) => s.teachers.includes(t.id))
                return (
                  <li key={t.id} className="panel rise px-5 py-4">
                    <Row person={t} onLink={() => void link(t)} onRemove={() => remove(t)} />
                    <div className="mt-3 flex items-center gap-3 border-t border-line pt-3 text-[15px]">
                      {theirs.length > 0 && <span className="flex -space-x-2">{theirs.slice(0, 5).map((s) => <Avatar key={s.id} name={s.name} size="size-7 text-xs" />)}</span>}
                      <span className="text-soft">{theirs.length ? `Teaches ${theirs.map((s) => s.name).join(', ')}` : 'No students yet'}</span>
                    </div>
                  </li>
                )
              })}
            </ul>
          )}
        </section>
        <section id="students" className="scroll-mt-6">
          <h2 className="heading">Students</h2>
          <AddPerson role="student" teachers={teachers} onAdded={(n, t) => { show(n, t); reload() }} onError={setProblem} />
          {students.length > 0 && (
            <ul className="mt-4 space-y-3">
              {students.map((s) => (
                <li key={s.id} className={`panel rise px-5 py-4 ${s.teachers.length ? '' : 'ring-2 ring-[#ff9b85]'}`}>
                  <Row person={s} onLink={() => void link(s)} onRemove={() => remove(s)} />
                  <Picker
                    label={`Teachers of ${s.name}`} teachers={teachers} picked={s.teachers}
                    onChange={(ids) => void act(api(`/team/${s.id}/teachers`, { method: 'PUT', json: { teachers: ids } }))}
                  />
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </>
  )
}

function Row({ person: p, onLink, onRemove }: { person: Person; onLink: () => void; onRemove: () => void }) {
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
      <span className="flex items-center gap-3"><Avatar name={p.name} size="size-11 text-lg" /><Link to={at(p.role, p.name)} className="text-lg font-bold hover:text-accent">{p.name}</Link></span>
      <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-sm font-semibold ${p.joined ? 'bg-[#d9f3e4]' : 'bg-butter'}`} title={p.email ?? undefined}>
        <i className={`size-2 rounded-full ${p.joined ? 'bg-good' : 'bg-warn'}`} />{p.joined ? 'Joined' : 'Not joined yet'}
      </span>
      <span className="ml-auto flex items-center gap-2">
        <button className="btn btn-quiet !px-3.5 !py-1.5 text-sm" onClick={onLink}>{p.joined ? 'Password link' : 'Join link'}</button>
        <button className="rounded-full px-2.5 py-1.5 text-sm font-semibold text-soft hover:bg-[#ffe4df] hover:text-bad" onClick={onRemove} aria-label={`Remove ${p.name}`}>Remove</button>
      </span>
    </div>
  )
}

function Picker({ label, teachers, picked, onChange }: { label: string; teachers: Person[]; picked: string[]; onChange: (ids: string[]) => void }) {
  if (!teachers.length) return null
  return (
    <fieldset className="mt-2 flex flex-wrap items-center gap-2">
      <legend className="sr-only">{label}</legend>
      <span className="text-[15px] text-soft">{picked.length ? 'Taught by' : 'Pick a teacher'}</span>
      {teachers.map((t) => (
        <label key={t.id} className="cursor-pointer rounded-full border border-[#c9c4d8] bg-white px-3 py-0.5 text-[15px] font-semibold transition-all has-checked:border-ink has-checked:bg-ink has-checked:text-white has-checked:shadow-[0_6px_12px_-6px_rgb(22_20_27/0.6)] has-focus-visible:outline-3 has-focus-visible:outline-[#5752f8] hover:border-ink">
          <input
            type="checkbox" className="sr-only" checked={picked.includes(t.id)}
            onChange={(e) => onChange(e.target.checked ? [...picked, t.id] : picked.filter((id) => id !== t.id))}
          />{t.name}
        </label>
      ))}
    </fieldset>
  )
}

function AddPerson({ role, teachers, onAdded, onError }: {
  role: Person['role']; teachers: Person[]; onAdded: (name: string, token: string) => void; onError: (message: string) => void
}) {
  const [name, setName] = useState('')
  const [picked, setPicked] = useState<string[]>([])
  const [busy, setBusy] = useState(false)
  async function submit(e: FormEvent) {
    e.preventDefault()
    onError('')
    setBusy(true)
    try {
      const { token } = await api<{ token: string }>('/team', { json: { role, name, teachers: picked } })
      onAdded(name.trim(), token)
      setName('')
    } catch (e) {
      onError((e as Error).message)
    }
    setBusy(false)
  }
  return (
    <form onSubmit={submit} className="panel pop mt-3 p-4">
      <div className="flex gap-2">
        <input className="field" required maxLength={80} value={name} onChange={(e) => setName(e.target.value)} aria-label={`Name of the new ${role}`} placeholder={`${role === 'teacher' ? 'Teacher' : 'Student'}’s name`} autoComplete="off" />
        <button className="btn btn-main whitespace-nowrap" disabled={busy || !name.trim()}>Add {role}</button>
      </div>
      {role === 'student' && <Picker label="Teachers of the new student" teachers={teachers} picked={picked} onChange={setPicked} />}
    </form>
  )
}

function InviteBox({ invite, onClose }: { invite: Invite; onClose: () => void }) {
  const [copied, setCopied] = useState('')
  const local = ['localhost', '127.0.0.1'].includes(location.hostname)
  return (
    <section className="panel tint mb-10 !bg-butter p-6" aria-live="polite">
      <div className="flex items-start justify-between gap-4">
        <h2 className="heading">Send {invite.name} this link</h2>
        <button className="link text-[15px]" onClick={onClose}>Close</button>
      </div>
      <p className="mt-1">{invite.joined ? 'It lets them choose a new password.' : 'They choose their own email and password.'} It works once, for 7 days. Anyone who has it can use it, so send it privately.</p>
      <div className="mt-4 flex flex-wrap gap-2">
        <input className="field min-w-0 flex-1 basis-64" readOnly value={invite.url} aria-label="Link" onFocus={(e) => e.target.select()} />
        <button className="btn btn-main" onClick={() => navigator.clipboard.writeText(invite.url).then(() => setCopied(invite.url), () => setCopied(''))}>{copied === invite.url ? 'Copied' : 'Copy link'}</button>
      </div>
      {local && <p className="mt-3 text-[15px]">Aha! is running on this computer only, so the link opens only here. To try it, use a private browser window.</p>}
    </section>
  )
}
