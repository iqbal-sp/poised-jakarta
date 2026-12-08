/* Poised — Classes ornament ink (WebGL) — the old hero's ink (hero-ink.js), in wine
   The three rings stay the fine 0.5px hairlines from Figma. Where the cursor passes near a line, the line "wets":
     - it is pressed into the background as a soft groove: a gaussian floor a few shades under the wine, a wide,
       faint shading around it for depth, and a pale rose rim of light just above it — no hard edges anywhere,
     - fresh, it is a touch wider and drifts very slightly along the stroke,
     - then it spreads a little along the line and eases back to the hairline (~3.4s).
   Only draws while there is wet ink; nothing is rendered when the section is idle. Desktop + full motion only. */
(() => {
  const canvas = document.querySelector('[data-cls-ink]');
  const stage = canvas && canvas.closest('[data-cls-canvas]');
  const sec = stage && stage.closest('section');
  if (!canvas || !stage || typeof gsap === 'undefined') return;
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  if (!matchMedia('(hover: hover) and (pointer: fine)').matches) return;
  if (document.documentElement.classList.contains('lite')) return;                 // lite mode (style.css): the hairlines stay, no wet ink
  const gl = canvas.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false });
  if (!gl) return;

  // the rings in the depth box's own px (Figma Group 11: 2864×1731, centred on the canvas, top 143)
  const RINGS = [[1405.5, 753.5, 753.25], [753.5, 964.5, 753.25], [2110.5, 977.5, 753.25]];
  const N = 64;              // trail points kept (ring buffer)
  const LIFE = 3.4;          // seconds until the groove has healed
  const EVERY = 6;           // design px between trail points (dense → one continuous, even cut)
  const REACH = 110;         // only cut when the cursor is this close to a line

  const VS = `attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}`;
  const FS = `precision highp float;
uniform vec2 uRes; uniform float uScale; uniform float uTime;
uniform vec3 uCir[3]; uniform vec3 uPts[${N}];
const float LIFE = ${LIFE.toFixed(2)};
float hash(float n){ return fract(sin(n) * 43758.5453); }
float noise(float x){ float i = floor(x), f = fract(x); return mix(hash(i), hash(i + 1.), f * f * (3. - 2. * f)); }
void main(){
  vec2 p = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y) / uScale;          // canvas design px
  // nearest ring
  float best = 1e5, br = 1.; vec2 bc = vec2(0.); float bi = 0.;
  for (int i = 0; i < 3; i++) {
    vec2 c = uCir[i].xy; float r = uCir[i].z; float d = abs(length(p - c) - r);
    if (d < best) { best = d; bc = c; br = r; bi = float(i); }
  }
  if (best > 18.) { gl_FragColor = vec4(0.); return; }
  // wet ink from the cursor trail: each point spreads along the line as it ages, then heals
  float wet = 0., fresh = 0.;
  for (int j = 0; j < ${N}; j++) {
    vec3 q = uPts[j]; float age = uTime - q.z;
    if (age < 0. || age > LIFE) continue;
    float k = age / LIFE; float R = 34. + 40. * k;                           // a soft reveal around the cursor
    vec2 dv = p - q.xy; float f = exp(-dot(dv, dv) / (2. * R * R));
    float fade = 1. - smoothstep(0., 1., k);                                // eases in and out of the heal
    wet += f * fade * fade * .55;
    fresh = max(fresh, f * (1. - smoothstep(0., .9, age)));
  }
  wet = 1. - exp(-wet * 1.6);                                               // soft saturation, no hard clamp
  if (wet < .004) { gl_FragColor = vec4(0.); return; }
  vec2 dv = p - bc; float s = atan(dv.y, dv.x) * br;                        // position along the ring (px)
  float rd = length(dv) - br;                                               // signed distance to the line
  rd += sin(s * .02 - uTime * 1.2) * .22 * fresh;                           // the faintest drift while fresh
  // a smooth groove profile (all gaussian, nothing hard-edged):
  //   floor — the cut itself, a little wider while it is wet,
  //   shade — a wide, very soft darkening around it that gives it depth,
  //   lip   — a pale rose rim of light just above it.
  float sF = mix(.3, .48, wet) + .06 * fresh;          // barely wider than the hairline
  float floorK = exp(-rd * rd / (2. * sF * sF));
  float shadeK = exp(-rd * rd / (2. * 2.2 * 2.2));
  float up = rd + 1.1 * dv.y / length(dv);                                  // the same line, ~1px higher on screen
  float lipK = exp(-up * up / (2. * .4 * .4));
  vec3 groove = mix(vec3(.30, .018, .044), vec3(.27, .015, .04), fresh);       // just under #61070F
  vec3 light = vec3(.86, .56, .59);
  float k = smoothstep(0., 1., wet);
  float aS = shadeK * k * .07;
  float aC = floorK * k * .38;
  float aL = lipK * k * .14 * (1. - aC);
  float aD = aS + aC - aS * aC;                                              // shade + floor, composited
  gl_FragColor = vec4(groove * aD + light * aL, aD + aL - aD * aL);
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
  const uRes = U('uRes'), uScale = U('uScale'), uTime = U('uTime'), uPts = U('uPts'), uCir = U('uCir');
  gl.clearColor(0, 0, 0, 0);

  const pts = new Float32Array(N * 3).fill(-1000);
  let head = 0;
  const T0 = performance.now();
  const now = () => (performance.now() - T0) / 1000;

  /* ---------------- size: the canvas covers the classes canvas (W × H design px) ---------------- */
  let W = 1440, H = 786, circles = RINGS;
  let dirty = true;
  function resize() {
    W = stage.offsetWidth || 1440; H = stage.offsetHeight || 786;
    const k = (stage.getBoundingClientRect().width / W) || 1;              // screen px per design px
    const scale = k * Math.min(window.devicePixelRatio || 1, 1.5);   // device px per design px (capped: the groove is soft, 2× only cost GPU time)
    canvas.width = Math.round(W * scale); canvas.height = Math.round(H * scale);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.uniform2f(uRes, canvas.width, canvas.height);
    gl.uniform1f(uScale, scale);
    const ox = W / 2 - 1432, oy = 143;                                     // the depth box's place on the canvas
    circles = RINGS.map(([x, y, r]) => [x + ox, y + oy, r]);
    gl.uniform3fv(uCir, new Float32Array(circles.flat()));
    dirty = true;
  }
  new ResizeObserver(resize).observe(stage);
  resize();

  /* ---------------- the cursor lays ink ---------------- */
  const ringDist = (x, y) => Math.min(...circles.map(([cx, cy, r]) => Math.abs(Math.hypot(x - cx, y - cy) - r)));
  let last = null, visible = false;
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; }).observe(sec);

  sec.addEventListener('pointermove', e => {
    if (!visible || (e.pointerType && e.pointerType !== 'mouse')) return;
    const r = stage.getBoundingClientRect(), k = r.width / W || 1;
    const x = (e.clientX - r.left) / k, y = (e.clientY - r.top) / k;
    if (ringDist(x, y) > REACH) { last = { x, y }; return; }
    if (!last) last = { x, y };
    const dx = x - last.x, dy = y - last.y, dist = Math.hypot(dx, dy);
    if (dist < EVERY) return;
    const steps = Math.min(14, Math.floor(dist / EVERY)), t = now();
    for (let i = 1; i <= steps; i++) {                                     // fill fast moves so the cut stays continuous
      const f = i / steps;
      pts[head * 3] = last.x + dx * f; pts[head * 3 + 1] = last.y + dy * f; pts[head * 3 + 2] = t - (1 - f) * .03;
      head = (head + 1) % N;
    }
    last = { x, y };
    dirty = true;
  }, { passive: true });
  sec.addEventListener('pointerleave', () => { last = null; });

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
