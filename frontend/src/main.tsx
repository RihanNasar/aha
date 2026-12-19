import { StrictMode, useCallback, useEffect, useState, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, Link, Navigate, Route, Routes, useParams } from 'react-router'
import { AddClass } from './AddClass'
import { api, SIGNED_OUT, type Role } from './api'
import { Join, LogIn, SignUp } from './Auth'
import { Loading } from './Mascot'
import { Materials } from './Materials'
import { homeOf, MeContext, type Me } from './me'
import { Footer, OutsideNav, Shell } from './Nav'
import { Owner } from './Owner'
import { People } from './People'
import { Progress } from './Progress'
import { Report } from './Report'
import { Schedule } from './Schedule'
import { Student } from './Student'
import { Teacher } from './Teacher'
import { Notice } from './ui'
import './styles.css'

function App() {
  const [me, setMe] = useState<Me | null | undefined>(undefined)
  const [error, setError] = useState('')
  const refresh = useCallback(async () => {
    setError('')
    await api<Me>('/me').then(setMe, (e: Error) => (e.message === SIGNED_OUT ? setMe(null) : setError(e.message)))
  }, [])
  useEffect(() => {
    void refresh()
    const out = () => setMe(null)
    addEventListener('signed-out', out)
    return () => removeEventListener('signed-out', out)
  }, [refresh])

  return (
    <MeContext.Provider value={{ me: me ?? null }}>
      {me ? <Shell me={me}><Pages key={me.id} me={me} /></Shell> : me === undefined ? (
        <main className="mx-auto max-w-2xl px-5 pt-10">
          {error ? <Notice tone="error">{error} <button className="link" onClick={() => void refresh()}>Try again</button></Notice> : <Loading />}
        </main>
      ) : (
        <>
          <OutsideNav />
          <main className="mx-auto min-h-[70vh] max-w-6xl px-5 pt-8 pb-24"><Outside /></main>
          <Footer />
        </>
      )}
    </MeContext.Provider>
  )
}

/** The landing page is its own small site in public/welcome. */
function Welcome() {
  useEffect(() => location.replace('/welcome/index.html'), [])
  return <Loading />
}

function Outside() {
  return (
    <Routes>
      <Route path="/" element={<Welcome />} />
      <Route path="/signup" element={<SignUp />} />
      <Route path="/join/:token" element={<Join />} />
      <Route path="*" element={<LogIn />} />
    </Routes>
  )
}

/** The server refuses whatever an account may not see. This only avoids offering it. */
function Pages({ me }: { me: Me }) {
  const only = (page: ReactNode, ...roles: Role[]) => (roles.includes(me.role) ? page : <Navigate to="/" replace />)
  return (
    <Routes>
      <Route path="/" element={<Navigate to={homeOf(me)} replace />} />
      <Route path="/login" element={<Navigate to="/" replace />} />
      <Route path="/signup" element={<Navigate to="/" replace />} />
      <Route path="/join/:token" element={<Join />} />
      <Route path="/owner" element={only(<Owner />, 'owner')} />
      <Route path="/people" element={only(<People />, 'owner')} />
      <Route path="/teacher/:name" element={only(<Teacher />, 'owner', 'teacher')} />
      <Route path="/student/:name" element={me.role === 'owner' ? <Progress /> : only(<OwnStudy />, 'student')} />
      <Route path="/schedule" element={<Schedule />} />
      <Route path="/classes/:id" element={me.role === 'student' ? <Navigate to="/schedule" replace /> : <Report />} />
      <Route path="/new" element={<AddClass />} />
      <Route path="/materials" element={only(<Materials />, 'owner', 'teacher')} />
      <Route path="*" element={<p>This page does not exist. <Link className="link" to="/">Go to the start</Link></p>} />
    </Routes>
  )
}

const OwnStudy = () => <Student key={useParams().name} />

createRoot(document.getElementById('root')!).render(<StrictMode><BrowserRouter><App /></BrowserRouter></StrictMode>)
