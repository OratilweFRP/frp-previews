// Shared three.js viewer: renderer, camera, controls, labels, render-on-visible loop.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { CSS2DRenderer } from 'three/addons/renderers/CSS2DRenderer.js';

export function makeViewer(host, opts = {}) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: !!opts.alpha, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, opts.maxDpr || 1.75));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = opts.exposure || 1.05;
  if (opts.shadows) { renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; }
  host.appendChild(renderer.domElement);
  renderer.domElement.classList.add('gl');

  const scene = new THREE.Scene();
  if (opts.bg !== undefined && opts.bg !== null) scene.background = new THREE.Color(opts.bg);
  if (opts.fog) scene.fog = new THREE.Fog(opts.fog[0], opts.fog[1], opts.fog[2]);
  const camera = new THREE.PerspectiveCamera(opts.fov || 38, 1, .1, 800);

  let labelRenderer = null;
  if (opts.labels) {
    labelRenderer = new CSS2DRenderer();
    labelRenderer.domElement.className = 'lbl-layer';
    host.appendChild(labelRenderer.domElement);
  }

  let controls = null;
  if (opts.controls) {
    controls = new OrbitControls(camera, labelRenderer ? labelRenderer.domElement : renderer.domElement);
    controls.enableDamping = true; controls.dampingFactor = .06;
    controls.maxPolarAngle = Math.PI * .49; controls.minDistance = 4; controls.maxDistance = 120;
    controls.enablePan = !!opts.pan;
    if (opts.noZoom) controls.enableZoom = false;
  }

  // lights
  const hemi = new THREE.HemisphereLight(0xf4eeff, 0x241634, opts.hemi ?? 1.25); scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xffffff, opts.sun ?? 2.1);
  sun.position.set(24, 34, -18); scene.add(sun); scene.add(sun.target);
  if (opts.shadows) {
    sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
    const c = sun.shadow.camera; c.left = c.bottom = -34; c.right = c.top = 34; c.near = 1; c.far = 120; sun.shadow.bias = -.0004; sun.shadow.normalBias = .02;
  }
  const rim = new THREE.DirectionalLight(0x9d6bff, opts.rim ?? .9); rim.position.set(-20, 12, 30); scene.add(rim);

  const frameFns = [];
  let running = false, visible = true, raf = 0, last = performance.now();
  const clock = { t: 0 };

  function resize() {
    const w = host.clientWidth || 1, h = host.clientHeight || 1;
    renderer.setSize(w, h, false);
    renderer.domElement.style.width = w + 'px'; renderer.domElement.style.height = h + 'px';
    camera.aspect = w / h; camera.updateProjectionMatrix();
    if (labelRenderer) labelRenderer.setSize(w, h);
  }
  const ro = new ResizeObserver(resize); ro.observe(host); resize();

  function loop(now) {
    raf = requestAnimationFrame(loop);
    const dt = Math.min(.05, (now - last) / 1000); last = now; clock.t += dt;
    for (const f of frameFns) f(dt, clock.t);
    if (controls) controls.update();
    renderer.render(scene, camera);
    if (labelRenderer) labelRenderer.render(scene, camera);
  }
  function start() { if (running) return; running = true; last = performance.now(); raf = requestAnimationFrame(loop); }
  function stop() { running = false; cancelAnimationFrame(raf); }

  if (opts.autoPause !== false) {
    const io = new IntersectionObserver(es => { visible = es[0].isIntersecting; visible ? start() : stop(); }, { rootMargin: '120px' });
    io.observe(host);
  } else start();

  return {
    THREE, scene, camera, renderer, controls, labelRenderer, sun, hemi, rim, clock,
    onFrame(f) { frameFns.push(f); }, start, stop, resize,
    fit(center, size, dirs = [1, .72, 1.15], k = 1.35) {
      const v = new THREE.Vector3(...dirs).normalize().multiplyScalar(size * k + 4);
      camera.position.copy(center).add(v);
      if (controls) { controls.target.copy(center); controls.update(); } else camera.lookAt(center);
    },
    dispose() { stop(); ro.disconnect(); renderer.dispose(); host.innerHTML = ''; },
  };
}
