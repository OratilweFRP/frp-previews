// Sandra Walburgh Estates · site behaviour
import * as THREE from 'three';
import { playIntro } from './intro.js';
import { initCity } from './city.js';
import { makeViewer } from './viewer.js';
import { buildHouse, planFromListing, RUIMSIG_PLAN, PHASES } from './house.js';
import { CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const WA = '27829752596';
const rand = n => 'R ' + Math.round(n).toLocaleString('en-ZA').replace(/,/g, ' ').replace(/ /g, ' ');
const ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;

// ---------------- reveal on scroll
const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { threshold: .14, rootMargin: '0px 0px -40px 0px' });
function watchReveals(root = document) { $$('.rv:not(.in), .journey:not(.in)', root).forEach(el => { if (!el.closest('.hero')) io.observe(el); }); }
watchReveals();

// ---------------- intro + hero
const heroHost = $('#heroGl');
try { initCity(heroHost); } catch (e) { console.warn('hero 3D unavailable', e); }
playIntro({ onReveal: () => $$('.hero .rv').forEach((el, i) => setTimeout(() => el.classList.add('in'), 120 + i * 160)) });

// ---------------- header / menu / cursor
$('#burger').addEventListener('click', () => { const n = $('#nav'); const o = n.classList.toggle('open'); $('#burger').setAttribute('aria-expanded', o); });
$$('#nav a').forEach(a => a.addEventListener('click', () => $('#nav').classList.remove('open')));
const cur = $('#cursor');
addEventListener('pointermove', e => { cur.style.transform = `translate(${e.clientX}px,${e.clientY}px)`; }, { passive: true });
document.addEventListener('pointerover', e => cur.classList.toggle('big', !!e.target.closest('a,button,.card,.at-list li,label')));

// ---------------- camera tween helper
function tweener(v) {
  let a = null;
  v.onFrame(() => {
    if (!a) return;
    const k = ease(Math.min(1, (performance.now() - a.s) / a.d));
    v.camera.position.lerpVectors(a.p0, a.p1, k);
    v.controls.target.lerpVectors(a.t0, a.t1, k);
    if (k >= 1) { const done = a.cb; a = null; done && done(); }
  });
  return (pos, target, d = 1600, cb) => { a = { p0: v.camera.position.clone(), p1: pos.clone(), t0: v.controls.target.clone(), t1: target.clone(), s: performance.now(), d, cb }; };
}
function removeHouse(scene, h) {
  if (!h) return;
  h.labels.forEach(o => o.element.remove());
  (h.dims || []).forEach(o => o.element.remove());
  scene.remove(h.group);
  h.group.traverse(o => { if (o.geometry) o.geometry.dispose(); });
}

// ---------------- data
const ICON = {
  bed: '<svg viewBox="0 0 24 24"><path d="M3 18V7m0 7h18v4M21 14v-3a3 3 0 0 0-3-3h-7v6"/><circle cx="7" cy="11" r="1.6"/></svg>',
  bath: '<svg viewBox="0 0 24 24"><path d="M4 12h16v3a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4v-3ZM6 12V6a2 2 0 0 1 3.5-1.3M7 19l-1 2m11-2 1 2"/></svg>',
  car: '<svg viewBox="0 0 24 24"><path d="M5 16h14M6 16v2m12-2v2M4 16v-4l2-5h12l2 5v4"/><circle cx="8" cy="13" r=".8"/><circle cx="16" cy="13" r=".8"/></svg>',
  size: '<svg viewBox="0 0 24 24"><path d="M4 4h16v16H4zM4 9h5M15 4v5"/></svg>',
};
let LISTINGS = [];
const label = l => `${l.bed ? l.bed + ' bed ' : ''}${l.type.toLowerCase()}`;
const photo = (l, n) => `images/${l.id}-${n}.webp`;
const priceTxt = l => rand(l.price) + (l.deal === 'rent' ? ' /month' : '');

fetch('data/listings.json').then(r => r.json()).then(d => {
  LISTINGS = d.listings;
  $('[data-count="sale"]').textContent = LISTINGS.filter(l => l.deal === 'sale').length;
  $('[data-count="rent"]').textContent = LISTINGS.filter(l => l.deal === 'rent').length;
  const areas = [...new Set(LISTINGS.map(l => l.area))].sort();
  $('#fArea').insertAdjacentHTML('beforeend', areas.map(a => `<option>${a}</option>`).join(''));
  renderGrid(); initAtelier();
}).catch(e => { $('#grid').innerHTML = '<p class="empty">The listings could not be loaded. Please WhatsApp Sandra on 082 975 2596.</p>'; console.error(e); });

// ---------------- residences grid
const F = { deal: 'all', area: '', bed: 0, sort: 'new' };
$$('#filters .seg button').forEach(b => b.addEventListener('click', () => { $$('#filters .seg button').forEach(x => x.classList.toggle('on', x === b)); F.deal = b.dataset.deal; renderGrid(); }));
$('#fArea').addEventListener('change', e => { F.area = e.target.value; renderGrid(); });
$('#fBed').addEventListener('change', e => { F.bed = +e.target.value; renderGrid(); });
$('#fSort').addEventListener('change', e => { F.sort = e.target.value; renderGrid(); });

function renderGrid() {
  let L = LISTINGS.filter(l => (F.deal === 'all' || l.deal === F.deal) && (!F.area || l.area === F.area) && l.bed >= F.bed);
  if (F.sort === 'lo') L.sort((a, b) => a.price - b.price);
  if (F.sort === 'hi') L.sort((a, b) => b.price - a.price);
  if (F.sort === 'bed') L.sort((a, b) => b.bed - a.bed);
  $('#count').textContent = `${L.length} ${L.length === 1 ? 'home' : 'homes'}`;
  $('#grid').innerHTML = L.length ? L.map((l, i) => `
    <article class="card rv" style="transition-delay:${(i % 3) * 90}ms" data-id="${l.id}">
      <div class="shine"></div>
      <div class="ph"><img src="${photo(l, l.cover || 1)}" alt="${label(l)} in ${l.sub}" loading="lazy">
        <span class="badge ${l.deal}">${l.deal === 'rent' ? 'To rent' : 'For sale'}</span>
        <p class="pr">${rand(l.price)}${l.deal === 'rent' ? '<small>/month</small>' : ''}</p></div>
      <div class="bd">
        <h3>${cap(label(l))} in ${l.sub}</h3>
        <p class="loc">${l.sub} · ${l.area}</p>
        <div class="sp">${l.bed ? `<span>${ICON.bed}${l.bed}</span>` : ''}${l.bath ? `<span>${ICON.bath}${l.bath}</span>` : ''}${l.park ? `<span>${ICON.car}${l.park}</span>` : ''}${l.size ? `<span>${ICON.size}${l.size.replace(/ (erf|floor|stand)/, '')}</span>` : ''}</div>
        <div class="act"><button data-walk="${l.id}">Walk through in 3D</button><button data-bp="${l.id}">Blueprint</button></div>
      </div>
    </article>`).join('') : '<p class="empty">Nothing matches those filters yet. Tell Sandra what you are looking for and she will keep an eye out.</p>';
  watchReveals($('#grid'));
  $$('#grid .card').forEach(tilt);
}
const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
$('#grid').addEventListener('click', e => {
  const w = e.target.closest('[data-walk]'), b = e.target.closest('[data-bp]'), card = e.target.closest('.card');
  if (b) { selectAtelier(LISTINGS.findIndex(l => l.id === b.dataset.bp)); $('#atelier').scrollIntoView({ behavior: 'smooth' }); return; }
  if (w || (card && e.target.closest('.ph'))) openWalk((w || card).dataset.walk || card.dataset.id);
});

function tilt(el) {
  if (matchMedia('(hover:none)').matches) return;
  el.addEventListener('pointermove', e => {
    const r = el.getBoundingClientRect(); const x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
    el.style.transform = `rotateY(${(x - .5) * 8}deg) rotateX(${(.5 - y) * 7}deg) translateZ(0)`;
    el.style.setProperty('--mx', x * 100 + '%'); el.style.setProperty('--my', y * 100 + '%');
  });
  el.addEventListener('pointerleave', () => { el.style.transform = ''; });
}
$$('[data-tilt]').forEach(tilt);

// ---------------- walkthrough modal
let WV = null, WH = null, wTween = null, wList = null, wCut = true, touring = false, slideTimer = 0, cur3 = null;
function openWalk(id) {
  const l = LISTINGS.find(x => x.id === id); if (!l) return; cur3 = l;
  const m = $('#wt'); m.hidden = false; requestAnimationFrame(() => m.classList.add('open'));
  document.documentElement.style.overflow = 'hidden';
  // info
  $('#wtKick').textContent = `${l.deal === 'rent' ? 'To rent' : 'For sale'} · ${l.sub}, ${l.area}`;
  $('#wtTitle').textContent = `${cap(label(l))} in ${l.sub}`;
  $('#wtPrice').textContent = priceTxt(l);
  $('#wtSpecs').textContent = [l.bed && `${l.bed} bed`, l.bath && `${l.bath} bath`, l.park && `${l.park} parking`, l.size].filter(Boolean).join(' · ');
  $('#wtBlurb').textContent = l.blurb;
  $('#wtWa').href = `https://wa.me/${WA}?text=${encodeURIComponent(`Hi Sandra, I'd like to view the ${label(l)} in ${l.sub} at ${priceTxt(l)} (P24-${l.id}).`)}`;
  $('#wtP24').href = l.url;
  const n = (l.photos || [1, 2, 3, 4]).length;
  $('#wtPhotos').innerHTML = Array.from({ length: n }, (_, i) => `<img src="${photo(l, i + 1)}" alt="Photo ${i + 1} of the ${label(l)} in ${l.sub}" class="${i ? '' : 'on'}">`).join('');
  $('#wtThumbs').innerHTML = Array.from({ length: n }, (_, i) => `<button class="${i ? '' : 'on'}" data-i="${i}" aria-label="Photo ${i + 1}"><img src="${photo(l, i + 1)}" alt=""></button>`).join('');
  let pi = 0; const show = i => { pi = i; $$('#wtPhotos img').forEach((im, k) => im.classList.toggle('on', k === i)); $$('#wtThumbs button').forEach((b, k) => b.classList.toggle('on', k === i)); };
  $('#wtThumbs').onclick = e => { const b = e.target.closest('button'); if (b) { show(+b.dataset.i); clearInterval(slideTimer); } };
  clearInterval(slideTimer); slideTimer = setInterval(() => show((pi + 1) % n), 4200);
  // 3D
  if (!WV) {
    WV = makeViewer($('#wtGl'), { controls: true, labels: true, shadows: true, bg: null, alpha: true, autoPause: false, pan: true });
    wTween = tweener(WV);
    WV.controls.addEventListener('start', () => { touring = false; $('#wtTour').classList.remove('on'); });
    $$('#wtMode button').forEach(b => b.addEventListener('click', () => { $$('#wtMode button').forEach(x => x.classList.toggle('on', x === b)); WH && WH.setMode(b.dataset.m); }));
    $('#wtTour').addEventListener('click', tour);
    $('#wtCut').addEventListener('click', () => { wCut = !wCut; $('#wtCut').textContent = wCut ? 'Full height' : 'Cutaway'; buildWalk(cur3, true); });
  }
  WV.start(); buildWalk(l);
}
function buildWalk(l, keepCam) {
  removeHouse(WV.scene, WH);
  const plan = planFromListing(l);
  WH = buildHouse(plan, { cutH: wCut ? 1.45 : undefined, roof: false, t: 1, mode: $('#wtMode .on').dataset.m });
  WV.scene.add(WH.group);
  WV.sun.target.position.copy(WH.center);
  wList = plan.rooms.filter(r => r.name && r.kind !== 'passage');
  $('#wtRoom').textContent = '';
  if (!keepCam) {
    WV.fit(WH.center, WH.size, [1, 1.35, 1.25], 1.05);
    // gentle arrival
    const end = WV.camera.position.clone(); WV.camera.position.add(new THREE.Vector3(10, 14, 10)); wTween(end, WH.center.clone(), 1800);
  }
}
function tour() {
  if (!WH) return; touring = !touring; $('#wtTour').classList.toggle('on', touring);
  if (!touring) return;
  let i = 0;
  const next = () => {
    if (!touring || !WH) return;
    if (i >= wList.length) { touring = false; $('#wtTour').classList.remove('on'); $('#wtRoom').textContent = ''; WH.labels.forEach(o => o.element.classList.remove('hot')); WV.fit(WH.center, WH.size, [1, 1.35, 1.25], 1.05); return; }
    const r = wList[i++]; const c = new THREE.Vector3((r.x0 + r.x1) / 2, 0, (r.z0 + r.z1) / 2);
    const span = Math.max(r.x1 - r.x0, r.z1 - r.z0);
    WH.labels.forEach(o => o.element.classList.toggle('hot', o.element.textContent.startsWith(r.name)));
    $('#wtRoom').textContent = r.name;
    wTween(c.clone().add(new THREE.Vector3(span * .55 + 1.2, span * .9 + 3.4, span * .8 + 2.4)), c, 1500, () => setTimeout(next, 1100));
  };
  next();
}
function closeWalk() {
  const m = $('#wt'); m.classList.remove('open'); touring = false; clearInterval(slideTimer);
  document.documentElement.style.overflow = '';
  setTimeout(() => { m.hidden = true; WV && WV.stop(); }, 450);
}
$('#wtX').addEventListener('click', closeWalk);
addEventListener('keydown', e => { if (e.key === 'Escape' && !$('#wt').hidden) closeWalk(); });

// ---------------- blueprint atelier
let AV = null, AH = null, aTween = null, aIdx = 0, aMode = 'blueprint', lifted = false;
function initAtelier() {
  $('#atList').innerHTML = LISTINGS.map((l, i) => `<li data-i="${i}"><code>SW-${String(i + 1).padStart(2, '0')}</code><span>${l.sub}</span><small>${l.bed ? l.bed + ' bed ' : ''}${l.type}</small></li>`).join('');
  $('#atList').addEventListener('click', e => { const li = e.target.closest('li'); if (li) selectAtelier(+li.dataset.i); });
  const host = $('#atGl');
  const lazy = new IntersectionObserver(es => {
    if (!es[0].isIntersecting) return; lazy.disconnect();
    AV = makeViewer(host, { controls: true, labels: true, alpha: true, bg: null, hemi: 1.1 });
    AV.controls.autoRotate = true; AV.controls.autoRotateSpeed = .7;
    aTween = tweener(AV);
    selectAtelier(aIdx);
  }, { rootMargin: '200px' });
  lazy.observe(host);
  $$('.at-ctrl [data-at]').forEach(b => b.addEventListener('click', () => { $$('.at-ctrl [data-at]').forEach(x => x.classList.toggle('on', x === b)); aMode = b.dataset.at; AH && AH.setMode(aMode); tintAtelier(); }));
  $('#atLift').addEventListener('click', () => { lifted = !lifted; $('#atLift').classList.toggle('on', lifted); $('#atLift').textContent = lifted ? 'Lower roof' : 'Lift roof'; });
}
function tintAtelier() { if (AH && aMode === 'blueprint') AH.mats.edge.color.set(0xffffff); }
function selectAtelier(i) {
  if (i < 0) return; aIdx = i;
  $$('#atList li').forEach((li, k) => li.classList.toggle('on', k === i));
  const l = LISTINGS[i]; if (!l) return;
  $('#atCode').textContent = 'SW-' + String(i + 1).padStart(2, '0');
  $('#atName').textContent = `${cap(label(l))}, ${l.sub}`;
  if (!AV) return;
  removeHouse(AV.scene, AH);
  const plan = planFromListing(l);
  AH = buildHouse(plan, { ground: false, t: 0, mode: aMode });
  AV.scene.add(AH.group); tintAtelier();
  $('#atRooms').textContent = plan.rooms.filter(r => r.name).length;
  const W = plan.bounds.x1 - plan.bounds.x0, D = plan.bounds.z1 - plan.bounds.z0;
  $('#atSize').textContent = `${W.toFixed(1)} × ${D.toFixed(1)} m`;
  // dimension tags
  AH.dims = [];
  const dim = (txt, x, y, z) => { const el = document.createElement('div'); el.className = 'dim-lbl'; el.textContent = txt; const o = new CSS2DObject(el); o.position.set(x, y, z); AH.group.add(o); AH.dims.push(o); };
  dim(`${W.toFixed(1)} m`, W / 2, 0, -1.4); dim(`${D.toFixed(1)} m`, -1.4, 0, D / 2);
  // dimension lines
  const lm = new THREE.LineBasicMaterial({ color: 0xd9c8ff, transparent: true, opacity: .7 });
  const seg = (a, b) => AH.group.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(...a), new THREE.Vector3(...b)]), lm));
  seg([0, 0, -1], [W, 0, -1]); seg([0, 0, -1.25], [0, 0, -.75]); seg([W, 0, -1.25], [W, 0, -.75]);
  seg([-1, 0, 0], [-1, 0, D]); seg([-1.25, 0, 0], [-.75, 0, 0]); seg([-1.25, 0, D], [-.75, 0, D]);
  AV.fit(AH.center, AH.size, [1, .95, 1.25], 1.7);
  AH.t = 0; // replay the assembly on every selection
}
// atelier frame loop (assembly + roof lift)
(function atLoop() {
  requestAnimationFrame(atLoop);
  if (!AH) return;
  if (AH.t < 1) { AH.t = Math.min(1, AH.t + .007); AH.update(AH.t); }
  const ty = lifted ? 4.2 : 0; AH.roofGroup.position.y += (ty - AH.roofGroup.position.y) * .08;
})();

// ---------------- Ruimsig teaser
(function () {
  const host = $('#ruimGl'); let started = false;
  const lazy = new IntersectionObserver(es => {
    if (!es[0].isIntersecting || started) return; started = true; lazy.disconnect();
    const v = makeViewer(host, { bg: 0x0c0714, shadows: true, fog: [0x0c0714, 60, 130], labels: true });
    const h = buildHouse(RUIMSIG_PLAN, { t: 0, mode: 'solid' });
    v.scene.add(h.group); v.sun.target.position.set(9, 0, 9);
    const c = new THREE.Vector3(9, 0, 7);
    const badge = $('#ruimPhase');
    v.onFrame((dt, t) => {
      const cyc = (t % 22) / 22; const bt = Math.min(1, cyc / .82);
      h.update(bt);
      const pi = h.phaseAt(bt); badge.textContent = bt >= 1 ? 'Ready for the keys' : (PHASES[pi] || PHASES[0]).name;
      const a = t * .12 + .6;
      v.camera.position.set(c.x + Math.sin(a) * 44, 30, c.z + Math.cos(a) * 44); v.camera.lookAt(c.x, 0, c.z + 2);
    });
  }, { rootMargin: '200px' });
  lazy.observe(host);
})();

// ---------------- care form → WhatsApp
$('#listenForm').addEventListener('submit', e => {
  e.preventDefault(); const f = new FormData(e.target);
  const intent = { buy: 'buy a home', rent: 'rent a home', sell: 'sell my property', value: 'get a valuation' }[f.get('intent')];
  const msg = `Hi Sandra${f.get('name') ? `, this is ${f.get('name')}` : ''}. I'd like to ${intent}` + (f.get('where') ? ` in ${f.get('where')}` : '') + '.' + (f.get('feel') ? `\n\nWhat home should feel like: ${f.get('feel')}` : '');
  open(`https://wa.me/${WA}?text=${encodeURIComponent(msg)}`, '_blank', 'noopener');
});

// ---------------- bond calculator
(function () {
  const P = $('#cPrice'), D = $('#cDep'), R = $('#cRate'), Y = $('#cYears');
  const fill = el => el.style.setProperty('--p', ((el.value - el.min) / (el.max - el.min) * 100) + '%');
  function calc() {
    const p = +P.value, dep = p * D.value / 100, loan = p - dep, r = R.value / 1200, n = Y.value * 12;
    const m = r ? loan * r / (1 - Math.pow(1 + r, -n)) : loan / n;
    $('#vPrice').textContent = rand(p); $('#vDep').textContent = `${D.value}% · ${rand(dep)}`; $('#vRate').textContent = `${(+R.value).toFixed(2)}%`; $('#vYears').textContent = `${Y.value} years`;
    $('#oMonthly').textContent = rand(m); $('#oDep').textContent = rand(dep); $('#oBond').textContent = rand(loan); $('#oTotal').textContent = rand(m * n); $('#oInt').textContent = rand(m * n - loan);
    $('#bondSend').href = `https://wa.me/${WA}?text=${encodeURIComponent(`Hi Sandra, I'm looking at a ${rand(p)} home with a ${D.value}% deposit over ${Y.value} years at ${R.value}%. The calculator says about ${rand(m)} a month. Can we talk about what I qualify for?`)}`;
    [P, D, R, Y].forEach(fill);
  }
  [P, D, R, Y].forEach(el => el.addEventListener('input', calc)); calc();
})();
