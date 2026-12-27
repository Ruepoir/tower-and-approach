"use strict";
// 3D aircraft lofted from cross-sections, in metres, nose towards -z, wheels on y=0
const LIVERY={Speedbird:0x1d3c8f,Shuttle:0x1d3c8f,Easy:0xff6a00,Ryanair:0x0b2f7a,Virgin:0xc8102e,American:0xb31b1b,United:0x0b3d91,Delta:0x9b1631,Southwest:0x304cb2,Lufthansa:0x05164d,Airfrans:0x002157,KLM:0x00a1e4,Emirates:0xd71920,Qatari:0x5c0632,Turkish:0xc70a0c,Singapore:0xf0a500,Cathay:0x00645a,Shamrock:0x007a53,Iberia:0xd7192d,Qantas:0xe0001b};
const liveryOf=id=>{const k=Object.keys(LIVERY).find(n=>id.startsWith(n));if(k)return LIVERY[k];let h=0;for(const c of id.split(' ')[0])h=(h*31+c.charCodeAt(0))%360;return new THREE.Color().setHSL(h/360,.6,.4).getHex()};
const MATS={};
const mat=(c,o={})=>MATS[c+JSON.stringify(o)]||(MATS[c+JSON.stringify(o)]=new THREE.MeshPhongMaterial({color:c,shininess:70,specular:0x333333,...o}));
function meshFrom(pos,uv,idx,material){
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  if(uv)g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();return new THREE.Mesh(g,material);
}
// rings of equal length joined into a skin
function skin(rings,uvs,material){
  const n=rings[0].length,pos=[],uv=[],idx=[];
  rings.forEach((r,i)=>r.forEach((p,j)=>{pos.push(...p);if(uvs)uv.push(...uvs(i,j))}));
  for(let i=0;i<rings.length-1;i++)for(let j=0;j<n-1;j++){const a=i*n+j,b=a+n;idx.push(a,a+1,b,a+1,b+1,b)}
  return meshFrom(pos,uvs&&uv,idx,material);
}
const FOIL=[[1,0],[.8,.035],[.55,.075],[.3,.1],[.12,.085],[.03,.05],[0,0],[.03,-.035],[.12,-.05],[.3,-.055],[.55,-.04],[.8,-.02],[1,0]];
// sections: [x, y, z of leading edge, chord, thickness scale]
function wing(sections,material,upright){
  const rings=sections.map(([x,y,z,c,t=1])=>FOIL.map(([u,v])=>upright?[x+v*c*t,y,z+u*c]:[x,y+v*c*t,z+u*c]));
  const m=skin(rings,null,material);m.material.side=THREE.DoubleSide;return m;
}
const paint={};
function livery(T,col){
  const key=T.name+col;if(paint[key])return paint[key];
  const c=document.createElement('canvas');c.width=512;c.height=1024;const q=c.getContext('2d'),hex='#'+col.toString(16).padStart(6,'0');
  // u goes round the body (0 = belly, .25 and .75 = sides, .5 = top), v runs nose to tail
  const X=u=>u*512,Y=v=>(1-v)*1024;
  q.fillStyle='#f4f5f6';q.fillRect(0,0,512,1024);
  q.fillStyle='#b9c0c7';q.fillRect(0,0,X(.13),1024);q.fillRect(X(.87),0,X(.13),1024);
  q.fillStyle=hex;
  for(const side of[.25,.75]){const d=side<.5?1:-1;
    q.beginPath();q.moveTo(X(side-d*.07),Y(.12));q.lineTo(X(side-d*.1),Y(.62));q.lineTo(X(side+d*.25),Y(.86));q.lineTo(X(side+d*.25),Y(1));q.lineTo(X(side-d*.12),Y(1));q.lineTo(X(side-d*.12),Y(.62));q.lineTo(X(side-d*.085),Y(.12));q.fill()}
  const win=T.cat==='light'?[.2,.34,.06]:T.cat==='bizjet'?[.22,.66,.05]:[.14,.76,T.len>55?.011:T.len>35?.016:.024];
  for(const side of[.27,.73]){
    for(let v=win[0];v<win[1];v+=win[2]){q.fillStyle='#22303c';q.beginPath();q.roundRect(X(side)-9,Y(v)-1024*win[2]*.3,18,1024*win[2]*.55,4);q.fill()}
    q.strokeStyle='#7d8790';q.lineWidth=3;for(const v of T.len>35?[.13,.47,.79]:[.16,.7])q.strokeRect(X(side)-18,Y(v)-14,40,24);
  }
  // wraparound cockpit glazing
  q.fillStyle='#10202e';q.beginPath();q.moveTo(X(.34),Y(.075));q.lineTo(X(.5),Y(.05));q.lineTo(X(.66),Y(.075));q.lineTo(X(.68),Y(.108));q.lineTo(X(.5),Y(.095));q.lineTo(X(.32),Y(.108));q.fill();
  q.strokeStyle='#e8ecef';q.lineWidth=3;for(const u of[.4,.5,.6]){q.beginPath();q.moveTo(X(u),Y(.05));q.lineTo(X(u),Y(.11));q.stroke()}
  const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=4;return paint[key]=new THREE.MeshPhongMaterial({map:t,shininess:90,specular:0x444444,side:THREE.DoubleSide});
}
let fanMat=null;
function fan(){
  if(fanMat)return fanMat;const c=document.createElement('canvas');c.width=c.height=128;const q=c.getContext('2d');
  q.fillStyle='#15191d';q.fillRect(0,0,128,128);q.strokeStyle='#6d767e';q.lineWidth=4;
  for(let i=0;i<24;i++){const a=i*Math.PI/12;q.beginPath();q.moveTo(64,64);q.quadraticCurveTo(64+Math.cos(a+.3)*34,64+Math.sin(a+.3)*34,64+Math.cos(a+.1)*64,64+Math.sin(a+.1)*64);q.stroke()}
  return fanMat=new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(c),side:THREE.DoubleSide});
}
const lathe=(pts,seg,material)=>{const g=new THREE.LatheGeometry(pts.map(p=>new THREE.Vector2(p[0],p[1])),seg);g.rotateX(Math.PI/2);const m=new THREE.Mesh(g,material);m.material.side=THREE.DoubleSide;return m};
// ---------- FlightGear aircraft (see models/CREDITS.md), loaded when first needed ----------
const MODEL_OF={GLF6:'C56X'},MODEL_IDS=['A320','A21N','A359','A388','B738','B744','B77W','B789','E190','CRJ9','AT76','DH8D','C172','C56X'];
const MODELS={};
// smooth normals, keeping edges sharper than 50 degrees
function creased(geo){
  const g=geo.toNonIndexed(),p=g.attributes.position.array,n=p.length/3,face=new Float32Array(n),fn=[],at=new Map(),out=new Float32Array(n*3);
  const keys=[];
  for(let t=0;t<n;t+=3){const i=t*3,ax=p[i+3]-p[i],ay=p[i+4]-p[i+1],az=p[i+5]-p[i+2],bx=p[i+6]-p[i],by=p[i+7]-p[i+1],bz=p[i+8]-p[i+2],x=ay*bz-az*by,y=az*bx-ax*bz,z=ax*by-ay*bx,l=Math.hypot(x,y,z)||1;
    fn.push([x,y,z,x/l,y/l,z/l]);
    for(let v=0;v<3;v++){const j=(t+v)*3,k=p[j].toFixed(2)+','+p[j+1].toFixed(2)+','+p[j+2].toFixed(2);keys.push(k);let a=at.get(k);if(!a)at.set(k,a=[]);a.push(t/3)}}
  for(let v=0;v<n;v++){const f=fn[v/3|0];let x=0,y=0,z=0;for(const o of at.get(keys[v])){const q=fn[o];if(q[3]*f[3]+q[4]*f[4]+q[5]*f[5]>.64){x+=q[0];y+=q[1];z+=q[2]}}
    const l=Math.hypot(x,y,z)||1;out[v*3]=x/l;out[v*3+1]=y/l;out[v*3+2]=z/l}
  g.setAttribute('normal',new THREE.BufferAttribute(out,3));return g;
}
const MODEL_V='?v=2'; // bump when the model files change, so saved copies are replaced
function loadModel(id){
  if(MODELS[id])return MODELS[id];
  const m=MODELS[id]={ready:null};
  fetch('models/'+id+'.bin'+MODEL_V).then(r=>{if(!r.ok)throw 0;return r.arrayBuffer()}).then(buf=>{
    const hl=new DataView(buf).getUint32(0,true),head=JSON.parse(new TextDecoder().decode(new Uint8Array(buf,4,hl))),base=4+hl,body=new THREE.Group(),gear=new THREE.Group(),tex={},loader=new THREE.TextureLoader();
    for(const q of head.groups){
      const pos=Float32Array.from(new Int16Array(buf,base+q.p,q.nv*3),v=>v/200),geo=new THREE.BufferGeometry();
      geo.setAttribute('position',new THREE.BufferAttribute(pos,3));geo.setAttribute('uv',new THREE.BufferAttribute(new Float32Array(buf.slice(base+q.u,base+q.u+q.nv*8)),2));
      geo.setIndex(new THREE.BufferAttribute(new Uint32Array(buf.slice(base+q.i,base+q.i+q.ni*4)),1));
      let map=null;if(q.tex){map=tex[q.tex];if(!map){map=tex[q.tex]=loader.load('models/'+q.tex+MODEL_V);map.colorSpace=THREE.SRGBColorSpace;map.wrapS=map.wrapT=THREE.RepeatWrapping;map.anisotropy=4}}
      const material=new THREE.MeshPhongMaterial({color:new THREE.Color(q.col),map,side:THREE.DoubleSide,shininess:70,specular:0x333333,alphaTest:map?.3:0,transparent:q.glass,opacity:q.glass?.7:1});
      const mesh=new THREE.Mesh(creased(geo),material);
      if(q.prop){const hub=new THREE.Group();hub.name='prop';hub.position.set(...q.prop);hub.add(mesh);body.add(hub)}else(q.gear?gear:body).add(mesh);
    }
    m.ready={body,gear,len:head.len};
  }).catch(()=>{delete MODELS[id]});
  return m;
}
// a ready model sized to the type, or null while it is still loading
function modelPlane(type){
  const id=MODEL_OF[type]||type;if(!MODEL_IDS.includes(id))return null;
  const d=loadModel(id).ready;if(!d)return null;
  const g=new THREE.Group(),inner=new THREE.Group(),gear=d.gear.clone();inner.add(d.body.clone(),gear);inner.scale.setScalar(TYPES[type].len/d.len);g.add(inner);
  const beacon=new THREE.Mesh(new THREE.SphereGeometry(Math.max(.18,TYPES[type].len*.006),8,6),mat(0xff3030,{emissive:0xff0000}));
  const top=new THREE.Box3().setFromObject(d.body);beacon.position.set(0,(top.min.y+top.max.y)/2*inner.scale.y,0);g.add(beacon);
  const props=[];inner.traverse(o=>{if(o.name==='prop')props.push(o)});g.userData={gear,beacon,props,real:true};return g;
}
function buildPlane(type,id){
  const T=TYPES[type],s=SHAPES[T.cat],g=new THREE.Group(),col=liveryOf(id);
  const span=T.span,len=T.len,half=span/2,R=Math.max(.7,len*({wide:.045,quad:.046,super:.052,light:.072,bizjet:.056}[T.cat]||.052));
  const white=mat(0xf2f4f6),grey=mat(0xaeb7c0),metal=mat(0xd8dde2,{shininess:140,specular:0xaaaaaa}),dark=mat(0x1b2127),tail=mat(col,{side:THREE.DoubleSide});
  const light=T.cat==='light',high=T.cat==='turboprop'||type==='PC12'?T.cat==='turboprop':light;
  const belly=Math.max(1,R*(light?1.1:1.35)),cy=belly+R;
  const add=(m,x=0,y=0,z=0)=>{m.position.set(x,y,z);g.add(m);return m};
  // fuselage: rings from nose to tail, with the tail cone swept upwards
  const prof=[[0,.02,-.18],[.008,.22,-.16],[.025,.45,-.12],[.05,.66,-.08],[.085,.85,-.03],[.13,.97,0],[.18,1,0],[.4,1,0],[.62,1,0],[.7,.96,.04],[.78,.84,.14],[.86,.63,.3],[.93,.4,.46],[.98,.2,.56],[1,.05,.6]];
  const rings=prof.map(([v,r,lift])=>{const out=[];for(let j=0;j<=32;j++){const a=j/32*Math.PI*2;out.push([-Math.sin(a)*r*R,cy+lift*R-Math.cos(a)*r*R,(v-.5)*len])}return out});
  g.add(skin(rings,(i,j)=>[j/32,prof[i][0]],livery(T,col)));
  if(T.cat==='super'||T.cat==='quad'){const h=new THREE.Mesh(new THREE.SphereGeometry(R*.82,24,16),white);h.scale.set(1,.85,T.cat==='super'?len*.3/R:len*.17/R);add(h,0,cy+R*.36,-len*(T.cat==='super'?.08:.22))}
  // wings: root, kink, tip, with sweep and dihedral
  const c0=len*.5,[w0,w1,w2,w3]=s.wing,rootZ=w0[1]*c0,tipZ=w1[1]*c0,rootC=(w3[1]-w0[1])*c0,tipC=Math.max(.6,(w2[1]-w1[1])*c0);
  const wingY=high?cy+R*.82:cy-R*.55,dihedral=high?0:light?.1:.085,straight=light||T.cat==='turboprop';
  const lerp=(a,b,k)=>a+(b-a)*k,atSpan=k=>({x:k*half,y:wingY+Math.max(0,k*half-R)*dihedral,z:lerp(rootZ,tipZ,k),c:straight?lerp(rootC,tipC,k):k<.35?lerp(rootC,rootC*.68,k/.35):lerp(rootC*.68,tipC,(k-.35)/.65)});
  const ctl=[];
  for(const d of[-1,1]){
    const ks=[R*.4/half,.18,.35,.55,.75,.92,1],sec=ks.map(k=>{const a=atSpan(k);return[d*a.x,a.y,a.z,a.c,k===1?.5:1]});
    g.add(wing(sec,grey));
    const tip=atSpan(1);
    if(['narrow','wide','bizjet','regional','super'].includes(T.cat)){const h=span*(T.cat==='super'?.028:.055);
      g.add(wing([[d*tip.x,tip.y,tip.z,tip.c,.6],[d*(tip.x+h*.35),tip.y+h*.45,tip.z+tip.c*.3,tip.c*.75,.5],[d*(tip.x+h*.55),tip.y+h,tip.z+tip.c*.75,tip.c*.4,.4]],tail));
      if(T.cat==='super')g.add(wing([[d*tip.x,tip.y,tip.z,tip.c,.6],[d*(tip.x+h*.5),tip.y-h*.8,tip.z+tip.c*.7,tip.c*.4,.4]],tail))}
    // flap track fairings
    if(!straight)for(const k of[.25,.45,.65]){const a=atSpan(k),f=new THREE.Mesh(new THREE.SphereGeometry(1,10,8),grey);f.scale.set(R*.09,R*.12,a.c*.3);add(f,d*a.x,a.y-a.c*.055,a.z+a.c*.86)}
    add(new THREE.Mesh(new THREE.SphereGeometry(Math.max(.14,R*.08),8,6),mat(d<0?0xff2020:0x20ff40,{emissive:d<0?0xaa0000:0x00aa22})),d*tip.x,tip.y,tip.z+.1);
    if(high&&light){const st=new THREE.Mesh(new THREE.CylinderGeometry(.06,.06,1,6),metal),a=new THREE.Vector3(d*R*.9,cy-R*.6,0),b=new THREE.Vector3(d*half*.55,wingY,atSpan(.55).z+atSpan(.55).c*.4),v=b.clone().sub(a);st.scale.y=v.length();st.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),v.normalize());st.position.copy(a.add(b).multiplyScalar(.5));g.add(st)}
  }
  // fin, rudder line and tailplanes
  const tz=len*.5,fh=R*(light?2.3:T.cat==='super'?2.4:2.7),fy=cy+R*.55,tTail=T.cat==='turboprop'||T.cat==='bizjet'||type==='CRJ9'||type==='PC12';
  g.add(wing([[0,fy,tz-len*.27,len*.19,.55],[0,fy+R*.35,tz-len*.21,len*.16,.55],[0,fy+fh,tz-len*.07,len*.075,.55]],tail,true));
  const ty=tTail?fy+fh*.97:cy+R*.28,tw=Math.max(s.tail*half,R*2.2),tr=tTail?tz-len*.1:tz-len*.19,tc=tTail?len*.08:len*.13;
  for(const d of[-1,1])g.add(wing([[d*R*.15,ty,tr,tc,.7],[d*tw,ty+(tTail?0:tw*.1),tr+tc*.85,tc*.38,.6]],light?tail:grey));
  // engines
  g.userData.props=[];
  const turbofan=(x,y,z,r,l)=>{const n=new THREE.Group();
    n.add(lathe([[r*.82,-l*.5],[r*.93,-l*.54],[r*1.03,-l*.47],[r*1.1,-l*.2],[r*1.06,l*.1],[r*.82,l*.45]],28,white));
    n.add(lathe([[r*.82,-l*.5],[r*.93,-l*.54],[r*1.03,-l*.47]],28,metal));
    n.add(lathe([[r*.82,-l*.5],[r*.8,-l*.28]],28,dark));
    const disc=new THREE.Mesh(new THREE.CircleGeometry(r*.81,28),fan());disc.position.z=-l*.29;n.add(disc);
    const sp=new THREE.Mesh(new THREE.ConeGeometry(r*.22,r*.45,16),metal);sp.rotation.x=-Math.PI/2;sp.position.z=-l*.38;n.add(sp);
    n.add(lathe([[r*.55,l*.3],[r*.62,l*.45],[r*.44,l*.68]],20,mat(0x565c63)));n.add(lathe([[r*.3,l*.55],[.02,l*.9]],16,dark));
    add(n,x,y,z)};
  const rear=T.cat==='bizjet'||type==='CRJ9';
  if(rear)for(const d of[-1,1]){const r=R*.46;turbofan(d*(R+r*1.25),cy+R*.35,len*.23,r,len*.17);g.add(wing([[d*R*.8,cy+R*.3,len*.19,len*.09,.5],[d*(R+r*.4),cy+R*.35,len*.2,len*.08,.5]],grey))}
  else for(const[ex]of s.eng||[])for(const d of[-1,1]){const a=atSpan(ex),r=R*(T.cat==='super'||T.cat==='quad'?.43:T.cat==='wide'?.58:.56),l=Math.max(r*3.4,len*.12);
    const y=Math.max(r*1.25,a.y-r*1.1),z=a.z-l*.12;turbofan(d*a.x,y,z,r,l);
    g.add(wing([[d*a.x,y+r*.95,z-l*.15,l*.8,.12],[d*a.x,a.y,a.z+a.c*.08,a.c*.45,.1]],grey,true))}
  for(const ex of s.prop||[])for(const d of ex?[-1,1]:[1]){
    let x=0,y=cy+.15*R,z=-len*.5-.05,pl=span*.17,blades=4;
    if(ex){const a=atSpan(ex);x=d*a.x;y=a.y-R*.12;z=a.z-len*.17;pl=span*.145;blades=6;
      const n=lathe([[R*.12,-len*.1],[R*.3,-len*.08],[R*.38,-len*.02],[R*.34,len*.08],[R*.1,len*.17]],20,white);add(n,x,y,z+len*.1)}
    const pr=new THREE.Group();
    for(let i=0;i<blades;i++){const arm=new THREE.Group(),b=new THREE.Mesh(new THREE.SphereGeometry(1,8,8),dark);b.scale.set(pl*.055,pl*.5,pl*.012);b.position.y=pl*.5;b.rotation.y=.5;arm.add(b);
      const tipm=new THREE.Mesh(new THREE.SphereGeometry(1,8,6),mat(0xf2c531));tipm.scale.set(pl*.04,pl*.05,pl*.014);tipm.position.y=pl*.93;arm.add(tipm);arm.rotation.z=i*Math.PI*2/blades;pr.add(arm)}
    const sp=new THREE.Mesh(new THREE.ConeGeometry(R*.17,R*.5,16),metal);sp.rotation.x=-Math.PI/2;sp.position.z=-R*.2;pr.add(sp);add(pr,x,y,z);g.userData.props.push(pr);
  }
  // undercarriage with bogies, shown near the ground
  const gear=new THREE.Group();g.add(gear);g.userData.gear=gear;
  const wr=Math.max(.28,Math.min(.75,R*.27));
  const leg=(x,z,top,axles)=>{const st=new THREE.Mesh(new THREE.CylinderGeometry(wr*.2,wr*.26,top,10),metal);st.position.set(x,top/2+wr*.6,z);gear.add(st);
    for(let a=0;a<axles;a++){const wz=z+(a-(axles-1)/2)*wr*2.2;
      for(const d of[-1,1]){const tyre=new THREE.Mesh(new THREE.TorusGeometry(wr*.68,wr*.32,10,20),dark);tyre.rotation.y=Math.PI/2;tyre.position.set(x+d*wr*.62,wr,wz);gear.add(tyre);
        const hub=new THREE.Mesh(new THREE.CylinderGeometry(wr*.42,wr*.42,wr*.36,14),metal);hub.rotation.z=Math.PI/2;hub.position.copy(tyre.position);gear.add(hub)}}
    if(!light){const door=new THREE.Mesh(new THREE.BoxGeometry(.08,top*.5,wr*2.4),white);door.position.set(x+Math.sign(x||1)*wr*1.25,top*.75,z);gear.add(door)}};
  leg(0,-len*.35,belly,1);for(const d of[-1,1])leg(d*Math.max(R*1.25,span*.085),len*.035,Math.max(belly*.9,wingY*(high?.4:1)),T.cat==='super'||T.cat==='quad'||T.cat==='wide'?3:1);
  const beacon=add(new THREE.Mesh(new THREE.SphereGeometry(Math.max(.18,R*.11),8,6),mat(0xff3030,{emissive:0xff0000})),0,cy+R*1.03,0);g.userData.beacon=beacon;
  return g;
}
