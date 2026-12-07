/* NEU ANGEL FKH — interaction engine */
(() => {
'use strict';
const $ = (s, c = document) => c.querySelector(s);
const $$ = (s, c = document) => [...c.querySelectorAll(s)];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const touch = matchMedia('(pointer:coarse)').matches;
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const root = document.documentElement;
window.FKH = { scrollV: 0, mx: 0, my: 0, genesisVisible: true };
const lenis = (window.Lenis && !reduce) ? new Lenis({ lerp: .1, wheelMultiplier: 1, smoothWheel: true, syncTouch: false, autoRaf: false }) : null;
if (lenis) lenis.stop();
const scrollToY = (y, immediate) => lenis ? lenis.scrollTo(y, { immediate, force: true }) : scrollTo({ top: y, behavior: immediate ? 'instant' : 'smooth' });

/* ---------------- SOUND (synthesised, no files) ---------------- */
const snd = { on: false, ctx: null, pad: null };
function audio() {
  if (!snd.ctx) { try { snd.ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return null; } }
  if (snd.ctx.state === 'suspended') snd.ctx.resume();
  return snd.ctx;
}
function startPad() {
  const ctx = audio(); if (!ctx || snd.pad) return;
  const out = ctx.createGain(); out.gain.value = 0; out.connect(ctx.destination);
  const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 900; lp.Q.value = 6; lp.connect(out);
  const lfo = ctx.createOscillator(); const lg = ctx.createGain(); lfo.frequency.value = .07; lg.gain.value = 500; lfo.connect(lg); lg.connect(lp.frequency); lfo.start();
  const notes = [110, 164.81, 220, 277.18, 329.63, 440];
  const oscs = notes.map((f, i) => { const o = ctx.createOscillator(); o.type = i % 2 ? 'sine' : 'triangle'; o.frequency.value = f; o.detune.value = (Math.random() - .5) * 14; const g = ctx.createGain(); g.gain.value = .05 / (1 + i * .3); o.connect(g); g.connect(lp); o.start(); return o; });
  out.gain.linearRampToValueAtTime(.55, ctx.currentTime + 3);
  snd.pad = { out, oscs, lfo };
}
function stopPad() {
  if (!snd.pad) return; const ctx = snd.ctx, p = snd.pad;
  p.out.gain.linearRampToValueAtTime(0, ctx.currentTime + 1.2);
  setTimeout(() => { p.oscs.forEach(o => o.stop()); p.lfo.stop(); }, 1400); snd.pad = null;
}
function beep(f = 880, d = .08, type = 'square', v = .06) {
  if (!snd.on) return; const ctx = audio(); if (!ctx) return;
  const o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.value = f;
  g.gain.setValueAtTime(v, ctx.currentTime); g.gain.exponentialRampToValueAtTime(.0001, ctx.currentTime + d);
  o.connect(g); g.connect(ctx.destination); o.start(); o.stop(ctx.currentTime + d + .02);
}
function whoosh() {
  if (!snd.on) return; const ctx = audio(); if (!ctx) return;
  const len = ctx.sampleRate * .9, buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2);
  const s = ctx.createBufferSource(); s.buffer = buf; const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 1.4;
  f.frequency.setValueAtTime(300, ctx.currentTime); f.frequency.exponentialRampToValueAtTime(4000, ctx.currentTime + .8);
  const g = ctx.createGain(); g.gain.value = .25; s.connect(f); f.connect(g); g.connect(ctx.destination); s.start();
}
function chime() { [1318, 1760, 2637].forEach((f, i) => setTimeout(() => beep(f, .5, 'sine', .05), i * 90)); }
const sndBtn = $('#snd');
/* background sound: a real song when one is set on #introAudio (data-src), otherwise the synth pad */
const intro = document.getElementById('introAudio');
const hasIntro = () => !!(intro && intro.dataset.src);
function bgPlay() { if (!hasIntro()) return startPad(); if (!intro.getAttribute('src')) intro.src = intro.dataset.src; intro.volume = 1; const p = intro.play(); if (p) p.catch(() => {}); }
function bgStop() { hasIntro() ? intro.pause() : stopPad(); }
function bgLevel(v) { if (hasIntro()) { intro.volume = Math.max(0, Math.min(1, v)); if (v > 0 && snd.on && intro.paused) bgPlay(); } else if (snd.pad && snd.ctx) snd.pad.out.gain.linearRampToValueAtTime(v * .55, snd.ctx.currentTime + 1); }
function setSound(on) { snd.on = on; sndBtn.textContent = on ? 'SND·ON' : 'SND·OFF'; on ? bgPlay() : bgStop(); }
sndBtn.addEventListener('click', () => setSound(!snd.on));

/* ---------------- LOADER ---------------- */
const loader = $('#loader'), pctEl = $('#ld-pct');
let pct = 0, loaded = false;
addEventListener('load', () => loaded = true); setTimeout(() => loaded = true, 5000);
(function tick() {
  pct += loaded ? 2.4 : (pct < 80 ? .9 : .05); pct = Math.min(pct, 100);
  pctEl.textContent = String(Math.floor(pct * 1.8)).padStart(3, '0');
  if (pct >= 100) loader.classList.add('ready'); else requestAnimationFrame(tick);
})();
$$('[data-enter]').forEach(b => b.addEventListener('click', () => {
  if (b.dataset.enter === 'sound') setSound(true);
  loader.classList.add('gone'); document.body.classList.remove('locked'); document.body.classList.add('entered');
  flash(); whoosh(); scrollToY(0, true); if (lenis) lenis.start();
  setTimeout(() => { $$('#genesis [data-split]').forEach(el => el.classList.add('split-on')); say(W[0].line); }, 300);
}));
function flash() { const f = $('#flash'); f.classList.remove('go'); void f.offsetWidth; f.classList.add('go'); }

/* ---------------- SPLIT TEXT ---------------- */
$$('[data-split]').forEach(el => {
  const t = el.textContent; el.textContent = '';
  [...t].forEach((c, i) => { const s = document.createElement('span'); s.className = 'split-char'; s.textContent = c === ' ' ? ' ' : c; s.style.transitionDelay = (i * .06) + 's'; el.appendChild(s); });
});

/* ---------------- REVEAL ---------------- */
const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('on'); io.unobserve(e.target); } }), { threshold: .15 });
$$('.reveal').forEach(el => io.observe(el));

/* ---------------- FLOATERS ---------------- */
const words = ['FKH', 'NAFKH', 'NEU ANGEL', '✦', 'FLAURAL KORE', 'HOMME', '†', 'FKH', '0.1', 'NAFKH', '✧', 'FKH©'];
const fonts = ['Anton', 'UnifrakturMaguntia', 'Instrument Serif', 'VT323', 'Space Mono'];
const fl = $('#floaters');
for (let i = 0; i < (touch ? 12 : 24); i++) {
  const s = document.createElement('span'); s.textContent = words[i % words.length];
  const size = 10 + Math.random() * (Math.random() < .2 ? 70 : 26);
  s.style.cssText = `left:${Math.random() * 100}%;top:${100 + Math.random() * 10}%;font-family:'${fonts[i % fonts.length]}';font-size:${size}px;animation-duration:${22 + Math.random() * 30}s;animation-delay:${-Math.random() * 40}s;--dx:${(Math.random() - .5) * 30}vw;--r0:${(Math.random() - .5) * 40}deg;--r1:${(Math.random() - .5) * 120}deg;--o:${.12 + Math.random() * .4}`;
  s.dataset.depth = (Math.random() * 30).toFixed(1);
  if (Math.random() < .3) s.style.textShadow = '0 0 12px #fff';
  fl.appendChild(s);
}

/* ---------------- CURSOR + SPARKLE TRAIL ---------------- */
const cur = $('#cur'), tc = $('#trail'), tx = tc.getContext('2d');
let cx = innerWidth / 2, cy = innerHeight / 2, rx = cx, ry = cy; const sparks = [];
function sizeTrail() { tc.width = innerWidth * devicePixelRatio; tc.height = innerHeight * devicePixelRatio; tx.setTransform(devicePixelRatio, 0, 0, devicePixelRatio, 0, 0); }
sizeTrail(); addEventListener('resize', sizeTrail);
addEventListener('pointermove', e => {
  cx = e.clientX; cy = e.clientY; FKH.mx = cx / innerWidth - .5; FKH.my = cy / innerHeight - .5;
  if (!touch && sparks.length < 60 && Math.random() < .5) sparks.push({ x: cx, y: cy, vx: (Math.random() - .5) * 1.2, vy: Math.random() * 1.2 + .2, life: 1, r: Math.random() * 2 + .6 });
});
addEventListener('pointerdown', () => cur.classList.add('press')); addEventListener('pointerup', () => cur.classList.remove('press'));
document.addEventListener('pointerover', e => {
  const t = e.target.closest('button,a,[data-tilt],.leaf,.k,.win-bar,.ring figure,#guide,.mag,.phone,input');
  cur.classList.toggle('big', !!t);
  if (t && t.closest('#guide')) cur.dataset.label = 'NEXT WORLD'; else if (t && t.closest('.mag')) cur.dataset.label = 'OPEN';
  else if (t && t.closest('.leaf')) cur.dataset.label = 'FLIP'; else if (t && t.closest('.win-bar')) cur.dataset.label = 'DRAG';
  else delete cur.dataset.label;
});

/* ---------------- WORLDS ---------------- */
const W = $$('.world').map((el, i) => ({ el, i, id: el.id, name: el.dataset.name, full: el.dataset.full, line: el.dataset.line, bg: el.dataset.bg, fg: el.dataset.fg }));
let current = 0;
const wById = Object.fromEntries(W.map(w => [w.id, w]));
W.forEach((w, i) => { if (i === 0) return; const b = document.createElement('div'); b.className = 'blend'; b.style.background = `linear-gradient(180deg, ${W[i - 1].el.dataset.bottom} 0%, ${W[i - 1].el.dataset.bottom}00 100%)`; w.el.prepend(b); });
let VH = innerHeight, VW = innerWidth, docH = 1, gW = 0, bW = 0;
function measure() { const sg = document.getElementById('signal'); if (sg) { sigTop = sg.offsetTop + sg.offsetParent.offsetTop; sigH = sg.offsetHeight; } VH = innerHeight; VW = innerWidth; W.forEach(w => { w.top = w.el.offsetTop; w.h = w.el.offsetHeight; }); docH = document.documentElement.scrollHeight; gW = guideEl.offsetWidth; bW = bubble.offsetWidth; parEls.forEach(p => { p.ptop = p.el.parentElement.offsetTop + (p.el.closest('.world') || {}).offsetTop; p.ph = p.el.parentElement.offsetHeight; }); }
const parEls = [];
const navBtns = $$('.nl');
function setWorld(i) {
  if (i === current && root.dataset.world === W[i].id) return;
  current = i; const w = W[i];
  root.dataset.world = w.id;
  $('#hudNo').textContent = String(i + 1).padStart(2, '0');
  $('#hudName').textContent = w.name + ' — ' + w.full;
  navBtns.forEach((b, j) => b.classList.toggle('on', j === i));
  if (document.body.classList.contains('entered')) {
    say(w.line); toast(w); whoosh();
  }
  if (typeof radioStop === 'function' && w.id !== 'radio' && radio && radio.timer) { radioStop(); $$('#stations button').forEach(b => b.classList.remove('on')); bgLevel(1); }
}
function toast(w) {
  const t = $('#toast'); $('#toastS').textContent = 'ENTERING WORLD ' + String(w.i + 1).padStart(2, '0');
  $('#toastT').textContent = w.name; t.classList.remove('show'); void t.offsetWidth; t.classList.add('show');
}
function go(i, from) {
  i = ((i % W.length) + W.length) % W.length; const w = W[i]; const warp = $('#warp');
  const r = from ? from.getBoundingClientRect() : { left: innerWidth / 2, top: innerHeight / 2, width: 0, height: 0 };
  warp.style.setProperty('--wx', (r.left + r.width / 2) + 'px'); warp.style.setProperty('--wy', (r.top + r.height / 2) + 'px');
  warp.style.background = w.bg; warp.style.setProperty('--wfg', w.fg);
  $('#warpT').innerHTML = `<small>WORLD ${String(i + 1).padStart(2, '0')} / ${String(W.length).padStart(2, '0')}</small>${w.name}`;
  warp.classList.add('in'); whoosh(); guideEl.classList.add('tele');
  setTimeout(() => {
    scrollToY(w.top, true);
    setTimeout(() => { warp.classList.remove('in'); guideEl.classList.remove('tele'); }, 260);
  }, 720);
}
navBtns.forEach((b, j) => b.addEventListener('click', () => go(j, b)));
$('.nav-logo').addEventListener('click', e => { e.preventDefault(); go(0, e.currentTarget); });

/* ---------------- GUIDE ---------------- */
const guideEl = $('#guide'), gBody = $('.g-body', guideEl), gFlip = $('.g-flip', guideEl), legL = $('.g-legL'), legR = $('.g-legR'), sayEl = $('#g-say'), bubble = $('.g-bubble');
let bubbleIdle; let gx = .06, facing = 1, walkT = 0, lastScroll = scrollY, walkUntil = 0, typeTimer = null;
var say = function (text) {
  clearInterval(typeTimer); bubble.classList.remove('hide'); sayEl.textContent = ''; let k = 0;
  clearTimeout(bubbleIdle);
  typeTimer = setInterval(() => { sayEl.textContent = text.slice(0, ++k); if (k % 3 === 0) beep(1200 + Math.random() * 400, .02, 'square', .015); if (k >= text.length) { clearInterval(typeTimer); bubbleIdle = setTimeout(() => bubble.classList.add('hide'), 6500); } }, 22);
};
guideEl.addEventListener('click', () => go(current + 1, guideEl));
guideEl.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(current + 1, guideEl); } });
var guideFrame = function (now) {
  const w = W[current];
  const p = clamp((scrollY + VH * .5 - w.top) / Math.max(w.h, 1), 0, 1);
  const target = .03 + p * .78;
  const dx = target - gx; gx += dx * .045;
  const moving = Math.abs(dx) > .0015 || now < walkUntil;
  if (Math.abs(dx) > .0015) facing = dx > 0 ? 1 : -1;
  if (moving) walkT += .13 + Math.min(Math.abs(FKH.scrollV) * .008, .18);
  const sw = moving ? Math.sin(walkT) : Math.sin(walkT) * .0;
  const bob = moving ? Math.abs(Math.cos(walkT)) * 5 : Math.sin(now / 700) * 1.5;
  legL.style.transform = `rotate(${sw * 7}deg)`; legR.style.transform = `rotate(${-sw * 7}deg)`;
  gBody.style.transform = `translateY(${-bob}px) rotate(${moving ? sw * 1.2 : 0}deg)`;
  gFlip.style.transform = `scaleX(${facing})`;
  const gw = gW;
  guideEl.style.transform = `translate3d(${gx * (VW - gw)}px,0,0)`;
  guideEl.classList.toggle('right', gx > .55);
  const bw = bW, gxPx = gx * (VW - gw);
  const want = gx > .55 ? gw * .6 - bw : gw * .4;
  bubble.style.transform = ''; bubble.style.left = clamp(want, 8 - gxPx, VW - gxPx - bw - 14) + 'px';
};

/* ---------------- SCROLL LOOP ---------------- */
const prog = $('#progress i'), hudCoord = $('#hudCoord'); prog.style.height = '100%'; prog.style.transformOrigin = '0 0'; prog.style.transform = 'scaleY(0)';
let lastY = scrollY, lastT = performance.now();
let lastCoord = -1, lastSparks = false;
function frame(now) {
  if (lenis) lenis.raf(now);
  const y = scrollY; FKH.scrollV = lerp(FKH.scrollV, (y - lastY) / Math.max(now - lastT, 1) * 16, .15); lastY = y; lastT = now;
  if (Math.abs(FKH.scrollV) > .5) walkUntil = now + 300;
  const mid = y + VH * .5;
  for (const w of W) { if (w.top <= mid && w.top + w.h > mid) { setWorld(w.i); break; } }
  for (const w of W) { const near = w.top < y + VH * 1.6 && w.top + w.h > y - VH * .6; if (w.near !== near) { w.near = near; w.el.classList.toggle('idle', !near); } }
  prog.style.transform = `scaleY(${y / Math.max(docH - VH, 1)})`;
  const c = Math.round(y / 10); if (c !== lastCoord) { lastCoord = c; hudCoord.textContent = `26°11′S · 28°02′E · DEPTH ${String(c * 10).padStart(5, '0')}M`; }
  guideFrame(now);
  rx = lerp(rx, cx, .38); ry = lerp(ry, cy, .38); cur.style.transform = `translate3d(${rx}px,${ry}px,0)`;
  if (sparks.length || lastSparks) {
    tx.clearRect(0, 0, VW, VH);
    for (let i = sparks.length - 1; i >= 0; i--) {
      const s = sparks[i]; s.x += s.vx; s.y += s.vy; s.life -= .022;
      if (s.life <= 0) { sparks.splice(i, 1); continue; }
      tx.globalAlpha = s.life; tx.fillStyle = '#fff'; tx.beginPath(); tx.arc(s.x, s.y, s.r * s.life * 1.6, 0, 6.283); tx.fill();
    }
    lastSparks = sparks.length > 0;
  }
  fmx = lerp(fmx, FKH.mx, .05); fmy = lerp(fmy, FKH.my, .05);
  fl.style.transform = `translate3d(${fmx * -24}px,${fmy * -24 - FKH.scrollV * 1.5}px,0)`;
  for (const p of parEls) { if (p.ptop + p.ph < y - 100 || p.ptop > y + VH + 100) continue; p.el.style.transform = `translate3d(0,${(p.ptop + p.ph / 2 - y - VH / 2) * -p.k}px,0)`; }
  if (wById.supply.near) teeTick();
  if (wById.archive.near) ringTick();
  if (wById.radio.near) ledDraw();
  smoothTick();
  if (wById.radio.near || wById.huss.near) prefetchTracks();
  if (wById.archive.near) snowTick(y);
  { const inSig = current === W.indexOf(wById.archive) && y + VH * .5 > sigTop; if (inSig !== (root.dataset.sub === 'signal')) { if (inSig) root.dataset.sub = 'signal'; else delete root.dataset.sub; } }
  finaleCheck(now, y);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
let fmx = 0, fmy = 0;
requestAnimationFrame(frame);

/* ---------------- GLASS SPECULAR ---------------- */
document.addEventListener('pointermove', e => {
  const g = e.target.closest && e.target.closest('.glass'); if (!g) return;
  const r = g.getBoundingClientRect(); g.style.setProperty('--gx', (e.clientX - r.left) + 'px'); g.style.setProperty('--gy', (e.clientY - r.top) + 'px');
});

/* ---------------- TILT ---------------- */
function tilt(el, amt = 14) {
  if (touch) return;
  el.addEventListener('pointermove', e => {
    const r = el.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
    el.classList.add('tilting'); el.style.transform = `rotateY(${(x - .5) * amt}deg) rotateX(${(.5 - y) * amt}deg)`;
    el.style.setProperty('--gx', x * 100 + '%'); el.style.setProperty('--gy', y * 100 + '%'); el.style.setProperty('--ha', (x * 360) + 'deg');
  });
  el.addEventListener('pointerleave', () => { el.classList.remove('tilting'); el.style.transform = ''; });
}

/* ---------------- 02 RIOT: magazine + pass + strip ---------------- */
const mag = $('#mag');
if (!touch) {
  const cover = $('.mag-cover .front');
  mag.parentElement.addEventListener('pointermove', e => {
    const r = mag.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
    mag.style.transform = `${mag.classList.contains('open') ? 'translateX(50%) ' : ''}rotateY(${(x - .5) * 22}deg) rotateX(${(.5 - y) * 14}deg)`;
    cover.style.setProperty('--gx', x * 100 + '%'); cover.style.setProperty('--gy', y * 100 + '%');
  });
  mag.parentElement.addEventListener('pointerleave', () => mag.style.transform = '');
}
mag.addEventListener('click', () => { mag.classList.toggle('open'); mag.style.transform = ''; whoosh(); beep(220, .2, 'sawtooth', .04); });
const pass = $('#pass'); tilt(pass, 22);
pass.addEventListener('click', () => { pass.classList.toggle('flip'); beep(660, .1, 'triangle', .05); });
const strip = $('#strip'); const pages = ['mag1', 'mag5', 'mag8', 'mag13', 'mag17', 'mag9', 'mag27', 'mag31', 'mag21'];
strip.innerHTML = [...pages, ...pages].map(p => `<img src="img/${p}.jpg" alt="RIOTER magazine page" loading="lazy">`).join('');

/* ---------------- 03 SUPPLY: marquees, tee, products, bag ---------------- */
$('#marq1').innerHTML = Array(6).fill('<span>MY GRANDMA CAN FLY ✦ FKH SUPPLY ✦ DROP 0.1 ✦</span>').join('');
$('#marq2').innerHTML = Array(6).fill('<span>NEU ANGEL ✧ FLAURAL KORE HOMME ✧ NAFKH ✧</span>').join('');
const tee = $('#tee3d'), teeStage = $('#teeStage'); let teeA = 0, teeV = .4, teeDrag = null;
teeStage.addEventListener('pointerdown', e => { teeDrag = { x: e.clientX, a: teeA }; teeStage.setPointerCapture(e.pointerId); });
teeStage.addEventListener('pointermove', e => { if (!teeDrag) return; const d = e.clientX - teeDrag.x; teeV = (teeDrag.a + d * .6 - teeA); teeA = teeDrag.a + d * .6; });
teeStage.addEventListener('pointerup', () => teeDrag = null); teeStage.addEventListener('pointercancel', () => teeDrag = null);
function teeTick() { if (!teeDrag) { teeV = lerp(teeV, .45, .02); teeA += teeV; } tee.style.transform = `rotateY(${teeA}deg) rotateX(${Math.sin(teeA / 60) * 6}deg)`; }
$$('#sizes button').forEach(b => b.addEventListener('click', () => { $$('#sizes button').forEach(x => x.classList.remove('on')); b.classList.add('on'); beep(500, .05); }));

const P = [
  { id: 'maison', name: 'Maison du Seigneur Tee', sub: 'HEAVYWEIGHT · BLACK', price: 750, img: 'tee-front.jpg', pos: '50% 50%', z: 1, badge: 'NEW' },
  { id: 'mystery', name: '“?” Back Tee', sub: 'HEAVYWEIGHT · PIXEL PRINT', price: 650, img: 'tee-back.jpg', pos: '50% 50%', z: 1, badge: 'DROP 0.1' },
  { id: 'denim', name: 'FKH Washed Denim', sub: 'WIDE LEG · ICE WASH', price: 1450, img: 'redbag.jpg', pos: '50% 78%', z: 1.6, o: '50% 80%', badge: 'NAFKH' },
  { id: 'weekender', name: 'Seraph Weekender', sub: 'OXBLOOD PATENT LEATHER', price: 2400, img: 'redbag.jpg', pos: '70% 30%', z: 2.1, o: '72% 28%', badge: 'ACCESSORY' },
  { id: 'chain', name: 'Bone-Link Cross Chain', sub: 'STAINLESS · CROSS PENDANT', price: 550, img: 'skull.jpg', pos: '52% 30%', z: 2.4, o: '52% 34%', badge: 'ACCESSORY' },
  { id: 'tote', name: 'FKH Mini Tote', sub: 'EMBOSSED BLACK LEATHER', price: 1200, img: 'grandma.jpg', pos: '48% 80%', z: 3.2, o: '47% 80%', badge: 'ACCESSORY' },
  { id: 'gloves', name: 'Mass Gloves', sub: 'BLACK LEATHER', price: 480, img: 'grandma.jpg', pos: '50% 63%', z: 3.4, o: '50% 65%', badge: 'ACCESSORY' },
  { id: 'shroud', name: 'Star Shroud', sub: 'WASHED FLAG SCARF', price: 600, img: 'pray.jpg', pos: '45% 55%', z: 1.2, o: '45% 60%', badge: 'NEU ANGEL' },
  { id: 'grandma', name: 'Grandma Can Fly Tee', sub: 'HEAVYWEIGHT · BLACK', price: 700, img: 'grandma.jpg', pos: '52% 35%', z: 2.4, o: '52% 34%', badge: 'NEW' },
  { id: 'oneeighty', name: 'One Eighty Patch Tee', sub: 'COMMIT OR DIE SEAL', price: 700, img: 'redbag.jpg', pos: '30% 40%', z: 2.4, o: '30% 42%', badge: 'NAFKH' },
];
const grid = $('#grid');
grid.innerHTML = P.filter(p => p.id !== 'maison').map(p => `
  <article class="card glass" data-tilt>
    <div class="card-img">
      <img src="img/${p.img}" alt="${p.name}" loading="lazy" style="object-position:${p.pos};transform:scale(${p.z});transform-origin:${p.o || p.pos}">
      <img class="neg" src="img/${p.img}" alt="" loading="lazy" style="object-position:${p.pos};transform:scale(${p.z});transform-origin:${p.o || p.pos}">
      <span class="card-badge">${p.badge}</span><span class="card-fkh">FKH</span>
    </div>
    <div class="card-meta"><div><h4>${p.name}</h4><small>${p.sub}</small></div><span>R ${p.price.toLocaleString('en-ZA')}</span></div>
    <button class="add" data-add="${p.id}">ADD TO BAG ✦</button>
  </article>`).join('');
$$('.card').forEach(c => tilt(c, 12));
const bag = [];
function renderBag() {
  $('#bagCount').textContent = bag.length;
  $('#bagList').innerHTML = bag.length ? bag.map((p, i) => `<div class="bag-item"><img src="img/${p.img}" alt="" style="object-position:${p.pos}"><div>${p.name}<br><span style="opacity:.6">R ${p.price.toLocaleString('en-ZA')}</span></div><button data-rm="${i}" aria-label="Remove">✕</button></div>`).join('') : '<p class="bag-empty">Your bag is empty. The house is patient.</p>';
  $('#bagTotal').textContent = 'R ' + bag.reduce((s, p) => s + p.price, 0).toLocaleString('en-ZA');
}
renderBag();
document.addEventListener('click', e => {
  const a = e.target.closest('[data-add]'); if (a) {
    const p = P.find(x => x.id === a.dataset.add); bag.push(p); renderBag(); chime();
    const f = document.createElement('div'); f.className = 'fly'; f.textContent = 'FKH';
    const r = a.getBoundingClientRect(), t = $('#bagBtn').getBoundingClientRect();
    f.style.left = r.left + r.width / 2 + 'px'; f.style.top = r.top + 'px'; document.body.appendChild(f);
    requestAnimationFrame(() => { f.style.transform = `translate(${t.left - r.left - r.width / 2 + 20}px,${t.top - r.top}px) scale(.4) rotate(360deg)`; f.style.opacity = '.2'; });
    setTimeout(() => { f.remove(); const bb = $('#bagBtn'); bb.classList.add('bump'); setTimeout(() => bb.classList.remove('bump'), 300); }, 900);
    a.classList.add('done'); const old = a.textContent; a.textContent = 'ADDED ✓'; setTimeout(() => { a.classList.remove('done'); a.textContent = old; }, 1400);
  }
  const rm = e.target.closest('[data-rm]'); if (rm) { bag.splice(+rm.dataset.rm, 1); renderBag(); }
});
$('#bagBtn').addEventListener('click', () => { $('#bag').classList.add('open'); });
$('#bagClose').addEventListener('click', () => $('#bag').classList.remove('open'));
$('#checkout').addEventListener('click', () => {
  if (!bag.length) return;
  const body = encodeURIComponent('Order request:\n' + bag.map(p => '- ' + p.name + ' (R ' + p.price + ')').join('\n'));
  location.href = 'mailto:?subject=' + encodeURIComponent('NEU ANGEL FKH order request') + '&body=' + body;
});

/* ---------------- 04 FALLEN: wings, feathers, flipbook ---------------- */
function buildWing(g, side) {
  let s = '';
  const rows = [{ n: 16, len: 520, w: 34, op: .16, r0: 70 }, { n: 13, len: 330, w: 30, op: .24, r0: 60 }, { n: 10, len: 180, w: 26, op: .32, r0: 50 }];
  rows.forEach((row, ri) => {
    for (let k = 0; k < row.n; k++) {
      const t = k / (row.n - 1); const ang = (-20 + t * 115) * side; // degrees from horizontal
      const len = row.len * (1 - t * .45);
      const ox = side * (60 + ri * 20), oy = -40 + ri * 10;
      s += `<ellipse cx="${ox + side * len / 2}" cy="${oy}" rx="${len / 2}" ry="${row.w / 2}" transform="rotate(${ang} ${ox} ${oy})" fill="#fff" fill-opacity="${row.op}" stroke="#fff" stroke-opacity=".5" stroke-width="1"/>`;
    }
  });
  g.innerHTML = s;
}
buildWing($('#wingL'), -1); buildWing($('#wingR'), 1);
function featherRain(el, n) { for (let i = 0; i < n; i++) { const f = document.createElement('i'); f.className = 'feather'; f.style.left = Math.random() * 100 + '%'; f.style.animationDuration = (10 + Math.random() * 14) + 's'; f.style.animationDelay = (-Math.random() * 20) + 's'; f.style.transform = `scale(${.5 + Math.random()})`; f.style.opacity = .4 + Math.random() * .6; el.appendChild(f); } }
featherRain($('#feathers'), touch ? 8 : 16); featherRain($('#feathers2'), touch ? 6 : 12);

const leavesData = [
  ['<img src="img/terrified.jpg" alt="AURA: Terrified, the Fallen Angel issue cover">', '<img src="img/pray.jpg" alt="Neu Angel praying under a flag shroud">'],
  ['<div class="pg-txt"><span class="n">P. 03 · INTERVIEW</span><div><h5>Inside the darkness</h5><br>Every angel in this house fell on purpose. FKH is what we stitched on the way down: tees, denim, shrouds, chains. Armour for the ones who stayed soft.</div><span class="n">NEU ANGEL · FKH</span></div>', '<img src="img/angel.jpg" alt="An angel reaching for a man">'],
  ['<img src="img/doyousee.jpg" alt="DO YOU SEE IT? poster">', '<div class="pg-txt"><span class="n">P. 06</span><div><h5>Do you see it?</h5><br>The window was always open. Most people only look up when they are already falling. Look up first.</div><span class="n">FLAURAL KORE HOMME</span></div>'],
  ['<img src="img/newangel.jpg" alt="New Angel CD cover">', '<img src="img/skull.jpg" alt="Neu Angel in a skull tee, cross chain">'],
  ['<img src="img/scifi.jpg" alt="Sci-fi Scene ft. Prxme poster">', '<div class="pg-back"><img src="img/logo-r.png" alt="FKH logo"></div>'],
];
const book = $('#book');
book.innerHTML = leavesData.map(([f, b], i) => `<div class="leaf" style="z-index:${leavesData.length - i}"><div class="pg f">${f}</div><div class="pg b">${b}</div></div>`).join('');
const leaves = $$('.leaf', book); let bi = 0;
function bookUpdate() {
  leaves.forEach((l, i) => { l.classList.toggle('flipped', i < bi); l.style.zIndex = i < bi ? i + 1 : leaves.length - i + 10; });
  book.classList.toggle('closed', bi === 0); book.classList.toggle('end', bi === leaves.length);
  $('#bPage').textContent = bi === 0 ? 'COVER' : bi === leaves.length ? 'BACK COVER' : `SPREAD ${bi} / ${leaves.length - 1}`;
}
function turn(d) { const n = clamp(bi + d, 0, leaves.length); if (n === bi) return; bi = n; bookUpdate(); whoosh(); beep(300 + bi * 80, .1, 'sine', .04); }
leaves.forEach((l, i) => l.addEventListener('click', () => turn(i < bi ? -1 : 1)));
$('#bNext').addEventListener('click', () => turn(1)); $('#bPrev').addEventListener('click', () => turn(-1));
addEventListener('keydown', e => { if (W[current].id !== 'fallen') return; if (e.key === 'ArrowRight') turn(1); if (e.key === 'ArrowLeft') turn(-1); });
bookUpdate();

/* ---------------- 05 HUSS: ticker, phone, windows ---------------- */
$('#ticker').innerHTML = Array(5).fill('<span>Hello!: CHAINGANG, Prxme, MASi ✦ PLAYING: HUSS x2 ✦ NEU ANGEL FKH ✦</span>').join('');
const keyDefs = [['1', '.,!?'], ['2', 'abc'], ['3', 'def'], ['4', 'ghi'], ['5', 'jkl'], ['6', 'mno'], ['7', 'pqrs'], ['8', 'tuv'], ['9', 'wxyz'], ['*', '⌫'], ['0', '␣'], ['#', '✦']];
const keysEl = $('#keys');
keysEl.innerHTML = `<button class="k navk" data-soft="clr">CLR<i>OK</i>CLOSE</button>` + keyDefs.map(([n, l]) => `<button class="k" data-k="${n}">${n}<sub>${l.toUpperCase()}</sub></button>`).join('');
const phone = $('#phone'), scr = $('#scrType'); let txt = '', lastKey = null, lastKeyT = 0, tapIdx = 0;
const map = { 1: '.,!?1', 2: 'abc2', 3: 'def3', 4: 'ghi4', 5: 'jkl5', 6: 'mno6', 7: 'pqrs7', 8: 'tuv8', 9: 'wxyz9', 0: ' 0', '#': '✦' };
const tones = { 1: 697, 2: 770, 3: 852, 4: 941, 5: 1209, 6: 1336, 7: 1477, 8: 1633, 9: 1100, 0: 900, '*': 600, '#': 1300 };
keysEl.addEventListener('click', e => {
  e.stopPropagation();
  const k = e.target.closest('.k'); if (!k) return;
  k.classList.add('hit'); setTimeout(() => k.classList.remove('hit'), 120);
  if (k.dataset.soft) {
    const r = k.getBoundingClientRect(), x = e.clientX - r.left;
    if (x < r.width * .33) { txt = ''; beep(400, .05); }
    else if (x > r.width * .66) { phone.classList.add('closed'); beep(300, .15, 'triangle'); }
    else sendMsg();
    scr.textContent = txt; return;
  }
  const n = k.dataset.k; beep(tones[n] || 800, .07, 'sine', .07);
  const now = performance.now();
  if (n === '*') { txt = txt.slice(0, -1); lastKey = null; }
  else if (n === lastKey && now - lastKeyT < 900 && map[n].length > 1) { tapIdx = (tapIdx + 1) % map[n].length; txt = txt.slice(0, -1) + map[n][tapIdx]; }
  else { tapIdx = 0; txt += map[n][0]; }
  lastKey = n; lastKeyT = now; if (txt.length > 40) txt = txt.slice(-40); scr.textContent = txt;
});
function sendMsg() {
  const m = txt.trim() || 'huss huss ✦'; const b = document.createElement('div'); b.className = 'bubble-up'; b.textContent = m;
  const r = phone.getBoundingClientRect(); b.style.left = r.left + 'px'; b.style.top = (r.top - 40) + 'px'; document.body.appendChild(b);
  setTimeout(() => b.remove(), 3100); txt = ''; chime(); $('#mini').innerHTML = 'SENT ✦<br>TO N.A.';
}
let phDrag = null, phRY = -18, phRX = 8;
$('#lid').addEventListener('click', e => { if (phone.classList.contains('closed')) { phone.classList.remove('closed'); beep(1500, .06); setTimeout(() => beep(1900, .08), 90); } });
const phoneStage = $('#phoneStage');
phoneStage.addEventListener('pointerdown', e => { if (e.target.closest('.k')) return; phDrag = { x: e.clientX, y: e.clientY, ry: phRY, rx: phRX, moved: false }; });
addEventListener('pointermove', e => { if (!phDrag) return; const dx = e.clientX - phDrag.x, dy = e.clientY - phDrag.y; if (Math.abs(dx) + Math.abs(dy) > 4) phDrag.moved = true; phRY = phDrag.ry + dx * .5; phRX = clamp(phDrag.rx - dy * .3, -30, 40); phone.style.transform = `rotateY(${phRY}deg) rotateX(${phRX}deg) rotateZ(-5deg)`; });
addEventListener('pointerup', () => phDrag = null);
setInterval(() => { const d = new Date(); $('#clock').textContent = d.toTimeString().slice(0, 5); }, 1000);
// draggable windows
let zTop = 10;
$$('#wins .win').forEach(win => {
  const bar = $('.win-bar', win); let d = null;
  win.addEventListener('pointerdown', () => win.style.zIndex = ++zTop);
  bar.addEventListener('pointerdown', e => { if (e.target.tagName === 'BUTTON') return; d = { x: e.clientX, y: e.clientY, l: win.offsetLeft, t: win.offsetTop }; bar.setPointerCapture(e.pointerId); win.style.right = 'auto'; win.style.left = d.l + 'px'; beep(200, .03); });
  bar.addEventListener('pointermove', e => { if (!d) return; win.style.left = (d.l + e.clientX - d.x) + 'px'; win.style.top = (d.t + e.clientY - d.y) + 'px'; win.style.transform = `rotate(${clamp((e.clientX - d.x) * .02, -4, 4)}deg)`; });
  bar.addEventListener('pointerup', () => { d = null; win.style.transform = ''; });
  $('button', bar).addEventListener('click', () => { win.classList.add('min'); beep(150, .1, 'square'); setTimeout(() => win.classList.remove('min'), 2600); });
});

/* ---------------- 06 ARCHIVE: 3D ring ---------------- */
const arc = [['bassport', 'HOLD THE NOTE'], ['window', 'THE WAY OUT'], ['moon', 'UNDER THE MOON'], ['scifi2', 'SCI-FI SCENE II'], ['wmp', 'NOW PLAYING'], ['staged', 'STILL LIFE'], ['keepcalm', 'I AM HOMME'], ['riot', 'RIOT · ISSUE 01'], ['terrified', 'TERRIFIED'], ['newangel', 'NEW ANGEL'], ['pray', 'THE SHROUD'], ['doyousee', 'DO YOU SEE IT?'], ['grandma', 'GRANDMA CAN FLY'], ['scifi', 'SCI-FI SCENE'], ['xray', 'CHAINGANG X-RAY'], ['angel', 'THE CATCH'], ['skull', 'NIGHT SHOOT'], ['redbag', 'ROLL-UP'], ['chaingang', 'HUSS x2'], ['signal', 'THE SIGNAL'], ['mag1', 'RIOTER 0.1']];
const ring = $('#ring'), N = arc.length, R = Math.round(200 / 2 / Math.tan(Math.PI / N)) + 40;
ring.innerHTML = arc.map(([f, c], i) => `<figure style="transform:rotateY(${i * 360 / N}deg) translateZ(${R}px)" data-src="img/${f}.jpg" data-cap="${c}"><img src="img/${f}.jpg" alt="${c}" loading="lazy"><figcaption>${String(i + 1).padStart(2, '0')} · ${c}</figcaption></figure>`).join('');
let ringA = 0, ringV = .15, rDrag = null; const ringStage = $('#ringStage');
ringStage.addEventListener('pointerdown', e => { rDrag = { x: e.clientX, a: ringA, moved: false, t: e.target }; });
addEventListener('pointermove', e => { if (!rDrag) return; const d = e.clientX - rDrag.x; if (Math.abs(d) > 5) rDrag.moved = true; ringV = (rDrag.a + d * .25) - ringA; ringA = rDrag.a + d * .25; });
addEventListener('pointerup', e => {
  if (rDrag && !rDrag.moved) { const fg = rDrag.t.closest && rDrag.t.closest('.ring figure'); if (fg) openLB(fg.dataset.src, fg.dataset.cap); }
  rDrag = null;
});
function ringTick() { if (!rDrag) { ringV = lerp(ringV, .15, .02); ringA += ringV; } ring.style.transform = `translateZ(-${R}px) rotateX(-6deg) rotateY(${ringA}deg)`; }
function openLB(src, cap) { const lb = $('#lightbox'); $('img', lb).src = src; $('p', lb).textContent = cap + ' · NEU ANGEL FKH'; lb.classList.add('on'); beep(900, .1, 'sine'); }
$('#lightbox').addEventListener('click', () => $('#lightbox').classList.remove('on'));

/* ---------------- 07 MAISON ---------------- */
$('#choir').addEventListener('submit', e => { e.preventDefault(); $('#choirOk').textContent = '✦ YOU ARE IN THE CHOIR. WATCH THE SKY. ✦'; e.target.reset(); chime(); featherBurst(innerWidth / 2, innerHeight / 2); });


/* ---------------- 06 HOMMEMADE: jewel-case shelf ---------------- */
const cases = [
  ['hmangel', 'HOMMEMADE II', 'DVD · ANGEL CUT', 'Wings out, guitar up, feathers everywhere.'],
  ['hommemade', 'HOMMEMADE', 'DVD · 1988 FILMS', 'The house on film. Shadows, fur and a halo of glass.'],
  ['keepcalm', 'I AM HOMME', 'CD · COLLAGE', 'Keep calm. Red, yellow, prayer and noise.'],
  ['scifi2', 'SCI-FI SCENE', 'CD · COVER ART', 'Wrapped in a flag, wings of fire.'],
  ['redsquare', 'RED SQUARE', 'ARTWORK', 'An angel made of dust, a red square for a head.'],
  ['newangel', 'NEW ANGEL', 'CD · COVER ART', 'The first angel. Cut, bandaged, still standing.'],
  ['moon', 'UNDER THE MOON', 'PHOTOGRAPH', 'A night shoot with one light in the sky.'],
];
$('#shelf').innerHTML = cases.map(([f, t, k, d], i) => `
  <div class="case" data-i="${i}" tabindex="0" role="button" aria-label="${t}">
    <div class="disc" style="background-image:radial-gradient(circle,#ddd 0 7%,transparent 7.5% 15%,rgba(255,255,255,.15) 15.5%),url(img/${f}.jpg);background-size:cover"></div>
    <div class="case-f"><img src="img/${f}.jpg" alt="${t}" loading="lazy"></div>
    <div class="case-s">${t} · FKH</div>
    <div class="case-b"><b>${t}</b><span>${d}</span><span>${k}<br>NEU ANGEL · HOMMEMADE</span></div>
    <span class="case-t">${String(i + 1).padStart(2, '0')} · ${t}</span>
  </div>`).join('');
$$('.case').forEach(c => {
  let spin = 0, raf = null;
  const disc = $('.disc', c);
  const toggle = () => {
    c.classList.toggle('out'); beep(c.classList.contains('out') ? 520 : 330, .12, 'triangle', .05);
    cancelAnimationFrame(raf);
    if (c.classList.contains('out')) { const t = () => { spin += 4; disc.style.setProperty('--rot', spin + 'deg'); raf = requestAnimationFrame(t); }; t(); }
  };
  c.addEventListener('click', toggle);
  c.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggle(); } });
});
setInterval(() => { const el = $('#hmClock'); if (el) el.textContent = new Date().toTimeString().slice(0, 5); }, 1000);

/* ---------------- 07 KORE KIN: the flower of friends ---------------- */
const petals = [
  ['crew', 'the whole crew. the core.'],
  ['yellowwall', 'yellow wall, golden hour'],
  ['dance', 'dance like the camera is not there'],
  ['studio', 'the studio, where it all gets cut'],
  ['hug', 'hold them while you can'],
  ['pinktee', 'my grandma can fly'],
  ['couch', 'whoever fell asleep first'],
  ['moon', 'one light in the sky'],
  ['frogs', 'the frog collector'],
  ['nightred', 'red light, late night, campus'],
];
const petalCols = ['#FF2E9A', '#2438FF', '#C6FF00'];
const bloom = $('#bloom');
bloom.insertAdjacentHTML('afterbegin', petals.map(([f, n], i) => `<div class="petal" style="--pc:${petalCols[i % 3]};transform:rotate(${i * 360 / petals.length}deg)" data-f="${f}" data-n="${n}"><div><img src="img/${f}.jpg" alt="${n}" loading="lazy" style="transform:rotate(${-i * 360 / petals.length}deg) scale(1.5)"></div></div>`).join(''));
$('#contact').innerHTML = petals.concat([['studio', 'cutting patterns'], ['crew', 'the core']]).slice(0, 10).map(([f, n], i) => `<div class="cframe" data-f="${f}" data-n="${n}"><img src="img/${f}.jpg" alt="${n}" loading="lazy"><b>${String(i + 1).padStart(2, '0')}A ▸</b></div>`).join('');
const pol = $('#polaroid');
$$('.petal, .cframe').forEach(p => p.addEventListener('click', () => {
  $('img', pol).src = $('img', p).src; $('.pol-note', pol).textContent = p.dataset.n; pol.classList.add('on'); chime();
}));
pol.addEventListener('click', e => { if (e.target === pol || e.target.closest('.pol-x')) pol.classList.remove('on'); });


/* ---------------- 08 NAFKH RADIO ---------------- */
const STA = [
  { id: 'angel', name: 'ANGEL FM', f: '180.0', c: '#e7a6c8', bpm: 70, wave: 'sine', chord: [220, 277.18, 329.63, 415.3], arp: false, hat: false },
  { id: 'riot', name: 'RIOT FM', f: '101.1', c: '#e2412b', bpm: 140, wave: 'sawtooth', chord: [55, 82.41, 110], arp: false, hat: true },
  { id: 'huss', name: 'HUSS FM', f: '55.5', c: '#3a6fb7', bpm: 120, wave: 'square', chord: [261.63, 329.63, 392, 523.25], arp: true, hat: true },
  { id: 'kin', name: 'KIN FM', f: '77.7', c: '#8ccf3f', bpm: 84, wave: 'triangle', chord: [174.61, 220, 261.63, 329.63], arp: true, hat: false },
];
$('#stations').innerHTML = STA.map((s, i) => `<button data-st="${i}" style="--sc:${s.c}">${s.name} ${s.f}</button>`).join('');
const led = $('#led'), lctx = led.getContext('2d'); let ledBits = null, ledW = 0, ledX = 0, ledColor = '#ff3b2a';
function ledText(t) {
  const c = document.createElement('canvas'); c.width = 2000; c.height = 16; const g = c.getContext('2d');
  g.font = '16px VT323, monospace'; g.textBaseline = 'top'; g.fillStyle = '#fff'; const w = Math.ceil(g.measureText(t).width) + 20; g.fillText(t, 0, 1);
  const d = g.getImageData(0, 0, w, 16).data; ledBits = []; for (let x = 0; x < w; x++) { const col = []; for (let y = 0; y < 16; y++) col.push(d[(y * w + x) * 4 + 3] > 110 ? 1 : 0); ledBits.push(col); }
  ledW = w;
}
function ledDraw() {
  if (!ledBits) return; lctx.fillStyle = '#0b0b0b'; lctx.fillRect(0, 0, 480, 96);
  const cols = 80, s = 6; ledX = (ledX + .35) % ledW;
  for (let cx = 0; cx < cols; cx++) { const col = ledBits[Math.floor(cx + ledX) % ledW]; for (let y = 0; y < 16; y++) { lctx.fillStyle = col[y] ? ledColor : '#1d1d1d'; lctx.beginPath(); lctx.arc(cx * s + 3, y * s + 3, 2.2, 0, 6.283); lctx.fill(); } }
}
ledText('NAFKH RADIO · TUNE A STATION · BROADCASTING FROM THE HOUSE OF NEU ANGEL · FOR COLE · ');
let radio = { st: null, nodes: [], timer: null, step: 0 };
function radioStop() { if (radio.audioEl) { radio.audioEl.pause(); } clearInterval(radio.timer); radio.timer = null; radio.nodes.forEach(n => { try { n.stop(); } catch (e) {} }); radio.nodes = []; if (radio.out) { radio.out.disconnect(); radio.out = null; } }
function kick(ctx, out) { const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.setValueAtTime(140, ctx.currentTime); o.frequency.exponentialRampToValueAtTime(40, ctx.currentTime + .25); g.gain.setValueAtTime(.5, ctx.currentTime); g.gain.exponentialRampToValueAtTime(.001, ctx.currentTime + .3); o.connect(g); g.connect(out); o.start(); o.stop(ctx.currentTime + .32); $$('.spk').forEach(s => { s.classList.add('beat'); setTimeout(() => s.classList.remove('beat'), 90); }); }
function hat(ctx, out) { const n = ctx.sampleRate * .05, b = ctx.createBuffer(1, n, ctx.sampleRate), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n); const s = ctx.createBufferSource(); s.buffer = b; const f = ctx.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 7000; const g = ctx.createGain(); g.gain.value = .12; s.connect(f); f.connect(g); g.connect(out); s.start(); }
function tune(i) { $('#vaultBtn').classList.remove('on'); $$('#vaultList li').forEach(l => l.classList.remove('on')); tuneObj(STA[i], i); }
function tuneObj(s, i) {
  if (typeof smooth !== 'undefined' && smooth.playing) smoothA.pause();
  radio.st = i; radio.obj = s; $$('#stations button').forEach((b, k) => b.classList.toggle('on', k === i));
  $('#freq').textContent = s.f; ledColor = s.c; ledText(`♪ NOW PLAYING · ${s.name} ${s.f} · NAFKH RADIO · NEU ANGEL FKH · `); ledX = 0;
  radioStop();
  if (!snd.on) { $('#radNote').textContent = 'TURN ON SND IN THE TOP BAR TO LISTEN'; return; }
  $('#radNote').textContent = 'ON AIR ✦';
  if (s.src) { radio.audioEl = radio.audioEl || new Audio(); radio.audioEl.src = s.src; radio.audioEl.loop = true; radio.audioEl.play().catch(() => {}); radio.timer = -1; return; }
  const ctx = audio(); if (!ctx) return; const out = ctx.createGain(); out.gain.value = .35; out.connect(ctx.destination); radio.out = out;
  bgLevel(.2);
  const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = s.wave === 'sawtooth' ? 900 : 2400; lp.connect(out);
  if (!s.arp) s.chord.forEach(f => { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = s.wave; o.frequency.value = f; g.gain.value = .05; o.connect(g); g.connect(lp); o.start(); radio.nodes.push(o); });
  const stepMs = 60000 / s.bpm / 2; radio.step = 0;
  radio.timer = setInterval(() => {
    const k = radio.step++;
    if (k % 4 === 0) kick(ctx, out);
    if (s.hat && k % 2 === 1) hat(ctx, out);
    if (s.arp) { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = s.wave; o.frequency.value = s.chord[k % s.chord.length] * (k % 8 > 3 ? 2 : 1); g.gain.setValueAtTime(.06, ctx.currentTime); g.gain.exponentialRampToValueAtTime(.001, ctx.currentTime + stepMs / 1000 * .9); o.connect(g); g.connect(lp); o.start(); o.stop(ctx.currentTime + stepMs / 1000); }
  }, stepMs);
}
$('#stations').addEventListener('click', e => { const b = e.target.closest('[data-st]'); if (b) tune(+b.dataset.st); });
sndBtn.addEventListener('click', () => { if (radio.obj && current === W.indexOf(wById.radio)) tuneObj(radio.obj, radio.st); if (!snd.on) radioStop(); });
const believe = $('#believe'), skyflip = $('#skyflip');
const tog = el => () => { el.classList.toggle('flip'); beep(440, .2, 'sine', .04); };
believe.addEventListener('click', tog(believe)); skyflip.addEventListener('click', tog(skyflip));
[believe, skyflip].forEach(el => el.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); el.click(); } }));



/* ---------------- CHAINGANG TRACKS (So Smooth, Huss Huss) ---------------- */
const smoothBtn = $('#smoothBtn'), smoothA = $('#smoothAudio'), radUnit = $('.radio-unit'), cones = $$('.radio-unit .spk i'), phoneEl = $('#phone');
const smooth = { an: null, data: null, playing: false, lvl: 0, key: null };
const TRK = {}; $$('.trk').forEach(t => TRK[t.dataset.key] = { ...t.dataset, url: null, loading: null });
function viaScript(t) {
  // fallback: the track shipped inside a script file (works where fetching media files is blocked)
  return new Promise((res, rej) => {
    if (window[t.g]) return res(window[t.g]);
    const s = document.createElement('script'); s.src = t.js; s.async = true;
    s.onload = () => window[t.g] ? res(window[t.g]) : rej(new Error('EMPTY'));
    s.onerror = () => rej(new Error('SCRIPT BLOCKED')); document.head.appendChild(s);
  }).then(b64 => {
    const bin = atob(b64), n = bin.length, u8 = new Uint8Array(n);
    for (let i = 0; i < n; i++) u8[i] = bin.charCodeAt(i);
    window[t.g] = null; return new Blob([u8], { type: 'audio/mpeg' });
  });
}
function dataToBlob(s) {
  // a song built into the page (data: address): decode it here, no network or fetch needed
  const bin = atob(s.slice(s.indexOf(',') + 1)), n = bin.length, u8 = new Uint8Array(n);
  for (let i = 0; i < n; i++) u8[i] = bin.charCodeAt(i);
  return new Blob([u8], { type: 'audio/mpeg' });
}
function loadTrack(k) {
  const t = TRK[k]; if (t.url) return Promise.resolve(t.url); if (t.loading) return t.loading;
  if (t.src.startsWith('data:')) {
    t.loading = new Promise(res => setTimeout(res, 0)).then(() => { t.url = URL.createObjectURL(dataToBlob(t.src)); return t.url; })
      .catch(() => { t.url = t.src; return t.url; });
    return t.loading;
  }
  const viaFetch = t.src.startsWith('data:') ? Promise.reject(new Error('inline')) : fetch(t.src).then(r => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.blob(); });
  t.loading = viaFetch
    .catch(() => t.src.startsWith('data:') ? fetch(t.src).then(r => r.blob()).catch(() => viaScript(t)) : viaScript(t))
    .then(bl => { t.url = URL.createObjectURL(bl.type && bl.type.startsWith('audio') ? bl : new Blob([bl], { type: 'audio/mpeg' })); return t.url; })
    .catch(e => { t.loading = null; throw e; });
  return t.loading;
}
let prefetched = false;
function prefetchTracks() { if (prefetched) return; prefetched = true; loadTrack('smooth').catch(() => {}).then(() => loadTrack('huss')).catch(() => {}); }
const radNote = t => { $('#radNote').textContent = t; };
const trackBtns = k => $$(`[data-play="${k}"]`).concat(k === 'smooth' ? [smoothBtn] : []);
async function playTrack(k) {
  const t = TRK[k]; radioStop(); $$('#stations button').forEach(b => b.classList.remove('on'));
  if (!snd.on) setSound(true);
  const ctx = audio();
  if (!t.url) {
    radNote('LOADING ' + t.title + '…'); trackBtns(k).forEach(b => b.classList.add('loading'));
    try { await loadTrack(k); } catch (e) { trackBtns(k).forEach(b => b.classList.remove('loading')); radNote('COULD NOT LOAD THE TRACK · ' + (e.message || 'NETWORK')); return; }
    trackBtns(k).forEach(b => b.classList.remove('loading'));
  }
  if (ctx && !smooth.an) { try { const src = ctx.createMediaElementSource(smoothA); const an = ctx.createAnalyser(); an.fftSize = 256; an.smoothingTimeConstant = .45; src.connect(an); an.connect(ctx.destination); smooth.an = an; smooth.data = new Uint8Array(an.frequencyBinCount); } catch (e) {} }
  if (smooth.key !== k || smoothA.getAttribute('src') !== t.url) { smooth.key = k; smoothA.src = t.url; }
  try { await smoothA.play(); }
  catch (e) { radNote(e && e.name === 'NotAllowedError' ? 'READY · TAP PLAY AGAIN' : 'THIS BROWSER COULD NOT PLAY IT · ' + (e && e.name || '')); }
}
function toggleTrack(k) { if (smooth.playing && smooth.key === k) { smoothA.pause(); return; } playTrack(k); }
smoothBtn.addEventListener('click', () => toggleTrack('smooth'));
document.addEventListener('click', e => { const b = e.target.closest('[data-play]'); if (b) toggleTrack(b.dataset.play); });
const LABEL = { smooth: ['PLAY <em>SO SMOOTH</em> BY CHAINGANG', 'PAUSE <em>SO SMOOTH</em>'], huss: ['PLAY <em>HUSS HUSS</em> BY CHAINGANG', 'PAUSE <em>HUSS HUSS</em>'] };
function paintButtons() {
  for (const k of Object.keys(TRK)) { const on = smooth.playing && smooth.key === k; trackBtns(k).forEach(b => { b.classList.toggle('on', on); b.innerHTML = `<span class="sm-ico">${on ? '■' : '▶'}</span> ${LABEL[k][on ? 1 : 0]}`; }); }
  $$('#vaultList li').forEach(l => { const v = VAULT[+l.dataset.v]; if (v && v.track) l.classList.toggle('on', smooth.playing && smooth.key === v.track); });
}
smoothA.addEventListener('play', () => {
  const t = TRK[smooth.key]; smooth.playing = true; paintButtons();
  radUnit.classList.add('live'); phoneEl.classList.add('live'); $('#freq').textContent = t.f; ledColor = t.c; ledText(`♪ NOW PLAYING · ${t.title} · CHAINGANG · NAFKH RADIO · `); ledX = 0;
  radNote('ON AIR ✦ ' + t.title); hasIntro() ? intro.pause() : bgLevel(0);
  if (smooth.key === 'huss' && phoneEl.classList.contains('closed')) phoneEl.classList.remove('closed');
  say(smooth.key === 'huss' ? 'Huss Huss. ChainGang. This is the one.' : 'So Smooth, by ChainGang. Turn it up.');
});
const smoothOff = () => {
  smooth.playing = false; paintButtons();
  radUnit.classList.remove('live'); phoneEl.classList.remove('live'); cones.forEach(c => c.style.transform = ''); radUnit.style.setProperty('--lvl', 0); phoneEl.style.setProperty('--lvl', 0);
  if (snd.on) bgLevel(1);
};
smoothA.addEventListener('pause', smoothOff); smoothA.addEventListener('ended', smoothOff);
smoothA.addEventListener('error', () => {
  const s = smoothA.getAttribute('src'); if (!s) return;
  const t = TRK[smooth.key];
  if (t && s.startsWith('blob:') && t.src.startsWith('data:') && !t.triedData) { t.triedData = true; t.url = t.src; smoothA.src = t.src; smoothA.play().catch(() => radNote('READY · TAP PLAY AGAIN')); return; }
  smoothOff(); radNote('THIS BROWSER COULD NOT PLAY THE TRACK');
});
sndBtn.addEventListener('click', () => { if (!snd.on && smooth.playing) smoothA.pause(); });
function smoothTick() {
  if (!smooth.playing || !smooth.an) return;
  smooth.an.getByteFrequencyData(smooth.data);
  let bass = 0; for (let i = 1; i < 7; i++) bass += smooth.data[i]; bass /= 6 * 255;
  let mid = 0; for (let i = 7; i < 40; i++) mid += smooth.data[i]; mid /= 33 * 255;
  smooth.avg = smooth.avg == null ? bass : lerp(smooth.avg, bass, .04);
  smooth.peak = Math.max(bass, (smooth.peak || .3) * .997, smooth.avg + .03);
  const onset = Math.max(0, bass - smooth.avg * 1.02) / Math.max(.03, smooth.peak - smooth.avg);
  smooth.lvl = Math.max(Math.min(onset, 1), smooth.lvl * .82);
  if (wById.radio.near) { cones.forEach((c, k) => { const big = k % 5 === 4; const s = 1 + (big ? .02 + smooth.lvl * .24 : .01 + smooth.lvl * .14 + mid * .05); c.style.transform = `scale(${s.toFixed(3)})`; }); radUnit.style.setProperty('--lvl', smooth.lvl.toFixed(3)); }
  if (wById.huss.near) phoneEl.style.setProperty('--lvl', smooth.lvl.toFixed(3));
}

/* ---------------- CHAINGANG VAULT ----------------
   To use real songs: put MP3 files in /audio and add src:'audio/file.mp3' to a track below. */
const VAULT = [
  { name: 'HUSS x2', track: 'huss', f: '05.0', c: '#C6FF00', bpm: 140, wave: 'square', chord: [65.41, 98, 130.81, 155.56], arp: true, hat: true },
  { name: 'SCI-FI SCENE (FT. PRXME)', f: '05.1', c: '#2438FF', bpm: 96, wave: 'sawtooth', chord: [73.42, 110, 146.83, 174.61], arp: true, hat: true },
  { name: 'NEW ANGEL', f: '05.2', c: '#FF2E9A', bpm: 72, wave: 'triangle', chord: [196, 246.94, 293.66, 369.99], arp: false, hat: false },
  { name: 'HOMMEMADE', f: '05.3', c: '#ff9a3c', bpm: 88, wave: 'triangle', chord: [130.81, 164.81, 196, 246.94], arp: true, hat: true },
];
VAULT.forEach(v => v.name2 = v.name);
$('#vaultList').innerHTML = VAULT.map((v, i) => `<li data-v="${i}"><span>${String(i + 1).padStart(2, '0')} · ${v.name}</span><span>▶</span></li>`).join('');
const vaultEl = $('#vault'), vaultBtn = $('#vaultBtn');
function playVault(i) {
  const v = VAULT[i];
  vaultBtn.classList.add('on'); vaultBtn.textContent = '■ CHAINGANG VAULT · ' + v.name;
  if (v.track) { playTrack(v.track); return; }
  tuneObj({ ...v, name: 'CHAINGANG VAULT · ' + v.name }, null);
  $$('#vaultList li').forEach((l, k) => l.classList.toggle('on', k === i));
}
vaultBtn.addEventListener('click', () => {
  const open = !vaultEl.classList.contains('open');
  if (open) { vaultEl.style.setProperty('--vh', ($('.vault-in').scrollHeight + 10) + 'px'); vaultEl.classList.add('open'); vaultEl.setAttribute('aria-hidden', 'false'); playVault(0); whoosh(); say('The ChainGang vault. Five young men who create art. Pick a track.'); }
  else { vaultEl.classList.remove('open'); vaultEl.setAttribute('aria-hidden', 'true'); radioStop(); if (smooth.playing && smooth.key === 'huss') smoothA.pause(); vaultBtn.classList.remove('on'); vaultBtn.textContent = '▶ PLAY CHAINGANG VAULT'; $$('#vaultList li').forEach(l => l.classList.remove('on')); }
});
$('#vaultList').addEventListener('click', e => { const li = e.target.closest('[data-v]'); if (li) playVault(+li.dataset.v); });

/* ---------------- 09 THE SIGNAL ---------------- */
const snowC = $('#snowfall'), sctx = snowC.getContext('2d'), signalEl = $('#signal');
const flakes = Array.from({ length: touch ? 70 : 160 }, () => ({ x: Math.random(), y: Math.random(), r: Math.random() * 2.2 + .5, v: Math.random() * .0009 + .0004, d: Math.random() * 6.28 }));
let sigTop = 0, sigH = 1;
function snowTick(y) {
  if (y + VH < sigTop || y > sigTop + sigH) return;
  const w = snowC.clientWidth, h = snowC.clientHeight; if (snowC.width !== w || snowC.height !== h) { snowC.width = w; snowC.height = h; }
  sctx.clearRect(0, 0, w, h); sctx.fillStyle = 'rgba(235,245,255,.85)';
  const vy = y - sigTop; // only draw the visible band
  for (const f of flakes) {
    f.y += f.v * (1 + Math.abs(FKH.scrollV) * .05); f.d += .01; if (f.y > 1) f.y = 0;
    const px = (f.x + Math.sin(f.d) * .01) * w, py = f.y * h;
    if (py < vy - 20 || py > vy + VH + 20) continue;
    sctx.beginPath(); sctx.arc(px, py, f.r, 0, 6.283); sctx.fill();
  }
}
let pinged = false;
$$('.spk-hot').forEach(b => b.addEventListener('click', () => {
  b.classList.remove('ping'); void b.offsetWidth; b.classList.add('ping');
  const sc = $('#sigScene'); sc.classList.remove('shake'); void sc.offsetWidth; sc.classList.add('shake');
  beep(55, .9, 'sine', .25); setTimeout(() => beep(41, .9, 'sine', .2), 120);
  if (!pinged) { pinged = true; say('You sent it. Somewhere out there, someone just heard the cold.'); }
}));
const tuneR = $('#tuneR'), tuneImg = $('#tuneImg'), tuneStatic = $('#tuneStatic'), tuneView = $('.tune-view'); let found = false;
function tuneUpdate() {
  const f = +tuneR.value, d = Math.abs(f - 180);
  $('#tuneF').textContent = f.toFixed(1);
  tuneImg.style.filter = `blur(${Math.min(d * .35, 16).toFixed(1)}px) grayscale(${Math.min(d / 20, 1)})`;
  tuneStatic.style.opacity = Math.min(d / 25, .85).toFixed(2);
  const hit = d <= .4; tuneView.classList.toggle('found', hit);
  if (hit && !found) { found = true; chime(); say('There it is. 180. The same number the gates count to.'); }
  if (!hit) found = false;
  if (Math.random() < .2) beep(300 + d * 20, .03, 'sawtooth', .015);
}
tuneR.addEventListener('input', tuneUpdate); tuneUpdate();

/* ---------------- editorial folios ---------------- */
W.forEach((w, i) => { const f = document.createElement('div'); f.className = 'folio'; f.innerHTML = `<span>NEU ANGEL FKH · ${w.name}</span><span>ISSUE 0.1 · FOR COLE</span><span>P. ${String(i + 1).padStart(2, '0')}</span>`; w.el.appendChild(f); });

/* ---------------- 09 FOR COLE: stars + candles ---------------- */
const stars = $('#coleStars');
stars.innerHTML = Array.from({ length: touch ? 40 : 90 }, () => `<i style="left:${Math.random() * 100}%;top:${Math.random() * 100}%;animation-delay:${-Math.random() * 4}s;opacity:${.3 + Math.random() * .7}"></i>`).join('');
let candleCount = 0;
try { candleCount = +localStorage.getItem('fkh-candles') || 0; } catch (e) {}
const candlesEl = $('#candles');
function renderCandles() {
  candlesEl.innerHTML = Array.from({ length: Math.min(candleCount, 40) }, () => '<span class="candle"></span>').join('');
  $('#candleN').textContent = candleCount ? `${candleCount} ${candleCount === 1 ? 'CANDLE' : 'CANDLES'} LIT FOR COLE` : '';
}
renderCandles();
$('#candleBtn').addEventListener('click', e => {
  candleCount++; try { localStorage.setItem('fkh-candles', candleCount); } catch (err) {}
  renderCandles(); chime();
  for (let i = 0; i < 6; i++) { const s = document.createElement('i'); s.className = 'spirit'; s.style.left = (e.clientX + (Math.random() - .5) * 120) + 'px'; s.style.top = e.clientY + 'px'; s.style.setProperty('--sx', ((Math.random() - .5) * 200) + 'px'); s.style.animationDelay = (i * .15) + 's'; document.body.appendChild(s); setTimeout(() => s.remove(), 4800); }
  if (current === W.indexOf(wById.cole)) say('Thank you. He would have liked that.');
});

/* ---------------- FINALE: wings, ascension, home ---------------- */
(function buildGuideWings() {
  const make = side => { let s = ''; [{ n: 9, len: 330, w: 46, op: .55 }, { n: 7, len: 220, w: 40, op: .75 }, { n: 6, len: 120, w: 34, op: .95 }].forEach((r, ri) => { for (let k = 0; k < r.n; k++) { const t = k / (r.n - 1), ang = (-35 + t * 120) * side, len = r.len * (1 - t * .35), ox = 0, oy = ri * 6; s += `<ellipse cx="${ox + side * len / 2}" cy="${oy}" rx="${len / 2}" ry="${r.w / 2}" transform="rotate(${ang} ${ox} ${oy})" fill="#fff" fill-opacity="${r.op * .55}" stroke="#fff" stroke-opacity=".9" stroke-width="1.5"/>`; } }); return s; };
  $('#gwL').innerHTML = make(-1); $('#gwR').innerHTML = make(1);
})();
const glow = document.createElement('div'); glow.className = 'ascend-glow'; document.body.appendChild(glow);
let fin = { state: 'idle', t0: 0, hold: 0 };
function finaleCheck(now, y) {
  const atEnd = y + VH >= docH - 6;
  if (fin.state === 'idle') {
    if (atEnd && document.body.classList.contains('entered')) { if (!fin.hold) fin.hold = now; if (now - fin.hold > 900) startFinale(now); }
    else fin.hold = 0;
  }
}
function startFinale(now) {
  fin.state = 'winged'; fin.t0 = now; walkUntil = 0;
  guideEl.classList.add('winged'); glow.classList.add('on'); chime();
  say('Thank you for walking with me. This one is for Cole, for grandma, for all of you. See you at the beginning.');
  setTimeout(() => { fin.state = 'flying'; fin.t0 = performance.now(); guideEl.classList.add('flying'); whoosh(); bubble.classList.add('hide'); }, 3600);
}
const _guideFrame = guideFrame;
guideFrame = function (now) {
  if (fin.state === 'flying') {
    const t = Math.min((now - fin.t0) / 3800, 1), e = t * t * (3 - 2 * t);
    const x = gx * (VW - gW) + Math.sin(t * 9) * 40 * (1 - t) + (VW / 2 - gx * (VW - gW) - gW / 2) * e * .6;
    guideEl.style.transform = `translate3d(${x}px,${-e * (VH + 420)}px,0) scale(${1 - e * .35}) rotate(${Math.sin(t * 7) * 6}deg)`;
    legL.style.transform = 'rotate(10deg)'; legR.style.transform = 'rotate(-6deg)';
    if (t >= 1) {
      fin.state = 'home'; glow.classList.remove('on');
      go(0);
      setTimeout(() => { guideEl.classList.remove('winged', 'flying'); gx = .03; fin.state = 'idle'; fin.hold = 0; flash(); say('Back at the beginning. The odyssey is always open. Walk it again whenever you need to.'); }, 1300);
    }
    return;
  }
  if (fin.state === 'winged') { const e = Math.min((now - fin.t0) / 3600, 1); _guideFrame(now); guideEl.style.transform += ` translate3d(0,${-Math.sin(e * Math.PI / 2) * 40}px,0)`; return; }
  if (fin.state === 'home') return;
  _guideFrame(now);
};

/* ---------------- HALO GAME ---------------- */
let halos = 0; const haloTotal = $$('.halo').length; $('#haloT').textContent = haloTotal;
$$('.halo').forEach(h => h.addEventListener('click', e => {
  e.stopPropagation(); if (h.classList.contains('got')) return;
  h.classList.add('got'); halos++; $('#haloN').textContent = halos; chime(); featherBurst(e.clientX, e.clientY);
  say(halos < haloTotal ? `A halo. ${haloTotal - halos} left, hidden somewhere in the worlds. Find them all.` : 'Every halo. You found the signal.');
  if (halos === haloTotal) setTimeout(() => { flash(); $('#secret').classList.add('on'); }, 900);
}));
$('#secretClose').addEventListener('click', () => $('#secret').classList.remove('on'));
function featherBurst(x, y) {
  for (let i = 0; i < 16; i++) {
    const s = document.createElement('span'); s.className = 'burst'; s.textContent = ['✦', 'FKH', '✧', '†'][i % 4];
    s.style.left = x + 'px'; s.style.top = y + 'px'; document.body.appendChild(s);
    const a = Math.random() * Math.PI * 2, d = 80 + Math.random() * 160;
    s.animate([{ transform: 'translate(-50%,-50%) scale(.4)', opacity: 1 }, { transform: `translate(calc(-50% + ${Math.cos(a) * d}px),calc(-50% + ${Math.sin(a) * d}px)) scale(1.2) rotate(${(Math.random() - .5) * 180}deg)`, opacity: 0 }], { duration: 1000 + Math.random() * 600, easing: 'cubic-bezier(.2,.8,.2,1)' }).onfinish = () => s.remove();
  }
}
// secret: type F-K-H anywhere
let buf = '';
addEventListener('keydown', e => { if (e.target.tagName === 'INPUT') return; buf = (buf + e.key.toLowerCase()).slice(-3); if (buf === 'fkh') { flash(); featherBurst(innerWidth / 2, innerHeight / 2); chime(); say('You said the name. The house heard you.'); } });


/* ---------------- modals, Esc, polish ---------------- */
const modals = ['#lightbox', '#polaroid', '#secret', '#bag'];
const modalOpen = () => modals.some(s => { const el = $(s); return el && (el.classList.contains('on') || el.classList.contains('open')); });
let wasModal = false;
new MutationObserver(() => { if (!lenis || !document.body.classList.contains('entered')) return; const m = modalOpen(); if (m === wasModal) return; wasModal = m; m ? lenis.stop() : lenis.start(); }).observe(document.body, { subtree: true, attributes: true, attributeFilter: ['class'] });
addEventListener('keydown', e => { if (e.key !== 'Escape') return; $('#lightbox').classList.remove('on'); $('#polaroid').classList.remove('on'); $('#secret').classList.remove('on'); $('#bag').classList.remove('open'); });
if (document.fonts) document.fonts.ready.then(() => { if (radio.obj) ledText(`♪ NOW PLAYING · ${radio.obj.name} ${radio.obj.f} · NAFKH RADIO · NEU ANGEL FKH · `); else ledText('NAFKH RADIO · TUNE A STATION · BROADCASTING FROM THE HOUSE OF NEU ANGEL · FOR COLE · '); });
$$('img[loading="lazy"]').forEach(im => { if (im.complete && im.naturalWidth) return; im.classList.add('fade'); im.addEventListener('load', () => im.classList.add('ld'), { once: true }); im.addEventListener('error', () => im.classList.add('ld'), { once: true }); });

window.FKH.go = go;
$$('[data-par]').forEach(el => parEls.push({ el, k: +el.dataset.par }));
measure(); addEventListener('resize', measure); addEventListener('load', measure); setTimeout(measure, 1500);
if (document.fonts) document.fonts.ready.then(measure);
new ResizeObserver(() => measure()).observe(document.querySelector('main'));
const _say = say; say = function (t) { _say(t); requestAnimationFrame(() => bW = bubble.offsetWidth); };
})();
