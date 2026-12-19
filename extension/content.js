// Runs in the Meet tab. Pip sits in the corner of the call. Captions are read only between Start and
// Stop, and a label says so the whole time. Pip is drawn on this screen only: nobody else in the call
// sees it, unless this tab or screen is being shared.
const { findRegion, readEntries, update } = globalThis.Captions
const inCall = () => /^\/[a-z]{3,4}-[a-z]{3,4}-[a-z]{3,4}$/.test(location.pathname)

let capture = null // { on, path, startedAt, lines }, mirrored in chrome.storage.local
let seen = new WeakMap()
let memory = {}
let timer = 0
const prefs = { showPip: true, tips: true, pipAt: null }

const save = () => chrome.storage.local.set({ capture }).catch(stopTimer)

/* Pip and the label. Only style properties are set: Meet's security rules block style tags and innerHTML. */

const SIZE = 76
let corner = null // { box, label, pip, host }

function place() {
  if (!corner) return
  const at = prefs.pipAt ?? { x: 20, y: innerHeight * 0.45 } // above the captions
  const x = Math.max(8, Math.min(at.x, innerWidth - SIZE - 8))
  const y = Math.max(8, Math.min(at.y, innerHeight - SIZE - 44))
  corner.box.style.left = `${x}px`
  corner.box.style.top = `${y}px`
  const right = x > innerWidth / 2
  corner.label.style.left = right ? 'auto' : '0'
  corner.label.style.right = right ? '0' : 'auto'
  corner.pip?.side(right ? 'left' : 'right')
}

function draw() {
  const wanted = capture?.on || (prefs.showPip && inCall())
  if (!wanted) {
    corner?.pip?.destroy()
    corner?.box.remove()
    corner = null
    return
  }
  if (!corner?.box.isConnected) {
    corner?.pip?.destroy()
    const box = document.createElement('div')
    box.style.cssText = `position:fixed;z-index:2147483647;width:${SIZE}px`
    const host = document.createElement('div')
    const label = document.createElement('div')
    label.setAttribute('role', 'status')
    label.style.cssText =
      'position:absolute;top:calc(100% + 10px);width:max-content;max-width:260px;padding:6px 12px;border:2px solid #16141b;' +
      'border-radius:99px;background:#d6ceff;color:#16141b;font:bold 13px Arial,sans-serif;pointer-events:none'
    label.hidden = true
    box.append(host, label)
    document.body.append(box)
    corner = { box, host, label, pip: null }
    addEventListener('resize', place)
  }
  if (prefs.showPip && !corner.pip) {
    corner.pip = Pip.mount(corner.host, {
      side: 'right',
      movable: true,
      label: 'Pip. Drag to move',
      onMove: (at) => {
        prefs.pipAt = at
        place()
        chrome.storage.local.set({ pipAt: at }).catch(() => {})
      },
    })
    // With the bubble beside Pip, long tips need a little more room than the app gives them.
    corner.host.style.setProperty('--pop-width', '250px')
  } else if (!prefs.showPip && corner.pip) {
    corner.pip.destroy()
    corner.pip = null
  }
  corner.pip?.mood(capture?.on ? 'listen' : null)
  place()
}

function show(text) {
  draw()
  if (!corner) return
  corner.label.hidden = !text
  corner.label.style.display = text ? 'block' : 'none'
  if (corner.label.textContent !== text) corner.label.textContent = text
}

/* Capturing */

function stopTimer() {
  clearInterval(timer)
  timer = 0
  show('')
}

/** Begins saving. `by` is how the class was started, for what Pip says. */
function begin(tab, planned) {
  capture = { on: true, tab, path: location.pathname, startedAt: Date.now(), lines: [] }
  offer(null)
  run()
  corner?.pip?.say(planned ? `Saving your class with ${planned}. It sends itself when you leave.` : 'I’m listening. It sends itself when you leave.', 7000)
  return save()
}

function finish() {
  if (findRegion(document)) tick()
  capture.on = false
  stopTimer()
  if (capture.lines.length) corner?.pip?.say('Class over. Sending it to Aha!', 6000)
}

// Meet's button for leaving has this icon in every language. Once it has been there and is gone for ten
// seconds, or the call's address is, the call is over.
// Measured by the clock: a browser slows the timers of a tab that is in the background.
const leaveButton = () => [...document.querySelectorAll('button i, button span, [role="button"] i')].some((i) => i.textContent.trim() === 'call_end')
let wasIn = false
let lastIn = 0
function callEnded() {
  const same = location.pathname === capture.path
  const button = same && leaveButton()
  if (button) wasIn = true
  if (button || (!wasIn && same && (findRegion(document) || !capture.lines.length))) lastIn = Date.now()
  return Date.now() - lastIn > (wasIn || !same ? 10e3 : 60e3)
}

// Captions are what gets saved, so they are turned on once, at the start. After that they are the teacher's to switch.
let askedForCaptions = false
function turnOnCaptions() {
  if (askedForCaptions || Date.now() - capture.startedAt < 1500 || !leaveButton()) return
  askedForCaptions = true
  const icon = [...document.querySelectorAll('button i')].find((i) => /^closed_caption/.test(i.textContent.trim()))
  icon?.closest('button').click()
}

function tick() {
  const region = findRegion(document)
  if (!region) {
    turnOnCaptions()
    return show('Turn on captions (press C)')
  }
  const now = (Date.now() - capture.startedAt) / 1000
  if (update(capture.lines, seen, readEntries(region), now)) save()
  show(capture.lines.length ? `Saving captions: ${capture.lines.length}` : 'Saving captions')
  const tip = prefs.tips && prefs.showPip && Coach.tip(capture.lines, now, memory)
  if (!tip || !corner?.pip) return
  if (tip.cheer) {
    corner.pip.cheer()
    setTimeout(() => capture?.on && corner?.pip?.mood('listen'), 2700)
  }
  corner.pip.say(tip.text, 10000)
}

function run() {
  clearInterval(timer)
  seen = new WeakMap()
  memory = {}
  wasIn = false
  lastIn = Date.now()
  askedForCaptions = false
  timer = setInterval(() => {
    if (!callEnded()) return tick()
    finish()
    void save()
  }, 500)
  tick()
}

/* When a call opens: planned classes can start by themselves, any other one is a button away. */

let card = null
function offer(text, onStart) {
  card?.remove()
  card = null
  if (!text || !corner) return
  card = document.createElement('div')
  card.setAttribute('role', 'dialog')
  card.setAttribute('aria-label', 'Save this class with Aha!')
  card.style.cssText =
    'position:fixed;right:24px;top:24px;z-index:2147483647;width:320px;max-width:calc(100vw - 48px);padding:18px 20px;border-radius:22px;' +
    'background:#fff;color:#16141b;font:15px/1.45 Arial,sans-serif;box-shadow:0 18px 50px #0007'
  const title = document.createElement('div')
  title.textContent = 'Save this class?'
  title.style.cssText = 'font:italic 25px/1.1 Georgia,serif;margin-bottom:6px'
  const words = document.createElement('div')
  words.textContent = text
  const row = document.createElement('div')
  row.style.cssText = 'display:flex;gap:8px;margin-top:14px'
  for (const [label, dark, click] of [['Start saving', true, onStart], ['Not now', false, () => offer(null)]]) {
    const b = document.createElement('button')
    b.type = 'button'
    b.textContent = label
    b.style.cssText = `flex:1;padding:11px 14px;border:0;border-radius:99px;font:bold 15px Arial,sans-serif;cursor:pointer;background:${dark ? '#16141b' : '#eeebff'};color:${dark ? '#fff' : '#16141b'}`
    b.onclick = click
    row.append(b)
  }
  card.append(title, words, row)
  document.body.append(card)
}

let greeted = ''
async function greet() {
  if (capture?.on || greeted === location.pathname || !inCall() || !leaveButton()) return
  greeted = location.pathname
  const now = await chrome.runtime.sendMessage({ type: 'about', path: location.pathname }).catch(() => null)
  if (!now || capture?.on) return
  draw()
  if (now.waiting) return corner?.pip?.say('Your last class is still waiting. Open the Aha! button to send it first.', 12000)
  const other = now.plan && `${now.plan.teacher} and ${now.plan.student}`
  if (now.auto && now.plan) return begin(now.tab, other)
  const who = now.plan ? `This is the planned class of ${other}. ` : ''
  offer(`${who}Pip saves the captions and sends them to Aha! when you leave. Start only if everyone here, and the student’s parent, knows.${now.problem ? ` (${now.problem})` : ''}`, () => begin(now.tab, now.plan && other))
}

chrome.runtime.onMessage.addListener((message, _sender, reply) => {
  if (message.type === 'there') return void reply({ on: !!capture?.on })
  if (message.type === 'start') {
    begin(message.tab).then(() => reply({ ok: true }))
    return true
  } else if (message.type === 'stop' && capture) {
    finish()
  }
  save().then(() => reply({ ok: true }))
  return true
})

// Carry on after the Meet tab is reloaded, and say hello when a call opens.
chrome.storage.local.get(['capture', 'showPip', 'tips', 'pipAt']).then((stored) => {
  prefs.showPip = stored.showPip !== false
  prefs.tips = stored.tips !== false
  prefs.pipAt = stored.pipAt ?? null
  if (!capture && stored.capture?.on && stored.capture.path === location.pathname) {
    capture = stored.capture
    run()
  } else if (!capture) {
    draw()
    void greet()
  }
})

// Meet moves between its home page and a call without loading a new page.
let path = location.pathname
setInterval(() => {
  void greet()
  if (path === location.pathname) return
  path = location.pathname
  if (!capture?.on) offer(null)
  greeted = ''
  draw()
}, 1000)

// Stop was pressed while another tab was in front, or the captions were sent or discarded, or a switch changed.
chrome.storage.onChanged.addListener((changes) => {
  if (changes.capture && capture?.on && !changes.capture.newValue?.on) {
    capture.on = false
    stopTimer()
  }
  if (changes.sent?.newValue && capture && !capture.on) corner?.pip?.say(`Sent! ${changes.sent.newValue.tutor} and the owner can see it in Aha!`, 8000)
  if (changes.sending?.newValue?.why && capture && !capture.on) corner?.pip?.say('I need a hand. Open the Aha! button to finish sending.', 8000)
  if (changes.showPip) prefs.showPip = changes.showPip.newValue !== false
  if (changes.tips) prefs.tips = changes.tips.newValue !== false
  if (changes.showPip) draw()
})
