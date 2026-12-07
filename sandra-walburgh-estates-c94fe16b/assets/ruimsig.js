// Ruimsig construction studio
import * as THREE from 'three';
import { makeViewer } from './viewer.js';
import { buildHouse, RUIMSIG_PLAN, PHASES } from './house.js';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;

$('#burger').addEventListener('click', () => { const n = $('#nav'); const o = n.classList.toggle('open'); $('#burger').setAttribute('aria-expanded', o); });

const host = $('#stGl');
const v = makeViewer(host, { controls: true, labels: true, shadows: true, bg: null, alpha: true, autoPause: false, fog: [0x0f0819, 80, 170], pan: true, maxDpr: 2 });
const H = buildHouse(RUIMSIG_PLAN, { t: 0, mode: 'solid' });
v.scene.add(H.group);
v.sun.target.position.set(9, 0, 9);
const C = new THREE.Vector3(9, 1, 8);
const home = () => { v.camera.fov = 38; v.camera.updateProjectionMatrix(); return new THREE.Vector3(C.x + 30, 26, C.z - 34); };
v.camera.position.copy(home()).add(new THREE.Vector3(20, 30, -20)); v.controls.target.copy(C);
v.controls.autoRotate = true; v.controls.autoRotateSpeed = .35;
v.controls.maxPolarAngle = Math.PI * .47;

// camera tween
let tw = null;
const tween = (pos, target, d = 1800) => { tw = { p0: v.camera.position.clone(), p1: pos, t0: v.controls.target.clone(), t1: target, s: performance.now(), d }; };
tween(home(), C.clone(), 2600);

// ---- UI: phases, ticks, schedule
$('#phases').innerHTML = PHASES.map((p, i) => `<li data-i="${i}"><b>${String(i + 1).padStart(2, '0')}</b>${p.name}</li>`).join('');
$('#ticks').innerHTML = PHASES.slice(1).map(p => `<i style="left:${p.r[0] * 100}%"></i>`).join('');
const rooms = RUIMSIG_PLAN.rooms.filter(r => r.name);
$('#schedList').innerHTML = rooms.map(r => `<li data-n="${r.name}"><span>${r.name}</span><span>${((r.x1 - r.x0) * (r.z1 - r.z0)).toFixed(1)} m²</span></li>`).join('');
const total = rooms.filter(r => r.kind !== 'outdoor').reduce((s, r) => s + (r.x1 - r.x0) * (r.z1 - r.z0), 0);
$('#totArea').textContent = `${Math.round(total)} m²`;
const labelPart = n => H.parts.find(p => p.kind === 'label' && p.el.textContent.startsWith(n));

// ---- timeline
const DUR = 42; // seconds at 1×
let t = 0, playing = true, speed = 1, walking = false, planView = false;
const setPlayIcon = () => $('#playIcon').setAttribute('d', playing ? 'M7 5h3v14H7zM14 5h3v14h-3z' : t >= 1 ? 'M12 5a7 7 0 1 1-6.6 4.7M5 4v5h5' : 'M8 5l11 7-11 7z');
$('#play').addEventListener('click', () => { if (t >= 1) t = 0; playing = !playing; if (walking) stopWalk(); setPlayIcon(); });
$('#scrub').addEventListener('input', e => { t = e.target.value / 1000; playing = false; setPlayIcon(); if (walking) stopWalk(); });
$$('#speed button').forEach(b => b.addEventListener('click', () => { $$('#speed button').forEach(x => x.classList.toggle('on', x === b)); speed = +b.dataset.s; }));
$('#phases').addEventListener('click', e => { const li = e.target.closest('li'); if (!li) return; t = PHASES[+li.dataset.i].r[0] + .001; playing = true; setPlayIcon(); });
$('#schedList').addEventListener('click', e => { const li = e.target.closest('li'); if (!li) return; const r = rooms.find(x => x.name === li.dataset.n); focusRoom(r); });
function focusRoom(r) {
  const c = new THREE.Vector3((r.x0 + r.x1) / 2, 0, (r.z0 + r.z1) / 2);
  v.controls.autoRotate = false; tween(c.clone().add(new THREE.Vector3(7, 11, -8)), c, 1500);
  $('#stRoom').textContent = r.name; clearTimeout(focusRoom.k); focusRoom.k = setTimeout(() => $('#stRoom').textContent = '', 2600);
}
v.controls.addEventListener('start', () => { v.controls.autoRotate = false; tw = null; });

// ---- view modes
$$('#mode button').forEach(b => b.addEventListener('click', () => { $$('#mode button').forEach(x => x.classList.toggle('on', x === b)); H.setMode(b.dataset.m); }));
$('#lbls').addEventListener('click', () => { const on = $('#lbls').classList.toggle('on'); host.classList.toggle('nolabels', !on); });
$('#plan').addEventListener('click', () => {
  planView = !planView; $('#plan').classList.toggle('on', planView);
  if (walking) stopWalk();
  H.roofGroup.visible = !planView;
  if (planView) { if (t < .5) t = .5; v.controls.autoRotate = false; tween(new THREE.Vector3(10, 62, 9.01), new THREE.Vector3(9, 0, 9), 1600); }
  else tween(home(), C.clone(), 1600);
});

// ---- walk inside
const path = new THREE.CatmullRomCurve3([
  [7.5, -6], [7.5, -1], [7.5, 2.5], [8.2, 5], [11, 4.2], [14.5, 3], [15, 7.5], [11.2, 8.6], [11, 11], [11, 12], [14.8, 12], [11.2, 12.6],
  [11, 16], [14.8, 16.2], [11.3, 16.4], [11, 17.6], [12.5, 19.8], [14, 20], [16.5, 20],
].map(p => new THREE.Vector3(p[0], 1.62, p[1])), false, 'catmullrom', .15);
let wu = 0, ending = false;
$('#walk').addEventListener('click', () => walking ? stopWalk() : startWalk());
function startWalk() {
  walking = true; wu = 0; ending = false; document.body.classList.add('walking'); host.classList.add('nolabels'); $('#walk').classList.add('on'); $('#walk').textContent = 'Leave the house';
  if (t < 1) t = 1; playing = false; setPlayIcon(); planView = false; $('#plan').classList.remove('on'); H.roofGroup.visible = true;
  v.controls.enabled = false; v.controls.autoRotate = false; tw = null;
  v.camera.fov = 62; v.camera.updateProjectionMatrix();
}
function stopWalk() {
  walking = false; document.body.classList.remove('walking'); host.classList.toggle('nolabels', !$('#lbls').classList.contains('on')); $('#walk').classList.remove('on'); $('#walk').textContent = 'Walk inside'; $('#stRoom').textContent = '';
  v.controls.enabled = true; v.camera.fov = 38; v.camera.updateProjectionMatrix();
  v.camera.position.set(C.x + 8, 8, C.z - 8); tween(home(), C.clone(), 1800);
}
const roomAt = (x, z) => rooms.find(r => r.kind !== 'outdoor' && x >= r.x0 && x <= r.x1 && z >= r.z0 && z <= r.z1);

// ---- frame loop
const tmp = new THREE.Vector3();
let lastPhase = -1;
v.onFrame(dt => {
  if (playing && !walking) { t = Math.min(1, t + dt * speed / DUR); if (t >= 1) { playing = false; setPlayIcon(); } }
  H.update(t);
  if (tw) {
    const k = ease(Math.min(1, (performance.now() - tw.s) / tw.d));
    v.camera.position.lerpVectors(tw.p0, tw.p1, k); v.controls.target.lerpVectors(tw.t0, tw.t1, k);
    if (k >= 1) tw = null;
  }
  if (walking) {
    wu = Math.min(1, wu + dt / 34);
    path.getPointAt(wu, v.camera.position);
    path.getPointAt(Math.min(1, wu + .015), tmp);
    if (wu > .985) tmp.set(17.6, 1.5, 21);
    v.camera.lookAt(tmp);
    v.controls.target.copy(tmp);
    const r = roomAt(v.camera.position.x, v.camera.position.z);
    $('#stRoom').textContent = r ? r.name : (v.camera.position.z < 0 ? 'Arriving' : '');
    if (wu >= 1 && !ending) { ending = true; setTimeout(() => walking && stopWalk(), 1800); }
  }
  // UI sync
  $('#fill').style.width = (t * 100) + '%';
  $('#scrub').value = Math.round(t * 1000);
  $('#pct').textContent = Math.round(t * 100) + '%';
  const pi = t >= 1 ? PHASES.length : H.phaseAt(t);
  if (pi !== lastPhase) {
    lastPhase = pi;
    $('#phaseName').textContent = t >= 1 ? 'Complete · ready for the keys' : (PHASES[pi] || PHASES[0]).name;
    $$('#phases li').forEach((li, i) => { li.classList.toggle('on', i === pi); li.classList.toggle('done', i < pi); });
  }
  $$('#schedList li').forEach(li => { const p = labelPart(li.dataset.n); li.classList.toggle('up', !!p && t >= p.t0); });
});
setPlayIcon();
