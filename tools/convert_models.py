import os,re,sys,json,struct,glob,xml.etree.ElementTree as ET
import numpy as np
from PIL import Image
ROOT='/home/claude/fg'; OUT=ROOT+'/out'
SKIP=re.compile(r'light|flare|halo|strobe|beacon|nav(red|green|white)|rednav|greennav|whitenav|cone\.|shadow|rain|fog|ice|contrail|smoke|fire|explod|wet|jetway|stair|chock|choke|gpu|pwr|pushback|goldhofert|truck|loader|ramp|fuel|jack|forklift|marker|ti-1500|autopush|cursor|waypoint|cockpit|flightdeck|flight-deck|interior|cabin|panel|instrument|yoke|pedal|pax|seat|overhead|pedestal|throttle|thottle|registration|immat|human|pilot|passenger|cargo|bathtub|mcdu|fmc|hud|lamp|glow|effect|particle|service|groundserv|ground\d|towbar|protect|cover|pitot|tiedown|rbf|flag|RAT|dump|spray|trail|lightmap|reflect|warn|canopyglass',re.I)
OSKIP=re.compile(r'flare|spot|halo|(green|red|white)nav|navlight|strobe|beacon|landinglights|llight|rhlight|tlight|shadow|contrail|smoke|cabinlighting|cargo_inside|interior|cockpit|^RAT|light-?cone|disc|blur|propeller\.|^PropBlades4$|wing-light|logo-light|lenz',re.I)
PROP=re.compile(r'^(PropBlades6|PropCone|propL|propR|Propeller)$',re.I)
def resolve(base,path):
    p=path.strip()
    m=re.match(r'Aircraft/[^/]+/(.*)',p)
    if m: return os.path.join(ROOT,os.path.relpath(base,ROOT).split('/')[0],m.group(1))
    return os.path.normpath(os.path.join(os.path.dirname(base),p))
def offs(el):
    o=el.find('offsets')
    f=lambda k:float(o.findtext(k) or 0) if o is not None else 0.0
    return np.array([f('x-m'),f('z-m'),-f('y-m')]),(f('heading-deg'),f('pitch-deg'),f('roll-deg'))
def rotm(h,p,r):
    a,b,c=np.radians([h,p,r])
    Y=np.array([[np.cos(a),0,np.sin(a)],[0,1,0],[-np.sin(a),0,np.cos(a)]])
    Z=np.array([[np.cos(b),-np.sin(b),0],[np.sin(b),np.cos(b),0],[0,0,1]])
    X=np.array([[1,0,0],[0,np.cos(c),-np.sin(c)],[0,np.sin(c),np.cos(c)]])
    return Y@Z@X
def walk(path,T,t,out,depth=0,gear=False,log=None):
    if depth>6 or not os.path.exists(path):
        if log is not None: log.append('missing '+path)
        return
    g=gear or bool(re.search(r'gear|wheel',os.path.basename(path),re.I))
    if path.lower().endswith('.ac'): parse(path,T,t,out,g); return
    try: r=ET.parse(path).getroot()
    except Exception as e: log.append(str(e)); return
    main=r.findtext('path')
    if main and main.strip().lower().endswith('.ac') and not SKIP.search(os.path.basename(main)):
        walk(resolve(path,main),T,t,out,depth+1,g,log)
    for m in r.findall('model'):
        p=(m.findtext('path') or '').strip()
        if not p or SKIP.search(os.path.basename(p)) or SKIP.search(m.findtext('name') or ''): continue
        o,(h,pi,ro)=offs(m)
        walk(resolve(path,p),T@rotm(h,pi,ro),T@o+t,out,depth+1,g,log)
def parse(path,T,t,out,gear):
    L=open(path,errors='ignore').read().split('\n');i=1;mats=[]
    def obj(pT,pt,pgear):
        nonlocal i
        typ=L[i].split()[1];i+=1
        name='';tex=None;loc=np.zeros(3);R=np.eye(3);rep=(1,1);off=(0,0);verts=None;surfs=[];kids=0;crease=45.0
        while i<len(L):
            s=L[i].split();i+=1
            if not s: continue
            k=s[0]
            if k=='name': name=' '.join(s[1:]).strip('"')
            elif k=='data':
                n=int(s[1]);c=0
                while c<=n-1 and i<len(L): c+=len(L[i])+1;i+=1
            elif k=='texture' and len(s)>1 and tex is None: tex=os.path.join(os.path.dirname(path),L[i-1].split(None,1)[1].strip().strip('"'))
            elif k=='texrep': rep=(float(s[1]),float(s[2]))
            elif k=='texoff': off=(float(s[1]),float(s[2]))
            elif k=='loc': loc=np.array(list(map(float,s[1:4])))
            elif k=='rot': R=np.array(list(map(float,s[1:10]))).reshape(3,3).T
            elif k=='crease': crease=float(s[1])
            elif k=='numvert':
                n=int(s[1]);verts=np.array([L[i+j].split()[:3] for j in range(n)],float).reshape(n,3);i+=n
            elif k=='numsurf':
                for _ in range(int(s[1])):
                    flags=int(L[i].split()[1],16);i+=1;mat=0
                    if L[i].startswith('mat'): mat=int(L[i].split()[1]);i+=1
                    n=int(L[i].split()[1]);i+=1
                    refs=[L[i+j].split() for j in range(n)];i+=n
                    if flags&0xf==0: surfs.append((flags,mat,[(int(r[0]),float(r[1]),float(r[2])) for r in refs]))
            elif k=='kids': kids=int(s[1]);break
        wT=pT@R;wt=pT@loc+pt;g=pgear or bool(re.search(r'gear|wheel|tyre|tire|bogie|strut|oleo|axle|scissor|torque',name,re.I))
        skip=bool(OSKIP.search(name))
        if verts is not None and surfs and not skip:
            W=verts@wT.T+wt
            for flags,mat,refs in surfs:
                m=mats[mat] if mat<len(mats) else (np.array([.8,.8,.8]),0.0)
                if m[1]>0.6: continue
                te=tex if tex and os.path.exists(tex) else None
                col=(255,255,255) if te else tuple(int(x*255) for x in m[0])
                pr=None
                if PROP.match(name): c=(W.min(0)+W.max(0))/2; pr=(round(float(c[1])),round(float(c[2])))
                key=(te,col,g,m[1]>0.05,pr)
                b=out.setdefault(key,[])
                for j in range(1,len(refs)-1):
                    tri=(refs[0],refs[j],refs[j+1])
                    b.append([(W[v],(u*rep[0]+off[0],vv*rep[1]+off[1])) for v,u,vv in tri])
        for _ in range(kids):
            while i<len(L) and not L[i].startswith('OBJECT'): i+=1
            obj(wT,wt,g)
    def obj_skip():
        nonlocal i
        i+=1;kids=0
        while i<len(L):
            s=L[i].split();i+=1
            if s and s[0]=='kids': kids=int(s[1]);break
        for _ in range(kids):
            while i<len(L) and not L[i].startswith('OBJECT'): i+=1
            obj_skip()
    while i<len(L):
        if L[i].startswith('MATERIAL'):
            m=re.search(r'rgb ([\d.]+) ([\d.]+) ([\d.]+).*?trans ([\d.]+)',L[i]);mats.append((np.array([float(m[1]),float(m[2]),float(m[3])]),float(m[4])));i+=1
        elif L[i].startswith('OBJECT'): obj(T,t,gear)
        else: i+=1
def build(name,parts,texmax=1024):
    out={};log=[]
    for p in parts:
        f,o=(p if isinstance(p,tuple) else (p,(0,0,0)))
        walk(ROOT+'/'+f,np.eye(3),np.array([o[0],o[2],-o[1]],float),out,log=log)
    # FlightGear (x aft, y up, z left) to game (x right, y up, z aft)
    cv=lambda v:np.array([-v[2],v[1],v[0]])
    groups=[];blob=bytearray();texs={};allv=[]
    hubs={}
    for key,tris in out.items():
        tex,col,g,glass,pr=key
        P=np.array([[cv(v) for v,_ in t] for t in tris],np.float32).reshape(-1,3);U=np.array([[uv for _,uv in t] for t in tris],np.float32).reshape(-1,2)
        allv.append(P)
    if not allv: print(name,'EMPTY',log);return
    A=np.concatenate(allv);lo=A.min(0);hi=A.max(0);c=(lo+hi)/2;shift=np.array([c[0],lo[1],c[2]],np.float32);size=hi-lo;ntri=0
    for key,tris in out.items():
        if key[4]: hubs.setdefault(key[4],[]).append(np.array([cv(v) for t in tris for v,_ in t],np.float32)-shift)
    hubs={k:(np.concatenate(v).min(0)+np.concatenate(v).max(0))/2 for k,v in hubs.items()}
    for key,tris in out.items():
        tex,col,g,glass,pr=key
        P=np.array([[cv(v) for v,_ in t] for t in tris],np.float32).reshape(-1,3)-shift;U=np.array([[uv for _,uv in t] for t in tris],np.float32).reshape(-1,2)
        tn=None
        if tex:
            if tex not in texs:
                try:
                    im=Image.open(tex)
                    if os.path.basename(tex)=='Fuse-Main.png':  # the default is unpainted factory primer: paint it white
                        a=np.array(im.convert('RGB'),float);lum=a@[.3,.59,.11];prim=(a.max(2)-a.min(2)>25)&(a[...,0]>a[...,2])&(a[...,1]>a[...,2])&(lum>50)&(lum<190)
                        a[prim]=np.clip(236+(lum[prim]-np.median(lum[prim]))*.6,0,255)[:,None];im=Image.fromarray(a.astype(np.uint8))
                    alpha=im.mode in('RGBA','LA','P') and np.array(im.convert('RGBA'))[...,3].min()<200
                    im=im.convert('RGBA' if alpha else 'RGB');s=min(1,texmax/max(im.size));im=im.resize((max(1,int(im.width*s)),max(1,int(im.height*s))))
                    fn=f'{name}{len(texs)}.webp';im.save(f'{OUT}/{fn}',quality=78);texs[tex]=fn
                except Exception as e: log.append(str(e));texs[tex]=None
            tn=texs[tex]
        rec=np.concatenate([P,U],1);uniq,idx=np.unique(rec.round(4),axis=0,return_inverse=True)
        hub=hubs.get(pr)
        q=np.clip(np.round((uniq[:,:3]-(hub if pr else 0))*200),-32767,32767).astype('<i2')  # 5 mm steps, up to 163 m
        while len(blob)%4: blob.append(0)
        g_={'tex':tn,'col':'#%02x%02x%02x'%col,'gear':g,'glass':glass,'prop':[round(float(v),3) for v in hub] if pr else None,'nv':len(uniq),'ni':len(idx),'p':len(blob)}
        blob+=q.tobytes()
        while len(blob)%4: blob.append(0)
        g_['u']=len(blob);blob+=uniq[:,3:].astype('<f4').tobytes();g_['i']=len(blob);blob+=idx.astype('<u4').tobytes();groups.append(g_);ntri+=len(idx)//3
    head=json.dumps({'span':float(size[0]),'len':float(size[2]),'groups':groups}).encode()
    head+=b' '*((-len(head)-4)%4)
    open(f'{OUT}/{name}.bin','wb').write(struct.pack('<I',len(head))+head+bytes(blob))
    print(name,'span %.1f len %.1f h %.1f'%tuple(size[[0,2,1]]),'tris',ntri,'groups',len(groups),'MB %.1f'%((len(blob))/1e6),'tex',len(texs),'|',log[:4])
M={'B738':['737-800/Models/737-800.ac','737-800/Models/737-model-common.xml'],'B744':['747-400/Models/747-400.xml'],'B77W':['777/Models/777-300ER.xml'],'B789':['787-8/Models/787-8.xml'],
 'A320':['A320-family/Models/A320-200-CFM.xml'],'A21N':['A320-family/Models/A320neo-CFM.xml'],'A359':['A350XWB/Models/A350XWB-900.xml'],'A388':['A380/Models/a380.ac',('A380/XML/Wings/wings.xml',(31.496,0,4.65804)),('A380/XML/htp.xml',(64.616,0,7.19884)),('A380/Models/Wings/cowling.ac',(39.658,-25.700,3.784)),('A380/Models/Wings/cowling.ac',(39.658,25.700,3.784)),('A380/Models/Wings/cowling.ac',(31.345,-14.799,2.844)),('A380/Models/Wings/cowling.ac',(31.345,14.799,2.844))],
 'E190':['E-jet-family/Models/erj190.ac'],'CRJ9':['CRJ700-family/Models/CRJ900.xml'],'AT76':['ATR-72-500/Models/ATR-72-500.xml'],'DH8D':['Q400/Models/q400.xml'],'C172':['c172p/Models/c172p.xml'],'C56X':['CitationX/Models/Citation-X.xml']}
for k,v in M.items():
    if len(sys.argv)>1 and k not in sys.argv: continue
    try: build(k,v)
    except Exception as e:
        import traceback;print(k,'FAIL',traceback.format_exc()[-400:])
