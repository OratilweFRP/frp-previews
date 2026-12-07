// Opening sequence: the Sandra Walburgh Estates name forms from light,
// folds into a house, then evaporates into the site.
import * as THREE from 'three';

export async function playIntro({ onReveal, onDone }) {
  const overlay = document.getElementById('intro');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!overlay || reduce) { overlay && overlay.remove(); onReveal && onReveal(); onDone && onDone(); return; }
  document.documentElement.classList.add('intro-on');

  try { await Promise.race([document.fonts.load('300 120px "Cormorant Garamond"'), new Promise(r => setTimeout(r, 1500))]); } catch (e) {}

  const host = overlay.querySelector('.intro-stage');
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  host.appendChild(renderer.domElement);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(36, 1, .1, 200);
  camera.position.set(0, 0, 30);
  const mobile = innerWidth < 720;
  function size() {
    const w = innerWidth, h = innerHeight; renderer.setSize(w, h); camera.aspect = w / h; camera.updateProjectionMatrix();
    camera.position.z = w / h < 1 ? 30 / (w / h) * .62 : 30;
  }
  size(); addEventListener('resize', size);

  const N = mobile ? 5200 : 9000;

  // --- A: the name, sampled from a canvas
  const textPts = sampleText(N);
  // --- B: a house in wireframe light
  const housePts = sampleHouse(N);
  // --- start: a slow cloud
  const start = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) {
    const r = 18 + Math.random() * 22, th = Math.random() * Math.PI * 2, ph = Math.acos(2 * Math.random() - 1);
    start[i * 3] = r * Math.sin(ph) * Math.cos(th); start[i * 3 + 1] = r * Math.sin(ph) * Math.sin(th) * .6; start[i * 3 + 2] = r * Math.cos(ph) - 10;
  }
  const pos = new Float32Array(start);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const col = new Float32Array(N * 3), seed = new Float32Array(N), alpha = new Float32Array(N).fill(1);
  const P1 = new THREE.Color(0x9d6bff), P2 = new THREE.Color(0x5e239d), Wt = new THREE.Color(0xffffff);
  for (let i = 0; i < N; i++) {
    const c = Math.random() < .34 ? Wt : P1.clone().lerp(P2, Math.random() * .6);
    col.set([c.r, c.g, c.b], i * 3); seed[i] = Math.random();
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.setAttribute('seed', new THREE.BufferAttribute(seed, 1));
  geo.setAttribute('alpha', new THREE.BufferAttribute(alpha, 1));
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { uSize: { value: (mobile ? 2.2 : 2.6) * renderer.getPixelRatio() }, uFade: { value: 1 } },
    vertexShader: `attribute float seed; attribute float alpha; attribute vec3 color; varying vec3 vC; varying float vA; uniform float uSize;
      void main(){ vC=color; vA=alpha; vec4 mv=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*mv; gl_PointSize=uSize*(0.7+seed*0.9)*(30./-mv.z); }`,
    fragmentShader: `varying vec3 vC; varying float vA; uniform float uFade;
      void main(){ vec2 p=gl_PointCoord-.5; float d=length(p); if(d>.5) discard; float a=smoothstep(.5,.0,d); gl_FragColor=vec4(vC, a*vA*uFade*.9); }`,
  });
  const points = new THREE.Points(geo, mat); scene.add(points);

  const cap = overlay.querySelector('.intro-cap');
  const skip = overlay.querySelector('.intro-skip');
  const ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  const T = { form: [0.3, 2.3], hold: 3.3, house: [3.3, 5.6], spin: 7.0, evap: [7.0, 8.9] };
  let t0 = performance.now(), done = false, revealed = false;

  function finish() {
    if (done) return; done = true;
    overlay.classList.add('gone');
    if (!revealed) { revealed = true; onReveal && onReveal(); }
    document.documentElement.classList.remove('intro-on');
    setTimeout(() => { renderer.dispose(); overlay.remove(); onDone && onDone(); }, 1100);
  }
  skip.addEventListener('click', finish);
  addEventListener('keydown', e => { if (e.key === 'Escape') finish(); }, { once: true });

  function frame(now) {
    if (done) return;
    const t = (now - t0) / 1000;
    for (let i = 0; i < N; i++) {
      const j = i * 3, s = seed[i];
      let x, y, z;
      if (t < T.form[1]) {
        const k = ease(clamp((t - T.form[0] - s * .6) / (T.form[1] - T.form[0] - .6)));
        x = lerp(start[j], textPts[j], k); y = lerp(start[j + 1], textPts[j + 1], k); z = lerp(start[j + 2], textPts[j + 2], k);
        const drift = (1 - k) * .4; x += Math.sin(t * 1.3 + s * 40) * drift; y += Math.cos(t * 1.1 + s * 30) * drift;
      } else if (t < T.house[0]) {
        x = textPts[j] + Math.sin(t * 2 + s * 50) * .02; y = textPts[j + 1] + Math.cos(t * 2 + s * 30) * .02; z = textPts[j + 2];
      } else {
        const k = ease(clamp((t - T.house[0] - s * .5) / (T.house[1] - T.house[0] - .5)));
        // arc through space while folding
        const lift = Math.sin(k * Math.PI) * (2 + s * 3);
        const hx = housePts[j], hy = housePts[j + 1], hz = housePts[j + 2];
        x = lerp(textPts[j], hx, k); y = lerp(textPts[j + 1], hy, k) + lift * .5; z = lerp(textPts[j + 2], hz, k) + lift;
        if (t > T.evap[0]) {
          const e = clamp((t - T.evap[0] - s * .7) / (T.evap[1] - T.evap[0] - .7));
          const ee = e * e;
          y += ee * (9 + s * 10); x += Math.sin(s * 80 + t) * ee * 3; z += Math.cos(s * 60 + t) * ee * 3;
          alpha[i] = 1 - e;
        }
      }
      pos[j] = x; pos[j + 1] = y; pos[j + 2] = z;
    }
    geo.attributes.position.needsUpdate = true; geo.attributes.alpha.needsUpdate = true;
    // house turns in its own light
    const spin = clamp((t - T.house[0]) / (T.evap[1] - T.house[0]));
    points.rotation.y = ease(spin) * Math.PI * .55 - (t > T.house[0] ? .0 : 0);
    points.rotation.x = .12 * ease(spin);
    if (t < T.house[0]) { points.rotation.y = Math.sin(t * .4) * .04; }
    cap.style.opacity = t > 1.6 && t < T.house[0] + .3 ? 1 : 0;
    overlay.querySelector('.intro-cap2').style.opacity = t > T.house[1] - .2 && t < T.evap[0] + .4 ? 1 : 0;
    if (t > T.evap[0] + .6 && !revealed) { revealed = true; onReveal && onReveal(); overlay.classList.add('thin'); }
    renderer.render(scene, camera);
    if (t > T.evap[1] + .2) finish(); else requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

const clamp = v => Math.max(0, Math.min(1, v));
const lerp = (a, b, k) => a + (b - a) * k;

function sampleText(N) {
  const c = document.createElement('canvas'); const W = 1600, H = 520; c.width = W; c.height = H;
  const g = c.getContext('2d'); g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = '300 190px "Cormorant Garamond", Georgia, serif';
  drawSpaced(g, 'SANDRA', W / 2, 140, 18);
  drawSpaced(g, 'WALBURGH', W / 2, 330, 14);
  g.font = '500 54px "Manrope", Arial, sans-serif';
  drawSpaced(g, 'E S T A T E S', W / 2, 470, 10);
  const d = g.getImageData(0, 0, W, H).data; const cand = [];
  for (let y = 0; y < H; y += 2) for (let x = 0; x < W; x += 2) if (d[(y * W + x) * 4 + 3] > 140) cand.push(x, y);
  const out = new Float32Array(N * 3); const n = cand.length / 2; const scale = 22 / W;
  for (let i = 0; i < N; i++) {
    const k = Math.floor(Math.random() * n);
    out[i * 3] = (cand[k * 2] - W / 2) * scale + (Math.random() - .5) * .03;
    out[i * 3 + 1] = -(cand[k * 2 + 1] - H / 2) * scale + (Math.random() - .5) * .03;
    out[i * 3 + 2] = (Math.random() - .5) * .25;
  }
  return out;
}
function drawSpaced(g, txt, cx, cy, sp) {
  const chars = [...txt]; const widths = chars.map(ch => g.measureText(ch).width);
  const total = widths.reduce((a, b) => a + b, 0) + sp * (chars.length - 1); let x = cx - total / 2;
  chars.forEach((ch, i) => { g.textAlign = 'left'; g.fillText(ch, x, cy); x += widths[i] + sp; });
}

function sampleHouse(N) {
  // edges of an elegant two-volume house, centered at the origin
  const E = [];
  const box = (x0, y0, z0, x1, y1, z1) => {
    const v = [[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], [x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]];
    [[0, 1], [1, 2], [2, 3], [3, 0], [4, 5], [5, 6], [6, 7], [7, 4], [0, 4], [1, 5], [2, 6], [3, 7]].forEach(([a, b]) => E.push([v[a], v[b]]));
  };
  const rect = (pts) => { for (let i = 0; i < pts.length; i++) E.push([pts[i], pts[(i + 1) % pts.length]]); };
  // main volume + gable roof
  box(-5, -3, -2.6, 3, 1, 2.6);
  const ridge = 3.6;
  E.push([[-5.4, .8, -3], [-5.4, ridge, 0]], [[-5.4, ridge, 0], [-5.4, .8, 3]], [[3.4, .8, -3], [3.4, ridge, 0]], [[3.4, ridge, 0], [3.4, .8, 3]]);
  E.push([[-5.4, ridge, 0], [3.4, ridge, 0]], [[-5.4, .8, 3], [3.4, .8, 3]], [[-5.4, .8, -3], [3.4, .8, -3]]);
  // wing (flat, modern)
  box(3, -3, -1.6, 7, -.2, 2.6);
  E.push([[2.8, -.2, 2.8], [7.3, -.2, 2.8]], [[7.3, -.2, 2.8], [7.3, -.2, -1.8]]);
  // door + windows on the front (z = 2.6)
  rect([[-1.6, -3, 2.62], [-.4, -3, 2.62], [-.4, -.6, 2.62], [-1.6, -.6, 2.62]]);
  rect([[-4.3, -1.8, 2.62], [-2.5, -1.8, 2.62], [-2.5, .2, 2.62], [-4.3, .2, 2.62]]);
  rect([[.6, -1.8, 2.62], [2.4, -1.8, 2.62], [2.4, .2, 2.62], [.6, .2, 2.62]]);
  rect([[3.6, -2.8, 2.62], [6.4, -2.8, 2.62], [6.4, -.6, 2.62], [3.6, -.6, 2.62]]);
  // chimney
  box(-3.6, 1.6, -.8, -2.8, 4.2, -.1);
  // ground line
  E.push([[-8, -3, 4], [10, -3, 4]]);
  const lens = E.map(([a, b]) => Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]));
  const total = lens.reduce((s, l) => s + l, 0);
  const out = new Float32Array(N * 3);
  let i = 0;
  for (let e = 0; e < E.length && i < N; e++) {
    const cnt = Math.round(N * lens[e] / total); const [a, b] = E[e];
    for (let k = 0; k < cnt && i < N; k++, i++) {
      const u = Math.random();
      out[i * 3] = a[0] + (b[0] - a[0]) * u - 1; out[i * 3 + 1] = a[1] + (b[1] - a[1]) * u + .3; out[i * 3 + 2] = a[2] + (b[2] - a[2]) * u;
    }
  }
  for (; i < N; i++) { const k = Math.floor(Math.random() * i); out.set(out.subarray(k * 3, k * 3 + 3), i * 3); }
  // scale to frame
  for (let j = 0; j < out.length; j++) out[j] *= 1.25;
  return out;
}
