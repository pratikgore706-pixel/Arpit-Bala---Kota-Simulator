"""Puts the names of tools/more_places.csv on the buildings of public/data/city.json. Run it after tools/build_city.py, or on its own
after adding lines: names that are already up near their place are left alone.
how: exact = position from open map data, plot = worked out from the plot number, area = only the colony is known.
Kinds that start with "up:" are places on an upper floor (classes, libraries, gyms, clinics); they get a board above the shops."""
import csv,json,math,re,sys,collections
F='public/data/city.json';d=json.load(open(F));B=d['buildings'];K=d['kinds'];ix={k:i for i,k in enumerate(K)}
MAIN={'hostel':'hostel','hotel':'hotel','coach':'coaching','school':'coaching','hospital':'hospital'};REACH={'exact':26,'plot':45,'area':230}
# buildings the story uses (see Game.load); they keep their made-up boards
KEEP=[(-18,45),(-10,82),(-35,84),(-113,130),(146,136),(-117,39),(-28,88),(-44,83),(32,-8),(-83,90),(15,155),(2,83),(30,153),(105,-22),(4,122),(-36,16),(134,-20),(16,117),(-21,-7),(-4,151),(135,30),(128,21),(82,-33)]
P=[];C=[];FR=[]
for b in B:
    p=[(b[4][i]/10,b[4][i+1]/10) for i in range(0,len(b[4]),2)];P.append(p);C.append((sum(q[0] for q in p)/len(p),sum(q[1] for q in p)/len(p)))
    FR.append([math.dist(p[e],p[(e+1)%len(p)]) for e in range(len(p)) if b[3]>>(2*e)&3==1])
area=[abs(sum(p[i][0]*p[(i+1)%len(p)][1]-p[(i+1)%len(p)][0]*p[i][1] for i in range(len(p))))/2 for p in P]
keep={min(range(len(B)),key=lambda i:math.dist(C[i],q)) for q in KEEP}
G=collections.defaultdict(list)
for i,c in enumerate(C):G[int(c[0]//50),int(c[1]//50)].append(i)
def near(x,z,r):
    n=int(r//50)+1;a,b=int(x//50),int(z//50)
    return [i for u in range(a-n,a+n+1) for v in range(b-n,b+n+1) for i in G.get((u,v),())]
def off(i,x,z):
    p=P[i];best=1e9;inn=False
    for e in range(len(p)):
        (ax,az),(bx,bz)=p[e],p[(e+1)%len(p)];dx,dz=bx-ax,bz-az;t=max(0,min(1,((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz or 1)));best=min(best,math.hypot(ax+dx*t-x,az+dz*t-z))
        if (az>z)!=(bz>z) and x<(bx-ax)*(z-az)/(bz-az)+ax:inn=not inn
    return 0 if inn else best
norm=lambda s:re.sub(r'[^a-z0-9]','',re.sub(r'\b(kota|hostel|boys|girls|residency|the|and)\b','',s.lower()) or s.lower())
def names(i):
    b=B[i];r=[]
    if len(b)>5 and b[5]:r.append(b[5])
    if len(b)>6 and b[6]:r+=[n for n in b[6] if n]
    if len(b)>8 and b[8]:r+=[n for _,n in b[8]]
    return r
def grow(b,n):
    while len(b)<n:b.append(None)
bays=lambda i:sum(max(1,round(l/3)) for l in FR[i])
done=collections.Counter();lost=[];LIST=[]
rows=list(csv.reader(open('tools/more_places.csv',encoding='utf-8')))[1:]
order={'exact':0,'plot':1,'area':2};rows.sort(key=lambda r:(order[r[5]],r[0].startswith('up:'),r[0] not in MAIN))
for k,n,x,z,src,how in rows:
    x=float(x);z=float(z);R=REACH[how];l=[(off(i,x,z),i) for i in near(x,z,R)];l=[(o,i) for o,i in l if o<R]
    if any(o<(90 if how!='area' else 230) and norm(n) in map(norm,names(i)) for o,i in l):done['already up']+=1;continue
    ok=[]
    for o,i in l:
        b=B[i];kind=K[b[0]]
        if i in keep or kind in('plain','temple','shed') or not FR[i] or area[i]<36:continue
        named=len(b)>5 and b[5]
        if named and str(b[5]).startswith(('AILAAN','CITY MALL','RIZZ')):continue
        if k in MAIN:
            if named or len(b)>6 and b[6]:continue
            if how=='area' and (kind!='hostel' or b[1]<3):continue
            if k in('school','hospital') and area[i]<90:continue
            ok.append((o+(0 if kind==MAIN[k] else 9 if kind=='hostel' and k!='hostel' else 6)+(6 if area[i]<70 else 0)+(0 if max(FR[i])>5 else 8)+(5 if b[1]<3 else 0),i))
        elif k.startswith('up:'):
            v=b[8] if len(b)>8 and b[8] else [];
            if b[1]<2 or max(FR[i])<4.5 or len(v)>=(1 if b[1]<4 else 2) or kind=='coaching' and b[1]>3 and how=='exact' and named:continue
            ok.append((o+len(v)*4+(5 if b[1]<3 else 0),i))
        else:
            s=[q for q in (b[6] if len(b)>6 and b[6] else []) if q]
            if len(s)>=min(3,max(1,bays(i)-1)):continue
            ok.append((o+len(s)*3+(0 if b[2] else 2),i))
    if not ok:lost.append((n,round(x),round(z),how));continue
    o,i=min(ok);b=B[i];done[how]+=1
    if k in MAIN:
        b[0]=ix[MAIN[k]];b[1]=max(b[1],3 if k=='hostel' else 2);grow(b,7);b[5]=n;b[6]=b[6] or []
        if k in('school','coach'):grow(b,8);b[7]=k
    elif k.startswith('up:'):grow(b,9);b[8]=(b[8] or [])+[[ix[k[3:]],n]]
    else:
        grow(b,7);old=[(s,t) for s,t in zip(b[2],b[6] or []) if t];old.append((ix[k],n));b[2]=[s for s,_ in old];b[6]=[t for _,t in old]
    LIST.append((k,n,src,how,i,round(C[i][0]),round(C[i][1]),round(math.dist(C[i],(x,z)))))
json.dump(d,open(F,'w'),separators=(',',':'),ensure_ascii=False)
print(dict(done),'without a free building:',len(lost),[n for n,*_ in lost][:12])
if len(sys.argv)>1:json.dump([LIST,lost],open(sys.argv[1],'w'),ensure_ascii=False)
