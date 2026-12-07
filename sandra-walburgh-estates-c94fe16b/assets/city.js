// Hero: a living purple skyline. Buildings rise and settle, windows light up,
// a concept home turns slowly in the centre.
import * as THREE from 'three';
import { makeViewer } from './viewer.js';
import { buildHouse, RUIMSIG_PLAN } from './house.js';

export function initCity(host) {
  const v = makeViewer(host, { bg: 0x07040b, fov: 34, maxDpr: 1.5, hemi: .7, sun: 1.6, rim: 1.4 });
  const { scene, camera } = v;
  const FOG = new THREE.Color(0x07040b);

  const COLS = 30, ROWS = 30, GAP = 3.2;
  const geo = new THREE.BoxGeometry(1, 1, 1); geo.translate(0, .5, 0);
  const mat = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uFog: { value: FOG }, uNear: { value: 40 }, uFar: { value: 120 } },
    vertexShader: `
      attribute float aSeed; varying vec3 vW; varying vec3 vN; varying float vS; varying vec3 vL;
      void main(){
        vec4 w = modelMatrix * instanceMatrix * vec4(position,1.);
        vW = w.xyz; vS = aSeed; vL = position;
        vN = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: `
      uniform float uTime; uniform vec3 uFog; uniform float uNear; uniform float uFar;
      varying vec3 vW; varying vec3 vN; varying float vS; varying vec3 vL;
      float h(vec3 p){ return fract(sin(dot(p, vec3(12.9898,78.233,37.719)))*43758.5453); }
      void main(){
        vec3 n = normalize(vN);
        vec3 body = vec3(.045,.028,.07) + .05*max(dot(n, normalize(vec3(.4,.9,-.3))),0.);
        float fl = vW.y/.46; float fy = fract(fl);
        float coord = abs(n.x) > .5 ? vW.z : vW.x; float cx = fract(coord/.36);
        float win = step(.28,fy)*step(fy,.72)*step(.18,cx)*step(cx,.82)*(1.-step(.5,abs(n.y)));
        float id = h(vec3(floor(coord/.36), floor(fl), vS*91.));
        float lit = step(.66, id + .08*sin(uTime*.6 + vS*30.));
        vec3 wc = mix(vec3(.50,.26,.95), vec3(1.,.96,1.), step(.9, h(vec3(id, vS, 3.))));
        vec3 col = body + win*lit*wc*.95 + win*(1.-lit)*vec3(.06,.035,.1);
        // crown line
        float crown = smoothstep(.985, 1., vL.y) * (1.-step(.5,abs(n.y)));
        col += crown*vec3(.55,.35,1.)*.9;
        if (n.y > .5) col = vec3(.07,.045,.11);
        float d = length(vW - cameraPosition);
        col = mix(col, uFog, smoothstep(uNear, uFar, d));
        gl_FragColor = vec4(col, 1.);
      }`,
  });
  const N = COLS * ROWS;
  const seeds = new Float32Array(N); const base = []; const keep = [];
  for (let i = 0; i < COLS; i++) for (let j = 0; j < ROWS; j++) {
    const x = (i - COLS / 2) * GAP, z = (j - ROWS / 2) * GAP;
    const r = Math.hypot(x, z);
    if (r < 14 || r > 47) continue; // clearing for the house, open edge for the camera
    const s = Math.random();
    seeds[keep.length] = s;
    const tall = r < 22 ? 1.2 + Math.random() * 3.5 : Math.pow(Math.random(), 2.2) * 14 + 2 + (r - 22) * .3;
    base.push({ x: x + (Math.random() - .5) * .8, z: z + (Math.random() - .5) * .8, w: 1.6 + Math.random() * 1.1, d: 1.6 + Math.random() * 1.1, h: tall, s });
    keep.push(1);
  }
  const mesh = new THREE.InstancedMesh(geo, mat, base.length);
  geo.setAttribute('aSeed', new THREE.InstancedBufferAttribute(seeds.slice(0, base.length), 1));
  scene.add(mesh);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(), p = new THREE.Vector3();

  // ground grid
  const gmat = new THREE.ShaderMaterial({
    transparent: true, uniforms: { uFog: { value: FOG } },
    vertexShader: `varying vec3 vW; void main(){ vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader: `varying vec3 vW; uniform vec3 uFog;
      void main(){ vec2 g=abs(fract(vW.xz/3.2-.5)-.5)/fwidth(vW.xz/3.2); float l=1.-min(min(g.x,g.y),1.);
        float d=length(vW.xz); vec3 c=mix(vec3(.03,.02,.05), vec3(.45,.25,.85), l*.55);
        float ring = smoothstep(.12,.0,abs(d-13.5))*.8;
        c += ring*vec3(.6,.4,1.);
        float f=smoothstep(30.,110.,length(vW-cameraPosition)); gl_FragColor=vec4(mix(c,uFog,f),1.); }`,
  });
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(300, 300), gmat); ground.rotation.x = -Math.PI / 2; scene.add(ground);

  // centre piece: the concept home, in blueprint light, assembling on a loop
  const house = buildHouse(RUIMSIG_PLAN, { ground: false, labels: false, mode: 'blueprint', t: 1 });
  house.mats.edge.color.set(0xd9c8ff);
  house.group.scale.setScalar(.6);
  const pivot = new THREE.Group(); pivot.add(house.group);
  house.group.position.set(-9 * .6, 0, -9 * .6);
  scene.add(pivot);

  // drifting dust of light
  const dustN = 900, dpos = new Float32Array(dustN * 3);
  for (let i = 0; i < dustN; i++) { dpos[i * 3] = (Math.random() - .5) * 120; dpos[i * 3 + 1] = Math.random() * 40; dpos[i * 3 + 2] = (Math.random() - .5) * 120; }
  const dgeo = new THREE.BufferGeometry(); dgeo.setAttribute('position', new THREE.BufferAttribute(dpos, 3));
  const dust = new THREE.Points(dgeo, new THREE.PointsMaterial({ color: 0xb79cf0, size: .12, transparent: true, opacity: .55, depthWrite: false }));
  scene.add(dust);

  let mx = 0, my = 0, tx = 0, ty = 0;
  addEventListener('pointermove', e => { tx = e.clientX / innerWidth - .5; ty = e.clientY / innerHeight - .5; }, { passive: true });

  v.onFrame((dt, t) => {
    mat.uniforms.uTime.value = t;
    for (let k = 0; k < base.length; k++) {
      const b = base[k];
      const wave = .55 + .45 * Math.sin(t * .35 + b.s * 6.283 + b.x * .05 + b.z * .04);
      const hh = b.h * (.35 + .65 * wave);
      p.set(b.x, 0, b.z); sc.set(b.w, hh, b.d); m4.compose(p, q, sc); mesh.setMatrixAt(k, m4);
    }
    mesh.instanceMatrix.needsUpdate = true;
    // build/unbuild loop for the centre house: 0→1 over 12s, hold, fall back
    const cyc = (t % 18) / 18; const bt = cyc < .7 ? cyc / .7 : cyc < .9 ? 1 : 1 - (cyc - .9) / .1;
    house.update(bt);
    pivot.rotation.y = t * .08;
    dust.rotation.y = t * .01;
    mx += (tx - mx) * .03; my += (ty - my) * .03;
    const a = t * .03 + mx * .6;
    const W = host.clientWidth, Hh = host.clientHeight, wide = W > 900;
    const R = wide ? 66 : 78;
    camera.position.set(Math.sin(a) * R, 40 + my * -6, Math.cos(a) * R);
    camera.lookAt(0, wide ? 2 : -6 - my * 2, 0);
    if (wide) camera.setViewOffset(W, Hh, -W * .17, Hh * .04, W, Hh); else camera.clearViewOffset();
  });
  return v;
}
