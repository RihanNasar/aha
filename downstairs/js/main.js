/* React draws the words; Pixi draws everything else. This file joins them and runs the story. */
{
  const { createElement, useState, useEffect, useRef, useLayoutEffect } = React, html = htm.bind(createElement), S = Story.S;
  const ui = { game: null, screen: 'title', line: null, shown: 0, more: false, opts: null, form: null, held: null, dots: false, pause: false, muted: false, load: 0, room: null, shake: 0, copied: false };
  let redraw = () => { }, advance = null, token = null, paused = false; const set = o => { Object.assign(ui, o); redraw(); };
  const T = { speed: 1 }; window.Downstairs = { T, ui };

  /* ---- time that stops when the player does */
  const clocks = new Set(); let last = performance.now(); setInterval(() => { const n = performance.now(), d = Math.min(1100, n - last) * T.speed; last = n; if (!paused) for (const c of [...clocks]) c(d); }, 16);
  const wait = ms => new Promise(r => { const f = d => { if ((ms -= d) <= 0) { clocks.delete(f); r(); } }; clocks.add(f); });

  /* ---- what a chapter can do */
  function make(tk) {
    const never = new Promise(() => { }), live = f => (...a) => tk.dead ? never : f(...a);
    const wrap = o => new Proxy(o, { get: (t, k) => typeof t[k] === 'function' ? live(t[k]) : k === 's' ? wrap(t[k]) : t[k] });
    const type = (raw, o) => new Promise(done => {
      const seq = []; let text = ''; for (const c of raw) c === '|' ? seq.push(-1) : (seq.push(text.length), text += c);
      const cps = (o.slow ? 19 : 44) * (o.who === 'kid' ? .82 : 1); let k = 0, t = 0; set({ line: { text, who: o.who || (o.kid ? 'kid' : 'house'), big: o.big }, shown: 0, more: false, opts: null, form: null, held: null });
      const end = () => { clocks.delete(f); advance = null; set({ shown: text.length }); done(); };
      const f = d => { t += d; let s = ui.shown; while (k < seq.length && t > 0) { const i = seq[k++]; if (i < 0) t -= 430; else { s = i + 1; const c = text[i]; Score.blip(o.who || (o.kid ? 'kid' : 'house'), c); t -= 1000 / cps * (/[.?!]/.test(c) && text[i + 1] === ' ' ? 9 : c === ',' ? 4 : c === '\n' ? 8 : 1); } } if (s !== ui.shown) set({ shown: s }); if (k >= seq.length) end(); };
      clocks.add(f); advance = end;
    });
    const say = async (text, o = {}) => { await type(text, o); if (tk.dead) return never; if (o.auto) { await Promise.race([wait(o.auto), new Promise(r => advance = r)]); advance = null; return; } set({ more: true }); await new Promise(r => advance = r); advance = null; set({ more: false }); };
    const ask = async (q, list, o = {}) => {
      if (q) await type(q, o); else set({ opts: null, form: null }); if (tk.dead) return never; let ms = 0; const tick = d => { ms += d; }; clocks.add(tick); tk.off.push(() => clocks.delete(tick)); if (!paused && Stage.room !== 'dawn') Stage.go({ zoom: Stage.D.zoom + .05 }, 9000);
      const i = await new Promise(r => set({ opts: { list, cols: o.cols, skip: o.skip !== false && !o.quiet, hover: o.hover, pick: r, id: Math.random() } })); clocks.delete(tick); if (tk.dead) return never; if (i >= 0) (S.log ||= []).push([q || (ui.line && ui.line.text) || '', list[i]]);
      if (i >= 0 && o.about && ms > 6500 && ms < 240000 && (!S.slow || ms > S.slow.ms)) S.slow = { ms, about: o.about }; set({ opts: null }); if (i >= 0 && list[i][0] === '\u201c') { set({ line: { text: list[i], who: 'you' }, shown: 999, more: false }); await wait(1100); if (tk.dead) return never; } return { i, ms };
    };
    const pick = async (q, list, max, any) => { await type(q, {}); if (tk.dead) return never; const r = await new Promise(r => set({ opts: { list, cols: 2, multi: max, any, pick: r, id: Math.random() } })); set({ opts: null }); return r; };
    const write = async (q, o = {}) => { await type(q, o); if (tk.dead) return never; const v = await new Promise(r => set({ form: { ...o, done: r, id: Math.random() } })); set({ form: null }); if (v && v.trim()) (S.typed ||= []).push([q, v.trim()]); return v || ''; };
    const hold = async (label, text, ms, o = {}) => { await type(label, {}); if (tk.dead) return never; const r = await new Promise(r => set({ held: { text, ms: V.hold === 'speak' ? Math.max(1800, Math.min(6000, text.length * 75)) : ms, speak: V.hold === 'speak', kind: o.kind, on: o.on, out: o.out, done: r, id: Math.random() } })); set({ held: null, line: { text, who: 'you' }, shown: 999 }); return r; };
    const breathe = async (label, ms, n) => { await type(label, { slow: 1 }); if (tk.dead) return never; const v = await new Promise(r => set({ held: { text: 'Hold', full: 'Let go', ms, breath: true, out: 'Just watch this one', on: v => Stage.go({ ay: v, hold: v }, 0), done: r, id: Math.random() } })); set({ held: null, line: null, out: v ? { v, id: Math.random() } : null }); wait(6200).then(() => set({ out: null })); return v || .4; };
    const game = async (q, kind, o = {}) => { if (q) await type(q, o); else set({ line: null }); if (tk.dead) return never; set({ opts: null, form: null }); const r = await new Promise(done => set({ game: { kind, o, done, id: Math.random() } })); set({ game: null }); return r; };
    const tap = label => new Promise(r => set({ line: null, held: null, opts: { list: [label], big: true, pick: r, id: Math.random() } })).then(() => set({ opts: null }));
    let stepper; const steps = on => { clearInterval(stepper); if (on) { let z = -1; stepper = setInterval(() => { const n = Math.floor(Stage.D.ax / .84); if (n !== z && !paused) { z = n; Score.s.step(.55); } }, 60); } }; tk.off.push(() => steps(false));
    const storm = async () => { while (!tk.dead && Stage.room === 'outside') { await wait(5000 + Math.random() * 9000); if (tk.dead || Stage.room !== 'outside' || Stage.D.fade < .9) continue; Stage.go({ ay: .75 }, 140).then(() => Stage.go({ ay: 0 }, 1500, 'out')); await wait(900); Score.s.thunder(); } };
    return { game: live(game), say: live(say), ask: live(ask), pick: live(pick), write: live(write), hold: live(hold), breathe: live(breathe), tap: live(tap), wait: live(wait), St: wrap(Stage), Sc: wrap(Score), steps, storm, dots: v => set({ dots: v }), shake: n => { set({ shake: n }); setTimeout(() => set({ shake: 0 }), 900); }, onLeave: f => tk.off.push(f) };
  }

  /* ---- walking through the house */
  async function walk(from = 0) {
    set({ screen: 'play', line: null }); 
    for (let k = from; k < Story.rooms.length; k++) {
      const [id, fn, key] = Story.rooms[k]; if (key && S.shut[key]) continue; const tk = token = { dead: false, off: [] }; const out = new Promise(r => tk.leave = r); set({ game: null, room: id, canSkip: !!key || ['cellar', 'release'].includes(id), out: null, line: null, opts: null, form: null, held: null, dots: false, at: k }); at = k;
      try { await Promise.race([fn(make(tk)), out]); } catch (e) { console.error(id, e); }
      const skipped = tk.dead; tk.dead = true; tk.off.forEach(f => f()); if (skipped) await Stage.go({ fade: 0 }, 900); if (tk.quit) return;
      set({ game: null, line: null, opts: null, form: null, held: null, dots: false }); advance = null;
    }
    set({ screen: 'letter', letter: Story.letter(), room: null });
  }
  let at = 0;
  const leave = quit => { if (!token) return; token.dead = true; token.quit = quit; pause(false); token.leave(); };
  function pause(v) { paused = v; Stage.pause(v); Score.suspend(v); set({ pause: v }); if (!v) setTimeout(() => document.querySelector('.talk :is(input, textarea, .hold, .opt)')?.focus({ preventScroll: true })); }
  async function home() { leave(true); Score.stop(1.5); Score.hush(1.5); set({ screen: 'title', line: null, opts: null, form: null, held: null, dots: false, copied: false }); Story.blank(); Stage.air(null); await new Promise(r => setTimeout(r, 1000)); await Stage.set('outside', 'outside', { fade: 0, load: .06, zoom: 1.15 }); Stage.go({ fade: 1 }, 2200); Score.bed('rain', .6, 3); Score.play('rain', 4); }

  /* ---- the words on the screen */
  const go = e => { if (advance && !paused) { e?.preventDefault?.(); advance(); } };
  function Line() {
    const l = ui.line; if (!l) return null; const a = l.text.slice(0, ui.shown), b = l.text.slice(ui.shown);
    return html`<p className=${'line ' + l.who + (l.big ? ' big' : '')}><span className="sr" aria-live="polite">${l.text}</span><span aria-hidden="true">${a}<span className="yet">${b}</span>${ui.more && html`<i className="more"></i>`}</span></p>`;
  }
  function Options() {
    const o = ui.opts, [on, setOn] = useState([]), box = useRef(), born = useRef(0); useEffect(() => { setOn([]); born.current = performance.now(); if (matchMedia('(hover: hover)').matches) box.current?.querySelector('button')?.focus({ preventScroll: true }); }, [o?.id]); if (!o) return null;
    const keys = e => { if (e.repeat && ['Enter', ' '].includes(e.key)) return e.preventDefault(); const b = [...box.current.querySelectorAll('button')], i = b.indexOf(document.activeElement), wide = o.cols === 2 && innerWidth > 640 ? 2 : 1, m = { ArrowDown: wide, ArrowUp: -wide, ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (m) { e.preventDefault(); b[Math.max(0, Math.min(b.length - 1, i + m))].focus(); } else if (/^[1-9]$/.test(e.key) && b[e.key - 1]) { e.preventDefault(); b[e.key - 1].click(); } };
    const hit = i => { if (performance.now() - born.current < 250 / T.speed) return; if (!o.multi) return o.pick(i); setOn(on.includes(i) ? on.filter(x => x !== i) : on.length < o.multi ? [...on, i] : on); };
    return html`<div className=${'opts' + (o.cols === 2 ? ' two' : '') + (o.big ? ' one' : '')} ref=${box} onKeyDown=${keys} role="group">
      ${o.list.map((t, i) => html`<button key=${o.id + i} style=${{ animationDelay: i * 55 + 'ms' }} className=${'opt' + (on.includes(i) ? ' on' : '')} aria-pressed=${o.multi ? on.includes(i) : undefined} onMouseEnter=${() => o.hover?.(i)} onFocus=${() => o.hover?.(i)} onPointerDown=${o.big ? e => { e.preventDefault(); hit(i); } : undefined} onClick=${e => { if (!o.big || !e.detail) hit(i); }}>${t}</button>`)}
      ${o.multi && html`<button className="opt done" onClick=${() => o.pick(on)}>${on.length ? o.any ? "That's plenty" : "That's them" : o.any ? 'Surprise me' : 'None of these'}</button>`}
      ${o.skip && html`<button className="opt leave" onClick=${() => o.pick(-1)}>Leave this one</button>`}</div>`;
  }
  function Form() {
    const f = ui.form, [v, setV] = useState(''), ref = useRef(); useEffect(() => { setV(''); ref.current?.focus({ preventScroll: true }); }, [f?.id]); if (!f) return null; const one = (f.lines || 1) === 1, end = () => v.trim() && f.done(v);
    const p = { ref, value: v, maxLength: f.max, placeholder: f.place, 'aria-label': ui.line?.text || 'Your words', autoComplete: 'off', spellCheck: false, onChange: e => { setV(e.target.value); if (f.big) Stage.go({ ax: Math.min(.6, e.target.value.length / 600) }, 500); }, onKeyDown: e => { if (e.key !== 'Escape') e.stopPropagation(); if (e.key === 'Enter' && (one || e.ctrlKey || e.metaKey)) { e.preventDefault(); end(); } } };
    return html`<div className=${'form' + (f.big ? ' big' : '')}>${one ? html`<input type="text" ...${p} />` : html`<textarea rows=${f.lines} ...${p}></textarea>`}<div className="row"><button className="opt" disabled=${!v.trim()} onClick=${end}>${f.big ? "That's all of it" : one ? 'Yes' : 'Say it'}</button><button className="opt leave" onClick=${() => f.done('')}>${f.skip || 'Leave this one'}</button></div></div>`;
  }
  function Hold() {
    const h = ui.held, bar = useRef(), [full, setFull] = useState(false);
    useEffect(() => {
      if (!h) return; setFull(false); let v = 0, down = false, gone = false, latch = false, t0 = 0; const el = bar.current, W = h.speak ? [...el.querySelectorAll('b')] : [], L = W.reduce((a, w) => [...a, a.at(-1) + w.textContent.length], [0]), paint = () => W.forEach((w, i) => w.style.setProperty('--w', Math.max(0, Math.min(1, (v * L.at(-1) - L[i]) / (L[i + 1] - L[i]))))); if (h.kind) Score.holdOn(h.kind);
      const f = d => { if (gone) return; if (down) { v = Math.min(1, v + d / h.ms); if (v >= 1) { if (!h.breath) { paint(); return fin(); } setFull(true); } } else if (v > 0 && !h.speak) v = Math.max(0, v - d / (h.breath ? 700 : 9000)); el.style.setProperty('--v', v); paint(); if (h.kind) Score.holdSet(v); h.on?.(v); };
      const fin = () => { gone = true; if (h.kind) Score.holdOff(); h.done(h.breath ? v : true); };
      const press = e => { if (gone || e.repeat || (e.type === 'keydown' && ![' ', 'Enter'].includes(e.key))) return; e.preventDefault(); if (e.type === 'pointerdown') { el.focus({ preventScroll: true }); try { el.setPointerCapture(e.pointerId); } catch { } } if (latch) { latch = false; t0 = 0; down = true; return lift({ type: 'let' }); } t0 = performance.now(); if (!down && h.breath) Score.breathIn(); down = true; el.classList.add('down'); };
      const lift = e => { if (paused) { if (down && h.breath) Score.breathCancel(); down = latch = false; el.classList.remove('down'); return; } if (latch) return; if (!down || (e.type === 'keyup' && ![' ', 'Enter'].includes(e.key))) return; if (e.type !== 'let' && e.type !== 'blur' && performance.now() - t0 < 220) { latch = true; return; } down = false; el.classList.remove('down'); if (h.breath && !gone) { if (v > .45) fin(); else Score.breathCancel(); } };
      clocks.add(f); el.addEventListener('pointerdown', press); el.addEventListener('keydown', press); for (const n of ['pointerup', 'pointercancel', 'keyup', 'blur']) el.addEventListener(n, lift); el.focus({ preventScroll: true });
      return () => { gone = true; clocks.delete(f); if (h.kind) Score.holdOff(); };
    }, [h?.id]); if (!h) return null;
    return html`<div className=${'holding' + (h.breath ? ' breath' : '')}><button ref=${bar} className=${'hold' + (full ? ' full' : '') + (h.speak ? ' speak' : '')} aria-label=${h.speak ? h.text : undefined} onContextMenu=${e => e.preventDefault()}>${h.speak ? h.text.split(' ').map((w, i) => html`<b key=${i}>${w} </b>`) : html`<span>${full ? h.full : h.text}</span>`}</button>${h.speak && html`<small className="how">Press and hold to say it, or press once.</small>`}${h.out && html`<button className="opt leave" onClick=${() => h.done(false)}>${h.out}</button>`}</div>`;
  }
  const Help = () => html`<a href="https://findahelpline.com" target="_blank" rel="noopener">findahelpline.com</a>`;
  function Game() {
    const g = ui.game, box = useRef();
    useEffect(() => { if (!g) return; const el = box.current, mine = []; el.replaceChildren(); const every = f => { clocks.add(f); mine.push(f); }; Play[g.kind](el, g.o, g.done, { every, on: g.o.on }); return () => mine.forEach(f => clocks.delete(f)); }, [g?.id]);
    return g ? html`<div className="game" ref=${box}></div>` : null;
  }

  function Title() {
    const [step, setStep] = useState(0), [shut, setShut] = useState({}), ready = ui.load >= 1, box = useRef(); useEffect(() => { if (step) box.current?.focus({ preventScroll: true }); }, [step]);
    const enter = () => { Score.start().catch(e => console.warn(e)); setStep(1); Score.bed('rain', .8, 2); Score.play('rain', 3); };
    if (step === 0) return html`<main className="title"><h1>Downstairs</h1><p>A horror story about growing up. It's different for everybody. For adults, 18 and over. About forty minutes, in the dark, with headphones.</p><button className="opt solo" disabled=${!ready} onClick=${enter}>${ready ? 'Go up the path' : 'Finding the house\u2026'}</button>${ready && Downstairs.resume ? html`<button className="opt" onClick=${async () => { const k = Downstairs.resume; Downstairs.resume = 0; Score.start().catch(() => { }); await Stage.go({ fade: 0 }, 900); walk(k); }}>Go back to the room you were in</button>` : null}</main>`;
    if (step === 3) return html`<main className="note" tabIndex="-1" ref=${box}><p>Good. Go and be somewhere warm.</p><p>The house isn't going anywhere, and you don't owe it a visit. If tonight's a bad one, there are people awake to talk to at <${Help} />.</p><div className="opts"><button className="opt" onClick=${() => setStep(0)}>Back to the start</button></div></main>`;
    if (step === 1) return html`<main className="note" tabIndex="-1" ref=${box}><h2>Before the door opens</h2><p>This one asks about parents, love, shame and anger, and it doesn't ask gently. There are hints of violence at home. Some of it may hurt.</p><p>You can leave any question, or stop and breathe, whenever you want. What you write isn't saved, and it's gone when you close the page. It isn't sent anywhere unless you say yes at the door.</p><p>It's a game, so it can't look after you the way a person can. If tonight's already hard, keep it for another night.</p><div className="opts"><button className="opt" onClick=${() => setStep(2)}>I'm all right to go in</button><button className="opt" onClick=${() => setStep(3)}>Not tonight</button></div></main>`;
    const D = [['dark', 'The cold rooms', 'cruel thoughts, envy, wanting someone gone'], ['mum', 'The kitchen', 'whoever was at the sink'], ['dad', 'The door at the end', 'fathers, and anger'], ['dream', 'The bedroom', 'nightmares'], ['love', 'The double bed', 'the ones who hurt you'], ['mirror', 'The mirror', "what you can't stand"]];
    return html`<main className="note" tabIndex="-1" ref=${box}><h2>Some doors can stay shut</h2><p>Choose any room you don't want to go into tonight. You'll walk straight past it.</p><div className="opts doors">${D.map(([k, a, b]) => html`<button key=${k} className=${'opt' + (shut[k] ? ' on' : '')} aria-pressed=${!!shut[k]} onClick=${() => setShut({ ...shut, [k]: !shut[k] })}>${a}<small>${shut[k] ? 'staying shut' : b}</small></button>`)}<button className="opt done" onClick=${async () => { S.shut = { ...shut }; await Stage.go({ fade: 0 }, 1400); walk(0); }}>${Object.values(shut).some(Boolean) ? 'Go in, and leave those' : 'Go in, and open everything'}</button></div></main>`;
  }
  function Letter() {
    const box = useRef(); useEffect(() => { box.current?.focus({ preventScroll: true }); }, []); const L = ui.letter;
    const copy = async () => { try { await navigator.clipboard.writeText(L.join('\n\n')); set({ copied: 'Copied' }); } catch { const r = document.createRange(); r.selectNodeContents(box.current.querySelector('article')); getSelection().removeAllRanges(); getSelection().addRange(r); let ok = false; try { ok = document.execCommand('copy'); } catch { } set({ copied: ok ? 'Copied' : 'Selected. Copy it from here' }); } };
    return html`<main className="after" tabIndex="-1" ref=${box}><article>${L.map((t, i) => html`<p key=${i}>${t}</p>`)}</article><div className="opts two"><button className="opt" onClick=${copy}>${ui.copied || 'Copy the letter'}</button><button className="opt" onClick=${home}>Back to the start</button></div>
      <section>${S.still ? html`<p>You said it isn't over. Please don't carry that by yourself. There are free helplines for people who aren't safe at home, in most countries, at <${Help} />.</p>` : null}<p>Drink some water. Put your feet flat on the floor and find five things you can see. ${S.call ? `Then text ${S.call}. It can just say hello.` : 'Then text somebody. It can just say hello.'}</p><p>If something came up that feels too big to hold by yourself, you shouldn't have to. You can find someone to talk to, free, wherever you live, at <${Help} />.</p><p className="fine">The letter is only here on this page, so copy it if you want to keep it. Piano: Salamander Grand by Alexander Holm (<a href="https://creativecommons.org/licenses/by/3.0/" target="_blank" rel="noopener">CC BY 3.0</a>). Strings and horn: tonejs-instruments (<a href="https://creativecommons.org/licenses/by/3.0/" target="_blank" rel="noopener">CC BY 3.0</a>). Both trimmed and re-encoded. The knocks, creaks, footsteps, heartbeat, voices and weather are public domain (CC0) recordings from <a href="https://freesound.org" target="_blank" rel="noopener">Freesound</a>.</p></section></main>`;
  }
  function Pause() {
    const box = useRef(); useEffect(() => { box.current?.focus({ preventScroll: true }); }, []);
    return html`<div className="pause" role="dialog" aria-modal="true" aria-label="Stopped" tabIndex="-1" ref=${box}><div className="lung" aria-hidden="true"></div><p>Everything's stopped. Nothing in the house can move until you say so.</p><p>Breathe in while the light grows, and out while it shrinks.</p><div className="opts"><button className="opt" onClick=${() => pause(false)}>Carry on</button>${ui.canSkip && html`<button className="opt" onClick=${() => leave(false)}>Leave this room and go to the next</button>`}<button className="opt" onClick=${home}>Leave the house</button></div><p>If you'd rather talk to a person: <${Help} /></p></div>`;
  }
  function App() {
    const [, f] = useState(0); redraw = () => f(n => n + 1); const play = ui.screen === 'play';
    useEffect(() => { const k = e => { if (e.key === 'Escape' && ui.screen === 'play') return pause(!paused); if (e.repeat || paused || e.target.closest?.('button,input,textarea,a')) return; if ([' ', 'Enter'].includes(e.key)) go(e); }; addEventListener('keydown', k); return () => removeEventListener('keydown', k); }, []);
    useLayoutEffect(() => { document.getElementById('stage').className = ui.shake ? 'shake' + ui.shake : ''; });
    return html`<${React.Fragment}>
      <header>${play && html`<button onClick=${() => pause(true)}>Stop for a minute</button>`}<button aria-pressed=${ui.muted} onClick=${() => { Score.mute(!ui.muted); set({ muted: !ui.muted }); }}>${ui.muted ? 'Sound is off' : 'Sound is on'}</button></header>
      ${ui.screen === 'title' && html`<${Title} />`}${ui.screen === 'letter' && html`<${Letter} />`}
      ${play && html`<main className="play" inert=${ui.pause ? '' : undefined} onClick=${e => { if (!e.target.closest('button,input,textarea,a')) go(e); }}><div className="talk">${ui.dots && html`<div className="dots" aria-hidden="true"><b></b><b></b><b></b></div>`}<${Line} /><${Options} /><${Form} /><${Hold} /><${Game} />${ui.out && html`<div className="holding breath" key=${ui.out.id}><div className="hold leaving" style=${{ '--v': ui.out.v }}><span>Out</span></div></div>`}</div></main>`}
      ${ui.pause && html`<${Pause} />`}</${React.Fragment}>`;
  }

  async function start(data) {
    ReactDOM.createRoot(document.getElementById('ui')).render(html`<${App} />`); let snd = 0, pic = 0; const prog = () => set({ load: Math.min(1, snd * .5 + pic * .5) });
    Score.progress(v => { snd = v; prog(); });
    try { await Stage.init(document.getElementById('stage')); await Stage.set('outside', 'outside', { fade: 0, load: .06, zoom: 1.15 }); pic = 1; prog(); Stage.go({ fade: 1 }, 2600); for (const n of ['hall', 'stairs', 'kitchen', 'door', 'bedroom', 'bed', 'mirror', 'cellar', 'release', 'dawn']) await Stage.prep(n); }
    catch (e) { console.error(e); document.getElementById('ui').insertAdjacentHTML('afterbegin', '<p class="fail">The house needs WebGL to appear, and this browser has it turned off. Try another browser, or turn hardware acceleration on.</p>'); }
  }
  Object.assign(window.Downstairs, { walk, leave, pause, home });
  /* A new version of the page can arrive while someone is playing: put them back at the door of the same room, without anything they wrote. */
  const hot = window.claude?.hot; hot?.snapshot?.(() => ({ at: ui.screen === 'play' ? at : 0, shut: { ...S.shut }, mask: S.mask, age: S.age, band: S.band, sex: S.sex }));
  const boot = d => { Object.assign(S.shut, d?.shut || {}); if (d?.at) { Object.assign(S, { band: d.band || '', sex: d.sex || '' }); S.mask = d.mask ?? 5; S.age = d.age || 'little'; Downstairs.resume = d.at; } start(d); };
  hot?.ready ? hot.ready(boot) : boot(hot?.data ?? {});
}
