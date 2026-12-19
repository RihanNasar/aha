import { useState, type FormEvent, type ReactNode } from 'react'
import { Link, useParams } from 'react-router'
import { api, useApi, type Role } from './api'
import { Guide, Loading, Mascot, Underlined } from './Mascot'
import { Notice } from './ui'

/** The first thing anyone sees: what Aha! is, and the sign-up form for owners. */
export function SignUp() {
  return (
    <>
      <header className="bleed -mt-8 bg-lav pt-6 pb-16">
        <div className="grid items-center gap-x-14 gap-y-12 lg:grid-cols-[1.1fr_1fr]">
          <div className="text-center lg:text-left">
            <h1 className="text-[clamp(54px,8vw,108px)] leading-[0.96] font-extrabold !tracking-[-0.06em]">Did it really <Underlined>click?</Underlined></h1>
            <p className="mx-auto mt-8 max-w-[26em] text-xl leading-normal tracking-tight lg:mx-0">
              Class just ended. See what stuck, what slipped, and one thing to try before tomorrow.
            </p>
            <Mascot className="mx-auto mt-8 w-40 lg:mx-0" side="right" />
          </div>
          <AuthForm title="Sign up your institute" button="Create my account" path="/signup" fields={['institute', 'name', 'email', 'newPassword']}>
            For owners. You add your teachers and students next. Already have an account? <Link className="link" to="/login">Log in</Link>
          </AuthForm>
        </div>
      </header>
      <section className="pt-14">
        <h2 className="title">One class, <em>three views</em></h2>
        <ul className="mt-8 grid gap-6 md:grid-cols-3">
          {[
            ['Owner', 'bg-lav', 'Grades for every teacher and student, how they are moving, and where students get stuck.'],
            ['Teacher', 'bg-butter', 'What to try next time, what to teach again, and the classes coming up.'],
            ['Student', 'bg-[#ffd3cc]', 'Ask Pip, talk it through, revise with cards and see the chapter as a mind map.'],
          ].map(([title, tone, text]) => (
            <li key={title} className={`tint rounded-[22px] p-7 ${tone}`}><h3 className="heading">{title}</h3><p className="mt-2">{text}</p></li>
          ))}
        </ul>
      </section>
    </>
  )
}

export function LogIn() {
  return (
    <Solo guide="Good to see you. Same seat as last time?">
      <AuthForm title="Log in" button="Log in" path="/login" fields={['email', 'password']}>
        New institute? <Link className="link" to="/signup">Sign up as the owner</Link>. Teachers and students join with a link from their owner, who can also send a new one if you forget your password.
      </AuthForm>
    </Solo>
  )
}

export function Join() {
  const { token = '' } = useParams()
  const { data, error } = useApi<{ name: string; role: Role; email: string | null; institute: string }>(`/invites/${token}`)
  if (error) return <Solo guide="Hmm. This door is locked."><div className="panel pop p-7"><h1 className="heading">This link does not work</h1><p className="mt-2">{error} <Link className="link" to="/login">Log in</Link></p></div></Solo>
  if (!data) return <Loading />
  return (
    <Solo guide={data.email ? 'New password, same you.' : `Hi ${data.name}! I have been saving you a seat.`}>
      <AuthForm title={data.email ? 'Choose a new password' : `Join ${data.institute}`} button={data.email ? 'Save and log in' : 'Join'} path={`/invites/${token}`} fields={['email', 'newPassword']} start={{ email: data.email ?? '' }}>
        This link is for <b>{data.name}</b>, {data.role} at {data.institute}.
      </AuthForm>
    </Solo>
  )
}

function Solo({ guide, children }: { guide: string; children: ReactNode }) {
  return (
    <>
      <div className="bleed -mt-8 flex min-h-[72vh] flex-col items-center justify-center gap-9 bg-lav pt-6 pb-20"><Guide size="w-24">{guide}</Guide><div className="w-full max-w-lg">{children}</div></div>
    </>
  )
}

const FIELDS = {
  institute: { name: 'institute', label: 'Institute name', type: 'text', auto: 'organization' },
  name: { name: 'name', label: 'Your name', type: 'text', auto: 'name' },
  email: { name: 'email', label: 'Email', type: 'email', auto: 'email' },
  password: { name: 'password', label: 'Password', type: 'password', auto: 'current-password' },
  newPassword: { name: 'password', label: 'Password', type: 'password', auto: 'new-password' },
}

function AuthForm({ title, button, path, fields, start = {}, children }: {
  title: string; button: string; path: string; fields: (keyof typeof FIELDS)[]; start?: Record<string, string>; children: ReactNode
}) {
  const [values, setValues] = useState<Record<string, string>>(start)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  async function submit(e: FormEvent) {
    e.preventDefault()
    setError('')
    setBusy(true)
    try {
      await api(path, { json: values })
      location.replace('/') // a fresh start, so nothing of an earlier login is left on the page
    } catch (e) {
      setError((e as Error).message)
      setBusy(false)
    }
  }
  return (
    <form onSubmit={submit} className="panel pop p-7">
      <h2 className="heading">{title}</h2>
      <p className="mt-2 text-[15px] text-soft">{children}</p>
      <div className="mt-5 space-y-4">
        {fields.map((key) => {
          const f = FIELDS[key]
          return (
            <label key={key} className="block">
              <span className="mb-1 block font-bold">{f.label}{key === 'newPassword' && <span className="font-normal text-soft"> (8 letters or more)</span>}</span>
              <input
                className="field" type={f.type} name={f.name} autoComplete={f.auto} required maxLength={f.name === 'name' || f.name === 'institute' ? 80 : 200} minLength={key === 'newPassword' ? 8 : undefined}
                value={values[f.name] ?? ''} onChange={(e) => setValues((v) => ({ ...v, [f.name]: e.target.value }))}
              />
            </label>
          )
        })}
      </div>
      {error && <div className="mt-4"><Notice tone="error">{error}</Notice></div>}
      <button className="btn btn-main mt-6 w-full !py-3.5" disabled={busy}>{busy ? 'One moment…' : button}</button>
    </form>
  )
}
