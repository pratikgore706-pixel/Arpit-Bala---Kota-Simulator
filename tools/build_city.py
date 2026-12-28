"""Turn the Overture extract (parquet files in SRC) into public/data/city.json.
Coordinates are metres from ORIGIN, x east, z south, stored as decimetre integers.
Building heights and the houses missing from the footprints come from tools/get_heights.py (run that first).
Data: (c) OpenStreetMap contributors, Overture Maps Foundation (ODbL); Open Buildings 2.5D Temporal, Google (CC BY 4.0)."""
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
    if r['subtype']!='road' or r['class'] not in WID or r['class']=='primary':continue
    g0=loc(wkb.loads(r['geometry']));at=sorted({0.,1.,*[c['at'] for c in r['connectors'] or []]})
    for u,v in zip(at,at[1:]):            # one line per piece between junctions, so shared end points make the graph
        l=shapely.ops.substring(g0,u,v,normalized=True)
        if l.geom_type=='LineString' and l.length>.5 and area.contains(l):roads.append((l.simplify(.4),r['class'],(r['names'] or {}).get('primary')))
# Jhalawar Road: two carriageways, each joined into one line so the flyovers can rise and come down along it.
# Every point gets a height. Where the map marks a bridge the deck is DECK metres up; the ramps are RAMP metres long and never
# lift a ground level junction. (The map has no heights, so DECK and RAMP are ordinary values for an Indian city flyover.)
DECK,RAMP=6.4,115;HY={}
seg=[]
for r in rows('s',['subtype','class','connectors','level_rules']):
    if r['subtype']!='road' or r['class']!='primary':continue
    g=loc(wkb.loads(r['geometry']));L=g.length
    seg.append([list(g.coords),[((q['between'] or [0,1])[0]*L,(q['between'] or [0,1])[1]*L) for q in r['level_rules'] or [] if q['value']==1],[c['at']*L for c in r['connectors'] or []]])
ground=[l for l,c,_ in roads if c not in('footway','path','steps','track')]
ends=STRtree([Point(p) for l in ground for p in(l.coords[0],l.coords[-1])])
k2=lambda p:(round(p[0]),round(p[1]))
starts={k2(q[0][0]):q for q in seg};heads=[q for q in seg if k2(q[0][0]) not in {k2(o[0][-1]) for o in seg}]
for h in heads:
    pts=list(h[0]);dk=list(h[1]);cn=list(h[2]);nx=starts.get(k2(pts[-1]))
    while nx:
        b=LineString(pts).length;pts+=nx[0][1:];dk+=[(b+u,b+v) for u,v in nx[1]];cn+=[b+v for v in nx[2]];nx=starts.get(k2(pts[-1]))
    l=LineString(pts)
    if l.length<150:continue
    dk.sort();m=[]
    for u,v in dk:
        if m and u-m[-1][1]<60:m[-1][1]=max(v,m[-1][1])
        else:m.append([u,v])
    m=[q for q in m if q[1]-q[0]>45]
    jn=[v for v in cn if len(ends.query(l.interpolate(v).buffer(.6)))]     # ground roads really meet here
    prof=[]
    for u,v in m:
        a=max([u-RAMP]+[q+4 for q in jn if q<u+140]);b=min([v+RAMP]+[q-4 for q in jn if q>v-140]);prof.append((a,b));print('deck',[round(q) for q in(*l.interpolate(u).coords[0],*l.interpolate(v).coords[0])],'ramps',round(u-a),round(b-v),'junctions on deck',[round(q) for q in jn if a<q<b])
    def hy(q):return max([0]+[DECK*(lambda t:t*t*(3-2*t))(float(np.clip(min(q-a,b-q)/RAMP,0,1))) for a,b in prof])
    inn=l.intersection(area);
    for part in(inn.geoms if hasattr(inn,'geoms') else[inn]):
        s0=l.project(Point(part.coords[0]));s1=l.project(Point(part.coords[-1]));cut=sorted({s0,s1,*[v for v in jn if s0<v<s1]})
        for u,v in zip(cut,cut[1:]):
            if v-u<1:continue
            up=any(a<v and b>u for a,b in prof)
            if up:
                at_=np.linspace(u,v,max(2,round((v-u)/8)+1));q=LineString([l.interpolate(t).coords[0] for t in at_]);HY[id(q)]=[round(hy(t)*10) for t in at_]
            else:q=shapely.ops.substring(l,u,v).simplify(.3)
            roads.append((q,'primary','Vigyan Nagar Flyover' if up and -1000<q.centroid.y<-590 else 'Jhalawar Road'))
WID['primary']=8.6       # one carriageway
# the lane to the Saakar building (seen on maps north of Country Inn, missing from the street data): it leaves the bend west of the hotel
_i=min((i for i,(l,c,_) in enumerate(roads) if c not in('footway','path','steps','primary')),key=lambda i:roads[i][0].distance(Point(316,-248)));_l,_c,_n=roads[_i];_d=_l.project(Point(316,-252));_q=_l.interpolate(_d);_a=[shapely.ops.substring(_l,0,_d),shapely.ops.substring(_l,_d,_l.length)];roads[_i:_i+1]=[(LineString([*list(_a[0].coords)[:-1],(_q.x,_q.y)]),_c,_n),(LineString([(_q.x,_q.y),*list(_a[1].coords)[1:]]),_c,_n),(LineString([(_q.x,_q.y),(311,-262),(306,-290),(303,-317),(312,-321),(352,-325)]),'service','Saakar Road')]
print('saakar lane from',round(_q.x),round(_q.y),'on',_n,_l.length,_d)
# slip roads beside the flyover: keep them clear of its walls. Shared junction points all move the same way, so nothing disconnects.
PL=unary_union([l for l,c,_ in roads if c=='primary']);SLIP=set()
def push(x,z):
    q=Point(x,z);d=PL.distance(q)
    if d<1.2 or d>=8.6:return(x,z)
    n=shapely.ops.nearest_points(PL,q)[0];return(n.x+(x-n.x)/d*8.6,n.y+(z-n.y)/d*8.6)
for i,(l,c,n) in enumerate(roads):
    if c=='primary' or l.distance(PL)>9:continue
    cc=list(l.segmentize(9).coords);cross=l.intersects(PL) and l.length>14 and c!='tertiary'
    q=LineString([push(*p) if not cross or p in(cc[0],cc[-1]) else p for p in cc]).simplify(.35);roads[i]=(q,c,n)
    if c=='tertiary' and np.mean([PL.distance(Point(p))<13 for p in cc])>.5:SLIP.add(id(q))
print('roads',len(roads),sum(l.length for l,_,_ in roads)/1000,'km',collections.Counter(c for _,c,_ in roads))
# ---- measured buildings: H metres, P certainty, half metre cells
from scipy import ndimage
from PIL import Image,ImageDraw
_z=np.load(f'{SRC}/heights.npz');HT,PR=_z['H'],_z['P'];GX,GZ=-1140,-1540;MASK=ndimage.binary_opening((PR>.32)&(HT>1.8),iterations=2)
def at(M,x,z):i=np.clip(((np.asarray(z)-GZ)*2).astype(int),0,M.shape[0]-1);j=np.clip(((np.asarray(x)-GX)*2).astype(int),0,M.shape[1]-1);return M[i,j]
def paint(ps):
    im=Image.new('1',(MASK.shape[1],MASK.shape[0]));d=ImageDraw.Draw(im)
    for p in ps:
        for q in(p.geoms if hasattr(p,'geoms') else[p]):
            d.polygon([((x-GX)*2,(z-GZ)*2) for x,z in q.exterior.coords],fill=1);[d.polygon([((x-GX)*2,(z-GZ)*2) for x,z in r.coords],fill=0) for r in q.interiors]
    return np.array(im)
def under(M,g):
    x0,z0,x1,z1=g.bounds;X,Z=np.meshgrid(np.arange(x0+.25,x1,.5),np.arange(z0+.25,z1,.5));k=shapely.contains_xy(g,X.ravel(),Z.ravel());return at(M,X.ravel()[k],Z.ravel()[k])
# street width: how far apart the houses really stand on both sides
RW={}
for l,c,_ in roads:
    if c not in('residential','unclassified','living_street','service') or l.length<8:continue
    gap=[];lim=[]
    for s_ in np.arange(2,l.length-1,5):
        p,q=l.interpolate(s_),l.interpolate(s_+.5);t=np.array([q.x-p.x,q.y-p.y]);t/=max(np.hypot(*t),1e-6);n=np.array([-t[1],t[0]]);r=np.arange(0,16,.5)
        a=[next((float(k) for k,v in zip(r,at(MASK,p.x+sd*n[0]*r,p.y+sd*n[1]*r)) if v),16) for sd in(1,-1)]
        if max(a)<16:gap.append(sum(a));lim.append(min(a))
    if len(gap)>=2:RW[id(l)]=float(np.clip(np.median(gap)*.7,4 if c=='service' else 4.6,8))
def wd(l,c):return 6.2 if id(l) in SLIP else RW.get(id(l),WID[c])
print('street widths measured',len(RW),'median',np.median(list(RW.values())))
# ---- student areas: where coaching, hostels, messes and book shops sit close together, plus the main roads that join them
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
STU=[p for p,k,n,c in P if k in('hostel','coaching','mess','xerox','books')]
_t=STRtree(STU);core=[p for p in STU if sum(p.distance(STU[j])<120 for j in _t.query(p.buffer(120)))>=7]
Z=unary_union([p.buffer(62) for p in core]).buffer(45).buffer(-45);Z=unary_union([q for q in(Z.geoms if hasattr(Z,'geoms') else[Z]) if q.area>22000]).buffer(0)
Z=Polygon(Z.exterior) if Z.geom_type=='Polygon' else unary_union([Polygon(q.exterior) for q in Z.geoms])
Z=unary_union([Z,box(-120,-120,160,170),box(-470,-420,-280,60)])          # around the tapri, and the strip with the big coaching towers
MAIN=[l for l,c,_ in roads if c in('primary','secondary','tertiary')]
print('student areas',len(Z.geoms) if hasattr(Z,'geoms') else 1,'km2',Z.area/1e6,'of',area.area/1e6)
def lane(l,c,n):return c in('primary','secondary','tertiary') or l.intersection(Z).length>.5*l.length or n in('Saakar Road','ROAD NUMBER 2','ORIENTAL BANK ROAD','IL TEMPLE ROAD','Road 1','sabji mandi main road')
allroads=roads;roads=[q for q in roads if lane(*q)]
# the real streets that link neighbouring student areas: the shortest way between every pair of them
import heapq
def ways(rs):
    adj=collections.defaultdict(list)
    for i,(l,c,_) in enumerate(rs):
        a,b=k2(l.coords[0]),k2(l.coords[-1]);w=l.length*(.75 if c in('primary','tertiary') else 1);adj[a].append((b,w,i));adj[b].append((a,w,i))
    return adj
adj=ways(allroads);zs=[q for q in(Z.geoms if hasattr(Z,'geoms') else[Z])];have={id(q[0]) for q in roads}
cen=[]
for q in zs:
    c=q.representative_point();cen.append(min((n for n in adj if len(adj[n])>1),key=lambda n:math.dist(n,(c.x,c.y))))
for i,a in enumerate(cen):
    dist={a:0};prev={};hp=[(0,a)]
    while hp:
        d,n=heapq.heappop(hp)
        if d>dist[n]:continue
        for m,w,e in adj[n]:
            if d+w<dist.get(m,1e18):dist[m]=d+w;prev[m]=(n,e);heapq.heappush(hp,(d+w,m))
    for j,b in enumerate(cen):
        if j<=i or b not in dist or zs[i].distance(zs[j])>700:continue
        while b!=a:
            b,e=prev[b]
            if id(allroads[e][0]) not in have:have.add(id(allroads[e][0]));roads.append(allroads[e])
LINKS=[l for l,c,n in roads if l.intersection(Z).length<.5*l.length and c not in('primary','secondary','tertiary')]
print('linking streets km',sum(l.length for l in LINKS)/1000)
# one connected street network: drop lanes that lost their link
while True:
    par={}
    def fd(a):
        while par.setdefault(a,a)!=a:a=par[a]
        return a
    for l,_,_ in roads:par[fd(k2(l.coords[0]))]=fd(k2(l.coords[-1]))
    grp=collections.Counter()
    for l,_,_ in roads:grp[fd(k2(l.coords[0]))]+=l.length
    top=grp.most_common(1)[0][0];cut=[q for q in roads if fd(k2(q[0].coords[0]))!=top];print('street groups',[round(v) for _,v in grp.most_common(6)])
    roads=[q for q in roads if fd(k2(q[0].coords[0]))==top or q[1]=='primary'];break
print('streets kept km',sum(l.length for l,_,_ in roads)/1000,'of',sum(l.length for l,_,_ in allroads)/1000)
EDGE=unary_union([Z.buffer(6),*[l.buffer(30) for l in MAIN],*[l.buffer(24) for l in LINKS]])          # houses are built inside this
BACK=EDGE.buffer(34)                                                       # and one plain row behind it closes the view
def flat(l):return id(l) not in HY
asph=unary_union([l.buffer(wd(l,c)/2,cap_style=2 if c in('footway','path') else 1,resolution=4) for l,c,_ in roads if flat(l)])
big=[(l,c) for l,c,_ in roads if c not in('footway','path','steps','track')]
walk=unary_union([l.buffer(wd(l,c)/2+(2.2 if WID[c]>8 else 1.0),resolution=4) for l,c in big])
walkg=unary_union([l.buffer(wd(l,c)/2+(2.2 if WID[c]>8 else 1.0),resolution=4) for l,c in big if flat(l)])
# ---- the canal between the Allen strip and the park: a concrete channel, bridged wherever a street crosses it
_w=[loc(wkb.loads(r['geometry'])) for r in rows('w',['subtype'])];_w=[g.intersection(area) for g in _w]
def slide(l):
    # the line on the map is a few metres off in places: move each point to the middle of the gap between the houses
    o=[]
    for s_ in np.linspace(0,l.length,max(2,round(l.length/12)+1)):
        p,q=l.interpolate(max(0,s_-3)),l.interpolate(min(l.length,s_+3));t=np.array([q.x-p.x,q.y-p.y]);t/=max(np.hypot(*t),1e-6);n=np.array([-t[1],t[0]]);c=l.interpolate(s_);r=np.arange(-14,14.5,.5);b=at(MASK,c.x+r*n[0],c.y+r*n[1]);best=(-1,0,0);i=0
        while i<len(r):
            if b[i]:i+=1;continue
            j=i
            while j<len(r) and not b[j]:j+=1
            m=(r[i]+r[j-1])/2;w=min(r[j-1]-r[i],16);best=max(best,(w-abs(m)*.5,m,w));i=j
        o.append((c.x,c.y,n,best[1]))
    f=np.convolve(np.pad([q[3] for q in o],2,'edge'),np.ones(5)/5,'valid');return LineString([(x+n[0]*k,z+n[1]*k) for (x,z,n,_),k in zip(o,f)])
WL=[slide(l) for g in _w if 'Line' in g.geom_type for l in(g.geoms if hasattr(g,'geoms') else[g]) if l.length>20]
POND=unary_union([g for g in _w if 'Poly' in g.geom_type]);CH=unary_union([l.buffer(4.2,cap_style=2) for l in WL])
walk=walk.union(CH.buffer(1.2))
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
# the footprints were traced on another picture: slide them all to where the height data and the road map agree
_f=paint([b[0] for b in B]);_m=MASK.astype('f4');_b=(-1,0,0)
for dx in range(-14,15):
    for dz in range(-14,15):
        q=_m[40:-40,40:-40][np.roll(np.roll(_f,dz,0),dx,1)[40:-40,40:-40]].mean();_b=max(_b,(q,dx/2,dz/2))
SH=_b[1:];print('footprints moved by',SH,'cover',_b[0],'before',_m[_f].mean());B=[[affinity.translate(g,*SH),n] for g,n in B]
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
# ---- keep only houses that the height data also sees, then fill in the ones the footprints miss
KEEPOUT=box(-7,36,14,58)                       # the tapri corner stays open
WALK=paint([walk]);n0=len(clean)
clean=[b for b in clean if (lambda v:len(v)>8 and v.mean()>.45)(under(MASK,b[0]))]
print('footprints confirmed',len(clean),'of',n0)
rng0=random.Random(3);near_=STRtree([l for l,c in big]);DR=[l for l,c in big]
rest=ndimage.binary_opening(MASK&~WALK&~ndimage.binary_dilation(paint([b[0] for b in clean]),iterations=1)&~paint([KEEPOUT]),iterations=3)
lab,nl=ndimage.label(rest);new=[]
for k,sl in enumerate(ndimage.find_objects(lab)):
    i,j=np.nonzero(lab[sl]==k+1)
    if len(i)<100:continue
    x,z=(j+sl[1].start)/2+GX+.25,(i+sl[0].start)/2+GZ+.25;C=np.array([x.mean(),z.mean()]);votes=collections.Counter()
    for q in near_.query(box(x.min()-15,z.min()-15,x.max()+15,z.max()+15)):
        cc=np.array(DR[q].coords)
        for u,v in zip(cc,cc[1:]):votes[round(math.degrees(math.atan2(v[1]-u[1],v[0]-u[0]))%90/3)]+=float(np.hypot(*(v-u)))
    # line the plots up with the block itself
    best=(1e18,0)
    for dg in {v*3 for v,_ in votes.most_common(4)}|{0}:
        for e in(-2,0,2):
            r_=math.radians(dg+e);u=x*math.cos(r_)+z*math.sin(r_);v=-x*math.sin(r_)+z*math.cos(r_);hu=np.histogram(u,np.arange(u.min(),u.max()+2,1))[0].astype(float);hv=np.histogram(v,np.arange(v.min(),v.max()+2,1))[0].astype(float);sc=-(np.abs(np.diff(hu)).max(initial=0)+np.abs(np.diff(hv)).max(initial=0))
            best=min(best,(sc,r_))
    r_=best[1];u=x*math.cos(r_)+z*math.sin(r_);v=-x*math.sin(r_)+z*math.cos(r_)
    # plots run along the nearest street
    lq=DR[near_.nearest(Point(*C))];s_=lq.project(Point(*C));p,q=lq.interpolate(max(0,s_-2)),lq.interpolate(min(lq.length,s_+2));ta=math.atan2(q.y-p.y,q.x-p.x)
    if abs(math.cos(ta-r_))<.7:r_+=math.pi/2;u=x*math.cos(r_)+z*math.sin(r_);v=-x*math.sin(r_)+z*math.cos(r_)
    a_=u.min()
    while a_<u.max()-1:
        w=rng0.uniform(8,12.5)
        if u.max()-a_-w<5:w=u.max()-a_+.01
        m=(u>=a_)&(u<a_+w);vv=v[m];uu=u[m]
        if len(vv)>40:
            h_,ed=np.histogram(vv,np.arange(vv.min(),vv.max()+1.5,1));full=h_>=.45*4*w;st=None
            for t_ in range(len(full)+1):
                on=t_<len(full) and full[t_]
                if on and st is None:st=t_
                if not on and st is not None:
                    d0,d1=ed[st],ed[t_];st=None
                    if d1-d0<4:continue
                    nn=max(1,round((d1-d0)/14.5))
                    for e in range(nn):
                        e0,e1=d0+(d1-d0)*e/nn,d0+(d1-d0)*(e+1)/nn;mm=(vv>=e0)&(vv<e1);U=uu[mm]
                        if len(U)<60:continue
                        u0,u1=np.percentile(U,[1.5,98.5]);u0=a_ if u0-a_<1.2 else u0;u1=a_+w if a_+w-u1<1.2 else u1
                        if u1-u0<3.2:continue
                        g=Polygon([(a*math.cos(r_)-b*math.sin(r_),a*math.sin(r_)+b*math.cos(r_)) for a,b in((u0,e0),(u1,e0),(u1,e1),(u0,e1))]);new.append(g)
        a_+=w
print('houses the footprints miss',len(new))
ct=STRtree([b[0] for b in clean]);old=[b[0] for b in clean]
for g in new:
    for j in ct.query(g):
        if old[j].intersects(g):g=g.difference(old[j].buffer(.05,join_style=2))
    g=g.difference(walk)
    if hasattr(g,'geoms'):g=max(g.geoms,key=lambda q:q.area) if len(g.geoms) else Polygon()
    if g.is_empty or g.geom_type!='Polygon':continue
    g=Polygon(g.exterior).buffer(-.5,join_style=2).buffer(.5,join_style=2)
    if hasattr(g,'geoms'):g=max(g.geoms,key=lambda q:q.area) if len(g.geoms) else Polygon()
    if g.is_empty or g.area<24:continue
    g=Polygon(g.exterior).simplify(.6);m=g.minimum_rotated_rectangle
    if g.is_valid and not g.is_empty and min(np.hypot(*(np.diff(np.array(m.exterior.coords)[:3],axis=0).T)))>3:clean.append([shapely.geometry.polygon.orient(g,1),None])
clean=[b for b in clean if not b[0].intersects(KEEPOUT)]
print('buildings',len(clean))
clean=[b for b in clean if BACK.contains(b[0].centroid)];print('kept',len(clean),'plain back row',sum(not EDGE.contains(b[0].centroid) for b in clean))
# ---- real places by name (tools/real_places.csv): temples and the Saakar building first, because they may need ground of their own
import csv
REAL=[(k,n,float(x),float(z)) for k,n,x,z,_ in list(csv.reader(open('tools/real_places.csv',encoding='utf-8')))[1:]];TOP=["McDonald's",'Burger King',"Domino's Pizza",'Subway',"Levi's Exclusive Store",'Adidas Store'];REAL.sort(key=lambda r:r[1] not in TOP)
SAAKAR=affinity.rotate(box(306,-354,356,-330),-4.5)
clean=[b for b in clean if not b[0].intersects(SAAKAR.buffer(1))]+[[shapely.geometry.polygon.orient(SAAKAR,1),None]]
TEMPLE={}
for k,n,x,z in REAL:
    if not k.startswith('temple:'):continue
    q=Point(x,z);j=min((i for i in range(len(clean)) if id(clean[i]) not in TEMPLE),key=lambda i:clean[i][0].distance(q)+(0 if clean[i][0].area>45 else 9));d_=clean[j][0].distance(q)
    if d_<9 and 45<clean[j][0].area<1600:TEMPLE[id(clean[j])]=(k[7:],n);print('temple',n,'on',round(clean[j][0].area),'m2, off by',round(d_));continue
    w=min(((LineString([q,g_]).length,g_) for l,c in big if flat(l) for g_ in[l.interpolate(l.project(q))]),key=lambda v:v[0]);ang=math.degrees(math.atan2(w[1].y-z,w[1].x-x));busy=unary_union([b[0] for b in clean if b[0].distance(q)<45]+[walk])
    best=None
    for r in range(0,26,2):
        for t in range(0,360,20):
            for s_ in(11,9,7.5):
                g=affinity.rotate(box(x+r*math.cos(math.radians(t))-s_/2,z+r*math.sin(math.radians(t))-s_/2,x+r*math.cos(math.radians(t))+s_/2,z+r*math.sin(math.radians(t))+s_/2),ang)
                if best is None and g.distance(busy)>.6:best=g
        if best is not None:break
    if best is None:print('NO ROOM for',n);continue
    clean.append([shapely.geometry.polygon.orient(best,1),None]);TEMPLE[id(clean[-1])]=(k[7:],n);print('temple',n,'on a new plot',round(best.centroid.distance(q)),'m off')
# a temple gets a clean rectangular plot: small houses inside its own compound go, and it never reaches a street or a bigger neighbour
for i in range(len(clean)):
    if id(clean[i]) not in TEMPLE:continue
    was=TEMPLE.pop(id(clean[i]));full=clean[i][0].minimum_rotated_rectangle;others=[b for b in clean if b is not clean[i] and b[0].distance(full)<1 and not(b[0].area<520 and b[0].intersection(full).area>.35*b[0].area)];stop=unary_union([walk]+[b[0] for b in others])
    for k_ in range(100,30,-3):
        g=affinity.scale(full,k_/100,k_/100)
        if g.intersection(stop).area<.5:break
    clean[i]=[shapely.geometry.polygon.orient(g,1),*clean[i][1:]];TEMPLE[id(clean[i])]=was;print('plot',was[1],k_,'%',round(g.area),'m2')
holy=unary_union([b[0] for b in clean if id(b) in TEMPLE]);clean=[b for b in clean if id(b) in TEMPLE or b[0].intersection(holy).area<1]
gt=STRtree([b[0] for b in clean]);bigf=[q for q in big if flat(q[0])];bl=[l for l,c in bigf];rt=STRtree(bl)
bk=collections.defaultdict(list)
for p,k,n,c in P:
    j=gt.nearest(p)
    if clean[j][0].distance(p)<25:bk[j].append((k,n))
allen={n.lower():p for p,k,n,c in P if 'allen' in n.lower()}
# ---- per building attributes
rng=random.Random(7);out=[]
KI=['house','hostel','hotel','coaching','food','cafe','gym','medical','hospital','books','kirana','salon','bank','temple','mobile','cloth','police','mess','xerox','kachori','shop','shed','plain']
FL=0
hosteldens=STRtree([p for p,k,_,_ in P if k in('hostel','coaching')])
_hm={}
def HM(i):
    if i not in _hm:
        v=under(HT,clean[i][0]);v=v[v>1.5];_hm[i]=float(np.percentile(v,75)) if len(v) else 3
    return _hm[i]
FRONT=[]
for i,(g,n) in enumerate(clean):
    ks=[k for k,_ in bk[i]];a=g.area;c=g.centroid
    w1=bl[rt.nearest(c)];dr=g.distance(w1);rc=bigf[rt.nearest(c)][1]
    dens=len(hosteldens.query(c.buffer(110)));nm=(n or '')
    main=next((k for k in ('coaching','hostel','hotel','hospital','temple') if k in ks),None)
    if main is None:main='hostel' if a>95 and rng.random()<min(.75,.06*dens) else 'house'
    v=under(HT,g);v=v[v>1.5];hm=float(np.percentile(v,75))*(1.08 if len(v) and np.percentile(v,75)>9 else 1) if len(v) else 3
    if main=='house' and hm>=12.5 and dens>2 and a<900 and rng.random()<.85:main='hostel'
    if main=='hostel' and hm<5.5 and 'hostel' not in ks:main='house'
    if a<28 and main=='house':main='shed'
    back=not EDGE.contains(c)
    if back:main='plain'
    if id(clean[i]) in TEMPLE:main='temple';back=False;ks=[]
    if g.equals(shapely.geometry.polygon.orient(SAAKAR,1)):main='coaching';hm=27;back=False
    G0={'hospital':3.8,'coaching':4}.get(main,3.3);f=1 if main in('temple','shed') else max(1,min(14,1+round((hm-G0-.4)/3.1)))
    pts=np.array(g.exterior.coords)[:-1];fr=0
    for e in range(len(pts)):
        p0,p1=pts[e],pts[(e+1)%len(pts)];L=np.hypot(*(p1-p0));mid=(p0+p1)/2;d=(p1-p0)/max(L,1e-6);nrm=np.array([d[1],-d[0]])   # outward for ccw in (x,z)
        q=Point(mid+nrm*.8);st=0
        near=bl[rt.nearest(q)];
        others=[j for j in gt.query(q) if j!=i and clean[j][0].contains(q)]
        if others:st=3 if min(HM(j) for j in others)<HM(i)-3 else 2          # party wall; 3 where it shows above a lower neighbour
        else:
            qq=near.interpolate(near.project(q));v=np.array([qq.x,qq.y])-mid;dist=np.hypot(*v)
            if dist<16 and L>2:FRONT.append(Polygon([p0,p1,p1+nrm*(dist+.5),p0+nrm*(dist+.5)]).buffer(.7))
            if dist<14 and np.dot(v/max(dist,1e-6),nrm)>.55 and L>2.2:
                sight=LineString([q,qq]);
                if not any(j!=i and clean[j][0].crosses(sight) for j in gt.query(sight)):st=1
        fr|=st<<(2*e)
    if back:fr=0;ks=[]
    shops=sorted({k for k in ks if k not in('hostel','coaching','hotel','hospital','temple','park')})
    if main=='temple':shops=[]
    if not shops and fr&0x55555555 and main in('house','hostel') and rng.random()<(.8 if WID[rc]>8 else .34 if dens>4 else .16):shops=[rng.choice(['kirana','food','books','salon','mobile','medical','cafe','xerox','mess','shop','cloth'])]
    out.append([KI.index(main),f,[KI.index(s) for s in shops],fr,[int(round(v*10)) for v in pts.flatten()]])
    if id(clean[i]) in TEMPLE:out[-1]+=[TEMPLE[id(clean[i])][1],[],TEMPLE[id(clean[i])][0]]
# the big coaching buildings and the mall, on the building that stands where the map puts them (names changed, see README)
for nm_,x,z in[('AILAAN · SANKALP',-433,-134),('AILAAN · SAMARTH',-437,-290),('AILAAN · SABAL',-385,-314),('AILAAN · SAFALYA',-375,-20),('AILAAN · SUKALP',-146,-810),('AILAAN · SAAVINAY',-267,-916),('AILAAN · SAMAYIK',-203,-1302),('AILAAN · SAAKAR',331,-342),('CITY MALL',562,-105),('RIZZONANCE',606,-268)]:
    j=max(range(len(clean)),key=lambda i:0 if len(out[i])>5 or clean[i][0].centroid.distance(Point(x,z))>75 else clean[i][0].area**.6/(18+clean[i][0].distance(Point(x,z))))
    out[j][0]=KI.index('coaching');out[j]=out[j][:5]+([nm_] if nm_ else []);c=clean[j][0].centroid;print('named',nm_,round(c.x),round(c.y),'m2',round(clean[j][0].area),'floors',out[j][1])
print('kinds',collections.Counter(KI[o[0]] for o in out))
# ---- real names: every place goes on the building that stands at its real position. Coaching brands in the list are spelled a little differently.
MAIN_={'hostel':'hostel','hotel':'hotel','coach':'coaching','school':'coaching','hospital':'hospital'};SHOP_={};fixed={j for j,o in enumerate(out) if len(o)>5};lost=[];gt=STRtree([b[0] for b in clean]);front=lambda j:bool(out[j][3]&0x55555555)
bays=lambda j:sum(max(1,round(math.dist(p,q)/3)) for e,(p,q) in enumerate(zip(list(clean[j][0].exterior.coords)[:-1],list(clean[j][0].exterior.coords)[1:])) if out[j][3]>>(2*e)&3==1)
for k,n,x,z in REAL:
    if k not in MAIN_:continue
    q=Point(x,z);l=[j for j in gt.query(q.buffer(24)) if j not in fixed and out[j][0]!=KI.index('plain') and front(j) and clean[j][0].area>38 and clean[j][0].distance(q)<24]
    if not l:lost.append(n);continue
    j=min(l,key=lambda j:clean[j][0].distance(q)+clean[j][0].centroid.distance(q)*.15+(5 if clean[j][0].area<70 else 0)-(3 if k=='coach' and out[j][0]==KI.index('coaching') else 0));fixed.add(j);o=out[j];o[0]=KI.index(MAIN_[k]);o[1]=max(o[1],2 if k!='hostel' else 3);out[j]=o[:5]+[n,[]]+([k] if k in('school','coach') else [])
for k,n,x,z in REAL:
    if k in MAIN_ or k.startswith('temple'):continue
    q=Point(x,z);l=[j for j in gt.query(q.buffer(24)) if out[j][0] not in(KI.index('plain'),KI.index('temple')) and not(len(out[j])>5 and str(out[j][5]).startswith('AILAAN')) and front(j) and clean[j][0].distance(q)<24 and len(SHOP_.get(j,[]))<min(6 if len(out[j])>5 and out[j][5]=='CITY MALL' else 3,bays(j)-1 if bays(j)>1 else 1)]
    if not l:lost.append(n);continue
    j=min(l,key=lambda j:clean[j][0].distance(q)+len(SHOP_.get(j,[]))*3);SHOP_.setdefault(j,[]).append((k,n))
for j,v in SHOP_.items():
    o=out[j];o[2]=[KI.index(k) for k,_ in v];out[j]=[*o[:5],o[5] if len(o)>5 else None,[n for _,n in v],*o[7:]]
print('real names on',len(fixed)+len(set(SHOP_)-fixed),'buildings;',len(lost),'places without a building near:',lost)
# a building the map knows only as somebody else's coaching or school keeps a plain board
json.dump([[i,KI[o[0]],*(round(v) for v in clean[i][0].centroid.coords[0])] for i,o in enumerate(out) if KI[o[0]] in('hostel','hotel','hospital') and len(o)<6 and o[3]&0x55555555],open('/tmp/w/unnamed.json','w'))
# ---- ground tiles
T=96;minx,minz,maxx,maxz=area.bounds;tiles={}
def polys(g):
    if g.is_empty:return []
    gs=g.geoms if hasattr(g,'geoms') else [g];r=[]
    for q in gs:
        if q.geom_type=='Polygon' and q.area>.3:
            r.append([[int(round(v*10)) for v in np.array(ring.coords)[:-1].flatten()] for ring in [q.exterior,*q.interiors] if abs(Polygon(ring).area)>.3])
    return r
asph=asph.simplify(.12)
# paved ground under the flyovers, where the vendors and the parked bikes are
deckg=unary_union([shapely.ops.substring(l,max(0,next((k for k,y in enumerate(HY[id(l)]) if y>20),0)*8),l.length) for l,c,_ in roads if not flat(l)]).buffer(6.6,cap_style=2).buffer(2).buffer(-2);walkonly=walkg.union(deckg).simplify(.12)
parks=[loc(wkb.loads(r['geometry'])) for r in rows('l',['subtype']) if r['subtype'] in('park','recreation','pitch')]
parks=[(p if p.is_valid else p.buffer(0)) for p in parks if p.geom_type in('Polygon','MultiPolygon')]
allb=unary_union([b[0] for b in clean]);pk=unary_union(parks).difference(walkonly.buffer(.5)).difference(allb.buffer(.3)) if parks else Polygon()
for ix in range(math.floor(minx/T),math.ceil(maxx/T)):
    for iz in range(math.floor(minz/T),math.ceil(maxz/T)):
        bx=box(ix*T,iz*T,ix*T+T,iz*T+T);a=asph.intersection(bx);w=walkonly.intersection(bx).difference(asph);p=pk.intersection(bx)
        t=[polys(a),polys(w),polys(p.simplify(.3))]
        if any(t):tiles[f'{ix},{iz}']=t
# ---- output
# ---- walls, water, trees
def ring_lines(g):return [LineString(r.coords) for q in(g.geoms if hasattr(g,'geoms') else[g]) if q.geom_type=='Polygon' for r in[q.exterior,*q.interiors]]
roadkeep=asph.buffer(.9);water=CH.difference(roadkeep);fences=[]
def fence(kind,l):
    for q in(l.geoms if hasattr(l,'geoms') else[l]):
        if q.geom_type=='LineString' and q.length>1.2:fences.append([kind,[int(round(v*10)) for v in np.array(q.simplify(.25).coords).flatten()]])
for l in ring_lines(water):fence(0,l)                                       # channel edge
cp=max((p for p in parks if p.geom_type=='Polygon'),key=lambda p:p.area if p.distance(Point(70,-400))<50 else 0);cp=Polygon(cp.exterior)
# park gates: where the park wall comes closest to a street, on the hostel side and on the Indra Vihar side
GATE=[]
for x,z in[(195,-735),(-125,-672),(-54,-55)]:      # main gate on the north, the temple side, gate 3 by the hostels
    a=cp.exterior.interpolate(cp.exterior.project(Point(x,z)));l=min((l for l,c,_ in roads if flat(l) and c not in('footway','path')),key=lambda l:l.distance(a));b=l.interpolate(l.project(a));print('gate',round(a.x),round(a.y),'street',round(a.distance(b),1),'m')
    s_=cp.exterior.project(a);p,q=cp.exterior.interpolate(s_-4),cp.exterior.interpolate(s_+4);L_=math.dist((p.x,p.y),(q.x,q.y));GATE.append([a.x,a.y,(q.x-p.x)/L_,(q.y-p.y)/L_,LineString([a,b]).buffer(4.6) if a.distance(b)>.1 else a.buffer(4.6)])
SW=max((Polygon(r) for q in(walkonly.geoms if hasattr(walkonly,'geoms') else[walkonly]) for r in q.interiors if Polygon(r).contains(Point(-225,8))),key=lambda q:q.area).buffer(-.6);SW=Polygon(SW.exterior).simplify(.3);print('swastik park m2',round(SW.area),[round(v) for v in SW.bounds])
SWG=[]
for x,z in[(-176,6),(-228,34)]:
    s_=SW.exterior.project(Point(x,z));a,p,q=(SW.exterior.interpolate(s_+k) for k in(0,-3,3));L_=math.dist((p.x,p.y),(q.x,q.y));SWG.append([a.x,a.y,(q.x-p.x)/L_,(q.y-p.y)/L_,a.buffer(4.6)])
gz=unary_union([g[4] for g in GATE+SWG]);print('park gates',[[round(v) for v in g[:2]] for g in GATE])
fence(1,LineString(cp.exterior.coords).difference(gz).difference(walkonly.buffer(.6)).difference(allb.buffer(.4)))
fence(1,LineString(SW.exterior.coords).difference(gz))
swp=SW.buffer(-5.5);swp=swp.difference(swp.buffer(-1.9));swp=unary_union([swp,*[LineString([g[:2],SW.centroid.coords[0]]).buffer(1) for g in SWG]]).intersection(SW).buffer(.01);swp=unary_union([swp,SW.centroid.buffer(4.2)]);walkonly=walkonly.union(swp);pk=pk.union(SW.difference(swp))
# Oxygen Park (City Park): a ring canal for boats, 1.04 km long and 12 m wide, with a jogging track beside it, four bridges and the sights.
# The lengths are the park's own published ones; the exact line of the canal is not in the map data. Sights stand where maps show them.
ringof=lambda d:(lambda q:max(q.geoms,key=lambda v:v.area) if hasattr(q,'geoms') else q)(cp.buffer(-float(d)-22).buffer(22))
ins=min(np.arange(20,220,2),key=lambda d:abs((lambda q:0 if q.is_empty else q.length)(ringof(d))-1040));ring=LineString(ringof(ins).simplify(.4).exterior.coords);lake=ring.buffer(6);print('park canal inset',ins,'length',round(ring.length))
jog=ring.buffer(10.4).difference(ring.buffer(7.4));PATHS=[jog];BR=[];SIGHT=[];centre=Polygon(ring).representative_point()
for f_,k in((.06,'stone'),(.3,'wood'),(.55,'stone'),(.8,'ramp')):
    p,q=(ring.interpolate(ring.length*f_+d) for d in(-1,1));t=np.array([q.x-p.x,q.y-p.y]);t/=np.hypot(*t);n_=np.array([-t[1],t[0]]);c=ring.interpolate(ring.length*f_);rc_=LineString([(c.x-n_[0]*9,c.y-n_[1]*9),(c.x+n_[0]*9,c.y+n_[1]*9)]).buffer(1.9,cap_style=2);BR.append([k,c.x,c.y,n_[0],n_[1]]);lake=lake.difference(rc_);PATHS.append(rc_);i_=c.x+n_[0]*9,c.y+n_[1]*9;o_=c.x-n_[0]*9,c.y-n_[1]*9;PATHS.append(LineString([i_ if Polygon(ring).contains(Point(i_)) else o_,(centre.x,centre.y)]).buffer(1.6))
lake=unary_union([lake,POND.difference(unary_union(PATHS))]).difference(asph.buffer(1.2)).difference(allb.buffer(3))
def spot(k,x,z,r,road=True):
    q=Point(x,z);bad=unary_union([lake,*[p for p in PATHS if p.area<3500]]).buffer(r+.6).union(unary_union([Point(a[1],a[2]).buffer(a[3]+r+1) for a in SIGHT]) if SIGHT else Polygon()).union(allb.buffer(r+1) if k!='pyramid' else Polygon())
    if bad.contains(q):q=min((Point(x+d*math.cos(t),z+d*math.sin(t)) for d in range(1,60,2) for t in np.arange(0,6.28,.26) if not bad.contains(Point(x+d*math.cos(t),z+d*math.sin(t))) and cp.buffer(-r-2).contains(Point(x+d*math.cos(t),z+d*math.sin(t)))),key=lambda v:v.distance(Point(x,z)))
    j_=shapely.ops.nearest_points(jog,q)[0];SIGHT.append([k,round(q.x,1),round(q.y,1),r,round(math.atan2(j_.x-q.x,j_.y-q.y),2)])
    if road:PATHS.append(LineString([(j_.x,j_.y),(q.x+(j_.x-q.x)*min(1,r/max(q.distance(j_),.1)),q.y+(j_.y-q.y)*min(1,r/max(q.distance(j_),.1)))]).buffer(1.5))
# the ways in, each with a fountain
for g in GATE:
    a=Point(g[0],g[1]);j_=shapely.ops.nearest_points(jog,a)[0];L_=a.distance(j_);u=((j_.x-a.x)/L_,(j_.y-a.y)/L_);PATHS.append(LineString([(a.x-u[0]*3,a.y-u[1]*3),(j_.x,j_.y)]).buffer(2.2));PATHS.append(g[4].buffer(-2.4));k_=min(26,L_*.5);f_=(a.x+u[0]*k_,a.y+u[1]*k_);
    if g[0]>-100:PATHS.append(Point(f_).buffer(9));SIGHT.append(['fountain',round(f_[0],1),round(f_[1],1),5.4,0])
# the pyramid stands on the footprint the map has for it
_py=[i for i,b in enumerate(clean) if b[0].distance(Point(100,-150))<14];print('pyramid footprints',_py)
for i in _py:out[i]=None
allb=unary_union([b[0] for b,o in zip(clean,out) if o])
for a in[('pyramid',98,-150,8),('glass',50,-287,15),('windmill',22,-188,3.5),('treeman',28,-620,4),('freedom',185,-607,4),('food',57,-595,8),('hill',-36,-554,17),('aviary',175,-435,17),('flowers',-30,-433,13),('theatre',130,-504,14),('kinetic',centre.x,centre.y,4),('horses',95,-330,7),('kids',95,-230,11),('gym',-20,-300,6)]:spot(*a)
print('park sights',SIGHT)
PW=unary_union(PATHS).difference(lake).difference(allb.buffer(.5)).simplify(.15);walkonly=walkonly.union(PW.difference(asph));pk=pk.difference(PW);gz=unary_union([gz,PW.buffer(1.2),*[Point(a[1],a[2]).buffer(a[3]+1.5) for a in SIGHT]])
for l in ring_lines(lake):fence(2,l)
water=unary_union([water,lake])
# the open plot beside the tapri: a small ground where students play cricket
_sd=box(-103,-52,-60,-2).difference(walkonly.buffer(.4)).difference(asph).difference(allb.buffer(2));_sd=max(_sd.geoms,key=lambda q:q.area) if hasattr(_sd,'geoms') else _sd;print('sidheshwar park',round(_sd.area));pk=pk.union(_sd.buffer(-1))
gap=box(-6,2,98,52).difference(walkonly.buffer(.8)).difference(allb.buffer(.5));gap=max(gap.geoms,key=lambda q:q.area) if hasattr(gap,'geoms') else gap;print('ground by the tapri m2',gap.area);pk=pk.union(gap.difference(KEEPOUT))
# garden strips between the two sides of a road
hole=[Polygon(r) for q in(walkonly.geoms if hasattr(walkonly,'geoms') else[walkonly]) for r in q.interiors];hole=[q for q in hole if q.buffer(-6.5).is_empty and q.area>12];pk=pk.union(unary_union([q.buffer(-.15) for q in hole]).difference(allb.buffer(.3)).difference(CH.buffer(1)));print('garden strips',len(hole))
pk=pk.difference(water)
# plot walls: they close every gap in a street front, so the streets read as streets
DK=unary_union([l for l,c,_ in roads if not flat(l)]).buffer(6);open_=unary_union([allb.buffer(1.1),asph.buffer(1.6),pk.buffer(2.5),water.buffer(2.5),KEEPOUT.buffer(5),gz.buffer(1),Point(-101,6).buffer(14),DK,*FRONT,area.exterior.buffer(4)])
wl=walkonly.buffer(.7,join_style=2).simplify(.2).boundary.difference(open_);wl=[q for q in(wl.geoms if hasattr(wl,'geoms') else[wl]) if q.length>1.6];wl=shapely.ops.linemerge(wl)
for q in wl.geoms:fence(3,q)
print('plot walls',len(wl.geoms),'m',round(wl.length))
for ix in range(math.floor(minx/T),math.ceil(maxx/T)):
  for iz in range(math.floor(minz/T),math.ceil(maxz/T)):
    k=f'{ix},{iz}';bx=box(ix*T,iz*T,ix*T+T,iz*T+T)
    if k not in tiles:
        if not water.intersects(bx) and not pk.intersects(bx):continue
        tiles[k]=[[],[],[]]
    tiles[k][2]=polys(pk.intersection(bx).simplify(.3));tiles[k].append(polys(water.intersection(bx).simplify(.15)))
trees=[];rt_=random.Random(12);no=unary_union([asph.buffer(1.5),allb.buffer(1.5),water.buffer(1.5),DK,gz]);shapely.prepare(no);cells={}
def tree(x,z,d):
    c=(int(x//d),int(z//d))
    if any(math.dist((x,z),o)<d for a in(-1,0,1) for b in(-1,0,1) for o in cells.get((d,c[0]+a,c[1]+b),[])) or no.contains(Point(x,z)):return
    cells.setdefault((d,*c),[]).append((x,z));trees.extend([int(round(x*10)),int(round(z*10))])
near=unary_union([EDGE.buffer(30),cp,CH.buffer(20)])
for p in pk.geoms if hasattr(pk,'geoms') else[pk]:
    x0,z0,x1,z1=p.bounds;big_=p.distance(Point(70,-400))<150;shapely.prepare(p)
    for _ in range(int(p.area/(45 if big_ else 60))):
        x,z=rt_.uniform(x0,x1),rt_.uniform(z0,z1)
        if p.contains(Point(x,z)) and near.contains(Point(x,z)):tree(x,z,11 if big_ else 8)
for l in ring_lines(CH.buffer(2.2)):
    for s_ in np.arange(0,l.length,9):
        q=l.interpolate(s_+rt_.uniform(-3,3))
        if near.contains(q) and not walkonly.buffer(.4).contains(q):tree(q.x,q.y,7)
waste=EDGE.buffer(95).difference(unary_union([EDGE.buffer(-4),pk,cp]));shapely.prepare(waste);x0,z0,x1,z1=area.bounds
for _ in range(int(waste.area/120)*6):
    x,z=rt_.uniform(x0,x1),rt_.uniform(z0,z1)
    if waste.contains(Point(x,z)):tree(x,z,13)
print('trees',len(trees)//2,'fences',len(fences))
circles=[[n,round(np.mean([l.centroid.x for l in ls]),1),round(np.mean([l.centroid.y for l in ls]),1)] for n in('Talwandi Circle','Fountain Circle') if(ls:=[l for l,_,m in roads if m==n])];print(circles)
R=[[ [int(round(v*10)) for v in np.array(l.coords).flatten()],['motorway','trunk','primary','secondary','tertiary','residential','unclassified','living_street','service','footway','path','pedestrian','track','steps'].index(c),int(round(wd(l,c)*10))]+([n or '']+([HY[id(l)]] if id(l) in HY else []) if n or id(l) in HY else []) for l,c,n in roads]
o={'credit':'© OpenStreetMap contributors, Overture Maps Foundation (ODbL); Open Buildings 2.5D Temporal, Google Research (CC BY 4.0)','origin':ORG,'bounds':[round(v) for v in area.bounds],'tile':T,'kinds':KI,'roads':R,'buildings':out,'ground':tiles,'fences':fences,'trees':trees,'circles':circles,'gates':[[round(v,2) for v in g[:4]]+['Oxygen Park'] for g in GATE]+[[round(v,2) for v in g[:4]]+['Swastik Park'] for g in SWG]}
o['park']={'sights':SIGHT,'bridges':[[b[0],*[round(v,2) for v in b[1:]]] for b in BR]};o['buildings']=[b for b in out if b]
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
