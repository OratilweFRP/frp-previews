{
'use strict';
const $=(s,r=document)=>r.querySelector(s), $$=(s,r=document)=>[...r.querySelectorAll(s)];
const clamp=(v,a=0,b=1)=>Math.min(b,Math.max(a,v));
const ease=t=>t<.5?4*t*t*t:1-Math.pow(-2*t+2,3)/2;
const RM=matchMedia('(prefers-reduced-motion: reduce)').matches;
const FINE=matchMedia('(hover:hover) and (pointer:fine)').matches;
const PAL=['#d4878a','#d9a441','#5b7bb0','#7fa08a','#c97b5a','#8c2f45','#1c1b22','#e9e4db'];
function rng(seed){let a=seed>>>0||1;return()=>{a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
function shade(hex,amt){const n=parseInt(hex.slice(1),16);let r=(n>>16)+amt,g=(n>>8&255)+amt,b=(n&255)+amt;r=clamp(r,0,255);g=clamp(g,0,255);b=clamp(b,0,255);return'#'+((1<<24)+(r<<16)+(g<<8)+b).toString(16).slice(1)}
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

/* ---------- splat shapes ---------- */
function splatPath(seed){
  const R=rng(seed),n=20,pts=[];
  for(let i=0;i<n;i++){const a=i/n*Math.PI*2,r=40+(R()<.3?R()*42:R()*10);pts.push([100+Math.cos(a)*r,100+Math.sin(a)*r])}
  let d='';
  for(let i=0;i<n;i++){const p=pts[i],q=pts[(i+1)%n],m=[(p[0]+q[0])/2,(p[1]+q[1])/2];d+=(i?'':`M${m[0].toFixed(1)} ${m[1].toFixed(1)}`)+''}
  d='';const mid=i=>{const p=pts[i%n],q=pts[(i+1)%n];return[(p[0]+q[0])/2,(p[1]+q[1])/2]};
  let m=mid(0);d=`M${m[0].toFixed(1)} ${m[1].toFixed(1)}`;
  for(let i=1;i<=n;i++){const p=pts[i%n];m=mid(i);d+=`Q${p[0].toFixed(1)} ${p[1].toFixed(1)} ${m[0].toFixed(1)} ${m[1].toFixed(1)}`}
  d+='Z';
  for(let k=0;k<7;k++){const a=R()*Math.PI*2,dist=62+R()*30,r=2.5+R()*7,cx=100+Math.cos(a)*dist,cy=100+Math.sin(a)*dist;d+=`M${(cx-r).toFixed(1)} ${cy.toFixed(1)}a${r.toFixed(1)} ${r.toFixed(1)} 0 1 0 ${(2*r).toFixed(1)} 0a${r.toFixed(1)} ${r.toFixed(1)} 0 1 0 ${(-2*r).toFixed(1)} 0`}
  return d;
}
const splatLayer=$('#splats');
function splash(x,y,color,size=120){
  if(RM)return;
  const s=document.createElementNS('http://www.w3.org/2000/svg','svg');
  s.setAttribute('viewBox','0 0 200 200');s.style.cssText=`left:${x-size/2}px;top:${y-size/2}px;width:${size}px;height:${size}px;--r:${Math.random()*360}deg`;
  s.innerHTML=`<path d="${splatPath(Math.random()*1e9)}" fill="${color}"/>`;
  splatLayer.appendChild(s);setTimeout(()=>s.remove(),1700);
}
$$('[data-splat]').forEach((p,i)=>p.setAttribute('d',splatPath(77+i)));

/* ---------- procedural painting (stand-in art) ---------- */
function paintArt(cv,seed,pal=PAL,bg){
  const R=rng(seed),r=cv.getBoundingClientRect(),dpr=Math.min(devicePixelRatio||1,1.5);
  const W=cv.width=Math.max(40,Math.round((r.width||300)*dpr)),H=cv.height=Math.max(40,Math.round((r.height||375)*dpr)),x=cv.getContext('2d');
  const pick=()=>pal[Math.floor(R()*pal.length)];
  x.fillStyle=bg||pick();x.fillRect(0,0,W,H);
  const m=Math.min(W,H);
  for(let i=0;i<16;i++){
    const c=pick(),lw=m*(.05+R()*.2),x0=R()*W,y0=R()*H,x1=R()*W,y1=R()*H;
    x.lineCap='round';x.strokeStyle=c;x.globalAlpha=.9;x.lineWidth=lw;
    x.beginPath();x.moveTo(x0,y0);x.bezierCurveTo(R()*W,R()*H,R()*W,R()*H,x1,y1);x.stroke();
    x.globalAlpha=.18;x.lineWidth=Math.max(1,lw*.06);x.strokeStyle=shade(c,R()<.5?-60:60);
    for(let k=0;k<5;k++){const o=(R()-.5)*lw*.8;x.beginPath();x.moveTo(x0+o,y0+o);x.bezierCurveTo(R()*W,R()*H,R()*W,R()*H,x1+o,y1+o);x.stroke()}
  }
  x.globalAlpha=1;
  for(let i=0;i<26;i++){x.fillStyle=pick();x.beginPath();x.arc(R()*W,R()*H,m*(.004+R()*.018),0,7);x.fill()}
}

/* ---------- photos from the café's site, with painted stand-ins ---------- */
function fillPhoto(ph){
  const src=ph.dataset.src,seed=+ph.dataset.seed||1;
  ph.innerHTML='';const c=document.createElement('canvas');c.setAttribute('aria-label',ph.dataset.alt||'Painting');ph.appendChild(c);requestAnimationFrame(()=>paintArt(c,seed));
  if(!src)return;
  const img=new Image();img.alt=ph.dataset.alt||'';img.decoding='async';
  img.onload=()=>{if(img.naturalWidth){ph.innerHTML='';ph.appendChild(img)}};img.src=src;
}
$$('img[data-hide-on-error]').forEach(img=>{const bad=()=>{img.classList.add('err');img.style.display='none'};img.addEventListener('error',bad);if(img.complete&&!img.naturalWidth)bad()});

/* ---------- worlds ---------- */
const worlds=$$('.world').map((el,i)=>({el,i,name:el.dataset.name,full:el.dataset.full,bg:el.dataset.bg,acc:el.dataset.acc,line:el.dataset.line,fg:getComputedStyle(el).getPropertyValue('--wfg').trim()||'#fff'}));
const navLinks=$('#navLinks');
navLinks.innerHTML=worlds.map(w=>`<button class="nl" data-go="${w.i}"><b>${String(w.i+1).padStart(2,'0')}</b><span>${esc(w.name)}</span></button>`).join('');
// dripping edges: each room is painted over the bottom of the last one
worlds.forEach((w,i)=>{
  if(!i)return;const prev=worlds[i-1].bg,R=rng(i*99);
  let s=`<svg class="drips" viewBox="0 0 1000 130" preserveAspectRatio="none" aria-hidden="true"><rect x="0" y="0" width="1000" height="18" fill="${prev}"/>`;
  for(let k=0;k<16;k++){
    const x=20+k*62+R()*30,wd=14+R()*26,L=26+R()*80,t=(4+R()*5).toFixed(1);
    s+=`<path class="d" style="--t:${t}s;animation-delay:-${(R()*5).toFixed(1)}s" d="M${x-wd/2} 0V${L}a${wd/2} ${wd/2} 0 0 0 ${wd} 0V0Z" fill="${prev}"/>`;
    if(R()<.4)s+=`<ellipse class="fall" style="--t:${(3+R()*4).toFixed(1)}s;animation-delay:-${(R()*4).toFixed(1)}s" cx="${x}" cy="${L+wd/2+6}" rx="${wd/3}" ry="${wd/2.6}" fill="${prev}"/>`;
  }
  w.el.insertAdjacentHTML('afterbegin',s+'</svg>');
});

/* ---------- smooth scroll ---------- */
let lenis=null;
try{if(window.Lenis&&!RM){lenis=new Lenis({lerp:.09,smoothWheel:true});lenis.stop()}}catch(e){lenis=null}
const scrollY_=()=>lenis?lenis.scroll:window.scrollY;
function jumpTo(el){if(lenis)lenis.scrollTo(el,{immediate:true,force:true});else window.scrollTo(0,el.getBoundingClientRect().top+window.scrollY)}

/* ---------- brush lane + guide ---------- */
const lane=$('#lane'),laneBg=$('#laneBg'),lanePaint=$('#lanePaint'),guide=$('#guide'),gSay=$('#gSay'),gNext=$('#gNext'),bubble=$('.g-bubble');
let laneLen=1,VW=innerWidth,VH=innerHeight;
function buildLane(){
  VW=innerWidth;VH=innerHeight;lane.setAttribute('viewBox',`0 0 ${VW} ${VH}`);
  const x0=VW-40;let d=`M${x0} 96`;
  for(let y=96;y<=VH-26;y+=14)d+=`L${(x0+Math.sin(y/62)*13).toFixed(1)} ${y}`;
  laneBg.setAttribute('d',d);lanePaint.setAttribute('d',d);
  laneLen=lanePaint.getTotalLength();lanePaint.style.strokeDasharray=laneLen;
}
let lastP=-1;
function placeGuide(p){
  if(VW<=700){guide.style.transform=`translate(${VW-44}px,${VH-186}px)`;bubble.style.top='-40px';return}
  lanePaint.style.strokeDashoffset=laneLen*(1-p);
  const pt=lanePaint.getPointAtLength(laneLen*p);
  const gx=pt.x-30,gy=pt.y-250;
  guide.style.transform=`translate(${gx}px,${gy}px)`;
  bubble.style.top=Math.min(Math.max(40,80-gy),VH-gy-140)+'px';
}

/* ---------- world state ---------- */
let cur=-1,started=false,quietT=0,walkT=0;
const root=document.documentElement,hudNo=$('#hudNo'),hudName=$('#hudName'),toast=$('#toast'),bar=$('#progress i');
let fromGo=false;
function setWorld(i,silent){
  if(i===cur)return;cur=i;const w=worlds[i];
  root.dataset.world=i;root.style.setProperty('--acc',w.acc);root.style.setProperty('--fg',w.fg);root.style.setProperty('--bg',w.bg);
  document.body.style.background=w.bg;
  hudNo.textContent=String(i+1).padStart(2,'0');hudName.textContent=w.full;
  $$('.nl').forEach((b,k)=>b.classList.toggle('on',k===i));
  const on=$('.nl.on');if(on&&navLinks.scrollWidth>navLinks.clientWidth)navLinks.scrollTo({left:on.offsetLeft-40,behavior:'smooth'});
  gSay.textContent=w.line;gNext.textContent=i===worlds.length-1?'CLICK ME → BACK TO THE TOP':'CLICK ME → NEXT ROOM';
  guide.classList.remove('quiet');clearTimeout(quietT);quietT=setTimeout(()=>guide.classList.add('quiet'),6500);
  if(silent||!started)return;
  if(fromGo){fromGo=false;
  $('#toastS').textContent='ROOM '+String(i+1).padStart(2,'0');$('#toastT').textContent=w.name;
  toast.classList.remove('show');void toast.offsetWidth;toast.classList.add('show');}
  const gr=guide.getBoundingClientRect();
  splash(gr.left+20,gr.bottom-10,w.acc,120);
}
function onScroll(){
  const y=scrollY_(),max=Math.max(1,document.documentElement.scrollHeight-VH),p=clamp(y/max);
  bar.style.width=(p*100)+'%';
  if(Math.abs(p-lastP)>.0005){placeGuide(p);lastP=p}
  let idx=0;for(const w of worlds){if(w.el.getBoundingClientRect().top<=VH*.45)idx=w.i}
  setWorld(idx);
  if(started){guide.classList.add('walk');clearTimeout(walkT);walkT=setTimeout(()=>guide.classList.remove('walk'),180)}
  sipFill();
}
if(lenis)lenis.on('scroll',onScroll);
addEventListener('scroll',()=>{if(!lenis)onScroll()},{passive:true});
addEventListener('resize',()=>{buildLane();lastP=-1;onScroll();sizeTrail()});

/* ---------- brush-stroke wipe between rooms ---------- */
const wc=$('#wipe');let wiping=false;
function wipe(color,mid){
  if(RM||wiping){mid();return}
  wiping=true;wc.style.display='block';
  const W=wc.width=innerWidth,H=wc.height=innerHeight,x=wc.getContext('2d');
  const rows=W<700?5:6,rh=H/rows,dk=shade(color,-40),lt=shade(color,50);
  const R=[...Array(rows)].map((_,i)=>({y:i*rh-rh*.3,h:rh*1.6,d:i*.065,dir:i%2?-1:1,wob:Math.random()*9,
    br:[...Array(16)].map(()=>({o:Math.random(),l:Math.random()*.15,a:.08+Math.random()*.3,w:1+Math.random()*3.5,dark:Math.random()<.55}))}));
  function band(r,p,erase){
    const e=ease(clamp(p)),len=(W+260)*e,x0=r.dir>0?-130:W+130,x1=x0+r.dir*len,top=r.y,bot=r.y+r.h;
    if(e<=0)return;
    x.beginPath();x.moveTo(x0,top);
    for(let s=0;s<=1.0001;s+=.05)x.lineTo(x0+(x1-x0)*s,top+Math.sin(s*12+r.wob)*7);
    x.bezierCurveTo(x1+r.dir*70,top+r.h*.2,x1+r.dir*70,bot-r.h*.2,x1,bot);
    for(let s=1;s>=-.0001;s-=.05)x.lineTo(x0+(x1-x0)*s,bot+Math.sin(s*10+r.wob)*7);
    x.closePath();x.fill();
    if(!erase){
      x.lineCap='round';
      for(const b of r.br){x.globalAlpha=b.a;x.strokeStyle=b.dark?dk:lt;x.lineWidth=b.w;const yy=top+r.h*.12+b.o*r.h*.76;x.beginPath();x.moveTo(x0,yy);x.lineTo(x1-r.dir*b.l*W,yy+Math.sin(b.o*9)*4);x.stroke()}
      x.globalAlpha=1;
    }
  }
  const T1=720,T2=760;let t0=performance.now(),phase=1;
  function frame(now){
    let t=(now-t0)/(phase===1?T1:T2);
    if(phase===1){
      x.clearRect(0,0,W,H);x.fillStyle=color;
      R.forEach(r=>band(r,(t-r.d)/.6));
      if(t>=1){x.globalAlpha=1;x.fillStyle=color;x.fillRect(0,0,W,H);mid();phase=2;setTimeout(()=>{t0=performance.now();requestAnimationFrame(frame)},90);return}
    }else{
      x.globalCompositeOperation='source-over';x.globalAlpha=1;x.fillStyle=color;x.fillRect(0,0,W,H);
      x.globalCompositeOperation='destination-out';x.fillStyle='#000';
      R.forEach(r=>band(r,(t-r.d)/.6,true));
      x.globalCompositeOperation='source-over';
      if(t>=1){x.clearRect(0,0,W,H);wc.style.display='none';wiping=false;return}
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
function go(i){
  i=clamp(i,0,worlds.length-1);const w=worlds[i];
  wipe(w.bg,()=>{fromGo=i!==cur;jumpTo(w.el);setTimeout(onScroll,30)});
}
document.addEventListener('click',e=>{
  const g=e.target.closest('[data-go]');if(!g)return;e.preventDefault();
  if(g.dataset.book)pickExp(g.dataset.book);
  go(+g.dataset.go);
});
guide.addEventListener('click',()=>go(cur>=worlds.length-1?0:cur+1));
guide.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();guide.click()}});

/* ---------- cursor + paint trail ---------- */
const trail=$('#trail'),tx=trail.getContext('2d'),curEl=$('#cur');
function sizeTrail(){trail.width=innerWidth;trail.height=innerHeight}
sizeTrail();
let mx=-99,my=-99,lx=-99,ly=-99,cx=-99,cy=-99;
if(FINE){
  document.body.classList.add('cursor-on');
  addEventListener('pointermove',e=>{mx=e.clientX;my=e.clientY;if(cx<-90){cx=lx=mx;cy=ly=my}});
  document.addEventListener('pointerover',e=>{curEl.classList.toggle('big',!!e.target.closest('button,a,input,select,textarea,[data-tilt],.ph,#toyCanvas,.rg'))});
}
function trailFrame(){
  if(FINE){
    tx.globalCompositeOperation='destination-out';tx.fillStyle='rgba(0,0,0,.07)';tx.fillRect(0,0,trail.width,trail.height);
    tx.globalCompositeOperation='source-over';
    cx+=(mx-cx)*.35;cy+=(my-cy)*.35;
    curEl.style.transform=`translate(${cx}px,${cy}px)`;
    if(lx>-90){const sp=Math.hypot(cx-lx,cy-ly);if(sp>.5){tx.strokeStyle=getComputedStyle(root).getPropertyValue('--acc');tx.lineCap='round';tx.lineWidth=clamp(8-sp*.15,2,8);tx.beginPath();tx.moveTo(lx,ly);tx.lineTo(cx,cy);tx.stroke()}}
    lx=cx;ly=cy;
  }
  requestAnimationFrame(trailFrame);
}
let accCache='';

/* ---------- reveal + tilt ---------- */
const io=new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting){e.target.classList.add('in');io.unobserve(e.target)}}),{threshold:.15});
$$('.reveal').forEach(el=>io.observe(el));
$$('[data-tilt]').forEach(el=>{
  el.addEventListener('pointermove',e=>{const r=el.getBoundingClientRect(),px=(e.clientX-r.left)/r.width-.5,py=(e.clientY-r.top)/r.height-.5;el.style.transform=`perspective(700px) rotateY(${px*16}deg) rotateX(${-py*16}deg) scale(1.03)`});
  el.addEventListener('pointerleave',()=>el.style.transform='');
});

/* ---------- loader ---------- */
const ldPct=$('#ldPct'),jarFill=$('#jarFill'),jarWave=$('#jarWave'),ldLine=$('#ldLine');
const LINES=['MIXING THE PAINT','WASHING THE BRUSHES','STRETCHING THE CANVAS','POURING SOMETHING NICE','OPENING SHED 3'];
(function load(){
  const t0=performance.now(),D=RM?300:2600;
  function f(now){
    const p=clamp((now-t0)/D),e=1-Math.pow(1-p,2.2);
    ldPct.textContent=String(Math.floor(e*100)).padStart(3,'0');
    const y=134-e*104;jarFill.setAttribute('y',y+6);jarWave.setAttribute('transform',`translate(${-((now/18)%60)} ${y})`);
    ldLine.textContent=LINES[Math.min(LINES.length-1,Math.floor(e*LINES.length))];
    if(p<1)requestAnimationFrame(f);else $('#loader').classList.add('ready');
  }
  requestAnimationFrame(f);
})();
$('#enter').addEventListener('click',()=>{
  const L=$('#loader');L.classList.add('out');
  document.body.classList.remove('locked');if(lenis)lenis.start();
  $('#home').classList.add('go');
  setTimeout(()=>{L.remove();started=true;const r=$('.home-title').getBoundingClientRect();splash(r.left+r.width*.3,r.top+60,'#d4878a',220);splash(r.left+r.width*.7,r.top+r.height*.6,'#d9a441',180)},700);
});

/* ---------- 3D studio (hero) ---------- */
function initGL(){
  const cv=$('#gl');
  if(!window.THREE){root.classList.add('no-gl');return}
  let ren;
  try{ren=new THREE.WebGLRenderer({canvas:cv,antialias:true,alpha:true})}catch(e){root.classList.add('no-gl');return}
  ren.setPixelRatio(Math.min(devicePixelRatio||1,1.5));
  if('outputEncoding' in ren)ren.outputEncoding=THREE.sRGBEncoding;
  const scene=new THREE.Scene(),cam=new THREE.PerspectiveCamera(42,1,.1,100);cam.position.set(0,0,9);
  scene.add(new THREE.HemisphereLight(0xffffff,0x3a3440,.9));
  const dl=new THREE.DirectionalLight(0xffffff,1.1);dl.position.set(4,6,6);scene.add(dl);
  const pl=new THREE.PointLight(0xd4878a,.6,30);pl.position.set(-5,-3,4);scene.add(pl);
  const pl2=new THREE.PointLight(0x5b7bb0,.5,30);pl2.position.set(6,-4,2);scene.add(pl2);
  const world=new THREE.Group();scene.add(world);
  const things=[],blobs=[];
  const gloss=c=>new THREE.MeshPhysicalMaterial({color:c,roughness:.18,metalness:0,clearcoat:1,clearcoatRoughness:.08});
  // wet paint blobs
  [[0xd4878a,2.6,1.3,0,.95],[0xd9a441,4.1,-.6,-1,.7],[0x5b7bb0,1.2,-1.8,.5,.62],[0x7fa08a,3.9,2.2,-1.5,.5],[0xc97b5a,.4,1.9,-1,.45],[0xffffff,2.2,-.2,1.6,.32],[0x8c2f45,5,0.6,-2.5,.55]].forEach(([c,x,y,z,s],k)=>{
    const g=new THREE.SphereGeometry(1,56,40);const m=new THREE.Mesh(g,gloss(c));m.position.set(x,y,z);m.scale.setScalar(s);
    m.userData={base:g.attributes.position.array.slice(),ph:k*1.7,sp:.6+k*.07,home:m.position.clone(),color:'#'+c.toString(16).padStart(6,'0')};
    world.add(m);blobs.push(m);things.push(m);
  });
  // brushes
  function brush(tip){
    const g=new THREE.Group();
    const handle=new THREE.Mesh(new THREE.CylinderGeometry(.07,.11,2.2,20),new THREE.MeshStandardMaterial({color:0xd99050,roughness:.5}));handle.position.y=1.25;
    const band=new THREE.Mesh(new THREE.CylinderGeometry(.115,.115,.18,20),new THREE.MeshStandardMaterial({color:tip,roughness:.4}));band.position.y=1.9;
    const fer=new THREE.Mesh(new THREE.CylinderGeometry(.13,.12,.45,24),new THREE.MeshStandardMaterial({color:0xdfe3ea,metalness:.9,roughness:.25}));fer.position.y=.0;
    const pts=[];for(let i=0;i<=12;i++){const t=i/12;pts.push(new THREE.Vector2(Math.max(.001,.13*Math.sin(Math.PI*(.5+t*.5))*(1+.25*Math.sin(t*Math.PI))),-.2-t*.75))}
    const bris=new THREE.Mesh(new THREE.LatheGeometry(pts,24),gloss(tip));
    g.add(handle,band,fer,bris);return g;
  }
  [[0xd4878a,3.2,.2,1,.7],[0xd9a441,.9,.4,.6,-.9],[0x5b7bb0,4.6,-1.7,0,.4]].forEach(([c,x,y,z,r],k)=>{const b=brush(c);b.position.set(x,y,z);b.rotation.z=r;b.userData={ph:k*2.1,home:b.position.clone(),rz:r};world.add(b);things.push(b)});
  // paint-filled café cup
  const cup=new THREE.Group();
  const prof=[[0,0],[.55,0],[.62,.05],[.72,.9],[.75,1],[.7,1],[.66,.92],[.58,.12],[0,.12]].map(p=>new THREE.Vector2(p[0],p[1]));
  cup.add(new THREE.Mesh(new THREE.LatheGeometry(prof,48),new THREE.MeshPhysicalMaterial({color:0xffffff,roughness:.25,clearcoat:.8})));
  const hd=new THREE.Mesh(new THREE.TorusGeometry(.26,.07,14,30,Math.PI*1.1),new THREE.MeshPhysicalMaterial({color:0xffffff,roughness:.25}));hd.position.set(.78,.5,0);hd.rotation.z=-Math.PI*.55;cup.add(hd);
  const paint=new THREE.Mesh(new THREE.CircleGeometry(.68,40),gloss(0xd4878a));paint.rotation.x=-Math.PI/2;paint.position.y=.86;cup.add(paint);
  const swirl=new THREE.Mesh(new THREE.TorusGeometry(.32,.06,10,40),gloss(0xd9a441));swirl.rotation.x=-Math.PI/2;swirl.position.y=.89;cup.add(swirl);
  const sauc=new THREE.Mesh(new THREE.CylinderGeometry(1.05,.8,.1,48),new THREE.MeshPhysicalMaterial({color:0xffffff,roughness:.3}));sauc.position.y=-.05;cup.add(sauc);
  cup.position.set(2.3,-2.2,.8);cup.rotation.set(.45,-.4,.1);cup.scale.setScalar(1.05);cup.userData={ph:1,home:cup.position.clone()};world.add(cup);things.push(cup);
  // palette
  const sh=new THREE.Shape();sh.moveTo(0,1.1);sh.bezierCurveTo(1.4,1.2,1.9,.2,1.5,-.6);sh.bezierCurveTo(1.2,-1.2,.2,-.7,-.2,-1.1);sh.bezierCurveTo(-1.2,-1.6,-1.9,-.4,-1.5,.4);sh.bezierCurveTo(-1.2,1,-.6,1.08,0,1.1);
  const hole=new THREE.Path();hole.absarc(-.7,-.45,.22,0,Math.PI*2,true);sh.holes.push(hole);
  const pal=new THREE.Mesh(new THREE.ExtrudeGeometry(sh,{depth:.08,bevelEnabled:true,bevelSize:.05,bevelThickness:.04,bevelSegments:3}),new THREE.MeshStandardMaterial({color:0xe7b77c,roughness:.55}));
  const palG=new THREE.Group();palG.add(pal);
  [[0xd4878a,.6,.5],[0xd9a441,1.1,0],[0x5b7bb0,.1,.75],[0x7fa08a,-.6,.5],[0x8c2f45,.9,-.6],[0xffffff,-1,-.1]].forEach(([c,x,y])=>{const d=new THREE.Mesh(new THREE.SphereGeometry(.2,24,16),gloss(c));d.scale.set(1,1,.45);d.position.set(x,y,.14);palG.add(d)});
  palG.position.set(4.6,1.9,-1.2);palG.rotation.set(-.5,-.5,.3);palG.scale.setScalar(.85);palG.userData={ph:3,home:palG.position.clone()};world.add(palG);things.push(palG);

  let W=0,H=0,mxN=0,myN=0,vis=true,t0=performance.now();
  function size(){const r=cv.getBoundingClientRect();W=r.width;H=r.height;ren.setSize(W,H,false);cam.aspect=W/H;cam.updateProjectionMatrix();
    const narrow=W<760;world.position.set(narrow?-2.4:0,narrow?2.3:.2,0);world.scale.setScalar(narrow?.62:1)}
  size();addEventListener('resize',size);
  addEventListener('pointermove',e=>{mxN=e.clientX/innerWidth-.5;myN=e.clientY/innerHeight-.5});
  new IntersectionObserver(es=>{vis=es[0].isIntersecting}).observe(cv);
  // click a blob to pop it into a splash
  const ray=new THREE.Raycaster(),v2=new THREE.Vector2();
  $('#home').addEventListener('click',e=>{
    if(e.target.closest('button,a'))return;
    const r=cv.getBoundingClientRect();v2.set((e.clientX-r.left)/r.width*2-1,-(e.clientY-r.top)/r.height*2+1);ray.setFromCamera(v2,cam);
    const hit=ray.intersectObjects(blobs)[0];
    if(hit){const b=hit.object;splash(e.clientX,e.clientY,b.userData.color,200);b.userData.pop=1}
    else splash(e.clientX,e.clientY,PAL[Math.floor(Math.random()*6)],110);
  });
  function frame(now){
    requestAnimationFrame(frame);if(!vis)return;
    const t=(now-t0)/1000;
    world.rotation.y+=(mxN*.35-world.rotation.y)*.05;world.rotation.x+=(myN*.22-world.rotation.x)*.05;
    for(const b of blobs){
      const u=b.userData,pos=b.geometry.attributes.position,a=pos.array,base=u.base;
      for(let i=0;i<a.length;i+=3){const x=base[i],y=base[i+1],z=base[i+2],n=1+.09*(Math.sin(x*3.1+t*u.sp*2+u.ph)+Math.sin(y*2.7+t*u.sp*1.6)+Math.sin(z*3.3+t*u.sp*1.2+u.ph))/3;a[i]=x*n;a[i+1]=y*n;a[i+2]=z*n}
      pos.needsUpdate=true;b.geometry.computeVertexNormals();
      if(u.pop){u.pop+=.06;const s=u.pop<1.5?1+Math.sin((u.pop-1)*Math.PI*2)*.35:1;b.scale.setScalar(s*b.userData.s0);if(u.pop>1.5)u.pop=0}
    }
    things.forEach(o=>{const u=o.userData;o.position.y=u.home.y+Math.sin(t*.8+u.ph)*.18;if(u.rz!==undefined){o.rotation.z=u.rz+Math.sin(t*.6+u.ph)*.15;o.rotation.y=t*.4+u.ph}});
    cup.rotation.y=-.4+Math.sin(t*.5)*.25;palG.rotation.z=.3+Math.sin(t*.4)*.1;swirl.rotation.z=t*.8;
    ren.render(scene,cam);
  }
  blobs.forEach(b=>b.userData.s0=b.scale.x);
  requestAnimationFrame(frame);
}
try{initGL()}catch(e){root.classList.add('no-gl');console.warn(e)}

/* ---------- photos, quote, polaroids ---------- */
$$('.studio-pics .ph').forEach(fillPhoto);
function paintQuote(){const c=$('.quote-bg');if(c)paintArt(c,404,['#1c1b22','#5b7bb0','#d4878a','#241c22','#2b2a32'],'#1c1b22')}

/* ---------- paint on anything ---------- */
const ITEMS=[
  {id:'canvas',name:'Canvas',price:'from R90',base:'#ffffff',paths:['M70 70H330V330H70Z'],under:['M330 70L346 84V346H84L70 330H330Z'],underC:'#d9d2c4',
   deco(x){x.strokeStyle='#cfc8b8';x.lineWidth=2;x.strokeRect(70,70,260,260)}},
  {id:'tote',name:'Tote bag',price:'R150 / R180',base:'#f1e6cf',paths:['M95 150H305L290 360H110Z'],
   deco(x){x.lineCap='round';x.strokeStyle='#d8c7a5';x.lineWidth=16;x.beginPath();x.moveTo(140,154);x.bezierCurveTo(140,60,195,60,195,154);x.moveTo(205,154);x.bezierCurveTo(205,60,260,60,260,154);x.stroke();
     x.strokeStyle='rgba(120,90,40,.35)';x.lineWidth=2;x.setLineDash([6,6]);x.beginPath();x.moveTo(100,172);x.lineTo(300,172);x.stroke();x.setLineDash([]);x.strokeStyle='#b9a37a';x.lineWidth=2.5;x.stroke(new Path2D('M95 150H305L290 360H110Z'))}},
  {id:'mask',name:'Wooden mask',price:'R120',base:'#d9a066',paths:['M200 50C292 50 332 122 326 202C320 292 262 362 200 362C138 362 80 292 74 202C68 122 108 50 200 50Z'],
   holes:['M118 172Q150 146 182 174Q150 194 118 172Z','M218 174Q250 146 282 172Q250 194 218 174Z'],
   deco(x){x.strokeStyle='rgba(110,60,20,.22)';x.lineWidth=2;for(let i=0;i<9;i++){x.beginPath();x.moveTo(90,80+i*32);x.bezierCurveTo(160,70+i*32,240,96+i*32,320,84+i*32);x.stroke()}
     x.strokeStyle='#8a5326';x.lineWidth=3;x.stroke(new Path2D(this.paths[0]));this.holes.forEach(h=>x.stroke(new Path2D(h)));x.fillStyle='#8a5326';x.beginPath();x.arc(84,200,5,0,7);x.arc(316,200,5,0,7);x.fill()}},
  {id:'pencil',name:'Pencil case',price:'R90',base:'#fbfbf7',paths:['M50 140H350Q372 140 372 162V282Q372 304 350 304H50Q28 304 28 282V162Q28 140 50 140Z'],
   deco(x){x.strokeStyle='#c9c9c0';x.lineWidth=2.5;x.stroke(new Path2D(this.paths[0]));x.fillStyle='#8b8f99';for(let i=48;i<350;i+=9)x.fillRect(i,163,5,7);x.strokeStyle='#6d717b';x.lineWidth=2;x.beginPath();x.moveTo(40,166);x.lineTo(360,166);x.stroke();
     x.fillStyle='#dfe3ea';x.strokeStyle='#6d717b';x.beginPath();x.roundRect?x.roundRect(318,160,22,44,6):x.rect(318,160,22,44);x.fill();x.stroke()}},
  {id:'piggy',name:'Piggy bank',price:'R80 / R120',base:'#ffffff',paths:['M70 222A130 100 0 1 1 330 222A130 100 0 1 1 70 222Z','M318 196H352Q364 196 364 208V236Q364 248 352 248H318Z','M116 146L136 92L174 130Z','M122 296H154V342H122Z','M246 296H278V342H246Z'],
   deco(x){x.strokeStyle='#d6d2cc';x.lineWidth=2.5;this.paths.forEach(p=>x.stroke(new Path2D(p)));x.lineCap='round';x.strokeStyle='#1c1b22';x.lineWidth=7;x.beginPath();x.moveTo(176,128);x.lineTo(228,126);x.stroke();
     x.fillStyle='#1c1b22';x.beginPath();x.arc(282,190,6,0,7);x.fill();x.beginPath();x.arc(340,214,3.5,0,7);x.arc(340,230,3.5,0,7);x.fill()}}
];
const toyC=$('#toyCanvas'),tc=toyC.getContext('2d'),layers={},undoStack={};let item=ITEMS[1],tcol='#d4878a',tsize=22;
ITEMS.forEach(it=>{const c=document.createElement('canvas');c.width=c.height=800;layers[it.id]=c;undoStack[it.id]=[]});
$('#toyItems').innerHTML=ITEMS.map(it=>`<button role="tab" data-item="${it.id}" aria-selected="${it===item}">${esc(it.name)} <small>${esc(it.price)}</small></button>`).join('');
const TOYCOLS=['#d4878a','#d9a441','#5b7bb0','#7fa08a','#c97b5a','#8c2f45','#1c1b22','#ffffff'];
$('#toySw').innerHTML=TOYCOLS.map((c,i)=>`<button style="--c:${c}" data-c="${c}" aria-label="Colour ${i+1}" aria-pressed="${c===tcol}"></button>`).join('');
function renderToy(){
  const x=tc;x.setTransform(1,0,0,1,0,0);x.clearRect(0,0,800,800);x.setTransform(2,0,0,2,0,0);
  x.save();x.shadowColor='rgba(21,19,59,.28)';x.shadowBlur=24;x.shadowOffsetY=12;
  if(item.under){x.fillStyle=item.underC;item.under.forEach(p=>x.fill(new Path2D(p)))}
  x.fillStyle=item.base;item.paths.forEach(p=>x.fill(new Path2D(p)));x.restore();
  x.save();x.globalCompositeOperation='source-atop';x.setTransform(1,0,0,1,0,0);x.drawImage(layers[item.id],0,0);x.restore();
  if(item.holes){x.save();x.globalCompositeOperation='destination-out';item.holes.forEach(h=>x.fill(new Path2D(h)));x.restore()}
  if(item.under){x.save();x.globalCompositeOperation='destination-over';x.fillStyle=item.underC;item.under.forEach(p=>x.fill(new Path2D(p)));x.restore()}
  x.save();item.deco.call(item,x);x.restore();
  $('#toyPrice').textContent=item.price;
}
$('#toyItems').addEventListener('click',e=>{const b=e.target.closest('[data-item]');if(!b)return;item=ITEMS.find(i=>i.id===b.dataset.item);$$('#toyItems button').forEach(k=>k.setAttribute('aria-selected',k===b));renderToy()});
$('#toySw').addEventListener('click',e=>{const b=e.target.closest('[data-c]');if(!b)return;tcol=b.dataset.c;$$('#toySw button').forEach(k=>k.setAttribute('aria-pressed',k===b))});
$('#toySize').addEventListener('input',e=>tsize=+e.target.value);
function snap(){const st=undoStack[item.id];st.push(layers[item.id].getContext('2d').getImageData(0,0,800,800));if(st.length>15)st.shift()}
let drawing=false,px0=0,py0=0;
function toyPt(e){const r=toyC.getBoundingClientRect();return[(e.clientX-r.left)/r.width*800,(e.clientY-r.top)/r.height*800]}
function stroke(a,b,c,d){
  const x=layers[item.id].getContext('2d'),w=tsize*2;x.lineCap='round';x.lineJoin='round';
  x.globalAlpha=.95;x.strokeStyle=tcol;x.lineWidth=w;x.beginPath();x.moveTo(a,b);x.lineTo(c,d);x.stroke();
  const nx=-(d-b),ny=c-a,l=Math.hypot(nx,ny)||1;
  for(let k=0;k<4;k++){const o=(k/3-.5)*w*.7;x.globalAlpha=.16;x.strokeStyle=shade(tcol,k%2?-50:50);x.lineWidth=Math.max(1.5,w*.07);x.beginPath();x.moveTo(a+nx/l*o,b+ny/l*o);x.lineTo(c+nx/l*o,d+ny/l*o);x.stroke()}
  x.globalAlpha=1;
}
toyC.addEventListener('pointerdown',e=>{e.preventDefault();toyC.setPointerCapture(e.pointerId);snap();drawing=true;[px0,py0]=toyPt(e);stroke(px0,py0,px0+.1,py0+.1);renderToy()});
toyC.addEventListener('pointermove',e=>{if(!drawing)return;const[a,b]=toyPt(e);stroke(px0,py0,a,b);px0=a;py0=b;renderToy()});
['pointerup','pointercancel'].forEach(t=>toyC.addEventListener(t,()=>drawing=false));
$('#toySplat').addEventListener('click',e=>{
  snap();const x=layers[item.id].getContext('2d');
  for(let k=0;k<5;k++){const p=new Path2D(splatPath(Math.random()*1e9)),s=1+Math.random()*1.6;x.save();x.translate(160+Math.random()*480,200+Math.random()*420);x.scale(s,s);x.translate(-100,-100);x.fillStyle=TOYCOLS[Math.floor(Math.random()*6)];x.fill(p);x.restore()}
  renderToy();const r=toyC.getBoundingClientRect();splash(r.left+r.width/2,r.top+r.height/2,tcol,200);
});
$('#toyUndo').addEventListener('click',()=>{const st=undoStack[item.id];if(!st.length)return;layers[item.id].getContext('2d').putImageData(st.pop(),0,0);renderToy()});
$('#toyClear').addEventListener('click',()=>{snap();layers[item.id].getContext('2d').clearRect(0,0,800,800);renderToy()});
// a first brushstroke so the bag isn't empty
(function seedToy(){const keep=[tcol,tsize];[['#d4878a',26,[[130,250],[180,215],[230,260],[275,225]]],['#5b7bb0',14,[[140,300],[200,285],[262,305]]]].forEach(([c,s,pts])=>{tcol=c;tsize=s;for(let i=1;i<pts.length;i++)stroke(pts[i-1][0]*2,pts[i-1][1]*2,pts[i][0]*2,pts[i][1]*2)});[tcol,tsize]=keep;renderToy()})();

/* ---------- sip & paint glass ---------- */
const sipEl=$('#sip'),wine=$('#wine'),wineTop=$('#wineTop');
function sipFill(){
  const r=sipEl.getBoundingClientRect(),p=clamp((VH-r.top)/(r.height*.8+VH*.2));
  const y=200-p*150;wine.setAttribute('y',y);wineTop.setAttribute('transform',`translate(${-((performance.now()/20)%80)} ${y-6})`);
}
(function wav(){if(!RM){const r=sipEl.getBoundingClientRect();if(r.top<VH&&r.bottom>0)sipFill()}requestAnimationFrame(wav)})();

/* ---------- paint by number ---------- */
const PCOL={1:'#a9c6dd',2:'#d9a441',3:'#7fa08a',4:'#4f6f5c',5:'#d4878a',6:'#6b4a3a'};
const REG=[
  ['M0 0H400V300H0Z',1,36,28],['M280 70a40 40 0 1 0 80 0a40 40 0 1 0-80 0Z',2,320,70],
  ['M40 96q-4-16 16-18q6-16 26-12q14-12 30 2q22-2 20 16q14 6 6 16H50q-14-2-10-4z',5,84,90],
  ['M0 205Q90 140 190 190T400 170V300H0Z',3,352,198],['M0 250Q130 200 260 248T400 236V300H0Z',4,52,276],
  ['M110 270Q200 296 290 270Q284 290 200 294Q116 290 110 270Z',1,200,284],
  ['M140 150H260L248 258Q245 272 230 272H170Q155 272 152 258Z',5,174,252],
  ['M258 168Q302 166 298 204Q294 240 248 238L250 224Q280 224 284 204Q287 182 256 182Z',5,290,204],
  ['M142 150a58 10 0 1 0 116 0a58 10 0 1 0-116 0Z',6,200,150],
  ['M200 230c-15-10-28-19-28-32a13 13 0 0 1 28-6a13 13 0 0 1 28 6c0 13-13 22-28 32z',2,200,204]
];
const pbn=$('#pbn');
pbn.innerHTML=REG.map((r,i)=>`<path class="rg" data-i="${i}" d="${r[0]}"/>`).join('')+REG.map((r,i)=>`<text data-t="${i}" x="${r[2]}" y="${r[3]}">${r[1]}</text>`).join('');
let pcol=1;const done=new Set();
$('#pbnSw').innerHTML=Object.entries(PCOL).map(([n,c])=>`<button style="--c:${c}" data-n="${n}" aria-label="Colour ${n}" aria-pressed="${+n===pcol}"><span>${n}</span></button>`).join('');
$('#pbnSw').addEventListener('click',e=>{const b=e.target.closest('[data-n]');if(!b)return;pcol=+b.dataset.n;$$('#pbnSw button').forEach(k=>k.setAttribute('aria-pressed',k===b))});
function fillReg(i){const p=$(`.rg[data-i="${i}"]`,pbn);p.style.fill=PCOL[REG[i][1]];p.classList.add('f');$(`[data-t="${i}"]`,pbn).classList.add('f');done.add(i);pbnMeter()}
function pbnMeter(){$('#pbnTxt').textContent=`${done.size} of ${REG.length} spaces painted`;$('#pbnBar').style.width=done.size/REG.length*100+'%';
  if(done.size===REG.length&&!$('#pbnDone').classList.contains('show')){$('#pbnDone').classList.add('show');const r=pbn.getBoundingClientRect();for(let k=0;k<6;k++)setTimeout(()=>splash(r.left+Math.random()*r.width,r.top+Math.random()*r.height,PCOL[1+k%6],140),k*110)}}
pbn.addEventListener('click',e=>{
  const p=e.target.closest('.rg');if(!p)return;const i=+p.dataset.i;if(done.has(i))return;
  if(REG[i][1]===pcol){fillReg(i);splash(e.clientX,e.clientY,PCOL[pcol],70)}
  else{p.classList.add('bad');setTimeout(()=>p.classList.remove('bad'),500);gSay.textContent=`That space wants colour ${REG[i][1]}. Pick swatch ${REG[i][1]}, then tap it again.`;guide.classList.remove('quiet')}
});
$('#pbnHint').addEventListener('click',()=>{let d=0;REG.forEach((r,i)=>{if(!done.has(i))setTimeout(()=>fillReg(i),(d++)*160)})});
$('#pbnReset').addEventListener('click',()=>{done.clear();$$('.rg',pbn).forEach(p=>{p.style.fill='';p.classList.remove('f')});$$('text',pbn).forEach(t=>t.classList.remove('f'));$('#pbnDone').classList.remove('show');pbnMeter()});
pbnMeter();

/* ---------- prices ---------- */
const CANV=[[15,15,110,90],[20,20,140,110],[18,24,140,130],[20,30,190,160],[25,25,200,175],[30,30,230,185],[30,40,240,220],[40,40,260,260],[40,50,320,300],[50,60,340,320],[50,70,420,380],[60,90,530,500]];
const wall=$('#canvasWall');
wall.innerHTML=CANV.map(([w,h,a,b],i)=>`<button class="cv reveal" style="--w:${w};--h:${h}" data-i="${i}" aria-label="${w} by ${h} centimetre canvas, R${a} with art, R${b} without"><span class="cv-frame"><canvas></canvas></span><span class="cv-size">${w} × ${h} cm</span><span class="cv-price" data-a="R${a}" data-b="R${b}">R${a}</span></button>`).join('');
$$('.cv',wall).forEach(el=>io.observe(el));
function paintCanvases(){$$('.cv canvas',wall).forEach((c,i)=>paintArt(c,500+i))}
$$('.art-toggle button').forEach(b=>b.addEventListener('click',()=>{
  const art=b.dataset.art==='1';$$('.art-toggle button').forEach(k=>k.classList.toggle('on',k===b));wall.classList.toggle('blank',!art);
  $$('.cv-price',wall).forEach(p=>p.textContent=art?p.dataset.a:p.dataset.b);
}));
wall.addEventListener('click',e=>{const c=e.target.closest('.cv');if(!c)return;const r=c.getBoundingClientRect();splash(r.left+r.width/2,r.top+r.height/3,PAL[+c.dataset.i%6],120)});
const EXTRA=[['Pencil case',90],['Tote bag (small)',150],['Tote bag (large)',180],['Piggy bank (small)',80],['Piggy bank (medium)',120],['Wooden mask',120],['Cardboard art pack',150],['Slime art',120],['Wooden easel',75],['Stickers',25],['Gel pens',25],['Colouring book',50]];
$('#pegboard').innerHTML=EXTRA.map(([n,p],i)=>`<div class="tag reveal" style="--dl:-${(i*.37).toFixed(2)}s"><span>${esc(n)}</span><b>R${p}</b></div>`).join('');
$$('#pegboard .tag').forEach(el=>io.observe(el));

/* ---------- gallery ---------- */
const PHOTOS=[
  ['https://artsandcraftscafe.co.za/wp-content/uploads/2026/06/tatiana-elena-70XT3xGT8n4-unsplash-819x1024.jpg','Colour first'],
  ['https://artsandcraftscafe.co.za/wp-content/uploads/2026/06/ddfc1416051d212c334e4f53a64711cb.png','Slow afternoons'],
  ['https://artsandcraftscafe.co.za/wp-content/uploads/2026/06/christian-agbede-Fbjs3BFfruU-unsplash-819x1024.jpg','Brush in hand'],
  ['https://artsandcraftscafe.co.za/wp-content/uploads/2026/06/pexels-anete-lusina-31280580-681x1024.jpg','At the table'],
  ['https://artsandcraftscafe.co.za/wp-content/uploads/2026/06/pexels-tati-alves-661988314-19129134-683x1024.jpg','Wet paint'],
  ['','Yours could hang here']
];
const dry=$('#drying');
dry.innerHTML=PHOTOS.map(([s,c],i)=>`<figure class="hang" style="--dl:-${(i*.8).toFixed(1)}s"><i class="peg"></i><div class="ph" data-src="${s}" data-seed="${70+i*13}" data-alt="${esc(c)}" tabindex="0" role="button" aria-label="Open: ${esc(c)}"></div><figcaption>${esc(c)}</figcaption></figure>`).join('');
$$('.ph',dry).forEach(fillPhoto);
const step=d=>{const f=$('.hang',dry);dry.scrollBy({left:d*(f.offsetWidth+30),behavior:'smooth'})};
$('#galPrev').addEventListener('click',()=>step(-1));$('#galNext').addEventListener('click',()=>step(1));
dry.addEventListener('keydown',e=>{if(e.key==='ArrowRight')step(1);if(e.key==='ArrowLeft')step(-1)});
const lb=$('#lightbox');
function openLB(ph){
  const m=$('#lbMedia');m.innerHTML='';const src=ph.firstElementChild;if(!src)return;
  if(src.tagName==='IMG'){const im=new Image();im.src=src.src;im.alt=src.alt;m.appendChild(im)}
  else{const c=document.createElement('canvas');c.width=src.width;c.height=src.height;c.getContext('2d').drawImage(src,0,0);m.appendChild(c)}
  $('#lbCap').textContent=ph.dataset.alt||'';lb.classList.add('on');if(lenis)lenis.stop();$('#lbClose').focus();
}
document.addEventListener('click',e=>{const ph=e.target.closest('.ph');if(ph)openLB(ph)});
document.addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.classList&&e.target.classList.contains('ph'))openLB(e.target);if(e.key==='Escape'){closeLB();closeSecret()}});
function closeLB(){lb.classList.remove('on');if(lenis&&started)lenis.start()}
$('#lbClose').addEventListener('click',closeLB);lb.addEventListener('click',e=>{if(e.target===lb)closeLB()});

/* ---------- guest wall ---------- */
const NCOL=['#f3e3b8','#f2d6d6','#dbe5ee','#ffffff'];let ncol=NCOL[0];
$('#noteCols').innerHTML=NCOL.map((c,i)=>`<button type="button" role="radio" style="--c:${c}" data-c="${c}" aria-label="Note colour ${i+1}" aria-checked="${!i}"></button>`).join('');
$('#noteCols').addEventListener('click',e=>{const b=e.target.closest('[data-c]');if(!b)return;ncol=b.dataset.c;$$('#noteCols button').forEach(k=>k.setAttribute('aria-checked',k===b))});
let notes=[];try{notes=JSON.parse(localStorage.getItem('acc-notes')||'[]')}catch(e){notes=[]}
function renderBoard(){
  const b=$('#board');b.innerHTML='';
  const q=document.createElement('div');q.className='note quote-note';q.style.setProperty('--r','-3deg');q.innerHTML='<p>“No pressure, no rules.”</p><b>THE CAFÉ</b>';b.appendChild(q);
  notes.forEach(n=>{const d=document.createElement('div');d.className='note';d.style.setProperty('--c',n.c);d.style.setProperty('--r',n.r+'deg');const p=document.createElement('p');p.textContent=n.t;const s=document.createElement('b');s.textContent='— '+n.n;d.append(p,s);b.appendChild(d)});
  if(!notes.length){const e=document.createElement('div');e.className='note empty';e.style.setProperty('--r','2deg');e.innerHTML='<p>This space is waiting for the first review. Be the first to pin one.</p>';b.appendChild(e)}
}
$('#noteForm').addEventListener('submit',e=>{
  e.preventDefault();const n=$('#nName').value.trim(),t=$('#nText').value.trim();if(!n||!t)return;
  notes.push({n,t,c:ncol,r:Math.round(Math.random()*8-4)});try{localStorage.setItem('acc-notes',JSON.stringify(notes.slice(-30)))}catch(err){}
  renderBoard();e.target.reset();const r=$('#board').getBoundingClientRect();splash(r.left+r.width/2,r.top+r.height/2,'#d4878a',180);
});
renderBoard();

/* ---------- booking + hours ---------- */
const EXP=[['Canvas painting','Pick a size, blank or with a design to follow'],['Sip & Paint','Paint side by side with your crew'],['Paint by number','Match the numbers, watch it appear'],['Tote bags & fabric','Paint a bag you will actually use'],['Masks, pencil cases & piggy banks','Small, fun and quick to finish'],['Kids, colouring & slime','Colouring books, slime art, cardboard art']];
$('#expList').insertAdjacentHTML('beforeend',EXP.map(([n,d],i)=>`<label><input type="radio" name="exp" value="${esc(n)}" ${i?'':'checked'}><span>${esc(n)}<small>${esc(d)}</small></span></label>`).join(''));
function pickExp(n){const tmp=document.createElement('textarea');tmp.innerHTML=n;n=tmp.value;const r=$$('input[name=exp]').find(x=>x.value===n);if(r)r.checked=true;updWA()}
const HOURS={3:[9,15],4:[9,15],5:[9,15],6:[9,16],0:[10,16]};
const DAYN=['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];
const hh=h=>String(Math.floor(h)).padStart(2,'0')+':'+(h%1?'30':'00');
const now=new Date();
$('#hoursList').innerHTML=[[3,'Wednesday – Friday'],[6,'Saturday'],[0,'Sunday']].map(([d,l])=>{const today=d===now.getDay()||(d===3&&[3,4,5].includes(now.getDay()));return`<li class="${today?'today':''}"><span>${l}</span><span>${hh(HOURS[d][0])} – ${hh(HOURS[d][1])}</span></li>`}).join('');
(function openNow(){const h=HOURS[now.getDay()],t=now.getHours()+now.getMinutes()/60,el=$('#openNow');
  if(h&&t>=h[0]&&t<h[1]){el.textContent=`Open now · until ${hh(h[1])}`;el.classList.add('open')}
  else if(h&&t<h[0])el.textContent=`Opens today at ${hh(h[0])}`;
  else{let d=(now.getDay()+1)%7,k=1;while(!HOURS[d]){d=(d+1)%7;k++}el.textContent=`Opens ${k===1?'tomorrow':DAYN[d]} at ${hh(HOURS[d][0])}`}})();
const bDate=$('#bDate'),bTime=$('#bTime'),pad=n=>String(n).padStart(2,'0');
const ymd=d=>`${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;
bDate.min=ymd(now);
let nd=new Date(now);while(!HOURS[nd.getDay()]||(nd.getDay()===now.getDay()&&now.getHours()>=HOURS[nd.getDay()][1]-1)){nd.setDate(nd.getDate()+1)}
bDate.value=ymd(nd);
let people=2;
function fillTimes(){
  const[y,m,d]=bDate.value.split('-').map(Number),day=new Date(y,m-1,d).getDay(),h=HOURS[day],w=$('#bWarn');
  if(!h){bTime.innerHTML='<option value="">Closed</option>';w.textContent='Monday and Tuesday aren’t on the opening hours, so pick Wednesday to Sunday.';return}
  w.textContent='';const opts=[];for(let t=h[0];t<=h[1]-1;t+=.5)opts.push(hh(t));
  const keep=bTime.value;bTime.innerHTML=opts.map(o=>`<option${o===keep?' selected':''}>${o}</option>`).join('');
}
function updWA(){
  const exp=($('input[name=exp]:checked')||{}).value||'',v=bDate.value;let when='';
  if(v){const[y,m,d]=v.split('-').map(Number);when=new Date(y,m-1,d).toLocaleDateString('en-ZA',{weekday:'long',day:'numeric',month:'long',year:'numeric'})}
  const name=$('#bName').value.trim(),note=$('#bNote').value.trim();
  let msg=`Hi Arts and Crafts Café! I'd like to book:\n• ${exp}\n• ${when}${bTime.value?' at '+bTime.value:''}\n• ${people} ${people===1?'person':'people'}`;
  if(name)msg+=`\nName: ${name}`;if(note)msg+=`\nNote: ${note}`;
  $('#waBtn').href='https://wa.me/27695062420?text='+encodeURIComponent(msg);
}
bDate.addEventListener('change',()=>{fillTimes();updWA()});
['input','change'].forEach(t=>$('#book').addEventListener(t,updWA));
$('#pMinus').addEventListener('click',()=>{people=Math.max(1,people-1);$('#pN').textContent=people;updWA()});
$('#pPlus').addEventListener('click',()=>{people=Math.min(40,people+1);$('#pN').textContent=people;updWA()});
$('#waBtn').addEventListener('click',e=>{
  const w=$('#bWarn');
  if(!$('#bName').value.trim()){e.preventDefault();w.textContent='Add your name so the café knows who’s coming.';$('#bName').focus();return}
  if(!bTime.value){e.preventDefault();w.textContent='Pick a day the café is open (Wednesday to Sunday).';return}
  const r=e.currentTarget.getBoundingClientRect();splash(r.left+r.width/2,r.top,'#d9a441',160);
});
fillTimes();updWA();

/* ---------- hidden paint drops + colour room ---------- */
const drops=$$('.drop');let found=0;$('#dropT').textContent=drops.length;
drops.forEach(d=>d.addEventListener('click',e=>{
  e.stopPropagation();if(d.classList.contains('got'))return;d.classList.add('got');found++;$('#dropN').textContent=found;
  splash(e.clientX,e.clientY,getComputedStyle(d).getPropertyValue('--acc')||'#d4878a',160);
  gSay.textContent=found<drops.length?`Nice eye! ${drops.length-found} more hidden drops to find.`:'You found every drop!';guide.classList.remove('quiet');
  if(found===drops.length)setTimeout(openSecret,800);
}));
$('#dropsBtn').addEventListener('click',()=>{gSay.textContent=`There are ${drops.length} paint drops hidden around the studio, one in each room. Find them all to open a secret room.`;guide.classList.remove('quiet');clearTimeout(quietT);quietT=setTimeout(()=>guide.classList.add('quiet'),6000)});
const sc=$('#secretCanvas');
function openSecret(){$('#secret').classList.add('on');sc.width=innerWidth;sc.height=innerHeight;if(lenis)lenis.stop()}
function closeSecret(){$('#secret').classList.remove('on');if(lenis&&started)lenis.start()}
$('#secretClose').addEventListener('click',closeSecret);
sc.addEventListener('pointerdown',e=>{const x=sc.getContext('2d'),p=new Path2D(splatPath(Math.random()*1e9)),s=.6+Math.random()*1.4;x.save();x.translate(e.clientX,e.clientY);x.rotate(Math.random()*6);x.scale(s,s);x.translate(-100,-100);x.fillStyle=PAL[Math.floor(Math.random()*7)];x.globalAlpha=.92;x.fill(p);x.restore()});

/* ---------- go ---------- */
function rafLoop(t){if(lenis)lenis.raf(t);requestAnimationFrame(rafLoop)}
requestAnimationFrame(rafLoop);
buildLane();setWorld(0,true);onScroll();
requestAnimationFrame(trailFrame);
const afterFonts=()=>{paintQuote();paintCanvases();buildLane();onScroll()};
if(document.fonts&&document.fonts.ready)document.fonts.ready.then(afterFonts);else setTimeout(afterFonts,400);
setTimeout(afterFonts,1500);
}
