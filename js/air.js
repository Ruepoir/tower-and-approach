"use strict";
const AIR_RATE=3, ALTS=[2000,3000,4000,5000,6000,7000,8000,10000,12000,15000,19000,24000], SPEEDS=[140,160,170,180,200,220,250,280,300];
const sel=()=>S&&S.planes.find(p=>p.id===S.sel);
const agl=p=>p.alt-AP.elev;
function newFlight(long){
  const home=HOME[AP.cc]||[],air=home.length&&Math.random()<.6?rnd(home):rnd(WORLD);
  let type=rnd(AP.longest>1.45&&Math.random()<.22?LONG:SHORT);
  if(AP.longest<1)type=rnd(['AT76','DH8D','E190']);
  else if(type==='A388'&&AP.longest<1.6)type='B789';
  const hub=HUBS.includes(AP.icao);
  if(Math.random()<(hub?.01:.07)){type=rnd(hub?['C56X','GLF6']:['C172','PC12','C56X','GLF6']);const reg=String.fromCharCode(...[0,1,2].map(()=>65+Math.random()*26|0));return{id:(AP.cc==='US'?'November '+(100+Math.random()*899|0)+' ':'Golf ')+reg,type}}
  return{id:air+' '+(10+Math.random()*890|0),type};
}
// runway ends in use: into the wind, longest runway for departures, second parallel for landing
function pickRunways(){
  const wd=Math.round(Math.random()*36)*10||360,ws=4+Math.random()*14|0;
  const into=r=>r.ends.slice().sort((a,b)=>Math.abs(diff(a.hdg,wd))-Math.abs(diff(b.hdg,wd)))[0];
  const main=AP.runways[0],par=AP.runways.find(r=>r!==main&&r.len>main.len*.7&&Math.abs(diff(into(r).hdg,into(main).hdg))<12);
  return{wind:[wd,ws],dep:into(main),arr:into(par||main)};
}
// final approach geometry for a runway end
const rel=(p,e)=>{const o=vec(e.hdg+180),dx=p.x-e.thr[0],dy=p.y-e.thr[1];return{along:dx*o[0]+dy*o[1],cross:dx*-o[1]+dy*o[0]}};
const fin=(e,d)=>{const o=vec(e.hdg+180);return[e.thr[0]+o[0]*d,e.thr[1]+o[1]*d]};
const fixAt=id=>S.fixes.find(f=>f.id===id);
const ceil500=v=>Math.ceil(v/500)*500;

function airStart(){
  const far=AP.fixes.filter(f=>{const d=Math.hypot(f.x,f.y);return d>14&&d<60});
  const exits=[];for(const f of far.sort((a,b)=>Math.hypot(a.x,a.y)-Math.hypot(b.x,b.y))){const br=bearing(f.x,f.y);if(!exits.some(e=>Math.abs(diff(br,bearing(e.x,e.y)))<40))exits.push(f)}
  for(const[id,br]of[['NORTH',0],['EAST',90],['SOUTH',180],['WEST',270]])if(exits.length<4&&!exits.some(e=>Math.abs(diff(br,bearing(e.x,e.y)))<50)){const v=vec(br);exits.push({id,name:id.toLowerCase()+' boundary',type:'FIX',x:v[0]*28,y:v[1]*28})}
  S.exits=exits.slice(0,6);S.fixes=[...AP.fixes];for(const e of S.exits)if(!fixAt(e.id))S.fixes.push(e);
  S.next=2;
}
function spawnArrival(){
  for(let n=0;n<30;n++){
    const br=Math.random()*360,v=vec(br),x=v[0]*30,y=v[1]*30,f=newFlight();
    if(Math.abs(diff(br,norm(S.arr.hdg)))<30)continue; // keep clear of the departure side
    if(S.planes.some(q=>Math.hypot(q.x-x,q.y-y)<9))continue;
    const high=elevMax(x,y),alt=ceil500(Math.max(AP.elev+rnd([6000,7000,8000]),high+2000));
    const h=norm(br+180+(Math.random()-.5)*30),T=TYPES[f.type],spd=Math.min(T.vmax,rnd([220,250]));
    const p={...f,kind:'arr',x,y,h,th:h,alt,talt:alt,spd,tspd:spd,mode:'hdg',call:true};
    S.planes.push(p);beep(660);
    const emer=S.made===S.sos;if(emer){const e=rnd([['engine failure',260],['fuel emergency',230],['medical emergency',300]]);p.sos=e[0];p.left=e[1];
      log('MAYDAY MAYDAY, '+p.id+', '+e[0]+', request immediate landing.','bad',p.id);beep(1200,.4)}
    else pilot(p,'Approach, '+p.id+', '+TYPES[p.type].name+', '+altText(alt)+', information '+S.atis+', inbound.');
    S.made++;if(!sel())S.sel=p.id;return true;
  }
  return false;
}
function elevMax(x,y){let m=0;for(let t=.3;t<=1;t+=.05)m=Math.max(m,elev(x*t,y*t));return m}
function readyDeparture(){
  const f=newFlight(),ex=rnd(S.exits),p={...f,kind:'dep',state:'hold',exit:ex.id,wait:0,call:true,x:0,y:0,h:S.dep.hdg,th:S.dep.hdg,alt:AP.elev,talt:AP.elev+5000,spd:0,tspd:250,mode:'sid'};
  const n=S.planes.filter(q=>q.state==='hold').length;const e=S.dep,u=vec(e.hdg),side=[-u[1],u[0]];
  p.x=e.at[0]+side[0]*.09-u[0]*n*.05;p.y=e.at[1]+side[1]*.09-u[1]*n*.05;p.h=norm(e.hdg-90);
  S.planes.push(p);S.made++;beep(520);pilot(p,'Tower, '+p.id+', '+TYPES[p.type].name+', holding short runway '+S.dep.id+', ready for departure via '+p.exit+'.');
  if(!sel())S.sel=p.id;
}

// ---------- commands ----------
const AIR={
  hdg(p,h,turn){p.mode='hdg';p.th=norm(h);p.turn=turn||null;p.ils=null;tx_(p,(turn?'turn '+(turn==='L'?'left':'right')+' ':'fly ')+'heading '+hd(h))},
  alt(p,a,exp){p.talt=a;p.exp=!!exp;if(p.mode==='ils'){p.mode='hdg';p.ils=null}tx_(p,(a>p.alt?'climb':'descend')+' and maintain '+altText(a)+(exp?', expedite':''))},
  spd(p,v){const T=TYPES[p.type];const c=Math.max(T.vmin,Math.min(T.vmax,v));p.tspd=c;p.ownSpd=false;if(c!==v){log(p.id+', speed '+v+' knots.');S.replies.push({at:S.t+1.2,id:p.id,t:'Unable, '+p.id+', we can do '+c+' knots.'});return}tx_(p,(v<p.spd?'reduce':'increase')+' speed '+v+' knots')},
  direct(p,id){p.mode='direct';p.fix=id;p.ils=null;p.turn=null;tx_(p,'proceed direct '+id,'Direct '+id)},
  hold(p,id){p.mode='hold';p.fix=id;p.ils=null;p.leg=null;tx_(p,'hold at '+id+', right turns, as published','Hold at '+id)},
  radial(p,id,rad,inb){p.mode='radial';p.fix=id;p.radial=rad;p.inb=inb;p.ils=null;p.turn=null;tx_(p,'intercept the '+hd(rad)+' radial '+(inb?'inbound to ':'outbound from ')+id)},
  ils(p){const e=S.arr,r=rel(p,e),hgt=agl(p);
    let why=r.along<3?'we are too close in':r.along>25?'we are too far out':Math.abs(diff(p.h,e.hdg))>100?'our heading is too far off, give us about '+hd(e.hdg):Math.abs(r.cross)>8?'we are too far from the centreline':hgt>r.along*318+2500?'we are too high for the glide path':null;
    if(why){log(p.id+', cleared ILS approach runway '+e.id+'.');S.replies.push({at:S.t+1.2,id:p.id,t:'Unable, '+why+', '+p.id+'.'});return}
    p.mode='ils';p.ils=e.id;p.turn=null;tx_(p,'cleared ILS approach runway '+e.id,'Cleared ILS '+e.id)},
  land(p){const e=S.arr;if(p.mode!=='ils'){log(p.id+' is not established on the approach.','bad');return}p.landing=true;tx_(p,'wind '+hd(S.wind[0])+' degrees '+S.wind[1]+' knots, runway '+e.id+', cleared to land','Cleared to land '+e.id)},
  around(p){p.mode='hdg';p.ils=null;p.landing=false;p.th=S.arr.hdg;p.talt=ceil500(AP.elev+4000);p.tspd=Math.min(200,TYPES[p.type].vmax);p.call=false;tx_(p,'go around, I say again, go around, climb '+altText(p.talt),'Going around')},
  ident(p){p.ident=S.t+6;tx_(p,'squawk ident','Identing')},
  say(p){log(p.id+', report type, altitude and intentions.');const f=p.kind==='arr'?'inbound for runway '+S.arr.id:'outbound via '+p.exit;S.replies.push({at:S.t+1.2,id:p.id,t:p.id+', '+TYPES[p.type].name+', '+altText(p.alt)+', '+Math.round(p.spd)+' knots, '+f+'.'})},
  lineup(p){p.state='lineup';const e=S.dep;p.x=e.thr[0];p.y=e.thr[1];p.h=p.th=e.hdg;tx_(p,'runway '+e.id+', line up and wait','Line up and wait '+e.id)},
  takeoff(p){
    if(S.runwayBusy>S.t||S.planes.some(q=>q!==p&&q.state==='roll'))return mistake(p.id+': Negative, runway is occupied!');
    if(S.planes.some(q=>q.kind==='arr'&&q.mode==='ils'&&S.dep.id===S.arr.id&&rel(q,S.arr).along<3.5))return mistake('Unsafe: traffic on short final.');
    const last=S.lastDep;if(last){const need={J:{H:40,M:60,L:60},H:{M:40,L:40,H:25}}[last.wake]?.[TYPES[p.type].wake]||20;if(S.t-last.t<need)mistake('Wake turbulence: not enough time behind the '+TYPES[last.type].name+'.')}
    p.x=S.dep.thr[0];p.y=S.dep.thr[1];p.h=p.th=S.dep.hdg;
    p.state='roll';S.lastDep={t:S.t,wake:TYPES[p.type].wake,type:p.type};
    tx_(p,'wind '+hd(S.wind[0])+' at '+S.wind[1]+', runway '+S.dep.id+', cleared for takeoff','Cleared for takeoff '+S.dep.id)},
  abort(p){if(p.spd>110){log(p.id+': Too fast to stop, continuing.','bad',p.id);return}p.state='abort';tx_(p,'stop immediately, I say again, stop immediately','Stopping')},
  resume(p){p.mode='direct';p.fix=p.exit;tx_(p,'resume own navigation, direct '+p.exit,'Own navigation, direct '+p.exit)},
  turnBy(p,d){AIR.hdg(p,Math.round((p.th+d)/10)*10,d<0?'L':'R')},
  present(p){p.mode='hdg';p.ils=null;p.turn=null;p.th=norm(Math.round(p.h/5)*5);tx_(p,'fly present heading','Present heading')},
  orbit(p,dir){p.mode='orbit';p.ils=null;p.turn=null;p.orbit={dir,left:360};tx_(p,'make one '+(dir==='R'?'right':'left')+' hand orbit','One orbit '+(dir==='R'?'right':'left'))},
  level(p){p.talt=Math.round(p.alt/100)*100;tx_(p,'stop '+(p.alt<p.talt?'climb':'climb and descent')+', maintain '+altText(p.talt),'Level at '+altText(p.talt))},
  normal(p){p.tspd=Math.min(TYPES[p.type].vmax,250);tx_(p,'resume normal speed','Normal speed')},
  minspd(p){p.tspd=TYPES[p.type].vmin;tx_(p,'reduce to minimum clean speed','Minimum speed '+p.tspd)},
  apspd(p){p.tspd=TYPES[p.type].vapp+30;tx_(p,'reduce final approach speed','Speed '+p.tspd)},
  visual(p){const r=rel(p,S.arr);if(r.along<1.5||r.along>12||Math.abs(r.cross)>6||agl(p)>3500){log(p.id+', report the airfield in sight.');S.replies.push({at:S.t+1.2,id:p.id,t:'Negative, not from here, '+p.id+'.'});return}p.mode='ils';p.ils=S.arr.id;p.turn=null;tx_(p,'cleared visual approach runway '+S.arr.id,'Cleared visual '+S.arr.id)},
  cancel(p){p.mode='hdg';p.ils=null;p.landing=false;p.asked=false;p.th=norm(Math.round(p.h/10)*10);p.talt=Math.max(p.talt,ceil500(AP.elev+3000));tx_(p,'cancel approach clearance, maintain '+altText(p.talt)+', fly heading '+hd(p.th),'Approach cancelled, heading '+hd(p.th))},
  traffic(p){const o=S.planes.filter(q=>q!==p&&q.state!=='hold').sort((a,b)=>Math.hypot(a.x-p.x,a.y-p.y)-Math.hypot(b.x-p.x,b.y-p.y))[0];
    if(!o){log(p.id+', no known traffic.');return}const clock=Math.round(norm(bearing(o.x-p.x,o.y-p.y)-p.h)/30)||12;
    log(p.id+', traffic '+clock+" o'clock, "+Math.round(Math.hypot(o.x-p.x,o.y-p.y))+' miles, '+TYPES[o.type].name+', '+altText(o.alt)+'.');S.replies.push({at:S.t+1.5,id:p.id,t:'Traffic in sight, '+p.id+'.'})},
  contact(p){
    if(p.kind==='dep'){const ex=fixAt(p.exit),d=Math.hypot(p.x-ex.x,p.y-ex.y),out=Math.hypot(p.x,p.y);
      if(agl(p)<5500||out<13){log(p.id+': Negative, too early for Centre. Climb us and get us further out.','bad',p.id);return}
      const good=d<8||p.mode==='direct'&&p.fix===p.exit;tx_(p,'contact Centre, good day','Over to Centre, good day');
      if(good){S.done++;points(100)}else mistake(p.id+' was not routed via '+p.exit+'.');p.gone=S.t+3;return}
    const r=rel(p,S.arr);if(p.mode!=='ils'||r.along>12){log(p.id+': We are not established yet.','bad',p.id);return}
    p.tower=true;p.landing=true;tx_(p,'contact Tower, good day','Over to Tower, good day');points(30)}
};

function steer(p,gt){
  let want=p.th;
  if(p.mode==='direct'||p.mode==='hold'){const f=fixAt(p.fix),d=Math.hypot(f.x-p.x,f.y-p.y);
    if(p.mode==='direct'){want=bearing(f.x-p.x,f.y-p.y);if(d<.6){p.mode='hdg';p.th=p.h;if(p.kind==='arr')pilot(p,'Passing '+p.fix+', maintaining heading '+hd(p.h)+'.')}}
    else{if(!p.leg){want=bearing(f.x-p.x,f.y-p.y);if(d<.7){p.leg=1;p.axis=p.h;p.timer=0}}
      else if(p.leg===1){want=norm(p.axis+180);p.turn=Math.abs(diff(p.h,want))>5?'R':null;if(!p.turn){p.timer+=gt;if(p.timer>55)p.leg=2}}
      else{want=bearing(f.x-p.x,f.y-p.y);p.turn=Math.abs(diff(p.h,want))>40?'R':null;if(d<.7){p.leg=1;p.timer=0;p.axis=p.h}}}}
  else if(p.mode==='orbit'){const o=p.orbit,step=3*gt;o.left-=step;p.turn=null;want=norm(p.h+(o.dir==='R'?1:-1)*Math.min(90,o.left));if(o.left<=0){p.mode='hdg';p.th=p.h;want=p.h}}
  else if(p.mode==='radial'){const f=fixAt(p.fix),crs=p.inb?norm(p.radial+180):p.radial,u=vec(crs),dx=p.x-f.x,dy=p.y-f.y,off=dx*-u[1]+dy*u[0];
    want=norm(crs-Math.max(-45,Math.min(45,off*35)));
    if(p.inb&&Math.hypot(dx,dy)<.6){p.mode='hdg';p.th=p.h}}
  else if(p.mode==='ils'){const e=S.arr,r=rel(p,e);
    want=Math.abs(r.cross)>1.2?norm(e.hdg+(r.cross>0?30:-30)):norm(e.hdg+Math.max(-35,Math.min(35,r.cross*45))); // positive cross is left of the centreline
    if(Math.abs(r.cross)>1.2&&Math.abs(diff(p.h,e.hdg))>30&&r.along>6)want=p.h;
    const gs=AP.elev+50+Math.max(0,r.along)*318;if(Math.abs(r.cross)<1&&p.alt>gs-100)p.talt=Math.min(p.talt,gs);
    const T=TYPES[p.type];if(r.along<5)p.tspd=T.vapp;else if(r.along<10)p.tspd=Math.min(p.tspd,Math.max(T.vmin,170))}
  p.want=want;
  let turn=diff(p.h,want);if(p.turn&&Math.abs(turn)>4){if(p.turn==='R'&&turn<0)turn+=360;if(p.turn==='L'&&turn>0)turn-=360}else p.turn=null;
  p.h=norm(p.h+Math.sign(turn)*Math.min(Math.abs(turn),3*gt));
}
function airStep(dt){
  const gt=dt*AIR_RATE,pos=S.pos;
  S.next-=dt;
  if(S.next<=0&&S.made<S.total){
    const live=S.planes.length;
    if(live<S.max){if(pos==='app')S.next=spawnArrival()?S.gap:3;else{readyDeparture();S.next=S.gap*.8}}else S.next=4;
  }
  for(const p of [...S.planes]){
    const T=TYPES[p.type];
    if(p.gone){if(S.t>p.gone){remove(p);continue}}
    if(p.kind==='dep'){
      if(p.state==='hold'||p.state==='lineup'){p.wait+=dt;if(p.wait>110&&!p.moan){p.moan=true;pilot(p,'Tower, '+p.id+', we have been waiting some time.',true);S.errors++}continue}
      if(p.state==='abort'){p.spd-=5*gt;if(p.spd<=0){S.runwayBusy=S.t+10;remove(p);log(p.id+' is vacating after the rejected takeoff.');continue}}
      if(p.state==='roll'){p.spd+=4*gt;if(p.spd>=T.vapp+10){p.state='air';S.runwayBusy=S.t+4;p.talt=ceil500(AP.elev+5000);p.call=false;S.replies.push({at:S.t+6,id:p.id,t:'Departure, '+p.id+', passing '+altText(AP.elev+1200)+' climbing '+altText(p.talt)+'.'})}}
      if(p.state!=='air'){const v=vec(p.h),m=p.spd/3600*gt;p.x+=v[0]*m;p.y+=v[1]*m;continue}
      if(p.mode==='sid'){p.th=S.dep.hdg;if(agl(p)>2000){p.mode='hdg'}}
    }
    if(p.sos&&!p.late){p.left-=dt;if(p.left<=0){p.late=true;mistake(p.id+': We cannot wait any longer!',2)}}
    steer(p,gt);
    const target=p.kind==='dep'&&p.alt<AP.elev+1500?Math.min(p.tspd,T.vapp+30):p.alt<10000?Math.min(p.tspd,T.vmax,250):Math.min(p.tspd,T.vmax);
    p.spd+=Math.sign(target-p.spd)*Math.min(Math.abs(target-p.spd),1.8*gt);
    const rate=p.mode==='ils'?Math.max(800,p.spd*5.6):p.talt>p.alt?T.climb*(p.exp?1.4:1):p.exp?3000:1800;
    const dz=p.talt-p.alt;p.alt+=Math.sign(dz)*Math.min(Math.abs(dz),rate/60*gt);
    const v=vec(p.h),m=p.spd/3600*gt,wv=vec(S.wind[0]+180),w=p.mode==='ils'||p.mode==='radial'?0:S.wind[1]/3600*gt*.5;
    p.x+=v[0]*m+wv[0]*w;p.y+=v[1]*m+wv[1]*w;
    if(p.mode==='ils'){const r=rel(p,S.arr);
      if(!p.tower&&!p.landing&&r.along<4&&!p.asked){p.asked=true;p.call=true;pilot(p,p.id+', four miles, request landing clearance.')}
      if(r.along<.9&&!p.short){p.short=true;
        const why=!p.landing?'no landing clearance':S.runwayBusy>S.t?'runway occupied':Math.abs(r.cross)>.3||agl(p)>700?'unstable approach':null;
        if(why){p.mode='hdg';p.ils=null;p.landing=false;p.short=false;p.asked=false;p.th=S.arr.hdg;p.talt=ceil500(AP.elev+4000);p.tspd=200;mistake(p.id+': Going around, '+why+'.');continue}}
      if(r.along<=0){remove(p);S.done++;points(p.sos&&!p.late?300:100);S.runwayBusy=S.t+14;log(p.id+' has landed and vacated runway '+S.arr.id+'.');beep(1040,.2);continue}
    }
    const d=Math.hypot(p.x,p.y);
    if(d>40){remove(p);if(p.kind==='dep'){mistake(p.id+' left your airspace without a handoff.')}else mistake(p.id+' has left your airspace and is diverting.',2);continue}
    // terrain
    const h=elev(p.x,p.y),clear=p.alt-h,exempt=p.mode==='ils'||d<5||p.kind==='dep'&&d<8&&p.talt>p.alt;
    if(!exempt&&h>AP.elev+200){
      if(clear<50)return finish(p.id+' flew into high ground at '+altText(p.alt)+'.');
      if(clear<900&&!p.terr)log('TERRAIN ALERT, '+p.id+', check altitude immediately!','bad');
      p.terr=clear<900}
    else p.terr=false;
    p.tick=(p.tick||0)-dt;if(p.tick<=0){p.tick=1.4;(p.trail=p.trail||[]).push([p.x,p.y]);if(p.trail.length>7)p.trail.shift()}
  }
  // separation
  const near=new Set(),fly=S.planes.filter(p=>!p.gone&&agl(p)>800);
  for(let i=0;i<fly.length;i++)for(let j=i+1;j<fly.length;j++){
    const a=fly[i],b=fly[j],d=Math.hypot(a.x-b.x,a.y-b.y),v=Math.abs(a.alt-b.alt),key=[a.id,b.id].sort().join();
    if(d<.12&&v<200)return finish(a.id+' and '+b.id+' collided.');
    let need=3;
    if(a.mode==='ils'&&b.mode==='ils'){const ra=rel(a,S.arr).along,rb=rel(b,S.arr).along;need=Math.max(2.5,wakeGap(TYPES[(ra<rb?a:b).type].wake,TYPES[(ra<rb?b:a).type].wake))}
    if(d<need-.1&&v<950){near.add(a.id);near.add(b.id);if(!S.warned[key]){S.warned[key]=1;mistake('CONFLICT ALERT: '+a.id+' and '+b.id+(need>3?' (wake turbulence, need '+need+' miles)':' (need 3 miles or 1000 feet)')+'.')}}
    else if(d>need+.3||v>=1000)delete S.warned[key];
  }
  S.near=near;S.alarm-=dt;if(near.size&&S.alarm<=0){beep(990,.07);setTimeout(()=>beep(740,.07),110);S.alarm=1}
}
function remove(p){S.planes=S.planes.filter(q=>q!==p);if(S.sel===p.id)S.sel=S.planes[0]?.id||null}

function airDraw(){
  const e=S.pos==='app'?S.arr:S.dep;
  if(S.pos==='app'){
    g.strokeStyle='#4be39b';g.lineWidth=1;g.setLineDash([4,5]);path([e.thr,fin(e,15)]);g.stroke();g.setLineDash([]);
    if(K<80)for(let d=2;d<=14;d+=2){const c=fin(e,d),v=vec(e.hdg+90),s=d%4?.18:.35;path([[c[0]-v[0]*s,c[1]-v[1]*s],[c[0]+v[0]*s,c[1]+v[1]*s]]);g.stroke()}
  }
  g.font='10px ui-monospace,Menlo,monospace';
  const me=sel();
  for(const f of S.fixes){const x=px(f.x),y=py(f.y),hot=me&&(me.exit===f.id||me.fix===f.id&&me.mode!=='hdg');g.strokeStyle=g.fillStyle=hot?'#7cc8ff':'#5d8a98';g.lineWidth=hot?2:1;
    g.beginPath();for(let i=0;i<6;i++)g.lineTo(x+Math.cos(i*Math.PI/3)*(hot?8:5),y+Math.sin(i*Math.PI/3)*(hot?8:5));g.closePath();g.stroke();g.fillRect(x-1,y-1,2,2);g.fillText(f.id,x+7,y-5)}
  if(me&&me.mode==='radial'){const f=fixAt(me.fix),v=vec(me.radial);g.strokeStyle='#7cc8ff88';path([[f.x,f.y],[f.x+v[0]*30,f.y+v[1]*30]]);g.stroke()}
  g.lineWidth=1;
  for(const p of S.planes){
    g.fillStyle='rgba(220,245,240,.4)';for(const t of p.trail||[])g.fillRect(px(t[0])-1.5,py(t[1])-1.5,3,3);
    const x=px(p.x),y=py(p.y),on=p.id===S.sel,bad=S.near?.has(p.id)||p.terr||p.sos&&!p.late&&Date.now()%800<400;
    const col=bad?'#ff5d5d':p.gone?'#6d8890':p.mode==='ils'?'#4be39b':on?'#ffffff':p.kind==='dep'?'#7cc8ff':'#ffb547';
    const r=drawPlane(p.type,x,y,p.h,col);
    if(p.spd>60){const v=vec(p.h),m=p.spd/60;g.strokeStyle=col;g.globalAlpha=.45;g.setLineDash([2,4]);path([[p.x,p.y],[p.x+v[0]*m,p.y+v[1]*m]]);g.stroke();g.setLineDash([]);g.globalAlpha=1}
    if(on){g.strokeStyle='#fff';g.beginPath();g.arc(x,y,r+7,0,7);g.stroke()}
    if(S.near?.has(p.id)){g.strokeStyle='#ff5d5d';g.beginPath();g.arc(x,y,1.5*K,0,7);g.stroke()}
    if(p.ident>S.t){g.strokeStyle=col;g.beginPath();g.arc(x,y,r+12+Date.now()%600/60,0,7);g.stroke()}
    if((p.state==='hold'||p.state==='lineup')&&!on)continue;
    const lx=x>W-105?x-r-92:x+r+4,ly=y<34?y+22:y-10;g.font='10px ui-monospace,Menlo,monospace';g.shadowColor='#000';g.shadowBlur=3;g.fillStyle=col;
    g.fillText(p.id,lx,ly);g.fillText(altShort(p.alt)+(p.talt>p.alt+100?'↑':p.talt<p.alt-100?'↓':' ')+(Math.abs(p.talt-p.alt)>100?altShort(p.talt):'')+' '+Math.round(p.spd),lx,ly+11);
    g.fillText(p.type+' '+TYPES[p.type].wake+(p.kind==='dep'?' '+p.exit:'')+(p.sos?' MAYDAY':''),lx,ly+22);g.shadowBlur=0;
  }
}
