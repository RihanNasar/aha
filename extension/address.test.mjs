import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import test from 'node:test'
const { clean } = createRequire(import.meta.url)('./address.js')

test('addresses are tidied, and only https is accepted for public ones', () => {
  assert.equal(clean(' aha.example.com/people '), 'https://aha.example.com')
  assert.equal(clean('https://aha.example.com/'), 'https://aha.example.com')
  assert.equal(clean(''), 'http://localhost:8000')
  assert.equal(clean('localhost:8000/owner'), 'http://localhost:8000')
  for (const bad of ['http://aha.example.com', 'hello there', 'nodots']) assert.equal(clean(bad), null)
})
