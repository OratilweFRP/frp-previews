{
'use strict';
const A=window.ACC;
const {$,$$,esc,splash,paintArt,rng,HOURS,hh,DAYN}=A;
const pad=n=>String(n).padStart(2,'0');
const ymd=d=>`${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;
const parse=s=>{const[y,m,d]=s.split('-').map(Number);return new Date(y,m-1,d)};
const fmtDay=d=>d.toLocaleDateString('en-ZA',{weekday:'long',day:'numeric',month:'long'});
const fmtShort=d=>d.toLocaleDateString('en-ZA',{weekday:'short',day:'numeric',month:'short'});
const R=n=>'R'+Number(n).toLocaleString('en-ZA');
const CAP=12,WA='27695062420',SHED='Shed 3, Shop 14, Prison Break Market';
const mkCode=p=>p+'-'+Math.random().toString(36).slice(2,6).toUpperCase();
const hash=s=>{let h=2166136261;for(const c of s)h=Math.imul(h^c.charCodeAt(0),16777619);return h>>>0};
const waNum=p=>{let d=String(p||'').replace(/\D/g,'');if(d.startsWith('0'))d='27'+d.slice(1);return d.length>=10?d:''};

/* ---------- demo store (this browser only) ---------- */
const KEY='acc-demo';
let S={bookings:[],tickets:[],vouchers:[],waitlist:[],reviews:[],auto:{remind:true,review:true,deposit:true,nudge:true}};
try{const s=JSON.parse(localStorage.getItem(KEY)||'null');if(s&&typeof s==='object'){const auto=Object.assign({},S.auto,s.auto||{});S=Object.assign(S,s);S.auto=auto}}catch(e){}
const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(S))}catch(e){}};

/* ---------- sessions and seats ---------- */
const sessions=day=>{const h=HOURS[day];if(!h)return[];const o=[];for(let t=h[0];t<=h[1]-1;t++)o.push(hh(t));return o};
function sampleTaken(ds,t){
  const day=parse(ds).getDay(),base={3:.22,4:.32,5:.45,6:.78,0:.66}[day]||0,r=rng(hash(ds+t))(),hr=parseInt(t,10);
  return Math.max(0,Math.min(CAP-1,Math.round(CAP*(base+(hr>=10&&hr<=13?.12:-.08)+(r-.5)*.36))));
}
const taken=(ds,t)=>Math.min(CAP,sampleTaken(ds,t)+S.bookings.filter(b=>b.date===ds&&b.time===t).reduce((a,b)=>a+b.people,0));
function openDays(n){
  const out=[],d=new Date(),nowH=d.getHours();d.setHours(0,0,0,0);
  for(let k=0;out.length<n&&k<30;k++){const x=new Date(d);x.setDate(d.getDate()+k);const h=HOURS[x.getDay()];if(!h)continue;if(k===0&&nowH>=h[1]-1)continue;out.push(x)}
  return out;
}

/* ---------- pay (demo, no card details) ---------- */
const pay=$('#pay');let payCb=null;
function openPay(title,amount,cb){$('#payT').textContent=title;$('#payAmt').textContent=R(amount);payCb=cb;pay.classList.add('on');A.lock(true);$('#payOk').focus()}
function closePay(){pay.classList.remove('on');if(!owner.classList.contains('on'))A.lock(false)}
$('#payOk').addEventListener('click',()=>{const cb=payCb;payCb=null;closePay();if(cb)cb()});
$('#payNo').addEventListener('click',()=>{payCb=null;closePay()});
pay.addEventListener('click',e=>{if(e.target===pay){payCb=null;closePay()}});

/* ================= BOOKING ================= */
const EXP=[['Canvas painting','Pick a size, blank or with a design to follow'],['Sip & Paint','Paint side by side with your crew'],['Paint by number','Match the numbers, watch it appear'],['Tote bags & fabric','Paint a bag you will actually use'],['Masks, pencil cases & piggy banks','Small, fun and quick to finish'],['Kids, colouring & slime','Colouring books, slime art, cardboard art']];
$('#expList').insertAdjacentHTML('beforeend',EXP.map(([n,d],i)=>`<label><input type="radio" name="exp" value="${esc(n)}" ${i?'':'checked'}><span>${esc(n)}<small>${esc(d)}</small></span></label>`).join(''));
const book=$('#book'),bDate=$('#bDate'),slotsEl=$('#slots'),conf=$('#bConfirm'),warn=$('#bWarn');
let people=2,slot='';
const first=openDays(1)[0]||new Date();
bDate.min=ymd(new Date());bDate.value=ymd(first);
window.pickExp=(n,dateStr)=>{const r=$$('input[name=exp]').find(x=>x.value===n);if(r)r.checked=true;if(dateStr){bDate.value=dateStr;slot=''}book.hidden=false;conf.hidden=true;renderSlots()};
function renderSlots(){
  const ds=bDate.value;if(!ds){slotsEl.innerHTML='';return}
  const list=sessions(parse(ds).getDay());
  if(!list.length){slotsEl.innerHTML='<p class="closed">The café is closed on Mondays and Tuesdays. Pick Wednesday to Sunday.</p>';slot='';return}
  const isToday=ds===ymd(new Date()),nowH=new Date().getHours();
  slotsEl.innerHTML=list.map(t=>{
    const left=CAP-taken(ds,t),past=isToday&&parseInt(t,10)<=nowH,dis=past||left<people;
    const lab=past?'Started':left<=0?'Full':left<people?`Only ${left} left`:left<=3?`Only ${left} left`:`${left} seats left`;
    return`<button type="button" class="slot${left<=3&&!past?' low':''}" data-t="${t}" aria-pressed="${t===slot&&!dis}" ${dis?'disabled':''}><b>${t}</b><span>${lab}</span></button>`}).join('');
  if(slot){const b=$(`.slot[data-t="${slot}"]`,slotsEl);if(!b||b.disabled)slot=''}
}
function applyAuto(){$('#depBox').hidden=!(S.auto.deposit&&people>=6);$('#remRow').hidden=!S.auto.remind}
slotsEl.addEventListener('click',e=>{const b=e.target.closest('.slot');if(!b||b.disabled)return;slot=b.dataset.t;$$('.slot',slotsEl).forEach(k=>k.setAttribute('aria-pressed',k===b));warn.textContent=''});
bDate.addEventListener('change',()=>{slot='';renderSlots()});
const setPeople=n=>{people=Math.min(40,Math.max(1,n));$('#pN').textContent=people;renderSlots();applyAuto()};
$('#pMinus').addEventListener('click',()=>setPeople(people-1));
$('#pPlus').addEventListener('click',()=>setPeople(people+1));
book.addEventListener('submit',e=>{
  e.preventDefault();
  const name=$('#bName').value.trim();
  if(!sessions(parse(bDate.value||'2000-01-01').getDay()).length){warn.textContent='Pick a day the café is open, Wednesday to Sunday.';return}
  if(!slot){warn.textContent='Pick a time for your session.';slotsEl.scrollIntoView({block:'center'});return}
  if(!name){warn.textContent='Add your name so the café knows who’s coming.';$('#bName').focus();return}
  const b={ref:mkCode('ACC'),exp:($('input[name=exp]:checked')||{}).value||'Canvas painting',date:bDate.value,time:slot,people,name,phone:$('#bPhone').value.trim(),note:$('#bNote').value.trim(),
    remind:S.auto.remind&&$('#bRemind').checked,deposit:S.auto.deposit&&people>=6,paid:false,at:Date.now()};
  S.bookings.push(b);save();showConfirm(b);
  const r=conf.getBoundingClientRect();splash(r.left+r.width/2,r.top+40,'#d9a441',170);
});
function showConfirm(b){
  const d=parse(b.date),before=new Date(d);before.setDate(d.getDate()-1);
  const [H,M]=b.time.split(':').map(Number),st=`${b.date.replace(/-/g,'')}T${pad(H)}${pad(M)}00`,en=`${b.date.replace(/-/g,'')}T${pad(H+2)}${pad(M)}00`;
  const gcal='https://calendar.google.com/calendar/render?action=TEMPLATE&text='+encodeURIComponent(`${b.exp} at Arts and Crafts Café`)+`&dates=${st}/${en}&ctz=Africa/Johannesburg&location=`+encodeURIComponent('Prison Break Market, 10 MacMillan Rd, Glenferness AH')+'&details='+encodeURIComponent(`Booking ${b.ref} for ${b.people}.`);
  let msg=`Hi Arts and Crafts Café! Booking ${b.ref}:\n• ${b.exp}\n• ${fmtDay(d)} at ${b.time}\n• ${b.people} ${b.people===1?'person':'people'}\nName: ${b.name}`;if(b.note)msg+=`\nNote: ${b.note}`;
  conf.innerHTML=`<p class="ref">BOOKING ${esc(b.ref)}</p><h3>You’re booked, ${esc(b.name.split(' ')[0])}.</h3>
  <dl><dt>What</dt><dd>${esc(b.exp)}</dd><dt>When</dt><dd>${esc(fmtDay(d))} at ${b.time}</dd><dt>Who</dt><dd>${b.people} ${b.people===1?'person':'people'}</dd><dt>Where</dt><dd>${SHED}</dd></dl>
  ${b.deposit?`<p class="cnote" id="cDepNote">${b.paid?'R100 deposit paid. It comes off your bill on the day.':'Your table is held for 24 hours. Pay the R100 deposit to lock it in.'}</p>`:''}
  ${b.remind?`<p class="cnote">We’ll send you a WhatsApp reminder on ${esc(fmtDay(before))}.</p>`:''}
  ${S.auto.review?`<p class="cnote">The day after your visit, you’ll get a quick link to rate it.</p>`:''}
  <div class="row">${b.deposit&&!b.paid?'<button class="btn solid" type="button" id="cPay">Pay R100 deposit</button>':''}
  <a class="btn ${b.deposit&&!b.paid?'ghost':'solid'}" href="https://wa.me/${WA}?text=${encodeURIComponent(msg)}" target="_blank" rel="noopener">Send to the café on WhatsApp</a>
  <a class="btn ghost" href="${gcal}" target="_blank" rel="noopener">Add to Google Calendar</a>
  <button class="btn ghost" type="button" id="cAgain">Book another</button></div>`;
  book.hidden=true;conf.hidden=false;
  const p=$('#cPay',conf);if(p)p.addEventListener('click',()=>openPay('Group deposit',100,()=>{b.paid=true;save();showConfirm(b)}));
  $('#cAgain',conf).addEventListener('click',()=>{conf.hidden=true;book.hidden=false;slot='';$('#bName').value='';$('#bNote').value='';renderSlots()});
  A.say(b.deposit&&!b.paid?'Booked! Groups hold their table with a small deposit. One tap and it’s done.':'You’re booked! The café gets every detail, and you get a reminder the day before.');
}
renderSlots();applyAuto();

/* ================= WHAT'S ON ================= */
function nextDow(dow,minDays,h,m){const d=new Date();d.setHours(0,0,0,0);d.setDate(d.getDate()+minDays);while(d.getDay()!==dow)d.setDate(d.getDate()+1);d.setHours(h,m,0,0);return d}
const EVT={night:{name:'Sip & paint night',date:nextDow(5,3,17,30),cap:16,sold:11,price:320},tote:{name:'Paint your own tote',date:nextDow(6,8,10,0),cap:10,sold:4,price:180}};
const soldOf=id=>EVT[id].sold+S.tickets.filter(t=>t.ev===id).reduce((a,t)=>a+t.qty,0);
const leftOf=id=>Math.max(0,EVT[id].cap-soldOf(id));
let tq=2;
function renderNight(){
  const ev=EVT.night,left=leftOf('night'),mine=S.tickets.filter(t=>t.ev==='night').reduce((a,t)=>a+t.qty,0);
  $('#neWhen').textContent=`${fmtDay(ev.date)} · 17:30 to 19:30 · Shed 3`;
  $('#seatRow').innerHTML=Array.from({length:ev.cap},(_,i)=>`<i class="${i<ev.sold?'t':i<ev.sold+mine?'mine':''}"></i>`).join('');
  $('#seatTxt').innerHTML=left?`${left<=5?`<b>Only ${left} seats left</b>`:`${left} seats left`} of ${ev.cap}`:'<b>Sold out.</b> Join the list below for the next one.';
  tq=Math.min(Math.max(1,tq),Math.max(1,left));$('#tN').textContent=tq;
  const buy=$('#tBuy');buy.disabled=!left;buy.textContent=left?`Get ${tq} ticket${tq>1?'s':''} · ${R(tq*ev.price)}`:'Sold out';
  const url=location.href.split('#')[0]+'#events';
  $('#shareWA').href='https://wa.me/?text='+encodeURIComponent(`Sip & paint night at Arts and Crafts Café, ${fmtDay(ev.date)} at 17:30. ${left?`Only ${left} seats left.`:''} Want to come with me? ${url}`);
}
$('#tMinus').addEventListener('click',()=>{tq--;renderNight()});
$('#tPlus').addEventListener('click',()=>{tq++;renderNight()});
function qrSvg(code){const r=rng(hash(code)),n=9;let s=`<svg viewBox="0 0 ${n} ${n}" aria-hidden="true"><rect width="${n}" height="${n}" fill="#fff"/>`;
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){const corner=(x<3&&y<3)||(x>5&&y<3)||(x<3&&y>5);if(corner?(x%3!==1||y%3!==1)&&!(x===1&&y===1):r()<.5)s+=`<rect x="${x}" y="${y}" width="1" height="1" fill="#1c1b22"/>`}
  return s+'</svg>'}
function issueTicket(id,qty,el){
  const t={code:mkCode('TIX'),ev:id,qty,at:Date.now()};S.tickets.push(t);save();
  if(el){el.innerHTML=`${qrSvg(t.code)}<div><b>${qty} ticket${qty>1?'s':''} · ${esc(t.code)}</b><p>${esc(EVT[id].name)}, ${esc(fmtDay(EVT[id].date))}. Show this at the door. A reminder comes the day before.</p></div>`;el.hidden=false}
  renderNight();renderEvents();
  const r=(el||$('#nextEv')).getBoundingClientRect();splash(r.left+r.width/2,r.top+30,'#d4878a',170);
  A.say('Tickets sorted! The seat counter just went down, and the café sees it straight away.');
}
$('#tBuy').addEventListener('click',()=>{const left=leftOf('night');if(!left)return;const q=Math.min(tq,left);openPay(`${q} sip & paint ticket${q>1?'s':''}`,q*EVT.night.price,()=>issueTicket('night',q,$('#ticket')))});
$('#shareCopy').addEventListener('click',async e=>{const b=e.currentTarget;try{await navigator.clipboard.writeText(location.href.split('#')[0]+'#events');b.textContent='Link copied'}catch(err){b.textContent='Copy blocked here, use WhatsApp'}setTimeout(()=>b.textContent='Copy the link',2500)});
// countdown
const cEls=['cD','cH','cM','cS'].map(id=>$('#'+id));
function tick(){let s=Math.max(0,Math.floor((EVT.night.date-Date.now())/1000));const v=[Math.floor(s/86400),Math.floor(s%86400/3600),Math.floor(s%3600/60),s%60];cEls.forEach((el,i)=>{const t=i?pad(v[i]):String(v[i]);if(el.textContent!==t)el.textContent=t})}
tick();setInterval(tick,1000);
// more events
function renderEvents(){
  const wed=nextDow(3,1,10,0),toteLeft=leftOf('tote');
  const L=[
    {k:'School holidays',c:'#d9a441',t:'Holiday painting mornings',d:'Wednesday to Friday mornings in the school holidays. Paint by number, slime art and colouring for the kids, coffee for the grown-ups.',p:'from R120',act:`<button class="btn solid" data-pick="Kids, colouring &amp; slime">Book a morning</button>`},
    {k:'Every Wednesday',c:'#7fa08a',t:'Midweek canvas & coffee',d:'The calmest time in the studio. Slip away on a weekday morning and paint with the place almost to yourself.',p:'from R90',act:`<button class="btn solid" data-pick="Canvas painting" data-date="${ymd(wed)}">Book a Wednesday</button>`},
    {k:'Workshop',c:'#5b7bb0',t:'Paint your own tote',d:`${fmtDay(EVT.tote.date)} at 10:00. Design and paint a large tote bag you’ll actually use.`,p:R(EVT.tote.price),left:toteLeft,act:toteLeft?`<button class="btn solid" data-tix="tote">Get a ticket</button>`:'<span class="left">Sold out</span>'}
  ];
  $('#evList').innerHTML=L.map(e=>`<article class="ev reveal in" style="--c:${e.c}"><span class="k">${esc(e.k)}</span><h4>${esc(e.t)}</h4><p>${esc(e.d)}</p>${e.left!==undefined&&e.left?`<span class="left">${e.left} of ${EVT.tote.cap} seats left</span>`:''}<div class="ev-foot"><b>${esc(e.p)}</b>${e.act}</div></article>`).join('');
}
$('#evList').addEventListener('click',e=>{
  const p=e.target.closest('[data-pick]');
  if(p){window.pickExp(p.dataset.pick,p.dataset.date);A.goId('visit');return}
  const t=e.target.closest('[data-tix]');
  if(t){const id=t.dataset.tix;openPay(`Ticket: ${EVT[id].name}`,EVT[id].price,()=>issueTicket(id,1,null))}
});
renderNight();renderEvents();
const neArt=$('.ne-art canvas');
const paintNight=()=>paintArt(neArt,909,['#d9a441','#d4878a','#c97b5a','#8c2f45','#5b7bb0','#f4e3c3'],'#e9b866');
// waitlist
$('#waitForm').addEventListener('submit',e=>{
  e.preventDefault();const n=$('#wlName').value.trim(),p=$('#wlPhone').value.trim();if(!n||!p)return;
  S.waitlist.push({name:n,phone:p,at:Date.now()});save();e.target.reset();
  $('#wlDone').textContent=`You’re on the list, ${n.split(' ')[0]}. You’ll hear about the next night before anyone else.`;
  A.say('On the list! The café can now message everyone on it with one tap when a new night opens.');
});

/* ================= GIFT VOUCHERS ================= */
const AMTS=[150,250,400,600];let vAmt=250;
$('#vAmts').insertAdjacentHTML('beforeend',AMTS.map(a=>`<button type="button" data-a="${a}" aria-pressed="${a===vAmt}">${R(a)}</button>`).join(''));
function vUpdate(){
  $('#vcTo').textContent=$('#vTo').value.trim()||'someone special';
  $('#vcFrom').textContent=$('#vFrom').value.trim()||'you';
  $('#vcMsg').textContent=$('#vMsg').value.trim()||'Go make something beautiful.';
  $('#vcAmt').textContent=R(vAmt);$('#vBuy').textContent=`Buy voucher · ${R(vAmt)}`;
}
$('#vAmts').addEventListener('click',e=>{const b=e.target.closest('[data-a]');if(!b)return;vAmt=+b.dataset.a;$$('#vAmts button').forEach(k=>k.setAttribute('aria-pressed',k===b));vUpdate()});
['vTo','vFrom','vMsg'].forEach(id=>$('#'+id).addEventListener('input',vUpdate));
$('#vForm').addEventListener('submit',e=>{
  e.preventDefault();const to=$('#vTo').value.trim(),from=$('#vFrom').value.trim(),w=$('#vWarn');
  if(!to||!from){w.textContent='Add who it’s for and who it’s from.';return}w.textContent='';
  openPay(`Gift voucher for ${to}`,vAmt,()=>{
    const v={code:mkCode('GIFT'),amt:vAmt,to,from,msg:$('#vMsg').value.trim(),phone:$('#vPhone').value.trim(),at:Date.now()};S.vouchers.push(v);save();
    $('#vcCode').textContent=v.code;
    const txt=`${to}, you’ve got a gift! ${from} sent you a ${R(v.amt)} voucher for Arts and Crafts Café at Prison Break Market.${v.msg?`\n\n“${v.msg}”`:''}\n\nVoucher code: ${v.code}\nShow it at Shed 3, Shop 14. Open Wednesday to Sunday.`;
    const num=waNum(v.phone),d=$('#vDone');
    d.innerHTML=`<p><b>Paid.</b> Voucher ${esc(v.code)} for ${esc(to)} is ready.</p><div class="row"><a class="btn solid" href="https://wa.me/${num}?text=${encodeURIComponent(txt)}" target="_blank" rel="noopener">Send it to ${esc(to)} on WhatsApp</a><button class="btn ghost" type="button" id="vNew">Make another</button></div>`;
    d.hidden=false;$('#vNew',d).addEventListener('click',()=>{d.hidden=true;$('#vcCode').textContent='GIFT-····';e.target.reset();vUpdate()});
    const r=$('#vCard').getBoundingClientRect();splash(r.left+r.width/2,r.top+r.height/2,'#d9a441',200);
    A.say('Voucher sold! Money in before they’ve even walked in, and it lands on their WhatsApp in seconds.');
  });
});
vUpdate();
const vBg=$('.vc-bg');const paintVoucher=()=>paintArt(vBg,321,['#d4878a','#d9a441','#7fa08a','#5b7bb0','#c97b5a'],'#d4878a');

/* ================= REVIEWS ================= */
const STAR='<svg viewBox="0 0 24 24"><path fill="currentColor" d="M12 2.5l2.9 6.1 6.6.8-4.9 4.6 1.3 6.6L12 17.3l-5.9 3.3 1.3-6.6-4.9-4.6 6.6-.8z"/></svg>';
$('#stars').innerHTML=[1,2,3,4,5].map(n=>`<button type="button" role="radio" aria-checked="false" aria-label="${n} star${n>1?'s':''}" data-n="${n}">${STAR}</button>`).join('');
$('#stars').addEventListener('click',e=>{
  const b=e.target.closest('[data-n]');if(!b)return;const n=+b.dataset.n;
  $$('#stars button').forEach(k=>{const on=+k.dataset.n<=n;k.classList.toggle('on',on);k.setAttribute('aria-checked',+k.dataset.n===n)});
  S.reviews.push({n,at:Date.now()});save();
  $('#rateThanks').textContent=n>=4?'Thank you! Would you share that on Google? It’s the best way to help other families find the café.':'Thank you for being honest. Tell us what we could do better, or share your review on Google.';
  $('#ratePrivate').href=`https://wa.me/${WA}?text=`+encodeURIComponent(`Hi Arts and Crafts Café, I visited recently and gave it ${n} out of 5. `);
  $('#rateNext').hidden=false;
});
$('#ratePin').addEventListener('click',()=>{$('#nName').focus()});

/* ================= FAQ ================= */
const FAQ=[
  ['Do I need to book?','Booking guarantees your seat, especially on weekends and for groups. Each session has a set number of seats, and you can see exactly how many are left when you book.'],
  ['Can I bring my kids?','Yes. Families are welcome, and children paint alongside the grown-ups at the same table. Younger ones love paint by number, colouring, slime art and cardboard art.'],
  ['I’ve never painted before. Is that okay?','Absolutely. Most people who come in aren’t artists. Pick a canvas with a printed design to follow, or try paint by number. No pressure, no rules.'],
  ['What does it cost?','Canvases start at R110 with a printed design, or R90 blank. Tote bags are R150 or R180, wooden masks R120 and pencil cases R90. All the paint supplies for your session are included.'],
  ['How do I pay?','You pay in store on the day. Groups of six or more hold their table with a small deposit, which comes off the bill.'],
  ['When are you open?','Wednesday to Friday from 09:00 to 15:00, Saturday from 09:00 to 16:00 and Sunday from 10:00 to 16:00.'],
  ['Where do I find you?','Shed 3, Shop 14 at Prison Break Market, 10 MacMillan Road, Glenferness AH, Johannesburg.'],
  ['Can I book a birthday or a team day?','Yes. Choose your activity and the number of people when you book, and add a note about the occasion. For bigger groups, the café confirms the details with you on WhatsApp.'],
  ['Do you sell gift vouchers?','Yes. Pick an amount, add a message, and it’s sent straight to them on WhatsApp.']
];
$('#faqList').innerHTML=FAQ.map(([q,a],i)=>`<details class="reveal in"${i?'':' open'}><summary>${esc(q)}</summary><p>${esc(a)}${i===8?' <button class="lnk" data-go="vouchers">See the vouchers</button>':''}</p></details>`).join('');

/* ================= OWNER VIEW ================= */
const owner=$('#owner');
const NAMES=['Thandi M.','Lerato K.','Jess P.','Sipho N.','Amahle D.','Kayla R.','Naledi S.','Megan V.','Zinhle B.','Pieter L.'];
function sampleBookings(days){
  const out=[];
  days.forEach((d,i)=>{const ds=ymd(d),ss=sessions(d.getDay()),r=rng(hash('sb'+ds));const k=1+Math.floor(r()*2);
    for(let j=0;j<k;j++){const t=ss[Math.floor(r()*ss.length)],p=1+Math.floor(r()*(i===3?9:5));out.push({sample:1,date:ds,time:t,name:NAMES[(i*3+j)%NAMES.length],exp:EXP[Math.floor(r()*EXP.length)][0],people:p,deposit:p>=6,paid:r()<.8,remind:true})}});
  return out;
}
const SAMPLE_V=[['Nomsa for Thabo',400],['Jess for Mia',250],['Lerato for her mom',600],['Sam for Kyle',150],['Zanele for Ayanda',250],['Kim for the team',600]];
const WL_BASE=37,REV_BASE=23;
const toast=t=>{const el=$('#owToast');el.textContent=t;el.classList.add('show');clearTimeout(el._t);el._t=setTimeout(()=>el.classList.remove('show'),2600)};
const AUTO=[['remind','Day-before reminders','Every booking gets a WhatsApp reminder, so fewer people forget.'],['review','Review requests','The day after a visit, guests get a link to rate it and post on Google.'],['deposit','Deposits for groups of 6+','Big tables are paid for up front, so no-shows don’t cost you.'],['nudge','Quiet-day nudges','When a day looks empty, you get a one-tap invite to send to your waitlist.']];
function renderOwner(){
  const h=new Date().getHours();$('#owHello').textContent=(h<12?'Good morning':h<17?'Good afternoon':'Good evening')+', Arts and Crafts Café';
  const days=openDays(5);
  const stats=days.map(d=>{const ds=ymd(d),ss=sessions(d.getDay());const seats=ss.reduce((a,t)=>a+taken(ds,t),0);return{d,seats,cap:ss.length*CAP,pc:Math.round(seats/(ss.length*CAP)*100)}});
  const seats=stats.reduce((a,s)=>a+s.seats,0),cap=stats.reduce((a,s)=>a+s.cap,0);
  const mineB=S.bookings.filter(b=>days.some(d=>ymd(d)===b.date));
  const tix=soldOf('night')+soldOf('tote'),vSum=SAMPLE_V.reduce((a,v)=>a+v[1],0)+S.vouchers.reduce((a,v)=>a+v.amt,0),vN=SAMPLE_V.length+S.vouchers.length;
  const wl=WL_BASE+S.waitlist.length;
  const K=[['Bookings, next 5 days',String(Math.round(seats/2.4)),mineB.length?`${mineB.length} from you just now`:'across every session'],['Seats filled',Math.round(seats/cap*100)+'%',`${seats} of ${cap} seats`],['Event tickets',String(tix),`${R(soldOf('night')*EVT.night.price+soldOf('tote')*EVT.tote.price)} taken up front`],['Gift vouchers',R(vSum),`${vN} sold this month`],['Waitlist',String(wl),'ready for the next night'],['Reviews requested',String(REV_BASE+S.bookings.length),S.reviews.length?`${S.reviews.length} rated on this page`:'sent the day after']];
  $('#owKpis').innerHTML=K.map(([a,b,c])=>`<div class="kpi"><span>${esc(a)}</span><b>${esc(b)}</b><small>${esc(c)}</small></div>`).join('');
  const q=stats.reduce((m,s)=>s.pc<m.pc?s:m,stats[0]);
  $('#owBars').innerHTML=stats.map(s=>`<div class="bar${s===q?' quiet':''}"><span>${esc(fmtShort(s.d))}</span><i><b style="width:${s.pc}%"></b></i><span class="pc">${s.pc}%</span></div>`).join('');
  $('#owTip').innerHTML=S.auto.nudge?`<span><b>${esc(DAYN[q.d.getDay()])} looks quiet</b> at ${q.pc}% full. Invite your ${wl} waitlist contacts?</span><button class="btn" type="button" id="owNudge">Send a midweek invite</button>`:'<span>Quiet-day nudges are off.</span>';
  const n=$('#owNudge');if(n)n.addEventListener('click',()=>toast(`Invite sent to ${wl} people on WhatsApp (demo)`));
  $('#owAuto').innerHTML=AUTO.map(([k,t,d])=>`<div class="tog"><div><b>${esc(t)}</b><small>${esc(d)}</small></div><button class="sw" type="button" role="switch" aria-checked="${!!S.auto[k]}" aria-label="${esc(t)}" data-k="${k}"></button></div>`).join('');
  const rows=[...S.bookings.filter(b=>b.date>=ymd(new Date())).map(b=>Object.assign({mine:1},b)),...sampleBookings(days)].sort((a,b)=>(a.date+a.time).localeCompare(b.date+b.time)).slice(0,14);
  const L=['When','Who','Booked','People','Deposit','Reminder'];
  $('#owTable').innerHTML=`<thead><tr>${L.map(l=>`<th>${l}</th>`).join('')}</tr></thead><tbody>${rows.map(b=>{
    const dep=b.deposit?(b.paid?'<span class="tag2">R100 paid</span>':'<span class="tag2 no">Due</span>'):'–';
    const rem=b.remind?'<span class="tag2">Scheduled</span>':'–';
    const c=[`${esc(fmtShort(parse(b.date)))}, ${b.time}`,esc(b.name)+(b.mine?' <span class="tag2">New</span>':''),esc(b.exp),String(b.people),dep,rem];
    return`<tr class="${b.mine?'new':''}">${c.map((v,i)=>`<td data-l="${L[i]}">${v}</td>`).join('')}</tr>`}).join('')}</tbody>`;
  const vRows=[...S.vouchers.slice().reverse().map(v=>[`${v.from} for ${v.to} · ${v.code}`,v.amt,1]),...SAMPLE_V.map(v=>[v[0],v[1],0])].slice(0,7);
  $('#owV').innerHTML=vRows.map(([t,a,m])=>`<li><span>${esc(t)}${m?' <span class="tag2">New</span>':''}</span><b>${R(a)}</b></li>`).join('')+`<li><span><b>Total</b></span><b>${R(vSum)}</b></li>`;
  $('#owE').innerHTML=[[`Sip & paint night, ${fmtShort(EVT.night.date)}`,`${soldOf('night')} of ${EVT.night.cap} sold`],[`Tote workshop, ${fmtShort(EVT.tote.date)}`,`${soldOf('tote')} of ${EVT.tote.cap} sold`],['Waitlist for the next night',`${wl} people`],['Holiday mornings this week','18 kids booked']].map(([a,b])=>`<li><span>${esc(a)}</span><b>${esc(b)}</b></li>`).join('');
}
$('#owAuto').addEventListener('click',e=>{const b=e.target.closest('.sw');if(!b)return;const k=b.dataset.k;S.auto[k]=!S.auto[k];save();b.setAttribute('aria-checked',S.auto[k]);applyAuto();renderOwner();toast(`${AUTO.find(a=>a[0]===k)[1]} ${S.auto[k]?'on':'off'}`)});
function openOwner(){renderOwner();owner.classList.add('on');A.lock(true);$('#owClose').focus()}
function closeOwner(){owner.classList.remove('on');A.lock(false)}
document.addEventListener('click',e=>{if(e.target.closest('[data-owner]'))openOwner()});
$('#owClose').addEventListener('click',closeOwner);
owner.addEventListener('click',e=>{if(e.target===owner)closeOwner()});
document.addEventListener('keydown',e=>{if(e.key==='Escape'){if(pay.classList.contains('on')){payCb=null;closePay()}else if(owner.classList.contains('on'))closeOwner()}});

/* paint the canvases once fonts and layout settle */
const paintAll=()=>{paintNight();paintVoucher()};
if(document.fonts&&document.fonts.ready)document.fonts.ready.then(()=>requestAnimationFrame(paintAll));
setTimeout(paintAll,1600);
addEventListener('resize',()=>{clearTimeout(paintAll._t);paintAll._t=setTimeout(paintAll,300)});
}
