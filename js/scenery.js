"use strict";
// buildings and airfield equipment for the 3D view
const texOf=(w,h,paintIt)=>{const c=document.createElement('canvas');c.width=w;c.height=h;paintIt(c.getContext('2d'));const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=8;return t};
let TEX=null;
function textures(){
  if(TEX)return TEX;
  const lam=o=>new THREE.MeshLambertMaterial({side:THREE.DoubleSide,...o});
  // each tile is 6 m wide and one storey (4 m) high
  const glass=texOf(96,64,q=>{q.fillStyle='#cfd4d8';q.fillRect(0,0,96,64);const g=q.createLinearGradient(0,10,0,54);g.addColorStop(0,'#8fbcd8');g.addColorStop(1,'#2f5672');q.fillStyle=g;q.fillRect(0,12,96,44);q.fillStyle='#e8ebee';for(const x of[0,32,64])q.fillRect(x,12,3,44)});
  const office=texOf(96,64,q=>{q.fillStyle='#b9b2a6';q.fillRect(0,0,96,64);q.fillStyle='#35495a';for(const x of[8,40,72])q.fillRect(x,18,18,28)});
  const metal=texOf(96,64,q=>{q.fillStyle='#9aa4ad';q.fillRect(0,0,96,64);q.fillStyle='#7f8a94';for(let x=0;x<96;x+=8)q.fillRect(x,0,3,64)});
  const roof=texOf(64,64,q=>{q.fillStyle='#aab0b4';q.fillRect(0,0,64,64);q.strokeStyle='#969ca1';q.lineWidth=2;q.strokeRect(0,0,64,64)});
  return TEX={terminal:lam({map:glass}),building:lam({map:office}),hangar:lam({map:metal}),roof:lam({map:roof})};
}
// walls with windows that repeat by the metre, a roof, a parapet and plant on top
function building(group,pts,k,base){
  const T=textures(),P=pts.map(p=>[p[0]*NM,p[1]*NM]);
  if(P.length>2&&Math.hypot(P[0][0]-P[P.length-1][0],P[0][1]-P[P.length-1][1])<.5)P.pop();
  if(P.length<3)return;
  let m2=0;for(let i=0,j=P.length-1;i<P.length;j=i++)m2+=(P[j][0]*P[i][1]-P[i][0]*P[j][1])/2;m2=Math.abs(m2);
  const h=k==='hangar'?(m2<800?7:16):k==='terminal'?(m2<2500?8:m2<20000?14:20):m2<400?5:m2<3000?9:13;
  const pos=[],uv=[],idx=[],cap=[];let run=0;
  P.forEach((a,i)=>{const b=P[(i+1)%P.length],l=Math.hypot(b[0]-a[0],b[1]-a[1]),n=pos.length/3;
    pos.push(a[0],base,a[1],b[0],base,b[1],a[0],base+h,a[1],b[0],base+h,b[1]);uv.push(run/6,0,(run+l)/6,0,run/6,h/4,(run+l)/6,h/4);idx.push(n,n+1,n+2,n+1,n+3,n+2);run+=l;cap.push(a[0],base+h+1,a[1],b[0],base+h+1,b[1])});
  group.add(meshFrom(pos,uv,idx,T[k]));
  const shape=new THREE.Shape(P.map(p=>new THREE.Vector2(p[0],p[1]))),rg=new THREE.ShapeGeometry(shape);
  const ru=rg.attributes.uv;for(let i=0;i<ru.count;i++)ru.setXY(i,ru.getX(i)/10,ru.getY(i)/10);
  rg.rotateX(Math.PI/2);rg.translate(0,base+h,0);rg.computeVertexNormals();group.add(new THREE.Mesh(rg,T.roof));
  // parapet
  const par=[],pi=[];for(let i=0;i<cap.length;i+=6){const n=par.length/3;par.push(cap[i],base+h,cap[i+2],cap[i+3],base+h,cap[i+5],cap[i],cap[i+1],cap[i+2],cap[i+3],cap[i+4],cap[i+5]);pi.push(n,n+1,n+2,n+1,n+3,n+2)}
  group.add(meshFrom(par,null,pi,mat(0xe6e8ea,{side:THREE.DoubleSide})));
  if(m2>2000){ // rooftop plant and skylights
    const inside=(x,z)=>{let c=false;for(let i=0,j=P.length-1;i<P.length;j=i++){const a=P[i],b=P[j];if((a[1]>z)!==(b[1]>z)&&x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0])c=!c}return c};
    const xs=P.map(p=>p[0]),zs=P.map(p=>p[1]),x0=Math.min(...xs),x1=Math.max(...xs),z0=Math.min(...zs),z1=Math.max(...zs),unit=new THREE.BoxGeometry(6,2.5,4);let n=0,seed=Math.floor(m2);
    const r=()=>(seed=(seed*16807)%2147483647)/2147483647;
    for(let i=0;i<200&&n<Math.min(30,m2/700);i++){const x=x0+r()*(x1-x0),z=z0+r()*(z1-z0);if(!inside(x,z))continue;const u=new THREE.Mesh(unit,mat(i%3?0x8b9298:0x5d7f99));u.position.set(x,base+h+1.2,z);u.rotation.y=r()<.5?0:Math.PI/2;group.add(u);n++}
  }
}
const bar=(group,a,b,r,material,seg=8)=>{const v=new THREE.Vector3().subVectors(b,a),m=new THREE.Mesh(new THREE.CylinderGeometry(r,r,v.length(),seg),material);m.position.copy(a).addScaledVector(v,.5);m.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),v.normalize());group.add(m);return m};
const box=(group,w,h,d,material,x,y,z)=>{const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),material);m.position.set(x,y,z);group.add(m);return m};
const cyl=(group,rt,rb,h,material,y,seg=16)=>{const m=new THREE.Mesh(new THREE.CylinderGeometry(rt,rb,h,seg),material);m.position.y=y;group.add(m);return m};
// covered walkway from the terminal to the aircraft door
function jetBridge(group,from,to,base){
  const a=new THREE.Vector3(from[0]*NM,base+5,from[1]*NM),b=new THREE.Vector3(to[0]*NM,base+4.2,to[1]*NM),v=b.clone().sub(a),l=v.length();if(l<6||l>90)return;
  const m=box(group,3.4,3,l,mat(0xc9ced3),0,0,0);m.position.copy(a).add(b).multiplyScalar(.5);m.lookAt(b);
  const win=box(group,3.5,1,l*.96,mat(0x2f5672),0,0,0);win.position.copy(m.position);win.quaternion.copy(m.quaternion);
  const head=box(group,5,3.6,4,mat(0x8d969e),b.x,b.y,b.z);head.quaternion.copy(m.quaternion);
  for(const d of[-1,1])box(group,.5,4,.5,mat(0x6b737b),b.x+d*1.4,base+2,b.z);
}
function controlTower(){
  const g=new THREE.Group(),concrete=mat(0xdcdbd4),frame=mat(0xf0f0ec),glass=mat(0x1d4a66,{shininess:160,specular:0x99bbcc,transparent:true,opacity:.88}),steel=mat(0x8d969e);
  box(g,34,8,22,textures().building,0,4,0);box(g,36,.8,24,frame,0,8.4,0);
  cyl(g,5,7.5,68,concrete,34,8);for(let y=14;y<64;y+=8)box(g,1.2,3,15-y*.06,mat(0x35495a),0,y,0);
  cyl(g,11,5,6,concrete,71,8);cyl(g,12.5,12.5,.8,frame,74.4,8);
  for(let i=0;i<24;i++){const a=i*Math.PI/12;bar(g,new THREE.Vector3(Math.cos(a)*12.3,74.8,Math.sin(a)*12.3),new THREE.Vector3(Math.cos(a)*12.3,76.4,Math.sin(a)*12.3),.08,steel,4)}
  const ring=new THREE.Mesh(new THREE.TorusGeometry(12.3,.12,6,48),steel);ring.rotation.x=Math.PI/2;ring.position.y=76.4;g.add(ring);
  cyl(g,10.5,8,8,glass,78.8,8); // cab glass leans outwards
  for(let i=0;i<8;i++){const a=i*Math.PI/4+Math.PI/8;bar(g,new THREE.Vector3(Math.sin(a)*8,74.8,Math.cos(a)*8),new THREE.Vector3(Math.sin(a)*10.6,82.8,Math.cos(a)*10.6),.22,frame,6)}
  cyl(g,12,11,1.6,frame,83.6,8);cyl(g,4,6,2,concrete,85.4,8);
  for(const[x,z,h]of[[0,0,14],[3,2,8],[-3,-2,6]])bar(g,new THREE.Vector3(x,86,z),new THREE.Vector3(x,86+h,z),.18,steel,6);
  const beacon=new THREE.Mesh(new THREE.SphereGeometry(.9,10,8),mat(0xff3030,{emissive:0xff0000}));beacon.position.y=100.4;g.add(beacon);
  return g;
}
// VOR: a white disc counterpoise on legs, a ring of antennas and the central cone
function vorStation(ndb){
  const g=new THREE.Group(),white=mat(0xf4f6f7),steel=mat(0x8d969e),red=mat(0xd2342c);
  if(ndb){for(let i=0;i<10;i++)cyl(g,.5,.5,4,i%2?white:red,2+i*4,6);box(g,8,4,6,white,9,2,0);for(const d of[-1,1])bar(g,new THREE.Vector3(0,36,0),new THREE.Vector3(d*22,0,d*12),.12,steel,4);return g}
  box(g,8,4,8,mat(0xc9ced3),0,2,0);
  cyl(g,26,26,.6,white,5,40);const rim=new THREE.Mesh(new THREE.TorusGeometry(26,.35,6,64),red);rim.rotation.x=Math.PI/2;rim.position.y=5.3;g.add(rim);
  for(let i=0;i<12;i++){const a=i*Math.PI/6;bar(g,new THREE.Vector3(Math.cos(a)*22,0,Math.sin(a)*22),new THREE.Vector3(Math.cos(a)*22,5,Math.sin(a)*22),.35,steel,6)}
  for(let i=0;i<36;i++){const a=i*Math.PI/18,x=Math.cos(a)*19,z=Math.sin(a)*19;bar(g,new THREE.Vector3(x,5,z),new THREE.Vector3(x,8,z),.18,steel,5);const k=new THREE.Mesh(new THREE.SphereGeometry(.55,8,6),white);k.position.set(x,8.2,z);g.add(k)}
  cyl(g,1.2,4.6,11,white,11,24);cyl(g,1.6,1.6,1.2,red,17,16);const dome=new THREE.Mesh(new THREE.SphereGeometry(1.4,16,10),white);dome.position.y=18.4;g.add(dome);
  return g;
}
function radarHead(){
  const g=new THREE.Group(),steel=mat(0x8d969e);for(const[x,z]of[[-3,-3],[3,-3],[3,3],[-3,3]])bar(g,new THREE.Vector3(x,0,z),new THREE.Vector3(x*.4,22,z*.4),.3,steel,6);
  box(g,5,.6,5,steel,0,22,0);const dish=new THREE.Group();dish.position.y=26;box(dish,14,5,.6,mat(0xe04a2f),0,0,0);box(dish,1,1,4,steel,0,-1,2);g.add(dish);g.userData.dish=dish;return g;
}
// localiser aerials, glidepath mast, approach lights' PAPI and windsock for one runway end
function runwayKit(group,e,far,base){
  const u=vec(e.hdg),n=[-u[1],u[0]],at=(p,a,s)=>[(p[0]+u[0]*a/NM+n[0]*s/NM)*NM,(p[1]+u[1]*a/NM+n[1]*s/NM)*NM];
  const red=mat(0xd2342c),white=mat(0xf4f6f7),yaw=-e.hdg*Math.PI/180;
  for(let s=-21;s<=21;s+=3){const[x,z]=at(far,140,s);box(group,.4,3.2,.4,red,x,base+1.6,z);const m=box(group,1.4,.25,2.6,white,x,base+3.2,z);m.rotation.y=yaw}
  const[gx,gz]=at(e.thr,300,-95);for(let i=0;i<7;i++)box(group,.6,2.4,.6,i%2?white:red,gx,base+1.2+i*2.4,gz);box(group,2.4,.7,.5,white,gx,base+13,gz);box(group,4,3,3,white,gx+4,base+1.5,gz);
  for(let i=0;i<4;i++){const[x,z]=at(e.thr,300,-35-i*9);box(group,2,1,1.2,mat(0x555c63),x,base+.8,z);const l=box(group,1.2,.7,.2,mat(i<2?0xffffff:0xff2020,{emissive:i<2?0x999999:0xaa0000}),x,base+.9,z);l.position.x-=u[0]*.8;l.position.z-=u[1]*.8;l.rotation.y=yaw}
  const[wx,wz]=at(e.thr,200,110);box(group,.3,8,.3,white,wx,base+4,wz);const sock=new THREE.Mesh(new THREE.ConeGeometry(1.2,6,10,1,true),mat(0xff7a1a,{side:THREE.DoubleSide}));sock.position.set(wx+3,base+8,wz);sock.rotation.z=-Math.PI/2;group.add(sock);
}
