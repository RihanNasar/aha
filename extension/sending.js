// Works out whose class a finished call was. Used by the background sender and by the popup.
;(function (root) {
  const tidy = (name) => name.toLowerCase().replace(/\s+/g, ' ').trim()
  const first = (name) => tidy(name).split(' ')[0]

  /** The one person on the list a caption name means: "Rahul K" is "Rahul". Nothing if it could be two. */
  function matchName(said, names) {
    const same = names.find((n) => tidy(n) === tidy(said))
    if (same) return same
    const close = names.filter((n) => first(n) === first(said))
    return close.length === 1 ? close[0] : null
  }

  /** The planned class this call was. A link is often used every week, so the time has to be near too. */
  function findMeeting(meetings, capture) {
    const code = capture.path?.match(/[a-z]{3,4}-[a-z]{3,4}-[a-z]{3,4}/)?.[0]
    const far = (m) => Math.abs(new Date(m.starts_at) - capture.startedAt)
    return meetings.filter((m) => code && !m.session_id && m.link?.includes(code) && far(m) < 12 * 3600e3).sort((a, b) => far(a) - far(b))[0] ?? null
  }

  /** Everything needed to send a class without asking anyone, or { why } when a person has to check it. */
  function decide({ me, people, chapters, meetings, capture }) {
    const speakers = [...new Set(capture.lines.map((l) => l.speaker))]
    const others = speakers.filter((s) => s !== 'You')
    const meeting = findMeeting(meetings, capture)
    const mine = { teacher: 'tutor', student: 'student' }[me.role]
    const roles = Object.fromEntries(speakers.map((s) => [s, 'skip']))
    if (mine && speakers.includes('You')) roles.You = mine
    // An owner in a call for two is whoever the other voice is not: usually the teacher.
    if (me.role === 'owner' && speakers.includes('You') && others.length === 1) {
      const isStudent = matchName(others[0], meeting ? [meeting.student] : people.students)
      const isTeacher = matchName(others[0], meeting ? [meeting.teacher] : people.teachers)
      if (isStudent && !isTeacher && (meeting || people.teachers.length === 1)) roles.You = 'tutor'
      else if (isTeacher && !isStudent && (meeting || people.students.length === 1)) roles.You = 'student'
    }

    const name = { tutor: meeting?.teacher, student: meeting?.student }
    if (!meeting && mine) name[mine] = me.name
    if (!meeting && !mine && roles.You && roles.You !== 'skip') name[roles.You] = people[roles.You === 'tutor' ? 'teachers' : 'students'][0]
    for (const role of ['tutor', 'student']) {
      if (roles.You === role) continue
      const list = name[role] ? [name[role]] : people[role === 'tutor' ? 'teachers' : 'students']
      const found = others.filter((s) => roles[s] === 'skip' && matchName(s, list))
      // In a planned class for two, the other voice is the other person, whatever Meet calls them.
      const voice = found.length === 1 ? found[0] : meeting && roles.You && others.length === 1 ? others[0] : null
      if (!voice) return { why: role === 'student' ? 'Pip could not tell which student this was. Pick them below.' : 'Pip could not tell who taught this. Pick them below.' }
      roles[voice] = role
      name[role] ??= matchName(voice, list)
    }
    const used = capture.lines.filter((l) => roles[l.speaker] !== 'skip')
    if (used.length < 4) return { why: 'This class is very short. Send it only if you want it graded.' }

    // Without a plan, a chapter is only assumed when there is just one to choose from. Otherwise the class
    // goes without one, and the report asks which chapter it was.
    const ready = chapters.filter((c) => c.stage === 'done')
    const chapter = meeting?.chapter_id ?? (ready.length === 1 ? ready[0].id : null)
    return { roles, tutor: name.tutor, student: name.student, chapter: chapter ?? '', meeting }
  }

  root.Sending = { matchName, findMeeting, decide }
})(globalThis)
