"use strict";
const GND_RATE=3, NEAR=45*M;
// turn the OpenStreetMap elements into drawable layers and a taxi network
function buildField(el){
  if(!el)return null;
  const P=p=>AP.P(p[0],p[1]),F={taxi:[],areas:[],stands:[],holds:[],nodes:[],adj:[]},index=new Map();
  const node=q=>{const k=q[0].toFixed(7)+','+q[1].toFixed(7);let i=index.get(k);if(i===undefined){i=F.nodes.length;index.set(k,i);F.nodes.push(AP.P(q[0],q[1]));F.adj.push([])}return i};
  const onRunway=pt=>AP.runways.findIndex(r=>{const u=[(r.he[0]-r.le[0])/r.len,(r.he[1]-r.le[1])/r.len],dx=pt[0]-r.le[0],dy=pt[1]-r.le[1],a=dx*u[0]+dy*u[1];return a>-20*M&&a<r.len+20*M&&Math.abs(dy*u[0]-dx*u[1])<Math.max(r.w/2,22*M)+8*M});
  for(const e of el){
    if(e.k==='taxiway'||e.k==='taxilane'||e.k==='runway'){
      if(e.k!=='runway')F.taxi.push({ref:e.ref,lane:e.k==='taxilane',p:e.p.map(P)});
      for(let i=1;i<e.p.length;i++){const a=node(e.p[i-1]),b=node(e.p[i]),d=dist(F.nodes[a],F.nodes[b]),ref=e.k==='runway'?'':e.ref,rw=e.k==='runway';
        F.adj[a].push({to:b,d,ref,rw});F.adj[b].push({to:a,d,ref,rw})}
    }else if(e.k==='apron'||e.k==='terminal'||e.k==='hangar'||e.k==='building'||e.k==='part'){if(e.p.length>2)F.areas.push({k:e.k,ref:e.k==='terminal'?e.ref:'',p:e.p.map(P),t:e.t})}
    else if(e.k==='parking_position'||e.k==='gate')F.stands.push({ref:e.ref,gate:e.k==='gate',p:P(e.p[e.p.length-1]),pts:e.p.map(P)});
    else if(e.k==='holding_position'&&e.p.length===1)F.holds.push(P(e.p[0]));
  }
  const tw=el.find(e=>e.k==='control_tower'||e.k==='tower');if(tw)F.tower=P(tw.p[0]);
  F.rwOf=F.nodes.map(onRunway);
  // keep only the biggest connected piece of the network
  const seen=new Int32Array(F.nodes.length).fill(-1);let best=-1,bestN=0;
  for(let s=0,c=0;s<F.nodes.length;s++){if(seen[s]>=0)continue;let n=0;const st=[s];seen[s]=c;while(st.length){const u=st.pop();n++;for(const e of F.adj[u])if(seen[e.to]<0){seen[e.to]=c;st.push(e.to)}}if(n>bestN){bestN=n;best=c}c++}
  F.main=[];for(let i=0;i<F.nodes.length;i++)if(seen[i]===best)F.main.push(i);
  const nearest=(p,off)=>{let b=-1,bd=9;for(const i of F.main){if(off&&F.rwOf[i]>=0)continue;const d=dist(F.nodes[i],p);if(d<bd){bd=d;b=i}}return[b,bd]};
  F.nearest=nearest;
  // a stand must be off the taxiways. Lead-in lines can be drawn either way round, so take the end farthest from them
  const segDist=(p,a,b)=>{const dx=b[0]-a[0],dy=b[1]-a[1],t=Math.max(0,Math.min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dy)/(dx*dx+dy*dy||1)));return Math.hypot(p[0]-a[0]-dx*t,p[1]-a[1]-dy*t)};
  const clearance=p=>{let m=9;for(const t of F.taxi){const need=t.lane?18*M:38*M;for(let i=1;i<t.p.length;i++)m=Math.min(m,segDist(p,t.p[i-1],t.p[i])-need)}return m};
  const usable=list=>{const out=[];for(const s of list){const ends=[s.pts[0],s.pts[s.pts.length-1]].map(p=>({p,c:clearance(p)})).sort((a,b)=>b.c-a.c)[0];
    if(ends.c<0)continue;const[n,d]=nearest(ends.p,true);if(n>=0&&d<150*M&&!out.some(q=>dist(q.p,ends.p)<45*M))out.push({ref:s.ref||String(out.length+1),p:ends.p,n})}return out};
  F.parks=usable(F.stands.filter(s=>!s.gate));if(F.parks.length<6)F.parks=usable(F.stands);
  // airline stands are by terminals or out on open aprons; private aircraft park by the hangars, away from terminals
  const near=(p,kind,d)=>F.areas.some(a=>a.k===kind&&a.p.some((q,i)=>{const r=a.p[(i+1)%a.p.length],dx=r[0]-q[0],dy=r[1]-q[1],t=Math.max(0,Math.min(1,((p[0]-q[0])*dx+(p[1]-q[1])*dy)/(dx*dx+dy*dy||1)));return Math.hypot(p[0]-q[0]-dx*t,p[1]-q[1]-dy*t)<d*M}));
  const gates=F.stands.filter(s=>s.gate);
  for(const s of F.parks){const atGate=near(s.p,'terminal',220)||gates.some(q=>dist(q.p,s.p)<90*M);s.cls=atGate?'airline':near(s.p,'hangar',250)?'ga':'remote'}
  if(!F.parks.some(s=>s.cls==='ga')&&F.parks.some(s=>s.cls==='airline'))for(const s of F.parks)if(s.cls==='remote'&&near(s.p,'hangar',500))s.cls='ga';
  return F;
}
const suits=(s,type)=>isGA(type)?s.cls==='ga':s.cls!=='ga';
function route(from,to,avoid){
  const F=AP.field,D=new Map([[from,0]]),prev=new Map(),open=[[0,from]];
  while(open.length){
    let m=0;for(let i=1;i<open.length;i++)if(open[i][0]<open[m][0])m=i;const[d,u]=open.splice(m,1)[0];
    if(u===to)break;if(d>D.get(u))continue;
    const back=prev.get(u);
    for(const e of F.adj[u]){
      let cost=e.d*(e.rw?6:F.rwOf[e.to]>=0?1.3:1);
      if(back){const a=F.nodes[back.u],b=F.nodes[u],c=F.nodes[e.to],t=Math.abs(diff(bearing(b[0]-a[0],b[1]-a[1]),bearing(c[0]-b[0],c[1]-b[1])));if(t>120)cost+=.6}
      if(avoid&&avoid.has(e.to))cost+=3;
      const nd=d+cost;if(nd<(D.get(e.to)??1e9)){D.set(e.to,nd);prev.set(e.to,{u,ref:e.ref,rw:e.rw});open.push([nd,e.to])}
    }
  }
  if(from!==to&&!prev.has(to))return null;
  const path=[{n:to,ref:''}];let u=to;while(u!==from){const s=prev.get(u);path.unshift({n:s.u,ref:s.ref});path[1].ref=s.ref;u=s.u}
  return path;
}
const via=path=>{const out=[];for(const s of path)if(s.ref&&out[out.length-1]!==s.ref)out.push(s.ref);return out.slice(0,5)};
// give a plane a route; it will hold short of every runway it has to enter
function setRoute(p,path,finalLineup){
  const F=AP.field,pts=path.map(s=>F.nodes[s.n]),stops=[];
  for(let i=1;i<path.length;i++){const r=F.rwOf[path[i].n],was=F.rwOf[path[i-1].n];
    if(r>=0&&was!==r){let j=i-1;while(j>0&&dist(pts[j],pts[i])<70*M)j--;
      // stop 70 m back from where the runway begins
      const a=pts[j],b=pts[i],len=dist(a,b)||1,f=Math.max(0,1-70*M/len),q=[a[0]+(b[0]-a[0])*f,a[1]+(b[1]-a[1])*f];
      if(!stops.some(s=>s.rw===r))stops.push({idx:j+1,q,rw:r})}}
  for(let k=stops.length-1;k>=0;k--){pts.splice(stops[k].idx,0,stops[k].q)}
  stops.forEach((s,k)=>s.idx+=k);
  p.pts=pts;p.i=0;p.stops=stops;p.node=path[path.length-1].n;p.path=path;p.moving=true;p.held=false;p.lined=finalLineup;
}
function gndStart(){
  const F=AP.field,e=S.dep,r=AP.runways.find(r=>r.ends.includes(e));
  // departure holding point: taxiway node beside the takeoff threshold
  const onIt=F.main.filter(i=>F.rwOf[i]===AP.runways.indexOf(r));
  onIt.sort((a,b)=>dist(F.nodes[a],e.at)-dist(F.nodes[b],e.at));
  const entry=onIt.find(i=>F.adj[i].some(x=>!x.rw&&F.rwOf[x.to]<0||!x.rw))??onIt[0]??F.nearest(e.at)[0];
  S.entry=entry;S.next=2;S.rwNext=25;S.rwUse={};
  const free=F.parks.slice().sort(()=>Math.random()-.5);
  S.parked=free.slice(0,Math.min(10,free.length>>2)).map(s=>({p:s.p,ref:s.ref,n:s.n,type:rnd(s.cls==='ga'?(HUBS.includes(AP.icao)?['C56X','GLF6']:['C172','PC12','C56X']):SHORT),h:Math.random()*360}));
}
const busyStand=ref=>S.planes.some(p=>p.stand===ref)||S.parked.some(p=>p.ref===ref);
function freeStand(type){const c=AP.field.parks.filter(s=>suits(s,type)&&!busyStand(s.ref));return c.length?rnd(c):null}
// a flight together with a stand that suits it; if there is no private apron, it becomes an airline flight
function flightAndStand(){for(let n=0;n<30;n++){const f=newFlight();if(TYPES[f.type].wake==='J'&&AP.longest<1.6)f.type='A320';const s=freeStand(f.type);if(s)return[f,s]}return[null,null]}
function spawnGroundDep(){
  const[f,s]=flightAndStand();if(!s)return;
  const a=AP.field.adj[s.n][0],n=a?AP.field.nodes[a.to]:s.p;
  const p={...f,kind:'dep',stage:'gate',stand:s.ref,x:s.p[0],y:s.p[1],node:s.n,h:bearing(s.p[0]-n[0],s.p[1]-n[1])||0,spd:0,call:true,wait:0};
  S.planes.push(p);S.made++;beep(520);pilot(p,'Ground, '+p.id+', stand '+s.ref+', request pushback and start, information '+S.atis+'.');if(!sel())S.sel=p.id;
}
function spawnGroundArr(){
  const F=AP.field,r=AP.runways.find(r=>r.ends.includes(S.arr)),ri=AP.runways.indexOf(r),e=S.arr;
  const exits=F.main.filter(i=>F.rwOf[i]===ri&&F.adj[i].some(a=>F.rwOf[a.to]<0)&&dist(F.nodes[i],e.thr)>Math.min(.6,r.len*.4));
  if(!exits.length)return;exits.sort((a,b)=>dist(F.nodes[a],e.thr)-dist(F.nodes[b],e.thr));
  const x=exits[Math.min(exits.length-1,Math.random()*3|0)];
  // walk away from the runway until clear of it
  let u=x,prev=-1,run=0;const trail=[x];
  for(let k=0;k<30&&run<160*M;k++){const n=F.adj[u].find(a=>a.to!==prev&&!a.rw&&(F.rwOf[a.to]<0||k<2));if(!n)break;if(F.rwOf[n.to]<0)run+=n.d;prev=u;u=n.to;trail.push(u)}
  const[f,park]=flightAndStand();if(!park)return;
  const p={...f,kind:'arr',stage:'landing',x:e.thr[0],y:e.thr[1],h:e.hdg,spd:135,pts:[e.thr,...trail.map(i=>F.nodes[i])],i:0,stops:[],node:u,moving:true,rw:ri};
  S.planes.push(p);S.made++;S.rwUse[ri]=S.t+22;log('Tower traffic: '+p.id+' landing runway '+e.id+'.');
}
const GND={
  push(p){p.stage='push';const F=AP.field;p.pts=[[p.x,p.y],F.nodes[p.node]];p.i=0;p.stops=[];p.moving=true;p.call=false;tx_(p,'pushback and start approved','Pushback and start approved')},
  taxi(p,through){
    let path;
    if(through!==undefined){const F=AP.field,c=F.main.filter(i=>F.adj[i].some(a=>a.ref===through)).sort((a,b)=>dist(F.nodes[a],[p.x,p.y])+dist(F.nodes[a],F.nodes[goalOf(p)])-dist(F.nodes[b],[p.x,p.y])-dist(F.nodes[b],F.nodes[goalOf(p)]))[0];
      const a=c===undefined?null:route(p.node,c),b=a&&route(c,goalOf(p));if(b)path=a.slice(0,-1).concat(b)}
    else path=route(p.node,goalOf(p));
    if(!path){log('No taxi route found for '+p.id+'.','bad');return}
    if(p.i<(p.pts?.length||0)&&p.moving)p.node=p.node;
    setRoute(p,path,false);p.pts.unshift([p.x,p.y]);for(const s of p.stops)s.idx++;p.stage='taxi';p.call=false;p.give=null;
    const to=p.kind==='dep'?'holding point runway '+S.dep.id:'stand '+p.stand,v=via(path).join(', ');
    tx_(p,'taxi to '+to+(v?' via '+v:''),'Taxi '+to+(v?' via '+v:''))},
  stand(p,ref){const s=AP.field.parks.find(s=>s.ref===ref);p.stand=ref;p.goal=s.n;p.spot=s.p;GND.taxi(p)},
  expedite(p){p.pace=p.pace===1.4?1:1.4;tx_(p,p.pace>1?'expedite taxi':'taxi normal speed',p.pace>1?'Expediting':'Normal speed')},
  slow(p){p.pace=p.pace===.55?1:.55;tx_(p,p.pace<1?'slow your taxi':'taxi normal speed',p.pace<1?'Slowing down':'Normal speed')},
  report(p){log(p.id+', say position.');const n=p.pts?.[p.i];const way=AP.field.taxi.find(t=>t.ref&&t.p.some(q=>dist(q,[p.x,p.y])<80*M));S.replies.push({at:S.t+1.2,id:p.id,t:p.id+', '+(way?'on '+way.ref:p.stage==='gate'?'at stand '+p.stand:'on the taxiway')+', '+(p.spd>1?Math.round(p.spd)+' knots':'stationary')+'.'})},
  hold(p){p.held=true;tx_(p,'hold position','Holding position')},
  cont(p){p.held=false;p.give=null;p.call=false;tx_(p,'continue taxi','Continuing')},
  cross(p){const s=p.stops.find(s=>!s.ok);if(!s)return;s.ok=true;p.held=false;p.call=false;p.moving=true;p.stage='taxi';const r=AP.runways[s.rw],name=r.ends[0].id+'/'+r.ends[1].id;
    if((S.rwUse[s.rw]||0)>S.t)mistake('RUNWAY INCURSION: '+p.id+' cleared across runway '+name+' with traffic using it!',2);
    tx_(p,'cross runway '+name,'Crossing '+name)},
  give(p,other){p.give=other;tx_(p,'give way to the '+TYPES[S.planes.find(q=>q.id===other).type].name+', then continue','Giving way')},
  tower(p){p.stage='tower';p.call=false;S.done++;points(120);tx_(p,'contact Tower, good day','Tower, good day');p.gone=S.t+12},
  back(p){const F=AP.field,ahead=new Set((p.path||[]).slice(0,12).map(s=>s.n));const path=route(p.node,goalOf(p),ahead);if(path){setRoute(p,path);p.pts.unshift([p.x,p.y]);for(const s of p.stops)s.idx++;p.blocked=0;const v=via(path).join(', ');tx_(p,'amendment, taxi via '+(v||'the alternative route'),'Via '+(v||'the new route'))}}
};
const goalOf=p=>p.kind==='dep'?S.entry:p.goal;
function gndStep(dt){
  const gt=dt*GND_RATE;S.next-=dt;S.rwNext-=dt;
  if(S.next<=0){S.next=S.gap*.8;if(S.made<S.total&&S.planes.filter(p=>!p.gone).length<S.max)Math.random()<.45?spawnGroundArr():spawnGroundDep();else S.next=4}
  // the Tower keeps using the runways, so crossings have to be timed
  if(S.rwNext<=0){S.rwNext=28+Math.random()*30;const ri=AP.runways.findIndex(r=>r.ends.includes(S.dep));
    if(!S.planes.some(p=>AP.field.rwOf[p.node]===ri&&!p.gone&&p.stage!=='landing')){S.rwUse[ri]=S.t+14;S.roll={t:S.t,e:S.dep,type:rnd(SHORT)};log('Tower traffic: departure rolling on runway '+S.dep.id+'.')}}
  for(const p of [...S.planes]){
    if(p.gone){if(S.t>p.gone){remove(p);continue}}
    if(p.stage==='gate'||p.stage==='ready'){p.wait+=dt;if(p.wait>100&&!p.moan){p.moan=true;S.errors++;pilot(p,p.id+', still waiting.',true)}}
    if(!p.moving||p.held){p.spd=0;continue}
    let want=p.stage==='landing'?(AP.field.rwOf[p.node]>=0||p.i<1?135:18):p.stage==='push'?4:p.stage==='tower'?15:17;
    if(p.stage==='landing')want=p.i<1?Math.max(30,135-dist([p.x,p.y],S.arr.thr)/Math.max(.2,dist(p.pts[1],S.arr.thr))*105):18;
    // pilots stop for traffic right in front of them, and for anyone they were told to give way to
    if(p.stage!=='landing'&&p.stage!=='push'){
      const reach=(TYPES[p.type].len*.9+35)*M;let block=false;
      for(const q of S.planes){if(q===p||q.gone||q.stage==='landing')continue;const d=Math.hypot(q.x-p.x,q.y-p.y);
        if(d<reach&&Math.abs(diff(p.h,bearing(q.x-p.x,q.y-p.y)))<40&&(q.stage!=='gate'))block=true;
        if(p.give===q.id){if(d<220*M)block=true;else if(d>260*M)p.give=null}}
      if(p.give&&!S.planes.some(q=>q.id===p.give))p.give=null;
      if(block){p.spd=0;p.blocked=(p.blocked||0)+dt;if(p.blocked>14&&!p.call){p.call=true;pilot(p,p.id+', we are stuck behind traffic. Request instructions.',true)}continue}
      p.blocked=0;
    }
    if(p.stage==='taxi'&&p.pace)want*=p.pace;
    p.spd+=Math.sign(want-p.spd)*Math.min(Math.abs(want-p.spd),(p.stage==='landing'?12:5)*gt);
    let move=p.spd/3600*gt;
    while(move>0&&p.i<p.pts.length){
      const stop=p.stops.find(s=>s.idx===p.i&&!s.ok),t=p.pts[p.i],d=dist([p.x,p.y],t);
      if(d>move){p.h=p.stage==='push'?bearing(p.x-t[0],p.y-t[1]):turnTo(p.h,bearing(t[0]-p.x,t[1]-p.y),40*gt);p.x+=(t[0]-p.x)/d*move;p.y+=(t[1]-p.y)/d*move;move=0}
      else{p.x=t[0];p.y=t[1];move-=d;
        if(stop){p.moving=false;p.spd=0;p.call=true;const r=AP.runways[stop.rw],name=r.ends[0].id+'/'+r.ends[1].id;
          const last=p.kind==='dep'&&p.stops[p.stops.length-1]===stop&&r.ends.includes(S.dep);
          if(last){p.stage='ready';p.wait=0;pilot(p,p.id+', holding point runway '+S.dep.id+', ready.')}else{p.stage='short';pilot(p,p.id+', holding short runway '+name+', request cross.')}
          break}
        p.i++}
    }
    if(p.stage==='short'&&p.moving)p.stage='taxi';
    if(p.i>=p.pts.length){p.moving=false;p.spd=0;
      if(p.stage==='push'){p.stage='pushed';p.call=true;pilot(p,p.id+', pushback complete, request taxi.')}
      else if(p.stage==='landing'){p.stage='vacated';p.call=true;const s=freeStand(p.type);if(s){p.stand=s.ref;p.goal=s.n;p.spot=s.p}pilot(p,'Ground, '+p.id+', runway '+S.arr.id+' vacated, request taxi.')}
      else if(p.stage==='taxi'&&p.kind==='arr'){if(dist([p.x,p.y],p.spot)>1*M){p.pts.push(p.spot);p.moving=true}else{S.done++;points(120);pilot(p,p.id+', on stand '+p.stand+'. Thank you, good day.');S.parked.push({p:p.spot,ref:p.stand,type:p.type,h:p.h,n:p.node});remove(p)}}
      else if(p.stage==='taxi'){p.stage='ready';p.call=true;pilot(p,p.id+', holding point runway '+S.dep.id+', ready.')}
    }
    // keep track of the nearest junction for re-routing
    if(p.path&&p.moving){let b=p.node,bd=9;for(const s of p.path){const d=dist(AP.field.nodes[s.n],[p.x,p.y]);if(d<bd){bd=d;b=s.n}}p.node=b}
  }
  const live=S.planes.filter(p=>!p.gone&&p.stage!=='gate');
  for(let i=0;i<live.length;i++)for(let j=i+1;j<live.length;j++){const a=live[i],b=live[j],d=Math.hypot(a.x-b.x,a.y-b.y);
    if(a.stage==='landing'||b.stage==='landing')continue;
    if(d<14*M&&(a.spd>0||b.spd>0))return finish(a.id+' and '+b.id+' collided on the ground.')}
}
const turnTo=(h,w,max)=>{const d=diff(h,w);return norm(h+Math.sign(d)*Math.min(Math.abs(d),max))};
function gndDraw(){
  const me=sel();
  if(me&&me.moving!==undefined&&me.pts&&me.i<me.pts.length){g.strokeStyle='#4be39bcc';g.lineWidth=Math.max(2.5,6*M*K);g.lineJoin='round';path([[me.x,me.y],...me.pts.slice(me.i)]);g.stroke();
    for(const s of me.stops)if(!s.ok){g.fillStyle='#ff5d5d';g.beginPath();g.arc(px(s.q[0]),py(s.q[1]),5,0,7);g.fill()}g.lineWidth=1}
  if(K>160)for(const s of S.parked)drawPlane(s.type,px(s.p[0]),py(s.p[1]),s.h,'#5c6d75');
  if(S.roll){const d=(S.t-S.roll.t)*GND_RATE,m=(d*d*.12)*M*8,u=vec(S.roll.e.hdg);if(d<30)drawPlane(S.roll.type,px(S.roll.e.thr[0]+u[0]*m),py(S.roll.e.thr[1]+u[1]*m),S.roll.e.hdg,'#9fb8c0');else S.roll=null}
  for(const p of S.planes){const x=px(p.x),y=py(p.y),on=p.id===S.sel;
    const col=p.blocked>14?'#ff5d5d':p.gone?'#6d8890':on?'#ffffff':p.kind==='dep'?'#7cc8ff':'#ffb547';
    const r=drawPlane(p.type,x,y,p.h,col);
    if(on){g.strokeStyle='#fff';g.beginPath();g.arc(x,y,r+6,0,7);g.stroke()}
    if(p.call&&Date.now()%900<550){g.fillStyle='#4be39b';g.beginPath();g.arc(x+r,y-r,4,0,7);g.fill()}
    if(K>200||on){g.font='10px ui-monospace,Menlo,monospace';label(p.id,x,y+r+10,col,'#000a')}
  }
}
