// Opens Pip in the corner of this window, and says where things stand.
const pip = Pip.mount(document.getElementById('pip'), { side: 'left' })
let TRACKER = Address.home
const $ = (id) => document.getElementById(id)
let capture = null

const views = ['idle', 'live', 'review']
const TITLE = { idle: 'Ready for class?', live: 'Listening…', review: 'Did it click?' }
let shown = ''
function only(view) {
  views.forEach((v) => ($(v).hidden = v !== view))
  if (view === shown) return
  shown = view
  $('title').textContent = TITLE[view]
  pip.mood(view === 'live' ? 'listen' : null)
  if (view === 'review') pip.cheer()
}

function say(text, note = false) {
  $('message').textContent = text
  $('message').className = note ? 'note' : ''
  $('message').hidden = !text
}

async function tellTab(type) {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true })
  return chrome.tabs.sendMessage(tab.id, { type, tab: tab.id })
}

const plural = (n) => `${n} ${n === 1 ? 'line' : 'lines'}`

function render() {
  if (capture?.on) {
    only('live')
    $('count').textContent = capture.lines.length ? `Saving captions: ${plural(capture.lines.length)}` : 'Waiting for someone to speak'
    const last = capture.lines.at(-1)
    $('latest').textContent = last ? `${last.speaker}: ${last.text.slice(-140)}` : ''
  } else if (capture?.lines.length) {
    if ($('review').hidden) fillReview()
    only('review')
  } else {
    if ($('idle').hidden) void checkIn()
    only('idle')
  }
}

function fillReview() {
  const said = new Map()
  for (const l of capture.lines) said.set(l.speaker, (said.get(l.speaker) ?? 0) + l.text.split(' ').length)
  // Meet calls the person using this browser "You": the one who installed this is most likely the
  // teacher. After that it goes by who said most. In a good class that is often the student.
  const names = [...said.keys()].sort((a, b) => (b === 'You') - (a === 'You') || said.get(b) - said.get(a))
  $('total').textContent = `${plural(capture.lines.length)} saved`
  $('people').querySelectorAll('.person').forEach((p) => p.remove())
  names.forEach((name, i) => {
    const row = document.createElement('label')
    row.className = 'person'
    const who = document.createElement('span')
    who.textContent = name
    const role = document.createElement('select')
    role.dataset.name = name
    for (const [value, text] of [['tutor', 'Teacher'], ['student', 'Student'], ['skip', 'Leave out']]) role.add(new Option(text, value))
    role.value = ['tutor', 'student'][i] ?? 'skip'
    role.onchange = nameFromRoles
    row.append(who, role)
    $('people').append(row)
  })
  void loadChoices()
}

/** Asks Aha! as the person logged in to it in this browser. */
async function ask(path, init) {
  let response
  try {
    response = await fetch(`${TRACKER}/api${path}`, { credentials: 'include', ...init })
  } catch {
    throw new Error(`Aha! cannot be reached at ${new URL(TRACKER).host}. Check that it is running and that the address below is right. Your captions are kept.`)
  }
  const result = await response.json().catch(() => null)
  $('login').hidden = response.status !== 401
  if (response.status === 401) throw new Error('You are not logged in to Aha! in this browser. Log in, then open this again to pick the teacher, student and chapter. Your captions are kept.')
  if (!response.ok) throw new Error(typeof result?.detail === 'string' ? result.detail : 'Aha! did not accept this.')
  return result
}

$('login').onclick = () => chrome.tabs.create({ url: `${TRACKER}/login` })

let meeting = null

/** Names from the roles above, where a caption name matches someone on the list. */
function nameFromRoles() {
  $('missing').hidden = true
  if (meeting) return
  const roles = [...$('people').querySelectorAll('select')]
  for (const id of ['tutor', 'student']) {
    const said = roles.find((s) => s.value === id)?.dataset.name
    const pick = said && Sending.matchName(said, [...$(id).options].map((o) => o.value).filter(Boolean))
    if (pick) $(id).value = pick
    else if (said && said !== 'You') {
      $('missing').textContent = `${said} is not on your list. Pick who it was, or have the owner add them under People in Aha!`
      $('missing').hidden = false
    }
  }
}

/** People, chapters and, if this call was planned in Aha!, who it was with. */
async function loadChoices() {
  try {
    const [people, chapters, meetings] = await Promise.all([ask('/people'), ask('/chapters'), ask('/meetings')])
    for (const [id, names] of [['tutor', people.teachers], ['student', people.students]]) {
      $(id).replaceChildren(...(names.length === 1 ? [] : [new Option('Choose', '')]), ...names.map((n) => new Option(n, n)))
    }
    $('choices').hidden = false
    const ready = chapters.filter((c) => c.stage === 'done')
    $('chapter').replaceChildren(...ready.map((c) => new Option(c.title, c.id)), new Option('No chapter', ''))
    const { chapter } = await chrome.storage.local.get('chapter')
    if (ready.some((c) => c.id === chapter)) $('chapter').value = chapter

    meeting = Sending.findMeeting(meetings, capture)
    $('plan').hidden = !meeting
    if (meeting) {
      $('plan').textContent = `This is the class you planned: ${meeting.teacher} with ${meeting.student}.`
      $('tutor').value = meeting.teacher
      $('student').value = meeting.student
      if (meeting.chapter_id) $('chapter').value = meeting.chapter_id
    } else nameFromRoles()
    $('tutor').onchange = $('student').onchange = () => { meeting = null; $('plan').hidden = true }
    if (!people.teachers.length || !people.students.length) say('There is no teacher or no student to pick yet. The owner adds and assigns them under People.')
  } catch (e) {
    $('choices').hidden = true
    say(e.message)
  }
}

function transcript() {
  const roles = Object.fromEntries([...$('people').querySelectorAll('select')].map((s) => [s.dataset.name, s.value]))
  const used = Object.values(roles)
  if (!used.includes('tutor') || !used.includes('student')) {
    say('Choose one person as the teacher and one as the student.')
    return ''
  }
  return Captions.toTranscript(capture.lines, roles)
}

// A public address needs the browser's permission. Its question can close this popup, so the address is saved first.
$('where').onsubmit = async (event) => {
  event.preventDefault()
  const next = Address.clean($('address').value)
  if (!next) return say('That is not a web address. It should look like https://aha.example.com')
  const before = TRACKER
  void chrome.storage.local.set({ address: next })
  if (next !== Address.home && !(await chrome.permissions.request({ origins: [`${next}/*`] }))) {
    await chrome.storage.local.set({ address: before })
    return say('Without that permission, classes cannot be sent to this address.')
  }
  try {
    const me = await ask('/me')
    say(`Connected. You are logged in as ${me.name}.`, true)
  } catch (e) {
    say(e.message)
  }
  if (capture && !capture.on && capture.lines.length) void loadChoices()
}

// Pip's two switches. Both are on until turned off.
for (const id of ['showPip', 'tips']) {
  chrome.storage.local.get(id).then((stored) => ($(id).checked = stored[id] !== false))
  $(id).onchange = () => chrome.storage.local.set({ [id]: $(id).checked })
}

chrome.storage.local.get('auto').then(({ auto }) => ($('auto').checked = !!auto))
$('auto').onchange = () => chrome.storage.local.set({ auto: $('auto').checked })

/** Says at once whether classes can reach Aha!, before anyone teaches one. */
async function checkIn() {
  try {
    const me = await ask('/me')
    $('status').textContent = `Connected as ${me.name}, ${me.role}`
    $('status').hidden = false
  } catch (e) {
    $('status').hidden = true
    say(e.message)
  }
}

$('consent').onchange = () => ($('start').disabled = !$('consent').checked)

$('start').onclick = async () => {
  say('')
  try {
    await tellTab('start')
  } catch {
    say('Open this on a Google Meet tab. If you are on one already, reload it and try again.')
  }
}

$('stop').onclick = async () => {
  say('')
  try {
    await tellTab('stop')
  } catch {
    // The Meet tab is closed or not in front; what was saved so far is still here.
    capture.on = false
    await chrome.storage.local.set({ capture })
  }
  if (!capture?.lines.length) say('No captions were saved. Check that captions were on in Meet.', true)
}

$('review').onsubmit = async (event) => {
  event.preventDefault()
  say('')
  const text = transcript()
  if (!text) return
  const body = new FormData()
  for (const id of ['tutor', 'student']) body.set(id, $(id).value)
  body.set('chapter_id', $('chapter').value)
  if (meeting) body.set('meeting_id', meeting.id)
  body.set('transcript', text)
  $('send').disabled = true
  $('send').textContent = 'Sending…'
  try {
    const result = await ask('/sessions', { method: 'POST', body })
    await chrome.storage.local.set({ chapter: $('chapter').value })
    await chrome.storage.local.remove('capture')
    await chrome.tabs.create({ url: `${TRACKER}/classes/${result.id}` })
  } catch (e) {
    say(e.message)
  }
  $('send').disabled = false
  $('send').textContent = 'Grade this class'
}

$('copy').onclick = async () => {
  const text = transcript()
  if (!text) return
  await navigator.clipboard.writeText(text)
  say('Copied. You can paste it under Add a class.', true)
}

$('discard').onclick = async () => {
  if (confirm('Discard these captions? This cannot be undone.')) await chrome.storage.local.remove('capture')
}

/** What the background sender is doing with the finished class. */
function sending(state) {
  $('send').disabled = !!state?.now
  $('send').textContent = state?.now ? 'Sending…' : 'Grade this class'
  if (state?.why) say(state.why, true)
}

function lastSent(sent) {
  $('sent').hidden = !sent
  if (!sent) return
  const link = document.createElement('a')
  link.textContent = 'See the report'
  link.href = `${TRACKER}/classes/${sent.id}`
  link.target = '_blank'
  $('sent').replaceChildren(`Sent: ${sent.tutor} with ${sent.student}. `, link)
}

chrome.storage.onChanged.addListener((changes) => {
  if (changes.address) setAddress(changes.address.newValue)
  if (changes.capture) {
    capture = changes.capture.newValue ?? null
    render()
  }
  if (changes.sending) sending(changes.sending.newValue)
  if (changes.sent) lastSent(changes.sent.newValue)
})
function setAddress(address) {
  TRACKER = address || Address.home
  $('address').value = TRACKER
}

chrome.storage.local.get(['capture', 'sending', 'sent', 'address']).then((stored) => {
  setAddress(stored.address)
  capture = stored.capture ?? null
  render()
  sending(stored.sending)
  lastSent(stored.sent)
})
