"use strict";
const POS={app:{name:'Approach',blurb:'Sequence arrivals on to the ILS. Headings, levels, speeds, holds.'},dep:{name:'Departure',blurb:'Line up, clear for takeoff, climb them out to their exit and hand off.'},gnd:{name:'Ground',blurb:'Pushback, taxi routes, holding points and runway crossings.'}};
const LEVELS={1:{name:'Quiet',total:8,max:3,gap:34},2:{name:'Busy',total:12,max:5,gap:25},3:{name:'Rush hour',total:18,max:8,gap:17}};
const screen=$('screen');
function show(html){screen.innerHTML='<div class="page">'+html+'</div>';screen.hidden=false;screen.scrollTop=0}
const on=(sel,fn)=>screen.querySelectorAll(sel).forEach(b=>b.onclick=()=>fn(b));
opts.saved=opts.saved||{};
const big=(attr,title,sub,cls='')=>`<button class="big ${cls}" ${attr}><b>${title}</b><small>${sub}</small></button>`;
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));

// ---------- home and menus ----------
function home(){
  S=null;$('game').hidden=true;window.speechSynthesis?.cancel();
  const last=opts.last&&opts.saved[opts.last.icao]&&DB.find(a=>a.icao===opts.last.icao);
  const mine=DB.filter(a=>opts.saved[a.icao]);
  show(`<div class="scope"></div><h1 style="text-align:center">Tower and Approach</h1>`+
    (last?big('data-resume','Continue',`${esc(last.name)}, ${POS[opts.last.pos].name}`,'go'):'')+
    big('data-find','Airports',`Search ${DB.length} large airports and download them`,last?'':'go')+
    (mine.length?'<h2>Downloaded</h2>'+mine.map(a=>big(`data-ap="${a.icao}"`,esc(a.name),`${a.icao} ${a.iata}  ${esc(a.city)}`)).join(''):'')+
    '<h2>Settings</h2>'+big('data-voice','Pilot voices: '+(opts.voice?'on':'off'),'Tap to change')+big('data-sound','Sound: '+(opts.sound?'on':'off'),'Tap to change')+big('data-how','How to play','Positions, commands and scoring')+
    '<p style="font-size:11px">Airports, runways and beacons: OurAirports. Taxiways and buildings: © OpenStreetMap contributors. Imagery: NASA GIBS, Sentinel-2 cloudless by EOX when online. Terrain: Mapzen tiles on AWS. Coast: Natural Earth. Aircraft: FlightGear authors, GPL-2.0. Traffic is made up and this is a game, not for real navigation.</p>');
  on('[data-resume]',()=>start(last,opts.last.pos));
  on('[data-find]',finder);on('[data-ap]',b=>airport(b.dataset.ap));on('[data-how]',how);
  on('[data-voice]',()=>{opts.voice=!opts.voice;saveOpts();home()});on('[data-sound]',()=>{opts.sound=!opts.sound;saveOpts();home()});
}
function how(){
  show(`<h1>How to play</h1><p>Tap an aircraft or its strip, then give it an instruction from the menu underneath. Drag the map to move it, pinch to zoom. In the air you can also drag from an aircraft to give it a heading.</p>
  <h2>Approach</h2><p>Keep aircraft 3 miles or 1,000 feet apart, more behind heavy jets on final. Get them within 100° of the runway heading, not too high, then Cleared ILS. Once established, Contact Tower or give Cleared to land yourself.</p>
  <h2>Departure</h2><p>Cleared for takeoff one at a time, leaving longer behind heavy jets. Send each to its exit, climb above 5,500 feet over the airport and Contact Centre.</p>
  <h2>Ground</h2><p>Pushback, then taxi. Aircraft stop at every runway on the way until you say Cross, so watch for Tower traffic. A green dot means a pilot is waiting for you. Never send two nose to nose.</p>
  <p>Procedures are simplified. Published SIDs and STARs, and real gate allocations, are not included.</p>`+big('data-back','Back','','go'));
  on('[data-back]',home);
}
function finder(){
  show(`<h1>Airports</h1><input id="q" placeholder="Name, city or code" autocomplete="off" autocorrect="off"><div id="res" class="page"></div>`+big('data-back','Back',''));
  const pop=['EGLL','KJFK','OMDB','RJTT','VHHH','LFPG','EHAM','KLAX','LSZH','LOWI','LPMA','YSSY'];
  const fill=()=>{const q=$('q').value.trim().toLowerCase();
    const list=q?DB.filter(a=>(a.icao+' '+a.iata+' '+a.name+' '+a.city).toLowerCase().includes(q)).sort((a,b)=>(b.iata.toLowerCase()===q||b.icao.toLowerCase()===q)-(a.iata.toLowerCase()===q||a.icao.toLowerCase()===q)).slice(0,30):pop.map(c=>DB.find(a=>a.icao===c)).filter(Boolean);
    $('res').innerHTML=(q?'':'<h2>Popular</h2>')+(list.map(a=>big(`data-ap="${a.icao}"`,esc(a.name),`${a.icao} ${a.iata}  ${esc(a.city)}, ${a.cc}${opts.saved[a.icao]?'  ✓ downloaded':''}`)).join('')||'<p>No large airport matches that.</p>');
    on('[data-ap]',b=>airport(b.dataset.ap))};
  $('q').oninput=fill;fill();on('[data-back]',home);
}
function airport(icao){
  const a=DB.find(x=>x.icao===icao),s=opts.saved[icao];
  const info=`<h1>${esc(a.name)}</h1><p>${a.icao} ${a.iata} · ${esc(a.city)}, ${a.cc} · elevation ${a.elev} ft<br>Runways: ${a.rw.map(r=>r[0]+'/'+r[1]).join(', ')}<br>${[['gnd','Ground'],['twr','Tower'],['app','Approach'],['dep','Departure']].filter(k=>a.freq[k[0]]).map(k=>k[1]+' '+a.freq[k[0]]).join(' · ')}</p>`;
  if(!s){show(info+big('data-dl','Download this airport',`Maps, terrain and taxiways, roughly 10 MB. Then it works offline.`,'go')+big('data-back','Back',''));}
  else{show(info+'<h2>Difficulty</h2><div class="grid">'+[1,2,3].map(l=>`<button data-lv="${l}" class="${opts.level===l?'on':''}">${LEVELS[l].name}</button>`).join('')+'</div><h2>Choose your position</h2>'+
    ['app','dep','gnd'].map(k=>big(`data-pos="${k}" ${k==='gnd'&&!s.ground?'disabled':''}`,POS[k].name,k==='gnd'&&!s.ground?'Taxiway data is missing. Retry it below while online.':POS[k].blurb+(opts.best[icao+k]?` Best ${opts.best[icao+k]}.`:''),'go')).join('')+
    big('data-dl',s.ground?'Update download':'Retry taxiway download','Adds anything new, such as sharper imagery. Needs a connection','')+big('data-del','Delete download','Frees the space on your phone','')+big('data-back','Back',''))}
  on('[data-back]',home);on('[data-lv]',b=>{opts.level=+b.dataset.lv;saveOpts();airport(icao)});
  on('[data-pos]',b=>start(a,b.dataset.pos));
  on('[data-del]',async()=>{delete opts.saved[icao];if(opts.last?.icao===icao)opts.last=null;saveOpts();await forget(a);airport(icao)});
  on('[data-dl]',async b=>{const label=b.querySelector('small');screen.querySelectorAll('button').forEach(x=>x.disabled=true);
    try{const r=await download(a,t=>label.textContent=t);
      if(r.failed>r.total*.03)throw new Error(r.failed+' map pieces failed');
      opts.saved[icao]={ground:r.ground};saveOpts();airport(icao)}
    catch(e){screen.querySelectorAll('button').forEach(x=>x.disabled=false);label.textContent='Download failed ('+e.message+'). Check your connection and tap to retry.'}});
}

// ---------- starting and ending a session ----------
async function start(a,pos){
  wake();
  show('<p>Loading '+esc(a.name)+'...</p>');
  AP=project(a);AP.longest=AP.runways[0]?.len||1;
  AP.coast=COAST.filter(l=>l.some(p=>Math.abs(p[1]-a.lat)<1&&Math.abs(((p[0]-a.lon+540)%360-180)*AP.k)<1)).map(l=>l.map(p=>AP.P(p[1],p[0])));
  show('<p>Loading '+esc(a.name)+' buildings and taxiways...</p>');
  AP.field=buildField(await freshOSM(a));
  if(navigator.onLine)caches.open(STORE).then(saveModels).catch(()=>{});
  if(pos==='gnd'&&(!AP.field||AP.field.parks.length<3||AP.field.main.length<12)){show('<h1>No ground position here</h1><p>OpenStreetMap does not have enough taxiway detail for this airport, or it has not downloaded.</p>'+big('data-back','Back','','go'));on('[data-back]',()=>airport(a.icao));return}
  const L=LEVELS[opts.level],r=pickRunways();
  S={pos,t:0,planes:[],replies:[],log:[],warned:{},errors:0,score:0,done:0,made:0,total:L.total,max:L.max+(pos==='gnd'?1:0),gap:L.gap,sos:opts.level>1?3+Math.random()*4|0:-1,runwayBusy:0,alarm:0,speed:1,paused:false,over:false,sel:null,arr:r.arr,dep:r.dep,wind:r.wind,atis:rnd('ABCDEFGHJKLMNPQRSTUVWXYZ')};
  opts.last={icao:a.icao,pos};saveOpts();
  terrain();if(pos==='app'||pos==='dep')airStart();
  screen.hidden=true;$('game').hidden=false;enter3d(false);reset3d();$('history').hidden=true;$('pause').className='';following=false;followUI();$('radio').replaceChildren();$('fast').textContent='1x';
  layer='Radar';$('layer').textContent=layer;$('credit').textContent='';
  size();recentre();
  if(pos==='gnd')gndStart();
  log(POS[pos].name+' at '+a.icao+'. Wind '+hd(S.wind[0])+' at '+S.wind[1]+'. Landing '+S.arr.id+', departing '+S.dep.id+'. Information '+S.atis+'.');
  panelKey='';stripKey='';
}
function finish(crash){
  if(!S||S.over)return;S.over=true;
  const score=Math.max(0,S.score-S.errors*40),key=AP.icao+S.pos,record=score>(opts.best[key]||0)&&!crash;if(record){opts.best[key]=score;saveOpts()}
  const stars=crash?0:S.errors===0?3:S.errors<=2?2:S.errors<=5?1:0,a=DB.find(x=>x.icao===AP.icao),pos=S.pos;
  show(`<h1>${crash?'Accident':'Shift complete'}</h1>`+(crash?`<p>${esc(crash)}</p>`:`<h1 style="color:var(--warn)">${'★'.repeat(stars)}${'☆'.repeat(3-stars)}</h1>`)+
    `<p>Score ${score}${record?'. New best.':''}<br>Handled ${S.done} of ${S.total}. Mistakes: ${S.errors}.</p>`+big('data-again','Play again','','go')+big('data-home','Home',''));
  on('[data-again]',()=>start(a,pos));on('[data-home]',home);
}

// ---------- the action menu ----------
let panelKey='',stripKey='',menu=null;
const HEADINGS=Array.from({length:36},(_,i)=>(i+1)*10);
function btn(label,act,cls='',dis=false){return{label,act,cls,dis}}
function grid(buttons,cls=''){const wrap=document.createElement('div');wrap.className='grid '+cls;
  for(const b of buttons){const e=document.createElement('button');e.innerHTML=cls?esc(b.label):iconFor(b.label)+esc(b.label);e.className=b.cls;e.disabled=b.dis;e.onclick=()=>{b.act();beep(440,.04);panelKey='';panel()};wrap.append(e)}return wrap}
const open_=(name,data={})=>()=>{menu={name,...data}};
const done_=fn=>()=>{fn();menu=null};
function pickers(p){
  const back=btn('‹ Back',()=>menu=null,'warn'),m=menu;
  if(m.name==='hdg')return[grid([back,btn('Turn left',()=>m.turn=m.turn==='L'?null:'L',m.turn==='L'?'on':''),btn('Turn right',()=>m.turn=m.turn==='R'?null:'R',m.turn==='R'?'on':'')]),grid(HEADINGS.map(h=>btn(hd(h),done_(()=>AIR.hdg(p,h,m.turn)),Math.abs(diff(p.th,h))<5?'on':'')),'six')];
  if(m.name==='alt')return[grid([back,btn('Expedite',()=>m.exp=!m.exp,m.exp?'on':'')]),grid(ALTS.filter(a=>a>AP.elev+500).map(a=>btn(altShort(a),done_(()=>AIR.alt(p,a,m.exp)),p.talt===a?'on':'')),'four')];
  if(m.name==='spd')return[grid([back]),grid(SPEEDS.filter(v=>v>=TYPES[p.type].vmin-20&&v<=TYPES[p.type].vmax).map(v=>btn(v+' kt',done_(()=>AIR.spd(p,v)))),'four')];
  if(m.name==='direct'||m.name==='hold')return[grid([back]),grid(S.fixes.map(f=>btn(f.id,done_(()=>AIR[m.name](p,f.id)),p.exit===f.id?'on':'')),'four')];
  if(m.name==='rad'){
    if(!m.fix)return[grid([back]),grid(S.fixes.filter(f=>f.type!=='FIX').map(f=>btn(f.id+' '+f.type,()=>menu.fix=f.id)),'four')];
    return[grid([back,btn('Inbound',()=>m.out=false,m.out?'':'on'),btn('Outbound',()=>m.out=true,m.out?'on':'')]),grid(HEADINGS.map(h=>btn(hd(h),done_(()=>AIR.radial(p,m.fix,h,!m.out)))),'six')]}
  if(m.name==='via'){const refs=[...new Set(AP.field.taxi.map(t=>t.ref).filter(Boolean))].sort();return[grid([back]),grid(refs.map(r=>btn(r,done_(()=>GND.taxi(p,r)))),'six')]}
  if(m.name==='stand')return[grid([back]),grid(AP.field.parks.filter(s=>suits(s,p.type)&&!busyStand(s.ref)).slice(0,42).map(s=>btn(s.ref,done_(()=>GND.stand(p,s.ref)))),'six')];
  if(m.name==='give')return[grid([back]),grid(S.planes.filter(q=>q!==p&&!q.gone&&q.stage!=='gate').map(q=>btn(q.id,done_(()=>GND.give(p,q.id)))))];
  return[grid([back])];
}
function actions(p){
  const C=(l,fn,cls,dis)=>btn(l,()=>AIR[fn](p),cls,dis);
  if(S.pos!=='gnd'){
    const vector=[btn('Heading',open_('hdg')),btn(S.pos==='app'?'Descend / climb':'Climb / descend',open_('alt')),btn('Speed',open_('spd')),btn('Direct to',open_('direct')),btn('Intercept radial',open_('rad')),btn('Hold at',open_('hold'))];
    const quick=[btn('Turn left 20°',()=>AIR.turnBy(p,-20)),btn('Turn right 20°',()=>AIR.turnBy(p,20)),C('Present heading','present'),btn('Orbit left',()=>AIR.orbit(p,'L')),btn('Orbit right',()=>AIR.orbit(p,'R')),C('Level off now','level'),C('Normal speed','normal'),C('Minimum speed','minspd')];
    if(p.kind==='arr')return[...vector,C(p.mode==='ils'?'Established ILS':'Cleared ILS '+S.arr.id,'ils','go',p.mode==='ils'),C('Cleared to land','land','go',p.mode!=='ils'||p.landing),C('Contact Tower','contact','',p.mode!=='ils'||p.tower),C('Go around','around','warn'),...quick,C('Cleared visual '+S.arr.id,'visual','',p.mode==='ils'),C('Final approach speed','apspd'),C('Cancel approach','cancel','warn',p.mode!=='ils'),C('Traffic information','traffic'),C('Squawk ident','ident'),C('Say intentions','say')];
    if(p.state==='hold')return[C('Line up and wait','lineup','go'),C('Cleared for takeoff','takeoff','go'),C('Say intentions','say')];
    if(p.state==='lineup')return[C('Cleared for takeoff','takeoff','go'),C('Say intentions','say')];
    if(p.state==='roll')return[C('Stop takeoff','abort','warn')];
    if(p.state==='abort')return[];
    return[btn('Resume to '+p.exit,()=>AIR.resume(p),'go'),...vector,C('Contact Centre','contact','go'),...quick,C('Traffic information','traffic'),C('Squawk ident','ident'),C('Say intentions','say')];
  }
  const G=(l,fn,cls,dis)=>btn(l,()=>GND[fn](p),cls,dis);
  const taxiName=p.kind==='dep'?'Taxi to runway '+S.dep.id:p.stand?'Taxi to stand '+p.stand:'Taxi to stand';
  if(p.gone)return[];
  const pace=[G(p.pace>1?'Normal taxi speed':'Expedite taxi','expedite'),G(p.pace<1?'Resume speed':'Slow taxi','slow'),G('Say position','report')];
  if(p.stage==='gate')return[G('Approve pushback','push','go')];
  if(p.stage==='landing')return[];
  if(p.stage==='push')return[p.held?G('Continue pushback','cont','go'):G('Hold position','hold','warn')];
  if(p.stage==='pushed'||p.stage==='vacated')return[G(taxiName,'taxi','go',p.kind==='arr'&&!p.stand),btn('Taxi via...',open_('via')),...(p.kind==='arr'?[btn('Change stand',open_('stand'))]:[])];
  if(p.stage==='ready')return[G('Contact Tower','tower','go'),btn('Taxi via...',open_('via'))];
  return[...(p.stage==='short'?[G('Cross runway','cross','go')]:[]),p.held?G('Continue taxi','cont','go'):G('Hold position','hold','warn'),btn('Give way to...',open_('give')),...pace,G('Find another route','back'),btn('Taxi via...',open_('via')),...(p.kind==='arr'?[btn('Change stand',open_('stand'))]:[]),...(p.give?[G('Stop giving way','cont')]:[])];
}
function panel(){
  if(!S)return;const p=sel();
  if(p&&menu&&menu.id&&menu.id!==p.id)menu=null;if(menu&&p)menu.id=p.id;
  const acts=p&&!menu?actions(p):[];
  const state=!p?'':S.pos==='gnd'?({gate:'at stand '+p.stand,push:'pushing back',pushed:'awaiting taxi',taxi:p.held?'holding':p.blocked?'stopped for traffic':'taxiing',short:'holding short',ready:'at holding point',landing:'landing',vacated:'awaiting taxi',tower:'with Tower'}[p.stage]):
    p.state&&p.state!=='air'?{hold:'holding short',lineup:'lined up',roll:'rolling',abort:'stopping'}[p.state]:`hdg ${hd(p.h)} ${altShort(p.alt)} ${Math.round(p.spd)}kt`;
  const key=p?[p.id,menu&&JSON.stringify(menu),acts.map(b=>b.label+b.dis+b.cls).join(),menu?.name==='stand'?S.parked.length:''].join('|'):'none';
  const who=$('who');if(who&&p){who.firstChild.textContent=p.id+'  '+p.type;who.lastChild.textContent=state}
  if(key===panelKey)return;panelKey=key;
  const el=$('panel');el.scrollTop=0;
  if(!p){el.innerHTML='<p style="color:var(--dim);padding:8px">Waiting for traffic...</p>';return}
  el.innerHTML='<div id="who"><span></span><span></span></div>';$('who').firstChild.textContent=p.id+'  '+p.type;$('who').lastChild.textContent=state;
  if(menu)el.append(...pickers(p));else el.append(grid(acts));
}
function strips(){
  const html=S.planes.filter(p=>!p.gone).map(p=>{
    const bad=p.sos||p.terr||p.blocked>14||S.near?.has(p.id);
    const sub=S.pos==='gnd'?(p.kind==='dep'?'DEP '+(p.stage==='gate'?p.stand:S.dep.id):'ARR '+(p.stand||'')):p.kind==='dep'?p.exit+' '+(p.state==='air'?altShort(p.alt):p.state.toUpperCase()):altShort(p.alt)+(p.mode==='ils'?' ILS':p.mode==='hold'?' HOLD':'');
    return`<button data-id="${p.id}" class="${p.kind==='dep'?'dep ':''}${p.id===S.sel?'on ':''}${bad?'bad':p.call?'call':''}">${p.id}<br>${p.type} ${sub}</button>`}).join('');
  if(html!==stripKey){stripKey=html;$('strips').innerHTML=html}
}
$('strips').onclick=e=>{const b=e.target.closest('button');if(b&&S)select(b.dataset.id)};
// picking an aircraft centres on it and, with Follow on, keeps it centred
let following=false;
function select(id){S.sel=id;menu=null;const p=sel();if(!p)return;if(opts.follow!==false){following=true;C=[p.x,p.y];cam.yaw=0;cam.target=null}panelKey='';stripKey=''}
function followUI(){$('follow').className=opts.follow!==false?'on':''}
$('follow').onclick=()=>{opts.follow=opts.follow===false;saveOpts();followUI();following=opts.follow!==false};
$('next').onclick=()=>{if(!S)return;const list=S.planes.filter(p=>!p.gone&&(p.call||p.sos||p.blocked>14));const all=list.length?list:S.planes.filter(p=>!p.gone);if(!all.length)return;select(all[(all.findIndex(p=>p.id===S.sel)+1)%all.length].id)};
$('b3d').onclick=()=>enter3d(!mode3d);$('cambtn').onclick=nextCam;
$('radio').onclick=()=>{const h=$('history');h.hidden=!h.hidden;if(!h.hidden){h.replaceChildren(...(S?.history||[]).map(m=>{const e=document.createElement('div');e.textContent=m.t;if(m.cls)e.className=m.cls;return e}));h.scrollTop=h.scrollHeight}};
$('history').onclick=()=>$('history').hidden=true;

// ---------- view and touch ----------
function size(){const r=cv.getBoundingClientRect(),d=Math.min(2,devicePixelRatio||1);if(!r.width)return;W=r.width;H=r.height;cv.width=W*d;cv.height=H*d;g.setTransform(d,0,0,d,0,0)}
function recentre(){
  if(!AP)return;
  if(S?.pos==='gnd'){const pts=AP.field.main.map(i=>AP.field.nodes[i]),xs=pts.map(p=>p[0]),ys=pts.map(p=>p[1]);
    C=[(Math.min(...xs)+Math.max(...xs))/2,(Math.min(...ys)+Math.max(...ys))/2];K0=Math.min(W/(Math.max(...xs)-Math.min(...xs)+.2),H/(Math.max(...ys)-Math.min(...ys)+.2))}
  else{C=[0,0];K0=Math.min(W,H)/(S?.pos==='dep'?46:40)}
  K=K0;
}
const limits=()=>S?.pos==='gnd'?[K0*.5,7000]:[K0*.6,3000];
function zoomAt(k,x,y){const wx=C[0]+(x-W/2)/K,wy=C[1]+(y-H/2)/K,[lo,hi]=limits();K=Math.max(lo,Math.min(hi,k));C=[wx-(x-W/2)/K,wy-(y-H/2)/K].map(v=>Math.max(-35,Math.min(35,v)))}
const touches=new Map();let drag=null,pinch=null;
const at=e=>{const r=cv.getBoundingClientRect();return{x:e.clientX-r.left,y:e.clientY-r.top}};
const two=()=>{const[a,b]=[...touches.values()];return{d:Math.hypot(a.x-b.x,a.y-b.y),x:(a.x+b.x)/2,y:(a.y+b.y)/2}};
cv.addEventListener('pointerdown',e=>{if(!S)return;const t=at(e);touches.set(e.pointerId,t);try{cv.setPointerCapture(e.pointerId)}catch(_){}
  if(touches.size===2){drag=null;following=false;pinch=two();return}
  let best=null,bd=28;for(const p of S.planes){const d=Math.hypot(px(p.x)-t.x,py(p.y)-t.y);if(d<bd&&!p.gone){bd=d;best=p}}
  if(best){S.sel=best.id;menu=null;if(opts.follow!==false)following=true}else following=false;
  drag={x:t.x,y:t.y,sx:t.x,sy:t.y,moved:false,plane:S.pos!=='gnd'&&best&&(best.kind==='arr'||best.state==='air')?best:null}});
cv.addEventListener('pointermove',e=>{if(!touches.has(e.pointerId))return;const t=at(e);touches.set(e.pointerId,t);
  if(pinch&&touches.size===2){const n=two();C=[C[0]-(n.x-pinch.x)/K,C[1]-(n.y-pinch.y)/K];zoomAt(K*n.d/(pinch.d||1),n.x,n.y);pinch=n;return}
  if(!drag)return;const dx=t.x-drag.x,dy=t.y-drag.y;Object.assign(drag,t);
  if(!drag.moved&&Math.hypot(t.x-drag.sx,t.y-drag.sy)>(drag.plane?26:6)){drag.moved=true;following=false}
  if(!drag.plane&&drag.moved){C=[C[0]-dx/K,C[1]-dy/K];zoomAt(K,W/2,H/2)}});
function lift(e){touches.delete(e.pointerId);if(touches.size<2)pinch=null;
  if(e.type==='pointerup'&&drag&&drag.plane&&drag.moved&&S&&S.planes.includes(drag.plane)){const p=drag.plane;AIR.hdg(p,Math.round(bearing(drag.x-px(p.x),drag.y-py(p.y))/10)*10)}
  drag=null}
cv.addEventListener('pointerup',lift);cv.addEventListener('pointercancel',lift);
cv.addEventListener('wheel',e=>{e.preventDefault();const t=at(e);zoomAt(K*Math.exp(-e.deltaY/400),t.x,t.y)},{passive:false});
const zoomBtn=f=>{if(!mode3d)return zoomAt(K*f,W/2,H/2);if(cam.mode==='orbit'||cam.mode==='chase')cam.dist=Math.max(60,Math.min(40000,cam.dist/f));else cam.fov=Math.max(8,Math.min(110,cam.fov/f))};
$('zin').onclick=()=>zoomBtn(1.8);$('zout').onclick=()=>zoomBtn(1/1.8);$('centre').onclick=()=>{following=false;recentre();if(mode3d){cam.mode='orbit';cam.dist=S.pos==='gnd'?2600:9000;cam.pitch=.7;cam.yaw=0;$('cambtn').textContent='Orbit'}};
$('layer').onclick=()=>{layer={Radar:'Satellite',Satellite:'Height',Height:'Radar'}[layer];$('layer').textContent=layer;$('credit').textContent=layer==='Satellite'?(HI[AP.cc]?'Aerial: '+HI[AP.cc].by+' · ':'')+'NASA GIBS · Sentinel-2 cloudless by EOX':layer==='Height'?'Mapzen terrain':'© OpenStreetMap'};
$('fast').onclick=()=>{S.speed=S.speed===1?2:S.speed===2?4:1;$('fast').textContent=S.speed+'x'};
function pause(){if(!S||S.over)return;S.paused=true;window.speechSynthesis?.cancel();
  show('<h1>Paused</h1>'+big('data-go','Resume','','go')+big('data-freeze','Look around while paused','Time is frozen but you can still give instructions')+big('data-labels','3D labels: '+(opts.labels===false?'off':'on'),'Tap to change')+big('data-voice','Pilot voices: '+(opts.voice?'on':'off'),'Tap to change')+big('data-home','End shift and go home',''));
  on('[data-go]',()=>{S.paused=false;$('pause').className='';screen.hidden=true});on('[data-freeze]',()=>{$('pause').className='go';screen.hidden=true});on('[data-home]',home);
  on('[data-labels]',()=>{opts.labels=opts.labels===false;saveOpts();pause()});on('[data-voice]',()=>{opts.voice=!opts.voice;saveOpts();pause()})}
$('pause').onclick=()=>{if(S&&S.paused){S.paused=false;$('pause').className=''}else pause()};$('quit').onclick=pause;
document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()});

// ---------- the loop ----------
function step(dt){
  S.t+=dt;
  S.replies=S.replies.filter(r=>{if(r.at>S.t)return true;log(r.t,'pilot',r.id);return false});
  if(S.pos==='gnd')gndStep(dt);else airStep(dt);
  if(S.over)return;
  if(!sel())S.sel=S.planes.find(p=>!p.gone)?.id||null;
  if(S.made>=S.total&&!S.planes.length)finish();
}
let last=0;
function loop(t){
  const dt=Math.min(.1,(t-last)/1000||0);last=t;
  if(S&&S.paused&&!S.over){S.replies=S.replies.filter(r=>{log(r.t,'pilot',r.id);return false})}
  if(S&&!S.paused&&!S.over&&screen.hidden){for(let i=0;i<S.speed&&S&&!S.over;i++)step(dt)}
  if(S&&!$('game').hidden){
    if(following&&!drag&&!pinch){const f=sel();if(f)C=[f.x,f.y]}
    if(mode3d){if(screen.hidden)draw3d()}else{drawBackground();drawAirport();(S.pos==='gnd'?gndDraw:airDraw)();}
    if(!mode3d&&drag&&drag.plane&&drag.moved){const p=drag.plane;g.strokeStyle='#fff';g.setLineDash([6,5]);g.beginPath();g.moveTo(px(p.x),py(p.y));g.lineTo(drag.x,drag.y);g.stroke();g.setLineDash([]);g.fillStyle='#fff';g.fillText(hd(bearing(drag.x-px(p.x),drag.y-py(p.y))),drag.x+10,drag.y-10)}
    if(!S.over){$('hud').innerHTML=`${AP.icao} ${POS[S.pos].name}  ${S.done}/${S.total}  ${S.errors} err<br>wind ${hd(S.wind[0])}/${S.wind[1]}  ${S.pos==='app'?'ILS '+S.arr.id:'RWY '+S.dep.id}`;panel();strips()}
  }
  requestAnimationFrame(loop);
}
new ResizeObserver(()=>size()).observe(cv);
if('serviceWorker'in navigator&&location.protocol.startsWith('http'))navigator.serviceWorker.register('sw.js').catch(()=>{});
show('<div class="scope"></div><p style="text-align:center">Loading...</p>');
loadData().then(()=>{home();requestAnimationFrame(loop)}).catch(()=>show('<p>Could not load the airport data. Open once with a connection.</p>'));
