"use strict";
const cv=$('radar'),g=cv.getContext('2d');
let W=300,H=400,K=10,K0=10,C=[0,0],layer='Radar';
const px=x=>W/2+(x-C[0])*K, py=y=>H/2+(y-C[1])*K;
const SAT=(z,x,y)=>`https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless-2020_3857/default/g/${z}/${y}/${x}.jpg`;
const BASE=(z,x,y)=>`https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/Landsat_WELD_CorrectedReflectance_TrueColor_Global_Annual/default/2000-12-01/GoogleMapsCompatible_Level12/${z}/${y}/${x}.jpg`;
const DEM=(z,x,y)=>`https://s3.amazonaws.com/elevation-tiles-prod/terrarium/${z}/${x}/${y}.png`;
// open national aerial photography: far sharper than satellite, and allowed to be saved. max = deepest zoom
const WM=(layer,z,x,y)=>`SERVICE=WMTS&REQUEST=GetTile&VERSION=1.0.0&LAYER=${layer}&TILEMATRIXSET=${layer.startsWith('OI')?'GoogleMapsCompatible':'PM'}&TILEMATRIX=${z}&TILEROW=${y}&TILECOL=${x}&FORMAT=image/jpeg`;
const HI={
 US:{max:16,by:'USGS',url:(z,x,y)=>`https://basemap.nationalmap.gov/arcgis/rest/services/USGSImageryOnly/MapServer/tile/${z}/${y}/${x}`},
 FR:{max:18,by:'IGN France',url:(z,x,y)=>'https://data.geopf.fr/wmts?STYLE=normal&'+WM('ORTHOIMAGERY.ORTHOPHOTOS',z,x,y)},
 NL:{max:18,by:'PDOK (CC BY 4.0)',url:(z,x,y)=>`https://service.pdok.nl/hwh/luchtfotorgb/wmts/v1_0/Actueel_orthoHR/EPSG:3857/${z}/${x}/${y}.jpeg`},
 CH:{max:18,by:'swisstopo',url:(z,x,y)=>`https://wmts.geo.admin.ch/1.0.0/ch.swisstopo.swissimage/default/current/3857/${z}/${x}/${y}.jpeg`},
 AT:{max:18,by:'basemap.at',url:(z,x,y)=>`https://mapsneu.wien.gv.at/basemap/bmaporthofoto30cm/normal/google3857/${z}/${y}/${x}.jpeg`},
 JP:{max:18,by:'GSI Japan',url:(z,x,y)=>`https://cyberjapandata.gsi.go.jp/xyz/seamlessphoto/${z}/${x}/${y}.jpg`},
 ES:{max:18,by:'PNOA, IGN Spain (CC BY 4.0)',url:(z,x,y)=>'https://www.ign.es/wmts/pnoa-ma?STYLE=default&'+WM('OI.OrthoimageCoverage',z,x,y)}
};
const tx=(lon,z)=>(lon+180)/360*2**z, ty=(lat,z)=>{const r=lat*Math.PI/180;return(1-Math.log(Math.tan(r)+1/Math.cos(r))/Math.PI)/2*2**z};
const tlon=(x,z)=>x/2**z*360-180, tlat=(y,z)=>Math.atan(Math.sinh(Math.PI*(1-2*y/2**z)))*180/Math.PI;
const nmx=lon=>(lon-AP.lon)*60*AP.k, nmy=lat=>-(lat-AP.lat)*60;
const lonAt=x=>AP.lon+x/60/AP.k, latAt=y=>AP.lat-y/60;

// ---------- saving an airport for offline play ----------
const STORE='tower-v1', osmKey=icao=>'osm/'+icao+'.json';
function tilesFor(a){
  const out=[],k=Math.cos(a.lat*Math.PI/180);
  const add=(f,z,r)=>{const lo=r/60/k,la=r/60;for(let X=Math.floor(tx(a.lon-lo,z));X<=tx(a.lon+lo,z);X++)for(let Y=Math.floor(ty(a.lat+la,z));Y<=ty(a.lat-la,z);Y++)out.push(f(z,X,Y))};
  add(DEM,10,42);add(BASE,8,45);add(BASE,9,45);add(BASE,10,45);add(BASE,11,30);add(BASE,12,6);
  const h=HI[a.cc];
  if(h){const la=[],ln=[];for(const r of a.rw){la.push(r[2],r[4]);ln.push(r[3],r[5])}
    for(let z=13;z<=16;z++)for(let X=Math.floor(tx(Math.min(...ln)-.012/k,z));X<=tx(Math.max(...ln)+.012/k,z);X++)for(let Y=Math.floor(ty(Math.max(...la)+.012,z));Y<=ty(Math.min(...la)-.012,z);Y++)out.push(h.url(z,X,Y))}
  return out;
}
// join the pieces of a multi-part outline end to end
function stitch(parts){const out=[],same=(a,b)=>a[0]===b[0]&&a[1]===b[1];
  while(parts.length){let ring=parts.shift().slice(),found=true;
    while(found&&!same(ring[0],ring[ring.length-1])){found=false;for(let i=0;i<parts.length;i++){const p=parts[i],end=ring[ring.length-1];if(same(p[0],end))ring=ring.concat(p.slice(1));else if(same(p[p.length-1],end))ring=ring.concat(p.slice().reverse().slice(1));else continue;parts.splice(i,1);found=true;break}}
    out.push(ring)}
  return out}
async function fetchOSM(a){
  const la=[],lo=[];for(const r of a.rw){la.push(r[2],r[4]);lo.push(r[3],r[5])}
  const box=[Math.min(...la)-.018,Math.min(...lo)-.028,Math.max(...la)+.018,Math.max(...lo)+.028].map(v=>v.toFixed(4)).join(',');
  const mid=[Math.min(...la)-.002,Math.min(...lo)-.003,Math.max(...la)+.002,Math.max(...lo)+.003].map(v=>v.toFixed(4)).join(',');
  const q=`[out:json][timeout:60];way["aeroway"="aerodrome"]["icao"="${a.icao}"];map_to_area->.f;rel["aeroway"="aerodrome"]["icao"="${a.icao}"];map_to_area->.g;(nwr["aeroway"](${box});way["building"~"terminal|hangar"](${box});way["building"](area.f);way["building"](area.g);${MAJOR.has(a.icao)?'nwr["building"](area.f);nwr["building"](area.g);nwr["building:part"](area.f);nwr["building:part"](area.g);nwr["building"]('+mid+')(if:length()>100);nwr["building:part"]('+mid+');':''}nwr["man_made"="tower"]["tower:type"~"control|air_traffic"](${box}););out tags geom;`;
  let err;
  for(const host of['https://overpass-api.de/api/interpreter','https://overpass.kumi.systems/api/interpreter']){
    try{const r=await fetch(host,{method:'POST',body:new URLSearchParams({data:q})});if(!r.ok)throw new Error(r.status);
      const j=await r.json();const el=j.elements.map(e=>{const t=e.tags||{},k=t.man_made==='tower'?'control_tower':t.aeroway||(t.building==='terminal'?'terminal':t.building==='hangar'?'hangar':t.building?'building':t['building:part']&&t['building:part']!=='no'?'part':'other');
        const extra=MAJOR.has(a.icao)&&(t.building||t['building:part']||t.aeroway==='terminal')?{t:shapeTags(t)}:{};
        const ll=g=>g.map(p=>[p.lat,p.lon]);
        const rings=e.geometry?[ll(e.geometry)]:e.lat!==undefined?[[[e.lat,e.lon]]]:stitch((e.members||[]).filter(m=>m.role==='outer'&&m.geometry).map(m=>ll(m.geometry)));
        return rings.map(p=>({k,ref:t.ref||t.name||'',p,...extra}))}).flat().filter(e=>e.p.length&&e.k!=='other');
      if(el.length)return el;throw new Error('empty')}catch(e){err=e}
  }
  throw err;
}
async function download(a,progress){
  navigator.storage?.persist?.();
  const c=await caches.open(STORE),all=tilesFor(a);let done=0,failed=0,next=0;
  const worker=async()=>{while(next<all.length){const u=all[next++];
    for(let tryNo=0;tryNo<3;tryNo++){try{if(!await c.match(u)){const r=await fetch(u,{mode:'cors'});if(!r.ok)throw 0;await c.put(u,r)}break}catch(e){if(tryNo===2)failed++}}
    progress('Maps '+(++done)+' of '+all.length)}};
  await Promise.all(Array.from({length:6},worker));
  progress('Aircraft models...');
  try{await saveModels(c)}catch(e){failed++}
  progress('Runway and taxiway detail...');
  let ground=true;
  try{await saveOSM(a)}catch(e){ground=!!await c.match(osmKey(a.icao))}
  return{failed,ground,total:all.length};
}
const OSMV=5;
// aircraft models and their textures, kept for offline use
async function saveModels(c){
  for(const id of MODEL_IDS){const u='models/'+id+'.bin'+MODEL_V;let r=await c.match(u);if(!r){r=await fetch(u);if(!r.ok)throw new Error(r.status);await c.put(u,r.clone())}
    const b=await r.clone().arrayBuffer(),n=new DataView(b).getUint32(0,true);
    for(const g of JSON.parse(new TextDecoder().decode(new Uint8Array(b,4,n))).groups){if(g.tex&&!await c.match('models/'+g.tex+MODEL_V)){const t=await fetch('models/'+g.tex+MODEL_V);if(t.ok)await c.put('models/'+g.tex+MODEL_V,t)}}}
}
async function saveOSM(a){const el=await fetchOSM(a);await(await caches.open(STORE)).put(osmKey(a.icao),new Response(JSON.stringify(el)));opts.osm={...opts.osm,[a.icao]:OSMV};saveOpts()}
// airports saved by an older version, or whose building data failed, get it again when online
async function freshOSM(a){const old=await loadOSM(a.icao);if((old&&opts.osm?.[a.icao]===OSMV)||!navigator.onLine)return old;
  try{await Promise.race([saveOSM(a),new Promise((_,no)=>setTimeout(()=>no(new Error('slow')),25000))])}catch(e){return old}
  return loadOSM(a.icao)}
async function loadOSM(icao){try{const r=await(await caches.open(STORE)).match(osmKey(icao));return r?await r.json():null}catch(e){return null}}
async function forget(a){const c=await caches.open(STORE);await c.delete(osmKey(a.icao));
  const others=new Set(DB.filter(b=>b!==a&&opts.saved?.[b.icao]).flatMap(tilesFor));
  for(const u of tilesFor(a))if(!others.has(u))await c.delete(u)}

// ---------- imagery and terrain ----------
const cache=new Map();
function tile(url){let i=cache.get(url);if(!i){i=new Image();i.crossOrigin='anonymous';i.src=url;cache.set(url,i);if(cache.size>350)cache.delete(cache.keys().next().value)}return i.complete&&i.naturalWidth?i:null}
function drawSat(){
  const want=Math.round(Math.log2(K*360*60*AP.k*(devicePixelRatio||1)/256/1.5)),z=Math.max(8,Math.min(17,want));
  const x0=lonAt(C[0]-W/2/K),x1=lonAt(C[0]+W/2/K),y0=latAt(C[1]-H/2/K),y1=latAt(C[1]+H/2/K);
  const paint=(url,n)=>{if((tx(x1,n)-tx(x0,n))*(ty(y1,n)-ty(y0,n))>60)return;for(let X=Math.floor(tx(x0,n));X<=tx(x1,n);X++)for(let Y=Math.floor(ty(y0,n));Y<=ty(y1,n);Y++){
    const i=tile(url(n,X,Y));if(!i)continue;const l=px(nmx(tlon(X,n))),t=py(nmy(tlat(Y,n)));
    g.drawImage(i,l,t,px(nmx(tlon(X+1,n)))-l+.6,py(nmy(tlat(Y+1,n)))-t+.6)}};
  if(z>10)paint(BASE,10);paint(BASE,Math.min(z,11));if(z>11)paint(BASE,12);
  if(navigator.onLine)paint(SAT,Math.min(z,14));
  const h=HI[AP.cc];
  if(h&&z>=13){if(z>16)paint(h.url,16);paint(h.url,Math.min(z,h.max))}
}
const GR=.25,GS=336;let hgrid=null;   // heights in feet, quarter mile squares, 42 nm each way
function terrain(){
  if(hgrid&&hgrid.icao===AP.icao)return hgrid;
  const G=hgrid={icao:AP.icao,ft:new Float32Array(GS*GS),ready:false,img:null},a=AP,z=10,got={},jobs=[],lo=x=>a.lon+x/60/a.k,la=y=>a.lat-y/60,m=-GS*GR/2;
  for(let X=Math.floor(tx(lo(m),z));X<=tx(lo(-m),z);X++)for(let Y=Math.floor(ty(la(m),z));Y<=ty(la(-m),z);Y++)
    jobs.push(new Promise(ok=>{const i=new Image();i.crossOrigin='anonymous';i.onload=()=>{const o=document.createElement('canvas');o.width=o.height=256;const q=o.getContext('2d',{willReadFrequently:true});q.drawImage(i,0,0);got[X+','+Y]=q.getImageData(0,0,256,256).data;ok()};i.onerror=ok;i.src=DEM(z,X,Y)}));
  Promise.all(jobs).then(()=>{
    for(let j=0;j<GS;j++)for(let i=0;i<GS;i++){const fx=tx(lo(m+i*GR),z),fy=ty(la(m+j*GR),z),X=Math.floor(fx),Y=Math.floor(fy),d=got[X+','+Y];if(!d)continue;
      const o=(((fy-Y)*256|0)*256+((fx-X)*256|0))*4;G.ft[j*GS+i]=(d[o]*256+d[o+1]+d[o+2]/256-32768)*3.28084}
    G.ready=Object.keys(got).length>0;
  });
  return G;
}
function elev(x,y){const G=terrain(),i=Math.round(x/GR+GS/2),j=Math.round(y/GR+GS/2);return G.ready&&i>=0&&j>=0&&i<GS&&j<GS?Math.max(0,G.ft[j*GS+i]):0}
function drawHeight(){
  const G=terrain();if(!G.ready)return;const p=sel(),alt=p&&p.alt>AP.elev+200?Math.round(p.alt/100)*100:null;
  if(!G.img||G.alt!==alt){G.alt=alt;G.img=G.img||document.createElement('canvas');G.img.width=G.img.height=GS;const q=G.img.getContext('2d'),d=q.createImageData(GS,GS);
    const bands=[[1,[11,52,80]],[300,[30,70,50]],[1000,[62,104,58]],[2000,[128,128,66]],[3500,[142,104,62]],[6000,[128,82,66]],[9e9,[190,180,170]]];
    for(let n=0;n<GS*GS;n++){const f=G.ft[n],c=alt!==null&&f>1&&f>alt-1000?(f>=alt?[220,40,40]:[235,170,40]):bands.find(b=>f<b[0])[1];d.data.set([c[0],c[1],c[2],255],n*4)}
    q.putImageData(d,0,0)}
  g.drawImage(G.img,px(-GS*GR/2-GR/2),py(-GS*GR/2-GR/2),GS*GR*K,GS*GR*K);
}

// ---------- airport drawing ----------
const path=l=>{g.beginPath();l.forEach((p,i)=>i?g.lineTo(px(p[0]),py(p[1])):g.moveTo(px(p[0]),py(p[1])))};
const M=1/1852; // metres to nautical miles
function label(t,x,y,fill,bg){const w=g.measureText(t).width;g.fillStyle=bg;g.fillRect(x-w/2-2,y-7,w+4,13);g.fillStyle=fill;g.fillText(t,x-w/2,y+3.5)}
const onScreen=p=>{const x=px(p[0]),y=py(p[1]);return x>-60&&x<W+60&&y>-60&&y<H+60};
function drawAirport(){
  const F=AP.field,close=K>90,satv=layer==='Satellite';
  g.lineJoin='round';g.lineCap='butt';
  if(F&&close){
    for(const a of F.areas){if(a.k==='part')continue;path(a.p);g.fillStyle=a.k==='apron'?(satv?'#8f969955':'#27383f'):a.k==='terminal'?(satv?'#e8d5a066':'#5b6f86'):'#3d4a55';g.fill()}
    for(const t of F.taxi){path(t.p);g.strokeStyle=satv?'#55606688':'#44565d';g.lineWidth=Math.max(2,23*M*K);g.lineCap='round';g.stroke();g.strokeStyle='#e4c33b';g.lineWidth=1;g.stroke();g.lineCap='butt'}
  }
  for(const r of AP.runways){
    path([r.le,r.he]);g.strokeStyle=close?'#1b2226':'#dcf5f0';g.lineWidth=Math.max(2.2,r.w*K);g.stroke();
    if(!close)continue;
    g.strokeStyle='#e9eef0';g.lineWidth=Math.max(.6,.9*M*K);g.setLineDash([30*M*K,20*M*K]);path([r.ends[0].thr,r.ends[1].thr]);g.stroke();g.setLineDash([]);
    for(const e of r.ends){
      const u=vec(e.hdg),n=[-u[1],u[0]],q=(d,s)=>[e.thr[0]+u[0]*d*M+n[0]*s*M,e.thr[1]+u[1]*d*M+n[1]*s*M],hw=r.w/M/2;
      g.lineWidth=Math.max(1,1.8*M*K);for(let s=-hw+4;s<=hw-4;s+=3.6){if(Math.abs(s)<3)continue;path([q(6,s),q(36,s)]);g.stroke()}
      for(const s of[-9,9]){g.lineWidth=Math.max(1,6*M*K);path([q(300,s),q(350,s)]);g.stroke()}
      g.save();const c=q(62,0);g.translate(px(c[0]),py(c[1]));g.rotate(e.hdg*Math.PI/180);g.fillStyle='#e9eef0';g.font='bold '+Math.max(8,18*M*K)+'px system-ui';g.textAlign='center';g.textBaseline='middle';g.fillText(e.id,0,0);g.restore();
    }
  }
  if(F&&close){
    g.font='bold 9px ui-monospace,Menlo,monospace';
    for(const h of F.holds){if(!onScreen(h))continue;g.fillStyle='#ff9e3b';g.fillRect(px(h[0])-2,py(h[1])-2,4,4)}
    if(K>250){const seen=[];for(const t of F.taxi){if(!t.ref)continue;const p=t.p[t.p.length>>1];if(!onScreen(p)||seen.some(s=>s.r===t.ref&&dist(s.p,p)<130/K))continue;seen.push({r:t.ref,p});label(t.ref,px(p[0]),py(p[1]),'#ffd94a','#000c')}}
    if(K>700){g.font='8px ui-monospace,Menlo,monospace';for(const s of F.stands)if(s.ref&&onScreen(s.p))label(s.ref,px(s.p[0]),py(s.p[1]),'#bfe8ff','#0008')}
    if(K>250){g.font='10px system-ui';for(const a of F.areas)if(a.k==='terminal'&&a.ref){const c=a.p.reduce((s,p)=>[s[0]+p[0]/a.p.length,s[1]+p[1]/a.p.length],[0,0]);if(onScreen(c))label(a.ref,px(c[0]),py(c[1]),'#fff','#0007')}}
  }
  g.lineWidth=1;
}
function drawBackground(){
  g.clearRect(0,0,W,H);
  if(layer==='Satellite')drawSat();else if(layer==='Height')drawHeight();
  else{g.strokeStyle='#2f6f80';g.lineWidth=1.2;const k=AP.k;
    for(const l of AP.coast){path(l);g.stroke()}}
  g.lineWidth=1;g.strokeStyle='rgba(115,160,166,.18)';if(K<60)for(let r=5;r<=40;r+=5){g.beginPath();g.arc(px(0),py(0),r*K,0,7);g.stroke()}
}

// ---------- aircraft icons, nose up, wingspan = 2 units ----------
const SHAPES={
 light:{f:.09,len:.72,wing:[[.0,-.2],[1,-.14],[1,.06],[0,.08]],tail:.34,prop:[0]},
 bizjet:{f:.11,len:1.05,wing:[[0,-.15],[1,.35],[1,.47],[0,.2]],tail:.4,eng:[[.24,.5]]},
 turboprop:{f:.11,len:1,wing:[[0,-.2],[1,-.1],[1,.05],[0,.08]],tail:.42,prop:[.36]},
 regional:{f:.11,len:1.18,wing:[[0,-.18],[1,.3],[1,.43],[0,.22]],tail:.4,eng:[[.24,.55]]},
 narrow:{f:.11,len:1.08,wing:[[0,-.28],[1,.26],[1,.4],[0,.14]],tail:.42,eng:[[.34,-.1]]},
 wide:{f:.14,len:1.08,wing:[[0,-.32],[1,.34],[.98,.46],[0,.16]],tail:.44,eng:[[.36,-.1]]},
 quad:{f:.14,len:1.1,wing:[[0,-.34],[1,.42],[.98,.55],[0,.14]],tail:.44,eng:[[.28,-.16],[.56,.04]]},
 super:{f:.17,len:.98,wing:[[0,-.36],[1,.38],[.98,.52],[0,.24]],tail:.46,eng:[[.3,-.18],[.56,.02]]}
};
function drawPlane(type,x,y,h,col){
  const T=TYPES[type],s=SHAPES[T.cat];
  const base={light:8,bizjet:9,turboprop:10,regional:10,narrow:11,wide:13,quad:14,super:15}[T.cat];
  const r=Math.max(K<200?base:6,T.span/2*M*K);
  g.save();g.translate(x,y);g.rotate(h*Math.PI/180);g.scale(r,r);g.fillStyle=col;g.strokeStyle='#000a';g.lineWidth=1.2/r;
  const poly=pts=>{g.beginPath();pts.forEach((p,i)=>i?g.lineTo(p[0],p[1]):g.moveTo(p[0],p[1]));g.closePath();g.stroke();g.fill()};
  const half=s.len,f=s.f,[w0,w1,w2,w3]=s.wing;
  const shape=fn=>{g.beginPath();fn();g.closePath();g.stroke();g.fill()};
  // swept wings with rounded tips
  for(const d of[-1,1])shape(()=>{g.moveTo(0,w0[1]);g.lineTo(d*w1[0]*.96,w1[1]-.02);g.quadraticCurveTo(d*1.03,w1[1],d*w2[0],w2[1]);g.quadraticCurveTo(d*.45,(w2[1]+w3[1])/2-.03,0,w3[1])});
  for(const d of[-1,1])shape(()=>{g.moveTo(0,half-.34);g.lineTo(d*s.tail,half-.03);g.lineTo(d*s.tail,half+.07);g.lineTo(0,half-.07)});
  for(const [ex,ey] of s.eng||[])for(const d of[-1,1])shape(()=>g.ellipse(d*ex,ey,.075,.17,0,0,7));
  for(const ex of s.prop||[])for(const d of ex?[-1,1]:[1]){const cy=ex?-.3:-half;if(ex)shape(()=>g.ellipse(d*ex,-.1,.07,.22,0,0,7));g.fillRect(d*ex-.28,cy-.035,.56,.045)}
  shape(()=>{g.moveTo(0,-half);g.bezierCurveTo(f*.75,-half,f,-half+.18,f,-half+.34);g.lineTo(f,half-.42);g.quadraticCurveTo(f*.6,half-.05,0,half+.02);g.quadraticCurveTo(-f*.6,half-.05,-f,half-.42);g.lineTo(-f,-half+.34);g.bezierCurveTo(-f,-half+.18,-f*.75,-half,0,-half)});
  if(r>9){g.fillStyle='#0a1a22';g.beginPath();g.ellipse(0,-half+.19,f*.62,.05,0,0,7);g.fill()}
  g.restore();
  return r;
}
