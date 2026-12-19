// Run with: node --test extension
import assert from 'node:assert/strict'
import test from 'node:test'
import './captions.js'
const { merge, update, stamp, toTranscript } = globalThis.Captions

test('a growing caption replaces itself', () => {
  assert.equal(merge('Half of', 'Half of six is three.'), 'Half of six is three.')
  assert.equal(merge('Have of', 'Half of six'), 'Half of six')
})
test('words trimmed from the front are kept', () => {
  assert.equal(merge('one two three four five six', 'four five six seven'), 'one two three four five six seven')
})
test('different speech is not merged', () => {
  assert.equal(merge('we take half of the coefficient', 'next is the formula'), null)
})
test('Malayalam words are compared', () => {
  assert.equal(merge('ശരി ടീച്ചർ', 'ശരി ടീച്ചർ മനസ്സിലായി'), 'ശരി ടീച്ചർ മനസ്സിലായി')
})
test('one element that is reused becomes two lines', () => {
  const lines = [], seen = new Map()
  update(lines, seen, [{ el: 1, speaker: 'You', text: 'Try x squared plus 6x' }], 1)
  update(lines, seen, [{ el: 1, speaker: 'You', text: 'Try x squared plus 6x equals 7.' }], 2)
  assert.equal(update(lines, seen, [{ el: 1, speaker: 'You', text: 'Try x squared plus 6x equals 7.' }], 3), false)
  update(lines, seen, [{ el: 1, speaker: 'Rahul', text: 'Umm' }], 9)
  assert.deepEqual(lines.map((l) => [l.speaker, l.start]), [['You', 1], ['Rahul', 9]])
})
test('transcript format', () => {
  assert.equal(stamp(3725.9), '1:02:05')
  const lines = [{ speaker: 'You', start: 5, text: 'a' }, { speaker: 'Rahul', start: 70, text: 'b' }, { speaker: 'Guest', start: 80, text: 'c' }]
  assert.equal(toTranscript(lines, { You: 'tutor', Rahul: 'student', Guest: 'skip' }), '[00:05] Tutor: a\n[01:10] Student: b')
})
