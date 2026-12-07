// Sandra Walburgh Estates · parametric house builder
// Builds a house from a plan (walls with openings, rooms, gable roofs, extras),
// supports a construction timeline and three render modes.
import * as THREE from 'three';
import { CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';

export const PHASES = [
  { key: 'survey',  name: 'Survey & pegging',      r: [0.00, 0.08] },
  { key: 'slab',    name: 'Foundations & slab',    r: [0.08, 0.18] },
  { key: 'walls',   name: 'Brickwork & rooms',     r: [0.18, 0.48] },
  { key: 'frames',  name: 'Frames & glazing',      r: [0.48, 0.58] },
  { key: 'trusses', name: 'Roof trusses',          r: [0.58, 0.70] },
  { key: 'roof',    name: 'Roof covering',         r: [0.70, 0.82] },
  { key: 'finish',  name: 'Finishes & landscaping', r: [0.82, 1.00] },
];
const PH = Object.fromEntries(PHASES.map(p => [p.key, p.r]));

const FLOOR = {
  living: 0xebe5ec, dining: 0xe6dfe8, kitchen: 0xd9d1e3, bath: 0xcdbfe6, bed: 0xf2eee9,
  garage: 0x8f8b97, passage: 0xe3dde8, office: 0xe8e3ec, industrial: 0xa9a4b0,
  laundry: 0xd6cfdd, foyer: 0xe3dde8, balcony: 0x6a5a7c, study: 0xece6ef,
};

const OPEN = {
  door:   { y0: 0,   y1: 2.1, fill: null },
  arch:   { y0: 0,   y1: 2.4, fill: null },
  win:    { y0: 0.9, y1: 2.1, fill: 'glass' },
  slide:  { y0: 0,   y1: 2.4, fill: 'glass' },
  garage: { y0: 0,   y1: 2.4, fill: 'garageDoor' },
};

const ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
const clamp01 = v => Math.max(0, Math.min(1, v));

function makeMats() {
  const m = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: .8, metalness: .02, transparent: true, ...o });
  const mats = {
    wall: m(0xf6f3f8), wallInt: m(0xefeaf3), slab: m(0x3a3044), roof: m(0x1c1424, { roughness: .55, metalness: .25 }),
    truss: m(0xb99b78, { roughness: .9 }), glass: m(0x9d7bea, { opacity: .35, roughness: .1, metalness: .4, depthWrite: false }),
    garageDoor: m(0x2a2133, { metalness: .4, roughness: .4 }), fixture: m(0xfbfaff), accent: m(0x5e239d), dark: m(0x231a2d),
    deck: m(0x4a3a35, { roughness: .9 }), pool: m(0x7c5ce0, { emissive: 0x3a1d80, emissiveIntensity: .35, roughness: .15, opacity: .85 }),
    coping: m(0xe9e4ee), tree: m(0x2b2238, { flatShading: true }), trunk: m(0x3b2e2a), drive: m(0x4a4452), ground: m(0x15101c, { roughness: 1 }),
  };
  mats.floors = {};
  for (const k in FLOOR) mats.floors[k] = m(FLOOR[k]);
  mats.edge = new THREE.LineBasicMaterial({ color: 0x5e239d, transparent: true, opacity: .35 });
  mats.line = new THREE.LineBasicMaterial({ color: 0xc9b3f2, transparent: true, opacity: .8 });
  return mats;
}

function boxGeo(w, h, d) { const g = new THREE.BoxGeometry(w, h, d); g.translate(0, h / 2, 0); return g; }

export function buildHouse(plan, opts = {}) {
  const mats = makeMats();
  const group = new THREE.Group();
  const parts = [];
  const labels = [];
  const H = plan.H || 3;
  const cutH = opts.cutH || Infinity;
  const roofGroup = new THREE.Group(); group.add(roofGroup);

  function add(geo, matKey, parent = group, edges = true) {
    const mat = typeof matKey === 'string' ? mats[matKey] : matKey;
    const mesh = new THREE.Mesh(geo, mat);
    mesh.castShadow = true; mesh.receiveShadow = true;
    if (edges) { const e = new THREE.LineSegments(new THREE.EdgesGeometry(geo, 20), mats.edge); mesh.add(e); }
    parent.add(mesh);
    return mesh;
  }
  function stagger(list, phase, spread = .72) {
    const [a, b] = PH[phase]; const n = list.length || 1; const span = b - a;
    list.forEach((it, i) => {
      const t0 = a + span * spread * (i / n);
      it.t0 = t0; it.t1 = Math.min(b, t0 + span * (1 - spread) + span * spread / n * 1.5);
      parts.push(it);
    });
  }

  // ---- ground + site
  const bb = plan.bounds; // {x0,z0,x1,z1}
  const cx = (bb.x0 + bb.x1) / 2, cz = (bb.z0 + bb.z1) / 2;
  if (opts.ground !== false) {
    const g = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), mats.ground);
    g.rotation.x = -Math.PI / 2; g.position.set(cx, -0.31, cz); g.receiveShadow = true; group.add(g);
  }
  // survey lines: erf boundary + building lines
  const surveyLines = [];
  if (plan.site) {
    const s = plan.site; const pts = [[s.x0, s.z0], [s.x1, s.z0], [s.x1, s.z1], [s.x0, s.z1], [s.x0, s.z0]];
    const geo = new THREE.BufferGeometry().setFromPoints(pts.map(p => new THREE.Vector3(p[0], -0.28, p[1])));
    const l = new THREE.Line(geo, new THREE.LineDashedMaterial({ color: 0xc9b3f2, dashSize: .6, gapSize: .35, transparent: true, opacity: .8 }));
    l.computeLineDistances(); group.add(l); surveyLines.push({ o: l, kind: 'draw', n: pts.length });
    // pegs
    pts.slice(0, 4).forEach(p => { const peg = add(boxGeo(.12, .7, .12), 'accent', group, false); peg.position.set(p[0], -0.3, p[1]); surveyLines.push({ o: peg, kind: 'rise' }); });
  }
  for (const w of plan.walls.filter(w => w.ext)) {
    const geo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(w.a[0], -0.27, w.a[1]), new THREE.Vector3(w.b[0], -0.27, w.b[1])]);
    const l = new THREE.Line(geo, mats.line); group.add(l); surveyLines.push({ o: l, kind: 'draw', n: 2 });
  }
  stagger(surveyLines, 'survey', .6);

  // ---- slab + floors
  const slabs = [];
  for (const r of plan.slabs || [bb]) {
    const s = add(boxGeo(r.x1 - r.x0 + .3, .3, r.z1 - r.z0 + .3), 'slab');
    s.position.set((r.x0 + r.x1) / 2, -0.3, (r.z0 + r.z1) / 2); slabs.push({ o: s, kind: 'rise' });
  }
  for (const rm of plan.rooms) {
    if (rm.kind === 'outdoor') continue;
    const f = add(boxGeo(rm.x1 - rm.x0 - .02, .02, rm.z1 - rm.z0 - .02), mats.floors[rm.kind] || mats.floors.living, group, false);
    f.position.set((rm.x0 + rm.x1) / 2, 0, (rm.z0 + rm.z1) / 2); slabs.push({ o: f, kind: 'rise' });
  }
  stagger(slabs, 'slab', .5);

  // ---- walls
  const wallParts = [], frameParts = [];
  const sorted = plan.walls.map(w => ({ w, k: (w.a[1] + w.b[1]) / 2 * 1.3 + (w.a[0] + w.b[0]) / 2 }))
    .sort((p, q) => p.k - q.k).map(p => p.w);
  for (const w of sorted) {
    const dx = w.b[0] - w.a[0], dz = w.b[1] - w.a[1];
    const len = Math.hypot(dx, dz); const ux = dx / len, uz = dz / len; const rot = -Math.atan2(dz, dx);
    const th = w.ext ? .23 : .12; const matKey = w.ext ? 'wall' : 'wallInt';
    const wg = new THREE.Group(); group.add(wg);
    const piece = (s0, s1, y0, y1, key = matKey, thick = th) => {
      y1 = Math.min(y1, cutH); if (y1 - y0 < .01 || s1 - s0 < .01) return null;
      const m = add(boxGeo(s1 - s0 + (key === matKey ? th * .5 : 0), y1 - y0, thick), key, wg);
      const mid = (s0 + s1) / 2; m.position.set(w.a[0] + ux * mid, y0, w.a[1] + uz * mid); m.rotation.y = rot; return m;
    };
    const ops = (w.ops || []).slice().sort((p, q) => p.t - q.t);
    let cur = 0; const pieces = [];
    for (const op of ops) {
      const spec = OPEN[op.k]; const s0 = op.t - op.w / 2, s1 = op.t + op.w / 2;
      if (s0 > cur) pieces.push(piece(cur, s0, 0, H));
      if (spec.y0 > 0) pieces.push(piece(s0, s1, 0, spec.y0));
      pieces.push(piece(s0, s1, spec.y1, H));
      if (spec.fill && spec.y0 < cutH) {
        const f = piece(s0 + .03, s1 - .03, spec.y0, spec.y1, spec.fill, op.k === 'garage' ? th * .5 : .04);
        if (f) frameParts.push({ o: f, kind: 'rise' });
      }
      if (op.k === 'door' || op.k === 'arch' || op.k === 'win' || op.k === 'slide') {
        // timber/alu frame outline
        const fy0 = Math.max(0, spec.y0 - .05), fy1 = Math.min(spec.y1 + .05, cutH);
        if (fy1 - fy0 > .2) {
          const fr = add(frameRing(s1 - s0 + .1, fy1 - fy0, th + .04, spec.y0 === 0), 'dark', wg);
          fr.position.set(w.a[0] + ux * op.t, fy0, w.a[1] + uz * op.t); fr.rotation.y = rot;
          frameParts.push({ o: fr, kind: 'rise' });
        }
      }
      cur = s1;
    }
    if (cur < len) pieces.push(piece(cur, len, 0, H));
    pieces.filter(Boolean).forEach(p => wallParts.push({ o: p, kind: 'rise' }));
  }
  stagger(wallParts, 'walls', .8);

  // labels with the walls
  const labelParts = [];
  if (opts.labels !== false) for (const rm of plan.rooms) {
    if (!rm.name) continue;
    const el = document.createElement('div'); el.className = 'room-lbl';
    const area = (rm.x1 - rm.x0) * (rm.z1 - rm.z0);
    el.innerHTML = `<b>${rm.name}</b><span>${area.toFixed(1)} m²</span>`;
    const o = new CSS2DObject(el); o.position.set((rm.x0 + rm.x1) / 2, rm.kind === 'outdoor' ? .5 : 1.2, (rm.z0 + rm.z1) / 2);
    group.add(o); labels.push(o); labelParts.push({ o, el, kind: 'label' });
  }
  stagger(labelParts, 'walls', .9);

  // ---- furniture & fixtures
  const fix = [];
  for (const rm of plan.rooms) furnish(rm, add, fix, mats);

  stagger(frameParts, 'frames', .7);

  // ---- roofs
  const trussParts = [], roofParts = [];
  if (opts.roof !== false && isFinite(H) && cutH === Infinity) for (const r of plan.roofs || []) gable(r, H, mats, add, roofGroup, trussParts, roofParts);
  stagger(trussParts, 'trusses', .85);
  stagger(roofParts, 'roof', .7);

  // ---- extras (deck, pool, drive, trees)
  const ex = plan.extras || {};
  if (ex.deck) for (const d of [].concat(ex.deck)) { const m = add(boxGeo(d.x1 - d.x0, .15, d.z1 - d.z0), 'deck'); m.position.set((d.x0 + d.x1) / 2, -.15, (d.z0 + d.z1) / 2); fix.push({ o: m, kind: 'rise' }); }
  if (ex.drive) { const d = ex.drive; const m = add(boxGeo(d.x1 - d.x0, .05, d.z1 - d.z0), 'drive', group, false); m.position.set((d.x0 + d.x1) / 2, -.3, (d.z0 + d.z1) / 2); fix.push({ o: m, kind: 'rise' }); }
  if (ex.pool) {
    const p = ex.pool; const w = p.x1 - p.x0, d = p.z1 - p.z0;
    const cop = add(boxGeo(w + .8, .12, d + .8), 'coping'); cop.position.set((p.x0 + p.x1) / 2, -.2, (p.z0 + p.z1) / 2);
    const water = add(boxGeo(w, .06, d), 'pool', group, false); water.position.set((p.x0 + p.x1) / 2, -.06, (p.z0 + p.z1) / 2);
    fix.push({ o: cop, kind: 'rise' }, { o: water, kind: 'rise' });
  }
  if (ex.trees) for (const t of ex.trees) {
    const tg = new THREE.Group(); tg.position.set(t[0], -.3, t[1]); group.add(tg);
    const s = t[2] || 1;
    const trunk = add(boxGeo(.18 * s, 1.4 * s, .18 * s), 'trunk', tg, false);
    const crown = add(new THREE.IcosahedronGeometry(1.1 * s, 0), 'tree', tg); crown.position.y = 2.1 * s;
    fix.push({ o: tg, kind: 'grow' });
  }
  stagger(fix, 'finish', .8);

  // store base positions
  for (const p of parts) { p.o.userData.baseY = p.o.position.y; if (p.kind === 'draw') p.count = p.o.geometry.attributes.position.count; }

  const api = {
    group, parts, labels, mats, roofGroup, bounds: bb, center: new THREE.Vector3(cx, 0, cz),
    size: Math.max(bb.x1 - bb.x0, bb.z1 - bb.z0),
    update(t) {
      for (const p of parts) {
        const e = ease(clamp01((t - p.t0) / Math.max(1e-4, p.t1 - p.t0)));
        const o = p.o;
        switch (p.kind) {
          case 'rise': o.visible = e > .002; o.scale.y = Math.max(e, .002); break;
          case 'drop': o.visible = e > .002; o.position.y = o.userData.baseY + (1 - e) * 6; break;
          case 'grow': o.visible = e > .002; o.scale.setScalar(Math.max(e, .002)); break;
          case 'label': p.el.style.opacity = e; p.el.style.transform = `translateY(${(1 - e) * 8}px)`; break;
          case 'draw': o.visible = e > .002; o.geometry.setDrawRange(0, Math.max(2, Math.ceil(e * p.count))); break;
        }
      }
    },
    setMode(mode) { applyMode(mats, mode); api.mode = mode; },
    phaseAt(t) { return PHASES.findIndex(p => t >= p.r[0] && t < p.r[1] + (p.key === 'finish' ? .01 : 0)); },
  };
  api.update(opts.t ?? 1);
  api.setMode(opts.mode || 'solid');
  return api;
}

function frameRing(w, h, d, noSill) {
  // a rectangular frame (outline of an opening) built from four thin boxes merged
  const t = .07; const geos = [];
  const push = (gw, gh, x, y) => { const g = new THREE.BoxGeometry(gw, gh, d); g.translate(x, y, 0); geos.push(g); };
  push(t, h, -w / 2 + t / 2, h / 2); push(t, h, w / 2 - t / 2, h / 2); push(w, t, 0, h - t / 2); if (!noSill) push(w, t, 0, t / 2);
  return mergeGeos(geos);
}
function mergeGeos(geos) {
  const pos = [], nor = [], idx = []; let off = 0;
  for (const g of geos) {
    const gi = g.toNonIndexed ? g : g; const p = g.attributes.position.array, n = g.attributes.normal.array, ix = g.index.array;
    for (let i = 0; i < p.length; i++) { pos.push(p[i]); nor.push(n[i]); }
    for (let i = 0; i < ix.length; i++) idx.push(ix[i] + off);
    off += p.length / 3;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  out.setIndex(idx); return out;
}

function gable(r, H, mats, add, parent, trussParts, roofParts) {
  const alongX = r.axis === 'x';
  const L = alongX ? r.x1 - r.x0 : r.z1 - r.z0;
  const W = alongX ? r.z1 - r.z0 : r.x1 - r.x0;
  const s = W / 2, rise = r.rise || s * .5, oh = r.oh ?? .6;
  const g = new THREE.Group();
  g.position.set((r.x0 + r.x1) / 2, H, (r.z0 + r.z1) / 2);
  g.rotation.y = alongX ? 0 : Math.PI / 2;
  parent.add(g);
  const ang = Math.atan2(rise, s), slope = Math.hypot(s, rise);
  for (const sg of [1, -1]) {
    const m = add(new THREE.BoxGeometry(L + 2 * oh, .14, slope + oh), 'roof', g);
    m.position.set(0, rise / 2 - Math.sin(ang) * oh / 2 + .1, sg * (s / 2 + Math.cos(ang) * oh / 2));
    m.rotation.x = sg * ang; roofParts.push({ o: m, kind: 'drop' });
  }
  // ridge cap
  const cap = add(new THREE.BoxGeometry(L + 2 * oh, .12, .3), 'dark', g); cap.position.set(0, rise + .16, 0); roofParts.push({ o: cap, kind: 'drop' });
  // gable end walls
  const tri = new THREE.Shape([new THREE.Vector2(-s, 0), new THREE.Vector2(s, 0), new THREE.Vector2(0, rise)]);
  for (const end of [-1, 1]) {
    if ((end === -1 && r.noStartGable) || (end === 1 && r.noEndGable)) continue;
    const geo = new THREE.ExtrudeGeometry(tri, { depth: .23, bevelEnabled: false }); geo.translate(0, 0, -.115);
    const m = add(geo, 'wall', g); m.rotation.y = Math.PI / 2; m.position.x = end * (L / 2 - .1);
    roofParts.push({ o: m, kind: 'drop' });
  }
  // trusses
  const member = (tg, p, q) => {
    const dz = q[0] - p[0], dy = q[1] - p[1], len = Math.hypot(dz, dy);
    const m = add(new THREE.BoxGeometry(.06, .14, len), 'truss', tg, false);
    m.position.set(0, (p[1] + q[1]) / 2, (p[0] + q[0]) / 2); m.rotation.x = Math.atan2(-dy, dz);
  };
  const n = Math.max(2, Math.round(L / 1.2));
  for (let i = 0; i <= n; i++) {
    const tg = new THREE.Group(); tg.position.x = -L / 2 + L * i / n + (i === 0 ? .2 : i === n ? -.2 : 0); g.add(tg);
    member(tg, [-s, 0], [s, 0]); member(tg, [-s, 0], [0, rise]); member(tg, [s, 0], [0, rise]);
    member(tg, [0, 0], [0, rise]); member(tg, [-s / 2, 0], [0, rise * .55]); member(tg, [s / 2, 0], [0, rise * .55]);
    trussParts.push({ o: tg, kind: 'drop' });
  }
}

function furnish(rm, add, fix, mats) {
  const w = rm.x1 - rm.x0, d = rm.z1 - rm.z0, cx = (rm.x0 + rm.x1) / 2, cz = (rm.z0 + rm.z1) / 2;
  const long = w >= d; // long axis
  const put = (bw, bh, bd, x, z, key = 'fixture', y = 0, swap = true) => {
    const [gw, gd] = (swap && !long) ? [bd, bw] : [bw, bd];
    const m = add(boxGeo(gw, bh, gd), key); m.position.set(x, y + .02, z); fix.push({ o: m, kind: 'grow' }); return m;
  };
  const along = (u, v) => long ? [cx + u, cz + v] : [cx + v, cz + u]; // u along long axis, v across
  const L = Math.max(w, d), S = Math.min(w, d);
  switch (rm.kind) {
    case 'bed': {
      const main = /main|suite/i.test(rm.name || '');
      const bw = main ? 1.8 : 1.4, bl = 2.0;
      const [x, z] = along(0, -S / 2 + bl / 2 + .15);
      put(bl, .5, bw, x, z, 'fixture', 0, !long); // bed body along short axis against wall
      const [hx, hz] = along(0, -S / 2 + .12); put(.12, 1.1, bw + .2, hx, hz, 'accent', 0, !long);
      const [tx, tz] = along(0, -S / 2 + bl * .72 + .15); put(.5, .52, bw + .02, tx, tz, 'accent', 0, !long);
      for (const sg of [-1, 1]) { const [nx, nz] = along(sg * (bw / 2 + .4), -S / 2 + .4); put(.45, .5, .4, nx, nz, 'dark'); }
      if (L > 4.2) { const [ax, az] = along(L / 2 - .4, 0); put(.6, 2.1, Math.min(2.4, S - .6), ax, az, 'dark', 0, false); }
      break;
    }
    case 'bath': {
      const [bx, bz] = along(-L / 2 + .95, -S / 2 + .45); put(1.7, .55, .75, bx, bz);
      const [tx, tz] = along(L / 2 - .4, -S / 2 + .4); put(.4, .42, .65, tx, tz);
      const [vx, vz] = along(.2, S / 2 - .3); put(Math.min(1.4, L * .4), .85, .5, vx, vz, 'dark');
      if (L > 3.2) { const [sx, sz] = along(L / 2 - .55, S / 2 - .55); put(.9, 2.0, .9, sx, sz, 'glass'); }
      break;
    }
    case 'kitchen': {
      const [ax, az] = along(0, -S / 2 + .3); put(L - .3, .9, .6, ax, az, 'fixture');
      const [bx, bz] = along(-L / 2 + .3, 0); put(.6, .9, S - .3, bx, bz, 'fixture');
      if (S > 3.2) { const [ix, iz] = along(.3, .4); put(Math.min(2.4, L * .5), .92, .9, ix, iz, 'dark'); }
      break;
    }
    case 'living': {
      const [rx, rz] = along(0, 0); put(Math.min(3.2, L * .6), .01, Math.min(2.4, S * .6), rx, rz, 'accent');
      const [sx, sz] = along(0, -Math.min(1.4, S * .3)); put(Math.min(2.6, L * .55), .75, .9, sx, sz, 'dark');
      const [cx2, cz2] = along(0, .15); put(1.1, .38, .6, cx2, cz2, 'fixture');
      break;
    }
    case 'dining': {
      const [tx, tz] = along(0, 0); put(Math.min(2.2, L * .5), .76, 1.0, tx, tz, 'dark');
      for (const u of [-.6, 0, .6]) for (const v of [-.8, .8]) { const [x, z] = along(u * Math.min(1, L / 4), v); put(.45, .5, .45, x, z, 'fixture'); }
      break;
    }
    case 'garage': {
      const cars = L > 5.2 ? 2 : 1;
      for (let i = 0; i < cars; i++) { const [x, z] = along(cars === 2 ? (i ? 1.45 : -1.45) : 0, 0); put(1.85, 1.35, 4.4, x, z, 'dark', 0, !long); }
      break;
    }
    case 'office': { const [x, z] = along(0, -S / 2 + .45); put(Math.min(1.8, L * .5), .75, .7, x, z, 'dark'); break; }
    case 'industrial': {
      for (let i = 0; i < 4; i++) { const [x, z] = along(-L / 2 + 2 + i * (L - 4) / 3, -S / 2 + 1); put(1.2, 3.2, Math.min(8, L * .2), x, z, 'dark', 0, false); }
      break;
    }
    case 'laundry': { const [x, z] = along(0, -S / 2 + .35); put(Math.min(1.8, L - .4), .9, .6, x, z, 'fixture'); break; }
  }
}

function applyMode(m, mode) {
  const meshKeys = ['wall', 'wallInt', 'slab', 'roof', 'truss', 'garageDoor', 'fixture', 'accent', 'dark', 'deck', 'coping', 'tree', 'trunk', 'drive'];
  const all = [...meshKeys.map(k => m[k]), ...Object.values(m.floors)];
  for (const mat of all) { mat.visible = true; mat.opacity = 1; mat.depthWrite = true; }
  m.glass.visible = true; m.pool.visible = true; m.ground.visible = true;
  if (mode === 'solid') {
    m.edge.color.set(0x5e239d); m.edge.opacity = .28;
  } else if (mode === 'blueprint') {
    for (const mat of all) mat.visible = false;
    for (const f of Object.values(m.floors)) { f.visible = true; f.opacity = .06; f.depthWrite = false; }
    m.glass.visible = false; m.pool.visible = false; m.ground.visible = false;
    m.edge.color.set(0xffffff); m.edge.opacity = .85;
  } else if (mode === 'xray') {
    for (const k of ['wall', 'wallInt']) { m[k].opacity = .16; m[k].depthWrite = false; }
    for (const k of ['roof', 'slab', 'garageDoor']) { m[k].opacity = .08; m[k].depthWrite = false; }
    m.truss.opacity = .35;
    m.edge.color.set(0xc9b3f2); m.edge.opacity = .55;
  }
  for (const mat of [...all, m.glass, m.pool]) mat.needsUpdate = true;
}

// ------------------------------------------------------------------
// Concept home for the Ruimsig land: an L-shaped single-storey family home
// ------------------------------------------------------------------
export const RUIMSIG_PLAN = (() => {
  const W = (a, b, ext, ops = []) => ({ a, b, ext, ops });
  const walls = [
    // exterior (L-shape)
    W([0, 0], [18, 0], true, [{ t: 3, w: 5, k: 'garage' }, { t: 7.5, w: 1.2, k: 'door' }, { t: 13.5, w: 6, k: 'slide' }]),
    W([18, 0], [18, 22], true, [{ t: 3, w: 2, k: 'win' }, { t: 8, w: 2, k: 'win' }, { t: 12, w: 2, k: 'win' }, { t: 16, w: 1, k: 'win' }, { t: 20, w: 1.2, k: 'win' }]),
    W([18, 22], [10, 22], true, [{ t: 5.5, w: 3, k: 'slide' }, { t: 1.5, w: 1, k: 'win' }]),
    W([10, 22], [10, 10], true, [{ t: 2, w: 2, k: 'win' }, { t: 9, w: 1, k: 'win' }]),
    W([10, 10], [0, 10], true, [{ t: 4.5, w: 2.2, k: 'win' }, { t: 8.5, w: 1, k: 'win' }]),
    W([0, 10], [0, 0], true, [{ t: 2, w: 1, k: 'win' }]),
    // interior
    W([6, 0], [6, 6], false, [{ t: 3, w: .9, k: 'door' }]),
    W([0, 6], [6, 6], false, [{ t: 1.5, w: .9, k: 'door' }]),
    W([3, 6], [3, 10], false, [{ t: 2, w: .9, k: 'door' }]),
    W([9, 0], [9, 4.2], false, []),
    W([10, 10], [18, 10], false, [{ t: 1, w: 1.2, k: 'arch' }]),
    W([12, 10], [12, 18], false, [{ t: 2, w: .9, k: 'door' }, { t: 6, w: .9, k: 'door' }]),
    W([12, 14], [18, 14], false, []),
    W([10, 18], [18, 18], false, [{ t: 1, w: 1, k: 'door' }]),
    W([15, 18], [15, 22], false, [{ t: 2, w: .9, k: 'door' }]),
  ];
  const R = (name, kind, x0, z0, x1, z1) => ({ name, kind, x0, z0, x1, z1 });
  const rooms = [
    R('Double garage', 'garage', 0, 0, 6, 6),
    R('Laundry', 'laundry', 0, 6, 3, 10),
    R('Kitchen', 'kitchen', 3, 6, 8, 10),
    R('Entrance', 'foyer', 6, 0, 9, 6),
    R('Living', 'living', 9, 0, 18, 6),
    R('Dining', 'dining', 8, 6, 18, 10),
    R('Passage', 'passage', 10, 10, 12, 18),
    R('Bedroom 2', 'bed', 12, 10, 18, 14),
    R('Family bathroom', 'bath', 12, 14, 18, 18),
    R('Main bedroom', 'bed', 10, 18, 15, 22),
    R('En-suite', 'bath', 15, 18, 18, 22),
    R('Patio', 'outdoor', 9, -4, 18, 0),
  ];
  return {
    H: 3, walls, rooms,
    bounds: { x0: -6, z0: -14, x1: 26, z1: 28 },
    site: { x0: -6, z0: -14, x1: 26, z1: 28 },
    slabs: [{ x0: 0, z0: 0, x1: 18, z1: 10 }, { x0: 10, z0: 10, x1: 18, z1: 22 }],
    roofs: [
      { x0: 0, z0: 0, x1: 18, z1: 10, axis: 'x', rise: 2.6 },
      { x0: 10, z0: 5, x1: 18, z1: 22, axis: 'z', rise: 2.1, noStartGable: true },
    ],
    extras: {
      deck: { x0: 9, z0: -4, x1: 18, z1: 0 },
      pool: { x0: 11, z0: -10.5, x1: 17.5, z1: -6 },
      drive: { x0: 0, z0: -14, x1: 6, z1: 0 },
      trees: [[-3, -10, 1.2], [22, -9, 1.4], [23, 4, 1], [22.5, 16, 1.3], [5, 18, 1.1], [-3, 15, .9], [2, 24, 1.2], [24, 25, .9], [8, -11, .8]],
    },
  };
})();

// ------------------------------------------------------------------
// Indicative layout drawn from a listing's bedroom / bathroom / parking count
// ------------------------------------------------------------------
export function planFromListing(l) {
  const isApt = /apartment|flat|unit/i.test(l.type), isInd = /industrial|commercial|factory/i.test(l.type);
  const rowA = [], rowB = [];
  const bed = Math.max(0, Math.round(l.bed || 0)), bathFull = Math.floor(l.bath || 0), half = (l.bath || 0) % 1 >= .5;
  if (isInd) {
    const area = parseFloat(l.size) || 400; const fl = Math.sqrt(area * .78);
    rowA.push({ name: 'Factory floor', kind: 'industrial', w: fl * 1.3, d: fl * .6 * 1.0 });
    rowB.push({ name: 'Office', kind: 'office', w: 5, d: 4 }, { name: 'Ablutions', kind: 'bath', w: 3.5, d: 4 }, { name: 'Store', kind: 'garage', w: 4, d: 4 });
  } else {
    rowA.push({ name: isApt ? 'Living & dining' : 'Living', kind: 'living', w: isApt ? 5.4 : 5.6, d: 5 });
    if (!isApt && bed >= 3) rowA.push({ name: 'Dining', kind: 'dining', w: 4, d: 5 });
    rowA.push({ name: 'Kitchen', kind: 'kitchen', w: isApt ? 3.4 : 4.2, d: 5 });
    if (!isApt && l.park >= 2) rowA.push({ name: 'Garage', kind: 'garage', w: 6, d: 6 });
    for (let i = 0; i < bed; i++) rowB.push({ name: i === 0 ? 'Main bedroom' : `Bedroom ${i + 1}`, kind: 'bed', w: i === 0 ? 4.4 : 3.6, d: 4.2 });
    for (let i = 0; i < bathFull; i++) rowB.splice(Math.min(rowB.length, 1 + i * 2), 0, { name: i === 0 && bed > 1 ? 'En-suite' : 'Bathroom', kind: 'bath', w: 2.6, d: 4.2 });
    if (half) rowB.push({ name: 'Guest WC', kind: 'bath', w: 1.8, d: 4.2 });
    if (bed === 0 && !isInd) rowB.push({ name: 'Studio', kind: 'bed', w: 4, d: 4.2 });
  }
  const dA = Math.max(...rowA.map(r => r.d)), dB = Math.max(...rowB.map(r => r.d), 3), P = isInd ? 0 : 1.4;
  const wA = rowA.reduce((s, r) => s + r.w, 0), wB = rowB.reduce((s, r) => s + r.w, 0), Wt = Math.max(wA, wB);
  const stretch = (row, total) => { const k = Wt / total; row.forEach(r => r.w *= k); };
  stretch(rowA, wA); stretch(rowB, wB);
  const rooms = []; let x = 0;
  for (const r of rowA) { rooms.push({ name: r.name, kind: r.kind, x0: x, z0: 0, x1: x + r.w, z1: dA }); x += r.w; }
  x = 0;
  for (const r of rowB) { rooms.push({ name: r.name, kind: r.kind, x0: x, z0: dA + P, x1: x + r.w, z1: dA + P + dB }); x += r.w; }
  if (P) rooms.push({ name: '', kind: 'passage', x0: 0, z0: dA, x1: Wt, z1: dA + P });
  const D = dA + P + dB;
  // walls from room edges (deduped)
  const map = new Map(); const r2 = v => Math.round(v * 100) / 100;
  const addEdge = (a, b, room, side) => {
    const key = [r2(a[0]), r2(a[1]), r2(b[0]), r2(b[1])].join(',');
    const ext = (a[1] === 0 && b[1] === 0) || (r2(a[1]) === r2(D) && r2(b[1]) === r2(D)) || (a[0] === 0 && b[0] === 0) || (r2(a[0]) === r2(Wt) && r2(b[0]) === r2(Wt));
    if (!map.has(key)) map.set(key, { a, b, ext, ops: [], rooms: [] });
    map.get(key).rooms.push({ room, side });
  };
  for (const rm of rooms) {
    addEdge([rm.x0, rm.z0], [rm.x1, rm.z0], rm, 'front');
    addEdge([rm.x0, rm.z1], [rm.x1, rm.z1], rm, 'back');
    addEdge([rm.x0, rm.z0], [rm.x0, rm.z1], rm, 'left');
    addEdge([rm.x1, rm.z0], [rm.x1, rm.z1], rm, 'right');
  }
  const walls = [];
  for (const w of map.values()) {
    const len = Math.hypot(w.b[0] - w.a[0], w.b[1] - w.a[1]);
    const rm = w.rooms[0].room, side = w.rooms[0].side;
    if (rm.kind === 'passage' && !w.ext) continue; // passage edges duplicate room edges
    if (w.ext) {
      if (rm.kind === 'garage' && side === 'front') w.ops.push({ t: len / 2, w: Math.min(5, len - .6), k: 'garage' });
      else if (rm.kind === 'living' && side === 'front') w.ops.push({ t: len / 2, w: Math.min(3.6, len * .6), k: 'slide' });
      else if (rm.kind === 'kitchen' && side === 'front') { w.ops.push({ t: len * .3, w: 1, k: 'door' }); w.ops.push({ t: len * .72, w: Math.min(1.6, len * .35), k: 'win' }); }
      else if (rm.kind === 'passage') w.ops.push({ t: len / 2, w: .9, k: 'door' });
      else if (len > 1.6) w.ops.push({ t: len / 2, w: rm.kind === 'bath' ? .8 : rm.kind === 'industrial' ? Math.min(5, len * .3) : Math.min(1.8, len * .45), k: rm.kind === 'industrial' && side === 'front' ? 'garage' : 'win' });
    } else {
      // door from the passage side
      const facing = w.rooms.find(o => (o.side === 'back' && o.room.z1 === dA) || (o.side === 'front' && r2(o.room.z0) === r2(dA + P)));
      if (facing && P) w.ops.push({ t: len / 2, w: facing.room.kind === 'living' ? 2.2 : .9, k: facing.room.kind === 'living' || facing.room.kind === 'kitchen' ? 'arch' : 'door' });
      else if (isInd && w.a[1] === w.b[1]) w.ops.push({ t: len / 2, w: .9, k: 'door' });
      else if (!P && len > 1) w.ops.push({ t: len / 2, w: .9, k: 'door' });
    }
    walls.push({ a: w.a, b: w.b, ext: w.ext, ops: w.ops.filter(o => o.w > .3 && o.w < len - .2) });
  }
  const ext = isApt ? {} : { trees: [[-2.5, -3, .9], [Wt + 2.5, D * .5, 1.1], [Wt * .3, D + 3, .8]] };
  if (!isApt && !isInd) ext.deck = { x0: 0, z0: -2.4, x1: Math.min(6, Wt), z1: 0 };
  return {
    H: isInd ? 5 : 2.8, walls, rooms,
    bounds: { x0: 0, z0: 0, x1: Wt, z1: D },
    roofs: isApt ? [] : Wt >= D ? [{ x0: 0, z0: 0, x1: Wt, z1: D, axis: 'x', rise: D * (isInd ? .12 : .26) }] : [{ x0: 0, z0: 0, x1: Wt, z1: D, axis: 'z', rise: Wt * .26 }],
    extras: ext,
  };
}
