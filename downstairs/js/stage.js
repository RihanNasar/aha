/* PixiJS stage: room shader + particles at old-console resolution, then one pass that dithers it up to the screen. */
window.Stage = (() => {
  const { scenes, POST, VERT, PAL } = Scenes, still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  // every number the rooms can see. a*/b* belong to the room, the rest to the picture as a whole
  const D = { ax: 0, ay: 0, az: 0, aw: 0, bx: 0, by: 0, bz: 0, bw: 0, zoom: 1.25, load: .05, fade: 0, flash: 0, gl: 0, hold: 0 };
  const tw = {}, look = { x: 0, y: 0, tx: 0, ty: 0 };
  let app, geo, room, post, rt, rw = 0, rh = 0, mesh = {}, clock = 0, pal = [...PAL.outside], palFrom, palTo, palT = 1, palD = 1, parts, kind = null, pool = [], tex = {}, flying = [], world, cur;
  const ease = { io: t => t * t * (3 - 2 * t), in: t => t * t * t, out: t => 1 - (1 - t) ** 3, lin: t => t };

  function go(o, ms = 1200, e = 'io') { let last; for (const k in o) { if (ms <= 0) { D[k] = o[k]; delete tw[k]; continue; } tw[k]?.done(); last = new Promise(done => { tw[k] = { a: D[k], b: o[k], t: 0, ms, e: ease[e], done }; }); } return last || Promise.resolve(); }
  function shader(frag, res) { return PIXI.Shader.from({ gl: { vertex: VERT, fragment: frag }, resources: res }); }
  const U = () => ({ u: { uR: { value: new Float32Array([1, 1]), type: 'vec2<f32>' }, uM: { value: new Float32Array(2), type: 'vec2<f32>' }, uT: { value: 0, type: 'f32' }, uOff: { value: 0, type: 'f32' }, uZoom: { value: 1.25, type: 'f32' }, uA: { value: new Float32Array(4), type: 'vec4<f32>' }, uB: { value: new Float32Array(4), type: 'vec4<f32>' } } });

  async function init(el) {
    app = new PIXI.Application();
    await app.init({ preference: 'webgl', antialias: false, autoStart: false, background: 0x050508, resolution: Math.min(devicePixelRatio || 1, 2), autoDensity: true, width: innerWidth, height: innerHeight });
    app.canvas.setAttribute('aria-hidden', 'true'); el.appendChild(app.canvas);
    geo = new PIXI.Geometry({ attributes: { aPosition: { buffer: new Float32Array([0, 0, 1, 0, 1, 1, 0, 1]), format: 'float32x2' } }, indexBuffer: new Uint32Array([0, 1, 2, 0, 2, 3]) });
    rt = PIXI.RenderTexture.create({ width: 64, height: 64, scaleMode: 'nearest', antialias: false });
    world = new PIXI.Container(); parts = new PIXI.Container(); world.addChild(parts);
    post = new PIXI.Mesh({ geometry: geo, shader: shader(POST, { uTex: rt.source, uSm: rt.source.style, u: { uR: { value: new Float32Array(2), type: 'vec2<f32>' }, uS: { value: new Float32Array(2), type: 'vec2<f32>' }, uT: { value: 0, type: 'f32' }, uLoad: { value: 0, type: 'f32' }, uFade: { value: 0, type: 'f32' }, uFlash: { value: 0, type: 'f32' }, uGl: { value: 0, type: 'f32' }, uHold: { value: 0, type: 'f32' }, uCrt: { value: 1, type: 'f32' }, uP: { value: new Float32Array(27), type: 'vec3<f32>', size: 9 } } }) });
    app.stage.addChild(post);
    for (const [k, r] of [['dot', 1], ['blob', 3]]) { const g = new PIXI.Graphics(); r === 1 ? g.rect(0, 0, 1, 1).fill(0xffffff) : g.rect(1, 0, 1, 3).rect(0, 1, 3, 1).fill(0xffffff); tex[k] = app.renderer.generateTexture({ target: g, antialias: false, textureSourceOptions: { scaleMode: 'nearest' } }); }
    addEventListener('resize', size); size();
    addEventListener('pointermove', e => { look.tx = e.clientX / innerWidth * 2 - 1; look.ty = e.clientY / innerHeight * 2 - 1; });
    let lt = performance.now(); const loop = n => { const dt = Math.min(1100, n - lt) * api.rate; lt = n; step(dt); requestAnimationFrame(loop); }; requestAnimationFrame(loop);
  }
  function size() {
    const w = innerWidth, h = innerHeight; app.renderer.resize(w, h); const s = h > w ? w / 208 : h / 252; rw = Math.round(w / s); rh = Math.round(h / s); rt.resize(rw, rh);
  }
  const get = n => mesh[n] ||= new PIXI.Mesh({ geometry: geo, shader: shader(scenes[n], U()) });
  /* Compile without freezing the page: hand the driver the exact program first, wait until it is ready, then let Pixi ask for it again. */
  const warm = {};
  function prep(n) {
    return warm[n] ||= (async () => {
      const gl = app.renderer.gl, p = get(n).shader.glProgram, ext = gl.getExtension('KHR_parallel_shader_compile');
      const mk = (t, s) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); return x; };
      const pr = gl.createProgram(), v = mk(gl.VERTEX_SHADER, p.vertex), f = mk(gl.FRAGMENT_SHADER, p.fragment); gl.attachShader(pr, v); gl.attachShader(pr, f); gl.linkProgram(pr);
      if (ext) while (!gl.getProgramParameter(pr, ext.COMPLETION_STATUS_KHR)) await new Promise(r => setTimeout(r, 40));
      if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) console.error('room ' + n, gl.getShaderInfoLog(f));
      const keep = cur; app.renderer.render({ container: get(n), target: tiny ||= PIXI.RenderTexture.create({ width: 4, height: 4 }) }); cur = keep; gl.deleteProgram(pr); gl.deleteShader(v); gl.deleteShader(f);
    })();
  }
  let tiny;
  async function set(n, p, dials = {}) { await prep(n); cur = n; if (room) world.removeChild(room); room = get(n); world.addChildAt(room, 0); go({ ax: 0, ay: 0, az: 0, aw: 0, bx: 0, by: 0, bz: 0, bw: 0, zoom: 1.25, gl: 0, flash: 0, hold: 0, ...dials }, 0); palette(p || n, 0); }
  function palette(n, ms = 2000) { palFrom = [...pal]; palTo = PAL[n]; palT = 0; palD = ms; if (!ms) { pal = [...palTo]; palT = 1; } const c = i => '#' + [0, 1, 2].map(k => Math.round(palTo[i * 3 + k] * 255).toString(16).padStart(2, '0')).join(''); const s = document.documentElement.style; ['p0', 'p1', 'p2', 'p3', 'p4', 'h1', 'h2', 'c1', 'c2'].forEach((v, i) => s.setProperty('--' + v, c(i))); }

  /* ---- small things in the air. tint: red = light, green = cool, blue = warm */
  const R = (a, b) => a + Math.random() * (b - a);
  const KIND = {
    dust: { n: 34, make: p => ({ x: R(0, rw), y: R(0, rh), vx: R(-2, 2), vy: R(-3, 1), a: R(.15, .5), tint: 0xff0000, t: 'dot' }) },
    embers: { n: 90, make: () => ({ x: R(0, rw), y: rh + R(0, 60), vx: R(-10, 10), vy: R(-70, -22), a: R(.5, 1), tint: 0xff00ff, t: Math.random() < .2 ? 'blob' : 'dot' }) },
    petals: { n: 46, make: () => ({ x: R(-20, rw), y: R(0, rh * .8), vx: R(6, 22), vy: R(-6, 7), a: R(.6, 1), tint: Math.random() < .6 ? 0xff00ff : 0xff0000, t: 'dot', wob: R(0, 6) }) },
    drops: { n: 14, make: () => ({ x: R(rw * .15, rw * .85), y: R(-rh, 0), vx: 0, vy: R(150, 230), a: .55, tint: 0xffff00, t: 'dot' }) }
  };
  function air(k) { kind = k; for (const s of pool) s.destroy(); pool = []; if (!k) return; const d = KIND[k]; for (let i = 0; i < d.n * (still ? .4 : 1); i++) spawn(d); }
  function spawn(d) { const o = d.make(), s = new PIXI.Sprite(tex[o.t]); s.position.set(o.x, o.y); s.tint = o.tint; s.alpha = o.a; s.o = o; parts.addChild(s); pool.push(s); }
  function burst(n = 120, warm = true) { for (let i = 0; i < n; i++) { const a = R(0, 6.283), v = R(30, 230), s = new PIXI.Sprite(tex[Math.random() < .3 ? 'blob' : 'dot']); s.position.set(rw / 2, rh * .42); s.tint = warm ? 0xff00ff : 0xff0000; s.o = { vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: R(.7, 2.2), g: -12 }; parts.addChild(s); flying.push(s); } }
  /* The player's own words come apart letter by letter and go. */
  function words(text, power = 1) {
    const font = 14, cols = Math.max(12, Math.floor(rw * .8 / 7.2)), out = []; let row = '';
    for (const w of text.replace(/\s+/g, ' ').trim().slice(0, 420).split(' ').flatMap(w => w.length > cols ? w.match(new RegExp(`.{1,${cols}}`, 'gu')) : [w])) { if ((row + ' ' + w).length > cols) { out.push(row); row = w; } else row = row ? row + ' ' + w : w; } if (row) out.push(row);
    const rows = out.slice(0, 11), y0 = rh * .40 - rows.length * 6.5; let k = 0;
    rows.forEach((r, j) => [...r].forEach((ch, i) => { if (ch === ' ') return; const s = new PIXI.Text({ text: ch, style: { fontFamily: 'DotGothic16, monospace', fontSize: font, fill: 0xffffff }, resolution: 1, textureStyle: { scaleMode: 'nearest' } }); s.anchor.set(.5); s.tint = 0xff30ff; s.position.set(rw / 2 + (i - r.length / 2 + .5) * 7.2, y0 + j * 13); const a = Math.atan2(s.y - rh * .42, s.x - rw / 2) + R(-.5, .5); s.o = { wait: .5 + k++ * .006 + R(0, .5), vx: Math.cos(a) * R(20, 70) * power, vy: Math.sin(a) * R(10, 40) * power - R(20, 70) * power, life: R(1.8, 3.6), spin: R(-3, 3), g: -26 * power }; parts.addChild(s); flying.push(s); }));
  }

  let acc = 0, off = false;
  function step(dt) {
    if (off) return;
    clock += Math.min(dt, 100) / 1000 * (still ? .35 : 1); for (const k in tw) { const t = tw[k]; t.t = Math.min(1, t.t + dt / t.ms); D[k] = t.a + (t.b - t.a) * t.e(t.t); if (t.t >= 1) { if (tw[k] === t) delete tw[k]; t.done(); } }
    if (palT < 1) { palT = Math.min(1, palT + dt / palD); pal = palTo.map((v, i) => palFrom[i] + (v - palFrom[i]) * palT); }
    look.x += (look.tx - look.x) * .04; look.y += (look.ty - look.y) * .04; acc += dt; if (acc < 30 || !room) return; const s = Math.min(acc, 100) / 1000; acc = 0;
    for (const p of pool) { const o = p.o; p.x += (o.vx + (o.wob ? Math.sin(clock * 2 + o.wob) * 9 : 0)) * s; p.y += o.vy * s; if (p.y > rh * (kind === 'drops' ? .74 : 1.1) && o.vy > 0 || p.y < -8 && o.vy < 0 || p.x > rw + 8 || p.x < -30) { const n = KIND[kind].make(); p.position.set(kind === 'petals' ? -8 : n.x, n.y); Object.assign(o, n); } }
    flying = flying.filter(p => { const o = p.o; if (o.wait > 0) { o.wait -= s; p.x += R(-.35, .35); return true; } o.life -= s; o.vy += (o.g || 0) * s; p.x += o.vx * s; p.y += o.vy * s; p.rotation += (o.spin || 0) * s; p.alpha = Math.min(1, o.life); if (o.life <= 0) { p.destroy(); return false; } return true; });
    const u = room.shader.resources.u.uniforms, tall = rh > rw; u.uR[0] = rw; u.uR[1] = rh; u.uM[0] = still ? 0 : look.x; u.uM[1] = still ? 0 : look.y; u.uT = clock; u.uOff = cur === 'dawn' ? (tall ? .22 : .06) : tall ? .30 : .13; u.uZoom = D.zoom; u.uA.set([D.ax, D.ay, D.az, D.aw]); u.uB.set([D.bx, D.by, D.bz, D.bw]); room.shader.resources.u.update();
    app.renderer.render({ container: world, target: rt, clear: true });
    const q = post.shader.resources.u.uniforms; q.uR[0] = rw; q.uR[1] = rh; q.uT = clock; q.uLoad = D.load; q.uFade = D.fade; q.uFlash = still ? D.flash * .25 : D.flash; q.uGl = still ? 0 : D.gl; q.uHold = D.hold; q.uP.set(pal); post.shader.resources.u.update();
    app.renderer.render(app.stage);
  }
  const api = { rate: 1, pause: v => { off = v; }, init, set, go, palette, prep, air, burst, words, D, look, get size() { return [rw, rh]; }, get room() { return cur; }, _: { get app() { return app; }, step } };
  return api;
})();
