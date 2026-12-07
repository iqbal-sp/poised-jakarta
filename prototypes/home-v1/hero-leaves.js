/* Hero · Arc wall — a few real leaves carried by a soft breeze (three.js).
   Leaves: 8 scanned leaves (colour + alpha + normal) from Poly Haven "Island Tree 01" (CC0), atlas in
   assets/hero-arc/leaves-atlas.webp + leaves-normal.jpg. Each leaf is a small bent mesh, not a sprite:
     · shape     curled along its length, folded a little along the midrib, the tip flutters (vertex shader)
     · flight    one slow, breathing wind blows across the hero (reaching the right side a moment later); each
                 leaf is carried by it with inertia and falls like a leaf — a pendulum glide, lifting a touch at
                 the ends of a swing, rocking with it, leaning back, now and then turning over
     · light     warm sun from the top-left; each leaf throws a soft, pre-blurred shadow on the wall
     · gust      a quick sweep of the mouse: they hurry, tumble more, then settle
     · colour    some keep their olive green, some are dried towards ochre (per-leaf grade in the shader)
   The top layer of the hero (over the title / photos too). Leaves start at random spots, picked to stay spread out,
   and ease apart if they drift too close. The cursor brushes them: a leaf it touches is pushed away (harder when
   the cursor moves fast), spins and flutters, then settles. The first four are in the air with the photos. Renders only while the hero is on screen; not loaded for reduced motion or ?hero=rotunda. */
import * as THREE from './vendor/three.module.js';

const hero = document.querySelector('.sec--hero[data-hero="arc"]');
const canvas = hero && hero.querySelector('[data-leaves]');
if (canvas && !matchMedia('(prefers-reduced-motion: reduce)').matches) start();

function start() {
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'low-power', stencil: false });
  } catch (e) { return; }
  // small, soft subjects: 1.25× is plenty even on retina (a full-screen layer at 2× would cost 2.5× the pixels)
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.25));
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  const FOV = 30;
  const camera = new THREE.PerspectiveCamera(FOV, 1, 10, 6000);

  // light: warm sun from the top-left, in front of the wall
  scene.add(new THREE.HemisphereLight(0xfff4e6, 0xd8c2a2, 1.5));
  const sun = new THREE.DirectionalLight(0xfff0da, 1.9);
  sun.position.set(-550, 750, 1000);
  scene.add(sun, sun.target);
  // shadows are not a shadow map (a 1024² pass + blur every frame): each leaf throws a pre-blurred silhouette onto
  // the wall plane, offset along the sun's direction by its height and foreshortened with its tilt
  const SUN = { x: .55, y: -.75 };                     // wall offset per unit of height (from the sun at -550, 750, 1000)

  // ---- leaves ----
  const loader = new THREE.TextureLoader();
  const map = loader.load('assets/hero-arc/leaves-atlas.webp?v=1');
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  const normalMap = loader.load('assets/hero-arc/leaves-normal.webp?v=1');
  const shadeMap = loader.load('assets/hero-arc/leaves-shadow.webp?v=1');   // the atlas' alpha, blurred (256²)
  // each leaf's box in the 1024² atlas (px, top-left origin), tip up
  const BOXES = [[0, 20, 149, 523], [168, 20, 346, 402], [369, 31, 495, 487], [509, 0, 683, 372],
                 [710, 20, 836, 424], [17, 644, 187, 1024], [222, 590, 364, 1024], [403, 617, 575, 1024]];

  const rnd = (a, b) => a + Math.random() * (b - a);
  const shared = { uTime: { value: 0 } };

  const bend = (shader, u) => {
    Object.assign(shader.uniforms, shared, u);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
        uniform float uTime, uCurl, uFold, uFlutter, uPhase, uLen, uWid;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        float v = position.y / uLen + .5;                  // 0 stem … 1 tip
        float s = position.x / (uWid * .5);                // -1 … 1 across
        transformed.z += uCurl * (v - .35) * (v - .35) * uLen;                     // curls along its length
        transformed.z += uFold * abs(s) * uWid * .5;                               // folds along the midrib
        transformed.z += uFlutter * sin(v * 5.5 - uTime * 7. + uPhase) * v * v * uLen * .07;   // tip flutters`);
  };

  const leaves = [];
  const N = 8;
  for (let i = 0; i < N; i++) {
    const [x0, y0, x1, y1] = BOXES[(i * 3) % BOXES.length];
    const aspect = (x1 - x0) / (y1 - y0);
    const geo = new THREE.PlaneGeometry(aspect, 1, 6, 14);           // unit length; scaled per spawn
    const uv = geo.attributes.uv;
    for (let k = 0; k < uv.count; k++) {
      uv.setXY(k, (x0 + uv.getX(k) * (x1 - x0)) / 1024, 1 - (y1 - uv.getY(k) * (y1 - y0)) / 1024);
    }
    const u = { uCurl: { value: rnd(.15, .35) }, uFold: { value: rnd(.12, .3) }, uFlutter: { value: rnd(.6, 1) },
                uPhase: { value: rnd(0, 6.28) }, uLen: { value: 1 }, uWid: { value: aspect },
                uDry: { value: [0, .35, .8][i % 3] + rnd(-.1, .1) } };
    const mat = new THREE.MeshLambertMaterial({ map, normalMap, alphaTest: .5, side: THREE.DoubleSide, transparent: true });
    mat.onBeforeCompile = shader => {
      bend(shader, u);
      // grade: from its own olive green towards a dry ochre leaf
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform float uDry;')
        .replace('#include <map_fragment>', `#include <map_fragment>
          float lum = dot(diffuseColor.rgb, vec3(.299, .587, .114));
          vec3 olive = mix(diffuseColor.rgb, vec3(lum) * vec3(1.02, 1.0, .86), .3);
          vec3 dry = vec3(lum * 1.25 + .06, lum * 1.0 + .03, lum * .62);
          diffuseColor.rgb = mix(olive, dry, clamp(uDry, 0., 1.));`);
    };
    const mesh = new THREE.Mesh(geo, mat);
    // its shadow: the same box of the blurred atlas, with a margin so the blur isn't clipped
    const m = 22, sx0 = x0 - m, sy0 = y0 - m, sx1 = x1 + m, sy1 = y1 + m;
    const sgeo = new THREE.PlaneGeometry((sx1 - sx0) / (y1 - y0), (sy1 - sy0) / (y1 - y0));
    const suv = sgeo.attributes.uv;
    for (let k = 0; k < suv.count; k++) {
      suv.setXY(k, (sx0 + suv.getX(k) * (sx1 - sx0)) / 1024, 1 - (sy1 - suv.getY(k) * (sy1 - sy0)) / 1024);
    }
    const shade = new THREE.Mesh(sgeo, new THREE.MeshBasicMaterial({ color: 0x4a3726, alphaMap: shadeMap, transparent: true,
      opacity: 0, depthWrite: false }));
    shade.visible = false;
    scene.add(shade);
    mesh.rotation.order = 'ZXY';                                       // spin about its own axis, lean, then turn in the plane
    mesh.visible = false;
    scene.add(mesh);
    // the first four are already in the air and fade in with the photos (≈1s into the intro); the rest follow soon
    leaves.push({ mesh, mat, u, shade, first: i < 4, wait: i < 4 ? .7 + i * .25 : 1.8 + (i - 4) * rnd(.8, 1.4) });
  }

  // ---- size / camera: 1 world unit = 1 CSS px on the wall plane (z = 0), origin at the screen centre ----
  let W = 1, H = 1;
  const resize = () => {
    W = innerWidth; H = innerHeight;
    renderer.setSize(W, H, false);
    camera.aspect = W / H;
    camera.position.set(0, 0, (H / 2) / Math.tan(FOV * Math.PI / 360));
    camera.updateProjectionMatrix();
  };
  resize();
  addEventListener('resize', resize);

  // spread out, never in a clump: of a dozen random spots, take the one furthest from the other leaves
  const spread = (L, gen) => {
    const others = leaves.filter(o => o !== L && o.live);
    let best = gen(), bestD = -1;
    for (let k = 0; k < 12; k++) {
      const c = k ? gen() : best;
      let d = Infinity;
      for (const o of others) d = Math.min(d, Math.hypot(c.x - o.dx, c.y - o.dy));
      if (!others.length) d = Math.random();
      if (d > bestD) { bestD = d; best = c; }
    }
    return best;
  };
  const spawn = L => {
    const k = Math.min(1.25, Math.max(.8, W / 1440));                 // scale with the screen a little
    L.depth = rnd(.8, 1.2);
    L.len = rnd(40, 58) * L.depth * k;                                 // leaf length, CSS px
    L.mesh.scale.setScalar(L.len);
    L.z = rnd(70, 190);                                                // distance in front of the wall
    const c = L.first
      ? spread(L, () => ({ x: rnd(.04, .96) * W, y: rnd(.04, .8) * H }))   // already in the air when the hero opens
      : spread(L, () => ({ x: rnd(.02, .98) * W, y: -70 }));               // then from just above the frame
    L.first = false;
    L.x = c.x; L.y = c.y; L.dx = c.x; L.dy = c.y; L.live = true;
    L.vx = 0; L.vy = 0; L.fall = rnd(15, 22) * L.depth;
    L.w0 = rnd(1.0, 1.6); L.ph = rnd(0, 6.28); L.swing = rnd(.5, .9);
    L.sx = rnd(16, 30) * L.depth; L.sy = rnd(4, 9) * L.depth;
    L.tilt = rnd(-180, 180); L.rx0 = rnd(20, 50);
    L.ry = rnd(0, 360); L.spin = rnd(20, 50) * (Math.random() < .5 ? -1 : 1);
    L.kick = 0; L.flut = 0;                                            // what the cursor adds: spin, flutter
    L.n1 = rnd(0, 6.28); L.n2 = rnd(0, 6.28); L.age = 0;
  };
  leaves.forEach(spawn);
  if (location.search.includes('debugleaves')) window.__leaves = leaves;   // for checking in the console only

  // the cursor: position (canvas px) + velocity (px / s, smoothed)
  const P = { x: -1e4, y: -1e4, vx: 0, vy: 0, t: 0 };
  let gust = 0, lastX = null, clock = 0, onScreen = true, last = performance.now();
  let frames = 0, slow = 0, tuned = false;
  addEventListener('pointermove', e => {
    if (lastX !== null) gust = Math.max(-25, Math.min(60, gust + (e.clientX - lastX) * .45));
    lastX = e.clientX;
    const r = canvas.getBoundingClientRect(), now = performance.now();
    const x = (e.clientX - r.left) * (W / (r.width || W)), y = (e.clientY - r.top) * (H / (r.height || H));
    const dt = Math.max(.008, (now - P.t) / 1000);
    if (now - P.t < 200) {
      P.vx += ((x - P.x) / dt - P.vx) * .5; P.vy += ((y - P.y) / dt - P.vy) * .5;
    } else { P.vx = 0; P.vy = 0; }
    P.x = x; P.y = y; P.t = now;
  }, { passive: true });
  document.addEventListener('pointerleave', () => { P.x = P.y = -1e4; });
  new IntersectionObserver(([e]) => { onScreen = e.isIntersecting; }).observe(hero);
  // a calm breeze that wanders both ways around a light push to the right
  const breeze = t => 4 + 9 * Math.sin(t * .17) + 5 * Math.sin(t * .41 + 1.3) + 2 * Math.sin(t * 1.07 + .4);
  const D2R = Math.PI / 180;

  const frame = now => {
    requestAnimationFrame(frame);
    const dt = Math.min(.05, (now - last) / 1000); last = now;
    if (!onScreen) return;
    const o = canvas.style.opacity;                       // faded out with the hero (hero-arc.js 3): nothing to draw
    if (o !== '' && +o < .02) return;
    // a slow machine: after ~2s of frames, drop to 1× pixels and five leaves
    if (!tuned && ++frames > 40) {
      slow += dt;
      if (frames === 160) {
        tuned = true;
        if (slow / 120 > 1 / 42) { renderer.setPixelRatio(1); resize(); leaves.slice(5).forEach(L => { L.wait = Infinity; }); }
      }
    }
    clock += dt;
    shared.uTime.value = clock;
    gust *= Math.exp(-dt / 1.3);
    const g = Math.min(1, Math.abs(gust) / 40);
    const cursorLive = now - P.t < 450;
    const speed = Math.hypot(P.vx, P.vy);

    for (const L of leaves) {
      if (L.wait > 0) { L.wait -= dt; L.mesh.visible = L.shade.visible = false; continue; }
      L.mesh.visible = L.shade.visible = true;
      L.age += dt;
      const t = L.age;

      // the cursor: a leaf it touches is brushed away (more if the cursor moves fast), spins and flutters
      if (cursorLive) {
        const ox = L.dx - P.x, oy = L.dy - P.y, d = Math.hypot(ox, oy) || 1, R = L.len * .8 + 30;
        if (d < R) {
          const f = 1 - d / R, nx = ox / d, ny = oy / d;
          const push = (110 + speed * .3) * f;
          L.vx += (nx * push + P.vx * .5 * f) * dt * 5;
          L.vy += (ny * push + P.vy * .5 * f) * dt * 5;
          L.kick += (90 + speed * .25) * f * dt * 5 * (P.vx < 0 ? -1 : 1) * (ny < 0 ? -1 : 1);
          L.flut = Math.min(2.6, L.flut + f * dt * 28);
        }
      }
      L.vy *= Math.exp(-dt / .9);
      L.kick *= Math.exp(-dt / 1.4);
      L.flut *= Math.exp(-dt / 1.1);

      L.vx += ((breeze(clock - L.x / 420) + gust) * L.depth - L.vx) * (1 - Math.exp(-dt / .9));
      const p = L.w0 * t + L.ph, th = L.swing * Math.sin(p);
      L.x += L.vx * dt;
      L.y += (L.fall * (1 + .55 * Math.cos(2 * p)) + L.vy) * dt;
      const wob = Math.sin(t * 2.3 + L.n1) * .5 + Math.sin(t * 3.7 + L.n2) * .3;
      const x = L.x + L.sx * Math.sin(p) + wob * 2;
      const y = L.y - L.sy * Math.cos(2 * p) + wob * 1.5;
      L.dx = x; L.dy = y;
      L.ry += (L.spin * (1 + 2.2 * g) + L.kick * 2.2) * dt;
      L.tilt += L.kick * .6 * dt;
      L.mesh.position.set(x - W / 2, H / 2 - y, L.z);
      L.mesh.rotation.set(
        (L.rx0 + 22 * Math.sin(p + .8) + wob * 6 + L.flut * 8 * Math.sin(t * 9)) * D2R,   // lean back
        (L.ry + th * 25) * D2R,                                                         // turn over
        -(L.tilt + th * 52 + L.vx * .35 + wob * 4) * D2R);                             // rock with the swing, lean into the wind
      L.u.uFlutter.value += ((.7 + 1.6 * g + L.flut) - L.u.uFlutter.value) * .08;
      // fade in over the first 1.5s, out near the edges
      const edge = Math.min(1, (W + 30 - x) / 160, (x + 60) / 120, (H + 20 - y) / 160, (y + 110) / 80);
      L.mat.opacity = Math.min(1, t / 1.5) * Math.max(0, edge);
      // its shadow on the wall: offset along the sun by its height, turned with it, foreshortened by its tilt
      const rx = L.mesh.rotation.x, ry = L.mesh.rotation.y;
      L.shade.position.set(x - W / 2 + SUN.x * L.z, H / 2 - y + SUN.y * L.z, 0);
      L.shade.rotation.z = L.mesh.rotation.z;
      L.shade.scale.set(L.len * Math.max(.12, Math.abs(Math.cos(ry))), L.len * Math.max(.18, Math.abs(Math.cos(rx))), 1);
      L.shade.material.opacity = .2 * L.mat.opacity;
      if (x > W + 90 || x < -90 || y > H + 90 || y < -160) { L.live = false; spawn(L); L.wait = rnd(1, 4); }
    }

    // keep them apart: two leaves that drift too close ease away from each other
    for (let i = 0; i < leaves.length; i++) {
      const A = leaves[i];
      if (A.wait > 0) continue;
      for (let j = i + 1; j < leaves.length; j++) {
        const B = leaves[j];
        if (B.wait > 0) continue;
        const ox = A.dx - B.dx, oy = A.dy - B.dy, d = Math.hypot(ox, oy) || 1, S = (A.len + B.len) * .9 + 30;
        if (d < S) {
          const f = (1 - d / S) * 40 * dt * 4, nx = ox / d, ny = oy / d;
          A.vx += nx * f; A.vy += ny * f; B.vx -= nx * f; B.vy -= ny * f;
        }
      }
    }
    renderer.render(scene, camera);
  };
  requestAnimationFrame(frame);
}
