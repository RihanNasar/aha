// Pip, the Aha! mascot. One file for both the web app and the Meet extension.
// Pip.mount(host) draws Pip inside a shadow root, so neither page's styles can reach the other's.
// No innerHTML and no <style> tag: Google Meet's security rules block both.
;(function (root) {
  const CSS = `
:host{display:block;position:relative;--ink:#16141b;--red:#ff392b;color:var(--ink)}
*{box-sizing:border-box}
.stage{position:relative;width:100%;aspect-ratio:1}
.pip{position:relative;display:block;width:100%;aspect-ratio:1;padding:0;border:0;background:none;border-radius:50%;cursor:grab;touch-action:none;user-select:none;-webkit-user-select:none;z-index:2}
.pip:active{cursor:grabbing}
.pip:focus-visible{outline:3px solid #5752f8;outline-offset:5px}
.body,.face,.eyes,.mouth,.shade{position:absolute}
.body{inset:0;border-radius:50% 50% 48% 48%;background:radial-gradient(ellipse 25% 17% at 29% 15%,#ffbeb581,transparent),radial-gradient(circle at 39% 28%,#ff6753,#ff3021 47%,#ed100b 65%,#be080e 79%,#ff604b 96%);animation:float 4s ease-in-out infinite}
.face{inset:0;transform:rotate(-10deg) translate(-5%,-2%)}
.eyes{top:29%;left:24%;width:52%;height:32%;display:flex;justify-content:space-between}
.eye{width:45%;height:100%;background:radial-gradient(circle at 42% 36%,white 32%,#fffaf1 55%,#e7d1c6 90%);border-radius:50%;display:grid;place-items:center;animation:blink 5s infinite}
.eye i{width:59%;height:72%;border-radius:50%;background:radial-gradient(circle at 35% 23%,white 0 8%,transparent 9%),radial-gradient(circle at 36% 24%,#343036,#110f14 65%);transform:translate(var(--x,-14%),var(--y,4%));transition:transform .12s}
.mouth{left:43%;top:64%;width:14%;height:9%;background:radial-gradient(ellipse at 50% 110%,#ff8983 39%,transparent 42%),#280e17;border-radius:12% 12% 55% 55%/15% 15% 95% 95%}
.face:before,.face:after{content:'';position:absolute;top:57%;left:17%;width:12%;height:6%;background:#ff9483aa;border-radius:50%}
.face:after{left:71%}
.shade{width:85%;left:7.5%;height:12%;bottom:-9%;background:radial-gradient(ellipse,#4f214c66,transparent 70%);animation:shadow 4s ease-in-out infinite}
.pop{position:absolute;z-index:5;width:max-content;max-width:var(--pop-width,230px);background:#fff;padding:10px 16px;border:2px solid var(--ink);border-radius:18px;font:bold 15px/1.35 Arial,sans-serif;text-align:left;pointer-events:none;animation:pop .32s ease-out}
.pop:empty{display:none}
.pop[data-side=top]{bottom:104%;left:50%;translate:-50% 0}
.pop[data-side=right]{left:108%;top:50%;translate:0 -50%}
.pop[data-side=left]{right:108%;top:50%;translate:0 -50%}
.busy .mouth{border-radius:50%;height:14%}
.busy .eye{animation:none}
.think .eye i{animation:look 1.8s ease-in-out infinite}
.think .body{animation-duration:1.4s}
.talk .mouth{animation:talk .24s ease-in-out infinite alternate}
.listen .eye i{width:70%;height:82%}
.zen .eye{background:none;height:45%;border-bottom:4px solid;border-radius:50%;animation:none;align-self:center}
.zen .eye i{display:none}
.zen .mouth{background:none;border-bottom:3px solid}
.cool .eye,.flying .eye{animation:none;background:#151320;border-radius:10% 10% 45% 45%;height:72%;align-self:center;box-shadow:inset 2px 3px #484455}
.cool .eye i,.flying .eye i{display:none}
.cool .eyes:after,.flying .eyes:after{content:'';position:absolute;background:#151320;width:100%;height:13%;top:14%}
.grab .eye{animation:none;transform:scaleY(.12) rotate(22deg)}
.grab .eye:last-child{transform:scaleY(.12) rotate(-22deg)}
.grab .mouth{border-radius:50%}
.flying{position:fixed;left:0;top:0;z-index:2147483647;pointer-events:none;will-change:transform}
.flying .body{animation:none}
.speck{position:fixed;z-index:2147483647;pointer-events:none;border-radius:50%;width:10px;height:10px}
.still,.still *{animation:none!important;transition:none!important}
@keyframes pop{from{transform:scale(.3) rotate(12deg)}}
@keyframes blink{0%,45%,49%,100%{transform:scaleY(1)}47%{transform:scaleY(.05)}}
@keyframes float{50%{transform:translateY(-4%) scale(1.01,.99)}}
@keyframes shadow{50%{transform:scale(.84);opacity:.7}}
@keyframes look{0%,100%{transform:translate(-22%,-14%)}50%{transform:translate(24%,-14%)}}
@keyframes talk{to{height:17%;border-radius:45%}}`

  const LINES = ['Boing. Very academic.', 'I have no bones. Proceed.', 'Gravity has entered the chat.', 'You found my good side. All of them.', 'Locked in. Mostly.']
  const MOODS = ['think', 'listen', 'zen', 'cool', 'talk']
  const reduced = root.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false
  const Pip = { still: reduced, LINES, mount }

  const el = (tag, name, ...children) => {
    const node = document.createElement(tag)
    if (name) node.className = name
    node.append(...children)
    return node
  }
  const body = () =>
    el('span', 'body', el('span', 'face', el('span', 'eyes', el('span', 'eye', el('i')), el('span', 'eye', el('i'))), el('span', 'mouth')))
  const clamp = (n, low, high) => Math.max(low, Math.min(high, n))

  /**
   * side     where the speech bubble goes: top, left or right
   * lines    what Pip says when tapped, or [] for nothing
   * movable  a slow drag leaves Pip where it is dropped (calls onMove)
   * bubble   false when the page shows the tapped lines itself
   * onSay    called with each tapped line and its index, so the page can voice it
   */
  function mount(host, { side = 'top', lines = LINES, movable = false, bubble = true, label = 'Bounce Pip', onSay, onMove } = {}) {
    const shadow = host.shadowRoot ?? host.attachShadow({ mode: 'open' })
    const sheet = new CSSStyleSheet()
    sheet.replaceSync(CSS)
    shadow.adoptedStyleSheets = [sheet]
    const pip = el('button', 'pip', body())
    pip.type = 'button'
    pip.setAttribute('aria-label', label)
    const shade = el('span', 'shade')
    const pop = el('div', 'pop')
    pop.dataset.side = side
    pop.setAttribute('role', 'status')
    const stage = el('div', 'stage', shade, pip, pop)
    shadow.replaceChildren(stage)
    stage.classList.toggle('still', Pip.still)

    let spin = 0
    let start = null
    let dx = 0
    let dy = 0
    let recent
    let before
    let anim
    let flight = null
    let hide = 0
    let dead = false

    function say(text, ms = 2600) {
      clearTimeout(hide)
      pop.textContent = ''
      pop.textContent = text ?? ''
      if (text && ms) hide = setTimeout(() => (pop.textContent = ''), ms)
    }

    function mood(name) {
      for (const m of MOODS) stage.classList.toggle(m, m === name)
    }

    /** A bounce. n picks the trick: every third one is a full roll. */
    function jump(boost = 0) {
      anim?.cancel()
      pip.style.transform = ''
      const n = spin++ % 4
      if (Pip.still) return
      const way = dx ? Math.sign(dx) : n === 1 ? -1 : 1
      const roll = n === 2 || boost > 0.5
      const at = (offset, x, y, r, w, h, easing = 'ease-out') => ({ offset, easing, transform: `translate(${x}%,${y}%) rotate(${r}deg) scale(${w},${h})` })
      stage.classList.add('busy')
      anim = pip.animate(
        [
          { offset: 0, transform: `translate(${dx}px,${dy}px)` },
          at(0.12, 0, 9, 0, 1.18, 0.78),
          at(0.28, way * (13 + boost * 17), -13 - boost * 11, way * 18, 0.91, 1.1),
          at(0.42, way * (17 + boost * 12), -21 - boost * 9, way * (roll ? 190 : 24), 1, 1, 'ease-in'),
          at(0.64, -way * 5, 10, way * (roll ? 360 : -8), 1.22, 0.75),
          at(0.8, -way * 6, -6, way * (roll ? 360 : -5), 0.96, 1.04, 'ease-in'),
          at(0.93, 0, 4, 0, 1.08, 0.93),
          { offset: 1, transform: 'none' },
        ],
        850,
      )
      shade.animate([{ transform: 'scale(1)' }, { transform: 'scale(.52)', opacity: 0.35, offset: 0.42 }, { transform: 'scale(1.25)', offset: 0.64 }, { transform: 'scale(1)' }], 850)
      anim.finished.catch(() => {}).finally(() => stage.classList.remove('busy'))
      dx = dy = 0
    }

    /** Something clicked: sunglasses, a bounce and a few specks. */
    function cheer(text) {
      mood('cool')
      jump(1)
      if (text) say(text)
      if (!Pip.still) {
        const r = host.getBoundingClientRect()
        for (let i = 0; i < 10; i++) {
          const speck = el('i', 'speck')
          speck.style.cssText = `left:${r.left + r.width / 2}px;top:${r.top + r.height / 2}px;background:${['#ff392b', '#a388ff', '#17955f'][i % 3]}`
          shadow.append(speck)
          const a = (i * Math.PI) / 5
          const far = r.width * 0.9 + 30
          speck
            .animate([{ transform: 'scale(.6)' }, { transform: `translate(${Math.sin(a) * far}px,${Math.cos(a) * far - 20}px) scale(0)` }], { duration: 650, easing: 'ease-out' })
            .finished.catch(() => {})
            .finally(() => speck.remove())
        }
      }
      setTimeout(() => stage.classList.contains('cool') && mood(null), 2600)
    }

    function tapped(boost) {
      jump(boost)
      if (!lines.length) return
      const i = (spin - 1) % lines.length
      if (bubble) setTimeout(() => !dead && say(lines[i]), Pip.still ? 0 : 650)
      onSay?.(lines[i], i)
    }

    /** Pip flies off, bounces around the window, and comes home. */
    function fling(vx, vy) {
      if (Pip.still || flight) return
      const box = pip.getBoundingClientRect()
      const size = clamp(box.width, 48, Math.min(112, innerWidth * 0.2))
      const radius = size / 2
      const twin = el('div', 'flying', el('span', 'pip', body()))
      twin.style.width = `${size}px`
      twin.inert = true
      shadow.append(twin)
      let x = box.left + box.width / 2
      let y = box.top + box.height / 2
      const t0 = performance.now()
      let last = t0
      let angle = 0
      let hit = 0
      let land
      vx = clamp(vx, -1.9, 1.9)
      vy = clamp(vy, -1.5, 1.5)
      pip.style.transform = ''
      pip.style.visibility = shade.style.visibility = 'hidden'
      const finish = () => {
        twin.remove()
        pip.style.visibility = shade.style.visibility = ''
        flight = null
        if (!dead) tapped(0)
      }
      flight = finish
      const tick = (t) => {
        if (flight !== finish) return
        const dt = Math.min(32, t - last)
        const age = t - t0
        last = t
        if (age >= 2100) return finish()
        let scale = 1 + Math.max(0, 1 - age / 210) ** 2 * (box.width / size - 1)
        if (age < 1570) {
          vy += dt * 0.0022
          x += vx * dt
          y += vy * dt
          angle += vx * dt * 0.13
          if (x < radius || x > innerWidth - radius) {
            x = clamp(x, radius, innerWidth - radius)
            vx *= -0.87
            hit = t
          }
          if (y < radius || y > innerHeight - radius) {
            y = clamp(y, radius, innerHeight - radius)
            vy *= -0.85
            hit = t
          }
        } else {
          land ??= { x, y, angle }
          const home = pip.getBoundingClientRect()
          const p = 1 - (1 - (age - 1570) / 530) ** 3
          x = land.x + (home.left + home.width / 2 - land.x) * p
          y = land.y + (home.top + home.height / 2 - land.y) * p
          angle = (land.angle % 360) * (1 - p)
          scale = 1 + p * (home.width / size - 1)
        }
        const squash = hit ? Math.max(0, 1 - (t - hit) / 135) * 0.25 : 0
        twin.style.transform = `translate3d(${x - radius}px,${y - radius}px,0) rotate(${angle}deg) scale(${scale * (1 + squash)},${scale * (1 - squash)})`
        requestAnimationFrame(tick)
      }
      tick(t0)
    }

    pip.onpointerdown = (e) => {
      if (!e.isPrimary || flight) return
      anim?.cancel()
      pip.setPointerCapture(e.pointerId)
      start = recent = before = e
      dx = dy = 0
      stage.classList.add('grab')
    }
    pip.onpointermove = (e) => {
      if (!start) return
      if (e.timeStamp - recent.timeStamp > 35) {
        before = recent
        recent = e
      }
      const reach = movable ? Infinity : Math.max(16, host.getBoundingClientRect().width * 0.3)
      dx = clamp(e.clientX - start.clientX, -reach, reach)
      dy = clamp(e.clientY - start.clientY, -reach, reach)
      if (!Pip.still || movable) pip.style.transform = `translate(${dx}px,${dy}px) rotate(${clamp(dx * 0.36, -30, 30)}deg) scale(1.04,.96)`
    }
    pip.onpointerup = pip.onpointercancel = (e) => {
      if (!start) return
      const from = start
      start = null
      stage.classList.remove('grab')
      const dt = Math.max(28, e.timeStamp - before.timeStamp)
      const vx = (e.clientX - before.clientX) / dt
      const vy = (e.clientY - before.clientY) / dt
      const far = Math.hypot(e.clientX - from.clientX, e.clientY - from.clientY)
      const quick = Math.hypot(vx, vy) > 0.32
      if (e.type === 'pointerup' && !Pip.still && far > 32 && quick) return fling(vx, vy)
      if (e.type === 'pointerup' && movable && far > 8) {
        const box = host.getBoundingClientRect()
        const to = { x: clamp(box.left + dx, 4, innerWidth - box.width - 4), y: clamp(box.top + dy, 4, innerHeight - box.height - 12) }
        pip.style.transform = ''
        dx = dy = 0
        return onMove?.(to)
      }
      tapped(Math.min(1, (far / Math.max(40, e.timeStamp - from.timeStamp)) * 1.6))
    }
    // Keyboard presses arrive as clicks without a pointer.
    pip.onclick = (e) => e.detail === 0 && tapped(0)

    const look = (e) => {
      if (Pip.still || start) return
      const r = host.getBoundingClientRect()
      pip.style.setProperty('--x', `${clamp((e.clientX - r.left - r.width / 2) / 12, -24, 26)}%`)
      pip.style.setProperty('--y', `${clamp((e.clientY - r.top - r.height / 2) / 14, -18, 20)}%`)
    }
    addEventListener('pointermove', look, { passive: true })

    return {
      say,
      mood,
      jump,
      cheer,
      side: (s) => (pop.dataset.side = s),
      motion: () => stage.classList.toggle('still', Pip.still),
      destroy() {
        dead = true
        flight = null
        clearTimeout(hide)
        anim?.cancel()
        removeEventListener('pointermove', look)
        shadow.replaceChildren()
      },
    }
  }

  root.Pip = Pip
})(globalThis)
