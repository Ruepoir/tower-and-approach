"use strict";
// highly detailed buildings for the ten busiest airports by passengers (ACI, 2025).
// Shapes, heights and roofs come from OpenStreetMap where mapped. Everything is merged
// into one mesh per surface so thousands of buildings stay fast on a phone.
const MAJOR=new Set(['KATL','OMDB','RJTT','KDFW','ZSPD','KORD','EGLL','LTFM','ZGGG','KDEN']);

// the tags that describe a building's shape, kept short for saving
function shapeTags(t){
  const n=v=>{const x=parseFloat(v);return isFinite(x)?x:undefined},o={};
  const set=(k,v)=>{if(v!==undefined&&v!=='')o[k]=v};
  set('h',n(t.height));set('mh',n(t.min_height));set('lv',n(t['building:levels']));set('ml',n(t['building:min_level']));
  set('rs',t['roof:shape']);set('rh',n(t['roof:height']));set('c',t['building:colour']);set('rc',t['roof:colour']);
  set('b',t['building']||t['building:part']);set('m',t['building:material']);
  return o;
}
// deterministic variety: the same building looks the same every time
const hashOf=p=>{let h=Math.abs(Math.round(p[0]*9173+p[1]*3571))%2147483646+1;return()=>(h=(h*16807)%2147483647)/2147483647};

function detailTextures(){
  const rect=(q,c,x,y,w,h)=>{q.fillStyle=c;q.fillRect(x,y,w,h)};
  const sky=(q,x,y,w,h,a,b)=>{const g=q.createLinearGradient(x,y,x+w*.4,y+h);g.addColorStop(0,a);g.addColorStop(1,b);rect(q,g,x,y,w,h)};
  // wall tiles are 6 m wide by one 4 m storey; drawn pale so each building can be tinted
  const curtain=texOf(192,128,q=>{sky(q,0,0,192,128,'#a9d0e8','#3d6685');for(let x=0;x<192;x+=48){sky(q,x+3,8,20,70,'#c4e2f2','#6c98b6');rect(q,'#e9edf0',x,0,3,128)}rect(q,'#dfe3e6',0,0,192,7);rect(q,'#aeb6bc',0,92,192,4);rect(q,'#34556f',0,96,192,28);rect(q,'#dfe3e6',0,124,192,4)});
  const office=texOf(192,128,q=>{rect(q,'#eeeae2',0,0,192,128);for(let x=10;x<192;x+=46){rect(q,'#8f8a82',x-2,26,34,70);sky(q,x,28,30,64,'#8fb4cc','#2c4658');rect(q,'#d9d6cf',x+14,28,2,64);rect(q,'#fbfaf6',x-4,96,38,5)}rect(q,'#c9c5bc',0,0,192,6)});
  const panel=texOf(192,128,q=>{rect(q,'#f1f0ec',0,0,192,128);q.fillStyle='#d2d1cc';for(let x=0;x<192;x+=32)q.fillRect(x,0,2,128);q.fillRect(0,62,192,2);q.fillRect(0,0,192,2);sky(q,4,30,184,22,'#7fa8c2','#35546a');for(let x=4;x<192;x+=23)rect(q,'#e4e3df',x,30,2,22)});
  const metal=texOf(192,128,q=>{rect(q,'#dde1e4',0,0,192,128);for(let x=0;x<192;x+=12){rect(q,'#b4bbc1',x,0,4,128);rect(q,'#f6f7f8',x+4,0,2,128)}rect(q,'#a9b0b6',0,62,192,2)});
  const brick=texOf(192,128,q=>{rect(q,'#e6d6c8',0,0,192,128);q.fillStyle='#cbb6a4';for(let y=0,r=0;y<128;y+=8,r++){q.fillRect(0,y,192,1);for(let x=r%2*8;x<192;x+=16)q.fillRect(x,y,1,8)}for(let x=14;x<192;x+=48){rect(q,'#f7f5f0',x-3,28,28,64);sky(q,x,31,22,58,'#7d9db3','#263b4b');rect(q,'#f7f5f0',x,58,22,3)}});
  const deck=texOf(192,128,q=>{rect(q,'#20252a',0,0,192,128);rect(q,'#d8d5cd',0,84,192,44);rect(q,'#bdbab2',0,120,192,8);for(let x=0;x<192;x+=64)rect(q,'#c9c6bf',x,0,8,128)});
  const base=texOf(192,128,q=>{rect(q,'#c3c6c8',0,0,192,128);rect(q,'#8c9296',0,0,192,10);rect(q,'#4a5258',14,36,60,92);for(let y=40;y<128;y+=9)rect(q,'#616a71',14,y,60,3);rect(q,'#2c4456',96,56,40,72);rect(q,'#c3c6c8',115,56,2,72);rect(q,'#e3b23c',150,86,28,42);rect(q,'#5a6167',154,90,20,38)});
  const door=texOf(128,128,q=>{rect(q,'#c6ccd1',0,0,128,128);for(let x=0;x<128;x+=16)rect(q,'#959da4',x,0,2,128);rect(q,'#6f777e',0,0,128,6);rect(q,'#6f777e',62,0,4,128);for(let x=6;x<128;x+=32)rect(q,'#4d6a7d',x,28,20,12)});
  // roof tiles are 10 m squares
  const speck=(q,n,c)=>{let s=7;q.fillStyle=c;for(let i=0;i<n;i++){s=(s*16807)%2147483647;const x=s%128;s=(s*16807)%2147483647;q.fillRect(x,s%128,2,2)}};
  const membrane=texOf(128,128,q=>{rect(q,'#dcdfe0',0,0,128,128);speck(q,500,'#c6cacc');q.fillStyle='#bfc4c7';q.fillRect(0,0,128,2);q.fillRect(0,0,2,128)});
  const seam=texOf(128,128,q=>{rect(q,'#e4e7e9',0,0,128,128);for(let x=0;x<128;x+=13){rect(q,'#b9c0c5',x,0,3,128);rect(q,'#f8f9fa',x+3,0,2,128)}});
  const tiles=texOf(128,128,q=>{rect(q,'#e8d8d0',0,0,128,128);for(let y=0;y<128;y+=8){rect(q,'#bda59a',0,y,128,2);for(let x=(y/8)%2*6;x<128;x+=12)rect(q,'#d0bbb0',x,y,1,8)}});
  return{curtain,office,panel,metal,brick,deck,base,door,membrane,seam,tiles,plain:null};
}
let DTEX=null;
// ---------- one growing mesh per surface ----------
function mesher(){
  const B={},C=new THREE.Color();
  const bucket=k=>B[k]||(B[k]={pos:[],uv:[],col:[],idx:[]});
  const vert=(b,p,u,c)=>{b.pos.push(p[0],p[1],p[2]);b.uv.push(u[0],u[1]);b.col.push(c.r,c.g,c.b);return b.pos.length/3-1};
  const M_={
    tri(k,col,a,b,c,ua=[0,0],ub=[1,0],uc=[0,1]){const q=bucket(k);C.set(col);const i=vert(q,a,ua,C),j=vert(q,b,ub,C),l=vert(q,c,uc,C);q.idx.push(i,j,l)},
    quad(k,col,a,b,c,d,u=[[0,0],[1,0],[1,1],[0,1]]){const q=bucket(k);C.set(col);const i=[a,b,c,d].map((p,n)=>vert(q,p,u[n],C));q.idx.push(i[0],i[1],i[2],i[0],i[2],i[3])},
    // a box centred on x,z standing on y, turned by angle r
    box(col,x,y,z,w,h,d,r=0){const c=Math.cos(r),s=Math.sin(r),P=(u,v,t)=>[x+u*c-t*s,y+v,z+u*s+t*c],a=w/2,b=d/2;
      const k='plain';M_.quad(k,col,P(-a,0,-b),P(a,0,-b),P(a,h,-b),P(-a,h,-b));M_.quad(k,col,P(a,0,b),P(-a,0,b),P(-a,h,b),P(a,h,b));
      M_.quad(k,col,P(a,0,-b),P(a,0,b),P(a,h,b),P(a,h,-b));M_.quad(k,col,P(-a,0,b),P(-a,0,-b),P(-a,h,-b),P(-a,h,b));M_.quad(k,col,P(-a,h,-b),P(a,h,-b),P(a,h,b),P(-a,h,b))},
    done(group){
      for(const[k,b]of Object.entries(B)){
        const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(b.pos,3));geo.setAttribute('uv',new THREE.Float32BufferAttribute(b.uv,2));geo.setAttribute('color',new THREE.Float32BufferAttribute(b.col,3));
        geo.setIndex(b.idx);const flatGeo=geo.toNonIndexed();flatGeo.computeVertexNormals();
        group.add(new THREE.Mesh(flatGeo,new THREE.MeshLambertMaterial({map:DTEX[k],vertexColors:true,side:THREE.DoubleSide})));geo.dispose()}
    }
  };
  return M_;
}
const inRing=(P,x,z)=>{let c=false;for(let i=0,j=P.length-1;i<P.length;j=i++){const a=P[i],b=P[j];if((a[1]>z)!==(b[1]>z)&&x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0])c=!c}return c};
const areaOf=P=>{let a=0;for(let i=0,j=P.length-1;i<P.length;j=i++)a+=P[j][0]*P[i][1]-P[i][0]*P[j][1];return a/2};
const centreOf=P=>[P.reduce((s,p)=>s+p[0],0)/P.length,P.reduce((s,p)=>s+p[1],0)/P.length];
// the tightest rectangle round a footprint: centre, long and short half sizes, direction
function fitBox(P){
  let best=null;
  for(let i=0;i<P.length;i++){const a=P[i],b=P[(i+1)%P.length],l=Math.hypot(b[0]-a[0],b[1]-a[1]);if(l<1)continue;
    const u=[(b[0]-a[0])/l,(b[1]-a[1])/l],v=[-u[1],u[0]],us=P.map(p=>p[0]*u[0]+p[1]*u[1]),vs=P.map(p=>p[0]*v[0]+p[1]*v[1]);
    const u0=Math.min(...us),u1=Math.max(...us),v0=Math.min(...vs),v1=Math.max(...vs),area=(u1-u0)*(v1-v0);
    if(!best||area<best.area){const cu=(u0+u1)/2,cv=(v0+v1)/2;best={area,c:[u[0]*cu+v[0]*cv,u[1]*cu+v[1]*cv],u,v,a:(u1-u0)/2,b:(v1-v0)/2}}
    if(P.length>80&&i>40)break}
  if(best&&best.b>best.a)best={...best,u:best.v,v:[-best.u[0],-best.u[1]],a:best.b,b:best.a};
  return best;
}
// ---------- roofs ----------
function shapedRoof(m,O,shape,y,rh,col,wallCol){
  const P=(s,t,h)=>[O.c[0]+O.u[0]*s*O.a+O.v[0]*t*O.b,y+h,O.c[1]+O.u[1]*s*O.a+O.v[1]*t*O.b],tex=shape==='round'?'seam':'tiles';
  const uv=(w,h)=>[[0,0],[w/8,0],[w/8,h/8],[0,h/8]];
  if(shape==='round'){
    const N=10,prof=i=>{const q=Math.PI*i/N;return[-Math.cos(q),Math.sin(q)*rh]};
    for(let i=0;i<N;i++){const[t0,h0]=prof(i),[t1,h1]=prof(i+1);m.quad(tex,col,P(-1,t0,h0),P(1,t0,h0),P(1,t1,h1),P(-1,t1,h1),uv(O.a*2,O.b*2/N*1.6));
      for(const s of[-1,1])m.tri('plain',wallCol,P(s,0,0),P(s,t0,h0),P(s,t1,h1))}
    for(let s=-1;s<=1.001;s+=Math.min(1,12/O.a))for(let i=0;i<N;i++){const[t0,h0]=prof(i),[t1,h1]=prof(i+1); // steel ribs
      m.quad('plain','#9aa3aa',P(s,t0,h0+.25),P(s+.6/O.a,t0,h0+.25),P(s+.6/O.a,t1,h1+.25),P(s,t1,h1+.25))}
  }else if(shape==='skillion'){
    m.quad(tex,col,P(-1,-1,0),P(1,-1,0),P(1,1,rh),P(-1,1,rh),uv(O.a*2,O.b*2));
    m.quad('plain',wallCol,P(-1,1,0),P(1,1,0),P(1,1,rh),P(-1,1,rh));for(const s of[-1,1])m.tri('plain',wallCol,P(s,-1,0),P(s,1,0),P(s,1,rh));
  }else{ // gabled and hipped
    const e=shape==='hipped'?Math.max(0,1-O.b/O.a):1;
    for(const t of[-1,1])m.quad(tex,col,P(-1,t,0),P(1,t,0),P(e,0,rh),P(-e,0,rh),uv(O.a*2,Math.hypot(O.b,rh)));
    for(const s of[-1,1])m.tri(shape==='hipped'?tex:'plain',shape==='hipped'?col:wallCol,P(s,-1,0),P(s,1,0),P(s*e,0,rh));
    m.box('#8d8f91',O.c[0],y+rh-.1,O.c[1],e*O.a*2,.35,.5,Math.atan2(O.u[1],O.u[0]));
  }
}
function roofKit(m,P,y,area,kind,rnd,O){
  const spot=()=>{for(let i=0;i<12;i++){const x=O.c[0]+O.u[0]*(rnd()*2-1)*O.a+O.v[0]*(rnd()*2-1)*O.b,z=O.c[1]+O.u[1]*(rnd()*2-1)*O.a+O.v[1]*(rnd()*2-1)*O.b;
    if(inRing(P,x,z)&&inRing(P,x+4,z+4)&&inRing(P,x-4,z-4))return[x,z]}return null};
  const r=Math.atan2(O.u[1],O.u[0]),n=Math.min(kind==='terminal'?70:14,Math.floor(area/(kind==='terminal'?450:350)));
  for(let i=0;i<n;i++){const s=spot();if(!s)continue;const[x,z]=s,pick=rnd();
    if(pick<.45){ // air handling unit with fans on a frame
      m.box('#5d646a',x,y,z,6.4,.4,3.4,r);m.box('#c3c8cc',x,y+.4,z,6,2,3,r);
      for(const d of[-1.6,1.6])m.box('#3c4247',x+Math.cos(r)*d,y+2.4,z+Math.sin(r)*d,1.8,.35,1.8,r)}
    else if(pick<.65){m.box('#b5babe',x,y+.5,z,11,.9,1.2,r);m.box('#b5babe',x+Math.cos(r)*5.5,y,z+Math.sin(r)*5.5,1.4,1.6,1.4,r)} // duct run
    else if(pick<.85&&kind==='terminal'){m.box('#dfe4e8',x,y,z,9,.5,3.2,r);m.box('#6d9dbd',x,y+.5,z,8.4,.5,2.6,r)} // skylight
    else if(pick<.93){m.box('#d8d5cd',x,y,z,4,3,4,r);m.box('#5a6167',x,y+3,z,4.4,.3,4.4,r)} // stair head
    else{m.box('#6f777e',x,y,z,.25,7,.25);m.box('#6f777e',x,y+5,z,2,.15,.15,r);m.box('#e23b2e',x,y+7,z,.45,.45,.45)}
  }
}
// ---------- one building ----------
const PALETTE={terminal:['#ffffff','#eef4f8','#f6f2ea'],hangar:['#e8ecef','#d5dde6','#e9e4d6','#c7d2cc'],office:['#f2ede2','#dfe4ea','#e9d9c4','#cfd8d2','#f7f7f5'],brick:['#d9a58a','#c98d74','#e3c2a0','#b98a7a'],house:['#efe6d8','#e3d3c0','#f4f1ea','#d5cabb']};
function oneBuilding(m,a,P,kind,y0,icao,covered){
  const t=a.t||{},rnd=hashOf(centreOf(P)),area=Math.abs(areaOf(P)),pick=l=>l[rnd()*l.length|0];
  const b=t.b||'',terminal=kind==='terminal',hangar=kind==='hangar'||b==='hangar',parking=/parking|garage/.test(b)&&area>300,house=/^(house|residential|apartments|detached|semidetached_house|terrace)$/.test(b);
  const h=Math.min(330,t.h||(t.lv?t.lv*(terminal?4.5:3.4)+1:terminal?(area<2500?9:area<20000?16:23):hangar?(area<800?8:area<5000?14:22):parking?14:house?6:area<400?5:area<3000?8+rnd()*4:11+rnd()*9));
  const mh=Math.min(h-1,t.mh??(t.ml?t.ml*3.4:0));
  let shape=t.rs||(hangar&&area>900?'round':house?'gabled':terminal&&icao==='OMDB'&&area>15000?'round':'flat');
  if(shape==='onion')shape='dome';if(/pitched|saltbox|gambrel|mansard/.test(shape))shape='gabled';if(shape==='half-hipped')shape='hipped';
  const O=fitBox(P);if(!O)return;
  if(/gabled|hipped|round|skillion/.test(shape)&&area/(O.a*O.b*4)<.72)shape='flat';
  const rh=shape==='flat'?0:Math.min(t.rh||(shape==='dome'?O.b:O.b*(shape==='round'?.35:.45)),(h-mh)*.6,shape==='dome'?40:16);
  const eave=y0+h-rh,base=y0+mh;
  const tex=parking?'deck':terminal?'curtain':hangar?'metal':house?'brick':b==='industrial'||b==='warehouse'?'metal':area>2500&&rnd()<.5?'panel':rnd()<.3?'brick':'office';
  const col=t.c&&CSS.supports('color',t.c)?t.c:pick(terminal?PALETTE.terminal:hangar||tex==='metal'?PALETTE.hangar:tex==='brick'?PALETTE.brick:house?PALETTE.house:PALETTE.office);
  const roofCol=t.rc&&CSS.supports('color',t.rc)?t.rc:shape==='gabled'||shape==='hipped'?pick(['#a9644f','#8a6a5c','#6e767d']):shape==='flat'?pick(['#ffffff','#e3e5e6','#cfd3d5']):'#e8ecef';
  const big=area>600,sign=areaOf(P)>0?1:-1;
  if(!covered){
    // walls, one texture tile per storey, with a taller ground floor on big buildings
    const plinth=base<=y0&&big&&!parking&&eave-base>6?4.5:0,storey=terminal?4.5:parking?3:3.5,floors=Math.max(1,Math.round((eave-base-plinth)/storey));
    let run=0,columns=0;
    P.forEach((p,i)=>{const q=P[(i+1)%P.length],dx=q[0]-p[0],dz=q[1]-p[1],l=Math.hypot(dx,dz);if(l<.05)return;
      const nx=dz/l*sign,nz=-dx/l*sign,ang=Math.atan2(dz,dx),mid=[(p[0]+q[0])/2,(p[1]+q[1])/2];
      const wall=(k,c,a0,a1,v,off=0)=>m.quad(k,c,[p[0]+nx*off,a0,p[1]+nz*off],[q[0]+nx*off,a0,q[1]+nz*off],[q[0]+nx*off,a1,q[1]+nz*off],[p[0]+nx*off,a1,p[1]+nz*off],[[run/6,0],[(run+l)/6,0],[(run+l)/6,v],[run/6,v]]);
      if(plinth)wall('base',terminal?'#dfe3e6':col,base,base+plinth,1);
      wall(tex,col,base+plinth,eave,floors);
      if(big&&l>3){
        const ledge=(yy,out,th,c)=>m.box(c,mid[0]+nx*out/2,yy,mid[1]+nz*out/2,l,th,out,ang);
        if(plinth)ledge(base+plinth-.3,terminal?2.6:.7,.45,terminal?'#f2f4f5':'#a9aeb2'); // canopy over the ground floor
        if(terminal)for(let f=1;f<floors;f++)ledge(base+plinth+(eave-base-plinth)*f/floors-.15,.55,.3,'#dfe4e8');
        ledge(eave-.5,terminal?1.8:.45,.55,terminal?'#f7f8f9':'#d6d3cc'); // cornice
        // columns and pilasters
        const every=terminal?12:hangar?9:l>20?8:0;
        if(every&&columns<400)for(let d=every/2;d<l;d+=every,columns++){const x=p[0]+dx/l*d+nx*(terminal?1.3:.25),z=p[1]+dz/l*d+nz*(terminal?1.3:.25);
          m.box(terminal?'#e6eaed':hangar?'#8f989f':'#cfcabf',x,base,z,terminal?.55:.45,eave-base,terminal?.55:.5,ang)}
      }
      run+=l});
    // hangar doors on the longest side
    if(hangar&&area>500){let e=0,best=0;P.forEach((p,i)=>{const q=P[(i+1)%P.length],l=Math.hypot(q[0]-p[0],q[1]-p[1]);if(l>best){best=l;e=i}});
      const p=P[e],q=P[(e+1)%P.length],nx=(q[1]-p[1])/best*sign,nz=-(q[0]-p[0])/best*sign,at=(f,h_,o)=>[p[0]+(q[0]-p[0])*f+nx*o,h_,p[1]+(q[1]-p[1])*f+nz*o],dh=base+(eave-base)*.82;
      m.quad('door','#ffffff',at(.06,base,.7),at(.94,base,.7),at(.94,dh,.7),at(.06,dh,.7),[[0,0],[best*.88/14,0],[best*.88/14,1],[0,1]]);
      m.box('#59626a',(p[0]+q[0])/2+nx*.9,dh,(p[1]+q[1])/2+nz*.9,best*.9,1,.8,Math.atan2(q[1]-p[1],q[0]-p[0]))}
  }
  if(shape==='dome'){const c=O.c,N=20,R=6;
    for(let j=0;j<R;j++){const f0=j/R*Math.PI/2,f1=(j+1)/R*Math.PI/2;for(let i=0;i<N;i++){const g0=i/N*Math.PI*2,g1=(i+1)/N*Math.PI*2,V_=(f,g)=>[c[0]+Math.cos(f)*Math.cos(g)*O.b,eave+Math.sin(f)*rh,c[1]+Math.cos(f)*Math.sin(g)*O.b];
      m.quad('seam',roofCol,V_(f0,g0),V_(f0,g1),V_(f1,g1),V_(f1,g0))}}}
  else if(shape==='pyramidal'||shape==='cone'){const c=O.c;P.forEach((p,i)=>{const q=P[(i+1)%P.length];m.tri('tiles',roofCol,[p[0],eave,p[1]],[q[0],eave,q[1]],[c[0],eave+rh,c[1]],[0,0],[2,0],[1,2])})}
  else if(shape!=='flat')shapedRoof(m,O,shape,eave,rh,roofCol,col);
  if(shape==='flat'||shape==='dome'||shape==='pyramidal'||shape==='cone'){
    const pts=P.map(p=>new THREE.Vector2(p[0],p[1]));
    for(const f of THREE.ShapeUtils.triangulateShape(pts,[])){const[i,j,k]=f.map(n=>P[n]);m.tri('membrane',shape==='flat'?roofCol:'#d5d8da',[i[0],eave,i[1]],[j[0],eave,j[1]],[k[0],eave,k[1]],[i[0]/10,i[1]/10],[j[0]/10,j[1]/10],[k[0]/10,k[1]/10])}
  }
  if(shape==='flat'&&!covered){
    if(area>150)P.forEach((p,i)=>{const q=P[(i+1)%P.length],l=Math.hypot(q[0]-p[0],q[1]-p[1]);if(l>1.5)m.box(parking?'#d8d5cd':'#e8eaeb',(p[0]+q[0])/2,eave,(p[1]+q[1])/2,l,1.1,.4,Math.atan2(q[1]-p[1],q[0]-p[0]))});
    if(parking){const r=Math.atan2(O.u[1],O.u[0]),cars=['#c0392b','#ecf0f1','#2c3e50','#7f8c8d','#2980b9'];let n=0; // cars on the top deck
      for(let s=-O.a+4;s<O.a-4&&n<80;s+=3.2)for(let q=-O.b+5;q<O.b-5&&n<80;q+=12){const x=O.c[0]+O.u[0]*s+O.v[0]*q,z=O.c[1]+O.u[1]*s+O.v[1]*q;if(rnd()<.5&&inRing(P,x,z)){n++;m.box(pick(cars),x,eave,z,1.9,.8,4.3,r);m.box('#26323c',x,eave+.8,z,1.7,.6,2.3,r)}}}
    else if(area>500)roofKit(m,P,eave,area,kind,rnd,O);
    // Denver's main terminal is famous for its white tent roof
    if(icao==='KDEN'&&terminal&&area>30000){const r=Math.atan2(O.u[1],O.u[0]);
      for(let s=-O.a+22;s<O.a-15;s+=34)for(const q of[-.45,.45]){const x=O.c[0]+O.u[0]*s+O.v[0]*q*O.b,z=O.c[1]+O.u[1]*s+O.v[1]*q*O.b;if(!inRing(P,x,z))continue;
        const ring=[...Array(8)].map((_,i)=>{const g=i*Math.PI/4+r;return[x+Math.cos(g)*22,z+Math.sin(g)*22]}),top=eave+22+(Math.round(s/34)&1)*8;
        ring.forEach((p,i)=>{const p2=ring[(i+1)%8],mid=(u,f)=>[u[0]+(x-u[0])*f,eave+5,u[1]+(z-u[1])*f],a_=mid(p,.55),b_=mid(p2,.55);
          m.quad('plain','#f6f6f2',[p[0],eave,p[1]],[p2[0],eave,p2[1]],b_,a_);m.tri('plain',i%2?'#ffffff':'#e9ebe6',a_,b_,[x,top,z])})}}
  }
}
function detailedBuildings(group,areas,icao,y){
  DTEX=DTEX||detailTextures();
  const m=mesher(),metres=a=>{const P=a.p.map(p=>[p[0]*NM,p[1]*NM]);if(P.length>2&&Math.hypot(P[0][0]-P[P.length-1][0],P[0][1]-P[P.length-1][1])<.5)P.pop();return P};
  const list=areas.filter(a=>a.k!=='apron').map(a=>({a,P:metres(a)})).filter(o=>o.P.length>2&&Math.abs(areaOf(o.P))>12);
  // where a building is mapped in sections, the sections replace its plain outline walls
  const parts=list.filter(o=>o.a.k==='part').map(o=>({c:centreOf(o.P),area:Math.abs(areaOf(o.P)),ground:!(o.a.t?.mh||o.a.t?.ml)}));
  for(const o of list){
    let covered=false;
    if(o.a.k!=='part'&&parts.length){const xs=o.P.map(p=>p[0]),zs=o.P.map(p=>p[1]),x0=Math.min(...xs),x1=Math.max(...xs),z0=Math.min(...zs),z1=Math.max(...zs);let sum=0;
      for(const p of parts)if(p.ground&&p.c[0]>=x0&&p.c[0]<=x1&&p.c[1]>=z0&&p.c[1]<=z1&&inRing(o.P,p.c[0],p.c[1]))sum+=p.area;
      covered=sum>Math.abs(areaOf(o.P))*.6}
    if(covered)continue;
    try{oneBuilding(m,o.a,o.P,o.a.k,y,icao,false)}catch(e){console.warn('building',e)}
  }
  m.done(group);
}
// ---------- each of the ten has its own control tower ----------
const TOWERS={ // height m, shaft radius at base and top, cab radius, style
 KATL:[121,7,6,13,'rings'],OMDB:[87,9,5,12,'curve'],RJTT:[116,8,5,13,'lattice'],KDFW:[100,6,6,11,'rings'],ZSPD:[90,7,4,12,'flare'],
 KORD:[79,5,5,11,'fins'],EGLL:[87,2.4,2.4,13,'mast'],LTFM:[95,9,5,14,'tulip'],ZGGG:[106,6,4,12,'flare'],KDEN:[100,8,6,13,'fins']};
function landmarkTower(icao){
  const[H,r0,r1,rc,style]=TOWERS[icao],g=new THREE.Group(),concrete=mat(0xe1dfd8),white=mat(0xf3f4f2),steel=mat(0x8d969e),dark=mat(0x35495a),glass=mat(0x1d4a66,{shininess:160,specular:0x99bbcc,transparent:true,opacity:.88});
  const V3=(x,y,z)=>new THREE.Vector3(x,y,z),ring=(r,y,th=.15)=>{const t=new THREE.Mesh(new THREE.TorusGeometry(r,th,6,48),steel);t.rotation.x=Math.PI/2;t.position.y=y;g.add(t)};
  const cab=H-12; // floor of the control room
  box(g,30,7,20,textures().building,0,3.5,0);box(g,32,.8,22,white,0,7.4,0);
  if(style==='tulip'){ // Istanbul: a swelling tulip
    const pts=[[9,0],[6.5,20],[5,45],[5.2,60],[7,70],[11,78],[14,84]].map(([r,y])=>new THREE.Vector2(r,y*cab/84));
    g.add(new THREE.Mesh(new THREE.LatheGeometry(pts,32),mat(0xf0efe9,{side:THREE.DoubleSide})));
    for(let i=0;i<8;i++){const a=i*Math.PI/4;for(let j=2;j<pts.length-1;j++)bar(g,V3(Math.cos(a)*pts[j].x,pts[j].y,Math.sin(a)*pts[j].x),V3(Math.cos(a)*pts[j+1].x,pts[j+1].y,Math.sin(a)*pts[j+1].x),.25,dark,6)}
  }else if(style==='mast'){ // Heathrow: slim mast held by cables, lift beside it
    cyl(g,r0,r0,cab,white,cab/2,24);box(g,2.6,cab,2.6,steel,3.4,cab/2,0);for(let y=6;y<cab;y+=5)box(g,2.8,1.4,2.8,glass,3.4,y,0);
    for(let i=0;i<3;i++){const a=i*Math.PI*2/3+.5;bar(g,V3(Math.cos(a)*r0,cab*.72,Math.sin(a)*r0),V3(Math.cos(a)*34,0,Math.sin(a)*34),.16,steel,5)}
  }else if(style==='lattice'){ // Haneda: braced white frame round a core
    cyl(g,3.5,3.5,cab,concrete,cab/2,16);const at=(i,y)=>{const a=i*Math.PI/3,r=r0+(r1-r0)*y/cab+2;return V3(Math.cos(a)*r,y,Math.sin(a)*r)};
    for(let y=0;y<cab-1;y+=cab/8)for(let i=0;i<6;i++){const y1=y+cab/8;bar(g,at(i,y),at(i,y1),.45,white,8);bar(g,at(i,y),at(i+1,y1),.2,white,5);bar(g,at(i,y1),at(i+1,y1),.25,white,6)}
  }else if(style==='curve'){ // Dubai: tapering curved shell with a dark glass spine
    const pts=[[r0,0],[r0*.72,cab*.3],[r1,cab*.65],[r1*1.15,cab*.85],[rc*.8,cab]].map(([r,y])=>new THREE.Vector2(r,y));
    g.add(new THREE.Mesh(new THREE.LatheGeometry(pts,32),mat(0xf2efe6,{side:THREE.DoubleSide})));for(let y=8;y<cab*.82;y+=6){const r=y<cab*.3?r0-(r0*.28)*y/(cab*.3):y<cab*.65?r0*.72+(r1-r0*.72)*(y-cab*.3)/(cab*.35):r1*1.05;box(g,3,3.4,1,dark,0,y,r)}
  }else{
    cyl(g,r1,r0,cab,concrete,cab/2,style==='fins'?8:28);
    for(let y=10;y<cab-4;y+=style==='rings'?9:6){box(g,1.3,3,(r0+(r1-r0)*y/cab)*2+.3,dark,0,y,0);if(style==='rings')ring(r0+(r1-r0)*y/cab+.15,y+4,.22)}
    if(style==='fins')for(let i=0;i<4;i++){const a=i*Math.PI/2+Math.PI/4;bar(g,V3(Math.cos(a)*(r0+1.6),0,Math.sin(a)*(r0+1.6)),V3(Math.cos(a)*(r1+.6),cab,Math.sin(a)*(r1+.6)),.7,white,6)}
    if(style==='flare'){const n=12;for(let i=0;i<n;i++){const a=i*Math.PI*2/n;bar(g,V3(Math.cos(a)*r1,cab*.72,Math.sin(a)*r1),V3(Math.cos(a)*rc,cab,Math.sin(a)*rc),.35,white,6)}}
  }
  cyl(g,rc,rc*.6,4,concrete,cab-1,16);cyl(g,rc+1,rc+1,.7,white,cab+1.3,16);
  for(let i=0;i<32;i++){const a=i*Math.PI/16;bar(g,V3(Math.cos(a)*(rc+.8),cab+1.6,Math.sin(a)*(rc+.8)),V3(Math.cos(a)*(rc+.8),cab+3,Math.sin(a)*(rc+.8)),.07,steel,4)}ring(rc+.8,cab+3,.1);
  const r=rc*.78;cyl(g,r*1.18,r,6.5,glass,cab+4.9,16); // cab glass leans outwards
  for(let i=0;i<16;i++){const a=i*Math.PI/8+Math.PI/16;bar(g,V3(Math.sin(a)*r,cab+1.6,Math.cos(a)*r),V3(Math.sin(a)*r*1.19,cab+8.2,Math.cos(a)*r*1.19),.14,white,5)}
  cyl(g,r*1.3,r*1.22,1.4,white,cab+8.9,16);cyl(g,r*.4,r*.65,2,concrete,cab+10.6,16);
  for(const[x,z,h]of[[0,0,13],[2.5,1.5,7],[-2.5,-1.5,5]])bar(g,V3(x,cab+11,z),V3(x,cab+11+h,z),.18,steel,6);
  box(g,3.5,.7,.5,mat(0xe04a2f),0,cab+16,0);
  const beacon=new THREE.Mesh(new THREE.SphereGeometry(.9,10,8),mat(0xff3030,{emissive:0xff0000}));beacon.position.y=cab+25;g.add(beacon);
  g.userData.eye=cab+12; // the tower camera looks from just above the roof
  return g;
}
