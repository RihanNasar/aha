import { type ReactNode } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'
import { api, at, useApi, type People } from './api'
import { Controls } from './Mascot'
import { homeOf, type Me } from './me'
import { Avatar } from './ui'

export function Brand({ light }: { light?: boolean }) {
  return (
    <Link to="/" aria-label="Aha! start page" className={`flex w-fit items-center gap-2.5 text-[29px] leading-none font-extrabold tracking-[-0.06em] ${light ? 'text-white' : ''}`}>
      <span className="flex size-8 -rotate-13 items-center justify-center gap-[3px] rounded-full bg-red" aria-hidden>
        <i className="h-3 w-1 rounded-full bg-ink" /><i className="h-3 w-1 rounded-full bg-ink" />
      </span>
      Aha!
    </Link>
  )
}

const ICONS = {
  home: <path d="M4 13h6V4H4zM14 20h6v-9h-6zM4 20h6v-3H4zM14 7h6V4h-6z" />,
  people: <><circle cx="9" cy="8" r="3.5" /><path d="M2.5 20c.4-3.800 3-6 6.500-6s6.100 2.200 6.500 6M16 4.800a3.500 3.500 0 0 1 0 6.400M18 14.500c2 .8 3.200 2.700 3.500 5.500" /></>,
  calendar: <><rect x="3.500" y="5" width="17" height="15.500" rx="3" /><path d="M3.500 10h17M8 3v4M16 3v4" /></>,
  book: <path d="M12 6.500C10 5 7 4.500 3.500 4.500v13.500c3.500 0 6.500.5 8.500 2 2-1.500 5-2 8.500-2V4.500C17 4.500 14 5 12 6.500zm0 0V20" />,
  plus: <path d="M12 5v14M5 12h14" />,
}
const Icon = ({ name }: { name: keyof typeof ICONS }) => (
  <svg viewBox="0 0 24 24" className="size-[22px] shrink-0" fill="none" stroke="currentColor" strokeWidth="1.900" strokeLinecap="round" strokeLinejoin="round" aria-hidden>{ICONS[name]}</svg>
)

const HOME = { owner: 'Overview', teacher: 'My teaching', student: 'Study' }
type Page = [to: string, label: string, icon: keyof typeof ICONS]

/** The top of the pages for people who are not logged in. */
export function OutsideNav() {
  const { pathname } = useLocation()
  return (
    <header className="bg-lav">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-5 py-5">
        <Brand />
        {pathname === '/signup' ? <Link to="/login" className="btn btn-quiet">Log in</Link> : <Link to="/signup" className="link">Sign up as an owner</Link>}
      </div>
    </header>
  )
}

/** The frame around every page: a side bar on a computer, a tab bar on a phone. */
export function Shell({ me, children }: { me: Me; children: ReactNode }) {
  const { pathname } = useLocation()
  async function logOut() {
    await api('/logout', { method: 'POST' }).catch(() => {})
    // The next person on this device should not find this one's chats.
    Object.keys(localStorage).filter((k) => k.startsWith('chat:')).forEach((k) => localStorage.removeItem(k))
    location.assign('/login')
  }
  const pages: Page[] = [
    [homeOf(me), HOME[me.role], 'home'],
    ...(me.role === 'owner' ? [['/people', 'People', 'people'] as Page] : []),
    ['/schedule', me.role === 'student' ? 'My classes' : 'Schedule', 'calendar'],
    ...(me.role === 'student' ? [] : [['/materials', 'Materials', 'book'] as Page]),
  ]
  const here = (to: string) => (decodeURIComponent(pathname) === decodeURIComponent(to) ? ('page' as const) : undefined)
  return (
    <div className="lg:grid lg:grid-cols-[244px_minmax(0,1fr)]">
      <aside className="sticky top-0 hidden h-dvh flex-col overflow-y-auto bg-night bg-[radial-gradient(120%_40%_at_0%_0%,#4a3b92_0,transparent_70%),radial-gradient(90%_30%_at_100%_100%,#6b2b3d_0,transparent_70%)] px-4 py-6 text-white lg:flex">
        <div className="px-2"><Brand light /></div>
        <Link to="/new" className="btn mt-8 bg-lav text-ink shadow-[inset_0_1px_0_rgb(255_255_255/0.8),0_12px_24px_-8px_rgb(150_130_255/0.7)] hover:bg-white"><Icon name="plus" />Add a class</Link>
        <nav aria-label="Pages" className="mt-6 space-y-1">
          {pages.map(([to, label, icon]) => (
            <Link key={to} to={to} aria-current={here(to)} className="flex items-center gap-3 rounded-xl px-3 py-2.5 font-semibold text-[#c9c5d6] transition-colors hover:bg-white/8 hover:text-white aria-[current]:bg-white aria-[current]:text-ink aria-[current]:shadow-[0_10px_22px_-8px_rgb(0_0_0/0.6)]">
              <Icon name={icon} />{label}
            </Link>
          ))}
        </nav>
        <div className="mt-auto pt-8">
          <div className="flex items-center gap-3 px-2">
            <Avatar name={me.name} />
            <div className="min-w-0 leading-tight"><p className="truncate font-semibold">{me.name}</p><p className="truncate text-sm text-[#b1acc2]">{me.institute}</p></div>
          </div>
          <div className="mt-4 border-t border-white/12 px-2 pt-4 text-[#c9c5d6]">
            <Controls />
            <button className="mt-3 text-[15px] font-semibold hover:text-white" onClick={() => void logOut()}>Log out</button>
          </div>
        </div>
      </aside>

      <div className="min-w-0">
        <header className="flex items-center justify-between gap-4 px-5 pt-4 lg:hidden">
          <Brand />
          <Account me={me} onLogOut={() => void logOut()} />
        </header>
        <main className="mx-auto min-h-dvh max-w-[1160px] px-5 pt-6 pb-32 lg:px-10 lg:pt-9 lg:pb-24">
          {me.role === 'owner' && <Jump pathname={pathname} />}
          {children}
        </main>
      </div>

      <nav aria-label="Pages" className="fixed inset-x-0 bottom-0 z-30 flex border-t border-line bg-white px-1 shadow-[0_-10px_30px_-12px_rgb(52_36_120/0.3)] pb-[env(safe-area-inset-bottom)] lg:hidden">
        {[...pages, ['/new', 'Add class', 'plus'] as Page].map(([to, label, icon]) => (
          <Link key={to} to={to} aria-current={here(to)} className="flex min-w-0 flex-1 flex-col items-center gap-0.5 py-2 text-[13px] font-semibold text-soft aria-[current]:text-accent"><Icon name={icon} /><span className="truncate">{label}</span></Link>
        ))}
      </nav>
    </div>
  )
}

function Account({ me, onLogOut }: { me: Me; onLogOut: () => void }) {
  return (
    <details className="relative" onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) e.currentTarget.open = false }}>
      <summary className="cursor-pointer list-none rounded-full" aria-label={`Account of ${me.name}`}><Avatar name={me.name} size="size-11 text-lg" /></summary>
      <div className="panel pop absolute right-0 z-40 mt-2 w-64 p-5">
        <p className="font-bold">{me.name}</p>
        <p className="text-[15px] break-words text-soft">{me.institute}<br />{me.email}</p>
        <div className="mt-4"><Controls /></div>
        <button className="btn btn-quiet mt-4 w-full" onClick={onLogOut}>Log out</button>
      </div>
    </details>
  )
}

/** On a person's page the owner can step to the next person. */
function Jump({ pathname }: { pathname: string }) {
  const navigate = useNavigate()
  const [, role, raw] = pathname.split('/')
  const { data } = useApi<People>(role === 'teacher' || role === 'student' ? '/people' : null)
  const name = raw ? decodeURIComponent(raw) : ''
  const names = role === 'teacher' ? data?.teachers : data?.students
  if (!names || !name || (role !== 'teacher' && role !== 'student')) return null
  return (
    <div className="mb-6 flex items-center justify-between gap-4">
      <Link className="link text-[15px]" to="/owner">Back to the overview</Link>
      <select aria-label={`Which ${role}`} className="field !w-auto !py-2 text-[15px] font-semibold" value={name} onChange={(e) => navigate(at(role, e.target.value))}>
        {[...new Set([name, ...names])].sort().map((n) => <option key={n}>{n}</option>)}
      </select>
    </div>
  )
}

export function Footer() {
  return (
    <footer className="border-t border-line">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-8 gap-y-4 px-5 py-7">
        <Brand />
        <Controls />
      </div>
    </footer>
  )
}
