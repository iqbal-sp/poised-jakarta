/* Poised — hero ornament ink (WebGL)
   The hero's four arcs are hairline circles (0.5px, #EAE1D6) — beautiful, but they disappear into the cream.
   This layer draws on exactly those circles. Where the cursor passes near a line, the line "wets" like ink:
     - it deepens into a fine engraved cut: a groove a few shades darker than the cream with a pale lip of light
       above it — like a line pressed into the background, not drawn on top of it,
     - fresh, the groove is a touch deeper and drifts gently along the stroke,
     - then the ink seeps further along the line and slowly dries back to the original hairline (~2.8s).
   The stars that sit on the arcs turn and swell a little when the cursor comes close.
   Only draws while there is wet ink; nothing is rendered when the hero is idle. Desktop + full motion only. */
(() => {
  const canvas = document.querySelector('[data-hero-ink]');
  const stage = canvas && canvas.closest('.stage');
  if (!canvas || !stage || typeof gsap === 'undefined') return;
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  if (!matchMedia('(hover: hover) and (pointer: fine)').matches) return;
  const gl = canvas.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false });
  if (!gl) return;
  const root = document.documentElement;

  // the arcs, in stage design px (centre x, centre y, radius) — from the svgs' boxes in index.html
  const CIRCLES = [
    [-712 + 753.5, 466 + 754.5, 753.25],
    [645 + 753.5, 479 + 754.5, 753.25],
    [-60 + 753.5, 255 + 754, 753.25],
    [43 + 753, -1081 + 753, 752.75],
  ];
  const N = 40;              // trail points kept (ring buffer)
  const LIFE = 2.8;          // seconds until the ink has dried
  const EVERY = 10;          // design px between trail points
  const REACH = 110;         // only lay ink when the cursor is this close to a line

  const VS = `attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}`;
  const FS = `precision highp float;
uniform vec2 uRes; uniform float uScale; uniform vec2 uOff; uniform float uTime;
uniform vec3 uCir[4]; uniform vec3 uPts[${N}];
const float LIFE = ${LIFE.toFixed(2)};
float hash(float n){ return fract(sin(n) * 43758.5453); }
float noise(float x){ float i = floor(x), f = fract(x); return mix(hash(i), hash(i + 1.), f * f * (3. - 2. * f)); }
void main(){
  vec2 p = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y) / uScale - uOff;     // stage design px
  // nearest arc
  float best = 1e5, br = 1.; vec2 bc = vec2(0.); float bi = 0.;
  for (int i = 0; i < 4; i++) {
    vec2 c = uCir[i].xy; float r = uCir[i].z; float d = abs(length(p - c) - r);
    if (d < best) { best = d; bc = c; br = r; bi = float(i); }
  }
  if (best > 18.) { gl_FragColor = vec4(0.); return; }
  // wet ink from the cursor trail: each point spreads along the line as it ages, then dries
  float wet = 0., fresh = 0.;
  for (int j = 0; j < ${N}; j++) {
    vec3 q = uPts[j]; float age = uTime - q.z;
    if (age < 0. || age > LIFE) continue;
    float k = age / LIFE; float R = 26. + 34. * k;                     // a short reveal right around the cursor, barely spreading
    vec2 dv = p - q.xy; float f = exp(-dot(dv, dv) / (2. * R * R));
    wet += f * pow(1. - k, 1.7);
    fresh = max(fresh, f * (1. - smoothstep(0., .6, age)));
  }
  wet = clamp(wet, 0., 1.);
  if (wet < .004) { gl_FragColor = vec4(0.); return; }
  vec2 dv = p - bc; float s = atan(dv.y, dv.x) * br;                  // position along the arc (px)
  float rd = length(dv) - br;                                         // signed distance to the line
  // liquid: fresh ink ripples along the stroke; a slow wander keeps the edge alive
  rd += sin(s * .035 - uTime * 2.4) * .6 * fresh + (noise(s * .02 + uTime * .3) - .5) * .4 * wet;   // a gentle drift, not a wobble
  float d = abs(rd);
  float tex = .85 + .3 * noise(s * .06 + bi * 17.3);                   // only a whisper of brush variation
  float w = mix(.25, .6, wet) * tex;                                  // half width (design px): hairline → fine pen line
  float aa = 1. / uScale;
  float core = 1. - smoothstep(w - aa * 1.5, w + aa * 1.5, d);          // soft, anti-aliased edge
  // an engraved cut in the cream, not ink on top of it: the groove is a few shades darker than the background
  // (#FBF5EE → ~#DCCFC1, a touch deeper while fresh) and a pale lip catches the light 1px above it,
  // like the original arcs' own -1px light edge
  float up = length(dv + vec2(0., 1.05)) - br + (rd - (length(dv) - br));   // same line, 1px higher (same drift)
  float lip = 1. - smoothstep(w * .8 - aa * 1.5, w * .8 + aa * 1.5, abs(up));
  vec3 groove = mix(vec3(.875, .820, .765), vec3(.835, .776, .718), fresh);
  vec3 light = vec3(1., .992, .976);
  float k = smoothstep(0., 1., wet);
  float aC = core * k * .85, aL = lip * k * .7 * (1. - aC);
  gl_FragColor = vec4(groove * aC + light * aL, aC + aL);
}`;

  const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) { console.warn(gl.getShaderInfoLog(s)); return null; } return s; };
  const vs = sh(gl.VERTEX_SHADER, VS), fs = sh(gl.FRAGMENT_SHADER, FS);
  if (!vs || !fs) return;
  const prog = gl.createProgram(); gl.attachShader(prog, vs); gl.attachShader(prog, fs); gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return;
  gl.useProgram(prog);
  const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const aLoc = gl.getAttribLocation(prog, 'a'); gl.enableVertexAttribArray(aLoc); gl.vertexAttribPointer(aLoc, 2, gl.FLOAT, false, 0, 0);
  const U = n => gl.getUniformLocation(prog, n);
  const uRes = U('uRes'), uScale = U('uScale'), uOff = U('uOff'), uTime = U('uTime'), uPts = U('uPts');
  gl.uniform3fv(U('uCir'), new Float32Array(CIRCLES.flat()));
  gl.clearColor(0, 0, 0, 0);

  const pts = new Float32Array(N * 3).fill(-1000);
  let head = 0;
  const T0 = performance.now();
  const now = () => (performance.now() - T0) / 1000;

  /* ---------------- size: the canvas covers the whole hero canvas (--hw × --hh design px) ---------------- */
  const cssNum = n => parseFloat(root.style.getPropertyValue(n)) || 0;
  let scale = 1, hw = 1440, hh = 847;
  function resize() {
    const hs = cssNum('--hs') || 1;
    hw = cssNum('--hw') || 1440; hh = cssNum('--hh') || 847;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    scale = hs * dpr;                                                  // device px per design px
    canvas.width = Math.round(hw * scale); canvas.height = Math.round(hh * scale);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.uniform2f(uRes, canvas.width, canvas.height);
    gl.uniform1f(uScale, scale);
    gl.uniform2f(uOff, (hw - 1440) / 2, (hh - 847) / 2);
    dirty = true;
  }
  let dirty = true;
  new ResizeObserver(resize).observe(root);
  resize();

  /* ---------------- the cursor lays ink ---------------- */
  const ringDist = (x, y) => Math.min(...CIRCLES.map(([cx, cy, r]) => Math.abs(Math.hypot(x - cx, y - cy) - r)));
  const stars = [...stage.querySelectorAll('[data-hero-star]')].map(el => {
    const x = parseFloat(el.style.left) + 9, y = parseFloat(el.style.top) + 9;
    gsap.set(el, { transformOrigin: '50% 50%' });
    return { x, y, s: gsap.quickTo(el, 'scale', { duration: .9, ease: 'power3.out' }),
      r: gsap.quickTo(el, 'rotation', { duration: 1.4, ease: 'power3.out' }), on: false };
  });
  let last = null, visible = true;
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; }).observe(stage.closest('.sec') || stage);

  addEventListener('pointermove', e => {
    if (!visible || (e.pointerType && e.pointerType !== 'mouse')) return;
    const r = stage.getBoundingClientRect(), k = r.width / 1440 || 1;
    const x = (e.clientX - r.left) / k, y = (e.clientY - r.top) / k;
    // stars on the lines answer when the cursor is near
    stars.forEach(st => {
      const near = Math.hypot(x - st.x, y - st.y) < 110;
      if (near !== st.on) { st.on = near; st.s(near ? 1.6 : 1); st.r(near ? 90 : 0); }
    });
    if (ringDist(x, y) > REACH) { last = { x, y }; return; }
    if (!last) last = { x, y };
    const dx = x - last.x, dy = y - last.y, dist = Math.hypot(dx, dy);
    if (dist < EVERY) return;
    const steps = Math.min(8, Math.floor(dist / EVERY)), t = now();
    for (let i = 1; i <= steps; i++) {                                // fill fast moves so the stroke stays continuous
      const f = i / steps;
      pts[head * 3] = last.x + dx * f; pts[head * 3 + 1] = last.y + dy * f; pts[head * 3 + 2] = t - (1 - f) * .03;
      head = (head + 1) % N;
    }
    last = { x, y };
    dirty = true;
  }, { passive: true });

  /* ---------------- draw only while there is wet ink ---------------- */
  let wasDrawing = false;
  gsap.ticker.add(() => {
    if (!visible) return;
    const t = now();
    let alive = false;
    for (let j = 0; j < N; j++) if (t - pts[j * 3 + 2] < LIFE) { alive = true; break; }
    if (!alive && !dirty && !wasDrawing) return;
    gl.clear(gl.COLOR_BUFFER_BIT);
    if (alive) {
      gl.uniform1f(uTime, t);
      gl.uniform3fv(uPts, pts);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }
    wasDrawing = alive; dirty = false;
  });
})();
