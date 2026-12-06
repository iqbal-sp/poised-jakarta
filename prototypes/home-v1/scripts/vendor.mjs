// Copies the browser builds of the animation + WebGL libraries from node_modules into vendor/ (loaded by index.html).
import { cpSync, mkdirSync } from 'node:fs';
const files = {
  'gsap/dist/gsap.min.js': 'gsap.min.js',
  'gsap/dist/ScrollTrigger.min.js': 'ScrollTrigger.min.js',
  'gsap/dist/MotionPathPlugin.min.js': 'MotionPathPlugin.min.js',
  'gsap/dist/CustomEase.min.js': 'CustomEase.min.js',
  'gsap/dist/SplitText.min.js': 'SplitText.min.js',
  'lenis/dist/lenis.min.js': 'lenis.min.js',
  'lenis/dist/lenis.css': 'lenis.css',
  // three.js (hero rotunda cloth): ES module build — three.module.js imports ./three.core.js
  'three/build/three.module.js': 'three.module.js',
  'three/build/three.core.js': 'three.core.js',
};
mkdirSync('vendor', { recursive: true });
for (const [from, to] of Object.entries(files)) cpSync(`node_modules/${from}`, `vendor/${to}`);
console.log('vendor/ updated:', Object.values(files).join(', '));
