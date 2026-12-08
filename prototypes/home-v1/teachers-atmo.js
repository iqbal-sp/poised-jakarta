/* Poised — Teachers background: the "Atmosphere" haze, live (WebGL)
   Matches Figma 1355:1652 (#61070F with the Texturelabs Atmosphere 207 texture in soft light): near-black wine at
   the top, a red haze rising from below, its edge higher on the left and sinking to the right.

   Motion
   - on its own: the haze flows slowly sideways and upward, and its edge rises and settles like a slow breath. Calm,
     never fast.
   - sweep: moving the cursor brushes the fog along with it. The stroke is kept in a small "trail" texture (two
     framebuffers, ping-pong): every frame the cursor's path is painted into it with its velocity, the old strokes
     drift with themselves and fade, and the haze is pushed along that field, so a sweep lingers for a moment and
     then melts back into the haze.
   - rest: where the cursor rests (followed with a soft lag) the haze glows a little warmer.

   Cheap by design: the haze is drawn at ~half the screen resolution, the trail at 1/8; it runs only while the section
   is on screen and is dithered so the dark reds never band. Reduced motion → one still frame. No WebGL → the baked
   image stays (assets/teachers/atmosphere-bg.webp, the .canvas--ch5 background). */
(() => {
  const cv = document.querySelector('[data-ch5-atmo]');
  if (!cv || typeof gsap === 'undefined') return;
  if (document.documentElement.classList.contains('lite')) return;                 // lite mode (style.css): the baked haze image stays
  const sec = cv.closest('section');
  const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const gl = cv.getContext('webgl', { antialias: false, alpha: false, premultipliedAlpha: false, powerPreference: 'low-power' });
  if (!gl) return;

  const VERT = `attribute vec2 p; varying vec2 vUv; void main(){ vUv = p * .5 + .5; gl_Position = vec4(p, 0., 1.); }`;

  /* trail: rg = velocity (encoded .5 = 0), b = strength. Advect by itself, fade, then paint the cursor's segment. */
  const TRAIL = `
    precision highp float;
    varying vec2 vUv;
    uniform sampler2D uPrev;
    uniform vec2 uTexel;    // 1 / trail size
    uniform float uAsp;
    uniform vec2 uA, uB;    // cursor segment this frame (0..1, y up)
    uniform vec2 uVel;      // cursor velocity (canvas heights / s, y up), already eased
    uniform float uPaint;   // 0..1 — how much to paint (0 when the cursor is still or away)
    uniform float uFade;    // per-frame keep factor
    uniform float uDt;
    void main(){
      vec4 o = texture2D(uPrev, vUv);
      vec2 v = (o.rg - .5) * 2.;
      // the stroke drifts along its own motion (a little), which smears it into a soft sweep
      vec2 back = vUv - vec2(v.x / uAsp, v.y) * uDt * .35;
      vec4 a = texture2D(uPrev, back);
      v = (a.rg - .5) * 2. * uFade;
      float s = a.b * uFade;
      // plus a small linear fade, so the last 8-bit crumbs reach zero instead of lingering as a frozen nudge
      v -= sign(v) * min(abs(v), vec2(.004));
      s = max(s - .003, 0.);
      // paint: distance to the segment A→B, in aspect units
      vec2 P = vec2(vUv.x * uAsp, vUv.y), A = vec2(uA.x * uAsp, uA.y), B = vec2(uB.x * uAsp, uB.y);
      vec2 ab = B - A; float h = clamp(dot(P - A, ab) / max(dot(ab, ab), 1e-6), 0., 1.);
      vec2 d = P - A - ab * h;
      float g = exp(-dot(d, d) / .010) * uPaint;
      v = mix(v, clamp(uVel, -1., 1.), g * .55);
      s = max(s, g);
      gl_FragColor = vec4(clamp(v * .5 + .5, 0., 1.), clamp(s, 0., 1.), 1.);
    }`;

  const HAZE = `
    precision highp float;
    varying vec2 vUv;
    uniform sampler2D uTrail;
    uniform vec2 uRes;      // drawing-buffer size (px)
    uniform float uTime;    // s
    uniform vec2 uMouse;    // 0..1 (y down), long lag
    uniform float uHover;   // 0..1 — cursor inside the section
    vec3 rgb(float r, float g, float b){ return vec3(r, g, b) / 255.; }
    float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
    float noise(vec2 p){
      vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
      return mix(mix(hash(i), hash(i + vec2(1., 0.)), f.x), mix(hash(i + vec2(0., 1.)), hash(i + vec2(1., 1.)), f.x), f.y);
    }
    float fbm(vec2 p){
      float v = 0., a = .5;
      mat2 r = mat2(.8, .6, -.6, .8);
      for (int k = 0; k < 5; k++){ v += a * noise(p); p = r * p * 2.03 + 17.1; a *= .5; }
      return v;
    }
    // the Figma haze, top → bottom (sampled from the design): #260000 · #3C0000 · #57040A · #700812 · #7E0A16
    vec3 ramp(float h){
      vec3 c = rgb(38., 0., 0.);
      c = mix(c, rgb( 60., 0.,  0.), smoothstep(.00, .33, h));
      c = mix(c, rgb( 87., 4., 10.), smoothstep(.33, .50, h));
      c = mix(c, rgb(112., 8., 18.), smoothstep(.50, .67, h));
      c = mix(c, rgb(126., 10., 22.), smoothstep(.67, .92, h));
      return c;
    }
    void main(){
      float asp = uRes.x / uRes.y;
      vec2 uv = vec2(vUv.x, 1. - vUv.y);                        // 0..1, y down
      vec2 p = vec2(uv.x * asp, uv.y);                            // aspect units
      float t = uTime;

      // sweep: push the haze along the trail field (strokes the cursor left behind)
      vec4 tr = texture2D(uTrail, vUv);
      vec2 tv = (tr.rg - .5) * 2.; tv.y = -tv.y;                  // trail is y-up, haze is y-down
      float ts = tr.b;
      p -= tv * .16;

      // cursor rest: a soft bulge of the fog around where it settles
      vec2 m = vec2(uMouse.x * asp, uMouse.y);
      vec2 dm = p - m;
      float near = exp(-dot(dm, dm) / .11) * uHover;
      p += dm * .10 * near;

      // the haze flows on its own: sideways and slowly upward, warped by itself
      vec2 flow = vec2(t * .045, -t * .03);
      vec2 q = vec2(fbm(p * 1.5 + flow), fbm(p * 1.5 + vec2(5.2, 1.3) - flow * .8));
      float smoke = fbm(p * 2.0 + q * 2.0 + vec2(t * .03, -t * .05));

      // the haze edge: rises from below, higher on the left, breathing slowly (≈ 22s)
      float breath = sin(t * .285 + uv.x * 1.7) * .035 + sin(t * .17) * .02;
      float h = uv.y + breath + (smoke - .5) * .30 - (.5 - uv.x) * .10;
      vec3 col = ramp(clamp(h, 0., 1.));

      // soft-light-like texture in the haze band (as the Figma texture does), barely there in the dark top
      float band = smoothstep(.22, .6, uv.y);
      col *= 1. + (smoke - .5) * .36 * band;

      // the sweep catches a little light; the cursor's resting spot glows warmer
      vec3 warm = rgb(158., 20., 36.);
      col = mix(col, warm, clamp(ts * .22 + near * .30, 0., .45) * (.4 + .6 * band));
      col += rgb(40., 6., 10.) * ts * .25;

      col += (hash(gl_FragCoord.xy + fract(t)) - .5) / 255.;       // dither: no banding in the dark reds
      gl_FragColor = vec4(col, 1.);
    }`;

  const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return gl.getShaderParameter(s, gl.COMPILE_STATUS) ? s : null; };
  const program = frag => {
    const vs = sh(gl.VERTEX_SHADER, VERT), fs = sh(gl.FRAGMENT_SHADER, frag);
    if (!vs || !fs) return null;
    const pr = gl.createProgram();
    gl.attachShader(pr, vs); gl.attachShader(pr, fs); gl.bindAttribLocation(pr, 0, 'p'); gl.linkProgram(pr);
    return gl.getProgramParameter(pr, gl.LINK_STATUS) ? pr : null;
  };
  const trailProg = program(TRAIL), hazeProg = program(HAZE);
  if (!trailProg || !hazeProg) return;
  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const uniforms = (pr, names) => Object.fromEntries(names.map(n => [n, gl.getUniformLocation(pr, n)]));
  const UT = uniforms(trailProg, ['uPrev', 'uTexel', 'uAsp', 'uA', 'uB', 'uVel', 'uPaint', 'uFade', 'uDt']);
  const UH = uniforms(hazeProg, ['uTrail', 'uRes', 'uTime', 'uMouse', 'uHover']);

  /* trail targets (ping-pong), 1/8 of the on-screen size; start empty (velocity 0 = .5) */
  const targets = [0, 1].map(() => ({ tex: gl.createTexture(), fb: gl.createFramebuffer() }));
  let tw = 0, th = 0, cur = 0;
  const makeTrail = (w, h) => {
    tw = w; th = h;
    const empty = new Uint8Array(w * h * 4);
    for (let i = 0; i < empty.length; i += 4) { empty[i] = 128; empty[i + 1] = 128; empty[i + 3] = 255; }
    for (const t of targets) {
      gl.bindTexture(gl.TEXTURE_2D, t.tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, empty);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.bindFramebuffer(gl.FRAMEBUFFER, t.fb);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t.tex, 0);
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  };

  // drawing buffer ≈ half the on-screen size: soft haze needs no more, and it keeps the GPU cost tiny
  const RES = .5;
  const size = () => {
    const r = cv.getBoundingClientRect();
    const w = Math.max(2, Math.round(r.width * RES)), h = Math.max(2, Math.round(r.height * RES));
    if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
    const w2 = Math.max(8, Math.round(w / 4)), h2 = Math.max(8, Math.round(h / 4));
    if (w2 !== tw || h2 !== th) makeTrail(w2, h2);
  };

  // cursor, three ways: target (raw), pen (short lag: draws the sweep), glow (long lag: the warm resting spot)
  const target = { x: .5, y: .62 }, pen = { x: .5, y: .62 }, glow = { x: .5, y: .62 }, vel = { x: 0, y: 0 };
  let hover = 0, hoverTarget = 0, paint = 0, time = 40, shown = false;

  const step = dt => {
    const asp = cv.width / cv.height || 1.5;
    const ax = pen.x, ay = pen.y;
    const kp = 1 - Math.exp(-dt / .09);                // the pen follows the hand closely, just softened
    pen.x += (target.x - pen.x) * kp; pen.y += (target.y - pen.y) * kp;
    const kg = 1 - Math.exp(-dt / .55);                // the glow drifts after it
    glow.x += (target.x - glow.x) * kg; glow.y += (target.y - glow.y) * kg;
    // velocity of the pen (canvas heights / s, y up), eased so a stroke swells and settles instead of snapping
    const vx = (pen.x - ax) / dt * asp, vy = -(pen.y - ay) / dt;
    const kv = 1 - Math.exp(-dt / .12);
    vel.x += (vx - vel.x) * kv; vel.y += (vy - vel.y) * kv;
    const speed = Math.hypot(vel.x, vel.y);
    paint += (Math.min(1, speed / .9) * hover - paint) * (1 - Math.exp(-dt / .1));
    hover += (hoverTarget - hover) * (1 - Math.exp(-dt / (hoverTarget ? .5 : 1.2)));

    // 1 · trail
    const src = targets[cur], dst = targets[1 - cur];
    gl.bindFramebuffer(gl.FRAMEBUFFER, dst.fb);
    gl.viewport(0, 0, tw, th);
    gl.useProgram(trailProg);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, src.tex);
    gl.uniform1i(UT.uPrev, 0);
    gl.uniform2f(UT.uTexel, 1 / tw, 1 / th);
    gl.uniform1f(UT.uAsp, asp);
    gl.uniform2f(UT.uA, ax, 1 - ay); gl.uniform2f(UT.uB, pen.x, 1 - pen.y);
    gl.uniform2f(UT.uVel, Math.max(-1, Math.min(1, vel.x * .5)), Math.max(-1, Math.min(1, vel.y * .5)));
    gl.uniform1f(UT.uPaint, paint);
    gl.uniform1f(UT.uFade, Math.pow(.955, dt * 60));   // a sweep fades over ≈1.5s
    gl.uniform1f(UT.uDt, dt);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    cur = 1 - cur;
  };

  const draw = () => {
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, cv.width, cv.height);
    gl.useProgram(hazeProg);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, targets[cur].tex);
    gl.uniform1i(UH.uTrail, 0);
    gl.uniform2f(UH.uRes, cv.width, cv.height);
    gl.uniform1f(UH.uTime, time);
    gl.uniform2f(UH.uMouse, glow.x, glow.y);
    gl.uniform1f(UH.uHover, hover);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    if (!shown) { shown = true; cv.classList.add('is-on'); }      // fades in over the baked image
  };

  size();
  if (REDUCED) { draw(); new ResizeObserver(() => { size(); draw(); }).observe(cv); return; }

  sec.addEventListener('pointermove', e => {
    const r = cv.getBoundingClientRect();
    target.x = (e.clientX - r.left) / r.width;
    target.y = (e.clientY - r.top) / r.height;
    if (!hoverTarget) { pen.x = target.x; pen.y = target.y; }      // entering: start the pen under the cursor
    hoverTarget = 1;
  });
  sec.addEventListener('pointerleave', () => { hoverTarget = 0; });

  let last = performance.now();
  const tick = () => {
    const now = performance.now(), dt = Math.min(.05, (now - last) / 1000 || .016); last = now;
    time += dt;
    size();
    step(dt);
    draw();
  };
  // only while the section is on screen
  let on = false;
  new IntersectionObserver(([en]) => {
    if (en.isIntersecting && !on) { on = true; last = performance.now(); gsap.ticker.add(tick); }
    else if (!en.isIntersecting && on) { on = false; gsap.ticker.remove(tick); }
  }, { rootMargin: '200px 0px' }).observe(sec);
  draw();
})();
