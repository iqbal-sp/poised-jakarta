/* Poised — Hero · Rotunda linen (three.js)
   Figma: Work-area-iqbal · "Hero · Rotunda linen — B" (1368:1371).

   A warm, empty rotunda (AI plate, no leaf shadows baked in) with linen banners hanging from the brass rail that
   wraps around the viewer: the centre banner is furthest, the sides come closer and turn in. Everything is drawn in
   one WebGL canvas so the cloth, the hardware and the maple shadow share one camera and one light.

   Space: world units = plate px (1536×864 plate). The camera sits on the plate's centre, P = 1020 in front of it,
   i.e. the Figma frame's 3D scene (perspective 1000 on the 1440×847 stage, plate drawn at 847/864).

   Pieces
     · plate      fullscreen quad (cover-fit like the stage), with the maple shadow multiplied onto the upper wall and
                  into the pool of sunlight on the floor
     · rail       a thin brass tube laid exactly over the rail in the plate (fitted from its pixels), so the ring clips
                  can wrap around it with real depth
     · banners    10 on the ring (the 5 photos, twice → endless loop), ~5 in view, each: ring clip on the rail → hook → two cords
                  → oak dowel through the sleeve → verlet cloth (13×27) with soft vertical folds
     · maple      one shadow mask, moved like the old hero's leaf shadow: drifts toward the cursor, rustles on fast
                  mouse moves, sways slowly — on the wall, the floor pool and across the cloth

   Interaction (cloth micro-interactions)
     · idle       a slow breeze through each banner, slightly out of phase
     · hover      the cloth gives way where the cursor touches it (faster cursor = deeper ripple), the ring clip
                  clinks on the rail and the banner swings a little
     · press      the linen gathers under the finger and lifts toward you; it falls back on release
     · drag       the banners glide along the rail (ring clips sliding), with inertia; the cloth lags and swings
                  behind the movement, then everything settles into the designed slots
     · click      a banner glides to the centre
   Reduced motion: no breeze, no drift; dragging still works but settles without swing. */
import * as THREE from './vendor/three.module.js';

const section = document.querySelector('.sec--hero');
const layer = section && section.querySelector('[data-museum]');
const canvas = layer && layer.querySelector('[data-museum-gl]');
if (canvas) init();

function init() {
  const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const FINE = matchMedia('(hover: hover) and (pointer: fine)').matches;
  const hit = layer.querySelector('[data-museum-hit]');

  /* ------------------------------------------------------------------ constants */
  const PW = 1536, PH = 864, PCX = 768, PCY = 432;   // plate px
  const STAGE_K = 847 / 864;                          // plate px → stage px when the plate covers the stage
  const P = 1000 / STAGE_K;                           // camera distance in plate px (Figma perspective 1000)
  // brass rail in the plate: y(t), t = (x - 768) / 768 — fitted to the rail's pixels (±0.5px)
  const RAIL = [-61.48420770544402, 0.4845271661346791, -108.94270991589815, -0.4908906553620227, 196.62863391200355];
  const railY = xs => { const t = (xs - PCX) / PCX; return (((RAIL[0] * t + RAIL[1]) * t + RAIL[2]) * t + RAIL[3]) * t + RAIL[4]; };

  // the arc: slot u → world x, depth z, yaw (deg). Slots −2…2 = Figma B (stage values / 0.98); ±3 sit off screen.
  const PATH_U = [-3, -2, -1, 0, 1, 2, 3];
  const PATH_X = [-780, -555, -357, 0, 357, 555, 780];
  const PATH_Z = [345, 153, -61, -255, -61, 153, 345];
  const PATH_R = [52, 38, 20, 0, -20, -38, -52];
  const N = 10, HALF = N / 2;                          // ring of 10 banners (the 5 photos twice), u wraps in [−5, 5)

  // banner build (world units ≈ plate px at depth 0)
  const CW = 150, CH = 290;                            // cloth
  const DOWEL = CW + 18, DROP = 24;                    // dowel length, V-cord drop from the hook eye
  const RING_R = 6, RING_T = 1.05, RAIL_R = 2.3;
  const EYE = RAIL_R + RING_R * 2 - RING_T + 7;        // rail centre → hook eye
  const COLS = 13, ROWS = 27;

  // the 5 class photos, repeated round the ring so it loops endlessly (slot u = −2 … 2 at rest = Figma B order)
  // the five pillars (as in Ch3 "Five ways to move"), each with a matching photo — placeholders, to be swapped
  const PHOTOS = ['assets/ch4/poised-barre.webp', 'assets/ch4/poised-reformer-pilates.webp', 'assets/ch4/mindful-vinyasa.webp',
                  'assets/ch4/raks-sharki.webp', 'assets/ch3/card-you.webp'];
  const photoIdx = i => ((i + 2) % PHOTOS.length + PHOTOS.length) % PHOTOS.length;
  const photoOf = i => PHOTOS[photoIdx(i)];
  // pillar names (Ch3) — printed on the cloth on hover
  const NAMES = ['Barre', 'Pilates', 'Yoga', 'Movements', 'You'];
  const FLOOR_Y = -117;                                // the floor plane (world), from the plate's skirting line

  /* ------------------------------------------------------------------ renderer + camera */
  THREE.ColorManagement.enabled = false;             // the plate & photos are display-referred: keep values as-is
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance' });
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
  renderer.setClearColor(0xFEF6EB, 1);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(40, 1, 10, 6000);
  camera.position.set(0, 0, P);

  const view = { w: 1, h: 1, ps: 1, dpr: 1 };         // css px, plate px → css px
  function resize() {
    const w = section.clientWidth, h = section.clientHeight;
    if (!w || !h) return;
    const hs = Math.min(w / 1440, h / 847);
    view.w = w; view.h = h; view.hs = hs;
    view.ps = Math.max(hs * STAGE_K, w / PW, h / PH); // like the stage, but always covering the screen
    view.dpr = Math.min(devicePixelRatio || 1, 2);
    renderer.setPixelRatio(view.dpr);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.fov = 2 * Math.atan((h / 2 / view.ps) / P) * 180 / Math.PI;
    camera.updateProjectionMatrix();
    U.uView.value.set(w, h); U.uPs.value = view.ps; U.uDpr.value = view.dpr;
    needsRender = true;
  }

  /* ------------------------------------------------------------------ textures */
  const loader = new THREE.TextureLoader();
  const tex = (src, repeat) => new Promise(res => loader.load(src, t => {
    t.flipY = false; t.colorSpace = THREE.NoColorSpace;
    t.anisotropy = 4; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter;
    if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; }
    res(t);
  }, undefined, () => res(null)));

  /* ------------------------------------------------------------------ shared uniforms */
  const U = {
    uView: { value: new THREE.Vector2(1, 1) }, uPs: { value: 1 }, uDpr: { value: 1 },
    uPlate: { value: null }, uMaple: { value: null }, uLinen: { value: null },
    uMapleM: { value: new THREE.Matrix3() },          // plate px → mask px (inverse of the layer's transform)
    uMapleM2: { value: new THREE.Matrix3() },         // same for the softer back canopy
    uFlutter: { value: 1.5 },                         // leaf shimmer amplitude (plate px)
    uCta: { value: 0 }, uCtaPx: { value: new THREE.Vector2(768, 770) },   // CTA hover (0..1, eased) + where it stands
    uPoolOff: { value: new THREE.Vector2() }, uTime: { value: 0 },
  };
  const SHADOW_GLSL = /* glsl */`
    uniform sampler2D uMaple; uniform mat3 uMapleM; uniform vec2 uView; uniform float uPs, uDpr;
    const vec3 SHADE = vec3(.80, .745, .70);           // warm taupe, like the leaf shadow on the cream wall
    uniform mat3 uMapleM2; uniform float uFlutter, uTime;
    // leaves rustle individually: a slow, soft warp of the mask (stronger while the cursor moves)
    vec2 flutter(vec2 px, float k) {
      return vec2(sin(px.y * .019 + uTime * 1.3) + sin(px.x * .011 - uTime * .8),
                  cos(px.x * .016 + uTime * 1.1) + sin(px.y * .013 + uTime * .7)) * uFlutter * k / vec2(1536., 864.);
    }
    // the mask repeats mirrored (no cut edges anywhere) and is read from a softer mip level → dappled penumbra
    float mapleAt(vec2 m, float soft) { return smoothstep(.05, .92, texture2D(uMaple, m, soft).r); }
    float maple(vec2 px) {                             // px = plate px → 0..1 shadow
      float near = mapleAt((uMapleM * vec3(px, 1.)).xy / vec2(1536., 864.) + flutter(px, 1.), 1.1);
      // a second, larger and softer canopy behind it (moves less: parallax) fills the gaps
      float far = mapleAt((uMapleM2 * vec3(px, 1.)).xy / vec2(1536., 864.) + flutter(px.yx * .7, .6), 2.6) * .5;
      return 1. - (1. - near) * (1. - far);
    }
    vec2 fragPlatePx() {                                // gl_FragCoord → plate px
      vec2 css = vec2(gl_FragCoord.x, uView.y * uDpr - gl_FragCoord.y) / uDpr;
      return (css - uView * .5) / uPs + vec2(768., 432.);
    }`;

  /* ------------------------------------------------------------------ plate (background) */
  const plateMat = new THREE.ShaderMaterial({
    uniforms: U, depthTest: false, depthWrite: false,
    vertexShader: /* glsl */`
      uniform vec2 uView; uniform float uPs; varying vec2 vPx;
      void main() {
        vPx = vec2(uv.x * 1536., (1. - uv.y) * 864.);
        vec2 css = uView * .5 + (vPx - vec2(768., 432.)) * uPs;
        gl_Position = vec4(css.x / uView.x * 2. - 1., 1. - css.y / uView.y * 2., 0., 1.);
      }`,
    fragmentShader: /* glsl */`
      uniform sampler2D uPlate; uniform vec2 uPoolOff; uniform float uCta; uniform vec2 uCtaPx; varying vec2 vPx;
      ${SHADOW_GLSL}
      void main() {
        vec3 c = texture2D(uPlate, vPx / vec2(1536., 864.)).rgb;
        float x = (vPx.x - 768.) / 768.;
        float floorY = 528. + 56. * x * x;             // wall/skirting line
        // upper wall: the canopy shadow (fades out before the skirting)
        float wall = maple(vPx) * .34 * (1. - smoothstep(floorY - 140., floorY - 20., vPx.y));
        // the pool of sunlight on the floor + the dais top: dappled by the same leaves, seen flat on the floor
        vec2 pc = (vPx - vec2(765., 678.)) / vec2(540., 92.);
        vec2 dc = (vPx - vec2(768., 584.)) / vec2(196., 22.);
        float inPool = max(1. - smoothstep(.62, 1.02, length(pc)), 1. - smoothstep(.75, 1.05, length(dc)));
        vec2 puv = vec2(.03 + (pc.x * .5 + .5) * .40, .02 + (pc.y * .5 + .5) * .52) + uPoolOff;
        float pool = mapleAt(puv, 1.6) * .5 * inPool;
        // sunbeam on the CTA: the room dims a touch, a shaft of sunlight falls from the skylight onto the button
        // and gathers in a warm pool round it on the floor; the leaf dapples inside the light open up
        vec2 cq = (vPx - uCtaPx) / vec2(310., 86.);
        float spot = exp(-dot(cq, cq) * 1.1);
        pool *= 1. - uCta * spot;
        c *= mix(vec3(1.), SHADE, clamp(wall + pool, 0., 1.));
        c *= 1. - uCta * .13 * (1. - spot);
        vec2 A = vec2(uCtaPx.x - 170., -90.), AB = uCtaPx - A;                 // skylight (up-left) → button
        float tt = clamp(dot(vPx - A, AB) / dot(AB, AB), 0., 1.);
        float d = length(vPx - (A + AB * tt)), w = mix(46., 190., tt);
        float haze = .72 + .28 * sin(vPx.x * .028 + vPx.y * .011 + uTime * .55) * sin(vPx.y * .019 - uTime * .37);
        float shaft = (1. - smoothstep(w * .2, w, d)) * smoothstep(.02, .4, tt) * haze;
        vec3 warm = vec3(1., .95, .87);
        float add = uCta * min(1., spot * .34 + shaft * .2);
        c = mix(c, warm, add * (1. - .35 * c.r));                                // warm light, gentler on what's already bright
        gl_FragColor = vec4(c, 1.);
      }`,
  });
  const plate = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), plateMat);
  plate.frustumCulled = false; plate.renderOrder = -10;
  scene.add(plate);

  /* ------------------------------------------------------------------ the arc */
  const cr = (p0, p1, p2, p3, t) => {               // uniform Catmull-Rom
    const t2 = t * t, t3 = t2 * t;
    return .5 * (2 * p1 + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3);
  };
  const sample = (arr, u) => {
    const last = PATH_U.length - 1;
    if (u <= PATH_U[0]) return arr[0] + (arr[0] - arr[1]) * (PATH_U[0] - u);
    if (u >= PATH_U[last]) return arr[last] + (arr[last] - arr[last - 1]) * (u - PATH_U[last]);
    const i = Math.floor(u - PATH_U[0]), t = u - PATH_U[i];
    const g = k => arr[Math.max(0, Math.min(last, k))];
    return cr(g(i - 1), g(i), g(i + 1), g(i + 2), t);
  };
  // the rail point (ring centre line) for slot u, laid so it projects exactly onto the plate's rail
  const anchorAt = (u, out = new THREE.Vector3()) => {
    const X = sample(PATH_X, u), Z = sample(PATH_Z, u);
    const s = P / (P - Z), xs = PCX + X * s;
    return out.set(X, -(railY(xs) - PCY) / s, Z);
  };
  const yawAt = u => sample(PATH_R, u) * Math.PI / 180;

  /* ------------------------------------------------------------------ materials */
  const brass = new THREE.MeshPhongMaterial({ color: 0xB28A4C, specular: 0xFFE3A6, shininess: 70, emissive: 0x2A1A08 });
  const oak = new THREE.MeshPhongMaterial({ color: 0xC59C70, specular: 0x3A2A1A, shininess: 18, emissive: 0x1E130A });
  const cordMat = new THREE.MeshPhongMaterial({ color: 0xE6D8C2, specular: 0x111111, shininess: 6, emissive: 0x2A241C });
  scene.add(new THREE.HemisphereLight(0xFFF4E4, 0xC9AE90, 1.05));
  const sun = new THREE.DirectionalLight(0xFFF0D6, 1.25);
  sun.position.set(-0.35, 0.85, 0.55);
  scene.add(sun);

  // rail tube over the plate's rail
  {
    const pts = [];
    for (let u = -3.45; u <= 3.45; u += .03) pts.push(anchorAt(u));
    const tube = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 460, RAIL_R, 10), brass);
    tube.renderOrder = 1;
    scene.add(tube);
  }

  // soft wall shadow behind each banner
  const shadowTex = (() => {
    const c = document.createElement('canvas'); c.width = 128; c.height = 256;
    const x = c.getContext('2d');
    x.filter = 'blur(13px)'; x.fillStyle = '#000'; x.fillRect(30, 26, 68, 204);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.NoColorSpace; return t;
  })();
  const shadowMat = new THREE.MeshBasicMaterial({ color: 0x3B291C, alphaMap: shadowTex, transparent: true, opacity: .2, depthWrite: false });

  /* ------------------------------------------------------------------ cloth material */
  const clothVS = /* glsl */`
    varying vec2 vUv; varying vec3 vN;
    void main() {
      vUv = uv;
      vN = normalize(mat3(modelMatrix) * normal);
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
    }`;
  const clothFS = /* glsl */`
    uniform sampler2D uLinen, uPhoto, uName; uniform float uHasPhoto; uniform vec2 uPhotoScale; uniform float uHover, uCta, uHasName;
    varying vec2 vUv; varying vec3 vN;
    ${SHADOW_GLSL}
    const float TOP = 18. / 290., BOT = 1. - 9. / 290.;
    void main() {
      vec2 uv = vUv;
      vec3 lin = texture2D(uLinen, uv * vec2(150. / 190., 290. / 190.)).rgb;
      float weave = dot(lin, vec3(.3333)) - .86;
      vec3 base = lin * vec3(1.03, 1.01, .985);
      vec3 col = base;
      if (uHasPhoto > .5 && gl_FrontFacing) {
        vec2 pu = vec2(uv.x, (uv.y - TOP) / (BOT - TOP));
        vec2 aa = fwidth(vec2(uv.x, pu.y)) * 1.2;                      // anti-aliased print edges
        float inP = smoothstep(0., aa.y, pu.y) * smoothstep(1., 1. - aa.y, pu.y)
                  * smoothstep(.035, .035 + aa.x, uv.x) * smoothstep(.965, .965 - aa.x, uv.x);
        vec2 puv = (vec2((pu.x - .035) / .93, pu.y) - .5) * uPhotoScale + .5;
        vec3 ph = texture2D(uPhoto, puv).rgb;
        col = mix(col, base * mix(vec3(1.), ph * 1.06, .94), inP);   // ink printed into the linen (multiply)
        // hover: the class name appears on the cloth (it folds and sways with it), over a soft scrim at the hem
        if (uHasName > .5 && uHover > .001) {
          col *= 1. - uHover * .4 * smoothstep(.42, .97, uv.y) * inP;
          vec2 nb = vec2((uv.x - .04) / .92, (uv.y - .705) / .25 + (1. - uHover) * .14);
          if (nb.x > 0. && nb.x < 1. && nb.y > 0. && nb.y < 1.)
            col = mix(col, vec3(1., .975, .94), texture2D(uName, nb).r * uHover);
        }
      }
      col += weave * .3;                                                // the weave shows through the print
      col *= 1. - .12 * (1. - smoothstep(0., TOP, uv.y));               // sleeve around the dowel
      col *= 1. - .07 * smoothstep(BOT, 1., uv.y);                      // hem
      vec3 n = normalize(vN); if (!gl_FrontFacing) { n = -n; col = base * .9 + weave * .25; }
      vec3 L = normalize(vec3(-.35, .62, .7));
      float wrap = clamp(dot(n, L) * .5 + .5, 0., 1.);
      col *= mix(.72, 1.07, wrap * wrap);
      col += vec3(1., .96, .9) * pow(clamp(dot(n, normalize(L + vec3(0., 0., 1.))), 0., 1.), 24.) * .05;  // soft sheen
      col *= mix(vec3(1.), SHADE, maple(fragPlatePx()) * .34);
      col *= 1. - uCta * .13;                                          // the room dims while the sun finds the CTA
      gl_FragColor = vec4(col, 1.);
    }`;

  // soft reflection of a banner in the polished travertine: blurred (low mips), faint, fading with distance from the
  // wall; nothing is reflected where the dais stands in front
  const reflFS = /* glsl */`
    uniform sampler2D uLinen, uPhoto; uniform float uHasPhoto, uCta; uniform vec2 uPhotoScale;
    varying vec2 vUv; varying vec3 vN;
    ${SHADOW_GLSL}
    const float TOP = 18. / 290., BOT = 1. - 9. / 290.;
    void main() {
      vec2 px = fragPlatePx();
      float x = (px.x - 768.) / 768.;
      float d = px.y - (530. + 56. * x * x);                       // below the skirting line
      if (d < 0.) discard;
      vec2 q = px - vec2(768., 0.);
      bool dais = (q.x * q.x / 40000. + (px.y - 584.) * (px.y - 584.) / 676. < 1.)
               || (abs(q.x) < 200. && px.y > 584. && px.y < 642.)
               || (q.x * q.x / 55696. + (px.y - 628.) * (px.y - 628.) / 729. < 1.)
               || (abs(q.x) < 236. && px.y > 628. && px.y < 694.);
      if (dais) discard;
      vec3 lin = texture2D(uLinen, vUv * vec2(150. / 190., 290. / 190.), 2.).rgb;
      vec3 col = lin;
      if (uHasPhoto > .5) {
        vec2 pu = vec2(vUv.x, (vUv.y - TOP) / (BOT - TOP));
        float inP = smoothstep(-.02, .02, pu.y) * smoothstep(1.02, .98, pu.y) * smoothstep(.02, .06, vUv.x) * smoothstep(.98, .94, vUv.x);
        vec2 puv = (vec2((pu.x - .035) / .93, pu.y) - .5) * uPhotoScale + .5;
        col = mix(col, lin * texture2D(uPhoto, puv, 3.).rgb * 1.06, inP);
      }
      // strongest by the reflected hem, fading toward the (reflected) top of the cloth and further into the room
      float a = .34 * pow(vUv.y, 2.) * smoothstep(0., 14., d) * exp(-d / 320.) * (1. - uCta * .35);
      a *= smoothstep(1., .9, vUv.y) * smoothstep(0., .14, vUv.x) * smoothstep(1., .86, vUv.x);   // feathered (honed stone blurs)
      gl_FragColor = vec4(col * .95, a);
    }`;
  const MIRROR = new THREE.Matrix4().makeTranslation(0, 2 * FLOOR_Y, 0).multiply(new THREE.Matrix4().makeScale(1, -1, 1));

  /* ------------------------------------------------------------------ banners */
  const tmpV3 = new THREE.Vector3();
  const tmpV = new THREE.Vector3(), tmpV2 = new THREE.Vector3(), tmpQ = new THREE.Quaternion(), Z_AXIS = new THREE.Vector3(0, 0, 1);
  const G = 1700;                                     // gravity, units/s²

  function cordBetween(a, b, r) {                     // a thin cylinder from a to b
    const len = a.distanceTo(b);
    const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, 6, 1), cordMat);
    m.position.copy(a).add(b).multiplyScalar(.5);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), tmpV.copy(b).sub(a).normalize());
    return m;
  }

  class Banner {
    constructor(i) {
      this.i = i; this.base = i - HALF; this.u = this.base; this.phase = i * 1.7 + .4;
      // hardware
      this.ring = new THREE.Mesh(new THREE.TorusGeometry(RING_R, RING_T, 10, 30), brass);
      scene.add(this.ring);
      this.pivot = new THREE.Group(); this.pivot.rotation.order = 'YXZ'; scene.add(this.pivot);
      const hook = new THREE.Mesh(new THREE.CylinderGeometry(.75, .75, 7, 6), brass);
      hook.position.y = 3.5; this.pivot.add(hook);
      const eye = new THREE.Mesh(new THREE.TorusGeometry(1.6, .55, 6, 14), brass);
      eye.position.y = -.4; this.pivot.add(eye);
      const half = DOWEL / 2 - 5;
      this.pivot.add(cordBetween(new THREE.Vector3(0, -1, 0), new THREE.Vector3(-half, -DROP, 0), .55));
      this.pivot.add(cordBetween(new THREE.Vector3(0, -1, 0), new THREE.Vector3(half, -DROP, 0), .55));
      const dowel = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 2.4, DOWEL, 12), oak);
      dowel.rotation.z = Math.PI / 2; dowel.position.y = -DROP - 2; this.pivot.add(dowel);
      for (const sx of [-1, 1]) {
        const cap = new THREE.Mesh(new THREE.CylinderGeometry(2.9, 2.9, 3.5, 12), brass);
        cap.rotation.z = Math.PI / 2; cap.position.set(sx * (DOWEL / 2 + 1.5), -DROP - 2, 0); this.pivot.add(cap);
      }
      this.cloth = new THREE.Group(); this.cloth.position.y = -DROP - 3.5; this.pivot.add(this.cloth);
      const sh = new THREE.Mesh(new THREE.PlaneGeometry(CW + 70, CH + 80), shadowMat);
      sh.position.set(7, -CH / 2 - 12, -18); sh.renderOrder = 2; this.cloth.add(sh);

      // cloth particles (local to this.cloth: x across, y down from the dowel, z toward the viewer)
      const n = COLS * ROWS;
      this.pos = new Float32Array(n * 3); this.prev = new Float32Array(n * 3); this.rest = new Float32Array(n * 3);
      for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
        const k = (r * COLS + c) * 3;
        this.rest[k] = (c / (COLS - 1) - .5) * CW; this.rest[k + 1] = -(r / (ROWS - 1)) * CH; this.rest[k + 2] = 0;
      }
      this.pos.set(this.rest); this.prev.set(this.rest);
      // constraints: structural, shear, bend (every other)
      const cons = [];
      const add = (a, b, k) => { const ax = a * 3, bx = b * 3;
        cons.push(a, b, Math.hypot(this.rest[ax] - this.rest[bx], this.rest[ax + 1] - this.rest[bx + 1]), k); };
      for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
        const id = r * COLS + c;
        if (c < COLS - 1) add(id, id + 1, 1);
        if (r < ROWS - 1) add(id, id + COLS, 1);
        if (c < COLS - 1 && r < ROWS - 1) { add(id, id + COLS + 1, .7); add(id + 1, id + COLS, .7); }
        if (c < COLS - 2) add(id, id + 2, .35);
        if (r < ROWS - 2) add(id, id + COLS * 2, .35);
      }
      this.cons = new Float32Array(cons);
      // render geometry (sim position + a soft fold profile)
      const geo = new THREE.PlaneGeometry(CW, CH, COLS - 1, ROWS - 1);
      this.attr = geo.attributes.position; this.attr.setUsage(THREE.DynamicDrawUsage);
      // PlaneGeometry: rows top→bottom, uv.y 1 at the top → flip so v = 0 at the top (matches the shader)
      const uv = geo.attributes.uv; for (let k = 0; k < uv.count; k++) uv.setY(k, 1 - uv.getY(k));
      this.fold = new Float32Array(n);
      for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
        const x = c / (COLS - 1), v = r / (ROWS - 1);
        const amp = 1.2 + 4.2 * Math.pow(v, .8);
        this.fold[r * COLS + c] = amp * (Math.sin(x * Math.PI * 4.2 + this.phase) * .7 + Math.sin(x * Math.PI * 9.1 + this.phase * 2.3) * .3);
      }
      this.mat = new THREE.ShaderMaterial({
        side: THREE.DoubleSide, vertexShader: clothVS, fragmentShader: clothFS,
        uniforms: { ...U, uPhoto: { value: null }, uHasPhoto: { value: 0 }, uPhotoScale: { value: new THREE.Vector2(1, 1) },
                    uHover: { value: 0 }, uName: { value: null }, uHasName: { value: 0 } },
      });
      this.mesh = new THREE.Mesh(geo, this.mat); this.mesh.renderOrder = 3; this.mesh.frustumCulled = false;
      this.cloth.add(this.mesh);
      // its reflection in the floor (same geometry, mirrored; matrix set each frame)
      this.refl = new THREE.Mesh(geo, new THREE.ShaderMaterial({
        side: THREE.DoubleSide, transparent: true, depthWrite: false, depthTest: false, vertexShader: clothVS, fragmentShader: reflFS,
        uniforms: { ...U, uPhoto: this.mat.uniforms.uPhoto, uHasPhoto: this.mat.uniforms.uHasPhoto, uPhotoScale: this.mat.uniforms.uPhotoScale },
      }));
      this.refl.matrixAutoUpdate = false; this.refl.matrixWorldAutoUpdate = false; this.refl.frustumCulled = false; this.refl.renderOrder = 0;
      scene.add(this.refl);
      // dynamics
      this.swing = { x: 0, vx: 0, z: 0, vz: 0 };       // pendulum about the hook eye
      this.ringSpin = 0; this.ringV = 0;                // ring clip rocking on the rail
      this.wp = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];  // anchor history (world)
      this.acc = new THREE.Vector3();
      this.fresh = true;
      this.gust = 0; this.gustT0 = -1; this.gustClink = false;   // a passing breeze (CTA hover)
      this.sWind = 0;                                             // air pushed in by scrolling
      this.hoverAmt = 0;                                          // name on the cloth (eased)
      this.writeGeometry();
    }
    setPhoto(t) {
      if (!t) return;
      this.mat.uniforms.uPhoto.value = t; this.mat.uniforms.uHasPhoto.value = 1;
      const printAspect = (CW * .93) / (CH * (1 - 27 / 290)), imgAspect = t.image.width / t.image.height;
      this.mat.uniforms.uPhotoScale.value.set(Math.min(1, printAspect / imgAspect), Math.min(1, imgAspect / printAspect));
      needsRender = true;
    }
    reset() {
      this.pos.set(this.rest); this.prev.set(this.rest);
      this.swing.x = this.swing.vx = this.swing.z = this.swing.vz = 0; this.fresh = true;
    }
    place(dt) {
      const a = anchorAt(this.u, this.wp[0]);
      // ring: axis along the rail, hanging just under it, rocking a little about the rail
      const t1 = anchorAt(this.u + .01, tmpV), t0 = anchorAt(this.u - .01, tmpV2);
      const tan = t1.sub(t0).normalize();
      this.ring.quaternion.setFromUnitVectors(Z_AXIS, tan);
      const drop = RAIL_R + RING_R - RING_T - RAIL_R * .35;
      // the hang vector (0, −drop, 0) rotated about the rail tangent by ringSpin (Rodrigues)
      const rs = this.ringSpin, cs = Math.cos(rs), sn = Math.sin(rs), kd = -drop * tan.y * (1 - cs);
      this.ring.position.set(a.x + tan.z * drop * sn + tan.x * kd, a.y - drop * cs + tan.y * kd, a.z - tan.x * drop * sn + tan.z * kd);
      this.ring.rotateOnWorldAxis(tan, rs);
      // pivot (hook eye)
      this.pivot.position.set(this.ring.position.x, this.ring.position.y - (RING_R - RING_T) - 7.5, this.ring.position.z);
      this.pivot.rotation.set(this.swing.x, yawAt(this.u), this.swing.z);
      // anchor acceleration (world), smoothed
      if (this.fresh) { this.wp[1].copy(a); this.wp[2].copy(a); this.acc.set(0, 0, 0); this.fresh = false; }
      else if (dt > 0) {
        tmpV.copy(a).addScaledVector(this.wp[1], -2).add(this.wp[2]).multiplyScalar(1 / (dt * dt));
        this.acc.lerp(tmpV.clampLength(0, 4000), 1 - Math.exp(-dt / .09));   // smoothed: no spikes
        this.wp[2].copy(this.wp[1]); this.wp[1].copy(a);
      }
    }
    simulate(dt, t, breeze) {
      const sw = this.swing;
      // pendulum about the eye: driven by the anchor's acceleration (in the banner's facing frame) + a slow breeze
      const yaw = yawAt(this.u), cy = Math.cos(yaw), sy = Math.sin(yaw);
      const axLocal = this.acc.x * cy - this.acc.z * sy, azLocal = this.acc.x * sy + this.acc.z * cy;
      const w0 = 2.2, zeta = REDUCED ? 1 : .24, L = 170;
      const bz = breeze * (Math.sin(t * .42 + this.phase) * .65 + Math.sin(t * .83 + this.phase * 1.9) * .35);
      // scroll air: spreads outward from the room's centre → left banners swing left, right ones right (+ a little back)
      const out = Math.sign(this.wp[0].x || 1) * Math.min(1, Math.abs(this.wp[0].x) / 300 + .35);
      sw.vx += (-w0 * w0 * sw.x - 2 * zeta * w0 * sw.vx + azLocal / L * .4 + bz * .035 + (this.gust + this.sWind * .6) * .0011) * dt;
      sw.vz += (-w0 * w0 * sw.z - 2 * zeta * w0 * sw.vz - axLocal / L * .4 + this.sWind * out * .0012) * dt;
      sw.x = THREE.MathUtils.clamp(sw.x + sw.vx * dt, -.14, .14);
      sw.z = THREE.MathUtils.clamp(sw.z + sw.vz * dt, -.1, .1);
      // ring rocking (spring)
      this.ringV += (-38 * this.ringSpin - 4.2 * this.ringV - azLocal * .0004) * dt;
      this.ringSpin = THREE.MathUtils.clamp(this.ringSpin + this.ringV * dt, -.5, .5);

      // gravity + inertia in cloth space
      this.cloth.updateWorldMatrix(true, false);
      tmpQ.setFromRotationMatrix(this.cloth.matrixWorld).invert();
      const g = tmpV.set(0, -G, 0).applyQuaternion(tmpQ);
      const inert = tmpV2.copy(this.acc).multiplyScalar(-.17).applyQuaternion(tmpQ);
      // the breeze blows left → right and a little away from the viewer (world), felt in cloth space
      const so = Math.sign(this.wp[0].x || 1);
      const gust = tmpV3.set(this.gust + this.sWind * so * .7, this.sWind * .12, -this.gust * .6 - this.sWind * .55).applyQuaternion(tmpQ);
      const p = this.pos, q = this.prev, dt2 = dt * dt, damp = REDUCED ? .9 : .984;
      for (let r = 1; r < ROWS; r++) {
        const v = r / (ROWS - 1);
        for (let c = 0; c < COLS; c++) {
          const k = (r * COLS + c) * 3, x = c / (COLS - 1);
          // a slow breeze: a long wave travelling down the cloth + a lazier sideways ripple (no fast flutter)
          const wind = breeze * v * (Math.sin(t * .62 + this.phase - v * 2.2 + x * 1.1) * 30 + Math.sin(t * .31 + x * 3.2 + this.phase * 1.7) * 12);
          const gw = v * (.75 + .25 * Math.sin(t * 2.3 + x * 3.1 + v * 2. + this.phase));
          const ax = g.x + inert.x + gust.x * gw, ay = g.y + inert.y, az = g.z + inert.z + wind + gust.z * gw;
          const px = p[k], py = p[k + 1], pz = p[k + 2];
          p[k] += (px - q[k]) * damp + ax * dt2;
          p[k + 1] += (py - q[k + 1]) * damp + ay * dt2;
          p[k + 2] += (pz - q[k + 2]) * damp + az * dt2;
          q[k] = px; q[k + 1] = py; q[k + 2] = pz;
        }
      }
    }
    solve() {
      const p = this.pos, C = this.cons, rest = this.rest;
      for (let it = 0; it < 6; it++) {
        for (let j = 0; j < C.length; j += 4) {
          const a = C[j] * 3, b = C[j + 1] * 3, len0 = C[j + 2], kk = C[j + 3];
          const dx = p[b] - p[a], dy = p[b + 1] - p[a + 1], dz = p[b + 2] - p[a + 2];
          const d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-6;
          const f = (d - len0) / d * .5 * kk;
          const pa = a < COLS * 3, pb = b < COLS * 3;      // row 0 is pinned to the dowel
          if (!pa && !pb) { p[a] += dx * f; p[a + 1] += dy * f; p[a + 2] += dz * f; p[b] -= dx * f; p[b + 1] -= dy * f; p[b + 2] -= dz * f; }
          else if (pa && !pb) { p[b] -= dx * f * 2; p[b + 1] -= dy * f * 2; p[b + 2] -= dz * f * 2; }
          else if (!pa && pb) { p[a] += dx * f * 2; p[a + 1] += dy * f * 2; p[a + 2] += dz * f * 2; }
        }
        for (let k = 0; k < COLS * 3; k++) p[k] = rest[k];
      }
    }
    writeGeometry() {
      const p = this.pos, f = this.fold, a = this.attr.array;
      for (let i = 0, n = COLS * ROWS; i < n; i++) {
        a[i * 3] = p[i * 3]; a[i * 3 + 1] = p[i * 3 + 1]; a[i * 3 + 2] = p[i * 3 + 2] + f[i];
      }
      this.attr.needsUpdate = true;
      this.mesh.geometry.computeVertexNormals();
      this.mesh.geometry.computeBoundingSphere();
    }
    // cursor touches the cloth at local point (lx, ly): push the linen back, drag it along the cursor's motion
    touch(lx, ly, push, dragX, dragY, radius) {
      const p = this.pos, R2 = radius * radius;
      for (let r = 1; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
        const k = (r * COLS + c) * 3;
        const dx = p[k] - lx, dy = p[k + 1] - ly, d2 = dx * dx + dy * dy;
        if (d2 > R2) continue;
        const w = (1 - Math.sqrt(d2) / radius) ** 2 * Math.min(1, r / 3);
        p[k + 2] -= push * w; p[k] += dragX * w; p[k + 1] += dragY * w;
      }
    }
    // pressed: gather the linen toward the finger and lift it toward the viewer
    gather(lx, ly, amt) {
      const p = this.pos, R = 58, R2 = R * R;
      for (let r = 1; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
        const k = (r * COLS + c) * 3;
        const dx = lx - p[k], dy = ly - p[k + 1], d2 = dx * dx + dy * dy;
        if (d2 > R2) continue;
        const w = (1 - Math.sqrt(d2) / R) ** 1.5 * Math.min(1, r / 3);
        p[k] += dx * .05 * w * amt; p[k + 1] += dy * .05 * w * amt; p[k + 2] += 1.1 * w * amt;
      }
    }
  }

  const banners = Array.from({ length: N }, (_, i) => new Banner(i));

  /* ------------------------------------------------------------------ maple shadow layer (cursor-driven) */
  // same feel as the old hero leaf shadow (main.js §1): drift toward the cursor, a velocity "rustle", a slow sway.
  // soft and slow: the canopy drifts toward the cursor on a critically damped spring (no abrupt starts), a moving
  // cursor stirs a gentle "breeze" that pushes the canopy a few px and makes the leaves shimmer, then it settles.
  const spring = (st, target, w, z, dt) => { st.v += (w * w * (target - st.x) - 2 * z * w * st.v) * dt; st.x += st.v * dt; };
  const leaf = { tx: 0, ty: 0, tr: 0, dx: { x: 0, v: 0 }, dy: { x: 0, v: 0 }, dr: { x: 0, v: 0 },
                 wind: { x: 0, v: 0 }, energy: 0, dirX: 0 };
  const DRIFT = { x: 26 / STAGE_K, y: 15 / STAGE_K, rot: .45 * Math.PI / 180 };
  const M = {
    mul: (a, b) => [a[0] * b[0] + a[1] * b[3], a[0] * b[1] + a[1] * b[4], a[0] * b[2] + a[1] * b[5] + a[2],
                    a[3] * b[0] + a[4] * b[3], a[3] * b[1] + a[4] * b[4], a[3] * b[2] + a[4] * b[5] + a[5]],
    t: (x, y) => [1, 0, x, 0, 1, y], r: a => [Math.cos(a), -Math.sin(a), 0, Math.sin(a), Math.cos(a), 0],
    s: k => [k, 0, 0, 0, k, 0],
    about: (cx, cy, m) => M.mul(M.mul(M.t(cx, cy), m), M.t(-cx, -cy)),
  };
  function updateMaple(dt, t) {
    const n = Math.min(4, Math.ceil(dt / (1 / 120))), h = dt / n;
    for (let k = 0; k < n; k++) {
      spring(leaf.dx, leaf.tx, 1.9, 1, h); spring(leaf.dy, leaf.ty, 1.9, 1, h); spring(leaf.dr, leaf.tr, 1.6, 1, h);
      spring(leaf.wind, leaf.energy * leaf.dirX, 2.4, .55, h);       // a slight, soft overshoot, like branches
    }
    // breeze energy from the (smoothed) cursor speed; fades out over ~1s once the cursor rests
    const sp = Math.min(1, Math.hypot(ptr.sx, ptr.sy) / 1400);
    leaf.energy += (sp - leaf.energy) * (1 - Math.exp(-dt / (sp > leaf.energy ? .25 : .9)));
    if (Math.abs(ptr.sx) > 30) leaf.dirX += (Math.sign(ptr.sx) - leaf.dirX) * (1 - Math.exp(-dt / .3));
    U.uFlutter.value = REDUCED ? 0 : 1.4 + leaf.energy * 4.5;
    const deg = Math.PI / 180, sw = REDUCED ? 0 : Math.sin(t * 2 * Math.PI / 16), sw2 = REDUCED ? 0 : Math.sin(t * 2 * Math.PI / 21 + 1.3);
    const w = leaf.wind.x;
    // everything pivots near the top centre (where the canopy hangs), so far edges never swing by large amounts
    const drift = M.about(PCX, PCY, M.mul(M.mul(M.t(leaf.dx.x + w * 9, leaf.dy.x), M.r(leaf.dr.x + w * .25 * deg)), M.s(1.08)));
    const swayM = M.about(PCX, -60, M.mul(M.t(sw * 3, sw2 * 2), M.r(sw * .22 * deg)));
    const toInv = (m, out) => out.set(m[0], m[1], m[2], m[3], m[4], m[5], 0, 0, 1).invert();
    const base = M.about(PCX, -30, M.s(.86));         // canopy a little smaller, gathered toward the top
    toInv(M.mul(M.mul(drift, swayM), base), U.uMapleM.value);   // (mask px → plate px)⁻¹
    // back canopy: bigger, shifted, mirrored, and it follows at ~55% (further from the light → parallax)
    const drift2 = M.about(PCX, PCY, M.mul(M.t((leaf.dx.x + w * 9) * .55, leaf.dy.x * .55), M.r(leaf.dr.x * .5)));
    const base2 = M.about(PCX, -80, M.mul(M.t(-330, 20), M.mul(M.s(1.45), [-1, 0, 0, 0, 1, 0])));
    toInv(M.mul(M.mul(drift2, swayM), base2), U.uMapleM2.value);
    // the floor pool dapples shift with the same drift (seen flat, so mostly sideways)
    U.uPoolOff.value.set(-(leaf.dx.x + w * 9 + sw * 3) / PW * .4, -leaf.dy.x / PH * .25);
  }

  /* ------------------------------------------------------------------ pointer + slide */
  // sx/sy = cursor velocity (px/s), measured once per frame and low-passed → no spikes from uneven mouse events
  const ptr = { x: 0, y: 0, px: 0, py: 0, in: false, sx: 0, sy: 0, down: false, dragging: false, x0: 0, o0: 0, pressed: null };
  // o = where the ring is drawn; goal = where the hand/trackpad put it. o follows goal on a spring, so the banners
  // never jump between mouse events; v is the ring's own (smooth) velocity, carried into the glide on release.
  const slide = { o: 0, v: 0, goal: 0, target: 0, mode: 'rest' };   // mode: rest | drag | glide | settle
  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  let hover = null;                                   // { b, lx, ly }

  const local = e => { const r = section.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  const blocked = e => !!(e.target.closest && e.target.closest('a, button, [data-menu-open], .menu-panel'));

  section.addEventListener('pointermove', e => {
    const [x, y] = local(e);
    if (!ptr.in) { ptr.px = x; ptr.py = y; }
    ptr.x = x; ptr.y = y; ptr.in = true;
    const nx = (x / view.w) * 2 - 1, ny = (y / view.h) * 2 - 1;
    leaf.tx = nx * DRIFT.x; leaf.ty = ny * DRIFT.y; leaf.tr = nx * DRIFT.rot;
    if (ptr.down) {
      const dx = x - ptr.x0;
      if (!ptr.dragging && Math.abs(dx) > 6) { ptr.dragging = true; ptr.pressed = null; slide.mode = 'drag'; section.classList.add('is-dragging'); }
      if (ptr.dragging) slide.goal = ptr.o0 + dx / (330 * view.ps);
    }
    awake();
  }, { passive: true });
  section.addEventListener('pointerleave', () => {
    ptr.in = false; leaf.tx = leaf.ty = leaf.tr = 0; setHover(null); awake();
  });
  section.addEventListener('pointerdown', e => {
    if (blocked(e) || e.button !== 0) return;
    const [x, y] = local(e);
    ptr.down = true; ptr.dragging = false; ptr.x0 = x; ptr.o0 = slide.o;   // catch the ring wherever it is (mid-glide too)
    slide.goal = ptr.o0;
    ptr.pressed = hover ? { b: hover.b } : null;
    if (hover) hover.b.ringV += 1.6;
    try { section.setPointerCapture(e.pointerId); } catch (_) {}
    awake();
  });
  const release = e => {
    if (!ptr.down) return;
    ptr.down = false;
    try { section.releasePointerCapture(e.pointerId); } catch (_) {}
    section.classList.remove('is-dragging');
    if (ptr.dragging) {
      ptr.dragging = false;
      slide.v = REDUCED ? 0 : THREE.MathUtils.clamp(slide.v, -6, 6);   // carry the ring's own smooth speed
      slide.mode = 'glide';
    } else if (ptr.pressed) {                         // a click on a banner: bring it to the centre
      const u = ptr.pressed.b.u;
      slide.target = Math.round(slide.o - u); slide.mode = 'settle';
    }
    ptr.pressed = null;
    awake();
  };
  section.addEventListener('pointerup', release);
  // a sideways trackpad swipe slides the ring as well (vertical wheel keeps scrolling the page)
  let wheelTimer = 0;
  section.addEventListener('wheel', e => {
    if (Math.abs(e.deltaX) <= Math.abs(e.deltaY) || ptr.down) return;
    e.preventDefault();
    if (slide.mode !== 'drag') { slide.mode = 'drag'; slide.goal = slide.o; }
    slide.goal -= e.deltaX / (330 * view.ps);
    clearTimeout(wheelTimer);
    wheelTimer = setTimeout(() => { slide.target = Math.round(slide.goal + slide.v * .15); slide.mode = 'settle'; awake(); }, 140);
    awake();
  }, { passive: false });
  section.addEventListener('pointercancel', release);

  function setHover(h) {
    const was = hover && hover.b;
    hover = h;
    if (h && h.b !== was) { h.b.ringV += 1.2; h.b.swing.vx += .025; }  // the ring clinks softly on the rail as you arrive
    if (hit && FINE) {
      if (h || ptr.dragging) {
        hit.hidden = false;
        hit.style.transform = `translate(${ptr.x - 45}px, ${ptr.y - 45}px)`;
      } else hit.hidden = true;
    }
  }

  function pick() {
    if (!ptr.in || ptr.dragging) { setHover(null); return; }
    ndc.set((ptr.x / view.w) * 2 - 1, -(ptr.y / view.h) * 2 + 1);
    raycaster.setFromCamera(ndc, camera);
    const meshes = banners.filter(b => b.mesh.visible).map(b => b.mesh);
    const res = raycaster.intersectObjects(meshes, false)[0];
    if (!res) { setHover(null); return; }
    const b = banners.find(x => x.mesh === res.object);
    const lp = b.cloth.worldToLocal(res.point.clone());
    setHover({ b, lx: lp.x, ly: lp.y, depthScale: P / (P - res.point.z) });
  }


  /* ------------------------------------------------------------------ class name on the cloth */
  // white text on a black canvas (red channel = coverage), sized to the band near the hem (0.92 × 0.25 of the
  // cloth ≈ 138 × 72 units). Long names wrap onto two lines.
  const FONT = '"Svetze", "Cormorant Garamond", Georgia, serif';
  function nameTexture(name) {
    const W = 760, H = 400, c = document.createElement('canvas'); c.width = W; c.height = H;   // band ≈ 138 × 72 units
    const x = c.getContext('2d');
    x.fillStyle = '#000'; x.fillRect(0, 0, W, H);
    x.fillStyle = '#fff'; x.textAlign = 'left'; x.textBaseline = 'alphabetic';   // bottom-left, like the Ch3 cards
    let size = 112, lines = [name];
    x.font = `400 ${size}px ${FONT}`;
    if (x.measureText(name).width > W * .92) {                 // two lines, split where they balance best
      const words = name.split(' '); let best = null;
      for (let i = 1; i < words.length; i++) {
        const a = words.slice(0, i).join(' '), b = words.slice(i).join(' ');
        const w = Math.max(x.measureText(a).width, x.measureText(b).width);
        if (!best || w < best.w) best = { a, b, w };
      }
      lines = [best.a, best.b];
      size = Math.min(104, size * (W * .92) / best.w);
    } else size = Math.min(size, size * (W * .92) / x.measureText(name).width);
    x.font = `400 ${size}px ${FONT}`;
    const lh = size * 1.02, y0 = H - 30 - (lines.length - 1) * lh;
    lines.forEach((l, i) => x.fillText(l, W * .05, y0 + i * lh));
    const t = new THREE.CanvasTexture(c);
    t.flipY = false; t.colorSpace = THREE.NoColorSpace; t.anisotropy = 4;
    return t;
  }
  Promise.all([document.fonts.load('400 64px Svetze'), document.fonts.load('400 64px "Cormorant Garamond"')]).catch(() => {})
    .then(() => {
      const texs = NAMES.map(nameTexture);
      banners.forEach(b => { b.mat.uniforms.uName.value = texs[photoIdx(b.i)]; b.mat.uniforms.uHasName.value = 1; });
      awake();
    });

  /* ------------------------------------------------------------------ scroll breeze */
  // scrolling toward the manifesto pushes a little air through the room: the banners sway away, then settle
  let scrollY0 = scrollY, scrollV = 0, sWind = 0;

  /* ------------------------------------------------------------------ CTA: the room greets the button */
  // hover → the light gathers round the button (plate shader) and a breeze passes through the banners, left → right,
  // each ring clip clinking as it arrives. One breeze per ~2.4s at most.
  const cta = section.querySelector('.cta--glaze');
  let ctaOn = 0, ctaAmt = 0, lastGust = -10;
  const ctaPlace = () => {
    if (!cta) return;
    const r = cta.getBoundingClientRect(), sr = section.getBoundingClientRect();
    const x = r.left + r.width / 2 - sr.left, y = r.top + r.height * .9 - sr.top;   // where it meets the floor
    U.uCtaPx.value.set((x - view.w / 2) / view.ps + PCX, (y - view.h / 2) / view.ps + PCY);
  };
  function breeze() {
    const now = (performance.now() - t0) / 1000;
    if (REDUCED || now - lastGust < 2.4) return;
    lastGust = now;
    for (const b of banners) {
      if (!b.pivot.visible) continue;
      const a = anchorAt(b.u, tmpV), xs = (PCX + a.x * P / (P - a.z) - PCX) * view.ps + view.w / 2;
      b.gustT0 = now + .04 + THREE.MathUtils.clamp(xs / view.w, 0, 1) * .75;
      b.gustClink = true;
    }
  }
  if (cta) {
    const on = () => { ctaOn = 1; ctaPlace(); breeze(); awake(); };
    const off = () => { ctaOn = 0; awake(); };
    cta.addEventListener('pointerenter', on); cta.addEventListener('pointerleave', off);
    cta.addEventListener('focus', on); cta.addEventListener('blur', off);
  }

  /* ------------------------------------------------------------------ loop */
  let running = false, visible = true, needsRender = true, raf = 0, last = 0, idleFrames = 0, ready = false;
  let simAcc = 0, touchAmt = 0;
  const t0 = performance.now();
  function awake() { idleFrames = 0; if (!running && visible && ready) { running = true; last = performance.now(); raf = requestAnimationFrame(frame); } }

  function stepSlide(dt) {
    if (slide.mode === 'drag') {                                       // follow the hand on a quick, smooth spring
      const w = 13;
      slide.v += (w * w * (slide.goal - slide.o) - 2 * w * slide.v) * dt; slide.o += slide.v * dt;
    } else if (slide.mode === 'glide') {
      slide.o += slide.v * dt; slide.v *= Math.pow(.14, dt);          // long, gentle inertia
      if (Math.abs(slide.v) < .45) { slide.target = Math.round(slide.o + slide.v * .35); slide.mode = 'settle'; }
    } else if (slide.mode === 'settle') {
      const w = REDUCED ? 14 : 4.4;                                    // critically damped spring into the slot
      slide.v += (w * w * (slide.target - slide.o) - 2 * w * slide.v) * dt;
      slide.o += slide.v * dt;
      if (Math.abs(slide.target - slide.o) < .0005 && Math.abs(slide.v) < .002) {
        // re-centre the offset so it never grows without bound
        const k = Math.round(slide.target / N) * N; slide.o = slide.target - k; slide.target -= k; slide.v = 0; slide.mode = 'rest';
      }
    }
  }

  const DEBUG = /[?&]debug\b/.test(location.search);
  if (DEBUG) window.__museum = { U, view, get sWind() { return sWind; }, banners };
  function frame(now) {
    raf = 0;
    const tStart = DEBUG ? performance.now() : 0;
    const dt = Math.min(.05, Math.max(.001, (now - last) / 1000)); last = now;
    const t = (now - t0) / 1000;
    U.uTime.value = t;
    for (let k = 0, n = Math.ceil(dt / (1 / 240)); k < n; k++) stepSlide(dt / n);
    // cursor velocity from this frame's movement, low-passed (τ ≈ 80ms)
    if (ptr.in) {
      const a = 1 - Math.exp(-dt / .08);
      ptr.sx += ((ptr.x - ptr.px) / dt - ptr.sx) * a; ptr.sy += ((ptr.y - ptr.py) / dt - ptr.sy) * a;
    } else { ptr.sx *= Math.pow(.05, dt); ptr.sy *= Math.pow(.05, dt); }
    ptr.px = ptr.x; ptr.py = ptr.y;
    const breezeK = REDUCED ? 0 : 1;
    // CTA sunbeam: eases in (~0.35s) and out (~0.7s)
    ctaAmt += (ctaOn - ctaAmt) * (1 - Math.exp(-dt / (ctaOn ? .4 : .8)));
    U.uCta.value = ctaAmt;
    if (ctaAmt > .002) ctaPlace();
    // scroll → air (smoothed speed; a quick swell, a slow release)
    const sv = (scrollY - scrollY0) / dt; scrollY0 = scrollY;
    scrollV += (sv - scrollV) * (1 - Math.exp(-dt / .12));
    const sTarget = REDUCED ? 0 : THREE.MathUtils.clamp(scrollV / 520, -1, 1) * 420;   // full at ~500px/s (Lenis-smoothed scroll)
    sWind += (sTarget - sWind) * (1 - Math.exp(-dt / (Math.abs(sTarget) > Math.abs(sWind) ? .1 : .65)));
    // the breeze passing through each banner (sin² envelope, 1.5s)
    for (const b of banners) {
      const k = (t - b.gustT0) / 1.5;
      b.gust = b.gustT0 >= 0 && k > 0 && k < 1 ? 300 * Math.sin(Math.PI * k) ** 2 : 0;
      if (b.gustClink && k > 0) { b.ringV += 1.1; b.gustClink = false; }
      b.sWind = sWind;
      const on = hover && hover.b === b && !ptr.dragging ? 1 : 0;              // the name on the cloth
      b.hoverAmt += (on - b.hoverAmt) * (1 - Math.exp(-dt / (on ? .28 : .45)));
      b.mat.uniforms.uHover.value = b.hoverAmt;
    }
    // place + simulate (fixed 1/120 substeps, carried over between frames → same motion at any frame rate)
    simAcc = Math.min(simAcc + dt, 1 / 20);
    const H = 1 / 120, steps = Math.floor(simAcc / H); simAcc -= steps * H;
    const h = H;
    let motion = !REDUCED || slide.mode !== 'rest' || Math.abs(ctaOn - ctaAmt) > .002 || Math.abs(sWind) > .5 || !!hover || banners.some(b => b.hoverAmt > .002);
    for (const b of banners) {
      const raw = b.base + slide.o;
      const u = ((raw + HALF) % N + N) % N - HALF;
      if (Math.abs(u - b.u) > 3) b.reset();
      b.u = u;
      b.mesh.visible = b.ring.visible = b.pivot.visible = b.refl.visible = Math.abs(u) < 2.75;
      b.place(dt);
      if (!b.pivot.visible) continue;
      for (let s = 0; s < steps; s++) { b.simulate(h, t + s * h, breezeK); b.solve(); }
    }
    pick();
    // cursor on the cloth
    // the touch fades in/out over ~150ms instead of switching on and off
    touchAmt += ((hover && !REDUCED ? 1 : 0) - touchAmt) * (1 - Math.exp(-dt / .15));
    if (hover && !REDUCED) {
      const b = hover.b, sp = Math.min(1, Math.hypot(ptr.sx, ptr.sy) / 1800);
      const k = 1 / (view.ps * hover.depthScale);                     // screen px → cloth units
      const yaw = yawAt(b.u), cosY = Math.max(.35, Math.cos(yaw));
      const f = touchAmt * dt * 60;
      b.touch(hover.lx, hover.ly, (.05 + sp * sp * 1.5) * f, ptr.sx * k / cosY * dt * .12 * touchAmt, -ptr.sy * k * dt * .12 * touchAmt, 54);
      b.swing.vx -= sp * .0012 * f;
      if (ptr.pressed && ptr.pressed.b === b && ptr.down && !ptr.dragging) b.gather(hover.lx, hover.ly, dt * 60 * .7);
    }
    for (const b of banners) if (b.pivot.visible) {
      b.writeGeometry();
      b.mesh.updateWorldMatrix(true, false);
      b.refl.matrixWorld.multiplyMatrices(MIRROR, b.mesh.matrixWorld);
    }
    updateMaple(dt, t);
    renderer.render(scene, camera);
    if (DEBUG) { const ms = performance.now() - tStart; window.__museumMs = (window.__museumMs || ms) * .9 + ms * .1; }
    if (!ready) return;
    if (!canvas.classList.contains('is-on')) canvas.classList.add('is-on');
    // keep animating (breeze, drift); with reduced motion stop once everything has settled
    idleFrames++;
    if (visible && (motion || idleFrames < 90)) raf = requestAnimationFrame(frame); else running = false;
  }

  new IntersectionObserver(([en]) => { visible = en.isIntersecting; if (visible) awake(); }, { threshold: 0 }).observe(section);
  document.addEventListener('visibilitychange', () => { visible = !document.hidden; if (visible) awake(); });
  new ResizeObserver(() => { resize(); awake(); }).observe(section);

  /* ------------------------------------------------------------------ load */
  Promise.all([tex('assets/museum/plate.jpg'), tex('assets/museum/maple-mask.png'), tex('assets/museum/linen.jpg', true)])
    .then(([plateT, mapleT, linenT]) => {
      if (!plateT) return;                            // keep the static <img> fallback
      if (mapleT) { mapleT.wrapS = mapleT.wrapT = THREE.MirroredRepeatWrapping; mapleT.needsUpdate = true; }
      U.uPlate.value = plateT; U.uMaple.value = mapleT; U.uLinen.value = linenT;
      resize(); ready = true; awake();
      const photoTex = {};                            // one texture per photo, shared by its two banners
      banners.forEach(b => {
        const name = photoOf(b.i);
        (photoTex[name] ||= tex(name)).then(t => { b.setPhoto(t); awake(); });
      });
    });
}
