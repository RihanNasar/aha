import { Link } from 'react-router'
import { day, type SessionBrief } from './api'
import { Grade, STATUS, StatusIcon } from './ui'

export function ClassList({ sessions, forTeacher }: { sessions: SessionBrief[]; forTeacher?: boolean }) {
  return (
    <ul className="panel divide-y divide-line overflow-hidden">
      {sessions.map((s) => (
        <li key={s.id} className="relative grid grid-cols-[1fr_auto] items-center gap-x-6 gap-y-1 px-5 py-3.5 hover:bg-mist md:grid-cols-[1.1fr_1.5fr_1.5fr_110px]">
          <div>
            <Link to={`/classes/${s.id}`} className="font-semibold after:absolute after:inset-0">
              {forTeacher ? s.student : `${s.tutor} with ${s.student}`}
            </Link>
            <p className="text-[15px] text-soft">{day(s.created_at)}</p>
          </div>
          <p className="col-start-1 text-[15px] md:col-start-auto">{s.chapter ?? (s.subject || 'No chapter')}</p>
          {s.stage === 'done' ? (
            <p className="col-start-1 flex items-center gap-2 text-[15px] md:col-start-auto">
              {s.worst && (
                <>
                  <StatusIcon status={s.worst.status} />
                  {s.worst.status === 'green' ? 'Everything landed' : (
                    <span>{s.worst.name}<span className="text-soft">: {STATUS[s.worst.status].label.toLowerCase()}</span></span>
                  )}
                </>
              )}
            </p>
          ) : (
            <p className="col-start-1 text-[15px] text-soft md:col-start-auto">
              {s.stage === 'failed' ? 'Could not be graded' : s.stage === 'transcribing' ? 'Transcribing…' : 'Grading…'}
            </p>
          )}
          <div className="col-start-2 row-span-3 row-start-1 md:col-start-auto md:row-span-1 md:row-start-auto">
            {s.teaching && <Grade grade={s.teaching} size="sm" />}
          </div>
        </li>
      ))}
    </ul>
  )
}
