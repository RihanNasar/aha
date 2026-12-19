// Sends a class to Aha! as soon as it ends, even if the Meet tab was closed. Aha! then shows it to the
// teacher and the owner. If it cannot be sent, the captions stay in this browser and the button shows "!".
importScripts('address.js', 'captions.js', 'sending.js')
const RETRY = 'send-again'
const WATCH = 'still-there'
let busy = false

class Later extends Error {} // worth trying again on its own

async function ask(path, init) {
  let response
  try {
    response = await fetch(`${await Address.get()}/api${path}`, { credentials: 'include', ...init })
  } catch {
    throw new Later('Aha! cannot be reached. The class is kept here and sent once it can.')
  }
  const result = await response.json().catch(() => null)
  if (response.status === 401) throw new Later('Log in to Aha! in this browser and the class is sent.')
  if (!response.ok) throw new Error(typeof result?.detail === 'string' ? result.detail : 'Aha! did not accept this class.')
  return result
}

async function wait(why, again) {
  await chrome.storage.local.set({ sending: { why } })
  await chrome.action.setBadgeBackgroundColor({ color: '#ff392b' })
  await chrome.action.setBadgeText({ text: '!' })
  if (again) await chrome.alarms.create(RETRY, { delayInMinutes: 1 })
}

async function send() {
  if (busy) return
  busy = true
  try {
    const { capture } = await chrome.storage.local.get('capture')
    if (!capture || capture.on || !capture.lines.length) return
    await chrome.storage.local.set({ sending: { now: true } })
    const [me, people, chapters, meetings] = await Promise.all(['/me', '/people', '/chapters', '/meetings'].map((p) => ask(p)))
    const d = Sending.decide({ me, people, chapters, meetings, capture })
    if (d.why) return await wait(d.why, false)
    const body = new FormData()
    body.set('tutor', d.tutor)
    body.set('student', d.student)
    body.set('chapter_id', d.chapter)
    if (d.meeting) body.set('meeting_id', d.meeting.id)
    body.set('transcript', Captions.toTranscript(capture.lines, d.roles))
    const { id } = await ask('/sessions', { method: 'POST', body })
    await chrome.storage.local.remove('capture')
    await chrome.storage.local.set({ sent: { id, tutor: d.tutor, student: d.student, at: Date.now() } })
  } catch (e) {
    await wait(e.message, e instanceof Later)
  } finally {
    busy = false
  }
}

async function tidyUp() {
  await chrome.storage.local.remove('sending')
  await chrome.action.setBadgeText({ text: '' })
  await chrome.alarms.clear(RETRY)
}

/** What the Meet tab wants to know when a call opens: its own number, and whether this call was planned in Aha!. */
async function about(path, tab) {
  const { capture, auto } = await chrome.storage.local.get(['capture', 'auto'])
  const waiting = !!capture && capture.lines.length > 0 && !(capture.on && capture.tab === tab)
  let plan = null
  let problem = ''
  try {
    plan = Sending.findMeeting(await ask('/meetings'), { path, startedAt: Date.now() })
  } catch (e) {
    problem = e.message
  }
  return { tab, waiting, auto: !!auto, plan: plan && { teacher: plan.teacher, student: plan.student }, problem }
}

/** The Meet tab may have gone to another page without being closed. Two unanswered questions end the class. */
let silent = 0
async function watch() {
  const { capture } = await chrome.storage.local.get('capture')
  if (!capture?.on) return chrome.alarms.clear(WATCH)
  const here = await chrome.tabs.sendMessage(capture.tab, { type: 'there' }).then((r) => r?.on, () => false)
  silent = here ? 0 : silent + 1
  if (silent >= 2) await finish()
}

/** The tab or the browser was closed during a class, so the class is over. */
async function finish() {
  const { capture } = await chrome.storage.local.get('capture')
  if (capture?.on) await chrome.storage.local.set({ capture: { ...capture, on: false } })
}

chrome.storage.onChanged.addListener(({ capture, address }) => {
  if (address) void send()
  if (!capture) return
  if (capture.newValue?.on && !capture.oldValue?.on) {
    silent = 0
    void chrome.alarms.create(WATCH, { periodInMinutes: 0.5 })
  }
  if (!capture.newValue) void tidyUp()
  else if (capture.oldValue?.on && !capture.newValue.on) void send()
})
chrome.alarms.onAlarm.addListener((alarm) => void (alarm.name === WATCH ? watch() : send()))
chrome.runtime.onMessage.addListener((message, sender, reply) => {
  if (message.type !== 'about') return
  about(message.path, sender.tab.id).then(reply)
  return true
})
chrome.tabs.onRemoved.addListener(async (id) => {
  const { capture } = await chrome.storage.local.get('capture')
  if (capture?.tab === id) await finish()
})
chrome.runtime.onStartup.addListener(async () => {
  const { capture } = await chrome.storage.local.get('capture')
  if (capture?.on) await finish()
  else if (capture) await send()
})
