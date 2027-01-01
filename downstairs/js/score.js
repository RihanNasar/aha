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
  // recorded sounds (all CC0, see CREDITS.md). FX has to be there before the door opens; LATE can follow while you read.
  const FX = 'knock1 knock2 knock3 pound1 pound2 heart1 heart2 creak1 creak2 creak3 floor1 floor2 floor3 floor4 slam step1 step2 step3 step4 step5 step6 above1 above2 above3 above4 whisper1 whisper2 whisper3 whisper4 sub hit rain rainroof thunder1 d_voice'.split(' ');
  const LATE = 'd_terror d_bowed d_under thunder2 crack drip1 drip2 drip3 rise bowed scratch water buzz inhale ghost fridge tap wind sea'.split(' ');
  const raw = {}, bank = {}, rec = {};
  let master, ac, out, dry, wet, mus, rv, sfx, tapeAmt, lp, level = 1, muted = false, cue = null, X = { i: 0, clear: 0 }, loaded = 0, total = 0;

  /* ---- loading: bytes at page load, decoding after the first click */
  const all = [...FX.map(n => 'fx/' + n), ...Object.entries(SET).flatMap(([k, s]) => s.split(' ').map(n => 'snd/' + k + n))]; total = all.length;
  const queue = [...all], load = async f => { for (let k = 0; k < 3; k++) { try { const r = await fetch(f + '.mp3'); if (r.ok) { raw[f] = await r.arrayBuffer(); return; } } catch { } await new Promise(r => setTimeout(r, 300 * (k + 1))); } };
  const fetched = Promise.all(Array.from({ length: 8 }, async () => { while (queue.length) { await load(queue.shift()); loaded++; Score_progress(); } }));
  const late = fetched.then(() => { const q = LATE.map(n => 'fx/' + n); return Promise.all(Array.from({ length: 5 }, async () => { while (q.length) { const f = q.shift(); await load(f); if (ac) await decode(f); } })); });
  async function decode(f) { const b = raw[f]; if (!b) return; delete raw[f]; try { const buf = await ac.decodeAudioData(b), n = f.split('/')[1]; if (f[0] === 'f') rec[n] = buf; else bank[n] = { m: M(n.slice(1)), fix: FIX[n] || 0, buf }; } catch { } }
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
    mus = ac.createGain(); dry.connect(d).connect(lp).connect(mus).connect(out); // mus dips when something in the house wants to be heard
    // a long stone room
    const len = ac.sampleRate * 5.2, ir = ac.createBuffer(2, len, ac.sampleRate);
    for (let c = 0; c < 2; c++) { const a = ir.getChannelData(c); let y = 0; for (let i = 0; i < len; i++) { const t = i / len, k = .12 + .7 * (1 - t) ** 2; y += k * ((Math.random() * 2 - 1) - y); a[i] = y * (1 - t) ** 2.6 * Math.min(1, i / 900); } }
    const cv = ac.createConvolver(); cv.buffer = ir; wet = ac.createGain(); wet.gain.value = .72; mus.connect(wet); rv = ac.createBiquadFilter(); rv.type = 'highpass'; rv.frequency.value = 170; rv.connect(cv); wet.connect(rv); // no mud in the reverb, so the low notes stay clear
    const wg = ac.createGain(); wg.gain.value = .5; cv.connect(wg).connect(out);
    sfx = ac.createGain(); sfx.connect(out); const sw = ac.createGain(); sw.gain.value = .3; sfx.connect(sw).connect(rv);
    setInterval(tick, 110);
    await fetched;
    await Promise.all(Object.keys(raw).map(decode)); late.then(() => Promise.all(Object.keys(raw).map(decode)));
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
  function sing(m, t, d, v, o = {}) { // a child, humming with their mouth shut
    const s = ac.createOscillator(), u = ac.createOscillator(), ug = ac.createGain(), l = ac.createOscillator(), lg = ac.createGain(), f = ac.createBiquadFilter(), g = ac.createGain(), e = t + d + .5; s.type = 'triangle'; u.type = 'sawtooth'; ug.gain.value = .16; f.type = 'lowpass'; f.frequency.value = 1100; f.Q.value = 2; l.frequency.value = rnd(4.8, 5.5); lg.gain.setValueAtTime(0, t); lg.gain.linearRampToValueAtTime(14, t + d * .7);
    for (const x of [s, u]) { x.frequency.setValueAtTime(hz(m) * .975, t); x.frequency.exponentialRampToValueAtTime(hz(m), t + .09); lg.connect(x.detune); x.start(t); x.stop(e); } l.connect(lg); l.start(t); l.stop(e); env(g, t, .09, d, .3, v, v * .7); s.connect(f); u.connect(ug).connect(f); f.connect(g).connect(o.to || cue?.g || dry); hiss(t, Math.min(d, .5), v * .06, 'bandpass', 2300, 1, g, .05);
  }
  function box(m, t, v, o = {}) { // music box
    for (const [r, a, d] of [[1, 1, 2.2], [2.76, .28, .7], [5.4, .13, .28], [.5, .1, 1]]) { const s = ac.createOscillator(), g = ac.createGain(); s.frequency.value = hz(m) * r; s.detune.value = o.det || 0; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v * a, t + .003); g.gain.exponentialRampToValueAtTime(1e-4, t + d); s.connect(g).connect(o.to || cue?.g || dry); s.start(t); s.stop(t + d + .05); }
  }
  function boom(t, v, o = {}) {
    const s = ac.createOscillator(), g = ac.createGain(); s.frequency.setValueAtTime(o.f || 92, t); s.frequency.exponentialRampToValueAtTime((o.f || 92) * .36, t + .5); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(1e-4, t + (o.d || 1.5)); s.connect(g).connect(o.to || cue?.g || dry); s.start(t); s.stop(t + 2);
    hiss(t, .16, v * .3, 'lowpass', 420, .7, o.to || cue?.g || dry);
  }
  /* ---- recordings. far: through walls. pos: somewhere around your head. to: into the music instead of the room */
  const one = (n, c) => n + (1 + Math.floor(Math.random() * c));
  function fx(n, o = {}) {
    const b = rec[n]; if (!b) return false; const t = Math.max(o.t || 0, ac.currentTime), s = ac.createBufferSource(), g = ac.createGain(), rate = o.rate || 1, v = o.v ?? 1; s.buffer = b; s.playbackRate.value = rate; let x = s;
    const cut = o.lp || (o.far ? 620 : 0); if (cut) { const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = cut; f.Q.value = .5; x = x.connect(f); }
    const len = Math.min(o.d || 1e3, b.duration / rate); g.gain.setValueAtTime(o.a ? 0 : v, t); if (o.a) g.gain.linearRampToValueAtTime(v, t + o.a); if (o.d) { g.gain.setValueAtTime(v, t + Math.max(o.a || 0, len - (o.r ?? .5))); g.gain.linearRampToValueAtTime(0, t + len); } x = x.connect(g);
    if (o.pos) { const p = ac.createPanner(); p.panningModel = 'HRTF'; p.distanceModel = 'linear'; p.rolloffFactor = 0; [p.positionX.value, p.positionY.value, p.positionZ.value] = o.pos; x = x.connect(p); } else if (o.pan) { const p = ac.createStereoPanner(); p.pan.value = o.pan; x = x.connect(p); }
    if (o.to) x.connect(o.to); else { const d = ac.createGain(), w = ac.createGain(); d.gain.value = o.far ? .75 : 1; w.gain.value = o.rev ?? (o.far ? .8 : .12); x.connect(d).connect(sfx); x.connect(w).connect(rv); }
    s.start(t, o.off || 0); s.stop(t + len + .1); return true;
  }
  function loop(n, to, rate = 1) { const b = rec[n]; if (!b) return null; const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = b; s.loop = true; s.loopStart = .12; s.loopEnd = .12 + Math.round(b.duration - .3); s.playbackRate.value = rate; g.gain.value = 0; s.connect(g).connect(to); s.start(ac.currentTime, .12 + Math.random() * (s.loopEnd - 1)); return { s, g }; }
  function duck(to = .3, hold = 1.5, back = 1.8) { const t = ac.currentTime, p = mus.gain; p.cancelScheduledValues(t); p.setTargetAtTime(to, t, .05); p.setTargetAtTime(1, t + hold, back / 3); }
  /* ---- the frightening half of the orchestra */
  const G = () => cue?.g || dry;
  function heart(t, gap, v, rate = 1) { if (!fx('heart1', { t, v, rate, to: G() })) { boom(t, v * .7, { f: 62 }); boom(t + gap, v * .4, { f: 56 }); return; } fx('heart2', { t: t + gap, v: v * .75, rate, to: G() }); boom(t, v * .3, { f: 66, d: .5 }); }
  function trem(k, m, t, d, v, o = {}) { const g = ac.createGain(), l = ac.createOscillator(), a = ac.createGain(); g.gain.value = .55; l.type = 'triangle'; l.frequency.setValueAtTime(o.hz || 9, t); l.frequency.linearRampToValueAtTime(o.hz2 || o.hz || 11, t + d); a.gain.value = .45; l.connect(a).connect(g.gain); l.start(t); l.stop(t + d + 2); g.connect(o.to || G()); bow(k, m, t, d, v, { a: d * .6, r: .5, ...o, to: g }); }
  function slide(k, m, m2, t, d, v, o = {}) { // a string that won't stay on its note
    const b = pick(k, m); if (!b) return; d = Math.min(d, 5.5); const s = ac.createBufferSource(), g = ac.createGain(), p = ac.createStereoPanner(), rt = x => 2 ** ((x - b.m) / 12 + b.fix / 1200); s.buffer = b.buf; s.playbackRate.setValueAtTime(rt(m), t); s.playbackRate.setValueAtTime(rt(m), t + d * .25); s.playbackRate.exponentialRampToValueAtTime(rt(m2), t + d); p.pan.value = o.pan || 0; env(g, t, d * .5, d, .4, v * .5, v); s.connect(g).connect(p).connect(G()); s.start(t); s.stop(t + d + .5);
  }
  function chop(ms, t, e, v, o = {}) { ms.forEach((m, i) => { if (m == null) return; const w = i % 4 ? .72 : 1; samp('c', M(m), t + i * e + hum() * .4, e * .55, v * w, { a: .012, r: .09, pan: -.15, ...o }); samp('b', M(m) - (M(m) > 43 ? 12 : 0), t + i * e, e * .6, v * .7 * w, { a: .012, r: .1, pan: .15, ...o }); }); } // short, hard, low strings
  function drum(t, v) { boom(t, v * .75, { f: 86, d: 1.1 }); fx(one('pound', 2), { t, v: v * .8, rate: rnd(.96, 1.04), to: G() }); }
  function strike(t, v, rate = 1) { fx('hit', { t, v, rate, to: G() }); fx('sub', { t, v: v * .8, to: G() }); }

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
  const NAME = m => ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'][m % 12] + (Math.floor(m / 12) - 1);

  // drone: [recording, level, how much more as X.i rises, speed]. haunt: what else might happen, and how often in seconds
  const CUES = {
    rain: {
      bpm: 60, n: 3, tape: .002, cut: 7500, drone: [['d_voice', .24, 0]], haunt: { gap: [13, 22], list: ['bowed'] }, bar(k, t, b) {
        const j = k % 11; if (k % 4 === 0) { saw(M('D1'), t, b * 11, .05, { f0: 140, f1: 340 }); bow('b', M('D2'), t, b * 10, .15, { a: 2 }); pno(M('D2') - 12, t, 6, .5); }
        if (j < 8) TH.min[j].forEach(([s, d, m]) => box(m + 12, t + s * b, .1)); if (k > 3 && k % 4 === 2) bow('c', M(k % 8 === 2 ? 'Eb2' : 'C#2'), t, b * 5, .13, { a: 1.6 }); if (j === 8) { strike(t, .3); slide('v', M('D6'), M('Eb6'), t, 5, .035); trem('v', M('A5'), t, b * 7, .03, { pan: .5 }); }
      }
    },
    hall: {
      bpm: 58, n: 4, tape: .001, cut: 9000, drone: [['d_terror', .15, .22], ['d_voice', .16, .1]], haunt: { gap: [9, 16], list: ['above', 'floor'] }, bar(k, t, b) {
        const j = k % 6, i = X.i; if (j % 2 === 0) { const r = M(['D2', 'Bb1', 'G1'][j / 2]); pno(r, t, b * 7, .55); pno(r - (r > 33 ? 12 : 0), t, b * 7, .4); bow('b', r, t, b * 7.5, .2, { a: 1.8 }); bow('c', r + 13, t + b * 2, b * 5, .06 + i * .08, { a: 2 }); }
        if (j === 1) TH.min[0].forEach(([s, d, m]) => pno(m, t + s * b * 1.1 + hum(), 2, .34)); if (j === 3) pno(M('F5'), t + b, 3, .3); if (j === 4) [['E5', 0], ['D5', 2]].forEach(([n, s]) => pno(M(n), t + s * b, 3, .28));
        if (j === 5) { slide('v', M('C6'), M('C#6'), t, b * 4, .035); trem('v', M('G5'), t, b * 4, .03, { pan: -.5 }); } if (k % 12 === 6) strike(t, .28);
      }
    },
    stairs: { // the bass goes down a step every bar, and so do you
      bpm: 60, n: 4, tape: .0008, cut: 9500, drone: [['d_terror', .2, .2], ['d_under', .1, .3]], haunt: { gap: [5, 9], list: ['follow', 'floor', 'follow', 'above'] }, bar(k, t, b) {
        const i = X.i, r = M('D2') - k % 8; bow('b', r + (r < 31 ? 12 : 0), t, b * 4.2, .24, { a: .5 }); pno(r - (r > 33 ? 12 : 0), t, b * 4, .5); heart(t, .28, .5 + i * .35); heart(t + 2 * b, .28, .45 + i * .35); if (i > .6) { heart(t + b, .28, .4); heart(t + 3 * b, .28, .4); }
        const n = k % 8, a = NAME(r), e = NAME(r + 1); chop([a, null, a, a, e, null, a, i > .4 ? e : null], t, b / 2, .1 + i * .15);
        if (k % 4 === 1) TH.min[0].concat(i > .7 ? TH.min[1] : []).forEach(([s, d, m], q) => box(m + 12, t + (s + (q > 2 ? 3 : 0)) * b * .9, .06, { det: -12 })); [['A5', 'Bb5'], ['G#5', 'A5']][k % 2].forEach((m, q) => trem('v', M(m) - (n >> 1), t, b * 4, .02 + i * .04, { pan: q - .5 })); if (n === 7) slide('v', M('D5'), M('D6'), t, b * 4, .04 + i * .04); if (k && n === 0) strike(t, .3 + i * .2);
      }
    },
    kitchen: {
      bpm: 60, n: 3, tape: .0034, cut: 7000, drone: [['d_bowed', .1, .32], ['d_voice', .12, .1]], haunt: { gap: [11, 19], list: ['floor', 'above', 'water', 'creak'] }, bar(k, t, b) {
        const j = k % 10, i = X.i; if (j < 8) { TH.min[j].forEach(([s, d, m]) => box(m + 12, t + s * b, .085, { det: k > 9 ? rnd(-28, 12) : -8 })); if (k > 3) CH.min[j][1].forEach((m, q) => pno(m, t + (q ? 1 : 0) * b + q * .02, 1.4, .18)); if (k > 3) { pno(CH.min[j][0], t, b * 2.6, .42); bow('b', CH.min[j][0] + (CH.min[j][0] < 31 ? 12 : 0), t, b * 2.8, .12 + i * .12, { a: .4 }); } }
        if (k % 5 === 2) trem('v', M('E6'), t, b * 13, .022 + i * .045, { a: 4 }); if (k % 5 === 4) { trem('v', M('Eb6'), t, b * 9, .02 + i * .05, { a: 3, pan: .5 }); bow('c', M('D2'), t, b * 8, .2, { a: 1.2 }); bow('c', M('Eb2'), t + b * 2, b * 6, .08 + i * .14, { a: 2 }); } if (i > .5) { if (k % 2) slide('v', M('A5'), M('Bb5'), t, b * 3, .04, { pan: -.4 }); } if (j === 9) strike(t, .22 + i * .15);
      }
    },
    door: { // your own heart, getting faster the longer you stand here
      bpm: 58, n: 4, tape: .0008, cut: 8500, drone: [['d_under', .22, .45], ['d_terror', .06, .36]], haunt: { gap: [8, 14], when: () => X.i > 0, list: ['heavy', 'floor', 'heavy', 'scratch'] }, bar(k, t, b) {
        const i = X.i, n = i > .45 ? 4 : 2; for (let q = 0; q < n; q++) heart(t + q * 4 / n * b, .27, (q % 2 ? .6 : .75) + i * .3);
        if (k % 2 === 0) { bow('b', M('D2'), t, b * 7.6, .26, { a: 1.2 }); bow('c', M(k % 4 ? 'Eb2' : 'D2'), t + b, b * 6, .14 + i * .2, { a: 1.6 }); saw(M('D1'), t, b * 7, .09, { f0: 90, f1: 190 + i * 420 }); if (i > 0) pno(M('D2') - 12, t, b * 7, .45 + i * .2); }
        if (i > .3) chop(['D2', 'D2', null, 'D2', 'Eb2', null, 'D2', 'C#2'], t, b / 2, .1 + i * .22);
        if (k % 4 === 3) { bow('h', M('A2'), t, b * 3, .13 + i * .2, { a: 1.2 }); bow('h', M('Bb2'), t + b * 2, b * 2, .13 + i * .22, { a: .8 }); bow('h', M('E2'), t + b * 2, b * 2, .1 + i * .18, { a: .8 }); if (i > 0) slide('v', M('Ab5'), M('A5') + 3 * (i > .4), t, b * 4, .02 + i * .05); } if (i > .4) ['Ab5', 'G5', 'D5'].forEach((m, q) => trem('v', M(m), t, b * 4, .02 + .04 * i, { pan: q * .5 - .5 })); if (i > 0 && k % 8 === 0) strike(t, .25 + i * .35);
      }
    },
    dream: {
      bpm: 54, n: 3, tape: .0028, cut: 8500, drone: [['d_bowed', .1, .26], ['d_terror', .05, .3]], haunt: { gap: [8, 14], when: () => X.i !== .1, list: ['ghost', 'scratch', 'bowed', 'water'] }, bar(k, t, b) {
        const j = k % 9, i = X.i; if (j < 8) { const [r, c] = CH.min[j]; pno(r + 12, t, b * 3, .36); pno(r, t, b * 3, .42); bow('b', r + (r < 31 ? 12 : 0), t, b * 3.1, .13 + i * .1, { a: .6 }); c.forEach((m, q) => pno(m, t + (1 + q * .5) * b + hum(), b * 1.6, .2)); if (k > 1) TH.min[j].forEach(([s, d, m]) => pno(m, t + s * b + hum(), d * b + .6, .44)); if (k > 6) bow('c', c[0], t, b * 3, .2, { a: .6 }); }
        if (i > .4) { heart(t, .27, .5 + i * .4); heart(t + 1.5 * b, .27, .45 + i * .4); trem('v', M('F6') + (k % 2), t, b * 3, .02 + .05 * i, { a: .8 }); trem('v', M('B5'), t, b * 3, .015 + .035 * i, { a: .8, pan: -.6 }); bow('c', M(k % 2 ? 'Eb2' : 'D2'), t, b * 3, .24 * i, { a: .5 }); if (k % 4 === 0) { strike(t, .5 * i); slide('v', M('Eb5'), M('Ab5'), t, b * 3, .07 * i, { pan: .5 }); } }
      }
    },
    bed: {
      bpm: 56, n: 4, tape: .0008, cut: 10000, drone: [['d_voice', .1, .1]], bar(k, t, b) {
        const c4 = ch(['D2 D4 F4 A4', 'Bb1 D4 F4 Bb4', 'G1 D4 G4 Bb4', 'A1 C#4 E4 A4'])[k % 4]; pno(c4[0], t, b * 4, .48); pno(c4[0] + 12, t, b * 4, .28); bow('b', c4[0] + (c4[0] < 31 ? 12 : 0), t, b * 4.1, .14, { a: .8 }); c4[1].forEach((m, i) => { pno(m, t + (1 + i) * b + hum(), b * 2, .25); });
        if (k > 1) { const L = seq([[[0, 2, 'E5'], [2, 2, 'D5']], [[0, 1, 'D5'], [1, 3, 'F5']], [[0, 2, 'A5'], [2, 2, 'G5']], [[0, 2, 'F5'], [2, 2, 'E5']]])[k % 4], vc = k % 8 < 4; L.forEach(([s, d, m]) => { bow(vc ? 'c' : 'v', vc ? m - 12 : m, t + s * b, d * b, .24, { a: .2, pan: -.2 }); if (k > 9) bow('v', vc ? m : m + 12, t + s * b, d * b, .08, { a: .25, pan: .4 }); }); } if (k > 5) c4[1].forEach(m => bow('v', m, t, b * 4, .055, { a: 1.4, off: rnd(.2, 1), pan: .4 }));
      }
    },
    mirror: { // a cluster of wrong notes; each thing the player owns takes one away
      bpm: 54, n: 4, tape: .0006, cut: 11000, drone: [['d_bowed', .04, .32], ['d_under', .1, .2]], haunt: { gap: [7, 12], when: () => X.clear < 5, list: ['whisper', 'bowed', 'water', 'whisper', 'ghost'] }, bar(k, t, b) {
        const w = 1 - X.clear / 6; heart(t, .3, .7); heart(t + 2 * b, .3, .55 * w + .15); const bad = ['Eb5', 'E5', 'Bb5', 'B5', 'F#6', 'G6'], good = ['D4', 'A4', 'D5', 'F#5', 'A5', 'D6'];
        for (let i = 0; i < 6; i++) { const ok = i < X.clear, o = { a: 1, off: rnd(0, .8), pan: (i - 2.5) / 3 }; ok ? bow('v', M(good[i]), t, b * 4.3, .075, o) : trem('v', M(bad[i]), t, b * 4.2, .045, { ...o, hz: 7 + i }); } bow('b', M('D2'), t, b * 4.2, .24, { a: .8 }); if (X.clear > 2) bow('c', M('A2'), t, b * 4, .2, { a: 1 }); else { bow('c', M('Eb2'), t, b * 4, .16, { a: 1 }); if (k % 2) slide('v', M('G5'), M('C#6'), t, b * 4, .05); if (k % 6 === 0) strike(t, .35); }
      }
    },
    cellar: {
      bpm: 50, n: 3, tape: .0005, cut: 11000, drone: [['d_voice', .24, -.18], ['d_terror', .13, -.13]], haunt: { gap: [10, 17], when: () => X.i < .25, list: ['ghost', 'water', 'above'] }, bar(k, t, b) {
        const j = k % 9, i = X.i; if (j < 8) { const [r, c] = CH.min[j]; TH.min[j].forEach(([s, d, m]) => pno(m, t + s * b + hum(), d * b + 1, .44 + i * .22)); if (i < .25 && j % 4 === 0) pno(r, t, b * 6, .45); if (k > 3 || i > .1) { pno(r + 12, t, b * 3, .3 + i * .2); if (i > .2) pno(r, t, b * 3, .28 + i * .25); }
          if (i > .3) { bow('c', c[1] - 12, t, b * 3, .2 + i * .18, { a: .5 }); bow('b', r + (r < 34 ? 12 : 0), t, b * 3, .24, { a: .5 }); } if (i > .55) c.forEach((m, q) => bow('v', m, t, b * 3.1, .06 + i * .07, { a: .6, pan: q * .4 - .4 })); if (i > .8) { TH.min[j].forEach(([s, d, m]) => bow('v', m + 12, t + s * b, d * b, .15, { a: .1 })); boom(t, .4, { f: 66 }); } }
      }
    },
    held: { bpm: 66, n: 4, tape: .0004, cut: 12000, drone: [['d_terror', .3, .25], ['d_under', .3, .3]], bar(k, t, b) {
        saw(M('D1'), t, b * 4.4, .12, { f0: 120, f1: 320 }); bow('b', M('D2'), t, b * 4.2, .26, { a: 1 }); for (let q = 0; q < (X.i > .3 ? 4 : 2); q++) heart(t + q * b * (X.i > .3 ? 1 : 2), .26, .7 + X.i * .3); if (k % 4 === 0) strike(t, .4);
        chop(['D2', null, 'D2', 'Eb2', 'D2', null, X.i > .5 ? 'F2' : null, 'Eb2'], t, b / 2, .16 + X.i * .16); ['D5', 'Eb5', 'A5'].forEach((n, i) => trem('v', M(n), t, b * 4, .035 + X.i * .05, { pan: i * .5 - .5 }));
      } },
    release: {
      bpm: 80, n: 4, tape: 0, cut: 14000, bar(k, t, b) {
        const s = X.i, maj = s >= 3, C = maj ? P4.maj : P4.min, L = maj ? P4.majL : P4.minL, [r, c] = C[k % C.length], ln = L[k % L.length], e = b / 2;
        drum(t, .8 + s * .08); if (k === 0) strike(t, .5 + s * .1, maj ? 1.06 : 1); if (s > 1) { drum(t + 1.5 * b, .45); drum(t + 2 * b, .7); drum(t + 3.5 * b, .5); } else drum(t + 2.5 * b, .5); if (maj) { drum(t + b, .4); drum(t + 3 * b, .6); if (k % 4 === 3) for (let i = 0; i < 8; i++) boom(t + 2 * b + i * b / 4, .14 + i * .045, { f: 110, d: .5 }); }
        bow('b', r + (r < 31 ? 12 : 0), t, b * 4.1, .3, { a: .08 }); samp('q', r, t, b * 4, .6, { r: 1.5 }); samp('q', r + 12, t, b * 4, .5, { r: 1.5 });
        for (let i = 0; i < 8; i++) { const m = c[[0, 1, 2, 1, 0, 1, 2, 1][i]]; samp('c', m - 12, t + i * e, e * .95, .17 + (i % 4 ? 0 : .07), { a: .03, r: .15, pan: -.3 }); if (s > 1) samp('v', m + 12, t + i * e, e * .95, .07 + s * .012, { a: .03, r: .14, off: .05, pan: .35 }); if (s > 1) samp(maj ? 'q' : 'p', m + (i % 2 ? 12 : 0), t + i * e, e * 2, .24, {}); }
        ln.forEach(([a, d, m]) => { bow('v', m, t + a * b, d * b * 1.02, .17 + s * .03, { a: .1, r: .35 }); bow('v', m - 12, t + a * b, d * b, .12, { a: .1, r: .35, off: .4, pan: .2 }); if (s > 1) bow('h', m - 12, t + a * b, d * b, .15 + s * .04, { a: .12, pan: -.2 }); if (maj) { bow('v', m + 12, t + a * b, d * b, .055, { a: .15, pan: -.4 }); samp('q', m, t + a * b, d * b, .5, {}); samp('q', m + 12, t + a * b, d * b, .36, {}); } });
        if (!maj) chop(Array(8).fill(0).map((_, i) => ['D2', 'Bb1', 'F2', 'C2'][k % 4]), t, e, .26 + s * .06); if (s > 1) c.forEach((m, i) => { choir(m + (i ? 0 : 12), t, b * 4, maj ? .062 : .04, { a: .5 }); saw(m, t, b * 4, .028, { f0: 900, f1: 2200, a: .4 }); }); if (maj) { choir(r + 24, t, b * 4, .07, { a: .3 }); bow('h', c[1], t, b * 4, .14, { a: .3 }); }
      }
    },
    waiting: { bpm: 54, n: 4, tape: .0006, cut: 6000, drone: [['d_under', .3, 0]], bar(k, t, b) { for (let q = 0; q < 4; q += 2) heart(t + q * b, .29, .75); bow('b', M('D2'), t, b * 4.3, .16, { a: 1 }); if (k % 2) trem('v', M('A5'), t, b * 4, .025); } },
    coat: { // it was only ever a child's coat
      bpm: 52, n: 3, tape: .0012, cut: 9000, drone: [['d_voice', .16, 0]], bar(k, t, b) {
        const j = k % 9; if (j === 8) return; const [r, c] = CH.min[j]; TH.min[j].forEach(([s, d, m]) => box(m + 12, t + s * b, .1, { det: -5 })); pno(r + 12, t, b * 3, .36); c.forEach((m, i) => pno(m, t + (1 + i * .5) * b + hum(), b * 2, .2)); bow('b', r + (r < 31 ? 12 : 0), t, b * 3.2, .13, { a: .6 });
        bow('c', c[1], t, b * 3.2, .16, { a: .5, pan: -.3 }); bow('c', c[0] - (c[0] > 55 ? 12 : 0), t, b * 3.2, .11, { a: .7, pan: .3 }); if (k > 3) bow('v', c[2], t, b * 3.2, .055, { a: .9 });
      }
    },
    humming: { // the last stairs. Somebody small is singing, and keeps stopping before the end
      bpm: 56, n: 3, tape: .0008, cut: 9500, drone: [['d_voice', .22, 0], ['d_under', .2, 0]], haunt: { gap: [6, 11], list: ['water', 'floor', 'follow'] }, bar(k, t, b) {
        const j = k % 9; if (j === 8) return; const [r, c] = CH.min[j]; TH.min[j].forEach(([s, d, m]) => sing(m, t + s * b + hum(), d * b * .96, .13)); bow('b', r + (r < 31 ? 12 : 0), t, b * 3.2, .2, { a: .6 }); pno(r, t, b * 3, .42); if (k % 2) bow('c', c[0] - 12, t, b * 6, .13, { a: 1.2 });
        c.forEach((m, i) => bow('v', m, t, b * 3.2, .03, { a: 1, pan: i * .5 - .5 })); if (k > 3 && j % 4 === 3) trem('v', M('Bb5'), t, b * 3, .03, { pan: .6 });
      }
    },
    after: { // the room, once it's empty
      bpm: 54, n: 4, tape: 0, cut: 11000, drone: [['d_voice', .1, 0]], bar(k, t, b) {
        const [r, c] = P4.maj[k % 8]; bow('b', r + (r < 31 ? 12 : 0), t, b * 4.3, .2, { a: 1 }); c.forEach((m, i) => { bow('v', m, t, b * 4.4, .085, { a: 1.2, off: rnd(0, .8), pan: i * .5 - .5 }); choir(m, t, b * 4, .02, { a: 1.4 }); }); bow('c', c[0] - 12, t, b * 4.3, .16, { a: .9 });
        pno(r + 12, t, b * 4, .36); P4.majL[k % 8].forEach(([s, d, m]) => pno(m, t + s * b + hum(), d * b + 1, .34));
      }
    },
    climb: { // X.i: how far up you've got, and how much of the orchestra has woken
      bpm: 63, n: 3, tape: .0002, cut: 12000, bar(k, t, b) {
        const j = k % 9, i = X.i; if (j === 8) return; const [r, c] = CH.maj[j]; pno(r, t, b * 3, .3 + i * .15); pno(r + 12, t, b * 3, .42); c.forEach((m, q) => { pno(m, t + (.5 + q * .5) * b + hum(), b * 2, .26); pno(m, t + (2 + q * .33) * b + hum(), b, .15); }); bow('b', r + (r < 31 ? 12 : 0), t, b * 3.1, .15 + i * .08, { a: .5 });
        TH.maj[j].forEach(([s, d, m]) => { pno(m, t + s * b + hum(), d * b + .8, .5); if (k > 3 || i > .2) bow('c', m - 12, t + s * b, d * b, .24, { a: .12, pan: -.25 }); if (i > .5) bow('v', m, t + s * b, d * b * 1.02, .13 + i * .05, { a: .1, pan: .25 }); if (i > .8) bow('h', m - 12, t + s * b, d * b, .12, { a: .12 }); });
        c.forEach((m, q) => bow('v', m, t, b * 3.2, .055 + i * .03, { a: .7, off: rnd(0, .8), pan: q * .5 - .5 }));
      }
    },
    emptyroom: { // it was only ever a room: one cello, no anger left in it
      bpm: 54, n: 4, tape: .0002, cut: 10500, drone: [['d_voice', .1, 0]], bar(k, t, b) {
        const [r, c] = ch(['B1 F#3 B3 D4', 'G1 G3 B3 D4', 'D2 F#3 A3 D4', 'A1 E3 A3 C#4', 'B1 F#3 B3 D4', 'E2 G3 B3 E4', 'G1 G3 B3 D4', 'D2 A3 D4 F#4'])[k % 8]; pno(r, t, b * 4, .45); pno(r + 12, t, b * 4, .3); c.forEach((m, i) => { pno(m, t + (1 + i) * b + hum(), b * 2, .27); bow('v', m + (m < 55 ? 12 : 0), t, b * 4.2, .045, { a: 1.3, off: rnd(0, .8), pan: i * .5 - .5 }); }); bow('b', r + (r < 31 ? 12 : 0), t, b * 4.2, .15, { a: .8 });
        seq([[[0, 2, 'F#4'], [2, 1, 'E4'], [3, 1, 'D4']], [[0, 3, 'D4'], [3, 1, 'B3']], [[0, 2, 'A3'], [2, 2, 'D4']], [[0, 3.6, 'E4']], [[0, 2, 'F#4'], [2, 1, 'A4'], [3, 1, 'F#4']], [[0, 3, 'G4'], [3, 1, 'E4']], [[0, 2, 'D4'], [2, 1, 'E4'], [3, 1, 'C#4']], [[0, 3.8, 'D4']]])[k % 8].forEach(([s, d, m]) => bow('c', m, t + s * b, d * b * 1.03, .3, { a: .16, r: .5 }));
      }
    },
    morning: { // sun in the kitchen, toast
      bpm: 92, n: 3, tape: 0, cut: 14000, bar(k, t, b) {
        const j = k % 8, [r, c] = CH.maj[j]; pno(r + 12, t, b * .9, .42); [1, 2].forEach(q => c.forEach(m => pno(m, t + q * b + hum() * .5, b * .7, .24, { r: .4 }))); samp('b', r + (r < 31 ? 12 : 0), t, b * .7, .24, { a: .02, r: .3 });
        TH.maj[j].forEach(([s, d, m]) => { box(m + 12, t + s * b, .09); pno(m, t + s * b, d * b, .4); if (k > 3) samp('v', m, t + s * b, d * b * .7, .12, { a: .03, r: .2, pan: .3 }); }); if (k > 7) [0, 1, 2].forEach(q => samp('v', c[q] + 12, t + (q + .5) * b, b * .4, .07, { a: .02, r: .15, pan: -.4 })); bow('c', c[0] - 12, t, b * 3, .13, { a: .3, pan: -.2 }); c.forEach(m => bow('v', m, t, b * 3.1, .03, { a: .5 }));
      }
    },
    letter: { // the tune gets its last note now, every time round
      bpm: 66, n: 3, tape: 0, cut: 12000, bar(k, t, b) {
        const j = k % 9; if (j === 8) { pno(M('D5'), t, b * 4, .5); box(M('D6'), t, .09); ['D2', 'A2', 'D3', 'F#3', 'A3'].forEach((n, i) => pno(M(n), t + i * .06, b * 4, .32)); ['D4', 'F#4', 'A4'].forEach((n, i) => bow('v', M(n), t, b * 3.4, .06, { a: .4, pan: i * .5 - .5 })); return; }
        const [r, c] = CH.maj[j]; pno(r + 12, t, b * 3, .38); c.forEach((m, i) => pno(m, t + (1 + i * .5) * b + hum(), b * 2, .23)); TH.maj[j].forEach(([s, d, m]) => { pno(m, t + s * b + hum(), d * b + .8, .44); if (k > 8) bow('c', m - 12, t + s * b, d * b, .17, { a: .15, pan: -.2 }); }); bow('b', r + (r < 31 ? 12 : 0), t, b * 3.1, .1, { a: .7 }); c.forEach((m, i) => bow('v', m, t, b * 3.2, .045, { a: .8, off: rnd(0, .8), pan: i * .5 - .5 }));
      }
    },
    dawn: {
      bpm: 69, n: 3, tape: 0, cut: 14000, bar(k, t, b) {
        const j = k % 9; if (j === 8) return; const g = Math.min(1, .35 + k / 22 + X.i * .3), [r, c] = CH.maj[j]; pno(r, t, b * 3, .34 * g + .1); pno(r + 12, t, b * 3, .3); const ar = [c[0], c[1], c[2], c[0] + 12, c[2], c[1]]; ar.forEach((m, i) => pno(m, t + i * b / 2 + hum() * .5, b * 1.4, .2 + .08 * g));
        TH.maj[j].forEach(([s, d, m]) => { pno(m, t + s * b, d * b + .8, .5); if (k > 3) bow('v', m, t + s * b, d * b * 1.02, .12 + .1 * g, { a: .1 }); if (k > 11) { bow('v', m + 12, t + s * b, d * b, .07 * g, { a: .12, pan: .4 }); bow('h', m - 12, t + s * b, d * b, .13 * g, { a: .12, pan: -.3 }); } });
        bow('b', r + (r < 31 ? 12 : 0), t, b * 3.1, .2 * g + .05, { a: .3 }); if (k > 1) { const cm = [c[2], c[1], c[2], c[1], c[0], c[1], c[2], c[1]][j] - 12; bow('c', cm, t, b * 1.6, .2, { a: .25, pan: -.3 }); }
        c.forEach((m, i) => bow('v', m, t, b * 3.1, .05 * g, { a: .5, off: rnd(0, 1), pan: i * .4 - .4 })); if (k > 7) c.forEach(m => choir(m, t, b * 3, .022 * g, { a: .8 })); if (k > 11) boom(t, .3 * g, { f: 74 });
      }
    }
  };
  let next = null; // a cue that should come in by itself, later
  function tick() {
    if (next && ac.state === 'running' && ac.currentTime > next.t) { const n = next; next = null; play(n.name, 4, n.i || 0); }
    if (!cue || ac.state !== 'running') return; const now = ac.currentTime;
    for (const [n, a, c, rate] of cue.def.drone || []) { const L = cue.loops[n] ||= loop(n, cue.g, rate); L?.g.gain.setTargetAtTime(Math.max(0, a + c * (cue.name === 'mirror' ? 1 - X.clear / 6 : X.i)), now, 1.2); }
    if (cue.def.haunt && now > cue.next) { const h = cue.def.haunt; if (cue.next) { const l = h.when && !h.when() ? null : h.list; if (l) { let n; do n = l[Math.floor(Math.random() * l.length)]; while (l.length > 1 && n === cue.was); cue.was = n; try { HAUNT[n](.6 + X.i * .4); } catch { } } } cue.next = now + rnd(...h.gap) / (1 + X.i * .5); }
    if (cue.t < now - 1) cue.t = now + .05; while (cue.t < now + .45) { cue.def.bar(cue.k++, cue.t, 60 / cue.def.bpm); cue.t += cue.def.n * 60 / cue.def.bpm; } }
  function play(name, fade = 2.5, i = 0) {
    if (!ac) return; next = null; if (cue?.name === name) { X.i = i; return; } stop(fade); if (!name) return; const def = CUES[name], g = ac.createGain(), t = ac.currentTime;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(1, t + Math.max(.05, fade * .6)); g.connect(dry); X.i = i; X.clear = 0; cue = { name, def, g, loops: {}, next: 0, k: 0, t: t + (fade > 1 ? fade * .5 : .06) };
    tapeAmt.gain.setTargetAtTime(def.tape, t, 1); lp.frequency.setTargetAtTime(def.cut, t, 1);
  }
  function stop(fade = 2) { next = null; if (!cue) return; const g = cue.g, L = Object.values(cue.loops), t = ac.currentTime; g.gain.cancelScheduledValues(t); g.gain.setValueAtTime(g.gain.value, t); g.gain.linearRampToValueAtTime(0, t + fade); setTimeout(() => { g.disconnect(); for (const l of L) try { l?.s.stop(); } catch { } }, fade * 1000 + 400); cue = null; }

  // silence, on purpose. If the player stays in it a long while, the next piece comes in on its own so it never feels broken
  function rest(fade, name, secs, i = 0) { stop(fade); if (name) next = { name, i, t: ac.currentTime + fade + secs }; }

  /* ---- the end of the song */
  let susp;
  function almost() { // the last two bars, and then the chord that wants to go home
    stop(2.4); const t = ac.currentTime + 2.2, b = .98; susp = ac.createGain(); susp.connect(dry);
    const o = { to: susp }; [['A4', 0], ['D5', 1], ['C#5', 2], ['E5', 3.15]].forEach(([n, s]) => { pno(M(n), t + s * b, 4, .5, o); if (s > 2.9) pno(M(n) - 12, t + s * b, 4, .3, o); }); ['A1', 'A2', 'D4', 'F#4'].forEach(n => pno(M(n), t, 4, .3, o));
    ['A1', 'A2', 'G3', 'C#4'].forEach(n => pno(M(n), t + 3.15 * b, 7, .34, o)); ['G3', 'C#4', 'E4', 'A4', 'E5'].forEach((n, i) => bow('v', M(n), t + 3.1 * b, 90, .035, { ...o, a: 3, pan: i * .3 - .6 })); bow('b', M('A2'), t + 3.1 * b, 90, .13, { ...o, a: 3 });
    return 3.15 * b * 1000 + 2200 + 1500;
  }
  function last() {
    const t0 = ac.currentTime + .005, t = t0 + (V.last === 'solo' ? .9 : 0); if (susp) { susp.gain.setValueAtTime(1, t0); susp.gain.linearRampToValueAtTime(0, t + .5); }
    const o = { to: dry, r: 5 }; ['D2', 'A2', 'D3', 'F#3', 'A3', 'D4', 'F#4', 'A4', 'D5', 'D6'].forEach((n, i) => samp('q', M(n), t + i * .012, 8, .62, { ...o, r: 1 })); pno(M('D5'), t0, 9, .95, o);
    [['D4', .1], ['F#4', .1], ['A4', .1], ['D5', .16], ['F#5', .13], ['A5', .1], ['D6', .09]].forEach(([n, v], i) => bow('v', M(n), t, 9, v * .8, { ...o, v2: v * 1.25, a: .15, pan: i * .22 - .66 })); ['D3', 'A3'].forEach(n => bow('c', M(n), t, 9, .26, o)); ['D2', 'D3'].forEach(n => bow('b', M(n) - (n === 'D3' ? 12 : 0), t, 9, .24, o));
    ['D3', 'A3', 'D4', 'F#4'].forEach(n => bow('h', M(n), t, 6.4, .16, { ...o, v2: .26, a: .2 })); ['D4', 'F#4', 'A4', 'D5', 'F#5'].forEach(n => choir(M(n), t, 9, .06, { to: dry, a: .3, r: 5 })); boom(t, 1, { to: dry, d: 3 }); fx('sub', { t, v: .8, to: dry }); boom(t + .02, .6, { f: 60, to: dry, d: 3 });
    ['D5', 'F#5', 'A5', 'D6', 'F#6', 'A6', 'D7'].forEach((n, i) => box(M(n), t + .2 + i * .17, .07, { to: dry }));
    // afterwards the music box plays it once, all the way to the end, and then the letter has its own music
    next = { name: 'letter', t: t + 15 + 24 + 3 };
    const b = 1, t1 = t + 15; TH.maj.forEach((bar, j) => { bar.forEach(([s, d, m]) => { box(m + 12, t1 + (j * 3 + s) * b, .12, { to: dry }); pno(m, t1 + (j * 3 + s) * b, d * b + .8, .26, { to: dry }); }); const [r, c] = CH.maj[j], u = t1 + j * 3 * b; pno(r + 12, u, 4, .36, { to: dry }); c.forEach((m, i) => { pno(m, u + (1 + i * .5) * b, 2.5, .2, { to: dry }); bow('v', m, u, 3.3, .07, { to: dry, a: .8, pan: i * .5 - .5 }); }); bow('c', c[0] - 12, u, 3.2, .15, { to: dry, a: .6 }); }); box(M('D6'), t1 + 24 * b, .1, { to: dry }); ['D3', 'A3', 'F#4', 'D5'].forEach((n, i) => pno(M(n), t1 + 24 * b + i * .05, 7, .24, { to: dry }));
  }

  /* ---- room sounds */
  const beds = {}, want = {}; setInterval(() => { if (ac) for (const n in want) bed(n, want[n], 2); }, 400);
  const BED = { rain: ['highpass', 1500, .3, .11], rainroof: ['bandpass', 520, .5, .16], tap: ['bandpass', 2600, .8, .085], fridge: ['lowpass', 130, 2, .5], tv: ['bandpass', 3400, .4, .05], sea: ['lowpass', 620, .3, .3], wind: ['bandpass', 380, 1.6, .22], under: ['lowpass', 95, 1, .8] };
  // recorded beds: [file, level]. Anything not loaded yet is remembered and starts when it arrives.
  const REC = { rain: ['rain', .5], rainroof: ['rainroof', .55], tap: ['tap', .2], fridge: ['fridge', .55], sea: ['sea', .55], wind: ['wind', .4], under: ['d_under', .7] };
  function bed(name, v = 1, time = 1.5) {
    if (!ac) return; let x = beds[name]; if (!x && REC[name]) { if (!v) { delete want[name]; return; } const L = loop(REC[name][0], sfx); if (!L) { want[name] = v; return; } delete want[name]; x = beds[name] = { g: L.g, a: REC[name][1] }; }
    if (!x) { if (!v) return; const [ty, f, q, a] = BED[name], s = noise(), b = ac.createBiquadFilter(), g = ac.createGain(); b.type = ty; b.frequency.value = f; b.Q.value = q; g.gain.value = 0; s.connect(b).connect(g).connect(sfx); if (name === 'sea' || name === 'wind') { const l = ac.createOscillator(), lg = ac.createGain(); l.frequency.value = name === 'sea' ? .11 : .17; lg.gain.value = f * .45; l.connect(lg).connect(b.frequency); l.start(); } s.start(); x = beds[name] = { g, a }; } x.g.gain.setTargetAtTime(v * x.a, ac.currentTime, time / 3); }
  const hush = (time = 1.5) => Object.keys({ ...beds, ...want }).forEach(n => bed(n, 0, time));
  const S = {
    step(v = 1) { const t = ac.currentTime; if (!fx(one('step', 6), { v: .85 * v, rate: rnd(.86, 1), pan: rnd(-.2, .2), rev: .2 })) { hiss(t, .13, .32 * v, 'lowpass', 260, 1); boom(t, .22 * v, { f: 78, d: .22, to: sfx }); } if (Math.random() < .16) fx(one('floor', 4), { v: .22 * v, rate: rnd(.85, 1.05), d: .9, r: .4, t: t + .05 }); },
    // three, slow, on heavy wood. Everything else gets out of the way
    knock(v = 1) { const t = ac.currentTime + .02; duck(.18, 1.7); [0, .42, .86].forEach((k, i) => { fx('knock' + (i + 1), { t: t + k, v: 1.15 * v, rate: .92, rev: .3 }); boom(t + k, .4 * v, { f: 105, d: .35, to: sfx }); }); },
    // and the same three from the other side: lower, slower, further in
    knockBack(v = 1) { const t = ac.currentTime + .02; duck(.06, 3.2, 3); [0, .74, 1.62].forEach((k, i) => { fx('pound' + (1 + i % 2), { t: t + k, v: 1.1 * v, rate: .8, far: 1, lp: 700, rev: .9 }); fx('knock' + (i + 1), { t: t + k, v: .8 * v, rate: .68, far: 1, lp: 1300, rev: .6 }); }); },
    creak(d = 2.2) { duck(.5, d * .7); fx(one('creak', 3), { v: .5, rate: .74, d: d + .8, r: .8, a: .08, rev: .3 }); fx(one('floor', 4), { v: .4, rate: .7, t: ac.currentTime + d * .3 }); },
    slam() { duck(.1, 1, 2.5); fx('slam', { v: 1.25, rate: .92, rev: .4 }); boom(ac.currentTime, .8, { f: 100, d: .9, to: sfx }); },
    drip() { fx(one('drip', 3), { v: rnd(.12, .3), rate: rnd(.7, 1.05), pan: rnd(-.8, .8), rev: .3 }); },
    buzz() { const t = ac.currentTime; duck(.4, 1.5); fx('buzz', { v: .55, rate: .9 }); for (const k of [0, .56]) { const s = ac.createOscillator(), g = ac.createGain(), f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 300; s.type = 'square'; s.frequency.value = 74; g.gain.setValueAtTime(.09, t + k); g.gain.setValueAtTime(0, t + k + .4); s.connect(f).connect(g).connect(sfx); s.start(t + k); s.stop(t + k + .42); } },
    breath() { duck(.12, 2.8, 2.5); fx('inhale', { v: .9, rate: .8, lp: 1700, rev: .3 }); },
    sting(v = .6) { const t = ac.currentTime; fx('hit', { v, rev: .25 }); fx('sub', { v: v * 1.1 }); fx('bowed', { v: v * .35, rate: .75, d: 5, r: 2, rev: .4 }); ['Eb5', 'E5', 'A5', 'Bb5'].forEach((n, i) => trem('v', M(n), t, 3.2, .06 * v, { a: .04, v2: .01, pan: i * .5 - .75, to: sfx })); },
    plate() { const t = ac.currentTime; for (const f of [2100, 3320, 4710]) { const s = ac.createOscillator(), g = ac.createGain(); s.frequency.value = f * rnd(.97, 1.03); g.gain.setValueAtTime(.028, t); g.gain.exponentialRampToValueAtTime(1e-4, t + .35); s.connect(g).connect(sfx); s.start(); s.stop(t + .4); } },
    crack() { duck(.015, 2.2, 3); fx('crack', { v: 1, rate: .94, rev: .35, off: .09 }); fx('sub', { v: .6 }); },
    off() { const t = ac.currentTime; duck(.02, 1.4, 3); hiss(t, .03, .4, 'bandpass', 1900, 2); fx('knock2', { v: .55, rate: 1.5 }); fx('sub', { v: .55, rate: .8 }); },
    whisper() { const t = ac.currentTime; duck(.35, 2.6, 2.5); fx(one('whisper', 2), { v: .6, pos: [-1, 0, .4], rev: .2, a: .15 }); fx('whisper3', { t: t + .9, v: .55, pos: [1, 0, .3], rev: .2 }); fx('whisper4', { t: t + .3, v: .25, rate: .8, rev: .5 }); },
    thunder() { fx(one('thunder', rec.thunder2 ? 2 : 1), { v: .95, rate: rnd(.8, .95), rev: .15 }); },
    bird() { const t = ac.currentTime, b = rnd(2600, 4200), p = ac.createStereoPanner(); p.pan.value = rnd(-.9, .9); p.connect(sfx); for (let i = 0; i < 2 + Math.random() * 4; i++) { const s = ac.createOscillator(), g = ac.createGain(), q = t + i * rnd(.1, .17); s.frequency.setValueAtTime(b * rnd(.85, 1.15), q); s.frequency.exponentialRampToValueAtTime(b * rnd(.8, 1.4), q + .07); g.gain.setValueAtTime(0, q); g.gain.linearRampToValueAtTime(.022, q + .015); g.gain.linearRampToValueAtTime(0, q + .09); s.connect(g).connect(p); s.start(q); s.stop(q + .1); } },
    glitch() { const t = ac.currentTime; for (let i = 0; i < 5; i++) hiss(t + i * .04, .035, .2, 'bandpass', rnd(300, 5000), 1); }
  };
  // what the house does when nobody's asked it to
  const HAUNT = {
    above: v => fx(one('above', 4), { v: .9 * v, pos: [rnd(-1.5, 1.5), 2.5, rnd(-1, 1)], rev: .35 }),
    floor: v => fx(one('floor', 4), { v: .5 * v, rate: rnd(.75, .95), pos: [rnd(-2, 2), 0, rnd(.5, 2)], rev: .4 }),
    knock: v => { const t = ac.currentTime, p = rnd(-.8, .8); [0, .7, 1.5].forEach(k => fx(one('knock', 3), { t: t + k, v: 1.1 * v, rate: .74, far: 1, pan: p, lp: 480 })); },
    follow: v => { const t = ac.currentTime + .1; [0, .62, 1.22, 1.8].forEach((k, i) => fx(one('step', 6), { t: t + k, v: (.45 + i * .16) * v, rate: .78, pos: [rnd(-.3, .3), .8, 2.2 - i * .35], rev: .4 })); },
    whisper: v => { const x = Math.random() < .5 ? -1 : 1; fx(one('whisper', 3), { v: .34 * v, a: .4, d: 3.4, r: 1, pos: [x * 1.2, 0, .5], rev: .25 }); },
    creak: v => fx(one('creak', 3), { v: .3 * v, rate: .62, d: 4.5, r: 1.5, far: 1, lp: 1500, pan: rnd(-.8, .8) }),
    scratch: v => fx('scratch', { v: .5 * v, rate: rnd(.8, 1), pos: [rnd(-1.5, 1.5), .3, -1], rev: .3 }),
    ghost: v => fx('ghost', { v: .4 * v, a: .5, pos: [rnd(-1, 1), 0, 1.4], rev: .35 }),
    water: v => fx('water', { v: .2 * v, rate: rnd(.55, .75), pan: rnd(-.7, .7), rev: .6 }),
    bowed: v => fx('bowed', { v: .16 * v, rate: rnd(.6, .8), a: 1, pan: rnd(-.6, .6), rev: .5 }),
    heavy: v => { const t = ac.currentTime, a = rnd(-.8, .2); [0, .85, 1.7].forEach((k, i) => fx(one('step', 6), { t: t + k, v: .95 * v, rate: .62, lp: 750, pan: a + i * .3, rev: .3 })); }
  };
  // breathing in: a rising roar that can be let go at any point
  let br; function breathIn() { if (!ac) return; fx('inhale', { v: .5, rate: .9, a: .06, off: .3 }); const t = ac.currentTime, g = ac.createGain(), s = noise(), b = ac.createBiquadFilter(); b.type = 'bandpass'; b.Q.value = 1.4; b.frequency.setValueAtTime(260, t); b.frequency.exponentialRampToValueAtTime(2600, t + 4.5); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.4, t + 4.5); s.connect(b).connect(g).connect(sfx); s.start(); const o = ac.createOscillator(), og = ac.createGain(); o.type = 'sawtooth'; o.frequency.setValueAtTime(36.7, t); o.frequency.linearRampToValueAtTime(73.4, t + 4.5); og.gain.setValueAtTime(0, t); og.gain.linearRampToValueAtTime(.12, t + 4.5); const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 300; o.connect(f).connect(og).connect(sfx); o.start(); br = () => { const n = ac.currentTime; for (const a of [g, og]) { a.gain.cancelScheduledValues(n); a.gain.setValueAtTime(a.gain.value, n); a.gain.linearRampToValueAtTime(0, n + .08); } s.stop(n + .2); o.stop(n + .2); br = null; }; }
  function breathCancel() { br?.(); }
  function breathOut(n, how = {}) { br?.(); const t = ac.currentTime, z = how.v ?? 1; if (how.soft) { hiss(t, 3.2 + n, .85, 'bandpass', 1100, .5, sfx, .05, 260); hiss(t, 2.6 + n, .4, 'lowpass', 420, .5, sfx, .04, 60); if (z > .5) { fx('sub', { v: .8 * z }); boom(t, z, { f: 110, d: 2.4, to: sfx }); } ['D3', 'A3', 'D4', 'F#4', 'A4'].forEach(m => choir(M(m), t + .2, 2.4, .035 + .03 * z, { a: .7, r: 3, to: sfx })); return; } hiss(t, 2.2 + n, .5 + n * .1, 'bandpass', 1500, .5, sfx, .03, 240); hiss(t, 1.6 + n, .5, 'lowpass', 400, .5, sfx, .02, 60); fx('sub', { v: .8 * z }); fx('pound1', { v: .9 * z, rate: .8 }); fx('hit', { v: (.3 + n * .1) * z, rate: 1 }); boom(t, 1.1 * z, { f: 110 + n * 14, d: 2.4, to: sfx }); boom(t + .03, .9 * z, { f: 60, d: 3, to: sfx }); (n > 2 ? ['D3', 'A3', 'D4', 'F#4', 'A4'] : ['D3', 'Eb3', 'A3', 'D4', 'F4', 'A4']).forEach(m => choir(M(m), t, 1.4 + n * .5, .06 + n * .012, { a: .05, r: 2.5, to: sfx })); if (n > 1) S.crack(); }

  /* a thing being said under the player's finger. dare: a cello that climbs. tell: everything else leans back to listen */
  let hs; function holdOn(kind) { holdOff(); const t = ac.currentTime; hs = { kind }; if (kind === 'dare') { mus.gain.cancelScheduledValues(t); const b = pick('c', M('D3')), s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); f.type = 'lowpass'; f.frequency.value = 300; g.gain.value = 0; s.buffer = b.buf; s.playbackRate.value = 2 ** ((M('D3') - b.m) / 12); s.loop = true; s.loopStart = Math.min(.5, b.buf.duration * .3); s.loopEnd = b.buf.duration * .8; s.connect(f).connect(g).connect(sfx); s.start(t); Object.assign(hs, { s, f, g }); } }
  function holdSet(v) { if (!hs) return; const t = ac.currentTime; if (hs.g) { hs.g.gain.setTargetAtTime(v * .55, t, .08); mus.gain.setTargetAtTime(1 - .75 * Math.min(1, v * 2), t, .12); hs.f.frequency.setTargetAtTime(300 + 1500 * v, t, .1); } else mus.gain.setTargetAtTime(1 - .6 * v, t, .15); }
  function holdOff() { if (!hs) return; const t = ac.currentTime; if (hs.g) { hs.g.gain.cancelScheduledValues(t); hs.g.gain.setTargetAtTime(0, t, .03); hs.s.stop(t + .3); } mus.gain.setTargetAtTime(1, t, 1); hs = null; }

  let bl = 0; function blip(who, chr) { if (!ac || muted || /[\s.,'"?!—]/.test(chr)) return; if (bl++ % (who === 'kid' ? 3 : 2)) return; const t = ac.currentTime, s = ac.createOscillator(), g = ac.createGain(), f = ac.createBiquadFilter(), base = who === 'kid' ? 430 : who === 'it' ? 74 : 118; s.type = who === 'kid' ? 'triangle' : 'square'; s.frequency.value = base * (1 + (chr.charCodeAt(0) % 7 - 3) * .025); f.type = 'lowpass'; f.frequency.value = who === 'kid' ? 2400 : 640; g.gain.setValueAtTime(who === 'kid' ? .05 : .06, t); g.gain.exponentialRampToValueAtTime(1e-4, t + (who === 'it' ? .13 : .06)); s.connect(f).connect(g).connect(sfx); s.start(); s.stop(t + .14); }
  // nothing here may throw if sound is unavailable
  const safe = f => (...a) => { if (!ac) return; try { return f(...a); } catch (e) { console.warn('sound', e); } };
  return {
    start, play: safe(play), stop: safe(stop), rest: safe(rest), set: (k, v) => { X[k] = v; }, almost: () => { const r = safe(almost)(); return r || 1500; }, last: safe(last), bed: safe(bed), hush: safe(hush), s: Object.fromEntries(Object.entries(S).map(([k, f]) => [k, safe(f)])),
    note: safe((m, v = .6) => pno(m, ac.currentTime, 2.5, v, { to: dry })), holdOn: safe(holdOn), holdSet: safe(holdSet), holdOff: safe(holdOff), breathIn: safe(breathIn), breathCancel: safe(breathCancel), breathOut: safe(breathOut), blip: safe(blip), progress: f => { onProg = f; f(loaded / total); },
    mute(m) { muted = m; if (ac) out.gain.setTargetAtTime(m ? 0 : level, ac.currentTime, .1); }, suspend(p) { if (ac) p ? ac.suspend() : ac.resume(); }, _: { get ac() { return ac; }, get master() { return master; }, CUES, bank, rec, HAUNT, get cue() { return cue; } }
  };
})();
