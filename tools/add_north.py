"""Adds the two ends of Jhalawar Road and the Chambal riverfront to public/data/city.json.
Run after add_names.py and relief.py. Everything it adds goes to the end of the lists, so the numbers of the old houses and roads stay the same.
The river, the barrage, the bridge and the ghats are laid out here at about half their real length; src/world/river.ts builds them from d['river']."""
import json,math,random,sys
import numpy as np
from shapely.geometry import Polygon,LineString,Point,box,MultiPolygon
from shapely.ops import unary_union
from shapely.strtree import STRtree
import shapely
F='public/data/city.json';d=json.load(open(F));d['roads']=[r for r in d['roads'] if len(r)<6 or r[5]!='new'];R=random.Random(20)
KI=d['kinds'];dm=lambda l:[int(round(v*10)) for v in l]
OLD=[Polygon(np.array(b[4]).reshape(-1,2)/10).buffer(0) for b in d['buildings']];OT=STRtree(OLD)
# ---------------------------------------------------------------- the river
W0,W1,SEC=-960.,272.,14;SW=(W1-W0)/SEC
def Q(x):                                                   # top edge of the ghats on the city side
    t=min(1,max(0,(x-W0)/(W1-W0)));return -1716+26*math.sin(math.pi*t)
WIDE=190                                                    # from the top step on one side to the top step on the other
south=[[round(W0+i*SW,1),round(W0+(i+1)*SW,1),round(Q(W0+(i+.5)*SW)*2)/2] for i in range(SEC)];north=[[a,b,q-WIDE] for a,b,q in south]
RD=64                                                       # the road runs this far behind the top step
def rz(x):return Q(x)+RD
def rn(x):return Q(x)-WIDE-RD
xs=list(np.linspace(W0,W1,29))
# ---------------------------------------------------------------- roads
new=[];BARE=set()
def road(p,w,cls,name=None,y=None,bare=False):              # bare: open road without parked things, poles and wires
    r=[dm([v for q in p for v in q]),cls,int(round(w*10))]
    if bare:BARE.add(id(r))
    r.append(name)
    if y is not None:r.append([int(round(v*10)) for v in y])
    new.append(r);return p
def fine(p,step=8):                                         # points every few metres, for roads that climb
    o=[]
    for a,b in zip(p,p[1:]):
        n=max(1,round(math.dist(a,b)/step));o+=[(a[0]+(b[0]-a[0])*i/n,a[1]+(b[1]-a[1])*i/n) for i in range(n)]
    return o+[p[-1]]
def along(p):
    o=[0]
    for a,b in zip(p,p[1:]):o.append(o[-1]+math.dist(a,b))
    return o
ease=lambda t:(lambda u:u*u*(3-2*u))(min(1,max(0,t)))
J1=(-985.,-1652.);J2=(300.,-1652.);J3=(414.,-1640.);J4=(-985.,-1970.);J5=(258.,-1970.)
road([(-962.7,-1507.3),(-972,-1566),(-981,-1620),J1],8.5,4,'JODHPUR NAMKEEN ROAD')
river=[J1]+[(x,rz(x)) for x in xs]+[J2];road(river[:11],9,4,'Riverfront Road');road(river[10:21],9,4,'Riverfront Road');road(river[20:],9,4,'Riverfront Road')
road([J2,(357,-1648),J3],9,4,'Riverfront Road');road([(317.4,-1469.4),(311,-1530),(303,-1610),J2],6,5);road([(431.9,-1442.3),(431,-1456),(431,-1488),(427,-1512),(424,-1600),J3],5.8,5)
bar=fine([J1,(-993,-1682),(-1002,-1712),(-1002,-1910),(-993,-1940),J4]);s=along(bar);road(bar,9,4,'Kota Barrage',[1.6*ease(v/52)*ease((s[-1]-v)/52) for v in s])
nr=[J4]+[(x,rn(x)) for x in xs[:-1]]+[J5];road(nr[:11],8.5,4,'Kunhadi Ghat Road');road(nr[10:21],8.5,4,'Kunhadi Ghat Road');road(nr[20:],8.5,4,'Kunhadi Ghat Road')
# --- Jhalawar Road (NH-52) to the north: over the riverfront and the river, down to the ground, then open country
XW=lambda z:337.4+.1127*(z+1525.9);XE=lambda z:346.2+.1127*(z+1525.9)
def nh(sep,z0,z1,side,bend,step):                           # one carriageway
    o=[];n=max(1,round(abs(z1-z0)/step))
    for i in range(n+1):
        z=z0+(z1-z0)*i/n;o.append((sep(z,side)+bend(z),z))
    return o
def sepN(z,s):
    k=ease((-z-2150)/170)*4.2;return (XW(z)-k) if s<0 else (XE(z)+k)
bendN=lambda z:46*ease((-z-2260)/520)
yN=lambda z:6.4*(1-ease((-z-1990)/160))
ZN1,ZN2,ZNE=-2176.,-2560.,-2905.
a=nh(sepN,-1525.9,ZN1,-1,bendN,8);a[0]=(337.4,-1525.9);road(a,8.6,2,'Jhalawar Road',[yN(p[1]) for p in a])
b=nh(sepN,ZN1,-1525.9,1,bendN,8);b[-1]=(346.2,-1525.9);road(b,8.6,2,'Jhalawar Road',[yN(p[1]) for p in b])
w1=nh(sepN,ZN1,ZN2,-1,bendN,32);w2=nh(sepN,ZN2,ZNE,-1,bendN,32);e2=nh(sepN,ZNE,ZN2,1,bendN,32);e1=nh(sepN,ZN2,ZN1,1,bendN,32)
w1[0]=a[-1];e1[-1]=b[0];w2[0]=w1[-1];e1[0]=e2[-1]
for p in(w1,w2,e2,e1):road(p,8.6,2,'Jhalawar Road',bare=True)
def turn(p,q,dirz):                                         # the U-turn that joins both carriageways where the road ends
    cx,cz,r=(p[0]+q[0])/2,(p[1]+q[1])/2,math.dist(p,q)/2;o=[]
    for i in range(9):
        t=math.pi*i/8;o.append((cx-math.cos(t)*r*(1 if q[0]>p[0] else -1),cz+dirz*math.sin(t)*r*1.15))
    o[0]=p;o[-1]=q;return o
road(turn(w2[-1],e2[0],-1),8,4,'Jhalawar Road',bare=True);road([w1[0],e1[-1]],7,5,bare=True);road([w1[-1],e1[0]],7,5,bare=True)
road([J5,(247,-2010),(243,-2090),(248,-2145),w1[0]],7,5)
# --- and to the south
XSW=lambda z:594.2+.1088*(z-796.1);XSE=lambda z:603.0+.1088*(z-796.1)
sepS=lambda z,s:(XSW(z)-ease((z-800)/170)*4.2) if s<0 else (XSE(z)+ease((z-800)/170)*4.2)
bendS=lambda z:-52*ease((z-960)/560);ZS1,ZS2=1180.,1560.
s1=nh(sepS,ZS1,796.1,-1,bendS,32);s1[-1]=(594.2,796.1);s2=nh(sepS,ZS2,ZS1,-1,bendS,32);t1=nh(sepS,796.1,ZS1,1,bendS,32);t1[0]=(603.0,796.1);t2=nh(sepS,ZS1,ZS2,1,bendS,32);s2[-1]=s1[0];t2[0]=t1[-1]
for p in(s2,s1,t1,t2):road(p,8.6,2,'Jhalawar Road',bare=True)
road(turn(t2[-1],s2[0],1),8,4,'Jhalawar Road',bare=True);road([s1[0],t1[-1]],7,5,bare=True)
# --- places along it. A frame is (x, z) in the middle between both carriageways, the turn of the road there, and half the distance between them.
# In a frame x runs to the right when one looks north, z towards the city; src/world/highway.ts builds in the same frames.
def frame(z,sep=sepN,bend=bendN):
    m=lambda q:(sep(q,-1)+sep(q,1))/2+bend(q);return (round(m(z),2),z,round(math.atan2(m(z+4)-m(z-4),8),4),round((sep(z,1)-sep(z,-1))/2,2))
def loc(f,x,z):c,k=math.cos(f[2]),math.sin(f[2]);return (f[0]+x*c+z*k,f[1]-x*k+z*c)
def pol(f,*q):return Polygon([loc(f,*v) for v in q])
GATE,DHABA,PUMP,TOLL=frame(-2206.),frame(-2266.),frame(-2262.),frame(-2408.)
E_=lambda f:f[3]+4.1                                        # outer edge of the asphalt
TOLLY=pol(TOLL,(-13,-92),(-24,-44),(-24,44),(-13,92),(13,92),(24,44),(24,-44),(13,-92)).difference(pol(TOLL,(-3.9,-96),(3.9,-96),(3.9,96),(-3.9,96)))
PUMPY=pol(PUMP,(E_(PUMP),-52),(E_(PUMP)+4,-36),(E_(PUMP)+7,-29),(43,-27),(43,27),(E_(PUMP)+7,29),(E_(PUMP)+4,36),(E_(PUMP),52))
DHABY=pol(DHABA,(-E_(DHABA),-50),(-E_(DHABA)-4,-34),(-E_(DHABA)-5.5,-30),(-E_(DHABA)-5.5,30),(-E_(DHABA)-4,34),(-E_(DHABA),50))
YARD=unary_union([TOLLY.buffer(5),pol(TOLL,(20,-22),(50,-22),(50,22),(20,22)),PUMPY.buffer(3),pol(PUMP,(20,-34),(62,-34),(62,34),(20,34)),pol(DHABA,(-68,-36),(-10,-36),(-10,36),(-68,36))])
END_=[((w2[-1],w2[-2]),(e2[0],e2[1])),((s2[0],s2[1]),(t2[-1],t2[-2]))];ONWARD=[]                       # where the road goes on for the eye only
for two in END_:
    for a_,b_ in two:k=math.dist(a_,b_);ONWARD.append([a_,(a_[0]+(a_[0]-b_[0])/k*760,a_[1]+(a_[1]-b_[1])/k*760)])
# --- a lane behind the hotels of the riverfront, and cross lanes to it
LN=45;crx=[-868,-692,-516,-296,-120,56,212];lane=[(x,rz(x)+LN) for x in xs if x<285]
cuts=[]
def onlane(x):return (x,rz(x)+LN)
nodes=[-960]+crx+[272];LL=[]
for a_,b_ in zip(nodes,nodes[1:]):
    p=[onlane(a_)]+[onlane(x) for x in xs if a_+4<x<b_-4]+[onlane(b_)];LL.append(p)
W_=(-976.5,-1593.);LL[0]=[W_]+LL[0];LL[-1]=LL[-1]+[(303,-1610)]
# the roads they meet are cut there
def cut(name,pt,first=None):
    best=None
    for i,r in enumerate(new):
        if len(r)>4 or (name and r[3]!=name):continue
        p=np.array(r[0]).reshape(-1,2)/10;l=LineString(p);dd=l.distance(Point(pt))
        if best is None or dd<best[0]:best=(dd,i,l)
    _,i,l=best;q=l.project(Point(pt))
    if q<1 or q>l.length-1:return tuple(l.coords[0] if q<1 else l.coords[-1])
    e=l.interpolate(q);c=list(l.coords);k=next(j for j in range(1,len(c)) if l.project(Point(c[j]))>=q-1e-6)
    A=c[:k]+[(e.x,e.y)];B=[(e.x,e.y)]+[v for v in c[k:] if math.dist(v,(e.x,e.y))>.5]
    if math.dist(A[-2],A[-1])<.5:A=A[:-2]+[A[-1]]
    r=new[i];new[i]=[dm([v for z in A for v in z]),*r[1:]];new.append([dm([v for z in B for v in z]),*r[1:]]);return (round(e.x,1),round(e.y,1))
LL[0][0]=cut('JODHPUR NAMKEEN ROAD',W_);LL[-1][-1]=cut(None,(303,-1610))
LANES=[]
for p in LL:road(p,6,5,'LANE')
for x in crx:
    a_=cut('Riverfront Road',(x,rz(x)));road([a_,onlane(x)],6,5)
# --- three dead ends of the old map now reach it too
for p in([(-768.,-1416.),(-764,-1500),(-762,-1562)],[(-544.,-1405.),(-538,-1490),(-533,-1560)],[(-301.,-1380.),(-300.6,-1398),(-292,-1430),(-258,-1500),(-246,-1560)]):
    q=min((v for r in d['roads'] for v in(tuple(np.array(r[0][:2])/10),tuple(np.array(r[0][-2:])/10))),key=lambda v:math.dist(v,p[0]));e=cut('LANE',onlane(p[-1][0]));road([q,*p[1:-1],e],5.4,5)
for r in new:
    r+=[None]*(5-len(r));r.append('new')
    if id(r) in BARE:r.append(1)
    if r[3]=='LANE':r[3]=None
L=[(LineString(np.array(r[0]).reshape(-1,2)/10),r) for r in new];flat=[(l,r) for l,r in L if not r[4]]
def width(r):return r[2]/20+(2.2 if r[2]>80 else 1.)
asph=unary_union([l.buffer(r[2]/20,resolution=4,cap_style=2 if r[1]==2 else 1) for l,r in flat]+[TOLLY,PUMPY,DHABY]);town=[(l,r) for l,r in flat if r[1]>2]
walk=unary_union([l.buffer(width(r),resolution=4) for l,r in town]);deckg=unary_union([l.buffer(5.2) for l,r in L if r[4]])
hit=[int(i) for i in OT.query(walk) if OLD[i].intersection(walk).area>.3];print('old houses in the way of new roads:',[(i,[round(v) for v in OLD[i].centroid.coords[0]]) for i in hit])
# ---------------------------------------------------------------- canals that run into the river
def rib(p,w):return LineString(p).buffer(w,cap_style=2,join_style=1)
CAN=[[(-401.5,-1525.2),(-397,-1560),(-388.5,-1600),(-388,-1625)],[(73.,-1525.),(94,-1546),(110,-1580),(116,-1630)]]
water=unary_union([rib(c,4.2) for c in CAN]).difference(asph.buffer(.9));cw=unary_union([rib(c,5.4) for c in CAN])
# ---------------------------------------------------------------- houses, hotels and cafes on both sides of the new streets
busy=[*OLD];bt=None;blds=[]
def P0(l,s,o):                                               # point s metres along the line and o metres to its right hand
    a=l.interpolate(max(0,s-.5));b=l.interpolate(min(l.length,s+.5));q=l.interpolate(s);t=(b.x-a.x,b.y-a.y);n=math.hypot(*t) or 1;return (q.x-t[1]/n*o,q.y+t[0]/n*o)
SH={k:KI.index(k) for k in KI}
def row(l,side,setb,dep,mix,fl,keep=1.,wid=(9,17),s0=6.,s1=None,shop=.5):
    """a row of plots along a street; side 1 is to the right of its direction"""
    s=s0;end=(s1 if s1 is not None else l.length)-6.;prev=None
    while s<end-7:
        w=min(R.uniform(*wid),end-s);D=R.uniform(*dep)
        if end-s-w<7:w=end-s
        a,b,c,e=(P0(l,s+.06,side*setb),P0(l,s+w-.06,side*setb),P0(l,s+w-.06,side*(setb+D)),P0(l,s+.06,side*(setb+D)));g=shapely.geometry.polygon.orient(Polygon([a,b,c,e]),1)
        ok=g.is_valid and not g.intersects(BLOCK) and not any(g.intersects(q) for q in OLD_near(g)) and not any(g.buffer(-.15).intersects(q) for q,*_ in blds[-60:]) and not (bt2(g)) and R.random()<keep
        if ok:
            k=R.choices(list(mix),list(mix.values()))[0];n=R.randint(*fl[k if k in fl else '*']);c_=np.array(g.exterior.coords)[:-1];F_=LineString([a,b])
            blds.append([g,k,n,c_,F_,shop,(id(l),side,round(s,1),round(s+w,1))])
        s+=w+(R.choice([0,0,0,0,1.4,3.]) if ok else R.uniform(1,5))
def OLD_near(g):return [OLD[i] for i in OT.query(g.buffer(.6))]
NEWT=[]
def bt2(g):return any(g.buffer(-.15).intersects(q[0]) for q in blds)
BLOCK=unary_union([walk.buffer(.35),cw.buffer(.6),deckg.buffer(2.5),asph.buffer(.4)])
by=lambda n:[l for l,r in flat if r[3]==n]
HOT=dict(hotel=5,cafe=3,food=5,house=5,hostel=2,kirana=1,shop=2);COL=dict(house=9,hostel=4,plain=3,kirana=1)
FLR={'hotel':(3,6),'hostel':(3,5),'cafe':(1,3),'food':(1,3),'house':(2,4),'kirana':(1,2),'shop':(1,3),'plain':(1,3),'*':(2,3)}
for l in by('Riverfront Road'):
    if l.centroid.x<290:row(l,1,7.4,(14,17.6),HOT,FLR,.93,(11,20),shop=.7)
    else:row(l,1,7.4,(12,15),HOT,FLR,.6,(11,18))
for l in by('Kunhadi Ghat Road'):row(l,-1,7.2,(13,18),dict(hotel=4,house=8,hostel=4,food=2,cafe=1,kirana=1),FLR,.82,(10,18),shop=.5)
for l,r in flat:
    if r[3]=='JODHPUR NAMKEEN ROAD':
        for q in(1,-1):row(l,q,r[2]/20+2.5,(12,16),HOT,FLR,.9,(9,15))
for l,r in flat:
    if r[1]==5 and not r[3]:
        far_=l.centroid.y<-1900
        if far_:continue
        horiz=abs(l.coords[-1][0]-l.coords[0][0])>abs(l.coords[-1][1]-l.coords[0][1])
        for q in(1,-1):row(l,q,r[2]/20+1.7,(11.5,13.6),COL,FLR,.9 if horiz else .72,(8,14),shop=.25)
NAMED={}
def own(f,x0,z0,x1,z1,side,k,n,shops,name,sub=None,shopNames=None):   # one building in a frame; side 1 looks to the right of it, -1 to the left
    q=[loc(f,x0,z0),loc(f,x1,z0),loc(f,x1,z1),loc(f,x0,z1)];g=shapely.geometry.polygon.orient(Polygon(q),1);F_=LineString([q[1],q[2]] if side>0 else [q[0],q[3]]);NAMED[len(blds)]=(shops,name,sub,shopNames);blds.append([g,k,n,np.array(g.exterior.coords)[:-1],F_,0,None])
own(DHABA,-60,-9.5,-49,9.5,1,'food',1,[SH['food'],SH['food'],SH['kirana']],'RAJPUTANA DHABA',None,['RAJPUTANA DHABA','FAMILY HALL','PAAN BHANDAR'])
own(PUMP,47,-8,56,8,-1,'kirana',1,[SH['kirana'],SH['cafe']],'CHAMBAL MART',None,['CHAMBAL MART','CHAI POINT'])
own(TOLL,31,-9,41,9,-1,'plain',2,[],'TOLL OFFICE')
print('new buildings',len(blds))
# party walls and street fronts
gt=STRtree([b[0] for b in blds]);SHOPS=['food','cafe','kirana','medical','mobile','cloth','salon','books','shop'];first=len(d['buildings'])
d['buildings']=[b for b in d['buildings'] if not(len(b)>9 and b[9]=='new')];first=len(d['buildings'])
for bi,(g,k,n,c,F_,shop,_) in enumerate(blds):
    fr=0
    for e in range(4):
        a,b=c[e],c[(e+1)%4];m=((a+b)/2);Ld=math.dist(a,b);t=(b-a)/Ld;nr=np.array([t[1],-t[0]]);probe=Point(m+nr*.7);st=0
        if F_.distance(Point(m))<.2:st=1
        elif probe.within(walk.buffer(.4)) or walk.distance(Point(m+nr*1.2))<.6:st=1
        else:
            for j in gt.query(probe):
                if blds[j][0] is not g and blds[j][0].contains(probe):st=3 if blds[j][2]<n else 2
        fr|=st<<(2*e)
    wF=F_.length;sh=[]
    if k in('house','hostel','hotel') and R.random()<shop:sh=[SH[R.choice(SHOPS)] for _ in range(max(1,min(3,int(wF//5.5))))]
    elif k in('food','cafe','shop','kirana') and wF>12:sh=[SH[R.choice(SHOPS)]]
    if bi in NAMED:
        q=NAMED[bi];d['buildings'].append([SH[k],n,q[0],fr,dm(c.flatten()),q[1],q[3] or [],q[2]]);continue
    d['buildings'].append([SH[k],n,sh,fr,dm(c.flatten())])
print('from id',first,'to',len(d['buildings'])-1)
NB=unary_union([b[0] for b in blds])
# ---------------------------------------------------------------- what stands along the river: src/world/river.ts reads this
def g(*r):return [list(v) for v in r]
SOUTH=[('garden',g((4,12,84,33))),('books',g((3,12,30,33),(58,12,85,33),(3,40,38,54),(50,40,85,54))),('hawa',g((4,12,36,22),(52,12,84,22),(3,48,40,55),(48,48,85,55))),('jag',g((2,12,13,55),(75,12,86,55))),
 ('bell',g((3,12,24,30),(64,12,85,30),(3,38,36,55),(52,38,85,55))),('hathi',g((3,12,38,55),(50,12,85,55))),('mata',g((3,40,30,55),(58,40,85,55),(3,12,20,30),(68,12,85,30))),('gate',g((3,12,26,34),(62,12,85,34))),
 ('fountain',g((3,48,38,55),(50,48,85,55))),('world',g((3,50,85,56))),('flag',g((3,12,30,55),(58,12,85,55),(30,38,58,55))),('nandi',g((3,12,26,55),(62,12,85,55))),('singh',g((4,48,40,55),(48,48,84,55))),('jetty',g((3,12,40,30)))]
NORTH=[('garden',g((4,12,84,33))),('vedic',g((3,12,14,55),(74,12,85,55),(30,46,58,55))),('palaceA',g((4,12,36,20),(52,12,84,20),(3,48,85,55))),('led',g((3,12,40,55),(48,12,85,55))),('palaceB',g((3,48,85,55),(4,12,30,20),(58,12,84,20))),
 ('roshan',g((3,12,30,22),(58,12,85,22),(3,46,85,55))),('jantar',g((3,12,20,55),(68,12,85,55))),('mukut',g((3,12,20,55),(68,12,85,55))),('palaceC',g((4,12,36,20),(52,12,84,20),(3,48,85,55))),('led',g((3,12,40,55),(48,12,85,55))),
 ('kanak',g((3,48,85,55),(4,12,30,20),(58,12,84,20))),('balaji',g((3,12,30,55),(58,12,85,55))),('palaceD',g((4,12,36,20),(52,12,84,20),(3,48,85,55))),('garden',g((4,12,84,33)))]
sec=[]
for side,rows,kinds in((1,south,SOUTH),(-1,north,NORTH)):
    for (a,b,q),(k,gs) in zip(rows,kinds):sec.append([k,side,a,b,q,gs])
def rect(s,u0,d0,u1,d1):
    k,side,a,b,q,_=s;z=sorted((q+side*d0,q+side*d1));return box(a+u0,z[0],a+u1,z[1]) if side>0 else box(b-u1,z[0],b-u0,z[1])   # the north bank is the south bank turned round
strip=unary_union([rect(s,0,10,b_-a_+.01,57.5+(6 if False else 0)) for s in sec for a_,b_ in[(s[2],s[3])]])
lawn=unary_union([rect(s,*v) for s in sec for v in s[5]])
# car parks: asphalt between the road and the gardens
park_=unary_union([rect(s,6,36,82,60) for s in sec if s[0]=='garden']+[rect(s,44,34,84,60) for s in sec if s[0]=='jetty']+[rect(s,4,36,25,60) for s in sec if s[0]=='gate']+[rect(s,63,36,84,60) for s in sec if s[0]=='gate'])
join=unary_union([rect(s,0,50,b_-a_,59.6) for s in sec for a_,b_ in[(s[2],s[3])]])
paved=unary_union([strip,join]).difference(lawn).difference(park_);walk=unary_union([walk,cw]).difference(NB.buffer(.0)).difference(park_)
asph=unary_union([asph,park_]).simplify(.08);walk=unary_union([walk,paved]).difference(asph).difference(water).simplify(.05);lawn=lawn.difference(asph).difference(walk)
# ---------------------------------------------------------------- the ground below the water, grid of 8 m
SX,SZ,ST=-2016,-2112,8;nx,nz=(1440-SX)//ST+1,(-1632-SZ)//ST+1;H=np.zeros((nz,nx));BED=-8.6
def edge(x):                                                # (top of the south bank, top of the north bank, width of the slope)
    if W0-8<=x<=W1+8:
        qs=[q for a,b,q in south if a-8<=x<=b+8];return max(qs),min(qs)-WIDE,None
    if x<W0:
        t=min(1,(W0-8-x)/60) if x>-1012 else 1;return -1716+6*math.sin(x/70)*t+(9*math.sin(x/170) if x<-1100 else 0),-1906-7*math.sin(x/90)*t,34 if x<-1012 else 12
    t=min(1,(x-W1-8)/60);return -1716+8*math.sin((x-300)/90)*t-60*ease((x-700)/700),-1906-8*math.sin((x-280)/80)*t-60*ease((x-700)/700),12+22*t
rn2=random.Random(4);wob=[rn2.uniform(-1,1) for _ in range(4096)]
for j in range(nz):
    for i in range(nx):
        x,z=SX+i*ST,SZ+j*ST;a,b,w=edge(x)
        if w is None:
            ins=[q for u,v,q in south if u-.1<=x<=v+.1] or [a];top_s=max(ins);top_n=min(ins)-WIDE;H[j,i]=0 if z>=top_s+.6 or z<=top_n-.6 else BED
        else:
            dd=min(a-z,z-b)                                 # metres into the river
            t=(dd+w*.35)/w;H[j,i]=BED*ease(t)+(wob[(i*31+j*17)%4096]*.28 if .05<t<1.2 else 0) if t>0 else 0
H[0,:]=H[-1,:]=0
if True:
    v=np.round(H*50).astype(int).flatten().tolist();o=[];i=0
    while i<len(v):
        k=i
        while k<len(v) and v[k]==v[i]:k+=1
        o.append(v[i] if k-i<2 else [k-i,v[i]]);i=k
        if isinstance(o[-1],int) and k-(i)>0:pass
d['relief']=[r for r in d.get('relief',[]) if r.get('name')!='river']+[dict(name='river',x=SX,z=SZ,s=ST,nx=nx,nz=nz,h=o)]
def under(x,z):
    i,j=(x-SX)/ST,(z-SZ)/ST
    if not(0<=i<nx-1 and 0<=j<nz-1):return 0
    return float(H[int(j):int(j)+2,int(i):int(i)+2].min())
# ---------------------------------------------------------------- fields and wild ground
fields=[]                                                   # [type, four corners]: 0 wheat, 1 mustard in flower, 2 ploughed, 3 stubble
def field(x0,z0,x1,z1,sk=0):
    p=Polygon([(x0,z0),(x1,z0+sk),(x1,z1+sk),(x0,z1)]).buffer(-1.6,join_style=2)
    if p.is_empty or p.intersects(KEEP):
        p=p.difference(KEEP)
        if hasattr(p,'geoms'):p=max(p.geoms,key=lambda v:v.area) if len(p.geoms) else None
        if p is None or p.is_empty or p.area<900:return
        p=p.convex_hull if p.convex_hull.difference(p).area<1 else p
    fields.append([R.choices([0,1,2,3],[6,3.6,1.3,1])[0],dm(np.array(p.exterior.coords)[:-1].flatten())])
KEEP=unary_union([walk,asph.buffer(9),NB.buffer(4),deckg.buffer(14),strip,box(-2016,-2002,1440,-1540),*[l.buffer(13.6) for l,r in flat if r[1]==2],YARD,*[LineString(q).buffer(13.6) for q in ONWARD],pol(GATE,(-24,-6),(24,-6),(24,6),(-24,6))])
def spread(x0,z0,x1,z1):
    z=z0
    while z<z1-30:
        h=R.uniform(58,120);x=x0
        while x<x1-30:w=R.uniform(60,150);field(x,z,min(x+w,x1),min(z+h,z1),R.uniform(-6,6));x+=w+R.uniform(2,5)
        z+=h+R.uniform(3,7)
spread(-1120,-3120,1000,-2010);spread(-140,-3560,680,-3122);spread(180,850,1180,1800);spread(240,1802,1060,2260)
# ---------------------------------------------------------------- trees
tr=[];TT=set()
SIGNS=[(244,-2512,1),(263,-2640,-1),(262,-2322,-1),(615,884,-1),(610,1420,1)]
def tree(x,z,gap=5):
    if any(abs(x-a)<13 and -7<(z-b)*c<26 for a,b,c in SIGNS):return                  # nothing grows in front of the big signs over the road
    p=Point(x,z)
    if walk.distance(p)<.7 or asph.distance(p)<1.6 or NB.distance(p)<2.4 or water.distance(p)<1.8 or deckg.distance(p)<3:return
    if any(OLD[i].distance(p)<2.2 for i in OT.query(p.buffer(3))):return
    if under(x,z)<-2.6 or YARD.distance(p)<1:return
    k=(int(x//gap),int(z//gap))
    if any((k[0]+a,k[1]+b) in TT for a in(-1,0,1) for b in(-1,0,1)):return
    TT.add(k);tr.append((x,z))
for l in flat:                                              # both sides of the highway, as the forest department plants them
    if l[1][1]!=2:continue
    for s in np.arange(6,l[0].length,11):
        for o in(-13.5,-17.5,-24) if True else():
            for q in(1,-1):
                if R.random()<.34:tree(*P0(l[0],s+R.uniform(-3,3),q*(-o+R.uniform(-1.5,1.5))),4)
for q in ONWARD:                                            # and on towards the horizon
    l=LineString(q)
    for s in np.arange(10,l.length,13):
        for o in(-13.5,13.5,18):
            if R.random()<.4:tree(*P0(l,s+R.uniform(-3,3),o+R.uniform(-1.5,1.5)),4)
for x,z in((-30,-20),(-38,17),(-27,21),(-62,-20),(-64,14)):tr.append(loc(DHABA,x,z))
for x,z in((60,-22),(61,4),(58,24),(30,-32),(26,32)):tr.append(loc(PUMP,x,z))
for s in sec:
    for v in s[5]:
        a=(v[2]-v[0])*(v[3]-v[1]);n=int(a/105)
        for _ in range(n):
            if s[0] in('led',) and R.random()<.7:continue
            u,w=R.uniform(v[0]+2,v[2]-2),R.uniform(v[1]+2,v[3]-2)
            if w<17 and s[0] not in('garden','hathi'):continue
            z=s[4]+s[1]*w;tree(s[2]+u if s[1]>0 else s[3]-u,z,6)
for _ in range(1500):                                       # banks of the river outside the ghats
    x=R.choice([R.uniform(-1560,-1022),R.uniform(350,1240)]);t=R.random()**1.6*70;tree(x,-1704+t if R.random()<.5 else -1918-t,6)
for _ in range(900):tree(R.uniform(-990,300),R.uniform(-1590,-1420),7)
for _ in range(420):tree(R.uniform(440,1100),R.uniform(-1700,-1545),9)
for f in fields:                                            # a few along the field edges
    c=np.array(f[1]).reshape(-1,2)/10
    for a,b in zip(c,np.roll(c,-1,0)):
        for _ in range(R.choice([0,0,1,1,2])):t=R.random();q=a+(b-a)*t;tree(q[0]+R.uniform(-1,1),q[1]+R.uniform(-1,1),7)
print('trees',len(tr),'fields',len(fields))
d['trees']=d['trees'][:d.get('trees0',len(d['trees']))];d['trees0']=len(d['trees'])
old=np.array(d['trees']).reshape(-1,2)/10;gone=[i for i in range(len(old)) if (old[i][1]<-1300 or old[i][1]>740) and (asph.distance(Point(old[i]))<.6)];print('old trees moved off the new roads',len(gone))
for i in gone:d['trees'][2*i+1]=d['trees'][2*i+1]+0;d['trees'][2*i]=d['trees'][2*i]+(70 if old[i][0]>400 else -70)
d['trees']+=dm([v for t in tr for v in t])
# ---------------------------------------------------------------- fences: canal edges, and the wall of the old map that crosses a new road
def lines(q):return [LineString(r.coords) for v in(q.geoms if hasattr(q,'geoms') else[q]) if v.geom_type=='Polygon' for r in[v.exterior,*v.interiors]]
out=[]
for k,l in d['fences']:
    g_=LineString(np.array(l).reshape(-1,2)/10)
    if (min(l[1::2])<-14000 or max(l[1::2])>7400) and g_.intersects(asph.buffer(.8)):
        g_=g_.difference(asph.buffer(.8))
        for q in(g_.geoms if hasattr(g_,'geoms') else[g_]):
            if q.length>1.5:out.append([k,dm(np.array(q.coords).flatten())])
    else:out.append([k,l])
ends=unary_union([Point(c[0]).buffer(6) for c in CAN])
F2=[]
for k,l in out:                                             # the old canals were closed off at the edge of the map
    if k==0 and min(l[1::2])<-15000:
        g_=LineString(np.array(l).reshape(-1,2)/10).difference(unary_union([rib([c[0],c[1]],4.0).buffer(.5) for c in CAN]))
        for q in(g_.geoms if hasattr(g_,'geoms') else[g_]):
            if q.length>1.5:F2.append([k,dm(np.array(q.coords).flatten())])
    else:F2.append([k,l])
for l in lines(water):
    q=l.difference(unary_union([Point(c[0]).buffer(4.6) for c in CAN]))
    for v in(q.geoms if hasattr(q,'geoms') else[q]):
        if v.length>1.2:F2.append([0,dm(np.array(v.simplify(.25).coords).flatten())])
d['fences']=F2
# ---------------------------------------------------------------- ground tiles
T=96
def unpack(l):return unary_union([Polygon(np.array(p[0]).reshape(-1,2)/10,[np.array(h).reshape(-1,2)/10 for h in p[1:]]).buffer(0) for p in l]) if l else Polygon()
def polys(q):
    r=[]
    for v in(q.geoms if hasattr(q,'geoms') else[q]):
        if v.geom_type=='Polygon' and v.area>.3:r.append([dm(np.array(c.coords)[:-1].flatten()) for c in[v.exterior,*v.interiors] if abs(Polygon(c).area)>.3])
    return r
G=d['ground'];lay=[asph,walk,lawn,water];every=unary_union([asph,walk,lawn,water]);n=0
from shapely.prepared import prep
pe=prep(every)
for a in range(math.floor(every.bounds[0]/T),math.floor(every.bounds[2]/T)+1):
    for b in range(math.floor(every.bounds[1]/T),math.floor(every.bounds[3]/T)+1):
        bx=box(a*T,b*T,a*T+T,b*T+T)
        if not pe.intersects(bx):continue
        k=f'{a},{b}';t=[p.intersection(bx) for p in lay]
        if k in G:
            o=[unpack(v) for v in G[k]]+[Polygon()]*4;A=unary_union([o[0],t[0]]);W=unary_union([o[3],t[3]]);K_=unary_union([o[1],t[1]]).difference(A).difference(W);G_=unary_union([o[2],t[2]]).difference(unary_union([A,W,K_,t[1]]));t=[A,K_,G_,W]
        G[k]=[polys(v.simplify(.04)) for v in t];n+=1
print('ground tiles written',n)
# walkways of the riverfront, only for people: nothing is drawn, parked or wired along them (the seventh entry)
for side in(1,-1):
    for d0,w in((4.6,5),(-6.4,1)):
        p=[v for k,sd,a,b,q,_ in sec if sd==side for v in((a+7,q+side*d0),(b-7,q+side*d0))];n=len(p)//2
        for i in range(0,len(p)-2,4):new.append([dm([c for v in p[i:i+5] for c in v]),8,w*10,None,None,'new',1])
for f,l in((DHABA,[(-21,-27),(-21,27)]),(DHABA,[(-32,-16),(-32,16)]),(PUMP,[(44.6,-20),(44.6,20)])):new.append([dm([c for v in l for c in loc(f,*v)]),8,10,None,None,'new',1])
d['highway']=dict(gate=GATE,dhaba=DHABA,pump=PUMP,toll=TOLL,onward=[[round(c,1) for v in q for c in v] for q in ONWARD])
d['bounds']=[-1129,-2930,1240,1590];d['roads']+=new
d['river']=dict(level=-4.5,upper=-1.3,barrage=-1002,bridge=[[*p] for p in((318,-1700),(294.6,-1906))],sec=[[k,side,a,b,q] for k,side,a,b,q,_ in sec],fields=fields)
json.dump(d,open(F,'w'),separators=(',',':'),ensure_ascii=False);print('city.json',round(len(json.dumps(d,separators=(",",":")))/1e6,2),'MB')
if len(sys.argv)>1:
    import pickle;pickle.dump((L,south,north,asph,walk,OLD,[b[0] for b in blds],lawn,water,tr,fields),open(sys.argv[1],'wb'))
