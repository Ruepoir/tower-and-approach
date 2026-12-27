"use strict";
const $=id=>document.getElementById(id);
const rnd=a=>a[Math.random()*a.length|0];
const norm=d=>(d%360+360)%360, diff=(a,b)=>((b-a+540)%360)-180;
const vec=b=>[Math.sin(b*Math.PI/180),-Math.cos(b*Math.PI/180)];
const bearing=(dx,dy)=>norm(Math.atan2(dx,-dy)*180/Math.PI);
const hd=h=>String(Math.round(norm(h))||360).padStart(3,'0');
const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const DIGIT=['zero','one','two','three','four','five','six','seven','eight','niner'];
const spell=s=>String(s).split('').map(c=>DIGIT[c]||{L:'left',R:'right',C:'centre'}[c]||c).join(' ');
const altText=a=>a>=10000?'flight level '+Math.round(a/100):Math.round(a)+' feet';
const altShort=a=>a>=10000?'FL'+Math.round(a/100):String(Math.round(a/100)*100);

let S=null;            // the running session
let AP=null;           // the airport in use
const opts=Object.assign({sound:true,voice:true,level:2,best:{},last:null},(()=>{try{return JSON.parse(localStorage.getItem('tower2')||'{}')}catch(e){return{}}})());
const saveOpts=()=>{try{localStorage.setItem('tower2',JSON.stringify(opts))}catch(e){}};

let ac=null;
function wake(){try{ac=ac||new(window.AudioContext||window.webkitAudioContext)();ac.resume();speechSynthesis.speak(new SpeechSynthesisUtterance(''))}catch(e){}}
function beep(f,t=.1){if(!opts.sound||!ac)return;const o=ac.createOscillator(),v=ac.createGain();o.frequency.value=f;v.gain.value=.05;o.connect(v).connect(ac.destination);o.start();o.stop(ac.currentTime+t)}
function speak(text,id){const v=window.speechSynthesis;if(!opts.sound||!opts.voice||!v)return;if(v.pending)v.cancel();
  const u=new SpeechSynthesisUtterance(text.replace(/\d+[LRC]?\b/g,m=>spell(m)));u.lang='en-GB';u.rate=1.2;
  u.pitch=id?.6+(id.split('').reduce((a,c)=>a+c.charCodeAt(0),0)%9)/10:1;v.speak(u)}
function log(t,cls,id){if(!S)return;S.log.push({t,cls});S.log=S.log.slice(-5);(S.history=S.history||[]).push({t,cls});if(S.history.length>80)S.history.shift();speak(t,id);
  $('radio').replaceChildren(...S.log.map(m=>{const e=document.createElement('div');e.textContent=m.t;if(m.cls)e.className=m.cls;return e}))}
// the controller transmits, then the pilot reads it back
const tx_=(p,say,back)=>{log(p.id+', '+say+'.');S.replies.push({at:S.t+1.2,t:(back||say)+', '+p.id+'.',id:p.id})};
const pilot=(p,t,bad)=>log(p.id+': '+t,bad?'bad':'pilot',p.id);
function mistake(msg,n=1){S.errors+=n;log(msg,'bad');beep(180,.35)}
function points(n){S.score+=n}

let DB=null,COAST=[];
async function loadData(){
  const [a,c]=await Promise.all([fetch('data/airports.json').then(r=>r.json()),fetch('data/coast.json').then(r=>r.json())]);
  DB=a.map(r=>({icao:r[0],iata:r[1],name:r[2],city:r[3],cc:r[4],lat:r[5],lon:r[6],elev:r[7],rw:r[8],nav:r[9],freq:r[10]}));COAST=c;
}
// local flat map in nautical miles, x east, y south
function project(a){
  const k=Math.cos(a.lat*Math.PI/180);
  const P=(lat,lon)=>[((lon-a.lon+540)%360-180)*60*k,-(lat-a.lat)*60];
  const runways=a.rw.map(r=>{
    const le=P(r[2],r[3]),he=P(r[4],r[5]),len=dist(le,he),h=bearing(he[0]-le[0],he[1]-le[1]),w=r[6]/6076;
    const u=vec(h),at=(p,d,s)=>[p[0]+u[0]*d*s,p[1]+u[1]*d*s];
    return{le,he,len,w,ends:[{id:r[0],hdg:h,at:le,far:he,thr:at(le,r[7]/6076,1)},{id:r[1],hdg:norm(h+180),at:he,far:le,thr:at(he,r[8]/6076,-1)}]};
  }).filter(r=>r.len>.3).sort((p,q)=>q.len-p.len);
  const fixes=a.nav.map(n=>{const[x,y]=P(n[2],n[3]);return{id:n[0],type:n[1],name:n[4],x,y}});
  return{...a,P,runways,fixes,k};
}
