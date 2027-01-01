/* The things you can do with your hands. Each one fills a box, calls done() once, and works by finger, mouse or keys.
   env.every(fn) ticks only while the game isn't paused. */
window.Play = (() => {
  const h = (tag, p = {}, ...k) => { const e = document.createElement(tag); for (const n in p) n.startsWith('on') ? e.addEventListener(n.slice(2), p[n]) : n === 'style' ? e.style.cssText = p[n] : e.setAttribute(n, p[n]); e.append(...k.filter(x => x != null)); return e; };
  const btn = (text, on, cls = 'opt') => h('button', { class: cls, type: 'button', onclick: on }, text);
  const once = fn => { let d = false; return v => { if (!d) { d = true; fn(v); } }; };
  const tick = n => window.Score?.blip('house', 'abcdefg'[n % 7]);

  /* marks on a doorframe: run a finger up it, or tap a line */
  function frame(box, { marks }, done) {
    const end = once(done); let at = -1; const list = marks.map((m, i) => btn(m, () => end(i), 'mark'));
    const post = h('div', { class: 'post', role: 'group', 'aria-label': 'Height marks' }, ...list.slice().reverse());
    const pick = e => { const r = post.getBoundingClientRect(), i = Math.max(0, Math.min(marks.length - 1, Math.floor((r.bottom - e.clientY) / r.height * marks.length))); if (i !== at) { at = i; tick(i); list.forEach((b, j) => b.classList.toggle('on', j <= i)); } };
    let down = false; post.addEventListener('pointerdown', e => { down = true; pick(e); }); post.addEventListener('pointermove', e => down && pick(e)); post.addEventListener('pointerup', e => { if (down && e.target === post) end(at); down = false; });
    box.append(post, btn('Rather not say', () => end(-1), 'opt leave'));
  }

  /* something written under the fog. Rub to find it. It creeps back while you're still deciding. */
  function fog(box, { words, leave = 'Leave it fogged', blank = false }, done, env) {
    const end = once(done), pane = h('div', { class: 'pane' }), list = h('div', { class: 'under' }, ...words.map((w, i) => btn(w, () => end(i)))), c = h('canvas', { width: 160, height: 100, 'aria-hidden': 'true' });
    pane.append(list, c); const g = c.getContext('2d'); const mist = a => { g.globalCompositeOperation = 'source-over'; g.fillStyle = `rgba(150,165,180,${a})`; g.fillRect(0, 0, 160, 100); }; mist(1);
    let rubbed = 0, down = false, n = 0;
    const clear = (x, y, r) => { g.globalCompositeOperation = 'destination-out'; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
    const rub = e => { const r = c.getBoundingClientRect(); clear((e.clientX - r.left) / r.width * 160, (e.clientY - r.top) / r.height * 100, 13); if (++n % 6 === 0) window.Score?.s.drip?.(); if (++rubbed > 28) open(); };
    const open = () => { c.style.pointerEvents = 'none'; c.style.opacity = '.18'; if (blank) setTimeout(() => end(0), 900); };
    c.addEventListener('pointerdown', e => { down = true; c.setPointerCapture?.(e.pointerId); rub(e); }); c.addEventListener('pointermove', e => down && rub(e)); c.addEventListener('pointerup', () => down = false);
    env.every(d => { if (rubbed < 28) mist(d / 26000); });
    box.append(pane, h('div', { class: 'row' }, btn('Wipe it all at once', () => { clear(80, 50, 130); rubbed = 99; open(); }), btn(leave, () => end(-1), 'opt leave')));
  }

  /* two bad choices and a bulb on its way out. When it goes, the question just waits. */
  function bulb(box, { pairs }, done, env) {
    const end = once(done), out = []; let k = 0, left = 9000, still = false;
    const dark = h('div', { class: 'bulb', 'aria-hidden': 'true' }), a = btn('', () => take(0), 'side'), b = btn('', () => take(1), 'side');
    const show = () => { a.textContent = pairs[k][0]; b.textContent = pairs[k][1]; left = 9000; };
    const take = i => { out.push(i < 0 ? '' : pairs[k][i]); window.Score?.s.step?.(.7); if (++k >= pairs.length) return end(out); show(); };
    env.every(d => { if (!still) left = Math.max(0, left - d); const v = still ? 1 : left / 9000; dark.style.setProperty('--v', v); if (!still && left > 0 && Math.random() < d / 900 * (1 - v)) { dark.classList.add('gutter'); setTimeout(() => dark.classList.remove('gutter'), 70); } });
    box.addEventListener('keydown', e => { if (e.key === 'ArrowLeft') take(0); else if (e.key === 'ArrowRight') take(1); });
    box.append(dark, h('div', { class: 'row two' }, a, b), h('div', { class: 'row' }, btn('Neither', () => take(-1), 'opt leave'), btn('Leave the light on', () => still = true, 'opt leave'))); show(); a.focus({ preventScroll: true });
  }

  /* pick things up and put them somewhere. Drag, or press the thing and then the place. */
  function sort(box, { items, places, done: label = 'That\u2019s that', rest = true }, done, env) {
    const end = once(done), where = items.map(() => -1); let held = -1, moved = false;
    const pile = h('div', { class: 'pile' }), zones = places.map((p, j) => h('div', { class: 'zone' }, btn(p, () => held >= 0 && put(held, j), 'place'), h('div', { class: 'in' })));
    const cards = items.map((t, i) => { const c = btn(t, () => { if (moved) return; if (places.length === 1) return put(i, 0); held = held === i ? -1 : i; cards.forEach((x, n) => x.classList.toggle('on', n === held)); }, 'card'); let x0, y0, drag = false;
      c.addEventListener('pointerdown', e => { x0 = e.clientX; y0 = e.clientY; drag = true; moved = false; c.setPointerCapture?.(e.pointerId); });
      c.addEventListener('pointermove', e => { if (!drag) return; const dx = e.clientX - x0, dy = e.clientY - y0; if (Math.hypot(dx, dy) > 8) { moved = true; c.style.transform = `translate(${dx}px,${dy}px) rotate(${dx / 40}deg)`; } });
      const up = e => { if (!drag) return; drag = false; c.style.transform = ''; if (!moved) return; const j = zones.findIndex(z => { const r = z.getBoundingClientRect(); return e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom; }); if (j >= 0) put(i, j); setTimeout(() => moved = false, 0); };
      c.addEventListener('pointerup', up); c.addEventListener('pointercancel', up); pile.append(c); return c; });
    const fin = btn(label, () => end(where), 'opt done');
    function put(i, j) { where[i] = j; zones[j].lastChild.append(cards[i]); cards[i].classList.remove('on'); held = -1; window.Score?.s.step?.(.9); env.on?.(where.filter(w => w >= 0).length / items.length); if (!rest && where.every(w => w >= 0)) setTimeout(() => end(where), 900); }
    box.append(pile, h('div', { class: 'row zones' }, ...zones), fin);
  }

  /* a window that sticks, and then gives */
  function slide(box, { label = 'Push it up', ms = 1600 }, done, env) {
    const end = once(done); let v = 0, down = false, y0 = 0, v0 = 0;
    const sash = h('div', { class: 'sash' }), win = h('button', { class: 'window', type: 'button', 'aria-label': label }, sash, h('span', {}, label));
    const set = x => { v = Math.max(0, Math.min(1, x)); sash.style.transform = `translateY(${-v * 78}%)`; env.on?.(v); if (v >= .98) { window.Score?.s.creak?.(1.2); end(true); } };
    win.addEventListener('pointerdown', e => { down = true; y0 = e.clientY; v0 = v; win.setPointerCapture?.(e.pointerId); }); win.addEventListener('pointermove', e => down && set(v0 + (y0 - e.clientY) / (win.clientHeight * .7) * (v0 < .25 ? .6 : 1)));
    win.addEventListener('pointerup', () => { down = false; }); win.addEventListener('keydown', e => { if (['ArrowUp', ' ', 'Enter'].includes(e.key)) { e.preventDefault(); set(v + .2); } }); win.addEventListener('click', e => { if (e.detail && v === v0) set(v + .34); });
    box.append(win); win.focus({ preventScroll: true });
  }

  /* the last line of the tune. One key is lit at a time. The very last one isn't. */
  function piano(box, { notes, keys }, done, env) {
    const end = once(done); let k = 0, idle = 0;
    const row = h('div', { class: 'keys', role: 'group', 'aria-label': 'Piano' }), hint = h('p', { class: 'fine' }, 'Play what lights. Take as long as you like.');
    const list = keys.map(([name, m]) => { const b = btn(name, () => { window.Score?.note(m); idle = 0; if (m === notes[k]) { k++; if (k >= notes.length) { b.classList.add('warm'); return end(true); } light(); } }, 'key'); b.dataset.m = m; row.append(b); return b; });
    const light = () => { const last = k === notes.length - 1; list.forEach(b => { b.classList.toggle('lit', !last && +b.dataset.m === notes[k]); b.classList.toggle('warm', last && +b.dataset.m === notes[k]); }); if (last) hint.textContent = 'You know this one.'; };
    env.every(d => { idle += d; if (idle > 9000) { idle = 0; window.Score?.note(notes[k], .22); } });
    box.append(hint, row); light();
  }
  return { frame, fog, bulb, sort, slide, piano };
})();
