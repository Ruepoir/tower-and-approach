"use strict";
// 3D aircraft built from shapes, in metres, nose towards -z, wheels on y=0
const LIVERY={Speedbird:0x1d3c8f,Shuttle:0x1d3c8f,Easy:0xff6a00,Ryanair:0x0b2f7a,Virgin:0xc8102e,American:0xb31b1b,United:0x0b3d91,Delta:0x9b1631,Southwest:0x304cb2,Lufthansa:0x05164d,Airfrans:0x002157,KLM:0x00a1e4,Emirates:0xd71920,Qatari:0x5c0632,Turkish:0xc70a0c,Singapore:0xf0a500,Cathay:0x00645a,Shamrock:0x007a53,Iberia:0xd7192d,Qantas:0xe0001b};
const liveryOf=id=>{const k=Object.keys(LIVERY).find(n=>id.startsWith(n));if(k)return LIVERY[k];let h=0;for(const c of id.split(' ')[0])h=(h*31+c.charCodeAt(0))%360;return new THREE.Color().setHSL(h/360,.6,.4).getHex()};
const MATS={};
const mat=(c,o={})=>MATS[c+JSON.stringify(o)]||(MATS[c+JSON.stringify(o)]=new THREE.MeshPhongMaterial({color:c,shininess:60,...o}));
// a flat tapered surface from outline points [x,z]
function slab(pts,thick,material){
  const s=new THREE.Shape(pts.map(p=>new THREE.Vector2(p[0],p[1])));
  const geo=new THREE.ExtrudeGeometry(s,{depth:thick,bevelEnabled:false});geo.rotateX(Math.PI/2);geo.translate(0,thick/2,0);
  return new THREE.Mesh(geo,material);
}
function buildPlane(type,id){
  const T=TYPES[type],s=SHAPES[T.cat],g=new THREE.Group();
  const span=T.span,len=T.len,half=span/2,R=Math.max(.65,len*({wide:.045,quad:.046,super:.055,light:.07,bizjet:.055}[T.cat]||.052));
  const white=mat(0xf2f4f6),grey=mat(0xb8c0c8),dark=mat(0x222a33),tail=mat(liveryOf(id));
  const high=T.cat==='turboprop'||T.cat==='light'; // high wings
  const belly=Math.max(1,R*(T.cat==='light'?1.2:1.35)),cy=belly+R;
  const add=(m,x=0,y=0,z=0)=>{m.position.set(x,y,z);g.add(m);return m};
  // fuselage: a lathe of the side profile
  const prof=[[0,0],[.35,.01],[.7,.04],[.95,.09],[1,.16],[1,.68],[.8,.8],[.45,.91],[.15,.99],[0,1]].map(p=>new THREE.Vector2(p[0]*R,(p[1]-.5)*len));
  const body=new THREE.LatheGeometry(prof,20);body.rotateX(Math.PI/2);add(new THREE.Mesh(body,white),0,cy,0);
  if(T.cat==='super'||T.cat==='quad'){const hump=new THREE.Mesh(new THREE.SphereGeometry(R*.8,16,10),white);hump.scale.set(1,.9,T.cat==='super'?4:2.4);add(hump,0,cy+R*.35,-len*(T.cat==='super'?.12:.22))}
  // cockpit glass and cabin windows
  add(new THREE.Mesh(new THREE.BoxGeometry(R*1.2,R*.28,R*.5),dark),0,cy+R*.45,-len*.5+R*1.55);
  for(const d of[-1,1])add(new THREE.Mesh(new THREE.BoxGeometry(.05,R*.16,len*.5),dark),d*R*.99,cy+R*.2,-len*.04);
  add(new THREE.Mesh(new THREE.BoxGeometry(R*2.02,R*.14,len*.52),tail),0,cy-R*.22,-len*.03);
  // wings, mirrored, with a little dihedral and winglets
  const chord=len*.5,wz=z=>z*chord,wingY=high?cy+R*.8:cy-R*.55;
  for(const d of[-1,1]){
    const w=new THREE.Group(),pts=[[d*R*.5,wz(s.wing[0][1])],[d*half,wz(s.wing[1][1])],[d*half,wz(s.wing[2][1])],[d*R*.5,wz(s.wing[3][1])]];
    w.add(slab(pts,R*.18,grey));
    if(['narrow','wide','super','bizjet','regional'].includes(T.cat)){const tip=slab([[0,wz(s.wing[1][1])],[span*.035,wz(s.wing[1][1])+chord*.12],[span*.035,wz(s.wing[2][1])+chord*.05],[0,wz(s.wing[2][1])]],R*.08,tail);tip.rotation.z=d*Math.PI*.42;if(d<0)tip.scale.x=-1;tip.position.set(d*half,0,0);tip.material=mat(liveryOf(id),{side:THREE.DoubleSide});w.add(tip)}
    w.position.y=wingY;w.rotation.z=high?0:d*.07;g.add(w);
    add(new THREE.Mesh(new THREE.SphereGeometry(Math.max(.18,R*.12),8,6),mat(d<0?0xff2020:0x20ff40,{emissive:d<0?0xaa0000:0x00aa22})),d*half,wingY+(high?0:half*.07),wz(s.wing[1][1]));
  }
  // tail
  const tz=len*.5,th=R*(T.cat==='light'?2.4:2.9);
  const fin_=slab([[tz-len*.24,0],[tz-len*.06,th],[tz+len*.0,th],[tz-len*.04,0]],R*.16,mat(liveryOf(id),{side:THREE.DoubleSide}));
  fin_.geometry.rotateX(Math.PI/2);fin_.geometry.rotateY(-Math.PI/2);add(fin_,0,cy+R*.6,0);
  const ty=high||T.cat==='bizjet'||T.cat==='regional'&&type==='CRJ9'?cy+R*.6+th*.92:cy+R*.15,tw=s.tail*half;
  for(const d of[-1,1])add(slab([[0,tz-len*.17],[d*tw,tz-len*.03],[d*tw,tz+len*.01],[0,tz-len*.04]],R*.1,grey),0,ty,0);
  // engines
  const rear=T.cat==='bizjet'||type==='CRJ9';
  const nacelle=(x,y,z,r,l)=>{const geo=new THREE.CylinderGeometry(r,r*.8,l,16);geo.rotateX(Math.PI/2);add(new THREE.Mesh(geo,grey),x,y,z);
    const lip=new THREE.Mesh(new THREE.TorusGeometry(r*.92,r*.12,8,16),white);add(lip,x,y,z-l/2);add(new THREE.Mesh(new THREE.CircleGeometry(r*.85,16),mat(0x10151b,{side:THREE.DoubleSide})),x,y,z-l/2+.05)};
  if(rear)for(const d of[-1,1])nacelle(d*R*1.55,cy+R*.3,len*.24,R*.5,len*.17);
  else for(const[ex,ey]of s.eng||[])for(const d of[-1,1])nacelle(d*ex*half,wingY-R*.55,wz(s.wing[0][1]+(s.wing[1][1]-s.wing[0][1])*ex)-len*.02,R*(T.cat==='super'||T.cat==='quad'?.45:.58),len*.14);
  g.userData.props=[];
  for(const ex of s.prop||[])for(const d of ex?[-1,1]:[1]){
    const x=d*ex*half,z=ex?wz(s.wing[0][1])-len*.1:-len*.5-.2,y=ex?wingY-R*.1:cy;
    if(ex)nacelle(x,y,z+len*.09,R*.36,len*.2);
    const pr=new THREE.Group(),pl=ex?span*.14:span*.17;for(let i=0;i<(ex?3:1);i++){const b=new THREE.Mesh(new THREE.BoxGeometry(.18,pl,.08),dark);b.rotation.z=i*Math.PI/3;pr.add(b)}
    pr.add(new THREE.Mesh(new THREE.SphereGeometry(.3,8,6),grey));add(pr,x,y,z-.25);g.userData.props.push(pr);
  }
  // undercarriage, shown near the ground
  const gear=new THREE.Group();g.add(gear);g.userData.gear=gear;
  const leg=(x,z,top)=>{const wr=Math.max(.3,R*.28);const st=new THREE.Mesh(new THREE.CylinderGeometry(wr*.25,wr*.25,top,8),grey);st.position.set(x,top/2+wr*.5,z);gear.add(st);
    for(const d of[-1,1]){const geo=new THREE.CylinderGeometry(wr,wr,wr*.6,14);geo.rotateZ(Math.PI/2);const wh=new THREE.Mesh(geo,dark);wh.position.set(x+d*wr*.55,wr,z);gear.add(wh)}};
  leg(0,-len*.36,belly);for(const d of[-1,1])leg(d*Math.max(R*1.2,span*.09),len*.04,belly);
  const beacon=add(new THREE.Mesh(new THREE.SphereGeometry(Math.max(.2,R*.14),8,6),mat(0xff3030,{emissive:0xff0000})),0,cy+R*1.02,0);g.userData.beacon=beacon;
  return g;
}
