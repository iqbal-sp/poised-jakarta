/* Poised — "Drifting sand" (Manifesto section)
   A dense layer of real sand grains (a few hundred thousand tiny particles) sits on top of the section's fine grain.
   It behaves like packed sand, not water: the cursor tip presses small dents — grains are squeezed out to the rim
   and pile into a low ridge — and the stroke leaves a shallow furrow. Nothing travels away as a wave;
   the sand stays where it was pushed and slowly fills back in.

   Why particles: displacing a noise texture stretches it into streaks; particles keep every grain whole,
   so a pushed area reads as sand gathering, not an image tearing.

   Physics (per grain, only for grains that are moving):
     impulse  on each pointer move, grains within R of the stroke get pushed outward + along the stroke
     damping  heavy (sand doesn't bounce): velocity × 0.86 per frame
     spring   very weak pull back to the grain's home → settles over ~2–3 s
   Presses: the cursor tip drops "presses" along its path. Each one opens a small dent fast (~0.15s), grains inside
     are compressed toward its rim (hollow centre, dense ridge), then the dent slowly relaxes (~1–3s).
     Computed per grain in the vertex shader (cheap), on top of the push physics.
   Rendering: WebGL points; runs only while grains are moving or a dent is still relaxing.
   No WebGL → the section simply keeps its CSS grain. Reduced motion → grains are drawn but never pushed. */
(() => {
  const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const sec = document.querySelector('.sec--manifesto');
  const cv = sec && sec.querySelector('[data-sand]');
  if (!cv) return;
  if (document.documentElement.classList.contains('lite')) return;                 // lite mode (style.css): no sand layer, the section's fine grain stays

  const gl = cv.getContext('webgl', { antialias: false, alpha: true, premultipliedAlpha: true, depth: false, stencil: false });
  if (!gl) return;

  /* ---- tuning ---- */
  const DESIGN_W = 1440, DESIGN_H = 960;   // the canvas lives inside the 1440×960 design canvas (design px)
  // ~345k grains on 8+ core machines, ~200k otherwise; a frame-time guard below thins the drawn set further if needed
  const DENSITY  = ((navigator.hardwareConcurrency || 4) >= 8 ? 1 / 4 : 1 / 7);
  const R        = 70;                     // reach of the push around the cursor path (design px)
  const PUSH     = 2.2;                    // outward shove (design px / frame at full speed)
  const DRAG     = 0.2;                    // how much grains are dragged along the stroke direction
  const DAMP     = 0.78;                   // per-frame velocity damping (packed sand: short, heavy moves)
  const SPRING   = 0.0008;                 // pull back home (weak → slow creep back)
  const RIPPLES  = 48;                     // presses alive at once (≈ the last ~500px of a stroke)
  const RIP_LIFE = 3.0;                    // seconds until a dent has fully filled back in
  const RIP_EVERY_MS = 35, RIP_EVERY_PX = 10;   // presses close together → they merge into one continuous furrow

  /* ---- grains ---- */
  const COUNT = Math.round(DESIGN_W * DESIGN_H * DENSITY);
  const home = new Float32Array(COUNT * 2);    // rest position (design px)
  const pos  = new Float32Array(COUNT * 2);    // current position (design px) → uploaded to the GPU
  const vel  = new Float32Array(COUNT * 2);
  const look = new Float32Array(COUNT * 2);    // size (design px), alpha
  const active = new Uint8Array(COUNT);
  let activeIdx = new Int32Array(COUNT), nextIdx = new Int32Array(COUNT), activeN = 0;   // grains currently moving

  for (let i = 0; i < COUNT; i++) {
    const x = Math.random() * DESIGN_W, y = Math.random() * DESIGN_H;
    home[i * 2] = pos[i * 2] = x;
    home[i * 2 + 1] = pos[i * 2 + 1] = y;
    const r = Math.random();
    look[i * 2]     = 0.65 + r * r * 0.7;                     // fine grains, a few slightly coarser
    look[i * 2 + 1] = 0.045 + Math.random() * 0.085 + r * 0.04; // faint on their own: many grains together make the tone
  }

  // spatial grid on home positions, for fast "which grains are near the cursor" lookups
  const CELL = 40, GW = Math.ceil(DESIGN_W / CELL), GH = Math.ceil(DESIGN_H / CELL);
  const grid = Array.from({ length: GW * GH }, () => []);
  for (let i = 0; i < COUNT; i++) {
    const gx = Math.min(GW - 1, (home[i * 2] / CELL) | 0), gy = Math.min(GH - 1, (home[i * 2 + 1] / CELL) | 0);
    grid[gy * GW + gx].push(i);
  }

  /* ---- GL ---- */
  const vert = `
#define RIPPLES ${RIPPLES}
attribute vec2 aPos;
attribute vec2 aLook;
uniform vec2 uRes;      // design canvas size (design px)
uniform float uPx;      // device px per design px
uniform float uTime;    // seconds
uniform vec4 uRip[RIPPLES];   // x, y (design px), birth time, strength (0 = empty) — one press each
uniform float uHead;          // next slot to be overwritten = the oldest press
varying float vA;
void main(){
  vec2 p = aPos;
  // dense-sand presses: a small dent opens fast and stays put; grains inside are squeezed toward its rim
  // (hollow centre, packed ridge), then the dent slowly fills back in. No travelling rings.
  for (int i = 0; i < RIPPLES; i++){
    float s = uRip[i].w;
    if (s <= 0.) continue;
    float age = uTime - uRip[i].z;
    if (age < 0. || age > ${RIP_LIFE.toFixed(1)}) continue;
    vec2 d = aPos - uRip[i].xy;
    float dist = length(d);
    float rad = (16. + 10. * s) * (1. - exp(-age / .12));   // dent radius: opens in ~0.15s, then holds
    if (dist >= rad) continue;
    // the oldest presses in the ring buffer fade out before they are overwritten → the furrow's tail never pops
    float order = mod(float(i) - uHead + float(RIPPLES), float(RIPPLES));   // 0 = oldest
    float relax = exp(-age / 1.2) * clamp(order / 10., 0., 1.);                           // slowly fills back in
    p += d / max(dist, .5) * (rad - dist) * .55 * relax;     // soft: the furrow thins the sand, doesn't empty it    // centre grains travel furthest → ridge at the rim
  }
  vec2 c = p / uRes * 2. - 1.;
  gl_Position = vec4(c.x, -c.y, 0., 1.);
  gl_PointSize = max(1., aLook.x * uPx);
  vA = aLook.y;
}`;
  const frag = `
precision mediump float;
varying float vA;
void main(){
  float a = smoothstep(.5, .28, length(gl_PointCoord - .5)) * vA;   // soft round grain
  vec3 sand = vec3(.45, .36, .27);                                   // warm sand
  gl_FragColor = vec4(sand * a, a);                                  // premultiplied
}`;
  const sh = (type, src) => {
    const s = gl.createShader(type);
    gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) { console.warn('[sand]', gl.getShaderInfoLog(s)); return null; }
    return s;
  };
  const vs = sh(gl.VERTEX_SHADER, vert), fs = sh(gl.FRAGMENT_SHADER, frag);
  if (!vs || !fs) return;
  const prog = gl.createProgram();
  gl.attachShader(prog, vs); gl.attachShader(prog, fs); gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { console.warn('[sand]', gl.getProgramInfoLog(prog)); return; }
  gl.useProgram(prog);

  const posBuf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, posBuf);
  gl.bufferData(gl.ARRAY_BUFFER, pos, gl.DYNAMIC_DRAW);
  const aPos = gl.getAttribLocation(prog, 'aPos');
  gl.enableVertexAttribArray(aPos);
  gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);

  const lookBuf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, lookBuf);
  gl.bufferData(gl.ARRAY_BUFFER, look, gl.STATIC_DRAW);
  const aLook = gl.getAttribLocation(prog, 'aLook');
  gl.enableVertexAttribArray(aLook);
  gl.vertexAttribPointer(aLook, 2, gl.FLOAT, false, 0, 0);

  const uRes = gl.getUniformLocation(prog, 'uRes');
  const uPx = gl.getUniformLocation(prog, 'uPx');
  const uTime = gl.getUniformLocation(prog, 'uTime');
  const uRip = gl.getUniformLocation(prog, 'uRip');
  const uHead = gl.getUniformLocation(prog, 'uHead');
  const rip = new Float32Array(RIPPLES * 4);
  let ripHead = 0, lastRip = { x: -1e9, y: -1e9, t: -1e9 };
  const T0 = performance.now();
  const clock = () => (performance.now() - T0) / 1000;
  function ripplesAlive(t) {
    for (let i = 0; i < RIPPLES; i++) if (rip[i * 4 + 3] > 0 && t - rip[i * 4 + 2] < RIP_LIFE) return true;
    return false;
  }
  function press(x, y, strength) {
    const k = ripHead * 4;
    rip[k] = x; rip[k + 1] = y; rip[k + 2] = clock(); rip[k + 3] = strength;
    ripHead = (ripHead + 1) % RIPPLES;
  }
  // drop presses along the path every RIP_EVERY_PX, so fast strokes still leave one continuous furrow
  function addRipple(x, y, strength, ts) {
    const dist = Math.hypot(x - lastRip.x, y - lastRip.y);
    if (dist < RIP_EVERY_PX && ts - lastRip.t < RIP_EVERY_MS) return;
    const n = dist > 200 ? 1 : Math.min(8, Math.max(1, Math.floor(dist / RIP_EVERY_PX)));   // a jump (re-entry) → just one
    for (let j = n - 1; j >= 0; j--) {                    // from just after the last press up to the tip
      const f = j / n;
      press(x + (lastRip.x - x) * f, y + (lastRip.y - y) * f, strength);
    }
    lastRip = { x, y, t: ts };
  }
  gl.uniform2f(uRes, DESIGN_W, DESIGN_H);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);           // premultiplied "over"

  /* ---- performance guard ----
     If simulating + drawing a frame keeps costing more than ~9ms, draw fewer grains (down to 55%).
     Grains are stored in random order, so drawing the first N is still an even scatter. */
  let drawCount = COUNT, slowFrames = 0;
  function guard(ms) {
    slowFrames = ms > 9 ? slowFrames + 1 : Math.max(0, slowFrames - 1);
    if (slowFrames > 20 && drawCount > COUNT * 0.55) { drawCount = Math.round(drawCount * 0.8); slowFrames = 0; }
  }

  /* ---- sizing ---- */
  let visible = false, running = false;
  function resize() {
    const r = cv.getBoundingClientRect();                  // on-screen size of the (scaled) design canvas
    const dpr = Math.min(devicePixelRatio || 1, 1.5);   // 1.5× is plenty for grains this fine; 2× doubled the GPU work
    const w = Math.max(1, Math.round(r.width * dpr)), h = Math.max(1, Math.round(r.height * dpr));
    if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
    gl.viewport(0, 0, w, h);
    gl.uniform1f(uPx, (r.width / DESIGN_W) * dpr);
    draw();
  }

  function draw() {
    gl.bindBuffer(gl.ARRAY_BUFFER, posBuf);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, pos);
    gl.uniform1f(uTime, clock());
    gl.uniform4fv(uRip, rip);
    gl.uniform1f(uHead, ripHead);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.drawArrays(gl.POINTS, 0, drawCount);
  }

  /* ---- push: every pointer move shoves the grains along the stroke ---- */
  function wake(i) { if (!active[i]) { active[i] = 1; activeIdx[activeN++] = i; } }

  function push(x0, y0, x1, y1, speed) {
    const dx = x1 - x0, dy = y1 - y0, len = Math.hypot(dx, dy) || 1;
    const ux = dx / len, uy = dy / len;
    const k = Math.min(1, 0.25 + speed / 26);              // gentle moves still nudge, fast ones really shove
    const steps = Math.max(1, Math.ceil(len / 14));        // sample along the stroke so fast moves leave a continuous trail
    for (let s = 1; s <= steps; s++) {
      const cx = x0 + dx * (s / steps), cy = y0 + dy * (s / steps);
      const gx0 = Math.max(0, ((cx - R) / CELL) | 0), gx1 = Math.min(GW - 1, ((cx + R) / CELL) | 0);
      const gy0 = Math.max(0, ((cy - R) / CELL) | 0), gy1 = Math.min(GH - 1, ((cy + R) / CELL) | 0);
      for (let gy = gy0; gy <= gy1; gy++) for (let gx = gx0; gx <= gx1; gx++) {
        const cell = grid[gy * GW + gx];
        for (let n = 0; n < cell.length; n++) {
          const i = cell[n];
          const px = pos[i * 2] - cx, py = pos[i * 2 + 1] - cy;
          const d2 = px * px + py * py;
          if (d2 > R * R) continue;
          const d = Math.sqrt(d2) || 1;
          const f = (1 - d / R) ** 2 * k / steps;
          vel[i * 2]     += (px / d * PUSH + ux * DRAG * speed * 0.12) * f;
          vel[i * 2 + 1] += (py / d * PUSH + uy * DRAG * speed * 0.12) * f;
          wake(i);
        }
      }
    }
    start();
  }

  let last = null;
  if (!REDUCED) addEventListener('pointermove', e => {
    if (!visible) { last = null; return; }
    const r = cv.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) { last = null; return; }
    const k = DESIGN_W / r.width;
    const x = (e.clientX - r.left) * k, y = (e.clientY - r.top) * k;
    if (last) {
      const dt = Math.max(8, e.timeStamp - last.t);
      const dist = Math.hypot(x - last.x, y - last.y);
      const speed = (dist / dt) * 16;                                   // ≈ design px per frame
      if (dist > 0.5) {
        push(last.x, last.y, x, y, speed);
        addRipple(x, y, Math.min(1, 0.4 + speed / 30), e.timeStamp);   // presses along the stroke, ending at the tip
      }
    }
    last = { x, y, t: e.timeStamp };
  }, { passive: true });

  /* ---- simulation: only grains that are moving ---- */
  let prevT = 0;
  function step(t) {
    const dr = prevT ? Math.min(3, (t - prevT) / 16.667) : 1;      // frame-rate independent
    prevT = t;
    const damp = Math.pow(DAMP, dr), spring = SPRING * dr;
    let m = 0;
    for (let n = 0; n < activeN; n++) {
      const i = activeIdx[n], ix = i * 2, iy = ix + 1;
      const ox = pos[ix] - home[ix], oy = pos[iy] - home[iy];
      vel[ix] = (vel[ix] - ox * spring) * damp;
      vel[iy] = (vel[iy] - oy * spring) * damp;
      pos[ix] += vel[ix] * dr;
      pos[iy] += vel[iy] * dr;
      if (Math.abs(ox) + Math.abs(oy) < 0.04 && Math.abs(vel[ix]) + Math.abs(vel[iy]) < 0.004) {
        pos[ix] = home[ix]; pos[iy] = home[iy]; vel[ix] = vel[iy] = 0; active[i] = 0;   // settled
      } else nextIdx[m++] = i;
    }
    [activeIdx, nextIdx] = [nextIdx, activeIdx];
    activeN = m;
  }

  function frame(t) {
    if (!visible || (!activeN && !ripplesAlive(clock()))) { running = false; prevT = 0; draw(); return; }
    const t0 = performance.now();
    step(t);
    draw();
    guard(performance.now() - t0);
    requestAnimationFrame(frame);
  }
  function start() { if (!running) { running = true; requestAnimationFrame(frame); } }

  new IntersectionObserver(([en]) => { visible = en.isIntersecting; if (visible) resize(); }, { threshold: 0 }).observe(sec);
  new ResizeObserver(resize).observe(cv);

  // dev only: ?sanddebug exposes the simulation so it can be checked numerically
  if (/[?&]sanddebug\b/.test(location.search)) window.__sand = { pos, home, push, draw, cv, rip, clock, get active() { return activeN; }, get drawn() { return drawCount; }, COUNT };

  sec.classList.add('has-sand');
})();
