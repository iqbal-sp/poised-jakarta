/* Poised — Studio hero · the picture light in WebGL (studio.html)

   One WebGL2 canvas behind the hero draws the oxblood wall and the three frames (the same Figma AI images as the CSS
   version) and lights them with the brass picture light above the gilded frame:
   - relief: each image's brightness is read as a height map, so the wallpaper's embossed trellis and stars and the
     carved gold catch the light on the side facing the lamp and fall into shade on the other;
   - the pool: a warm light pouring down from the lamp (long and soft below it, cut off just above it);
   - glints: the carved gold edges pick up small highlights;
   - dust: a few motes drift slowly through the beam.
   The light flickers only slightly, like an old incandescent bulb: a slow breathing sway (±4%) with a faint shimmer,
   and every 5–11 s a brief soft dip that recovers at once — never on / off.
   The photos, the glass glare, the veil, the dusk, the vignette and the text stay in the HTML above the canvas; the
   frames' HTML images are hidden while this runs (section.is-gl). Arrival: studio-page.js raises the lamp
   (window.poisedStudioLamp.on 0 → 1) and this file follows it.
   Skipped (the CSS version stays) for reduced motion, lite devices (html.lite) and browsers without WebGL2.
   Runs only while the hero is on screen and the tab is visible. */
(() => {
  const sec = document.querySelector('.sec--sh');
  if (!sec || typeof gsap === 'undefined') return;
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  if (document.documentElement.classList.contains('lite')) return;

  const canvas = document.createElement('canvas');
  canvas.className = 'sh-gl';
  canvas.setAttribute('aria-hidden', 'true');
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance' });
  if (!gl) return;

  const VS = `#version 300 es
  in vec2 aPos;
  uniform vec4 uRect;      // x, y, w, h in canvas CSS px
  uniform vec2 uRes;       // canvas size in CSS px
  out vec2 vUv; out vec2 vPx;
  void main() {
    vUv = aPos;
    vPx = uRect.xy + aPos * uRect.zw;
    vec2 c = vPx / uRes * 2.0 - 1.0;
    gl_Position = vec4(c.x, -c.y, 0.0, 1.0);
  }`;

  const FS = `#version 300 es
  precision highp float;
  in vec2 vUv; in vec2 vPx;
  out vec4 o;
  uniform sampler2D uTex;
  uniform vec2 uTexel;     // one texel in uv
  uniform int uMode;       // 0 wall · 1 frame · 2 dust
  uniform vec3 uLight;     // lamp position (CSS px) + its height off the wall
  uniform vec2 uPoolR;     // the pool's half-size (CSS px)
  uniform float uI;        // lamp level × flicker
  uniform float uK;        // design px → CSS px
  uniform float uRelief;   // how strongly brightness reads as relief
  uniform vec2 uMaskC, uMaskR, uMaskAB;   // frames: the Figma feather (centre, radii in uv, solid → clear)
  uniform float uAlpha;
  uniform float uTime;

  const vec3 WARM = vec3(1.0, 0.80, 0.58);
  float lum(vec3 c) { return dot(c, vec3(0.299, 0.587, 0.114)); }
  float H(vec2 uv) { return lum(texture(uTex, uv).rgb); }
  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }

  // the pool: long and soft below the lamp, only a faint spill above it
  float pool(vec2 p) {
    vec2 d = p - uLight.xy;
    vec2 q = d / uPoolR;
    float above = smoothstep(-60.0 * uK, 40.0 * uK, d.y);
    return exp(-dot(q, q) * 1.7) * mix(0.22, 1.0, above);
  }

  float mote(vec2 p, float cell, float seed) {
    vec2 g = p / cell;
    g.y -= uTime * (0.035 + 0.02 * seed);
    g.x += sin(uTime * 0.11 + seed * 4.0 + g.y * 0.7) * 0.35;
    vec2 id = floor(g), f = fract(g);
    float h = hash(id + seed * 13.1);
    if (h < 0.62) return 0.0;
    vec2 c = vec2(hash(id + 1.7 + seed), hash(id + 3.1 + seed)) * 0.8 + 0.1;
    float d = length(f - c) * cell;
    float r = mix(0.7, 1.7, hash(id + 5.3)) * uK * 1.3;
    float tw = 0.55 + 0.45 * sin(uTime * (0.5 + h * 1.4) + h * 31.0);
    return smoothstep(r, 0.0, d) * tw;
  }

  void main() {
    float P = pool(vPx);
    if (uMode == 2) {
      float m = mote(vPx, 38.0 * uK, 0.0) + mote(vPx, 61.0 * uK, 1.0) * 0.8 + mote(vPx, 97.0 * uK, 2.0) * 0.6;
      o = vec4(WARM * m * pow(P, 1.3) * uI * 0.45, 1.0);
      return;
    }
    vec3 base = texture(uTex, vUv).rgb;
    float hx = H(vUv + vec2(uTexel.x, 0.0)) - H(vUv - vec2(uTexel.x, 0.0));
    float hy = H(vUv + vec2(0.0, uTexel.y)) - H(vUv - vec2(0.0, uTexel.y));
    vec3 n = normalize(vec3(-hx * uRelief, -hy * uRelief, 1.0));
    vec3 L = normalize(vec3(uLight.xy - vPx, uLight.z));
    float relief = dot(n, L) - L.z;                       // 0 on flat wall; + facing the lamp, − turned away
    vec3 col = base * (1.0 + P * uI * 0.5 * WARM)          // the pool warms and lifts what it falls on
             + base * relief * P * uI * 2.6 * WARM         // the relief catches it
             + WARM * P * uI * 0.05;                       // a little light scattered off the wall
    if (uMode == 1) {
      float gold = smoothstep(0.10, 0.40, base.r - base.b) * smoothstep(0.30, 0.75, lum(base));
      vec3 R = reflect(-L, n);
      float edge = clamp((1.0 - n.z) * 10.0, 0.0, 1.0);    // only slanted carving glints, not the flat gilt
      col += WARM * pow(max(R.z, 0.0), 40.0) * edge * gold * P * uI * 0.9;
      vec2 m = (vUv - uMaskC) / uMaskR;
      float a = 1.0 - smoothstep(uMaskAB.x, uMaskAB.y, length(m));
      o = vec4(col, a * uAlpha);
      return;
    }
    o = vec4(col, 1.0);
  }`;

  const sh = (type, src) => {
    const s = gl.createShader(type);
    gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) { console.warn('[studio-light]', gl.getShaderInfoLog(s)); return null; }
    return s;
  };
  const vs = sh(gl.VERTEX_SHADER, VS), fs = sh(gl.FRAGMENT_SHADER, FS);
  if (!vs || !fs) return;
  const prog = gl.createProgram();
  gl.attachShader(prog, vs); gl.attachShader(prog, fs); gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { console.warn('[studio-light]', gl.getProgramInfoLog(prog)); return; }
  gl.useProgram(prog);
  const U = {};
  ['uRect', 'uRes', 'uTex', 'uTexel', 'uMode', 'uLight', 'uPoolR', 'uI', 'uK', 'uRelief', 'uMaskC', 'uMaskR', 'uMaskAB', 'uAlpha', 'uTime']
    .forEach(n => { U[n] = gl.getUniformLocation(prog, n); });

  const vao = gl.createVertexArray();
  gl.bindVertexArray(vao);
  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 0, 1, 1, 0, 1, 1]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(prog, 'aPos');
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  gl.uniform1i(U.uTex, 0);

  const loadTex = src => new Promise((res, rej) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => {
      const t = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      res({ t, w: img.naturalWidth, h: img.naturalHeight });
    };
    img.onerror = rej;
    img.src = src;
  });

  // the frames: the HTML boxes they're drawn into, their Figma feather and their resting opacity
  const frameDefs = [
    { sel: '.sh-frame--oval', src: 'assets/studio-page/frame-oval.jpg', c: [.5, .473], r: [.5, .5], ab: [.62, .90], relief: 3 },
    { sel: '.sh-frame--walnut', src: 'assets/studio-page/frame-walnut.jpg', c: [.5, .459], r: [.475, .475], ab: [.62, .90], relief: 3 },
    { sel: '.sh-frame--focus', src: 'assets/studio-page/frame-gilded.jpg', c: [.5, .416], r: [.525, .525], ab: [.72, .97], relief: 3.2 },
  ].map(d => {
    const f = sec.querySelector(d.sel);
    return { ...d, f, in: f.querySelector('[data-sh-in]'), base: parseFloat(getComputedStyle(f).opacity) || 1 };
  });
  const wallEl = sec.querySelector('[data-sh-wall]');
  const focusIn = frameDefs[2].in;
  const lux = sec.querySelector('[data-sh-lux]');
  const lamp = () => (window.poisedStudioLamp ? window.poisedStudioLamp.on : 1);
  // the lamp's underside, as a fraction of the gilded frame's box (stage 992, 122 in the 716.8 × 1075.2 box at 641.6, −23)
  const LAMP = [(992 - 641.6) / 716.8, (122 + 23) / 1075.2];

  /* the flicker: a slow sway, a faint shimmer, and now and then a brief soft dip */
  let nextDip = 4 + Math.random() * 4, dipAt = -9, dipDepth = 0, dipTwice = false;
  const flicker = t => {
    let f = 1 + .035 * Math.sin(t * 1.9 + Math.sin(t * .43) * 2.2) + .018 * Math.sin(t * 7.3) * Math.sin(t * 3.1 + 1.3);
    if (t > nextDip) { dipAt = t; dipDepth = .07 + Math.random() * .08; dipTwice = Math.random() < .35; nextDip = t + 5 + Math.random() * 6; }
    const dip = d => (d < 0 ? 0 : d < .06 ? d / .06 : Math.exp(-(d - .06) / .12));
    let k = dip(t - dipAt);
    if (dipTwice) k = Math.max(k, .7 * dip(t - dipAt - .22));
    return f - dipDepth * k;
  };

  let W = 0, Hh = 0, dpr = 1;
  const size = () => {
    dpr = Math.min(devicePixelRatio || 1, 1.5);
    W = sec.clientWidth; Hh = sec.clientHeight;
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(Hh * dpr);
    gl.viewport(0, 0, canvas.width, canvas.height);
  };

  let wallTex, frames, visible = true, raf = 0;
  // boxes relative to the hero, in the canvas's own (unscaled) px — the hero may be scaled while it's handed over
  // to the gallery (studio-gallery.js), and getBoundingClientRect() includes that scale
  const rel = (el, s) => {
    const r = el.getBoundingClientRect(), k = (s.width / (sec.offsetWidth || s.width)) || 1;
    return [(r.left - s.left) / k, (r.top - s.top) / k, r.width / k, r.height / k];
  };

  const draw = now => {
    raf = 0;
    if (!visible || document.hidden || sec.style.visibility === 'hidden') return;   // hidden: covered by the gallery
    const t = now / 1000;
    const s = sec.getBoundingClientRect();
    const k = parseFloat(document.documentElement.style.getPropertyValue('--hs')) || 1;   // set inline by studio-page.js
    const I = lamp() * flicker(t);
    const fr = rel(focusIn, s);
    gl.uniform2f(U.uRes, W, Hh);
    gl.uniform3f(U.uLight, fr[0] + LAMP[0] * fr[2], fr[1] + LAMP[1] * fr[3], 230 * k);
    gl.uniform2f(U.uPoolR, 330 * k, 560 * k);
    gl.uniform1f(U.uI, I);
    gl.uniform1f(U.uK, k);
    gl.uniform1f(U.uTime, t);

    // the wall: cover the wall element's box (it carries the arrival's slow settle)
    gl.disable(gl.BLEND);
    const wr = rel(wallEl, s);
    const sc = Math.max(wr[2] / wallTex.w, wr[3] / wallTex.h);
    const ww = wallTex.w * sc, wh = wallTex.h * sc;
    gl.uniform4f(U.uRect, wr[0] + (wr[2] - ww) / 2, wr[1] + (wr[3] - wh) / 2, ww, wh);
    gl.uniform1i(U.uMode, 0);
    gl.uniform1f(U.uRelief, 6.0);
    gl.uniform2f(U.uTexel, 1.5 / wallTex.w, 1.5 / wallTex.h);
    gl.bindTexture(gl.TEXTURE_2D, wallTex.t);
    gl.drawArrays(gl.TRIANGLES, 0, 6);

    // the frames, back to front, feathered into the wall
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    gl.uniform1i(U.uMode, 1);
    for (const f of frames) {
      const a = f.base * (+gsap.getProperty(f.in, 'opacity'));
      if (a <= .001) continue;
      gl.uniform4f(U.uRect, ...rel(f.in, s));
      gl.uniform1f(U.uRelief, f.relief);
      gl.uniform2f(U.uTexel, 2 / f.tex.w, 2 / f.tex.h);   // a wider step: the carving's form, not the image's grain
      gl.uniform2f(U.uMaskC, f.c[0], f.c[1]);
      gl.uniform2f(U.uMaskR, f.r[0], f.r[1]);
      gl.uniform2f(U.uMaskAB, f.ab[0], f.ab[1]);
      gl.uniform1f(U.uAlpha, a);
      gl.bindTexture(gl.TEXTURE_2D, f.tex.t);
      gl.drawArrays(gl.TRIANGLES, 0, 6);
    }

    // dust in the beam
    gl.blendFunc(gl.ONE, gl.ONE);
    gl.uniform1i(U.uMode, 2);
    gl.uniform4f(U.uRect, 0, 0, W, Hh);
    gl.drawArrays(gl.TRIANGLES, 0, 6);

    // the light also falls on the photo's glass (an HTML layer above the canvas)
    if (lux) lux.style.opacity = Math.max(0, Math.min(1, I * .85)).toFixed(3);
    raf = requestAnimationFrame(draw);
  };
  const wake = () => { if (!raf && visible && !document.hidden) raf = requestAnimationFrame(draw); };
  window.poisedStudioLight = { wake };                                // studio-gallery.js wakes it when the hero is uncovered

  Promise.all([loadTex('assets/studio-page/wall.jpg'), ...frameDefs.map(d => loadTex(d.src))]).then(([w, ...fts]) => {
    wallTex = w;
    frames = frameDefs.map((d, i) => ({ ...d, tex: fts[i] }));
    sec.prepend(canvas);
    size();
    sec.classList.add('is-gl');
    new ResizeObserver(() => { size(); wake(); }).observe(sec);
    new IntersectionObserver(([e]) => { visible = e.isIntersecting; wake(); }).observe(sec);
    document.addEventListener('visibilitychange', wake);
    canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); sec.classList.remove('is-gl'); cancelAnimationFrame(raf); raf = 0; visible = false; });
    wake();
  }).catch(err => console.warn('[studio-light] textures', err));
})();
