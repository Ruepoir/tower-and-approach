# Builds data/airports.json and data/coast.json from OurAirports and Natural Earth (both public domain).
# Usage: python3 tools/build_data.py /folder/with/the/downloads
import csv,json,math,sys,collections
G=sys.argv[1].rstrip('/')+'/'
rows=lambda f:list(csv.DictReader(open(G+f,encoding='utf-8')))
apt,rw,nav,fq=rows('airports.csv'),rows('runways.csv'),rows('navaids.csv'),rows('airport-frequencies.csv')
R=collections.defaultdict(list)
for r in rw:
    if r['closed']!='0' or not all(r[k] for k in('le_latitude_deg','le_longitude_deg','he_latitude_deg','he_longitude_deg')):continue
    R[r['airport_ident']].append(r)
F=collections.defaultdict(dict)
for f in fq:
    t=f['type'].upper().replace('ATIS','ATIS')
    for key,names in (('gnd',('GND','GROUND')),('twr',('TWR','TOWER')),('app',('APP','APPROACH','ARR')),('dep',('DEP','DEPARTURE')),('del',('DEL','CLD'))):
        if t in names: F[f['airport_ident']].setdefault(key,f['frequency_mhz'])
grid=collections.defaultdict(list)
for n in nav:
    if 'VOR' not in n['type'] and 'NDB' not in n['type']:continue
    grid[(int(float(n['latitude_deg'])//2),int(float(n['longitude_deg'])//2))].append(n)
out=[]
for a in apt:
    if a['type']!='large_airport' or a['ident'] not in R:continue
    la,lo=float(a['latitude_deg']),float(a['longitude_deg']);c=max(.1,math.cos(math.radians(la)))
    near=[]
    for i in (-1,0,1):
        for j in range(-3,4):
            for n in grid.get((int(la//2)+i,int(lo//2)+j),[]):
                y=(float(n['latitude_deg'])-la)*60;x=((float(n['longitude_deg'])-lo+540)%360-180)*60*c
                d=math.hypot(x,y)
                if d<70:near.append((0 if 'VOR' in n['type'] else 1,d,n))
    near.sort(key=lambda t:(t[0],t[1]))
    nv=[];seen=set()
    for _,d,n in near:
        if n['ident'] in seen:continue
        seen.add(n['ident'])
        nv.append([n['ident'],n['type'].split('-')[0],round(float(n['latitude_deg']),4),round(float(n['longitude_deg']),4),n['name']])
        if len(nv)==10:break
    rs=[]
    for r in R[a['ident']]:
        rs.append([r['le_ident'],r['he_ident'],round(float(r['le_latitude_deg']),5),round(float(r['le_longitude_deg']),5),round(float(r['he_latitude_deg']),5),round(float(r['he_longitude_deg']),5),int(float(r['width_ft'] or 150)),int(float(r['le_displaced_threshold_ft'] or 0)),int(float(r['he_displaced_threshold_ft'] or 0))])
    f=F.get(a['ident'],{})
    out.append([a['icao_code'] or a['ident'],a['iata_code'],a['name'],a['municipality'],a['iso_country'],round(la,5),round(lo,5),int(float(a['elevation_ft'] or 0)),rs,nv,f])
json.dump(out,open('data/airports.json','w'),separators=(',',':'),ensure_ascii=False)
coast=[]
for f in json.load(open(G+'ne_50m_coastline.geojson'))['features']:
    g=f['geometry'];ls=[g['coordinates']] if g['type']=='LineString' else g['coordinates']
    for l in ls:
        s=[[round(l[0][0],2),round(l[0][1],2)]]
        for p in l[1:]:
            if math.dist(p[:2],s[-1])>.03:s.append([round(p[0],2),round(p[1],2)])
        if len(s)>1:coast.append(s)
json.dump(coast,open('data/coast.json','w'),separators=(',',':'))
print(len(out),'airports')
