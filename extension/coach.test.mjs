// Run with: node --test extension
import assert from 'node:assert/strict'
import test from 'node:test'
import './coach.js'
const { tip, onlyOkay } = globalThis.Coach
const say = (...turns) => turns.map(([speaker, text], i) => ({ speaker, text, start: i * 10 }))

test('agreeing is told apart from answering', () => {
  assert.ok(onlyOkay('Okay sir, got it.') && onlyOkay('ശരി'))
  assert.ok(!onlyOkay('Okay because the particles move'))
})
test('three okays in a row bring a tip, once', () => {
  const lines = say(['You', 'A'], ['Rahul K', 'Okay'], ['You', 'B'], ['Rahul K', 'Yes sir'], ['You', 'C'], ['Rahul K', 'Got it'])
  const memory = {}
  assert.match(tip(lines, 60, memory).text, /Ask Rahul/)
  assert.equal(tip(lines, 300, memory), null)
})
test('a real explanation is cheered only once it is finished', () => {
  const long = ['Rahul K', 'The gas spreads out because its particles are far apart and they move freely everywhere']
  assert.equal(tip(say(['You', 'Why?'], long), 20, {}), null)
  assert.equal(tip(say(['You', 'Why?'], long, ['You', 'Yes']), 30, {}).cheer, true)
})
test('a long stretch of only the teacher', () => {
  assert.match(tip([{ speaker: 'You', text: 'and so on', start: 0 }], 200, {}).text, /3 minutes of just you/)
  assert.equal(tip([{ speaker: 'You', text: 'and so on', start: 0 }], 100, {}), null)
})
test('tips are spaced out, and need the teacher to be known', () => {
  const memory = {}
  assert.match(tip(say(['You', 'Is that clear?']), 5, memory).text, /easy yes/)
  assert.equal(tip(say(['You', 'Is that clear?'], ['Rahul', 'ok'], ['You', 'Any doubts?']), 30, memory), null)
  assert.equal(tip(say(['Suresh', 'Is that clear?']), 5, {}), null)
})
