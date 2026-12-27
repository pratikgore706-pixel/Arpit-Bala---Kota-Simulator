"""Turn the Overture extract (parquet files in SRC) into public/data/city.json.
Coordinates are metres from ORIGIN, x east, z south, stored as decimetre integers.
Data: (c) OpenStreetMap contributors, Overture Maps Foundation (ODbL)."""
import sys,json,math,random,collections
import numpy as np, shapely, shapely.ops, shapely.wkb as wkb
from shapely.geometry import box,Point,LineString,Polygon,MultiPolygon
from shapely.ops import unary_union
from shapely.strtree import STRtree
from shapely import affinity
import pyarrow.parquet as pq
SRC=sys.argv[1] if len(sys.argv)>1 else '/tmp/k'
BB=(75.8385,25.1290,75.8620,25.1500)          # Rajeev Gandhi Nagar, Indra Vihar, Mahaveer Nagar, Talwandi side
ORG=(75.8497,25.1362)
KX=111320*math.cos(math.radians(ORG[1]));KY=110574
def loc(g):return shapely.transform(g,lambda a:np.c_[(a[:,0]-ORG[0])*KX,-(a[:,1]-ORG[1])*KY])
area=loc(box(*BB))
def rows(f,cols):
    t=pq.read_table(f'{SRC}/{f}.parquet',columns=cols+['geometry','bbox']).to_pylist()
    return [r for r in t if r['bbox']['xmax']>BB[0] and r['bbox']['xmin']<BB[2] and r['bbox']['ymax']>BB[1] and r['bbox']['ymin']<BB[3]]
# ---- roads
WID={'motorway':15,'trunk':14,'primary':13,'secondary':10.5,'tertiary':8.5,'residential':6.2,'unclassified':6.2,'living_street':5,'service':4,'footway':2,'path':2,'pedestrian':3.5,'track':3,'steps':2}
roads=[]
for r in rows('s',['names','subtype','class','connectors']):
    if r['subtype']!='road' or r['class'] not in WID:continue
    g0=loc(wkb.loads(r['geometry']));at=sorted({0.,1.,*[c['at'] for c in r['connectors'] or []]})
    for u,v in zip(at,at[1:]):            # one line per piece between junctions, so shared end points make the graph
        l=shapely.ops.substring(g0,u,v,normalized=True)
        if l.geom_type=='LineString' and l.length>.5 and area.contains(l):roads.append((l.simplify(.4),r['class'],(r['names'] or {}).get('primary')))
print('roads',len(roads),sum(l.length for l,_,_ in roads)/1000,'km',collections.Counter(c for _,c,_ in roads))
asph=unary_union([l.buffer(WID[c]/2,cap_style=2 if c in('footway','path') else 1,resolution=4) for l,c,_ in roads])
big=[(l,c) for l,c,_ in roads if c not in('footway','path','steps','track')]
walk=unary_union([l.buffer(WID[c]/2+(2.2 if WID[c]>8 else 1.0),resolution=4) for l,c in big])
# ---- parks (needed early, nothing may be built on them)
_pk=[loc(wkb.loads(r['geometry'])) for r in rows('l',['subtype']) if r['subtype'] in('park','recreation','pitch')]
PARK=unary_union([(p if p.is_valid else p.buffer(0)) for p in _pk if p.geom_type in('Polygon','MultiPolygon')]) if _pk else None
# ---- buildings
B=[]
for r in rows('b',['names','height','num_floors','subtype','class']):
    g=loc(wkb.loads(r['geometry']))
    if not g.is_valid:g=g.buffer(0)
    if g.geom_type=='MultiPolygon':g=max(g.geoms,key=lambda q:q.area)
    if g.is_empty or not area.contains(g.centroid):continue
    m=g.minimum_rotated_rectangle
    if g.area/m.area>.80:g=m
    else:g=Polygon(g.exterior).simplify(.9)
    B.append([g,(r['names'] or {}).get('primary')])
print('raw buildings',len(B))
B.sort(key=lambda b:-b[0].area)
tree=STRtree([b[0] for b in B]);done={}
clean=[]
for i,(g,n) in enumerate(B):
    for j in tree.query(g):
        if j<i and j in done and g.intersects(done[j]):
            g=g.difference(done[j].buffer(.05,join_style=2))
            if g.is_empty:break
    if not g.is_empty:g=g.difference(walk)
    if g.is_empty:continue
    if hasattr(g,'geoms'):g=max(g.geoms,key=lambda q:q.area)
    if g.geom_type!='Polygon':continue
    g=Polygon(g.exterior).buffer(-.3,join_style=2).buffer(.3,join_style=2)
    if hasattr(g,'geoms'):
        if not g.geoms:continue
        g=max(g.geoms,key=lambda q:q.area)
    g=Polygon(g.exterior).simplify(.5) if not g.is_empty else g
    m=g.minimum_rotated_rectangle if not g.is_empty else g
    if g.is_empty or g.area<16 or not g.is_valid:continue
    if min(np.hypot(*(np.diff(np.array(m.exterior.coords)[:3],axis=0).T)))<2.6:continue
    g=shapely.geometry.polygon.orient(g,1);done[i]=g;clean.append([g,n])
print('clean buildings',len(clean),'mean pts',np.mean([len(b[0].exterior.coords)-1 for b in clean]))
# ---- infill: the footprint data has holes on streets that are built up in reality
KEEPOUT=[box(-7,36,14,58)]                     # the tapri corner stays open
if PARK is not None:KEEPOUT.append(PARK)
rng0=random.Random(3);occ=list(b[0] for b in clean);ot=STRtree(occ);new=[];nt=None
grid=collections.defaultdict(list);NINF=0
def hits(p):
    for j in ot.query(p):
        if occ[j].intersects(p):return True
    cx,cz=int(p.centroid.x//30),int(p.centroid.y//30)
    return any(q.intersects(p) for a_ in(-1,0,1) for b_ in(-1,0,1) for q in grid[cx+a_,cz+b_])
for l,c,_ in roads:
    if c not in('residential','tertiary','unclassified'):continue
    # only fill streets that already have some buildings
    if len(ot.query(l.buffer(18)))<l.length/28+1:continue
    for side in(1,-1):
        s_=4.
        while s_<l.length-4:
            w=rng0.uniform(7.5,12.5);dp=rng0.uniform(10,15);p=l.interpolate(s_+w/2);q=l.interpolate(min(l.length,s_+w/2+1));t=np.array([q.x-p.x,q.y-p.y]);t/=max(np.hypot(*t),1e-6);n=np.array([-t[1],t[0]])*side;off=WID[c]/2+(2.2 if WID[c]>8 else 1.0)+rng0.choice([.25,.4,1.3]);o_=np.array([p.x,p.y])+n*off
            r_=Polygon([o_-t*w/2,o_+t*w/2,o_+t*w/2+n*dp,o_-t*w/2+n*dp])
            if rng0.random()<.80 and not hits(r_.buffer(.15)) and not r_.intersects(walk) and not any(k.intersects(r_) for k in KEEPOUT) and area.contains(r_):
                r_=shapely.geometry.polygon.orient(r_,1);new.append([r_,None]);grid[int(r_.centroid.x//30),int(r_.centroid.y//30)].append(r_);s_+=w+rng0.choice([.1,.1,.3,1.5]);NINF+=1
            else:s_+=2.5
clean+=new;print('infill',NINF)
gt=STRtree([b[0] for b in clean]);bl=[l for l,c in big];rt=STRtree(bl)
# ---- places
KIND={'hostel':'hostel','lodging':'hostel','hotel':'hotel','accommodation':'hostel','school':'coaching','college_university':'coaching','tutoring_center':'coaching','test_preparation':'coaching','educational_services':'coaching','education':'coaching','restaurant':'food','cafe':'cafe','coffee_shop':'cafe','fast_food_restaurant':'food','bakery':'food','tea_room':'cafe','gym':'gym','pharmacy':'medical','hospital':'hospital','doctor':'medical','bookstore':'books','stationery_store':'books','grocery_store':'kirana','convenience_store':'kirana','beauty_salon':'salon','barber':'salon','bank':'bank','atm':'bank','hindu_temple':'temple','mosque':'temple','park':'park','electronics_store':'mobile','mobile_phone_store':'mobile','clothing_store':'cloth','police_station':'police'}
P=[]
for r in rows('p',['names','basic_category','taxonomy','confidence']):
    n=(r['names'] or {}).get('primary') or '';h=(r['taxonomy'] or {}).get('hierarchy') or [];c=r['basic_category'] or '';lo=n.lower()
    k=None
    for q in [c]+h[::-1]:
        for kk,vv in KIND.items():
            if q and kk in q:k=vv;break
        if k:break
    if any(w in lo for w in('hostel','residency',' pg','girls','boys','niwas')):k='hostel'
    if any(w in lo for w in('allen','motion','classes','career','institute','academy','resonance','vibrant','unacademy','coaching','aakash')):k='coaching'
    if any(w in lo for w in('mess','tiffin','bhojnalaya')):k='mess'
    if any(w in lo for w in('xerox','photo copy','photocopy','print')):k='xerox'
    if any(w in lo for w in('tea','chai','tapri')):k='cafe'
    if 'kachori' in lo or 'namkeen' in lo or 'sweet' in lo:k='kachori'
    p=loc(wkb.loads(r['geometry']))
    if area.contains(p):P.append((p,k or 'shop',n,r['confidence'] or 0))
print('places',len(P),collections.Counter(k for _,k,_,_ in P))
bk=collections.defaultdict(list)
for p,k,n,c in P:
    j=gt.nearest(p)
    if clean[j][0].distance(p)<25:bk[j].append((k,n))
allen={n.lower():p for p,k,n,c in P if 'allen' in n.lower()}
# ---- per building attributes
rng=random.Random(7);out=[]
KI=['house','hostel','hotel','coaching','food','cafe','gym','medical','hospital','books','kirana','salon','bank','temple','mobile','cloth','police','mess','xerox','kachori','shop','shed']
FL=0
hosteldens=STRtree([p for p,k,_,_ in P if k in('hostel','coaching')])
for i,(g,n) in enumerate(clean):
    ks=[k for k,_ in bk[i]];a=g.area;c=g.centroid
    w1=bl[rt.nearest(c)];dr=g.distance(w1);rc=big[rt.nearest(c)][1]
    dens=len(hosteldens.query(c.buffer(110)));nm=(n or '')
    main=next((k for k in ('coaching','hostel','hotel','hospital','temple') if k in ks),None)
    if main is None:main='hostel' if a>95 and rng.random()<min(.75,.06*dens) else 'house'
    if a<28 and main=='house':main='shed'
    f={'coaching':rng.randint(4,6) if a>300 else rng.randint(3,4),'hostel':rng.choice([4,5,5,6,6,7]) if a>90 else rng.choice([3,4]),'hotel':rng.randint(4,6),'hospital':rng.randint(3,5),'temple':1,'house':rng.choices([1,2,3,4],[2,5,3,1])[0],'shed':1}[main]
    if a>3500:f=min(f,3)
    pts=np.array(g.exterior.coords)[:-1];fr=0
    for e in range(len(pts)):
        p0,p1=pts[e],pts[(e+1)%len(pts)];L=np.hypot(*(p1-p0));mid=(p0+p1)/2;d=(p1-p0)/max(L,1e-6);nrm=np.array([d[1],-d[0]])   # outward for ccw in (x,z)
        q=Point(mid+nrm*.8);st=0
        near=bl[rt.nearest(q)];
        others=[j for j in gt.query(q) if j!=i and clean[j][0].contains(q)]
        if others:st=2                       # party wall
        else:
            qq=near.interpolate(near.project(q));v=np.array([qq.x,qq.y])-mid;dist=np.hypot(*v)
            if dist<14 and np.dot(v/max(dist,1e-6),nrm)>.55 and L>2.2:
                sight=LineString([q,qq]);
                if not any(j!=i and clean[j][0].crosses(sight) for j in gt.query(sight)):st=1
        fr|=st<<(2*e)
    shops=sorted({k for k in ks if k not in('hostel','coaching','hotel','hospital','temple','park')})
    if not shops and fr&0x55555555 and main in('house','hostel') and rng.random()<(.55 if WID[rc]>8 else .16):shops=[rng.choice(['kirana','food','books','salon','mobile','medical','cafe','xerox','mess','shop','cloth'])]
    out.append([KI.index(main),f,[KI.index(s) for s in shops],fr,[int(round(v*10)) for v in pts.flatten()]])
    if n:out[-1].append(n)
print('kinds',collections.Counter(KI[o[0]] for o in out))
# ---- ground tiles
T=96;minx,minz,maxx,maxz=area.bounds;tiles={}
def polys(g):
    if g.is_empty:return []
    gs=g.geoms if hasattr(g,'geoms') else [g];r=[]
    for q in gs:
        if q.geom_type=='Polygon' and q.area>.3:
            r.append([[int(round(v*10)) for v in np.array(ring.coords)[:-1].flatten()] for ring in [q.exterior,*q.interiors] if abs(Polygon(ring).area)>.3])
    return r
asph=asph.simplify(.12);walkonly=walk.simplify(.12)
parks=[loc(wkb.loads(r['geometry'])) for r in rows('l',['subtype']) if r['subtype'] in('park','recreation','pitch')]
parks=[(p if p.is_valid else p.buffer(0)) for p in parks if p.geom_type in('Polygon','MultiPolygon')]
allb=unary_union([b[0] for b in clean]);pk=unary_union(parks).difference(walkonly.buffer(.5)).difference(allb.buffer(.3)) if parks else Polygon()
for ix in range(math.floor(minx/T),math.ceil(maxx/T)):
    for iz in range(math.floor(minz/T),math.ceil(maxz/T)):
        bx=box(ix*T,iz*T,ix*T+T,iz*T+T);a=asph.intersection(bx);w=walkonly.intersection(bx).difference(asph);p=pk.intersection(bx)
        t=[polys(a),polys(w),polys(p.simplify(.3))]
        if any(t):tiles[f'{ix},{iz}']=t
# ---- output
R=[[ [int(round(v*10)) for v in np.array(l.coords).flatten()],['motorway','trunk','primary','secondary','tertiary','residential','unclassified','living_street','service','footway','path','pedestrian','track','steps'].index(c),int(WID[c]*10)]+([n] if n else []) for l,c,n in roads]
o={'credit':'© OpenStreetMap contributors, Overture Maps Foundation (ODbL)','origin':ORG,'bounds':[round(v) for v in area.bounds],'tile':T,'kinds':KI,'roads':R,'buildings':out,'ground':tiles}
import os;os.makedirs('public/data',exist_ok=True);json.dump(o,open('public/data/city.json','w'),separators=(',',':'),ensure_ascii=False)
import gzip;print('bytes',os.path.getsize('public/data/city.json'),len(gzip.compress(open('public/data/city.json','rb').read())))
if '--plot' in sys.argv:
    from PIL import Image,ImageDraw
    cx,cz,h=0,0,170;S=1300;im=Image.new('RGB',(S,S),(120,100,80));d=ImageDraw.Draw(im);k=S/(2*h)
    def tr(a):return [((x-cx+h)*k,(z-cz+h)*k) for x,z in a]
    for q in (walkonly.geoms if hasattr(walkonly,'geoms') else [walkonly]):d.polygon(tr(q.exterior.coords),fill=(150,140,130));[d.polygon(tr(r.coords),fill=(120,100,80)) for r in q.interiors]
    for l,c,_ in roads:d.line(tr(l.coords),fill=(60,60,70),width=int(WID[c]*k))
    for (g,n),ob in zip(clean,out):
        d.polygon(tr(g.exterior.coords),fill={1:(210,120,90),3:(70,150,90)}.get(ob[0],(200,190,170)),outline=(30,30,30));P_=list(g.exterior.coords)[:-1]
        for e in range(len(P_)):
            if ob[3]>>(2*e)&3==1:d.line(tr([P_[e],P_[(e+1)%len(P_)]]),fill=(255,230,0),width=3)
        if ob[2]:d.text(tr([(g.centroid.x,g.centroid.y)])[0],KI[ob[2][0]],fill=(0,0,120))
    for v in range(-150,151,50):d.text(((v-cx+h)*k,2),str(v),fill=(255,255,255));d.text((2,(v-cz+h)*k),str(v),fill=(255,255,255))
    im.save('/tmp/w/city.png')
