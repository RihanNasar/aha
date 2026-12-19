import assert from 'node:assert/strict'
import test from 'node:test'
import './sending.js'
const { decide, matchName } = globalThis.Sending

const startedAt = Date.parse('2026-12-19T10:00:00Z')
const talk = (...names) => ({ path: '/abc-defg-hij', startedAt, lines: names.map((speaker, i) => ({ speaker, start: i, text: 'x' })) })
const base = {
  me: { role: 'teacher', name: 'Tara' },
  people: { teachers: ['Tara'], students: ['Sam', 'Rahul'] },
  chapters: [{ id: 'c1', stage: 'done' }],
  meetings: [],
  capture: talk('You', 'Rahul K', 'You', 'Rahul K'),
}
const plan = { id: 'm1', teacher: 'Tara', student: 'Sam', chapter_id: 'c2', starts_at: '2026-12-19T10:05:00Z', link: 'https://meet.google.com/abc-defg-hij', session_id: null }

test('an unplanned class goes to the teacher logged in and the student Meet named', () => {
  const d = decide(base)
  assert.deepEqual([d.tutor, d.student, d.chapter, d.roles], ['Tara', 'Rahul', 'c1', { You: 'tutor', 'Rahul K': 'student' }])
})
test('a planned class is recognised even when Meet shows another name', () => {
  const d = decide({ ...base, meetings: [plan], capture: talk('You', 'Mum’s iPad', 'You', 'Mum’s iPad') })
  assert.deepEqual([d.student, d.chapter, d.meeting.id, d.roles['Mum’s iPad']], ['Sam', 'c2', 'm1', 'student'])
})
test('a plan from last week, or one already sent, is not used', () => {
  for (const m of [{ ...plan, starts_at: '2026-12-12T10:00:00Z' }, { ...plan, session_id: 's' }]) assert.equal(decide({ ...base, meetings: [m] }).meeting, null)
})
test('nobody is guessed', () => {
  assert.match(decide({ ...base, capture: talk('You', 'Someone', 'You', 'Someone') }).why, /which student/)
  assert.match(decide({ ...base, capture: talk('You', 'Sam', 'Rahul', 'You') }).why, /which student/)
  assert.equal(matchName('Asha P', ['Asha Rao', 'Asha Sen']), null)
})
test('an owner in a call for two is the one the other voice is not', () => {
  const me = { role: 'owner', name: 'Olive' }
  const d = decide({ ...base, me })
  assert.deepEqual([d.tutor, d.student, d.roles.You], ['Tara', 'Rahul', 'tutor'])
  assert.ok(decide({ ...base, me, people: { ...base.people, teachers: ['Tara', 'Uma'] } }).why)
  assert.equal(decide({ ...base, me, people: { ...base.people, teachers: ['Tara', 'Uma'] }, meetings: [plan], capture: talk('You', 'Sam', 'You', 'Sam') }).tutor, 'Tara')
  const watching = decide({ ...base, me, capture: talk('You', 'Tara', 'Sam', 'Tara', 'Sam') })
  assert.deepEqual([watching.tutor, watching.student, watching.roles.You], ['Tara', 'Sam', 'skip'])
})
test('a stranger is not guessed for an owner, and a student can send their own class', () => {
  assert.ok(decide({ ...base, me: { role: 'owner', name: 'Olive' }, capture: talk('You', 'Someone', 'You', 'Someone') }).why)
  const d = decide({ ...base, me: { role: 'student', name: 'Sam' }, people: { teachers: ['Tara'], students: ['Sam'] }, capture: talk('You', 'Tara', 'You', 'Tara') })
  assert.deepEqual([d.tutor, d.student, d.roles.You], ['Tara', 'Sam', 'student'])
})
test('a very short class waits for a person, an unknown chapter does not', () => {
  assert.match(decide({ ...base, capture: talk('You', 'Sam') }).why, /short/)
  assert.equal(decide({ ...base, chapters: [...base.chapters, { id: 'c3', stage: 'done' }] }).chapter, '')
})
