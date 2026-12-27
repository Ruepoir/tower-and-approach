"use strict";
// cat: drawing shape; wake: L light, M medium, H heavy, J super; speeds in knots; span/len in metres
const TYPES={
 C172:{name:'Cessna 172',cat:'light',wake:'L',vapp:75,vmin:70,vmax:120,climb:700,span:11,len:8},
 PC12:{name:'Pilatus PC-12',cat:'light',wake:'L',vapp:90,vmin:85,vmax:240,climb:1600,span:16,len:14},
 C56X:{name:'Citation Excel',cat:'bizjet',wake:'M',vapp:115,vmin:120,vmax:300,climb:3000,span:17,len:16},
 GLF6:{name:'Gulfstream G650',cat:'bizjet',wake:'M',vapp:125,vmin:140,vmax:340,climb:3500,span:30,len:30},
 AT76:{name:'ATR 72',cat:'turboprop',wake:'M',vapp:115,vmin:120,vmax:250,climb:1400,span:27,len:27},
 DH8D:{name:'Dash 8 Q400',cat:'turboprop',wake:'M',vapp:125,vmin:130,vmax:280,climb:1800,span:28,len:33},
 E190:{name:'Embraer 190',cat:'regional',wake:'M',vapp:130,vmin:150,vmax:300,climb:2500,span:29,len:36},
 CRJ9:{name:'CRJ 900',cat:'regional',wake:'M',vapp:135,vmin:150,vmax:300,climb:2500,span:25,len:36},
 A320:{name:'Airbus A320',cat:'narrow',wake:'M',vapp:138,vmin:160,vmax:320,climb:2500,span:36,len:38},
 A21N:{name:'Airbus A321neo',cat:'narrow',wake:'M',vapp:142,vmin:160,vmax:320,climb:2300,span:36,len:45},
 B738:{name:'Boeing 737-800',cat:'narrow',wake:'M',vapp:144,vmin:160,vmax:320,climb:2500,span:36,len:40},
 B789:{name:'Boeing 787-9',cat:'wide',wake:'H',vapp:145,vmin:170,vmax:330,climb:2400,span:60,len:63},
 A359:{name:'Airbus A350-900',cat:'wide',wake:'H',vapp:142,vmin:170,vmax:330,climb:2400,span:65,len:67},
 B77W:{name:'Boeing 777-300ER',cat:'wide',wake:'H',vapp:150,vmin:175,vmax:330,climb:2000,span:65,len:74},
 B744:{name:'Boeing 747-400',cat:'quad',wake:'H',vapp:153,vmin:180,vmax:330,climb:1800,span:64,len:71},
 A388:{name:'Airbus A380',cat:'super',wake:'J',vapp:142,vmin:180,vmax:330,climb:1500,span:80,len:73}
};
const SHORT=['A320','A21N','B738','A320','B738','E190','CRJ9','AT76','DH8D'], LONG=['B789','A359','B77W','B789','B744','A388'];
const HOME={GB:['Speedbird','Easy','Shuttle','Virgin'],IE:['Shamrock','Ryanair'],US:['American','United','Delta','Southwest','JetBlue','Alaska'],CA:['Air Canada','WestJet'],FR:['Airfrans'],DE:['Lufthansa','Eurowings'],NL:['KLM','Transavia'],ES:['Iberia','Vueling'],IT:['ITA'],PT:['Air Portugal'],CH:['Swiss'],AT:['Austrian'],TR:['Turkish'],AE:['Emirates','Etihad'],QA:['Qatari'],SA:['Saudia'],IN:['Air India','IndiGo'],CN:['Air China','China Eastern','China Southern'],HK:['Cathay'],JP:['All Nippon','Japan Air'],KR:['Korean Air','Asiana'],SG:['Singapore'],TH:['Thai'],AU:['Qantas','Virgin Australia'],NZ:['New Zealand'],BR:['TAM','Gol','Azul'],MX:['Aeromexico','Volaris'],ZA:['Springbok'],NO:['Nordic','Scandinavian'],SE:['Scandinavian'],DK:['Scandinavian'],FI:['Finnair'],PL:['Pollot'],GR:['Aegean'],EG:['Egyptair'],ET:['Ethiopian'],RU:['Aeroflot']};
const WORLD=['Lufthansa','Airfrans','KLM','Emirates','Qatari','Turkish','Speedbird','Singapore','United','Cathay'];
const isGA=type=>TYPES[type].cat==='light'||TYPES[type].cat==='bizjet';
// the busiest hubs: no light aircraft, and a business jet only now and then
const HUBS=['EGLL','EGKK','LFPG','EHAM','EDDF','LEMD','LTFM','OMDB','VHHH','WSSS','RJTT','ZBAA','ZSPD','KATL','KORD','KLAX','KJFK','KDFW','KDEN','KSFO'];
// required spacing in nautical miles for a follower behind a leader
function wakeGap(lead,follow){const t={J:{H:6,M:7,L:8},H:{H:4,M:5,L:6},M:{L:5}};return(t[lead]&&t[lead][follow])||3}
