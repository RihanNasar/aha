/* The score. One lullaby runs through the whole game and always stops one note short.
   Everything is scheduled live so it can follow the player: X.i is how far a cue has opened up. */
window.Score = (() => {
  const SET = {
    p: 'A1 Ds2 A2 Ds3 A3 C4 Ds4 Fs4 A4 C5 Ds5 Fs5 A5 Ds6 A6', q: 'A1 Ds2 A2 Ds3 A3 C4 Ds4 Fs4 A4 C5 Ds5 Fs5 A5 Ds6 A6',
    c: 'C2 E2 Gs2 B2 D3 F3 A3 C4 E4 G4 B4', v: 'G3 C4 E4 G4 A4 C5 E5 G5 A5 C6 E6 A6', b: 'G1 C2 E2 Gs2 Cs3', h: 'C2 D3 A3 C4 F5'
  };
  const FIX = { cE2: 40, vA6: -20, vC5: -20, vC6: 20, vE4: 20 }; // cents: these recordings are a little off
  const M = n => { const m = /^([A-G])([s#b]?)(-?\d)$/.exec(n); return 12 * (+m[3] + 1) + { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }[m[1]] + (m[2] === 'b' ? -1 : m[2] ? 1 : 0); };
  const hz = m => 440 * 2 ** ((m - 69) / 12), rnd = (a, b) => a + Math.random() * (b - a);
  const raw = {}, bank = {};
  let master, ac, out, dry, wet, sfx, tapeAmt, lp, level = 1, muted = false, cue = null, X = { i: 0, clear: 0 }, loaded = 0, total = 0;

  /* ---- loading: bytes at page load, decoding after the first click */
  const all = Object.entries(SET).flatMap(([k, s]) => s.split(' ').map(n => k + n)); total = all.length;
  const queue = [...all], load = async f => { for (let k = 0; k < 3; k++) { try { const r = await fetch('snd/' + f + '.mp3'); if (r.ok) { raw[f] = await r.arrayBuffer(); return; } } catch { } await new Promise(r => setTimeout(r, 300 * (k + 1))); } };
  const fetched = Promise.all(Array.from({ length: 8 }, async () => { while (queue.length) { await load(queue.shift()); loaded++; Score_progress(); } }));
  let onProg = () => { }; function Score_progress() { onProg(loaded / total); }

  async function start() {
    if (ac) { ac.resume(); return; }
    ac = new (window.AudioContext || window.webkitAudioContext)();
    out = ac.createGain(); out.gain.value = muted ? 0 : level;
    const lim = ac.createDynamicsCompressor(); lim.threshold.value = -9; lim.ratio.value = 12; lim.attack.value = .004; lim.release.value = .22;
    const trim = ac.createGain(), soft = ac.createWaveShaper(), cv_ = new Float32Array(2049); trim.gain.value = .8; for (let i = 0; i < 2049; i++) { const x = (i - 1024) / 1024 * 2; cv_[i] = Math.abs(x) < .6 ? x : Math.sign(x) * (.6 + .34 * Math.tanh((Math.abs(x) - .6) / .34)); } soft.curve = cv_; soft.oversample = '2x'; const half = ac.createGain(); half.gain.value = .5; // the curve covers -2..2
    out.connect(lim).connect(trim).connect(half).connect(soft).connect(ac.destination); master = soft;
    // tape: a short delay line whose length drifts, then a dulling filter
    dry = ac.createGain(); const d = ac.createDelay(.1); d.delayTime.value = .02; tapeAmt = ac.createGain(); tapeAmt.gain.value = .0006;
    for (const [f, g] of [[.43, 1], [.071, 1.6], [5.3, .09]]) { const o = ac.createOscillator(), a = ac.createGain(); o.frequency.value = f; a.gain.value = g; o.connect(a).connect(tapeAmt); o.start(); }
    tapeAmt.connect(d.delayTime); lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 9000;
    dry.connect(d).connect(lp).connect(out);
    // a long stone room
    const len = ac.sampleRate * 5.2, ir = ac.createBuffer(2, len, ac.sampleRate);
    for (let c = 0; c < 2; c++) { const a = ir.getChannelData(c); let y = 0; for (let i = 0; i < len; i++) { const t = i / len, k = .12 + .7 * (1 - t) ** 2; y += k * ((Math.random() * 2 - 1) - y); a[i] = y * (1 - t) ** 2.6 * Math.min(1, i / 900); } }
    const cv = ac.createConvolver(); cv.buffer = ir; wet = ac.createGain(); wet.gain.value = .85; lp.connect(wet); wet.connect(cv); const wg = ac.createGain(); wg.gain.value = 1.5; cv.connect(wg).connect(out);
    sfx = ac.createGain(); sfx.connect(out); const sw = ac.createGain(); sw.gain.value = .4; sfx.connect(sw).connect(cv);
    setInterval(tick, 110);
    await fetched;
    await Promise.all(Object.keys(raw).map(async f => { try { bank[f] = { m: M(f.slice(1)), fix: FIX[f] || 0, buf: await ac.decodeAudioData(raw[f]) }; } catch { } }));
    for (const k in SET) near[k] = Object.keys(bank).filter(f => f[0] === k).map(f => bank[f]);
  }
  const near = {};
  const pick = (k, m) => near[k]?.reduce((a, b) => !a || Math.abs(b.m - m) < Math.abs(a.m - m) ? b : a, null);

  /* ---- voices */
  function env(g, t, a, d, r, v, v2) { g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + a); g.gain.linearRampToValueAtTime(v2 ?? v, t + Math.max(a + .01, d)); g.gain.linearRampToValueAtTime(0, t + Math.max(a + .01, d) + r); }
  function samp(k, m, t, d, v, o = {}) {
    const b = pick(k, m); if (!b) return; const s = ac.createBufferSource(), g = ac.createGain(), p = ac.createStereoPanner();
    s.buffer = b.buf; s.playbackRate.value = 2 ** ((m - b.m) / 12 + ((o.det || 0) + b.fix) / 1200); p.pan.value = o.pan ?? 0; t = Math.max(t, ac.currentTime);
    env(g, t, o.a ?? .004, d, o.r ?? .5, v, o.v2); s.connect(g).connect(p).connect(o.to || cue?.g || dry); s.start(t, o.off || 0); s.stop(t + d + (o.r ?? .5) + .1);
  }
  const pno = (m, t, d, v, o = {}) => samp(v > .5 ? 'q' : 'p', m, t, d, v * (m > 72 ? 1.15 : 1), { r: 1.4, pan: (m - 62) / 60, ...o });
  // bowed notes: cello samples are short, so long notes are re-bowed under each other
  function bow(k, m, t, d, v, o = {}) {
    const seg = k === 'c' ? 1.9 : k === 'b' ? 4.6 : 6.5; if (d <= seg) return samp(k, m, t, d, v, { a: .09, r: .45, ...o });
    const n = Math.ceil(d / seg), s = d / n, v2 = o.v2 ?? v; for (let i = 0; i < n; i++) samp(k, m, t + i * s, s + .1, v + (v2 - v) * i / n, { ...o, a: i ? .5 : (o.a ?? .12), r: i === n - 1 ? (o.r ?? .8) : .55, v2: v + (v2 - v) * (i + 1) / n });
  }
  function saw(m, t, d, v, o = {}) {
    const g = ac.createGain(), f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.setValueAtTime(o.f0 || 500, t); f.frequency.linearRampToValueAtTime(o.f1 || o.f0 || 900, t + d);
    env(g, t, o.a ?? 1.2, d, o.r ?? 1.6, v, o.v2); for (const c of [-9, 0, 8]) { const s = ac.createOscillator(); s.type = 'sawtooth'; s.frequency.value = hz(m); s.detune.value = c + rnd(-2, 2); s.connect(f); s.start(t); s.stop(t + d + (o.r ?? 1.6) + .1); }
    f.connect(g).connect(o.to || cue?.g || dry);
  }
  function choir(m, t, d, v, o = {}) {
    const g = ac.createGain(); env(g, t, o.a ?? 1, d, o.r ?? 2, v, o.v2); const src = ac.createGain();
    for (const c of [-14, -5, 6, 13]) { const s = ac.createOscillator(); s.type = 'sawtooth'; s.frequency.value = hz(m); s.detune.value = c; const l = ac.createOscillator(), lg = ac.createGain(); l.frequency.value = rnd(4.4, 5.6); lg.gain.value = 9; l.connect(lg).connect(s.detune); l.start(t); l.stop(t + d + 2.2); s.connect(src); s.start(t); s.stop(t + d + 2.2); }
    for (const [f, q, a] of [[720, 7, 1], [1150, 9, .55], [2700, 10, .16]]) { const b = ac.createBiquadFilter(), bg = ac.createGain(); b.type = 'bandpass'; b.frequency.value = f; b.Q.value = q; bg.gain.value = a; src.connect(b).connect(bg).connect(g); }
    g.connect(o.to || cue?.g || dry);
  }
  function box(m, t, v, o = {}) { // music box
    for (const [r, a, d] of [[1, 1, 2.2], [2.76, .28, .7], [5.4, .13, .28], [.5, .1, 1]]) { const s = ac.createOscillator(), g = ac.createGain(); s.frequency.value = hz(m) * r; s.detune.value = o.det || 0; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v * a, t + .003); g.gain.exponentialRampToValueAtTime(1e-4, t + d); s.connect(g).connect(o.to || cue?.g || dry); s.start(t); s.stop(t + d + .05); }
  }
  function boom(t, v, o = {}) {
    const s = ac.createOscillator(), g = ac.createGain(); s.frequency.setValueAtTime(o.f || 92, t); s.frequency.exponentialRampToValueAtTime((o.f || 92) * .36, t + .5); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(1e-4, t + (o.d || 1.5)); s.connect(g).connect(o.to || cue?.g || dry); s.start(t); s.stop(t + 2);
    hiss(t, .16, v * .3, 'lowpass', 420, .7, o.to || cue?.g || dry);
  }
  let nb; function noise() { if (!nb) { nb = ac.createBuffer(1, ac.sampleRate * 3, ac.sampleRate); const a = nb.getChannelData(0); for (let i = 0; i < a.length; i++) a[i] = Math.random() * 2 - 1; } const s = ac.createBufferSource(); s.buffer = nb; s.loop = true; return s; }
  function hiss(t, d, v, type, f, Q, to, a = .005, f2) { const s = noise(), b = ac.createBiquadFilter(), g = ac.createGain(); b.type = type; b.frequency.setValueAtTime(f, t); if (f2) b.frequency.exponentialRampToValueAtTime(f2, t + d); b.Q.value = Q; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + a); g.gain.exponentialRampToValueAtTime(1e-4, t + Math.max(a + .02, d)); s.connect(b).connect(g).connect(to || sfx); s.start(t, rnd(0, 2)); s.stop(t + d + .1); }

  /* ---- the lullaby: eight bars of three. Bar eight has a hole where the last note should be. */
  const seq = a => a.map(b => b.map(([s, d, n]) => [s, d, M(n)]));
  const TH = {
    min: seq([[[0, 1, 'A4'], [1, 1, 'D5'], [2, 1, 'E5']], [[0, 2, 'F5'], [2, 1, 'E5']], [[0, 1, 'D5'], [1, 1, 'A4'], [2, 1, 'C5']], [[0, 2, 'Bb4'], [2, 1, 'A4']],
    [[0, 1, 'G4'], [1, 1, 'Bb4'], [2, 1, 'D5']], [[0, 2, 'C5'], [2, 1, 'Bb4']], [[0, 1, 'A4'], [1, 1, 'D5'], [2, 1, 'C#5']], [[0, 2.6, 'E5']]]),
    maj: seq([[[0, 1, 'A4'], [1, 1, 'D5'], [2, 1, 'E5']], [[0, 2, 'F#5'], [2, 1, 'E5']], [[0, 1, 'D5'], [1, 1, 'A4'], [2, 1, 'C#5']], [[0, 2, 'B4'], [2, 1, 'A4']],
    [[0, 1, 'G4'], [1, 1, 'B4'], [2, 1, 'D5']], [[0, 2, 'C#5'], [2, 1, 'B4']], [[0, 1, 'A4'], [1, 1, 'D5'], [2, 1, 'C#5']], [[0, 2.6, 'E5']]])
  };
  const ch = a => a.map(s => { const [b, ...r] = s.split(' ').map(M); return [b, r]; });
  const CH = {
    min: ch(['D2 A3 D4 F4', 'C2 A3 C4 F4', 'Bb1 F3 A3 D4', 'A1 A3 C4 F4', 'G1 G3 Bb3 D4', 'C2 G3 C4 E4', 'A1 A3 D4 E4', 'A1 G3 C#4 E4']),
    maj: ch(['D2 A3 D4 F#4', 'C#2 A3 C#4 E4', 'B1 F#3 B3 D4', 'A1 A3 C#4 F#4', 'G1 G3 B3 D4', 'A1 G3 C#4 E4', 'A1 A3 D4 F#4', 'A1 G3 C#4 E4'])
  };
  const P4 = {
    min: ch(['D2 A3 D4 F4', 'Bb1 Bb3 D4 F4', 'F2 A3 C4 F4', 'C2 G3 C4 E4']), maj: ch(['D2 A3 D4 F#4', 'A1 A3 C#4 E4', 'B1 F#3 B3 D4', 'G1 G3 B3 D4', 'F#2 A3 D4 F#4', 'C#2 A3 C#4 E4', 'G1 G3 B3 D4', 'A1 A3 C#4 E4']),
    minL: seq([[[0, 1, 'E5'], [1, 3, 'D5']], [[0, 1, 'E5'], [1, 2, 'D5'], [3, 1, 'F5']], [[0, 1, 'G5'], [1, 3, 'F5']], [[0, 1, 'F5'], [1, 3, 'E5']]]),
    majL: seq([[[0, 1, 'G5'], [1, 3, 'F#5']], [[0, 1, 'F#5'], [1, 3, 'E5']], [[0, 1, 'E5'], [1, 2, 'D5'], [3, 1, 'F#5']], [[0, 3, 'B5'], [3, 1, 'A5']], [[0, 1, 'B5'], [1, 3, 'A5']], [[0, 1, 'D6'], [1, 2, 'C#6'], [3, 1, 'A5']], [[0, 2, 'B5'], [2, 2, 'D6']], [[0, 1, 'D6'], [1, 3, 'C#6']]])
  };
  const hum = () => rnd(-.014, .018); // nobody plays exactly on the beat

  const CUES = {
    rain: { bpm: 63, n: 3, tape: .0026, cut: 3600, bar(k, t, b) { const j = k % 11; if (k % 4 === 0) { saw(M('D2'), t, b * 11, .035, { f0: 160, f1: 300 }); bow('b', M('D2'), t, b * 10, .07, { a: 2 }); } if (j < 8) TH.min[j].forEach(([s, d, m]) => box(m + 12, t + s * b, .085)); } },
    hall: {
      bpm: 58, n: 4, tape: .0016, cut: 4200, bar(k, t, b) {
        const j = k % 6; if (j % 2 === 0) { pno(M(['D2', 'Bb1', 'G1'][j / 2]), t, b * 7, .34); bow('b', M(['D2', 'Bb1', 'G1'][j / 2]), t, b * 7.5, .1, { a: 2.5 }); }
        if (j === 1) TH.min[0].forEach(([s, d, m]) => pno(m, t + s * b * 1.1 + hum(), 2, .26)); if (j === 3) pno(M('F5'), t + b, 3, .22); if (j === 4) [['E5', 0], ['D5', 2]].forEach(([n, s]) => pno(M(n), t + s * b, 3, .2)); if (j === 5) bow('v', M('C#6'), t, b * 4, .014, { a: 2 });
      }
    },
    kitchen: {
      bpm: 60, n: 3, tape: .0042, cut: 2900, bar(k, t, b) {
        const j = k % 10; if (j < 8) { TH.min[j].forEach(([s, d, m]) => box(m + 12, t + s * b, .07, { det: k > 9 ? rnd(-28, 12) : -8 })); if (k > 3) CH.min[j][1].forEach((m, i) => pno(m, t + (i ? 1 : 0) * b + i * .02, 1.4, .13)); }
        if (k % 5 === 2) bow('v', M('E6'), t, b * 13, .02 + X.i * .03, { a: 4 }); if (k % 5 === 4) { bow('v', M('Eb6'), t, b * 9, .014 + X.i * .034, { a: 4 }); bow('c', M('D2'), t, b * 8, .12, { a: 1.5 }); }
      }
    },
    door: {
      bpm: 52, n: 4, tape: .0014, cut: 2600, bar(k, t, b) {
        boom(t, .42 + X.i * .3, { f: 62 }); boom(t + b * .42, .24 + X.i * .2, { f: 56 }); if (k % 2 === 0) { bow('b', M('D2'), t, b * 7.6, .2, { a: 1.6 }); bow('c', M(k % 4 ? 'Eb2' : 'D2'), t + b, b * 6, .1 + X.i * .16, { a: 2 }); saw(M('D1'), t, b * 7, .07, { f0: 90, f1: 170 + X.i * 260 }); }
        if (k % 4 === 3) { bow('h', M('A2'), t, b * 3, .1 + X.i * .1, { a: 1.4 }); bow('h', M('Bb2'), t + b * 2, b * 2, .1 + X.i * .1, { a: 1 }); } if (X.i > .5) bow('v', M('Ab5'), t, b * 4, .02 * X.i, { a: 2 });
      }
    },
    dream: {
      bpm: 54, n: 3, tape: .0034, cut: 4600, bar(k, t, b) {
        const j = k % 9; if (j < 8) { const [r, c] = CH.min[j]; pno(r + 12, t, b * 3, .26); c.forEach((m, i) => pno(m, t + (1 + i * .5) * b + hum(), b * 1.6, .15)); if (k > 1) TH.min[j].forEach(([s, d, m]) => pno(m, t + s * b + hum(), d * b + .6, .33)); if (k > 8) bow('c', c[0], t, b * 3, .13, { a: .7 }); }
        if (X.i > .4) { bow('v', M('F6') + (k % 2), t, b * 3, .012 + .03 * X.i, { a: 1 }); if (k % 2) bow('b', M('Eb2'), t, b * 3, .16 * X.i, { a: 1 }); }
      }
    },
    bed: {
      bpm: 56, n: 4, tape: .001, cut: 6000, bar(k, t, b) {
        const c4 = ch(['D2 D4 F4 A4', 'Bb1 D4 F4 Bb4', 'G1 D4 G4 Bb4', 'A1 C#4 E4 A4'])[k % 4]; pno(c4[0], t, b * 4, .34); pno(c4[0] + 12, t, b * 4, .2); c4[1].forEach((m, i) => { pno(m, t + (1 + i) * b + hum(), b * 2, .2); });
        if (k > 1) { const L = seq([[[0, 2, 'E5'], [2, 2, 'D5']], [[0, 1, 'D5'], [1, 3, 'F5']], [[0, 2, 'A5'], [2, 2, 'G5']], [[0, 2, 'F5'], [2, 2, 'E5']]])[k % 4]; L.forEach(([s, d, m]) => bow(k % 8 < 4 ? 'c' : 'v', k % 8 < 4 ? m - 12 : m, t + s * b, d * b, .15, { a: .22, pan: -.2 })); } if (k > 5) c4[1].forEach(m => bow('v', m, t, b * 4, .032, { a: 1.6, off: rnd(.2, 1), pan: .4 }));
      }
    },
    mirror: { // a cluster of wrong notes; each thing the player owns takes one away
      bpm: 50, n: 4, tape: .0008, cut: 7000, bar(k, t, b) {
        boom(t, .4, { f: 58 }); boom(t + b * .4, .22, { f: 52 }); const bad = ['Eb5', 'E5', 'Bb5', 'B5', 'F#6', 'G6'], good = ['D4', 'A4', 'D5', 'F#5', 'A5', 'D6'];
        for (let i = 0; i < 6; i++) { const ok = i < X.clear; bow('v', M(ok ? good[i] : bad[i]), t, b * 4.3, ok ? .055 : .026, { a: 1.2, off: rnd(0, .8), pan: (i - 2.5) / 4 }); } bow('b', M('D2'), t, b * 4.2, .16, { a: 1 }); if (X.clear > 2) bow('c', M('A2'), t, b * 4, .14, { a: 1 });
      }
    },
    cellar: {
      bpm: 50, n: 3, tape: .0005, cut: 9000, bar(k, t, b) {
        const j = k % 9, i = X.i; if (j < 8) { const [r, c] = CH.min[j]; TH.min[j].forEach(([s, d, m]) => pno(m, t + s * b + hum(), d * b + 1, .36 + i * .22)); if (k > 3 || i > .1) { pno(r + 12, t, b * 3, .24 + i * .2); if (i > .2) pno(r, t, b * 3, .2 + i * .2); }
          if (i > .3) { bow('c', c[1] - 12, t, b * 3, .16 + i * .14, { a: .5 }); bow('b', r + (r < 34 ? 12 : 0), t, b * 3, .16, { a: .5 }); } if (i > .55) c.forEach((m, q) => bow('v', m, t, b * 3.1, .05 + i * .05, { a: .6, pan: q * .4 - .4 })); if (i > .8) TH.min[j].forEach(([s, d, m]) => bow('v', m + 12, t + s * b, d * b, .1, { a: .1 })); }
      }
    },
    held: { bpm: 60, n: 4, tape: .0004, cut: 8000, bar(k, t, b) { saw(M('D1'), t, b * 4.4, .1, { f0: 120, f1: 220 }); bow('b', M('D2'), t, b * 4.2, .2, { a: 1 }); boom(t, .5, { f: 60 }); if (X.i > .5) boom(t + 2 * b, .5, { f: 60 }); } },
    release: {
      bpm: 80, n: 4, tape: 0, cut: 14000, bar(k, t, b) {
        const s = X.i, maj = s >= 3, C = maj ? P4.maj : P4.min, L = maj ? P4.majL : P4.minL, [r, c] = C[k % C.length], ln = L[k % L.length], e = b / 2;
        boom(t, .7 + s * .08); if (s > 1) { boom(t + 2 * b, .6); boom(t + 3.5 * b, .4); } if (maj) { boom(t + b, .35); boom(t + 3 * b, .5); if (k % 4 === 3) for (let i = 0; i < 8; i++) boom(t + 2 * b + i * b / 4, .14 + i * .045, { f: 110, d: .5 }); }
        bow('b', r + (r < 31 ? 12 : 0), t, b * 4.1, .3, { a: .08 }); samp('q', r, t, b * 4, .6, { r: 1.5 }); samp('q', r + 12, t, b * 4, .5, { r: 1.5 });
        for (let i = 0; i < 8; i++) { const m = c[[0, 1, 2, 1, 0, 1, 2, 1][i]]; samp('c', m - 12, t + i * e, e * .95, .17 + (i % 4 ? 0 : .07), { a: .03, r: .15, pan: -.3 }); if (s > 1) samp('v', m + 12, t + i * e, e * .95, .07 + s * .012, { a: .03, r: .14, off: .05, pan: .35 }); if (s > 1) samp(maj ? 'q' : 'p', m + (i % 2 ? 12 : 0), t + i * e, e * 2, .24, {}); }
        ln.forEach(([a, d, m]) => { bow('v', m, t + a * b, d * b * 1.02, .17 + s * .03, { a: .1, r: .35 }); bow('v', m - 12, t + a * b, d * b, .12, { a: .1, r: .35, off: .4, pan: .2 }); if (s > 1) bow('h', m - 12, t + a * b, d * b, .15 + s * .04, { a: .12, pan: -.2 }); if (maj) { bow('v', m + 12, t + a * b, d * b, .055, { a: .15, pan: -.4 }); samp('q', m, t + a * b, d * b, .5, {}); samp('q', m + 12, t + a * b, d * b, .36, {}); } });
        if (s > 1) c.forEach((m, i) => { choir(m + (i ? 0 : 12), t, b * 4, maj ? .062 : .04, { a: .5 }); saw(m, t, b * 4, .028, { f0: 900, f1: 2200, a: .4 }); }); if (maj) { choir(r + 24, t, b * 4, .07, { a: .3 }); bow('h', c[1], t, b * 4, .14, { a: .3 }); }
      }
    },
    climb: {
      bpm: 60, n: 3, tape: .0003, cut: 10000, bar(k, t, b) {
        const j = k % 9; if (j < 8) { const [r, c] = CH.maj[j]; pno(r + 12, t, b * 3, .3); c.forEach((m, i) => pno(m, t + (.5 + i * .5) * b + hum(), b * 2, .17)); TH.maj[j].forEach(([s, d, m]) => { pno(m, t + s * b + hum(), d * b + .8, .36); if (k > 8) bow('c', m - 12, t + s * b, d * b, .17, { a: .14 }); }); bow('v', c[2], t, b * 3, .04, { a: 1 }); bow('v', c[0], t, b * 3, .04, { a: 1, pan: .4 }); }
      }
    },
    dawn: {
      bpm: 69, n: 3, tape: 0, cut: 14000, bar(k, t, b) {
        const j = k % 8, g = Math.min(1, .35 + k / 22 + X.i * .3), [r, c] = CH.maj[j]; pno(r, t, b * 3, .34 * g + .1); pno(r + 12, t, b * 3, .3); const ar = [c[0], c[1], c[2], c[0] + 12, c[2], c[1]]; ar.forEach((m, i) => pno(m, t + i * b / 2 + hum() * .5, b * 1.4, .2 + .08 * g));
        TH.maj[j].forEach(([s, d, m]) => { pno(m, t + s * b, d * b + .8, .5); if (k > 3) bow('v', m, t + s * b, d * b * 1.02, .12 + .1 * g, { a: .1 }); if (k > 11) { bow('v', m + 12, t + s * b, d * b, .07 * g, { a: .12, pan: .4 }); bow('h', m - 12, t + s * b, d * b, .13 * g, { a: .12, pan: -.3 }); } });
        bow('b', r + (r < 31 ? 12 : 0), t, b * 3.1, .2 * g + .05, { a: .3 }); if (k > 1) { const cm = [c[2], c[1], c[2], c[1], c[0], c[1], c[2], c[1]][j] - 12; bow('c', cm, t, b * 1.6, .2, { a: .25, pan: -.3 }); }
        c.forEach((m, i) => bow('v', m, t, b * 3.1, .05 * g, { a: .5, off: rnd(0, 1), pan: i * .4 - .4 })); if (k > 7) c.forEach(m => choir(m, t, b * 3, .022 * g, { a: .8 })); if (k > 11) boom(t, .3 * g, { f: 74 });
      }
    }
  };
  function tick() { if (!cue || ac.state !== 'running') return; const now = ac.currentTime; if (cue.t < now - 1) cue.t = now + .05; while (cue.t < now + .45) { cue.def.bar(cue.k++, cue.t, 60 / cue.def.bpm); cue.t += cue.def.n * 60 / cue.def.bpm; } }
  function play(name, fade = 2.5, i = 0) {
    if (!ac) return; if (cue?.name === name) { X.i = i; return; } stop(fade); if (!name) return; const def = CUES[name], g = ac.createGain(), t = ac.currentTime;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(1, t + Math.max(.05, fade * .6)); g.connect(dry); X.i = i; X.clear = 0; cue = { name, def, g, k: 0, t: t + (fade > 1 ? fade * .5 : .06) };
    tapeAmt.gain.setTargetAtTime(def.tape, t, 1); lp.frequency.setTargetAtTime(def.cut, t, 1);
  }
  function stop(fade = 2) { if (!cue) return; const g = cue.g, t = ac.currentTime; g.gain.cancelScheduledValues(t); g.gain.setValueAtTime(g.gain.value, t); g.gain.linearRampToValueAtTime(0, t + fade); setTimeout(() => g.disconnect(), fade * 1000 + 400); cue = null; }

  /* ---- the end of the song */
  let susp;
  function almost() { // the last two bars, and then the chord that wants to go home
    stop(2.4); const t = ac.currentTime + 2.2, b = .98; susp = ac.createGain(); susp.connect(dry);
    const o = { to: susp }; [['A4', 0], ['D5', 1], ['C#5', 2], ['E5', 3.15]].forEach(([n, s]) => { pno(M(n), t + s * b, 4, .5, o); if (s > 2.9) pno(M(n) - 12, t + s * b, 4, .3, o); }); ['A1', 'A2', 'D4', 'F#4'].forEach(n => pno(M(n), t, 4, .3, o));
    ['A1', 'A2', 'G3', 'C#4'].forEach(n => pno(M(n), t + 3.15 * b, 7, .34, o)); ['G3', 'C#4', 'E4', 'A4', 'E5'].forEach((n, i) => bow('v', M(n), t + 3.1 * b, 90, .035, { ...o, a: 3, pan: i * .3 - .6 })); bow('b', M('A2'), t + 3.1 * b, 90, .13, { ...o, a: 3 });
    return 3.15 * b * 1000 + 2200 + 1500;
  }
  function last() {
    const t = ac.currentTime + .03; if (susp) { susp.gain.setValueAtTime(1, t); susp.gain.linearRampToValueAtTime(0, t + .5); }
    const o = { to: dry, r: 5 }; ['D2', 'A2', 'D3', 'F#3', 'A3', 'D4', 'F#4', 'A4', 'D5', 'D6'].forEach((n, i) => samp('q', M(n), t + i * .012, 8, .62, { ...o, r: 1 })); pno(M('D5'), t, 9, .95, o);
    [['D4', .1], ['F#4', .1], ['A4', .1], ['D5', .16], ['F#5', .13], ['A5', .1], ['D6', .09]].forEach(([n, v], i) => bow('v', M(n), t, 9, v * .8, { ...o, v2: v * 1.25, a: .15, pan: i * .22 - .66 })); ['D3', 'A3'].forEach(n => bow('c', M(n), t, 9, .26, o)); ['D2', 'D3'].forEach(n => bow('b', M(n) - (n === 'D3' ? 12 : 0), t, 9, .24, o));
    ['D3', 'A3', 'D4', 'F#4'].forEach(n => bow('h', M(n), t, 6.4, .16, { ...o, v2: .26, a: .2 })); ['D4', 'F#4', 'A4', 'D5', 'F#5'].forEach(n => choir(M(n), t, 9, .06, { to: dry, a: .3, r: 5 })); boom(t, 1, { to: dry, d: 3 }); boom(t + .02, .6, { f: 60, to: dry, d: 3 });
    ['D5', 'F#5', 'A5', 'D6', 'F#6', 'A6', 'D7'].forEach((n, i) => box(M(n), t + .2 + i * .17, .07, { to: dry }));
    // afterwards the music box plays it once, all the way to the end
    const b = 1, t1 = t + 14.5; TH.maj.forEach((bar, j) => { bar.forEach(([s, d, m]) => box(m + 12, t1 + (j * 3 + s) * b, .06, { to: dry })); pno(CH.maj[j][0] + 12, t1 + j * 3 * b, 4, .16, { to: dry }); }); box(M('D6'), t1 + 24 * b, .1, { to: dry }); ['D3', 'A3', 'F#4', 'D5'].forEach((n, i) => pno(M(n), t1 + 24 * b + i * .05, 7, .24, { to: dry }));
  }

  /* ---- room sounds */
  const beds = {}, BED = { rain: ['highpass', 1500, .3, .11], rainroof: ['bandpass', 520, .5, .16], tap: ['bandpass', 2600, .8, .085], fridge: ['lowpass', 130, 2, .5], tv: ['bandpass', 3400, .4, .05], sea: ['lowpass', 620, .3, .3], wind: ['bandpass', 380, 1.6, .22], under: ['lowpass', 95, 1, .8] };
  function bed(name, v = 1, time = 1.5) { if (!ac) return; let x = beds[name]; if (!x) { if (!v) return; const [ty, f, q, a] = BED[name], s = noise(), b = ac.createBiquadFilter(), g = ac.createGain(); b.type = ty; b.frequency.value = f; b.Q.value = q; g.gain.value = 0; s.connect(b).connect(g).connect(sfx); if (name === 'sea' || name === 'wind') { const l = ac.createOscillator(), lg = ac.createGain(); l.frequency.value = name === 'sea' ? .11 : .17; lg.gain.value = f * .45; l.connect(lg).connect(b.frequency); l.start(); } s.start(); x = beds[name] = { g, a }; } x.g.gain.setTargetAtTime(v * x.a, ac.currentTime, time / 3); }
  const hush = (time = 1.5) => Object.keys(beds).forEach(n => bed(n, 0, time));
  const S = {
    step(v = 1) { const t = ac.currentTime; hiss(t, .13, .32 * v, 'lowpass', 260, 1); hiss(t + .02, .07, .05 * v, 'bandpass', 1500, 2); boom(t, .22 * v, { f: 78, d: .22, to: sfx }); },
    knock(v = 1) { const t = ac.currentTime; for (const k of [0, .19, .4]) { boom(t + k, .7 * v, { f: 150, d: .25, to: sfx }); hiss(t + k, .05, .3 * v, 'bandpass', 700, 2); } },
    creak(d = 2.2) { const t = ac.currentTime, s = ac.createOscillator(), b = ac.createBiquadFilter(), g = ac.createGain(); s.type = 'sawtooth'; b.type = 'bandpass'; b.frequency.value = 900; b.Q.value = 7; s.frequency.setValueAtTime(38, t); for (let i = 1; i < 12; i++) s.frequency.linearRampToValueAtTime(rnd(28, 95), t + d * i / 12); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.12, t + .3); g.gain.linearRampToValueAtTime(.05, t + d * .7); g.gain.linearRampToValueAtTime(0, t + d); s.connect(b).connect(g).connect(sfx); s.start(); s.stop(t + d); },
    slam() { const t = ac.currentTime; boom(t, 1.2, { f: 120, d: .9, to: sfx }); hiss(t, .4, .6, 'lowpass', 900, .5); },
    drip() { const t = ac.currentTime, s = ac.createOscillator(), g = ac.createGain(); const f = rnd(700, 1300); s.frequency.setValueAtTime(f, t); s.frequency.exponentialRampToValueAtTime(f * 2.1, t + .07); g.gain.setValueAtTime(.09, t); g.gain.exponentialRampToValueAtTime(1e-4, t + .16); s.connect(g).connect(sfx); s.start(); s.stop(t + .2); },
    buzz() { const t = ac.currentTime; for (const k of [0, .55]) { const s = ac.createOscillator(), g = ac.createGain(), f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 420; s.type = 'square'; s.frequency.value = 74; g.gain.setValueAtTime(.16, t + k); g.gain.setValueAtTime(0, t + k + .38); s.connect(f).connect(g).connect(sfx); s.start(t + k); s.stop(t + k + .4); } },
    plate() { const t = ac.currentTime; for (const f of [2100, 3320, 4710]) { const s = ac.createOscillator(), g = ac.createGain(); s.frequency.value = f * rnd(.97, 1.03); g.gain.setValueAtTime(.028, t); g.gain.exponentialRampToValueAtTime(1e-4, t + .35); s.connect(g).connect(sfx); s.start(); s.stop(t + .4); } },
    crack() { const t = ac.currentTime; hiss(t, .5, .5, 'highpass', 2600, .5); for (let i = 0; i < 7; i++) hiss(t + rnd(0, .5), .06, .22, 'bandpass', rnd(2500, 7000), 5); boom(t, .6, { f: 90, to: sfx }); },
    off() { const t = ac.currentTime; hiss(t, .03, .4, 'bandpass', 1900, 2); boom(t, .5, { f: 50, d: 1, to: sfx }); },
    whisper() { const t = ac.currentTime; for (let i = 0; i < 9; i++) hiss(t + i * .13 + rnd(0, .05), .14, .07, 'bandpass', rnd(1600, 4200), 4, sfx, .03); },
    thunder() { const t = ac.currentTime; hiss(t, 4.5, .55, 'lowpass', 190, .6, sfx, .12, 60); hiss(t + .3, 2, .2, 'lowpass', 600, .5, sfx, .2, 120); },
    bird() { const t = ac.currentTime, b = rnd(2600, 4200), p = ac.createStereoPanner(); p.pan.value = rnd(-.9, .9); p.connect(sfx); for (let i = 0; i < 2 + Math.random() * 4; i++) { const s = ac.createOscillator(), g = ac.createGain(), q = t + i * rnd(.1, .17); s.frequency.setValueAtTime(b * rnd(.85, 1.15), q); s.frequency.exponentialRampToValueAtTime(b * rnd(.8, 1.4), q + .07); g.gain.setValueAtTime(0, q); g.gain.linearRampToValueAtTime(.022, q + .015); g.gain.linearRampToValueAtTime(0, q + .09); s.connect(g).connect(p); s.start(q); s.stop(q + .1); } },
    glitch() { const t = ac.currentTime; for (let i = 0; i < 5; i++) hiss(t + i * .04, .035, .2, 'bandpass', rnd(300, 5000), 1); }
  };
  // breathing in: a rising roar that can be let go at any point
  let br; function breathIn() { if (!ac) return; const t = ac.currentTime, g = ac.createGain(), s = noise(), b = ac.createBiquadFilter(); b.type = 'bandpass'; b.Q.value = 1.4; b.frequency.setValueAtTime(260, t); b.frequency.exponentialRampToValueAtTime(2600, t + 4.5); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.4, t + 4.5); s.connect(b).connect(g).connect(sfx); s.start(); const o = ac.createOscillator(), og = ac.createGain(); o.type = 'sawtooth'; o.frequency.setValueAtTime(36.7, t); o.frequency.linearRampToValueAtTime(73.4, t + 4.5); og.gain.setValueAtTime(0, t); og.gain.linearRampToValueAtTime(.12, t + 4.5); const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 300; o.connect(f).connect(og).connect(sfx); o.start(); br = () => { const n = ac.currentTime; for (const a of [g, og]) { a.gain.cancelScheduledValues(n); a.gain.setValueAtTime(a.gain.value, n); a.gain.linearRampToValueAtTime(0, n + .08); } s.stop(n + .2); o.stop(n + .2); br = null; }; }
  function breathCancel() { br?.(); }
  function breathOut(n) { br?.(); const t = ac.currentTime; hiss(t, 2.2 + n, .5 + n * .1, 'bandpass', 1500, .5, sfx, .03, 240); hiss(t, 1.6 + n, .5, 'lowpass', 400, .5, sfx, .02, 60); boom(t, 1.1, { f: 110 + n * 14, d: 2.4, to: sfx }); boom(t + .03, .9, { f: 60, d: 3, to: sfx }); ['D3', 'Eb3', 'A3', 'D4', n > 2 ? 'F#4' : 'F4', 'A4'].forEach(m => choir(M(m), t, 1.4 + n * .5, .06 + n * .012, { a: .05, r: 2.5, to: sfx })); if (n > 1) S.crack(); }

  let bl = 0; function blip(who, chr) { if (!ac || muted || /[\s.,'"?!—]/.test(chr)) return; if (who !== 'kid' && bl++ % 2) return; const t = ac.currentTime, s = ac.createOscillator(), g = ac.createGain(), f = ac.createBiquadFilter(), base = who === 'kid' ? 430 : who === 'it' ? 74 : 118; s.type = who === 'kid' ? 'triangle' : 'square'; s.frequency.value = base * (1 + (chr.charCodeAt(0) % 7 - 3) * .025); f.type = 'lowpass'; f.frequency.value = who === 'kid' ? 2400 : 640; g.gain.setValueAtTime(who === 'kid' ? .05 : .06, t); g.gain.exponentialRampToValueAtTime(1e-4, t + (who === 'it' ? .13 : .06)); s.connect(f).connect(g).connect(sfx); s.start(); s.stop(t + .14); }
  // nothing here may throw if sound is unavailable
  const safe = f => (...a) => { if (!ac) return; try { return f(...a); } catch (e) { console.warn('sound', e); } };
  return {
    start, play: safe(play), stop: safe(stop), set: (k, v) => { X[k] = v; }, almost: () => { const r = safe(almost)(); return r || 1500; }, last: safe(last), bed: safe(bed), hush: safe(hush), s: Object.fromEntries(Object.entries(S).map(([k, f]) => [k, safe(f)])),
    breathIn: safe(breathIn), breathCancel: safe(breathCancel), breathOut: safe(breathOut), blip: safe(blip), progress: f => { onProg = f; f(loaded / total); },
    mute(m) { muted = m; if (ac) out.gain.setTargetAtTime(m ? 0 : level, ac.currentTime, .1); }, suspend(p) { if (ac) p ? ac.suspend() : ac.resume(); }, _: { get ac() { return ac; }, get master() { return master; }, CUES, bank, get cue() { return cue; } }
  };
})();
