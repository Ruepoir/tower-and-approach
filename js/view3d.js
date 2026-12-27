"use strict";
// ---------- the 3D view. Scene units are metres: x east, z south, y up ----------
const NM=1852, FT=.3048;
let mode3d=false, V=null;
const CAMS=['orbit','tower','chase','runway','cockpit'];
const CAM_NAMES={orbit:'Orbit',tower:'Tower',chase:'Chase',runway:'Runway',cockpit:'Cockpit'};
const cam={mode:'orbit',yaw:0,pitch:.55,dist:2600,fov:55,target:null};
const gy=()=>AP.elev*FT;
function towerPos(){
  const F=AP.field;if(F?.tower)return F.tower;
  const r=AP.runways[0],mid=[(r.le[0]+r.he[0])/2,(r.le[1]+r.he[1])/2];
  const terms=(F?.areas||[]).filter(a=>a.k==='terminal').map(a=>a.p.reduce((s,p)=>[s[0]+p[0]/a.p.length,s[1]+p[1]/a.p.length],[0,0]));
  if(terms.length){terms.sort((a,b)=>dist(a,mid)-dist(b,mid));return[terms[0][0]*.8+mid[0]*.2,terms[0][1]*.8+mid[1]*.2]}
  const u=vec(r.ends[0].hdg+90);return[mid[0]+u[0]*.25,mid[1]+u[1]*.25];
}
function canvasTex(w,h,paint){const c=document.createElement('canvas');c.width=w;c.height=h;paint(c.getContext('2d'),c);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;return t}
// imagery for a square of the world, half size in nautical miles; sharpens as tiles arrive
function imagery(half,z,size,sources){
  const tex=canvasTex(size,size,q=>{q.fillStyle='#3d5a3a';q.fillRect(0,0,size,size)}),q=tex.image.getContext('2d'),k=size/(2*half);
  const x0=lonAt(-half),x1=lonAt(half),y0=latAt(-half),y1=latAt(half),layers=sources.map(([url,n])=>{const list=[];for(let X=Math.floor(tx(x0,n));X<=tx(x1,n);X++)for(let Y=Math.floor(ty(y0,n));Y<=ty(y1,n);Y++)list.push({url:url(n,X,Y),x:(nmx(tlon(X,n))+half)*k,y:(nmy(tlat(Y,n))+half)*k,w:(nmx(tlon(X+1,n))-nmx(tlon(X,n)))*k,h:(nmy(tlat(Y+1,n))-nmy(tlat(Y,n)))*k});return list});
  let pending=0;const redraw=()=>{if(pending)return;pending=setTimeout(()=>{pending=0;for(const l of layers)for(const t of l)if(t.img)q.drawImage(t.img,t.x,t.y,t.w+1,t.h+1);tex.needsUpdate=true},300)};
  for(const l of layers)for(const t of l){const i=new Image();i.crossOrigin='anonymous';i.onload=()=>{t.img=i;redraw()};i.src=t.url}
  return tex;
}
function ribbon(pts,width,y,color){
  const pos=[],idx=[];
  for(let i=1;i<pts.length;i++){const a=pts[i-1],b=pts[i],dx=b[0]-a[0],dy=b[1]-a[1],l=Math.hypot(dx,dy)||1,nx=-dy/l*width/2/NM,ny=dx/l*width/2/NM,ex=dx/l*width*.3/NM,ey=dy/l*width*.3/NM,n=pos.length/3;
    for(const[px_,py_]of[[a[0]-ex+nx,a[1]-ey+ny],[a[0]-ex-nx,a[1]-ey-ny],[b[0]+ex+nx,b[1]+ey+ny],[b[0]+ex-nx,b[1]+ey-ny]])pos.push(px_*NM,y,py_*NM);
    idx.push(n,n+2,n+1,n+1,n+2,n+3)}
  const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));geo.setIndex(idx);
  return new THREE.Mesh(geo,new THREE.MeshBasicMaterial({color,side:THREE.DoubleSide}));
}
function flat(pts,y,color){const s=new THREE.Shape(pts.map(p=>new THREE.Vector2(p[0]*NM,p[1]*NM))),geo=new THREE.ShapeGeometry(s);geo.rotateX(Math.PI/2);geo.translate(0,y,0);return new THREE.Mesh(geo,new THREE.MeshBasicMaterial({color,side:THREE.DoubleSide}))}
function block(pts,height,color){const s=new THREE.Shape(pts.map(p=>new THREE.Vector2(p[0]*NM,p[1]*NM))),geo=new THREE.ExtrudeGeometry(s,{depth:height,bevelEnabled:false});geo.rotateX(Math.PI/2);geo.translate(0,gy()+height,0);return new THREE.Mesh(geo,new THREE.MeshPhongMaterial({color,side:THREE.DoubleSide,flatShading:true}))}
function buildWorld(){
  const scene=new THREE.Scene(),sky=0x9cc4e8;scene.background=new THREE.Color(sky);scene.fog=new THREE.Fog(sky,25000,110000);
  scene.add(new THREE.HemisphereLight(0xdfeeff,0x55604a,1.9));const sun=new THREE.DirectionalLight(0xfff1d8,1.6);sun.position.set(.4,1,.3);scene.add(sun);
  // terrain, flattened under the airfield
  const half=GS*GR/2,N=230,geo=new THREE.PlaneGeometry(half*2*NM,half*2*NM,N,N);geo.rotateX(-Math.PI/2);
  const pos=geo.attributes.position,ready=terrain().ready;
  for(let i=0;i<pos.count;i++){const x=pos.getX(i)/NM,y=pos.getZ(i)/NM,d=Math.hypot(x,y),f=Math.max(0,Math.min(1,(d-2.2)/1.5));
    const h=ready?elev(Math.max(-half+.3,Math.min(half-.3,x)),Math.max(-half+.3,Math.min(half-.3,y)))*FT:gy();
    pos.setY(i,gy()+(h-gy())*f-.8)}
  geo.computeVertexNormals();
  const far=[[BASE,10]];if(navigator.onLine)far.push([SAT,11]);
  scene.add(new THREE.Mesh(geo,new THREE.MeshLambertMaterial({map:imagery(half,10,2048,far)})));
  // sharper square round the airfield
  const h=HI[AP.cc],near=[[BASE,12]];if(navigator.onLine)near.push([SAT,14]);if(h)near.push([h.url,15]);
  const patch=new THREE.Mesh(new THREE.PlaneGeometry(4.2*NM,4.2*NM),new THREE.MeshLambertMaterial({map:imagery(2.1,14,2048,near)}));patch.rotation.x=-Math.PI/2;patch.position.y=gy()-.5;scene.add(patch);
  const F=AP.field,y=gy();
  if(F){
    const blocks=new THREE.Group();scene.add(blocks);
    for(const a of F.areas)if(a.k==='apron')scene.add(flat(a.p,y-.2,0x8b9296));
    if(MAJOR.has(AP.icao)&&opts.detail!==false)detailedBuildings(blocks,F.areas,AP.icao,y);
    else for(const a of F.areas)if(a.k!=='apron'&&a.k!=='part')building(blocks,a.p,a.k,y);
    // walkways to the gates
    const terms=F.areas.filter(a=>a.k==='terminal');
    for(const k of F.parks){if(k.cls!=='airline')continue;let best=null,bd=110*M;
      for(const a of terms)for(let i=0;i<a.p.length;i++){const q=a.p[i],r=a.p[(i+1)%a.p.length],dx=r[0]-q[0],dy=r[1]-q[1],t=Math.max(0,Math.min(1,((k.p[0]-q[0])*dx+(k.p[1]-q[1])*dy)/(dx*dx+dy*dy||1))),c=[q[0]+dx*t,q[1]+dy*t],d=dist(c,k.p);if(d<bd){bd=d;best=c}}
      if(best){const f=1-Math.min(.6,16*M/(bd||1));jetBridge(blocks,best,[best[0]+(k.p[0]-best[0])*f,best[1]+(k.p[1]-best[1])*f],y)}}
    for(const t of F.taxi){scene.add(ribbon(t.p,23,y,0x5f666b));scene.add(ribbon(t.p,.7,y+.15,0xf2c531))}
    for(const s of F.stands)if(s.pts.length>1)scene.add(ribbon(s.pts,.5,y+.18,0xf2c531));
  }
  const lights=[];
  for(const r of AP.runways){
    const w=r.w*NM,o=y+.3;scene.add(ribbon([r.le,r.he],w,o,0x2b3033));
    const u=vec(r.ends[0].hdg),n=[-u[1],u[0]],at=(e,d,s)=>[e.thr[0]+vec(e.hdg)[0]*d/NM-vec(e.hdg)[1]*s/NM,e.thr[1]+vec(e.hdg)[1]*d/NM+vec(e.hdg)[0]*s/NM];
    for(let d=90;d<r.len*NM-90;d+=50)scene.add(ribbon([[r.le[0]+u[0]*d/NM,r.le[1]+u[1]*d/NM],[r.le[0]+u[0]*(d+28)/NM,r.le[1]+u[1]*(d+28)/NM]],.9,o+.12,0xf4f4f4));
    for(const e of r.ends){
      for(let s=-w/2+4;s<=w/2-4;s+=3.6)if(Math.abs(s)>3)scene.add(ribbon([at(e,8,s),at(e,36,s)],1.8,o+.14,0xf4f4f4));
      for(const s of[-9,9])scene.add(ribbon([at(e,300,s),at(e,350,s)],6,o+.14,0xf4f4f4));
      const tex=canvasTex(256,256,q=>{q.fillStyle='#f4f4f4';q.font='bold 120px system-ui';q.textAlign='center';q.textBaseline='middle';q.fillText(e.id,128,128)});
      const num=new THREE.Mesh(new THREE.PlaneGeometry(38,38),new THREE.MeshBasicMaterial({map:tex,transparent:true,depthWrite:false}));num.rotation.order='YXZ';num.rotation.y=-e.hdg*Math.PI/180;num.rotation.x=-Math.PI/2;const c=at(e,65,0);num.position.set(c[0]*NM,o+.3,c[1]*NM);scene.add(num);
      for(let d=60;d<=600;d+=60){const c=at(e,-d,0);lights.push(c[0]*NM,y+1.2,c[1]*NM)} // approach lights
    }
    for(let d=0;d<=r.len*NM;d+=60)for(const s of[-w/2,w/2]){const p=[r.le[0]+u[0]*d/NM+n[0]*s/NM,r.le[1]+u[1]*d/NM+n[1]*s/NM];lights.push(p[0]*NM,y+.8,p[1]*NM)}
  }
  const lg=new THREE.BufferGeometry();lg.setAttribute('position',new THREE.Float32BufferAttribute(lights,3));scene.add(new THREE.Points(lg,new THREE.PointsMaterial({color:0xfff3b0,size:3,sizeAttenuation:false})));
  const t=towerPos(),tw=MAJOR.has(AP.icao)?landmarkTower(AP.icao):controlTower();V.eye=tw.userData.eye||84;tw.position.set(t[0]*NM,y,t[1]*NM);scene.add(tw);
  const marks=[{name:'TOWER',pos:new THREE.Vector3(t[0]*NM,y+V.eye+20,t[1]*NM)}];
  const r0=AP.runways[0],u0=vec(r0.ends[0].hdg),rd=radarHead();rd.position.set((r0.le[0]+r0.he[0])/2*NM-u0[1]*480,y,(r0.le[1]+r0.he[1])/2*NM+u0[0]*480);scene.add(rd);scene.userData.dish=rd.userData.dish;
  for(const r of AP.runways)for(const e of r.ends)runwayKit(scene,e,r.ends.find(o=>o!==e).thr,y);
  const stations=[];
  for(const f of AP.fixes){if(!/VOR|NDB|TACAN|DME/i.test(f.type)||Math.hypot(f.x,f.y)>half-1)continue;
    const ndb=/^NDB$/i.test(f.type),o=vorStation(ndb),gh=Math.hypot(f.x,f.y)<3?y:ready?elev(f.x,f.y)*FT:y;o.position.set(f.x*NM,gh,f.y*NM);scene.add(o);stations.push(o);
    marks.push({name:f.id+' '+f.type,pos:new THREE.Vector3(f.x*NM,gh+40,f.y*NM),o})}
  scene.userData.marks=marks;scene.userData.stations=stations;
  // glide path and fixes
  if(S.pos==='app'){const e=S.arr,p=[];for(let d=0;d<=30;d+=.5){const c=fin(e,d);p.push(new THREE.Vector3(c[0]*NM,y+(50+d*318)*FT,c[1]*NM))}
    scene.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(p),new THREE.LineBasicMaterial({color:0x4be39b})))}
  return scene;
}
function init3d(){
  const canvas=$('view3d'),renderer=new THREE.WebGLRenderer({canvas,antialias:true,logarithmicDepthBuffer:true});
  renderer.setPixelRatio(Math.min(2,devicePixelRatio||1));
  V={renderer,camera:new THREE.PerspectiveCamera(55,1,3,250000),planes:new Map(),scene:null,built:null};
}
function enter3d(on){
  if(on&&!V){try{init3d()}catch(e){V=null;log('This device could not start the 3D view.','bad');return}}
  mode3d=on;$('view3d').hidden=!on;$('labels').hidden=!on;cv.style.visibility=on?'hidden':'visible';
  $('b3d').textContent=on?'2D':'3D';$('cambtn').hidden=!on;$('layer').hidden=on;
  if(on){cam.mode=S.pos==='gnd'?'orbit':'chase';cam.dist=S.pos==='gnd'?300:400;cam.pitch=S.pos==='gnd'?.62:.25;cam.yaw=0;cam.fov=55;$('cambtn').textContent=CAM_NAMES[cam.mode]}
}
function nextCam(){cam.mode=CAMS[(CAMS.indexOf(cam.mode)+1)%CAMS.length];cam.yaw=0;cam.fov=cam.mode==='cockpit'?70:55;const g=S.pos==='gnd';cam.pitch=cam.mode==='chase'?(g?.6:.2):.55;cam.dist=cam.mode==='chase'?(g?260:400):g?1200:2600;$('cambtn').textContent=CAM_NAMES[cam.mode]}
function reset3d(){cam.target=null;if(!V)return;V.marks=null;V.scene=null;V.built=null;V.planes.clear();$('labels').replaceChildren()}
function planeList(){
  const list=S.planes.map(p=>({key:p.id,id:p.id,type:p.type,x:p.x,y:p.y,h:p.h,alt:S.pos==='gnd'?AP.elev:Math.max(AP.elev,p.alt),spd:p.spd,p}));
  if(S.pos==='gnd'){for(const s of S.parked)list.push({key:'park'+s.ref,id:'',type:s.type,x:s.p[0],y:s.p[1],h:s.h,alt:AP.elev,spd:0});
    if(S.roll){const d=(S.t-S.roll.t)*GND_RATE,m=d*d*.96*M,u=vec(S.roll.e.hdg);list.push({key:'roll',id:'',type:S.roll.type,x:S.roll.e.thr[0]+u[0]*m,y:S.roll.e.thr[1]+u[1]*m,h:S.roll.e.hdg,alt:AP.elev+Math.max(0,d-17)*90,spd:150})}}
  return list;
}
function draw3d(){
  if(!V||!S)return;
  if(V.built!==S||!V.scene){reset3d();V.scene=buildWorld();V.built=S;V.ready=terrain().ready}
  else if(!V.ready&&terrain().ready){V.built=null;return}
  const r=V.renderer,c=V.camera,el=$('view3d'),w=el.clientWidth,h=el.clientHeight;if(!w)return;
  if(el.width!==Math.floor(w*r.getPixelRatio())||el.height!==Math.floor(h*r.getPixelRatio())){r.setSize(w,h,false);c.aspect=w/h}
  const list=planeList(),seen=new Set();
  for(const q of list){
    seen.add(q.key);let o=V.planes.get(q.key);
    // swap the stand-in for the real model once it has loaded
    if(o&&!o.mesh.userData.real){const real=modelPlane(q.type);if(real){V.scene.remove(o.mesh);o.mesh=real;V.scene.add(real)}}
    if(!o){o={mesh:modelPlane(q.type)||buildPlane(q.type,q.id||q.key),label:null,prev:q.alt,pitch:0,h:q.h,bank:0};V.scene.add(o.mesh);V.planes.set(q.key,o);
      if(q.id){o.label=document.createElement('button');o.label.onclick=()=>select(q.id);$('labels').append(o.label)}}
    o.q=q;
    const climb=(q.alt-o.prev)*FT,moved=q.spd*.5144*.05;o.prev=q.alt;
    o.pitch+=((climb>.01?.09:climb<-.01?-.035:0)-o.pitch)*.05;
    const turn=diff(o.h,q.h);o.h=q.h;o.bank+=((S.pos==='gnd'||q.alt<AP.elev+50?0:Math.max(-.45,Math.min(.45,turn*2)))-o.bank)*.06;
    const m=o.mesh;m.position.set(q.x*NM,q.alt*FT,q.y*NM);m.rotation.set(o.pitch,-q.h*Math.PI/180,-o.bank,'YXZ');
    m.userData.gear.visible=q.alt<AP.elev+2000;m.userData.beacon.visible=S.t%1<.15||q.spd===0;
    const off=q.key?.toString().startsWith('park')||q.p?.stage==='gate';
    if(!off)for(const p of m.userData.props)p.rotation.z+=q.spd>1?.45:.3;
  }
  for(const[k,o]of V.planes)if(!seen.has(k)){V.scene.remove(o.mesh);o.label?.remove();V.planes.delete(k)}
  // ---- camera ----
  const p=sel(),o=p&&V.planes.get(p.id),focus=o?o.mesh.position:new THREE.Vector3(0,gy(),0),hdg=(p?p.h:S.arr.hdg)*Math.PI/180;
  c.up.set(0,1,0);
  if(cam.mode==='tower'||cam.mode==='runway'){
    let eye;if(cam.mode==='tower'){const t=towerPos();eye=new THREE.Vector3(t[0]*NM,gy()+V.eye,t[1]*NM)}
    else{const e=S.pos==='app'?S.arr:S.dep,u=vec(e.hdg),a=[e.thr[0]+u[0]*.2-u[1]*.06,e.thr[1]+u[1]*.2+u[0]*.06];eye=new THREE.Vector3(a[0]*NM,gy()+4,a[1]*NM)}
    c.position.copy(eye);const look=o?focus.clone():new THREE.Vector3(S.arr.thr[0]*NM,gy(),S.arr.thr[1]*NM);
    const d=look.sub(eye),L=d.length(),yaw=Math.atan2(d.x,-d.z)+cam.yaw,pit=Math.max(-1.2,Math.min(1.2,Math.asin(d.y/(L||1))-(cam.pitch-.55)));
    c.lookAt(eye.x+Math.sin(yaw)*Math.cos(pit),eye.y+Math.sin(pit),eye.z-Math.cos(yaw)*Math.cos(pit));
    // zoom in on distant aircraft automatically; pinch adjusts it
    const auto=o?Math.max(3,Math.min(55,2*Math.atan(TYPES[p.type].span*2.2/Math.max(1,L))*180/Math.PI)):55;c.fov=Math.max(1,Math.min(90,auto*cam.fov/55));
  }else if(cam.mode==='cockpit'&&o){
    const T=TYPES[p.type],f=vec(p.h);c.position.set(focus.x+f[0]*T.len*.52,focus.y+Math.max(3,T.len*.14),focus.z+f[1]*T.len*.52);
    const yaw=hdg+cam.yaw,pit=o.pitch-(cam.pitch-.55);c.lookAt(c.position.x+Math.sin(yaw)*Math.cos(pit),c.position.y+Math.sin(pit),c.position.z-Math.cos(yaw)*Math.cos(pit));c.fov=cam.fov;o.mesh.visible=false;
  }else{
    const yaw=(cam.mode==='chase'?hdg:0)+cam.yaw,d=cam.dist,target=o&&opts.follow!==false?focus:cam.target||focus;cam.target=target.clone();
    c.position.set(target.x-Math.sin(yaw)*Math.cos(cam.pitch)*d,target.y+Math.sin(cam.pitch)*d,target.z+Math.cos(yaw)*Math.cos(cam.pitch)*d);
    c.position.y=Math.max(c.position.y,gy()+3);c.lookAt(target);c.fov=55;
  }
  c.updateProjectionMatrix();
  const dish=V.scene.userData.dish;if(dish)dish.rotation.y+=.04;
  if(!V.marks){V.marks=V.scene.userData.marks.map(m=>{const el=document.createElement('span');el.textContent=m.name;$('labels').append(el);return{...m,el}})}
  c.updateMatrixWorld();
  for(const m of V.marks){const d=c.position.distanceTo(m.pos),k=d*2*Math.tan(c.fov*Math.PI/360)/h;
    if(m.o)m.o.scale.setScalar(Math.max(1,Math.min(12,k*22/52))); // stay recognisable from a distance
    const v=m.pos.clone().project(c),on=opts.labels!==false&&v.z<1&&Math.abs(v.x)<1&&Math.abs(v.y)<1&&d<60000;m.el.hidden=!on;
    if(on)m.el.style.transform=`translate(${(v.x+1)/2*w}px,${(1-v.y)/2*h}px) translate(-50%,-100%)`}
  for(const[k,q]of V.planes){if(!(cam.mode==='cockpit'&&p&&k===p.id))q.mesh.visible=true;
    // keep far-off aircraft visible
    const d=c.position.distanceTo(q.mesh.position),px_=TYPES[q.q.type].span/(d*2*Math.tan(c.fov*Math.PI/360))*h;q.mesh.scale.setScalar(Math.max(1,(q.q.id?16:6)/Math.max(.01,px_)));
    if(q.label){const v=q.mesh.position.clone();v.y+=TYPES[q.q.type].span*.3*q.mesh.scale.x;v.project(c);const on=opts.labels!==false&&v.z<1&&Math.abs(v.x)<1&&Math.abs(v.y)<1&&!(cam.mode==='cockpit'&&p&&k===p.id);
      q.label.hidden=!on;if(on){q.label.style.transform=`translate(${(v.x+1)/2*w}px,${(1-v.y)/2*h}px) translate(-50%,-100%)`;q.label.textContent=k+(S.pos==='gnd'?'':' '+altShort(q.q.alt));q.label.className=p&&k===p.id?'on':q.q.p?.call?'call':''}}}
  r.render(V.scene,c);
}
// ---------- touch: drag to look, pinch to zoom ----------
{const el=$('view3d'),pts=new Map();let span=0;
 const gap=()=>{const[a,b]=[...pts.values()];return Math.hypot(a.x-b.x,a.y-b.y)};
 const zoom=f=>{if(cam.mode==='orbit'||cam.mode==='chase')cam.dist=Math.max(60,Math.min(40000,cam.dist*f));else cam.fov=Math.max(8,Math.min(110,cam.fov*f))};
 el.addEventListener('pointerdown',e=>{pts.set(e.pointerId,{x:e.clientX,y:e.clientY});try{el.setPointerCapture(e.pointerId)}catch(_){}if(pts.size===2)span=gap()});
 el.addEventListener('pointermove',e=>{const o=pts.get(e.pointerId);if(!o)return;const dx=e.clientX-o.x,dy=e.clientY-o.y;o.x=e.clientX;o.y=e.clientY;
   if(pts.size===2){const n=gap();zoom(span/(n||1));span=n;return}
   cam.yaw-=dx*.006;cam.pitch=Math.max(.03,Math.min(1.5,cam.pitch+dy*.005))});
 const up=e=>pts.delete(e.pointerId);el.addEventListener('pointerup',up);el.addEventListener('pointercancel',up);
 el.addEventListener('wheel',e=>{e.preventDefault();zoom(Math.exp(e.deltaY/400))},{passive:false})}
