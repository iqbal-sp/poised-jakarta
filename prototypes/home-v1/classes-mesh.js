/* Poised — Classes background: a breathing mesh gradient (WebGL)
   Six soft pools of colour, all shades of the section's wine (#61070F): a deeper oxblood, a plum, an ember, a
   rose-wine and a faint blush. Each drifts on its own slow orbit and the whole field breathes (≈8s in / out: the
   pools swell and glow a little, then settle). The cursor is a seventh, warmer pool that follows it with a long,
   soft lag and gently bends the others around it, so the light leans toward wherever you look.
   Cheap by design: drawn at ~half the screen resolution (it is all soft light), only while the section is on
   screen, dithered so the dark reds never band. Reduced motion → one still frame. No WebGL → the flat wine stays. */
(() => {
  const cv = document.querySelector('[data-cls-mesh]');
  if (!cv || typeof gsap === 'undefined') return;
  const sec = cv.closest('section');
  const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const gl = cv.getContext('webgl', { antialias: false, alpha: false, premultipliedAlpha: false, powerPreference: 'low-power' });
  if (!gl) return;

  const VERT = `attribute vec2 p; varying vec2 vUv; void main(){ vUv = p * .5 + .5; gl_Position = vec4(p, 0., 1.); }`;
  const FRAG = `
    precision highp float;
    varying vec2 vUv;
    uniform vec2 uRes;      // drawing-buffer size (px)
    uniform float uTime;    // s
    uniform vec2 uMouse;    // 0..1, lagged in JS
    uniform float uHover;   // 0..1 — cursor inside the section
    vec3 rgb(float r, float g, float b){ return vec3(r, g, b) / 255.; }
    float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
    // a soft round pool: 1 at the centre, gaussian falloff
    float pool(vec2 uv, vec2 c, float r){ vec2 d = uv - c; return exp(-dot(d, d) / (r * r)); }
    void main(){
      float asp = uRes.x / uRes.y;
      vec2 uv = vec2(vUv.x * asp, 1. - vUv.y);                  // y down, x in aspect units
      vec2 m = vec2(uMouse.x * asp, uMouse.y);
      float t = uTime;
      float breath = .5 + .5 * sin(t * 6.2831 / 8.);             // 8s breath
      // the cursor bends the field: points near it are pushed outward a little
      vec2 dm = uv - m;
      uv += dm * .16 * exp(-dot(dm, dm) / .09) * uHover;

      vec3 col = rgb(97., 7., 15.);                              // #61070F
      float s = .9 + .14 * breath;                              // pools swell on the in-breath
      col = mix(col, rgb( 58.,  3.,  8.), .85 * pool(uv, vec2(asp * (.12 + .06 * sin(t * .11)),  .18 + .10 * cos(t * .09)), .55 * s));   // deep oxblood
      col = mix(col, rgb( 92.,  9., 34.), .70 * pool(uv, vec2(asp * (.86 + .05 * cos(t * .07)),  .82 + .08 * sin(t * .13)), .50 * s));   // plum
      col = mix(col, rgb(124., 22., 19.), .55 * pool(uv, vec2(asp * (.30 + .10 * sin(t * .08 + 1.)), .86 + .06 * cos(t * .1)), .42 * s)); // ember
      col = mix(col, rgb(132., 18., 33.), .50 * pool(uv, vec2(asp * (.66 + .08 * cos(t * .06 + 2.)), .30 + .10 * sin(t * .12)), .40 * s)); // rose-wine
      col = mix(col, rgb( 72.,  5., 12.), .60 * pool(uv, vec2(asp * (.48 + .12 * sin(t * .05 + 3.)), .58 + .08 * cos(t * .08)), .36 * s)); // shadow in the middle
      col = mix(col, rgb(160., 52., 60.), (.10 + .08 * breath) * pool(uv, vec2(asp * (.92 + .04 * sin(t * .09)), .12 + .05 * cos(t * .14)), .30 * s)); // faint blush
      // the cursor's own pool: a warm rose glow that blooms in as the pointer arrives
      col = mix(col, rgb(150., 30., 42.), .38 * uHover * pool(uv, m, .30 + .03 * breath));
      // dither (±1/255) so the dark gradients never band
      col += (hash(gl_FragCoord.xy + fract(t)) - .5) / 255.;
      gl_FragColor = vec4(col, 1.);
    }`;

  const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return gl.getShaderParameter(s, gl.COMPILE_STATUS) ? s : null; };
  const vs = sh(gl.VERTEX_SHADER, VERT), fs = sh(gl.FRAGMENT_SHADER, FRAG);
  if (!vs || !fs) return;
  const prog = gl.createProgram();
  gl.attachShader(prog, vs); gl.attachShader(prog, fs); gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return;
  gl.useProgram(prog);
  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(prog, 'p');
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  const U = n => gl.getUniformLocation(prog, n);
  const uRes = U('uRes'), uTime = U('uTime'), uMouse = U('uMouse'), uHover = U('uHover');

  // drawing buffer ≈ half the on-screen size: soft light needs no more, and it keeps the GPU cost tiny
  const RES = .5;
  const size = () => {
    const r = cv.getBoundingClientRect();
    const w = Math.max(2, Math.round(r.width * RES)), h = Math.max(2, Math.round(r.height * RES));
    if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; gl.viewport(0, 0, w, h); }
  };

  const mouse = { x: .72, y: .4 }, target = { x: .72, y: .4 };
  let hover = 0, hoverTarget = 0, t0 = performance.now(), time = 0;
  const draw = () => {
    size();
    gl.uniform2f(uRes, cv.width, cv.height);
    gl.uniform1f(uTime, time);
    gl.uniform2f(uMouse, mouse.x, mouse.y);
    gl.uniform1f(uHover, hover);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  };

  // reduced motion or lite mode (style.css): one still frame
  if (REDUCED || document.documentElement.classList.contains('lite')) { time = 20; draw(); new ResizeObserver(draw).observe(cv); return; }

  sec.addEventListener('pointermove', e => {
    const r = cv.getBoundingClientRect();
    target.x = (e.clientX - r.left) / r.width;
    target.y = (e.clientY - r.top) / r.height;
    hoverTarget = 1;
  });
  sec.addEventListener('pointerleave', () => { hoverTarget = 0; });

  let last = performance.now();
  const tick = () => {
    const now = performance.now(), dt = Math.min(.05, (now - last) / 1000); last = now;
    time = (now - t0) / 1000;
    const k = 1 - Math.exp(-dt / .9);                 // ~0.9s lag: the light drifts after the cursor
    mouse.x += (target.x - mouse.x) * k;
    mouse.y += (target.y - mouse.y) * k;
    hover += (hoverTarget - hover) * (1 - Math.exp(-dt / (hoverTarget ? .8 : 1.4)));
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
