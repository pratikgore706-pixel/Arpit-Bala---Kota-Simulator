import sys,os;sys.path.insert(0,os.path.dirname(__file__))
from mh import *
import argparse
ap=argparse.ArgumentParser();ap.add_argument('who');ap.add_argument('--out',default='/tmp/w');ap.add_argument('--tex',type=int,default=1024);ap.add_argument('--draft',action='store_true',help='skip the cloth simulation');A=ap.parse_args()
F='forehead/';H='head/';N='nose/';C='chin/';M_='mouth/';XE='expression/units/caucasian/'
CH={
 'arpit':dict(macro=dict(weight=.16,muscle=.45,race=(.62,.10,.28),height=.2),mods={H+'head-square':.12,H+'head-round':.22,H+'head-oval':.15,H+'head-scale-horiz-decr':.22,F+'forehead-scale-vert-incr':.12,C+'chin-bones-incr':.10,C+'chin-width-incr':.10,C+'chin-triangle':.3,'*cheek/@cheek-volume-incr':.24,'*cheek/@cheek-bones-incr':.15,'eyebrows/eyebrows-trans-down':.55,'eyebrows/eyebrows-angle-down':.15,'*eyes/@eye-eyefold-down':.25,'*eyes/@eye-scale-incr':.55,N+'nose-scale-vert-decr':.32,N+'nose-point-width-incr':.35,N+'nose-width3-incr':.15,N+'nose-width1-decr':.25,N+'nose-width2-decr':.2,N+'nose-volume-incr':.15,N+'nose-hump-decr':.2,M_+'mouth-lowerlip-volume-incr':.55,M_+'mouth-upperlip-volume-incr':.45,M_+'mouth-lowerlip-height-incr':.2,M_+'mouth-upperlip-height-incr':.2,'*ears/@ear-wing-incr':.15,'neck/neck-scale-horiz-incr':.35,'torso/torso-vshape-incr':.25},head=1.12,skin=(.66,.435,.315),hair='fade',beard=.50,beard_style='light',tee=(.055,.36,.16),print='AILAAN',back='ARPIT BALA',number='27',pants=(.10,.13,.20),shoe=(.85,.85,.82),glasses=1),
 'pappu':dict(macro=dict(age='old',weight=.75,muscle=-.3,race=(.4,.15,.45),height=-.35),mods={H+'head-round':.4,N+'nose-volume-incr':.5,'*cheek/@cheek-volume-incr':.4,'stomach/stomach-tone-decr':.6},mix=.45,head=1.10,skin=(.42,.265,.18),hair='thin',beard=1,beard_style='mustache',tee=(.62,.58,.47),print='',pants=(.23,.19,.15),shoe=(.20,.12,.07),scarf=1),
 'ira':dict(macro=dict(sex='female',weight=-.22,muscle=.12,race=(.72,.20,.08),height=.1),mods={H+'head-oval':.55,H+'head-triangular':.12,C+'chin-triangle':.30,C+'chin-width-decr':.25,C+'chin-bones-decr':.25,'*cheek/@cheek-bones-incr':.35,'*cheek/@cheek-inner-decr':.12,N+'nose-scale-horiz-decr':.35,N+'nose-point-width-decr':.35,N+'nose-volume-decr':.25,N+'nose-point-up':.25,N+'nose-width2-decr':.2,M_+'mouth-lowerlip-volume-incr':.55,M_+'mouth-upperlip-volume-incr':.45,M_+'mouth-cupidsbow-incr':.35,M_+'mouth-scale-horiz-decr':.08,'eyebrows/eyebrows-angle-up':.25,'eyebrows/eyebrows-trans-up':.15,'*eyes/@eye-scale-incr':.58,'breast/female-young-averagemuscle-averageweight-averagecup-maxfirmness':.55,'*eyes/@eye-corner2-up':.45,'*eyes/@eye-height2-incr':.15,XE+'mouth-corner-puller':.20,'neck/neck-scale-horiz-decr':.25,'neck/neck-scale-vert-incr':.2,'torso/torso-vshape-incr':.12,'hip/hip-scale-horiz-incr':.22,'stomach/stomach-tone-incr':.3},head=1.08,skin=(.70,.47,.345),hair='bob',beard=0,beard_style='',tee=(.40,.018,.045),print='',pants=(.045,.055,.085),shoe=(.9,.9,.88),fit=1,jewel=1),
 'golu':dict(macro=dict(weight=.95,muscle=-.2,race=(.55,.15,.3),height=.05),mods={H+'head-round':.7,'*cheek/@cheek-volume-incr':.8,H+'head-fat-incr':.6},head=1.13,skin=(.56,.37,.26),hair='mop',beard=.15,beard_style='stubble',tee=(.055,.36,.16),print='AILAAN',pants=(.25,.24,.22),shoe=(.15,.2,.45)),
 'warden':dict(macro=dict(age='old',weight=.2,muscle=.2,race=(.5,.15,.35),height=.4),mods={H+'head-rectangular':.5,N+'nose-hump-incr':.6,C+'chin-prominent-incr':.5},mix=.55,head=1.09,skin=(.47,.31,.215),hair='thin',beard=1,beard_style='bigmustache',tee=(.47,.42,.30),print='',pants=(.20,.17,.12),shoe=(.08,.06,.05)),
 'stud1':dict(macro=dict(weight=-.35,race=(.5,.2,.3),height=.1),mods={H+'head-oval':.5},head=1.10,skin=(.50,.33,.23),hair='mop',beard=.1,beard_style='stubble',tee=(.055,.36,.16),print='AILAAN',pants=(.12,.14,.2),shoe=(.6,.6,.6)),
 'stud2':dict(macro=dict(weight=.1,race=(.6,.2,.2),height=-.1),mods={H+'head-square':.4},head=1.10,skin=(.58,.40,.29),hair='crop',beard=.5,beard_style='full',tee=(.58,.33,.07),print='RIZZ',pants=(.2,.2,.2),shoe=(.2,.2,.2)),
 'girl1':dict(macro=dict(sex='female',weight=.05,race=(.5,.3,.2),height=-.1),mods={H+'head-round':.3},head=1.10,skin=(.57,.39,.28),hair='bob',beard=0,beard_style='',tee=(.055,.36,.16),print='AILAAN',pants=(.11,.14,.24),shoe=(.75,.75,.75)),
}
c=CH[A.who];sex=c['macro'].get('sex','male');rnd=np.random.RandomState(abs(hash(A.who))%999 if False else sum(map(ord,A.who)))
bpy.ops.wm.read_factory_settings(use_empty=True)
V0,VT,FA,FT,G=load_base()
m=macro(**c['macro'])
if 'mix' in c:   # blend young/old
    y=dict(c['macro']);y['age']='young';my=macro(**y);x=c['mix'];m={**{k:v*x for k,v in m.items()}};[m.__setitem__(k,m.get(k,0)+v*(1-x)) for k,v in my.items()]
V=shape(V0,{**m,**c['mods']})
sk,W,PAR=rig()
TH={'arpit':17.5,'pappu':16.7,'ira':16.4,'golu':17.2,'warden':17.7,'stud1':17.4,'stud2':17.0,'girl1':15.9}[A.who]
V*=TH/(V[:13380,1].max()-V[:13380,1].min());J=joints(sk,V)
# caricature head scale about the neck
hw=np.clip(sum(W[b] for b in('head','jaw','eye.L','eye.R')),0,1);piv=J['head'][0];s=c['head'];V=V+(V-piv)*(s-1)*hw[:,None]
J=joints(sk,V)
ground=V[:13380,1].min();V[:,1]-=ground;J={b:(h-[0,ground,0],t-[0,ground,0]) for b,(h,t) in J.items()}
print('height',V[:13380,1].max()/10)
arm=make_arm(J,PAR,'rig')
iss=lambda g:[k for k in range(len(FA)) if G[k]==g]
eL,eR=J['eye.L'][0],J['eye.R'][0];ey=(eL+eR)/2;top=V[:13380,1].max();chin=J['jaw'][1]
face=[k for k in iss('body')]
nrm=np.zeros_like(V)
for k in face+iss('helper-tights'):
    f=FA[k];n=np.cross(V[f[1]]-V[f[0]],V[f[2]]-V[f[0]]);[nrm.__setitem__(i,nrm[i]+n) for i in f]
nrm/=np.linalg.norm(nrm,axis=1,keepdims=True)+1e-9
def region(paths,th):
    r=np.zeros(len(V))
    for p in paths:
        i,d=target(p);r[i]=np.maximum(r[i],np.linalg.norm(d,axis=1))
    r/=r.max();return r
lips=np.maximum(region(['mouth/mouth-lowerlip-volume-incr'],.2),region(['mouth/mouth-upperlip-volume-incr'],.2))
ear=region(['ears/l-ear-scale-incr','ears/r-ear-scale-incr'],.1) if os.path.exists(MH+'targets/ears/l-ear-scale-incr.target') else np.zeros(len(V))
if c['hair']=='fade':ear=region(['ears/l-ear-wing-incr','ears/r-ear-wing-incr'],.1);ear=np.where(ear>.10,ear,0)   # tighter, so the clipped sides reach the ear
lv=V[lips>.45];mouth=lv.mean(0);print('mouth',mouth,'eyes',ey,'chin',chin,'top',top)
hh=top-ey[1]
# hair mask: 1 inside the scalp
def scalp(P,soft=False):
    x,y,z=P[...,0]-ey[0],P[...,1]-ey[1],P[...,2]-ey[2]
    zn=-z/ (hh)          # 0 at eye plane, grows to the back
    line=np.where(zn<.55,.70-.10*np.abs(x)/hh*1.6,0)                 # forehead line
    line=np.interp(zn,[-.6,.15,.5,.8,1.0,1.25,1.8,3],([.67,.63,.20,-.22,-.18,-.32,-.70,-.80] if sex=='male' else [.80,.76,.34,-.25,-.36,-.50,-.75,-.85]))
    if c['hair']=='fade':line=np.interp(zn,[-.6,.05,.26,.42,.56,.66,.86,.96,1.15,1.3,1.8,3],[.74,.72,.62,.34,.02,-.36,-.40,-.12,-.16,-.45,-.72,-.82])
    line=line+(.03 if c['hair']=='fade' else .06)*np.cos(np.abs(x)/hh*7)*(zn<.4)
    return sm(-.05,.05,y/hh-line) if not soft else sm(-.14,.10+.22*sm(.3,.7,zn)*sm(.9,.5,y/hh),y/hh-line)
hs=scalp(V)*(ear<.02)*hw
def beardmask(P):
    x,y,z=np.abs(P[...,0]-mouth[0]),P[...,1]-mouth[1],P[...,2]-mouth[2];st=c['beard_style'];r=np.zeros(P.shape[:-1])
    must=sm(.52,.36,x)*sm(.05,.13,y)*sm(.42,.30,y)*sm(-.65,-.4,z)
    goat=sm(.38,.24,x)*sm(-.13,-.22,y)*sm(-.95,-.75,y)*sm(-.9,-.6,z)
    link=sm(.12,.04,np.abs(x-.40))*sm(.15,.05,y)*sm(-.75,-.5,y)*sm(-.7,-.4,z)
    side=sm(.45,.62,x)*sm(-1.3,-.9,z*0+y)*sm(.35,-.25,y-.9*sm(-.5,-1.3,z))*sm(-1.55,-1.3,z)*sm(-1.15,-.8,y)
    if st in('mustache','bigmustache'):r=must*(1.0)
    elif st=='goatee':
        thin=sm(.60,.34,x)*sm(.03,.13,y+.16*x)*sm(.33,.17,y+.30*x)*(.72+.28*sm(.02,.09,x))*sm(-.7,-.4,z);r=np.clip(thin*1.5+goat*.8+link*.5+side*.55+.12*sm(.9,.6,x)*sm(.35,.1,y),0,1.6)
    elif st=='full':r=np.clip(must+goat+link+side*.95,0,1)
    elif st=='light':
        thin=sm(.56,.34,x)*sm(.03,.12,y+.20*x)*sm(.30,.17,y+.32*x)*(.6+.4*sm(.02,.12,x))*sm(-.7,-.4,z);chn=sm(.34,.12,x)*sm(-.14,-.24,y)*sm(-.80,-.55,y)*sm(-.9,-.6,z);r=np.clip(thin*1.25+chn*.62+goat*.25+link*.28+side*.34,0,1.4)
    elif st=='stubble':r=np.clip(must+goat+side*.6,0,1)
    return r*c['beard']
# ---------- skin texture
def tri(fs,ft):
    a=[];b=[]
    for f,t in zip(fs,ft):
        a.append([f[0],f[1],f[2]]);b.append([t[0],t[1],t[2]])
        if len(f)==4:a.append([f[0],f[2],f[3]]);b.append([t[0],t[2],t[3]])
    return np.array(a),np.array(b)
T,TT=tri([FA[k] for k in face],[FT[k] for k in face])
tight=V[15328:18002]
S=A.tex
att=np.concatenate([V0[T]*0+V[T],lips[T][...,None],hs[T][...,None],ear[T][...,None],nrm[T],hw[T][...,None]],2)
# the inside of the mouth: skin that other skin hides from the front and from both sides
from mathutils.bvhtree import BVHTree as _B
_t=_B.FromPolygons([tuple(v) for v in V[:13380]],[FA[k] for k in face]);cav=np.zeros(len(V))
for i in np.nonzero(np.abs(V[:13380]-mouth).max(1)<1.1)[0]:
    cav[i]=float(all(_t.ray_cast(tuple(V[i]+np.array(d)*.02),d,1.6)[0] is not None for d in((0,0,1),(.55,0,.83),(-.55,0,.83),(0,.3,.95))))
att=np.concatenate([att,cav[T][...,None]],2);print('mouth inside',int(cav.sum()))
img,mask=raster(VT[TT],att,S);P=img[...,:3];sk0=np.array(c['skin'])*np.array([.80,.76,.72])
n1=fbm(P,2.2);n2=fbm(P,14,3);n3=noise(P,60)
col=np.ones(P.shape,np.float32)*sk0
col*=(.86+.20*n1+.10*n2+.06*n3)[...,None]
x,y,z=P[...,0],P[...,1],P[...,2];hd=img[...,9]
def blob(p,r):return np.exp(-((P-p)**2).sum(-1)/(r*r))
nose=np.array([ey[0],mouth[1]+.42,V[:13380,2][hw[:13380]>.9].max()-.05])
red=(blob(nose,.35)*.5+blob(mouth+[.62,.42,-.35],.5)*.35+blob(mouth+[-.62,.42,-.35],.5)*.35+img[...,5]*.4)
col=col*(1+red[...,None]*np.array([.10,-.10,-.10]))
mott=fbm(P,5.5,3);col=col*(1+((mott-.5)*hd)[...,None]*np.array([.16,-.05,-.10]))
spot=sm(.80,.90,noise(P+3.1,23))*hd*(.30 if sex=='male' else .14);col=col*(1-spot[...,None]*np.array([.35,.5,.55]))
col=col*(1+(blob(ey+np.array([0,.85,.2]),.7)*.07)[...,None]*np.array([1,.9,.5]))
if sex!='male':
    bl_=(blob(mouth+[.68,.50,-.40],.42)+blob(mouth+[-.68,.50,-.40],.42))*.30;col=col*(1+bl_[...,None]*np.array([.12,-.24,-.16]))
dark=sum(blob(e+np.array([0,-.24,.12]),.26) for e in(eL,eR))*.30+sum(blob(e,.30) for e in(eL,eR))*.12
col*=(1-np.clip(dark,0,.6))[...,None]
L=sm(.28,.62,img[...,3]);lipc=sk0*np.array([.86,.60,.60]) if sex=='male' else (np.array([.50,.085,.105]) if A.who=='ira' else np.array([.52,.17,.17]));col=col*(1-L[...,None]*.85)+lipc*(.9+.2*n2[...,None])*L[...,None]*.85
slit=np.exp(-((y-mouth[1])/.035)**2)*L;col*=(1-.45*slit)[...,None]
def strokes(dens,dirn,length,seed,wid=.0):
    """ink map of single hairs: dens = chance per texel, dirn = way they grow in space, length in dm"""
    r_=np.random.RandomState(seed);gx=np.zeros((S,S,2),np.float32)
    dPu=(np.roll(P,-1,1)-np.roll(P,1,1))/2;dPv=(np.roll(P,-1,0)-np.roll(P,1,0))/2
    a_=(dPu**2).sum(-1);b_=(dPu*dPv).sum(-1);d_=(dPv**2).sum(-1);e_=(dPu*dirn).sum(-1);f_=(dPv*dirn).sum(-1);det=a_*d_-b_*b_+1e-12
    gu=(d_*e_-b_*f_)/det;gv=(a_*f_-b_*e_)/det;ys,xs=np.nonzero((r_.rand(S,S)<dens)&mask);ink=np.zeros((S,S),np.float32)
    px=xs+r_.rand(len(xs));py=ys+r_.rand(len(xs));tone=.55+.45*r_.rand(len(xs));tu=gu[ys,xs];tv_=gv[ys,xs];ang=r_.randn(len(xs))*.28;ca,sa=np.cos(ang),np.sin(ang);tu,tv_=tu*ca-tv_*sa,tu*sa+tv_*ca
    pl=np.hypot(tu,tv_)*length;pl=np.clip(pl,2,40);n_=np.hypot(tu,tv_)+1e-9;tu/=n_;tv_/=n_;ln_=pl*(.6+.6*r_.rand(len(xs)))
    if len(xs)==0:return ink
    for k in range(int(ln_.max())+1):
        ok=k<ln_;fx=px+tu*k;fy=py+tv_*k;ix=np.floor(fx-.5).astype(int);iy=np.floor(fy-.5).astype(int);rx=fx-.5-ix;ry=fy-.5-iy;t_=tone*(1-.55*(k/np.maximum(ln_,1))**2)*ok
        for oy in(0,1):
            for ox in(0,1):np.maximum.at(ink,(np.clip(iy+oy,0,S-1),np.clip(ix+ox,0,S-1)),t_*np.where(ox,rx,1-rx)*np.where(oy,ry,1-ry)*1.35)
    return np.clip(ink,0,1)*mask
q_=(1024/S)**2
bm=beardmask(P)*(1-L)*hd;gr=np.random.RandomState(1).rand(S,S);from numpy.fft import fft2
hc=np.array([.028,.022,.02]) if A.who not in('pappu','warden') else np.array([.16,.15,.145])
if c['hair']=='bob':hc=np.array([.050,.029,.021])
bdir=np.dstack([np.sign(x-mouth[0])*(.55*sm(.02,.25,np.abs(x-mouth[0]))+.1),-np.ones_like(x),np.zeros_like(x)])
if c['beard_style']=='light':bdir=bdir*1.0
bb=np.clip(strokes(np.clip(bm,0,1.4)*(.34+1.0*np.clip(bm-.30,0,1))*q_,bdir,.040 if c['beard_style']!='light' else .016,5)*(.92 if c['beard_style']!='light' else .55*sm(.35,.8,bm))+np.clip(bm*1.45,0,1)**(2 if c['beard_style']!='light' else 1.2)*.50,0,.95);col=col*(1-bb[...,None])+hc*bb[...,None]
# brows
for e in(eL,eR):
    u=(x-e[0])*np.sign(e[0]-ey[0]);yb=e[1]+(.145 if A.who=='arpit' else .265 if A.who=='ira' else .255)+(.055 if A.who!='arpit' else .035)*np.clip(1-((u-.10)/.30)**2,-1.5,1);w=(.050 if sex=='male' and A.who!='arpit' else .046 if sex=='male' else .030)*np.clip(1.15-(u+.2)/.8,.25,1)
    b=np.exp(-((y-yb)/(w*1.25))**2)*sm(-.24,-.12,u)*sm(.46,.26,u)*(z>e[2]-.3)
    b=np.clip(strokes(b*.75*q_,np.dstack([np.sign(e[0]-ey[0])*np.ones_like(x),.30-1.1*np.clip(u,0,1),np.zeros_like(x)]),.075,int(9+e[0]*3))*.95+b*.72,0,.94);col=col*(1-b[...,None])+hc*.9*b[...,None]
# the rims of the lids: a dark line, and kajal for the girls
def lashrow(sd,row):
    ids=sorted({i for k in iss(f'helper-{sd}-eyelashes-{row}') for i in FA[k]});e=eL if sd=='l' else eR;return ids,e
def near(P_,Q_):
    m_=np.full(P_.shape[:-1],9.,np.float32)
    for q in Q_:m_=np.minimum(m_,np.sqrt(((P_-q)**2).sum(-1)))
    return m_
for sd in'lr':
    for row in(1,2):
        ids,e=lashrow(sd,row);Q=V[ids];d0=np.linalg.norm(Q-e,axis=1);Q=Q[d0<np.median(d0)];Q=Q[np.argsort(Q[:,0])];Q=np.concatenate([Q[:-1]*(1-t)+Q[1:]*t for t in np.linspace(0,1,5)[:-1]]);up_=Q[:,1].mean()>e[1]
        box=(np.abs(x-e[0])<.45)&(np.abs(y-e[1])<.35)&(z>e[2]-.1)&mask;d_=np.full(x.shape,9.,np.float32);d_[box]=near(P[box],Q);wd_=(.030 if up_ else .016) if sex!='male' else .012
        k_=np.maximum(sm(wd_*1.5,wd_*.5,d_)*(.94 if sex!='male' else .55),sm(.15,.02,d_)*((.30 if up_ else .10) if sex!='male' else .10));col=col*(1-k_[...,None])+np.array([.030,.018,.016])*k_[...,None]
sc=scalp(P,True)*hd*(1-np.clip(img[...,5]*4,0,1));den={'fade':.92,'crop':.93,'thin':.55,'bob':1,'mop':.97}[c['hair']];edge=sc*(1-sc)*4;hdir=np.dstack([np.sign(x-ey[0])*.25,.35*np.ones_like(x),-np.ones_like(x)])
h_=np.clip(np.where(sc>.8,sc*den*(.86+.2*gr),sc**1.6*.62*den)+strokes(np.clip(edge*.10+sc*.02,0,1)*q_,hdir,.10,11)*.85*sm(.03,.25,sc),0,1);col=col*(1-h_[...,None])+hc*h_[...,None]
cv_=sm(.35,.8,img[...,10])[...,None];col=col*(1-cv_)+np.array([.045,.010,.010])*cv_
rough=np.clip(.52+.15*(n2-.5)-.10*blob(nose,.4)-.08*(z>ey[2])*sm(ey[1]+.4,ey[1]+.8,y)*(1-sc),.3,.8)
col=dilate(np.clip(col,0,1)**(1/2.2),mask,10);pore=np.minimum(noise(P,95),noise(P+5,120));nh=n2*.30+n3*.25+pore*.55*hd+bb*.55+L*.5*np.sin(x*70+n2*5)*.5
def normalmap(h,k,mask=None):
    gx=(np.roll(h,-1,1)-np.roll(h,1,1))*k;gy=(np.roll(h,-1,0)-np.roll(h,1,0))*k
    n=np.dstack([-gx,gy,np.ones_like(h)]);n/=np.linalg.norm(n,axis=2,keepdims=True);n=n*.5+.5
    if mask is not None:n[~mask]=[.5,.5,1]
    return n
out=f'{A.out}/{A.who}';os.makedirs(out,exist_ok=True)
er=mask
for _ in range(2):er=er&np.roll(er,1,0)&np.roll(er,-1,0)&np.roll(er,1,1)&np.roll(er,-1,1)
skin=material('skin',image('skin',col,out),image('skin_n',normalmap(nh,.30*S/1024,er),out),rough=.55)
# ---------- body (drop faces under clothes)
wr=(J['upperarm01.L'][0]*.42+J['lowerarm01.L'][0]*.58);ank=J['foot.L'][0][1];hip=J['upperleg01.L'][0][1];nk=J['neck01'][0]
armax=lambda P:np.abs(P[:,0])
sl_o=J['shoulder01.L'][1];sl_d=(J['lowerarm01.L'][0]-J['upperarm01.L'][0]);sl_L=np.linalg.norm(sl_d);sl_d=sl_d/sl_L;ua=J['upperarm01.L'][0]
def armt(P):
    Q=P.copy();Q[:,0]=np.abs(Q[:,0]);return ((Q-ua)@sl_d)/sl_L     # 0 shoulder .. 1 elbow
at=armt(V);aw=sum(W[b] for b in('upperarm01.L','upperarm01.R','lowerarm01.L','lowerarm01.R','lowerarm02.L','lowerarm02.R','wrist.L','wrist.R'))+sum(W[b] for b in KEEP if b.startswith('finger'))
hidden=((V[:,1]<nk[1]-.95)&(V[:,1]>ank+.1)&~((aw>.5)&(at>(.42 if not c.get('fit') else .20))))|(V[:,1]<=ank+.1)
kf=[k for k in face if not all(hidden[i] for i in FA[k])]
def compact(fs,ids=None):
    u=sorted({i for f in fs for i in f});r={i:n for n,i in enumerate(u)};return np.array(u),[[r[i] for i in f] for f in fs]
u,fs=compact([FA[k] for k in kf])
body=make_mesh('body',V[u],fs,[[VT[t] for t in FT[k]] for k in kf],sub(W,u),arm,skin)
# expressions as morphs
R='expression/units/caucasian/'
EX={'smile':{R+'mouth-corner-puller':1,R+'mouth-elevation':.25},'open':{R+'mouth-open':1},'blink':{R+'eye-left-closure':1,R+'eye-right-closure':1},'brow_up':{R+'eyebrows-left-up':1,R+'eyebrows-right-up':1,R+'eye-left-opened-up':.5,R+'eye-right-opened-up':.5},'brow_down':{R+'eyebrows-left-down':1,R+'eyebrows-right-down':1},'pucker':{R+'mouth-pursing':1,R+'mouth-protusion':.4},'sad':{R+'mouth-depression':1,R+'eyebrows-left-inner-up':1,R+'eyebrows-right-inner-up':1}}
def addmorph(o,ids):
    o.shape_key_add(name='Basis')
    for n,md in EX.items():
        Z=shape(np.zeros_like(V),md)*c['head']
        if np.abs(Z[ids]).max()<1e-5:continue
        k=o.shape_key_add(name=n,from_mix=False);k.value=0
        for j,i in enumerate(ids):
            d=Z[i]
            if abs(d).max()>1e-6:k.data[j].co=B(V[i]+d)
addmorph(body,u)
# mouth insides
tm=material('teeth',color=(.78,.74,.66,1),rough=.3);tg=material('tongue',color=(.35,.10,.10,1),rough=.5)
for g,mt in(('helper-upper-teeth',tm),('helper-lower-teeth',tm),('helper-tongue',tg)):
    q=iss(g);u2,f2=compact([FA[k] for k in q]);o=make_mesh(g[7:],V[u2],f2,None,sub(W,u2),arm,mt);addmorph(o,u2)
# eyes
def eyetex(n=256):
    y,x=np.mgrid[0:n,0:n];r=np.hypot(x-n/2,y-n/2)/(n/2);a=np.arctan2(y-n/2,x-n/2);im=np.ones((n,n,3))*[.86,.82,.78]
    v=fbm(np.dstack([np.cos(a)*3,np.sin(a)*3,r*9]),3,3);im=im*(1-.12*sm(.5,1,r)[...,None])
    iris=np.array([.13,.065,.03])*(.6+.9*v[...,None]);ir=.46 if sex!='male' else .41;iris=iris*(.34+.42*sm(ir*.95,ir*.45,r)*sm(.1,.9,(y/n)))[...,None];k=sm(ir,ir-.03,r)[...,None];im=im*(1-k)+iris*k;im*=(1-.75*np.exp(-((r-ir+.015)/.03)**2))[...,None]
    k=sm(.21,.19,r)[...,None];im=im*(1-k)+.01*k;im=im+(sm(.075,.045,np.hypot(x/n-.5+.075,y/n-.5+.085))*.85+sm(.035,.02,np.hypot(x/n-.5-.07,y/n-.5-.075))*.3)[...,None];return np.clip(im,0,1)**(1/2.2)
em=material('eye',image('eye',eyetex(),out),rough=.08)
for sd,e in(('L',J['eye.L'][0]),('R',J['eye.R'][0])):
    q=iss('helper-'+sd.lower()+'-eye');ei=np.array(sorted({i for k in q for i in FA[k]}));cen=(V[ei].max(0)+V[ei].min(0))/2;rad=(V[ei][:,0].max()-V[ei][:,0].min())/2*.985
    vs=[];fs=[];uv=[];nu,nv=20,14
    for j in range(nv+1):
        t=math.pi*j/nv
        for i in range(nu):
            a=2*math.pi*i/nu;vs.append(cen+rad*np.array([math.sin(t)*math.cos(a),math.sin(t)*math.sin(a),math.cos(t)]))
    pr=lambda j,i:(.5+.5*min(1,j/nv*2)*math.cos(2*math.pi*i/nu),.5+.5*min(1,j/nv*2)*math.sin(2*math.pi*i/nu))
    for j in range(nv):
        for i in range(nu):
            i2=(i+1)%nu;fs.append([j*nu+i,(j+1)*nu+i,(j+1)*nu+i2,j*nu+i2]);uv.append([pr(j,i),pr(j+1,i),pr(j+1,i2),pr(j,i2)])
    w={'eye.'+sd:np.ones(len(vs))};make_mesh('eye_'+sd,np.array(vs),fs,uv,w,arm,em)
if sex!='male':   # lashes: the base mesh has strips for them, painted here as separate hairs
    lt=np.zeros((64,512,4));lt[...,:3]=.05;rl=np.random.RandomState(4)
    for k in range(120):
        x0=rl.rand()*512;L_=(.62+.38*rl.rand())*64;bend=(x0/512-.45)*26+rl.randn()*3
        for yy in range(int(L_)):
            t=yy/L_;xx=x0+bend*t*t;w_=1.7*(1-t)+.35
            for q in range(int(xx-2),int(xx+3)):
                if 0<=q<512:lt[yy,q,3]=max(lt[yy,q,3],float(np.clip(w_-abs(q+.5-xx)+.5,0,1)))
    lt[:7,:,3]=1;lm=material('lash',image('lash',lt,out),rough=.8,alpha='MASK',double=True)
    for sd in'lr':
        rw=max((1,2),key=lambda k:V[lashrow(sd,k)[0]][:,1].mean());ids,e=lashrow(sd,rw);q=iss(f'helper-{sd}-eyelashes-{rw}');u2,f2=compact([FA[k] for k in q]);d0=np.linalg.norm(V[u2]-e,axis=1);x_=(V[u2][:,0]-e[0])*np.sign(e[0]-ey[0]);vv=(d0-d0.min())/(np.ptp(d0)+1e-9);uu=(x_-x_.min())/np.ptp(x_)
        o=make_mesh('lash_'+sd,V[u2],f2,[[(uu[i],1-vv[i]*.98-.01) for i in f] for f in f2],sub(W,u2),arm,lm);addmorph(o,u2)
# ---------- clothes from the CC0 "tights" helper
tq=iss('helper-tights');tu,tf=compact([FA[k] for k in tq]);tv=V[tu];tw=sub(W,tu)
wrt=sum(a for b,a in tw.items() if b.startswith(('lowerarm02','wrist','finger')));taw=aw[tu]
def garment(name,keep,cuts):
    f=[x for x in tf if keep(tv[x].mean(0),wrt[x].mean(),taw[x].mean())];u,f=compact(f);o=make_mesh(name,tv[u],f,None,{b:a[u] for b,a in tw.items()},None,None)
    bm=bmesh.new();bm.from_mesh(o.data)
    for co,no,*arm_ in cuts:
        g_=bm.verts[:]+bm.edges[:]+bm.faces[:]
        if arm_:
            def ok(v):
                q=np.array([v.co.x*10*arm_[0],v.co.z*10,-v.co.y*10]);d=q-ua;return q[0]>ua[0]-.15 and np.linalg.norm(d-sl_d*(d@sl_d))<1.25 and d@sl_d>.2
            fs_=[f for f in bm.faces if all(ok(v) for v in f.verts)];es={e for f in fs_ for e in f.edges};vs_={v for f in fs_ for v in f.verts};g_=list(vs_)+list(es)+fs_
        bmesh.ops.bisect_plane(bm,geom=g_,plane_co=B(co),plane_no=Vector((no[0],-no[2],no[1])),clear_outer=True)
    bm.to_mesh(o.data);bm.free();return o
waist=hip+(.55 if sex=='male' else .75);hem=hip-(.62 if sex=='male' else .25);sleeve=.62 if sex=='male' else (.30 if c.get('fit') else .45)
def tkeep(p,wr_,aw_):
    if wr_>.3 or abs(p[0])>ua[0]+abs(J['lowerarm01.L'][0][0]-ua[0])*.92:return False
    a=armt(p[None])[0];q=p.copy();q[0]=abs(q[0]);far=np.linalg.norm((q-ua)-sl_d*((q-ua)@sl_d));onarm=a>.05 and far<1.1 and q[0]>ua[0]-.1
    return p[1]>hem-1 and p[1]<nk[1]+.6 and (a<sleeve+.3 if onarm else True) and not(onarm and a>sleeve+.3)
leg_in=[p for p in (tv[f].mean(0) for f in tf) if abs(p[0])<.12 and p[1]<hip+1]
hipc=min(p[1] for p in leg_in)+.38
print('hip',hip,'crotch',hipc)
mir=np.array([-1,1,1]);pc=ua+sl_d*sl_L*sleeve
if c.get('fit'):hipc=waist-.42;hem=hipc
tee=garment('tee',tkeep,[((0,hipc,0),(0,-1,0)),(pc,sl_d,1),(pc*mir,sl_d*mir,-1),((0,nk[1]-(.10 if not c.get('fit') else .14),nk[2]),(0,1,.42 if not c.get('fit') else .52))])
def ring(o,sel,steps):
    """extrude the open edge loops picked by sel; steps = [(dx outward scale, dy)]"""
    bm=bmesh.new();bm.from_mesh(o.data);dl=bm.verts.layers.deform.active
    E_=[e for e in bm.edges if e.is_boundary and all(sel(v.co*10) for v in e.verts)]
    for sc_,dy in steps:
        g_=bmesh.ops.extrude_edge_only(bm,edges=E_)['geom'];vs_=[v for v in g_ if isinstance(v,bmesh.types.BMVert)];c_=sum((v.co for v in vs_),Vector())/len(vs_)
        for v in vs_:v.co.x=c_.x+(v.co.x-c_.x)*sc_;v.co.y=c_.y+(v.co.y-c_.y)*sc_;v.co.z+=dy/10
        E_=[e for e in g_ if isinstance(e,bmesh.types.BMEdge)]
    bm.normal_update();bm.to_mesh(o.data);bm.free()
n_=max(1,int((hipc-hem)/.3))
if not c.get('fit'):ring(tee,lambda c:abs(c.z-hipc)<.12 and abs(c.x)<2.6,[(1.0,-(hipc-hem)/n_)]*n_)
def tomh(co):return np.array([co.x*10,co.z*10,-co.y*10])
def edit(o,fn):
    o.data.update();N_=[v.normal*.1 for v in o.data.vertices]
    for v,n in zip(o.data.vertices,N_):v.co=B(fn(tomh(v.co),tomh(n)))
def subdiv(o,n):
    m=o.modifiers.new('s','SUBSURF');m.levels=n;m.render_levels=n;bpy.context.view_layer.objects.active=o;bpy.ops.object.modifier_apply(modifier=m.name)
belly=V[:13380][(np.abs(V[:13380,1]-(hip+1.4))<.5)&(aw[:13380]<.3)];
def inflate(p,n):
    if c.get('fit'):return p+n*.068
    a=armt(p[None])[0];q=abs(p[0])>ua[0]-.05 and a>0
    if q:return p+n*(.10+.22*min(1,max(0,a/sleeve)))
    t=np.clip((nk[1]-p[1])/(nk[1]-hem),0,1);d=n.copy();d[1]*=.2;return p+d*(.07+(.34 if sex=='male' else .16)*t)
edit(tee,inflate);subdiv(tee,2)
# collision body for draping
cu,cf=compact([FA[k] for k in face]);cb=make_mesh('col',V[cu],cf);cb.modifiers.new('c','COLLISION');cb.collision.thickness_outer=.004;cb.collision.cloth_friction=8
def drape(o,pin=None,frames=22,stiff=8,shrink=0.):
    if A.draft or c.get('fit'):return
    m=o.modifiers.new('cloth','CLOTH');s=m.settings;s.quality=5;s.mass=.18;s.tension_stiffness=stiff;s.compression_stiffness=stiff;s.shear_stiffness=3;s.bending_stiffness=.05;s.shrink_min=shrink
    m.collision_settings.distance_min=.004;m.collision_settings.collision_quality=2;m.collision_settings.use_self_collision=False
    if pin is not None:
        g=o.vertex_groups.new(name='PIN');[g.add([v.index],1,'REPLACE') for v in o.data.vertices if pin(tomh(v.co))];s.vertex_group_mass='PIN'
    m.point_cache.frame_start=1;m.point_cache.frame_end=frames
    for fr in range(1,frames+1):bpy.context.scene.frame_set(fr)
    bpy.context.view_layer.objects.active=o;bpy.ops.object.modifier_apply(modifier='cloth')
    if pin is not None:o.vertex_groups.remove(o.vertex_groups['PIN'])
    bpy.context.scene.frame_set(1)
if not c.get('fit'):ring(tee,lambda c:c.z>nk[1]-1.1 and abs(c.x)<1.4,[(.985,.02),(.965,.07),(.93,.03),(.93,-.05)])
drape(tee,lambda p:p[1]>nk[1]-.45 and abs(p[0])<1.3)
if not c.get('fit') and not A.draft:   # a sewn hem hangs straight: iron the bottom edge the cloth simulation left ragged
    bm=bmesh.new();bm.from_mesh(tee.data);ed=[v for v in bm.verts if v.is_boundary and v.co.z*10<hipc+.4];hz=sum(v.co.z for v in ed)/len(ed);es=set(ed)
    for _ in range(30):
        new={v:sum((e.other_vert(v).co for e in v.link_edges if e.is_boundary),Vector())/max(1,sum(e.is_boundary for e in v.link_edges)) for v in ed}
        for v,q in new.items():v.co.x+=(q.x-v.co.x)*.35;v.co.y+=(q.y-v.co.y)*.35;v.co.z+=(hz-v.co.z)*.25
    for _ in range(14):bmesh.ops.smooth_vert(bm,verts=[v for v in bm.verts if v not in es and v.co.z<hz+.075],factor=.45,use_axis_x=True,use_axis_y=True,use_axis_z=True)
    bm.normal_update();bm.to_mesh(tee.data);bm.free()
def pkeep(p,wr_,aw_):return aw_<.4 and p[1]<waist+.4 and p[1]>ank-.6 and abs(p[0])<3
pants=garment('pants',pkeep,[((0,waist,0),(0,1,0)),((0,ank+.05,0),(0,-1,0))])
def pinfl(p,n):
    t=np.clip((hip-p[1])/(hip-ank),0,1);d=n.copy();d[1]*=.2
    if p[1]>hem+(.12 if not c.get('fit') else -.02):return p-d*(.04 if not c.get('fit') else .05)
    k=(.10+.20*t) if sex=='male' else (.06+.06*t);return p+d*k
edit(pants,pinfl);subdiv(pants,1 if sex!='male' else 2)
def pf(p,n):
    t=np.clip((hip-p[1])/(hip-ank),0,1);k=math.exp(-((t-.5)/.10)**2)*.7+math.exp(-((t-.97)/.13)**2)*1.2+.12+math.exp(-(t/.08)**2)*.4
    w=math.sin(p[1]*9+2.4*float(fbm(p[None],1.1)[0])*6+p[0]*2)*.05*k;d=n.copy();d[1]*=.3;return p+d*w
edit(pants,pf)
bpy.data.objects.remove(cb)
# planar UV (front half left, back half right), plus print
xm=max(abs(v.co.x) for v in tee.data.vertices)*10+.05;y0=hem-.4;y1=nk[1]+.9
def planar(o,x0,ya,yb):
    me=o.data;l=me.uv_layers.new(name='UVMap') if not me.uv_layers else me.uv_layers[0]
    for p in me.polygons:
        back=p.normal.y>0
        for li in p.loop_indices:
            q=tomh(me.vertices[me.loops[li].vertex_index].co);u=(q[0]/x0*.5+.5)
            if back:u=1-u
            l.data[li].uv=(u*.5+(.5 if back else 0),(q[1]-ya)/(yb-ya))
    me.polygons.foreach_set('use_smooth',[True]*len(me.polygons))
planar(tee,xm,y0,y1)
from PIL import Image,ImageDraw,ImageFont
FB='/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'
def cloth(name,base,fold,prt=None,trim=None):
    n=A.tex;y,x=np.mgrid[0:n,0:n]/n;p=np.dstack([x*9,y*9,x*0+hash(name)%7]);a=np.ones((n,n,3))*base
    a*=(.80+.28*fbm(p,1.3)+.10*noise(p,55))[...,None]
    k=lambda v:v
    im=Image.fromarray((np.clip(a,0,1)**(1/2.2)*255).astype(np.uint8))
    if prt:
        pi=Image.new('L',(n*2,n*2),0);d=ImageDraw.Draw(pi);cx=n*.5;asp=(2*xm)/(y1-y0)   # texture halves are n/2 wide
        ft=ImageFont.truetype(FB,int(n*.115));tw_=d.textlength(prt,font=ft);yy=int(n*2*(1-(nk[1]-2.35-y0)/(y1-y0)))
        tmp=Image.new('L',(int(tw_)+40,int(n*.2)),0);ImageDraw.Draw(tmp).text((20,10),prt,fill=255,font=ft)
        tmp=tmp.transform(tmp.size,Image.AFFINE,(1,.18,-10,0,1,0),Image.BICUBIC)
        wt=int(n*2*.5*(2.55/(2*xm))*1.0);ht=int(wt*tmp.size[1]/tmp.size[0]*(y1-y0)**-1*(2*xm)*2);tmp=tmp.resize((wt,max(8,ht)))
        if c.get('back'):
            pi.paste(tmp,(int(cx-wt/2),yy-ht//2));fk=lambda t,sz,wm:(lambda im_:im_.resize((int(n*2*.5*(wm/(2*xm))),max(8,int(n*2*.5*(wm/(2*xm))*im_.size[1]/im_.size[0]*(y1-y0)**-1*(2*xm)*2)))))(txt(t,sz))
            def txt(t,sz):
                f_=ImageFont.truetype(FB,sz);L_=Image.new('L',(int(d.textlength(t,font=f_))+20,int(sz*1.02)),0);ImageDraw.Draw(L_).text((10,-int(sz*.12)),t,fill=255,font=f_);return L_
            nm=fk(c['back'],160,2.9);pi.paste(nm,(int(cx+n-nm.size[0]/2),int(yy-ht*1.15)));no_=fk(c['number'],300,1.75);pi.paste(no_,(int(cx+n-no_.size[0]/2),int(yy-ht*1.15+nm.size[1]*1.25)))
        else:
            for off in(0,n):pi.paste(tmp,(int(cx+off-wt/2),yy-ht//2))
        d.rectangle([cx-wt*.5,yy+ht*.42,cx+wt*.18,yy+ht*.50],fill=255);d.rectangle([cx+wt*.24,yy+ht*.42,cx+wt*.34,yy+ht*.50],fill=255)
        pi=pi.resize((n,n),Image.LANCZOS);pa=np.asarray(pi)/255.*(.86+.14*np.random.RandomState(4).rand(n,n));ia=np.asarray(im)/255.
        crack=(noise(p,24)>.80)*.35;pa=np.clip(pa-crack*pa,0,1);ia=ia*(1-pa[...,None])+np.array([.93,.93,.86])*pa[...,None];return ia
    return np.asarray(im)/255.
teem=material('tee',image('tee',cloth('tee',np.array(c['tee']),0,c['print']),out),rough=.92,double=True)
tee.data.materials.append(teem);bind(tee,arm)
planar(pants,xm,ank-.2,waist+.1)
def denim():
    n=A.tex//2;y,x=np.mgrid[0:n,0:n]/n;p=np.dstack([x*8,y*8,x*0]);a=np.ones((n,n,3))*np.array(c['pants']);w=np.exp(-(((x%.5)-.25+.0)/.12)**2)*np.exp(-((y-.45)/.3)**2)
    a=a*(.65+.5*fbm(p,2)+.25*((np.arange(n)[None]+np.arange(n)[:,None])%3==0))[...,None]*(1+.9*w[...,None]);return np.clip(a,0,1)**(1/2.2)
pants.data.materials.append(material('pants',image('pants',denim(),out),rough=.9,double=True));bind(pants,arm)
# ---------- shoes: inflated foot with sole
ff=[k for k in face if V[FA[k]].mean(0)[1]<ank+.35];fu,f3=compact([FA[k] for k in ff]);sv=V[fu]+nrm[fu]*.17;sv[:,1]=np.maximum(sv[:,1],.06);fwd=sm(ank*0+J['foot.L'][0][2]+.8,J['toe1-1.L'][1][2]+.2,sv[:,2]);sv[:,1]+=.05*fwd
sh=make_mesh('shoes',sv,f3,None,sub(W,fu),arm,material('shoe',color=(*c['shoe'],1),rough=.6,double=True))
_b=bmesh.new();_b.from_mesh(sh.data);bmesh.ops.holes_fill(_b,edges=[e for e in _b.edges if e.is_boundary],sides=0);_b.to_mesh(sh.data);_b.free()
m_=sh.modifiers.new('r','REMESH');m_.mode='VOXEL';m_.voxel_size=.011;bpy.context.view_layer.objects.active=sh;sh.modifiers.move(1,0);vg=[(tuple(v.co)) for v in sh.data.vertices];src=sh.data.copy()
bpy.ops.object.modifier_apply(modifier='r')
kd=__import__('mathutils').kdtree.KDTree(len(vg));[kd.insert(q,i) for i,q in enumerate(vg)];kd.balance();sw=sub(W,fu);sh.vertex_groups.clear();ix=np.array([kd.find(v.co)[1] for v in sh.data.vertices]);setw(sh,{b:a[ix] for b,a in sw.items()})
sm_=sh.modifiers.new('sm','SMOOTH');sm_.iterations=6;sh.modifiers.move(1,0);bpy.ops.object.modifier_apply(modifier='sm')
sole=material('sole',color=(.75,.73,.68,1) if sum(c['shoe'])>1 else (.03,.03,.03,1),rough=.8);sh.data.materials.append(sole)
for p in sh.data.polygons:
    p.use_smooth=True
    if p.center.z<.022:p.material_index=1
d_=sh.modifiers.new('d','DECIMATE');d_.ratio=min(1,2600/len(sh.data.polygons));sh.modifiers.move(1,0);bpy.ops.object.modifier_apply(modifier='d')
# ---------- hair
def strands(n=512,seed=2,wave=.02):
    r=np.random.RandomState(seed);im=np.zeros((n,n,4));Y=np.arange(n)/n
    for k in range(170):
        x0=r.rand()*n;ln=.5+.5*r.rand()**.4;br=.6+.8*r.rand();ph=r.rand()*6;w=1.2+1.6*r.rand()
        for j in range(int(n*ln)):
            x=x0+math.sin(j/n*5+ph)*n*wave;ww=w*(1-(j/n/ln)**3)
            for q in range(int(x-ww),int(x+ww)+1):
                q%=n;a=min(1,ww-abs(q-x)+.3)
                if a>0 and a>=im[j,q,3]*.7:im[j,q,:3]=hc*br;im[j,q,3]=max(im[j,q,3],a)
    im[...,:3]=np.where(im[...,3:]>0,im[...,:3],hc);im[...,:3]=np.clip(im[...,:3],0,1)**(1/2.2);return im
KS=7
def shells(name,mask,L,layers,dens,seed,fs_src=face,th=.35,lean=(0,0,0)):
    """short hair as fur shells"""
    q=[k for k in fs_src if mask[FA[k]].mean()>th];u,f=compact([FA[k] for k in q]);r=np.random.RandomState(seed);n=512
    pts=r.rand(dens,2)*n;hl=.45+.55*r.rand(dens);tex=np.zeros((n,n*1,4));H_=np.zeros((n,n))
    for (px,py),l in zip(pts,hl):
        x,y=int(px),int(py)
        for dx in(-1,0,1):
            for dy in(-1,0,1):
                g=l*(1 if dx==dy==0 else .72);H_[(y+dy)%n,(x+dx)%n]=max(H_[(y+dy)%n,(x+dx)%n],g)
    at_=np.zeros((n,n*4,4));lv=[]
    for j in range(4):
        t=(j+.5)/4*.9;a=(H_>t).astype(float);at_[:,j*n:(j+1)*n,3]=a;at_[:,j*n:(j+1)*n,:3]=np.clip(hc*(.55+1.1*t)*(1+.5*(r.rand(n,n,1)-.5)),0,1)**(1/2.2)
    im=image(name,at_,out);mt=material(name,im,rough=.55,alpha='MASK',double=True)
    VV=[];FF=[];UU=[];ids=[]
    for k in range(layers):
        t=(k+1)/layers;off=len(VV);ls=min(3,int(t*4*.999))
        for i in u:VV.append(V[i]+(nrm[i]+np.array(lean)*t)*L*t*(.06+.94*float(sm(.25,1.,mask[i])))+nrm[i]*.012);ids.append(i)
        for kf_ in q:
            ff_=FA[kf_]
            if mask[ff_].mean()<th+.35*(t-.2):continue
            FF.append([off+f_ for f_ in f[q.index(kf_)]]) if False else None
        for fi,kf_ in enumerate(q):
            if mask[FA[kf_]].mean()<th+.35*(t-.2):continue
            FF.append([off+i for i in f[fi]]);UU.append([((VT[t_][0]*5%1.0*0+((VT[t_][0]*KS)))/1,VT[t_][1]*KS) for t_ in FT[kf_]]);U_=UU[-1]
            bx=math.floor(min(a[0] for a in U_));w_=max(a[0] for a in U_)-bx
            UU[-1]=[((ls+min(.998,max(.002,(a[0]-bx)/max(1,w_))))/4,a[1]) for a in U_]
    o=make_mesh(name,np.array(VV),FF,UU,{b:a[ids] for b,a in W.items()},arm,mt);return o
def cards(name,mask,num,length,seg,width,seed,grav,lift,noise_=.25,part=None,tex=None,minr=None,style=None):
    r=np.random.RandomState(seed);q=[k for k in face if mask[FA[k]].mean()>.5];ar=np.array([np.linalg.norm(np.cross(V[FA[k][1]]-V[FA[k][0]],V[FA[k][2]]-V[FA[k][0]])) for k in q]);pk=r.choice(len(q),num,p=ar/ar.sum())
    hcn=np.array([ey[0],ey[1]+.35*hh,ey[2]-.95*hh]);VV=[];FF=[];UU=[];ids=[]
    for a in pk:
        f=FA[q[a]];w=r.dirichlet([1]*len(f));p=(V[f]*w[:,None]).sum(0);n=(nrm[f]*w[:,None]).sum(0);i0=f[0];ln=length(p) if callable(length) else length;ln*=.75+.5*r.rand()
        d=n*lift+np.array(style(p,n,r) if style else [0,0,0])+r.randn(3)*noise_;d/=np.linalg.norm(d);side=np.cross(d,n);side=side if np.linalg.norm(side)>.1 else np.cross(n,[0,1,.1]);side/=np.linalg.norm(side);pos=p+n*.01;u0=r.randint(0,6)/6;off=len(VV)
        for s_ in range(seg+1):
            t=s_/seg;ww=width*(1-.55*t**2);VV+= [pos-side*ww,pos+side*ww];ids+=[i0,i0]
            d=d+np.array([0,-1,0])*grav*(1/seg)*2+r.randn(3)*noise_*.25;d/=np.linalg.norm(d);pos=pos+d*ln/seg
            e=pos-hcn;rr=(hh*.985+.10) if minr is None else minr
            es=e/np.array([.80,1.0,1.02]);l_=np.linalg.norm(es)
            if l_<rr and pos[1]>ey[1]-.6*hh:pos=hcn+es/l_*rr*np.array([.80,1.0,1.02])
            if s_<seg:FF.append([off+2*s_,off+2*s_+1,off+2*s_+3,off+2*s_+2]);UU.append([(u0,1-t),(u0+1/6,1-t),(u0+1/6,1-(s_+1)/seg),(u0,1-(s_+1)/seg)])
    return make_mesh(name,np.array(VV),FF,UU,{b:a[ids] for b,a in W.items()},arm,tex)
def locktex(n=512,seed=2):
    """three locks side by side: solid at the root, thinning to separate strands at the sides and the tips"""
    r=np.random.RandomState(seed);im=np.zeros((n,n,4));u=np.arange(n)/n*3;lane=np.minimum(u.astype(int),2);fx=u-lane;t=np.arange(n)[:,None]/n   # t: 0 root .. 1 tip
    dens=np.zeros((n,n));tone=np.zeros((n,n))
    for l in range(3):
        ix=np.nonzero(lane==l)[0];w=len(ix)
        for k in range(150):
            x0=.03+.94*r.rand();edge=min(x0,1-x0);end=.62+.38*min(1,edge*3.2)*(.55+.45*r.rand());br=.62+.75*r.rand()**1.5;ph=r.rand()*6;wd=(.7+1.3*r.rand())
            ys=np.arange(int(n*end));x=(x0+(x0-.5)*-.16*(ys/n)**2+math.copysign(.006,x0-.5)*np.sin(ys/n*7+ph))*w;ww=wd*(1-(ys/len(ys))**4*.8)
            for o_ in range(-3,4):
                q=np.floor(x).astype(int)+o_;a=np.clip(ww-np.abs(q+.5-x)+.35,0,1);ok=(q>=0)&(q<w);yy=ys[ok];qq=ix[q[ok]];a=a[ok];m_=a>=dens[yy,qq]*.6;tone[yy[m_],qq[m_]]=br;dens[yy,qq]=np.maximum(dens[yy,qq],a)
        tone[:,ix]=np.where(tone[:,ix]==0,.55,tone[:,ix])
    core=sm(.0,.10,fx)[None]*sm(1.,.90,fx)[None]*sm(.80,.66,t+.10*np.sin(fx*40)[None]);al=np.clip(np.maximum(dens,core),0,1)
    base=np.array([.060,.034,.024]);tip=np.array([.105,.055,.034]);c_=base+(tip-base)*sm(.35,1.,t)[...,None];im[...,:3]=np.clip(c_*tone[...,None],0,1)**(1/2.2);im[...,3]=al;return im
def curltex(n=256,seed=5):
    """one small lock: a few wavy strands that stay together and end in a point"""
    r=np.random.RandomState(seed);im=np.zeros((n,n,4));fx=(np.arange(n)+.5)/n;t=(np.arange(n)[:,None]+.5)/n;w=.48*(1-.62*sm(.35,1.,t));al=sm(w+.02,w-.05,np.abs(fx[None]-.5));tone=.55+.9*(.5+.5*np.sin((fx[None]-.5)/np.maximum(w,.05)*9+np.sin(t*6)))*(.6+.4*r.rand(1,n));gap=(np.sin((fx[None]-.5)/np.maximum(w,.05)*7+np.sin(t*5)*1.5)>.82)&(t>.45)
    im[...,:3]=np.clip(hc*1.15*tone[...,None],0,1)**(1/2.2);im[...,3]=al*~gap;return im
def curls(mask,num,seed=9):
    r=np.random.RandomState(seed);q=[k for k in face if mask[FA[k]].mean()>.25];ar=np.array([np.linalg.norm(np.cross(V[FA[k][1]]-V[FA[k][0]],V[FA[k][2]]-V[FA[k][0]])) for k in q]);VV=[];FF=[];UU=[];ids=[]
    for a in r.choice(len(q),num,p=ar/ar.sum()):
        f=FA[q[a]];w=r.dirichlet([1]*len(f));p=(V[f]*w[:,None]).sum(0);n=(nrm[f]*w[:,None]).sum(0);n/=np.linalg.norm(n);mk=float((mask[f]*w).sum());front=float(sm(.75,.1,-(p[2]-ey[2])/hh))
        L_=(.11+.10*mk+.10*front*mk)*(.75+.5*r.rand());d=n*1.0+np.array([.10,.35,.30*front])+r.randn(3)*.38;d/=np.linalg.norm(d);ax=np.cross(d,n+r.randn(3)*.9);ax/=np.linalg.norm(ax)+1e-9;turn=(2.6+1.6*r.rand())*(1 if r.rand()<.8 else -1);pos=p+n*.015;off=len(VV);SG=5;wd=.036+.022*r.rand()
        for s_ in range(SG+1):
            t=s_/SG;sd=ax;VV+=[pos-sd*wd,pos+sd*wd];ids+=[f[0],f[0]]
            th=turn/SG;d=d*math.cos(th)+np.cross(ax,d)*math.sin(th);d=d+np.array([0,.05,0]);d/=np.linalg.norm(d);pos=pos+d*L_/SG+ax*.02*r.randn()
            if s_<SG:FF.append([off+2*s_,off+2*s_+1,off+2*s_+3,off+2*s_+2]);UU.append([(0,1-t),(1,1-t),(1,1-(s_+1)/SG),(0,1-(s_+1)/SG)])
    return make_mesh('hair_c',np.array(VV),FF,UU,{b:a[ids] for b,a in W.items()},arm,st)
def long_hair():
    """centre parting, locks that fall from it over the sides and the back; nothing crosses the face"""
    from mathutils.bvhtree import BVHTree
    r=np.random.RandomState(12);R0=np.array([.80,1.0,1.02])*(hh*.985+.06);hc_=np.array([ey[0],ey[1]+.35*hh,ey[2]-.95*hh]);xp=.10
    pts=[B(v) for v in V[:13380]];bv=BVHTree.FromPolygons(pts,[FA[k] for k in face]);tb=BVHTree.FromPolygons([v.co for v in tee.data.vertices],[tuple(q.vertices) for q in tee.data.polygons])
    VV=[];FF=[];UU=[];hdw=[];SEG=22
    def out_(p,gap):
        for b_ in(bv,tb):
            q,n,_,d=b_.find_nearest(B(p))
            if q is None:continue
            q=tomh(q);n=np.array([n.x,n.z,-n.y]);h=(p-q)@n
            if h<gap and np.linalg.norm(p-q)<1.2:p=p+n*(gap-h)
        return p
    def lock(alpha,beta,sd,lay,wd,end,rootoff=0.,sweep=None):
        a=math.radians(alpha);b=math.radians(beta);rd=np.array([rootoff*sd,math.sin(a),math.cos(a)]);rd/=np.linalg.norm(rd);ed=np.array([sd*math.cos(b),-.18,-math.sin(b)]);ed/=np.linalg.norm(ed)
        g2=rd+ed;g2=g2/np.linalg.norm(g2)*1.15;fr_=float(np.clip((78-alpha)/52,0,1));mid=g2*(1-fr_)+np.array([sd*(.86+.10*fr_),.80-.12*fr_,.62+.22*fr_])*fr_;k_=1+.035*lay+.02*r.rand();rows=[];ph=r.rand()*6;jx=r.randn()*.02
        arc=[]
        if sweep:mid=np.array([sd*sweep[0],sweep[1],sweep[2]])
        for i in range(9):
            t=i/8;d=(1-t)**2*rd+2*t*(1-t)*mid+t*t*ed;d/=np.linalg.norm(d);lift=1+.05*math.sin(math.pi*min(1,t*1.6))*(1+.4*lay)*.6;root_=(1-float(sm(0,.42,t)))*fr_;arc.append(hc_+d*R0*(k_*lift-root_*(.060+.030*lay))+np.array([xp*(1-t),0,0]))
        L0=arc[-1];H_=L0[1]-end;m_=SEG-8
        for i in range(1,m_+1):
            t=i/m_;y_=L0[1]-H_*t;taper=1-.10*math.sin(math.pi*min(1,t*1.3));q=np.array([ey[0]+(L0[0]-ey[0])*taper,y_,hc_[2]+(L0[2]-hc_[2])*(taper if abs(beta)>45 else 1)-(.10*t if beta>5 else 0)])
            q+=np.array([math.sin(t*4+ph),0,math.cos(t*4+ph)])*.03*t+np.array([sd*(.35+.65*abs(math.cos(b))),0,-.75*abs(math.sin(b))])*(.11*math.sin(t*11.5+alpha*.045+ph*.12)+.10*t)*float(sm(.02,.35,t));arc.append(q)
        arc=[out_(q,.05+.035*lay) if i>1 else q for i,q in enumerate(arc)]
        for _ in range(2):arc=[arc[0]]+[(arc[i-1]+2*arc[i]+arc[i+1])/4 for i in range(1,len(arc)-1)]+[arc[-1]]
        off=len(VV);lane=r.randint(3);flip=r.rand()<.5;n_=len(arc)
        for i,q in enumerate(arc):
            t=i/(n_-1);tg_=arc[min(n_-1,i+1)]-arc[max(0,i-1)];tg_/=np.linalg.norm(tg_)+1e-9;o_=q-np.array([hc_[0],min(q[1],hc_[1]),hc_[2]]);o_-=tg_*(o_@tg_);o_/=np.linalg.norm(o_)+1e-9;side=np.cross(tg_,o_);w_=wd*(.55+.45*min(1,t*4))*(1-.30*t*t)
            for e in(-1,0,1):
                u=(e+1)/2;u=1-u if flip else u;VV.append(q+side*w_*e-o_*(.05*wd/.2*abs(e))+o_*.012*lay);hdw.append(1-sm(chin[1]+.1,nk[1]-1.2,q[1])*.85);
        for i in range(n_-1):
            for e in(0,1):
                a_=off+i*3+e;FF.append([a_,a_+1,a_+4,a_+3]);g=lambda e_,i_:((lane+.02+.96*((1-e_/2) if flip else e_/2))/3,1-i_/(n_-1)*.995);UU.append([g(e,i),g(e+1,i),g(e+1,i+1),g(e,i+1)])
    back=nk[1]-1.75
    for lay,n_ in((0,30),(1,26),(2,20)):
        for sd in(-1,1):
            for k in range(n_):
                f=(k+r.rand()*.7)/n_;alpha=(27+3*lay)+f*(178-27-3*lay);beta=2+88*f**.9+r.randn()*2;end=back+r.rand()*.35+(1-f)*.35;lock(alpha,beta,sd,lay,.24-.02*lay,end,-.075)
    for sd in(-1,1):          # two soft locks that frame the face and rest on the collar bone
        for k in range(5):lock(24+k*3,-14+k*3+r.randn()*2,sd,2.4+.2*k,.17,nk[1]-.85-.2*r.rand(),.05)
    for sd in(-1,1):          # curtain locks that fall over the corners of the forehead and stop around the jaw
        for k in range(7):q_l=k/6;lock(30+k*3.5,-26+q_l*20+r.randn(),sd,2.2+.25*r.rand(),.15,chin[1]+.15-.9*q_l+r.rand()*.2,-.05,sweep=(1.30+.05*q_l,.62+.35*q_l+.05*r.randn(),1.75-.45*q_l))
    for sd in(-1,1):          # fine loose hair along the hairline, so it does not end like a cap
        for k in range(16):lock(17+k*2.2+r.rand()*2,-6+k*4+r.randn()*4,sd,.4+r.rand()*.8,.05+.05*r.rand(),nk[1]-.3-1.2*r.rand(),-.03)
    hdw_=np.array(hdw,float);W_={'head':hdw_,'spine01':1-hdw_};make_mesh('hair_c',np.array(VV),FF,UU,W_,arm,st)
hm=hs.copy()
if c['hair']=='fade':     # clipped sides, short curls standing up on top
    st=material('hairc',image('hairc',curltex(),out),rough=.5,alpha='MASK',double=True);q_=(V[:,1]-ey[1])/hh;z_=-(V[:,2]-ey[2])/hh;topm=hm*sm(.42,.78,q_+.06*z_)
    shells('hair',hm*np.clip(.28+topm,0,1),.085,6,30000,3,lean=(0,.1,.2));curls(np.clip(topm*1.25,0,1),1900)
if c['hair']=='crop':shells('hair',hm,.13,7,26000,3,lean=(0,.1,.35))
if c['hair']=='thin':shells('hair',hm*np.where((V[:,1]-ey[1])/hh>.78,.35,1),.13,5,13000,4,lean=(0,0,-.3))
if c['hair'] in('mop','bob'):
    st=material('hairc',image('hairc',locktex() if c['hair']=='bob' else strands(),out),rough=.5,alpha='MASK',double=True);shells('hair',hm,.12 if c['hair']=='mop' else .05,4,24000,5)
    if c['hair']=='mop':cards('hair_c',hm,1000,lambda p:.7+.45*(p[2]>ey[2]-.6*hh),5,.11,6,1.5,.40,.22,tex=st,style=lambda p,n,r:[.35*np.sign(p[0]-ey[0]-.3),.1,.35])
    else:long_hair()
bmv=beardmask(V)*(lips<.35)*(ear<.02)*sm(1.0,.8,np.abs(V[:,0]-ey[0])/ .95)*(V[:,2]>ey[2]-1.9*hh)*hw
if c['beard']>0 and c['beard_style'] not in('goatee','light') and bmv.max()>.3:shells('beard',np.clip(bmv/c['beard'],0,1)*(1 if c['beard_style']!='goatee' else np.clip((beardmask(V)-.30)*4,0,1)),{'mustache':.10,'bigmustache':.17,'goatee':.03,'full':.09,'stubble':.02}[c['beard_style']],4,20000,8,th=.30,lean=(0,-.6,0))
# ---------- glasses
if c.get('glasses'):
    gb=material('lens',color=(.02,.07,.26,1),rough=.06,metal=.55,double=True);fr=material('frame',color=(.02,.02,.025,1),rough=.35)
    zf=max(eL[2],eR[2])+.62;VV=[];FF=[]
    nx,ny=25,9;wd=.90;hgt=.30
    for j in range(ny):
        for i in range(nx):
            s=i/(nx-1)*2-1;t=j/(ny-1)*2-1;edge=(1-abs(s)**7);yy=t*hgt*(edge**.35)
            if t<0:yy*=1-.65*math.exp(-(s/.13)**2)
            VV.append([ey[0]+s*wd,ey[1]+.03+yy,zf-.60*abs(s)**2.6-.03*t])
    for j in range(ny-1):
        for i in range(nx-1):a=j*nx+i;FF.append([a,a+1,a+nx+1,a+nx])
    hwt=lambda n:{'head':np.ones(n)};o=make_mesh('lens',np.array(VV),FF,None,hwt(len(VV)),None,gb);md=o.modifiers.new('s','SOLIDIFY');md.thickness=.0025;bpy.context.view_layer.objects.active=o;bpy.ops.object.modifier_apply(modifier='s');bind(o,arm)
    VV=[];FF=[]
    def tube(pts,r):
        off=len(VV)
        for k,p in enumerate(pts):
            for a in range(6):VV.append([p[0],p[1]+r*math.sin(a*math.pi/3)*1.8,p[2]] if abs(pts[0][2]-pts[-1][2])<.3 else [p[0]+r*math.cos(a*math.pi/3),p[1]+r*1.8*math.sin(a*math.pi/3),p[2]])
        for k in range(len(pts)-1):
            for a in range(6):FF.append([off+k*6+a,off+k*6+(a+1)%6,off+k*6+6+(a+1)%6,off+k*6+6+a])
    for sg in(-1,1):tube([[ey[0]+sg*wd*.985,ey[1]+.10,zf-.58],[ey[0]+sg*(wd-.02),ey[1]+.10,zf-1.2],[ey[0]+sg*(wd-.06),ey[1]+.06,zf-1.75],[ey[0]+sg*(wd-.08),ey[1]-.15,zf-2.05]],.028)
    make_mesh('frame',np.array(VV),FF,None,hwt(len(VV)),arm,fr)
if c.get('scarf'):
    VV=[];FF=[];nn,mm=36,8;cn=nk+np.array([0,-.12,.05])
    for i in range(nn):
        a=2*math.pi*i/nn;rr=.72+.10*math.sin(3*a);ct=cn+np.array([math.sin(a)*rr*1.05,.10*math.cos(a)*-1.2-.02,math.cos(a)*rr*.95])
        for j in range(mm):b=2*math.pi*j/mm;rw=.17+.03*math.sin(a*5+j);VV.append(ct+np.array([math.sin(a)*math.cos(b)*rw,math.sin(b)*rw*1.15,math.cos(a)*math.cos(b)*rw]))
    for i in range(nn):
        for j in range(mm):FF.append([i*mm+j,((i+1)%nn)*mm+j,((i+1)%nn)*mm+(j+1)%mm,i*mm+(j+1)%mm])
    make_mesh('scarf',np.array(VV),FF,None,{'spine01':np.ones(len(VV))},arm,material('scarf',color=(.55,.10,.07,1),rough=.95))
if c.get('jewel'):     # small hoops, a fine chain and a bindi
    gm=material('gold',color=(.83,.55,.18,1),rough=.25,metal=1.);VV=[];FF=[];W1=[]
    def torus(cen,R1,r1,ax1,ax2,k,nn=20,mm=6):
        off=len(VV);ax3=np.cross(ax1,ax2)
        for i in range(nn):
            a=2*math.pi*i/nn;d_=ax1*math.cos(a)+ax2*math.sin(a)
            for j in range(mm):b=2*math.pi*j/mm;VV.append(cen+d_*(R1+r1*math.cos(b))+ax3*r1*math.sin(b));W1.append(k)
        for i in range(nn):
            for j in range(mm):FF.append([off+i*mm+j,off+((i+1)%nn)*mm+j,off+((i+1)%nn)*mm+(j+1)%mm,off+i*mm+(j+1)%mm])
    for sd,mr in(('l',1),('r',-1)):
        i,d=target(f'ears/{sd}-ear-lobe-incr');k_=np.linalg.norm(d,axis=1);lb=V[i[k_>k_.max()*.6]];lo=lb[np.argmin(lb[:,1])];torus(lo+np.array([mr*.02,-.17,0]),.17,.012,np.array([0,1.,0]),np.array([0,0,1.]),0)
    make_mesh('jewel',np.array(VV),FF,None,{'head':np.ones(len(VV))},arm,gm)
    bz=max(v[2] for v in V[:13380] if abs(v[0]-ey[0])<.06 and abs(v[1]-ey[1]-.42)<.08);VV=[[ey[0],ey[1]+.42,bz+.012]]+[[ey[0]+.026*math.cos(a),ey[1]+.42+.026*math.sin(a),bz+.004] for a in np.linspace(0,2*math.pi,12,endpoint=False)];make_mesh('bindi',np.array(VV),[[0,1+i,1+(i+1)%12] for i in range(12)],None,{'head':np.ones(13)},arm,material('bindi',color=(.05,.005,.01,1),rough=.5))
for o in bpy.data.objects:
    if o.type=='MESH':print(o.name,len(o.data.polygons))
bpy.ops.export_scene.gltf(filepath=f'{A.out}/{A.who}.glb',export_format='GLB',export_animations=False,export_morph=True,export_morph_normal=False,export_skins=True,export_yup=True,export_image_format='AUTO',export_all_influences=False)
json.dump({b:[list(map(float,J[b][0]/10)),list(map(float,J[b][1]/10))] for b in KEEP},open(f'{A.out}/{A.who}.json','w'))
bpy.ops.wm.save_as_mainfile(filepath=f'{A.out}/{A.who}.blend')
