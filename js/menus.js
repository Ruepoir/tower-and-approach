"use strict";
// ---------- menus: home, airport setup, settings, career, help, pause and results ----------
const TRAFFIC={short:{name:'Short',k:.5},standard:{name:'Standard',k:1},long:{name:'Long',k:2},endless:{name:'Endless',k:Infinity}};
const WEATHER={random:{name:'Random'},calm:{name:'Calm'},windy:{name:'Windy'}};
Object.assign(opts,{traffic:opts.traffic||'standard',weather:opts.weather||'random'});
opts.rwy=opts.rwy||{};opts.stats=Object.assign({shifts:0,handled:0,points:0,stars:0,clean:0},opts.stats);
const RANKS=[[0,'Trainee'],[1500,'Assistant controller'],[5000,'Controller'],[12000,'Senior controller'],[25000,'Watch supervisor'],[50000,'Chief of air traffic']];
const rankOf=p=>{let i=0;while(RANKS[i+1]&&p>=RANKS[i+1][0])i++;return{name:RANKS[i][1],next:RANKS[i+1]}};
const head=(title,back)=>`<div class="top">${back?'<button data-back>‹ Back</button>':''}<h1>${title}</h1></div>`;
const seg=(key,choices,value)=>`<div class="seg">${choices.map(([v,l])=>`<button data-set="${key}" data-v="${v}" class="${String(value)===String(v)?'on':''}">${l}</button>`).join('')}</div>`;
const onSet=fn=>on('[data-set]',b=>fn(b.dataset.set,b.dataset.v));
const nav=here=>`<div class="tabs">${[['home','Play'],['finder','Airports'],['career','Career'],['settings','Settings'],['how','Help']].map(([k,l])=>`<button data-tab="${k}" class="${k===here?'on':''}">${l}</button>`).join('')}</div>`;
const onNav=()=>on('[data-tab]',b=>({home,finder,career,settings:()=>settings(home),how:()=>how(home)})[b.dataset.tab]());

function home(){
  S=null;$('game').hidden=true;window.speechSynthesis?.cancel();
  const last=opts.last&&opts.saved[opts.last.icao]&&DB.find(a=>a.icao===opts.last.icao);
  const mine=DB.filter(a=>opts.saved[a.icao]),r=rankOf(opts.stats.points);
  show(`<div class="scope"></div><h1 style="text-align:center">Tower and Approach</h1><p style="text-align:center">${r.name} · ${opts.stats.points} points</p>`+
    (last?big('data-resume','Continue',`${esc(last.name)}, ${POS[opts.last.pos].name}`,'go'):'')+
    big('data-find','Find an airport',`${DB.length} large airports to download`,last?'':'go')+
    (mine.length?'<h2>Your airports</h2>'+mine.map(a=>big(`data-ap="${a.icao}"`,esc(a.name),`${a.icao} ${a.iata}  ${esc(a.city)}${MAJOR.has(a.icao)?'  · detailed buildings':''}`)).join(''):'')+
    '<p style="font-size:11px">Airports, runways and beacons: OurAirports. Taxiways and buildings: © OpenStreetMap contributors. Imagery: NASA GIBS, Sentinel-2 cloudless by EOX when online. Terrain: Mapzen tiles on AWS. Coast: Natural Earth. Aircraft: FlightGear authors, GPL-2.0. Traffic is made up and this is a game, not for real navigation.</p>'+nav('home'));
  on('[data-resume]',()=>start(last,opts.last.pos));on('[data-find]',finder);on('[data-ap]',b=>airport(b.dataset.ap));onNav();
}
function finder(){
  show(head('Airports')+`<input id="q" placeholder="Name, city or code" autocomplete="off" autocorrect="off"><div id="res" class="page"></div>`+nav('finder'));
  const pop=['EGLL','KATL','OMDB','RJTT','KDFW','KORD','LTFM','KDEN','LFPG','EHAM','LSZH','LOWI','LPMA'];
  const fill=()=>{const q=$('q').value.trim().toLowerCase();
    const list=q?DB.filter(a=>(a.icao+' '+a.iata+' '+a.name+' '+a.city).toLowerCase().includes(q)).sort((a,b)=>(b.iata.toLowerCase()===q||b.icao.toLowerCase()===q)-(a.iata.toLowerCase()===q||a.icao.toLowerCase()===q)).slice(0,30):pop.map(c=>DB.find(a=>a.icao===c)).filter(Boolean);
    $('res').innerHTML=(q?'':'<h2>Popular</h2>')+(list.map(a=>big(`data-ap="${a.icao}"`,esc(a.name),`${a.icao} ${a.iata}  ${esc(a.city)}, ${a.cc}${opts.saved[a.icao]?'  ✓ downloaded':''}`)).join('')||'<p>No large airport matches that.</p>');
    on('#res [data-ap]',b=>airport(b.dataset.ap))};
  $('q').oninput=fill;fill();onNav();
}
function airport(icao){
  const a=DB.find(x=>x.icao===icao),s=opts.saved[icao],keep=screen.querySelector('[data-airport="'+icao+'"]')?screen.scrollTop:0;
  const info=head(esc(a.name),true)+`<p data-airport="${icao}">${a.icao} ${a.iata} · ${esc(a.city)}, ${a.cc} · elevation ${a.elev} ft<br>Runways: ${a.rw.map(r=>r[0]+'/'+r[1]).join(', ')}<br>${[['gnd','Ground'],['twr','Tower'],['app','Approach'],['dep','Departure']].filter(k=>a.freq[k[0]]).map(k=>k[1]+' '+a.freq[k[0]]).join(' · ')}</p>`;
  if(!s)show(info+big('data-dl','Download this airport','Maps, terrain, taxiways and aircraft. Then it works offline.','go'));
  else{const ends=a.rw.flatMap(r=>[r[0],r[1]]).slice(0,8);
    show(info+'<h2>Start a shift</h2>'+['app','dep','gnd'].map(k=>big(`data-pos="${k}" ${k==='gnd'&&!s.ground?'disabled':''}`,POS[k].name,k==='gnd'&&!s.ground?'Taxiway data is missing. Retry it below while online.':POS[k].blurb+(opts.best[icao+k]?` Best ${opts.best[icao+k]}.`:''),'go')).join('')+
    '<h2>Difficulty</h2>'+seg('level',[1,2,3].map(l=>[l,LEVELS[l].name]),opts.level)+
    '<h2>Shift length</h2>'+seg('traffic',Object.entries(TRAFFIC).map(([k,v])=>[k,v.name]),opts.traffic)+
    '<h2>Weather</h2>'+seg('weather',Object.entries(WEATHER).map(([k,v])=>[k,v.name]),opts.weather)+
    '<h2>Runway in use</h2>'+seg('rwy',[['','Auto'],...ends.map(e=>[e,e])],opts.rwy[icao]||'')+
    '<h2>Storage</h2>'+big('data-dl',s.ground?'Update download':'Retry taxiway download','Adds anything new. Needs a connection')+big('data-del','Delete download','Frees the space on your phone'))}
  screen.scrollTop=keep;
  on('[data-back]',home);
  onSet((k,v)=>{if(k==='rwy')opts.rwy[icao]=v;else opts[k]=k==='level'?+v:v;saveOpts();airport(icao)});
  on('[data-pos]',b=>start(a,b.dataset.pos));
  on('[data-del]',async()=>{delete opts.saved[icao];if(opts.last?.icao===icao)opts.last=null;saveOpts();await forget(a);airport(icao)});
  on('[data-dl]',async b=>{const label=b.querySelector('small');screen.querySelectorAll('button').forEach(x=>x.disabled=true);
    try{const r=await download(a,t=>label.textContent=t);
      if(r.failed>r.total*.03)throw new Error(r.failed+' map pieces failed');
      opts.saved[icao]={ground:r.ground};saveOpts();airport(icao)}
    catch(e){screen.querySelectorAll('button').forEach(x=>x.disabled=false);label.textContent='Download failed ('+e.message+'). Check your connection and tap to retry.'}});
}
function settings(back){
  const onoff=[['true','On'],['false','Off']],flag=k=>opts[k]!==false;
  const keep=screen.querySelector('[data-settings]')?screen.scrollTop:0;
  show(head('Settings',true)+'<h2 data-settings>Sound</h2>'+seg('sound',onoff,flag('sound'))+'<h2>Pilot voices</h2>'+seg('voice',onoff,flag('voice'))+
    '<h2>Labels in 3D</h2>'+seg('labels',onoff,flag('labels'))+'<h2>Keep the selected aircraft centred</h2>'+seg('follow',onoff,flag('follow'))+
    '<h2>Emergencies</h2>'+seg('emergencies',onoff,flag('emergencies'))+
    '<h2>3D detail at the ten busiest airports</h2>'+seg('detail',[['true','High'],['false','Faster']],flag('detail'))+'<p>Choose Faster if 3D is slow or the phone gets hot. It applies to the next shift.</p>');
  screen.scrollTop=keep;
  on('[data-back]',()=>back());onSet((k,v)=>{opts[k]=v==='true';saveOpts();followUI();settings(back)});
}
function career(){
  const t=opts.stats,r=rankOf(t.points),best=Object.entries(opts.best).sort((a,b)=>b[1]-a[1]).slice(0,12);
  const card=(n,l)=>`<div class="stat"><b>${n}</b><small>${l}</small></div>`;
  show(head('Career')+`<p>${r.name}${r.next?` · ${r.next[0]-t.points} points to ${r.next[1]}`:''}</p><div class="stats">${card(t.shifts,'shifts')}${card(t.handled,'aircraft handled')}${card(t.points,'points')}${card(t.clean,'shifts without a mistake')}</div>`+
    '<h2>Best shifts</h2>'+(best.length?best.map(([k,v])=>`<div class="row"><span>${k.slice(0,4)} ${POS[k.slice(4)]?.name||''}</span><b>${v}</b></div>`).join(''):'<p>Finish a shift to set a score.</p>')+nav('career'));
  onNav();
}
function how(back){
  show(head('How to play',true)+`<p>Tap an aircraft or its strip, then give it an instruction from the menu underneath. Drag the map to move it, pinch to zoom. In the air you can also drag from an aircraft to give it a heading.</p>
  <h2>Approach</h2><p>Arrivals appear about 30 to 45 miles out, roughly lined up with the runway, and join the final approach line on their own. They stay level until you act. Descend them, manage speed so they stay apart, then Cleared ILS. Then Contact Tower or give Cleared to land.</p>
  <p>Keep 3 miles or 1,000 feet between aircraft, more behind heavy jets. The strips are in landing order: each shows miles to run and the gap to the aircraft ahead.</p>
  <h2>Departure</h2><p>Cleared for takeoff one at a time, leaving longer behind heavy jets. Send each to its exit, climb above 5,500 feet over the airport and Contact Centre.</p>
  <h2>Ground</h2><p>Pushback, then taxi. Aircraft stop at every runway on the way until you say Cross, so watch for Tower traffic. A green dot means a pilot is waiting for you. Never send two nose to nose.</p>
  <p>Procedures are simplified. Published SIDs and STARs, and real gate allocations, are not included.</p>`);
  on('[data-back]',()=>back());
}
function finish(crash){
  if(!S||S.over)return;S.over=true;
  const score=Math.max(0,S.score-S.errors*40),key=AP.icao+S.pos,record=score>(opts.best[key]||0)&&!crash;if(record)opts.best[key]=score;
  const stars=crash||!S.done?0:S.errors===0?3:S.errors<=2?2:S.errors<=5?1:0,a=DB.find(x=>x.icao===AP.icao),pos=S.pos,t=opts.stats,before=rankOf(t.points).name;
  t.shifts++;t.handled+=S.done;if(!crash){t.points+=score;t.stars+=stars;if(!S.errors&&S.done)t.clean++}saveOpts();
  const after=rankOf(t.points).name,mins=Math.round(S.t/60);
  const card=(n,l)=>`<div class="stat"><b>${n}</b><small>${l}</small></div>`;
  show(`<h1>${crash?'Accident':'Shift complete'}</h1>`+(crash?`<p>${esc(crash)}</p>`:`<h1 style="color:var(--warn)">${'★'.repeat(stars)}${'☆'.repeat(3-stars)}</h1>`)+
    (after!==before?`<p style="color:var(--go)">Promoted to ${after}.</p>`:'')+
    `<div class="stats">${card(score,record?'score, new best':'score')}${card(S.done,'handled')}${card(S.errors,'mistakes')}${card(S.conflicts||0,'conflicts')}${card(S.goArounds||0,'go-arounds')}${card(mins,'minutes')}</div>`+
    big('data-again','Play again','','go')+big('data-setup','Change shift settings','')+big('data-home','Home',''));
  on('[data-again]',()=>start(a,pos));on('[data-setup]',()=>airport(a.icao));on('[data-home]',home);
}
function pause(){
  if(!S||S.over)return;S.paused=true;window.speechSynthesis?.cancel();
  const a=DB.find(x=>x.icao===AP.icao),pos=S.pos,resume=()=>{S.paused=false;$('pause').className='';screen.hidden=true};
  show(`<h1>Paused</h1><p>${AP.icao} ${POS[pos].name} · ${S.done} handled · ${S.errors} mistakes</p>`+big('data-go','Resume','','go')+big('data-freeze','Look around while paused','Time is frozen but you can still give instructions')+
    big('data-set2','Settings','Sound, voices, labels, detail')+big('data-how','Help','')+big('data-again','Restart shift','')+(S.total===Infinity?big('data-end','Finish shift','Get your score'):'')+big('data-home','Quit to home',''));
  on('[data-go]',resume);on('[data-freeze]',()=>{$('pause').className='go';screen.hidden=true});on('[data-set2]',()=>settings(pause));on('[data-how]',()=>how(pause));
  on('[data-again]',()=>start(a,pos));on('[data-end]',()=>finish());on('[data-home]',home);
}
