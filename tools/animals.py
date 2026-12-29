"""Models the cows, the dogs and the bodies of the vehicles as smooth solids and writes them to public/data/models.bin.
Metres, y up, facing +z. Dark parts (horns, hoofs, eyes, ropes) are solids of their own, with a k at the end of the name."""
import sys
from solids import *
off=lambda s,d:S(lambda p:s(p-A(d,float)))
win=lambda v,a,b,w:np.clip((v-a)/w,0,1)*np.clip((b-v)/w,0,1)      # 1 between a and b, 0 outside
# ---------------------------------------------------------------- zebu cow
def cowhead():                                                    # with the neck end at (0,1.3,1.02)
    h=cap((0,1.36,1.06),(0,1.14,1.355),.102,.07).mix(ell((0,1.385,1.05),(.1,.1,.105)),.05).mix(ell((0,1.118,1.385),(.078,.066,.062)),.04).mix(mirror(ell((.052,1.25,1.11),(.05,.105,.095))),.05).mix(mirror(ell((.082,1.365,1.16),(.026,.02,.04))),.03)
    h=h.cut(mirror(ell((.04,1.14,1.44),(.017,.012,.014))),.008).cut(S(lambda p:np.maximum(np.abs(p[...,1]-1.082+.25*(p[...,2]-1.4))-.003,-(p[...,2]-1.32))),.008)
    ear=mirror(ell((.2,1.335,.985),(.125,.022,.052),[('z',-.42),('x',.5)])).cut(mirror(ell((.215,1.33,1.03),(.1,.016,.03),[('z',-.42),('x',.5)])),.012)
    horn=mirror(chain([(.062,1.45,1.0),(.12,1.54,.965),(.152,1.65,.97),(.135,1.755,1.015)],[.028,.022,.015,.006],.02));eye=mirror(ell((.088,1.318,1.168),(.014,.021,.028)))
    return h.mix(ear,.02),horn|eye
def cow():
    b=ell((0,1.0,-.08),(.27,.30,.72)).mix(ell((0,.88,-.14),(.275,.27,.5)),.12).mix(ell((0,1.02,.42),(.215,.33,.29)),.14).mix(ell((0,1.08,-.62),(.245,.22,.32)),.12).mix(ell((0,1.37,.34),(.08,.15,.18)),.09).mix(cap((0,1.29,.1),(0,1.275,-.72),.04),.09).mix(mirror(ell((.185,1.2,-.5),(.07,.06,.13))),.1).mix(mirror(ell((.1,1.14,-.9),(.045,.045,.045))),.07)
    b=b.bump(lambda p:.0045*np.cos(p[...,2]*46+p[...,1]*6)*win(p[...,2],-.42,.26,.12)*win(p[...,1],.78,1.2,.1))                    # ribs
    neck=chain([(0,1.1,.52),(0,1.2,.82),(0,1.33,1.03)],[.225,.155,.108],.12);dew=ell((0,.95,.7),(.028,.36,.15),[('x',.72)]).bump(lambda p:-.007*np.cos(p[...,1]*38+p[...,2]*20));h,k=cowhead()
    b=b.mix(neck,.12).mix(dew,.07).mix(h,.05);hoof=None
    for s,dz in((1,.03),(-1,-.05)):
        f=chain([(s*.12,.96,.43),(s*.137,.64,.42+dz*.5),(s*.135,.5,.435+dz),(s*.134,.2,.415+dz),(s*.136,.09,.43+dz)],[.115,.062,.055,.034,.045],.035);b=b.mix(f,.06);q=ell((s*.136,.03,.455+dz),(.05,.05,.072))
        d=dz*2.4;g=chain([(s*.14,1.02,-.66),(s*.158,.76,-.58+d*.4),(s*.148,.53,-.79+d*.8),(s*.143,.2,-.755+d),(s*.145,.09,-.735+d)],[.185,.105,.052,.035,.046],.045);b=b.mix(g,.07);q=q|ell((s*.145,.03,-.71+d),(.05,.05,.072));hoof=q if hoof is None else hoof|q
    hoof=hoof&S(lambda p:-p[...,1]);cleft=mirror(boxs((.14,.03,0),(.004,.05,2),.001));hoof=hoof-cleft
    ud=ell((0,.66,-.4),(.105,.085,.13));t=None
    for x in(-.045,.045):
        for z in(-.45,-.34):ud=ud.mix(cap((x,.6,z),(x*1.05,.545,z),.014,.011),.015)
    b=b.mix(ud,.04);tail=chain([(0,1.2,-.93),(.01,1.02,-1.03),(.03,.66,-1.02),(.035,.46,-1.0)],[.034,.024,.017,.015],.02);b=b.mix(tail,.03);tuft=ell((.035,.35,-1.0),(.034,.14,.032)).bump(lambda p:-.006*np.cos(ang(p-A((.035,0,-1.0)))*7+p[...,1]*30))
    rope=(S(lambda p:np.abs(neck.mix(dew,.05)(p)-.006)-.011)&S(lambda p:np.abs((p[...,1]-1.2)*.42+(p[...,2]-.82)*.91)-.011))
    return b,k|hoof|tuft|rope
def cowl():                                                       # chewing the cud in the middle of the road
    b=ell((0,.45,-.1),(.32,.33,.72),[('z',.1)]).mix(ell((-.03,.36,-.15),(.37,.28,.52)),.14).mix(ell((0,.5,.42),(.235,.33,.29)),.14).mix(ell((.03,.52,-.62),(.28,.25,.33)),.12).mix(ell((0,.85,.33),(.08,.14,.18)),.09).mix(cap((0,.77,.1),(.02,.74,-.74),.04),.09).mix(ell((.19,.68,-.5),(.07,.06,.13)),.1).mix(ell((-.165,.68,-.52),(.07,.06,.13)),.1)
    b=b.bump(lambda p:.004*np.cos(p[...,2]*46+p[...,1]*6)*win(p[...,2],-.42,.26,.12)*win(p[...,1],.3,.68,.1));neck=chain([(0,.6,.5),(.03,.73,.79),(.05,.87,1.0)],[.225,.155,.108],.12);dew=ell((.02,.47,.67),(.03,.33,.15),[('x',.72)]).bump(lambda p:-.007*np.cos(p[...,1]*38+p[...,2]*20));h,k=cowhead();d=(.05,-.46,-.03);h=off(h,d);k=off(k,d)
    b=b.mix(neck,.12).mix(dew,.07).mix(h,.05)
    b=b.mix(chain([(.16,.42,.42),(.215,.1,.66),(.2,.075,.38),(.2,.06,.28)],[.115,.062,.045,.045],.04),.05).mix(chain([(-.16,.42,.42),(-.2,.12,.58),(-.185,.06,.86),(-.185,.05,.95)],[.115,.06,.036,.045],.04),.05)
    b=b.mix(ell((.31,.29,-.5),(.15,.25,.3)),.08).mix(chain([(.36,.2,-.72),(.45,.08,-.62),(.47,.06,-.3),(.47,.05,-.2)],[.12,.055,.036,.045],.04),.05).mix(ell((-.33,.26,-.5),(.13,.24,.27)),.08).mix(chain([(-.36,.12,-.45),(-.42,.06,-.2),(-.42,.05,-.1)],[.09,.038,.044],.04),.04)
    hoof=ell((.2,.06,.22),(.045,.042,.065))|ell((-.185,.048,1.0),(.046,.045,.07))|ell((.47,.048,-.15),(.045,.045,.07))|ell((-.42,.046,-.05),(.045,.045,.07))
    tail=chain([(0,.68,-.94),(.1,.35,-1.04),(.3,.06,-.98),(.42,.035,-.86)],[.034,.025,.02,.016],.03);b=b.mix(tail,.03);tuft=ell((.5,.035,-.79),(.1,.03,.05),[('y',.7)]);rope=(S(lambda p:np.abs(neck.mix(dew,.05)(p)-.006)-.011)&S(lambda p:np.abs((p[...,1]-.74)*.42+(p[...,2]-.8)*.91)-.011))
    return (b&S(lambda p:-p[...,1])),(k|hoof|tuft|rope)&S(lambda p:-p[...,1])
# ---------------------------------------------------------------- street dog, thin and with a curled tail; the legs are apart so that it can run
def doghead():                                                    # neck end at (0,.6,.31)
    h=ell((0,.655,.36),(.052,.05,.066)).mix(cap((0,.645,.4),(0,.622,.485),.033,.02),.025).mix(mirror(ell((.024,.632,.385),(.022,.028,.04))),.02).cut(S(lambda p:np.maximum(np.abs(p[...,1]-.612+.12*(p[...,2]-.45))-.0015,-(p[...,2]-.42))),.004)
    ear=mirror(ell((.036,.722,.335),(.021,.05,.011),[('z',-.2),('x',-.12)])).cut(mirror(ell((.037,.722,.346),(.013,.038,.006),[('z',-.2),('x',-.12)])),.006)
    return h.mix(ear,.012),ell((0,.632,.5),(.013,.011,.011))|mirror(ell((.029,.668,.413),(.008,.009,.008)))
def dog():
    b=ell((0,.43,.13),(.08,.125,.15)).mix(ell((0,.46,-.08),(.066,.078,.2)),.05).mix(ell((0,.47,-.23),(.07,.088,.1)),.05).mix(chain([(0,.49,.2),(0,.59,.31)],[.072,.05],.04),.05).mix(cap((0,.53,.12),(0,.535,-.24),.03),.05)
    b=b.bump(lambda p:.002*np.cos(p[...,2]*95)*win(p[...,2],-.1,.14,.05)*win(p[...,1],.36,.5,.04)).mix(mirror(ell((.05,.41,.15),(.036,.09,.06))),.03).mix(mirror(ell((.047,.43,-.235),(.036,.09,.075))),.03)
    h,k=doghead();tail=chain([(0,.53,-.3),(0,.6,-.385),(.012,.685,-.385),(.022,.71,-.315),(.02,.67,-.275)],[.021,.02,.019,.015,.009],.02);return b.mix(h,.025).mix(tail,.02),k
def dogf():return chain([(0,0,0),(0,-.17,-.012),(0,-.33,.005)],[.034,.02,.0135],.02).mix(ell((0,-.383,.02),(.02,.017,.032)),.012)&S(lambda p:-(p[...,1]+.4))       # pivot at the shoulder, .4 above the ground
def dogh():return chain([(0,0,0),(0,-.13,.045),(0,-.23,-.062),(0,-.35,-.03)],[.05,.032,.0175,.013],.02).mix(ell((0,-.383,-.012),(.02,.017,.032)),.012)&S(lambda p:-(p[...,1]+.4))
def dogs():                                                       # asleep, curled up with the nose at the tail
    t=np.radians([-125,-90,-50,-10,30,70,100]);pts=[(.155*np.sin(a)-.02,.075+.012*np.cos(a),-.155*np.cos(a)) for a in t];b=chain(pts[::-1],[.045,.062,.075,.076,.07,.074,.07],.05).mix(ell((pts[1][0],.085,pts[1][2]),(.085,.082,.075)),.04)
    r=[('y',2.75),('z',-.12),('x',.22)];M=mat(r);h,k=doghead();T=A((0,.62,.33));C=A((.1,.075,.135));f=lambda q:S(lambda p:q((p-C)@M+T));b=b.mix(f(h),.035)
    b=b.mix(chain([(-.13,.05,-.12),(-.02,.035,-.03),(.07,.028,.02),(.12,.022,.03)],[.045,.03,.017,.014],.03),.03).mix(chain([(-.1,.045,.1),(0,.022,.02),(.06,.018,.055)],[.03,.018,.015],.02),.02).mix(chain([(-.1,.06,-.2),(.04,.03,-.25),(.16,.022,-.15),(.2,.02,.0),(.17,.02,.08)],[.024,.021,.02,.017,.01],.02),.02)
    return b&S(lambda p:-p[...,1]),f(k)
# ---------------------------------------------------------------- pressed steel of the scooter
X_,Y_,Z_=(lambda p:p[...,0]),(lambda p:p[...,1]),(lambda p:p[...,2])
cylx=lambda y,z,R,w:S(lambda p:np.maximum(np.hypot(p[...,1]-y,p[...,2]-z)-R,np.abs(p[...,0])-w))             # wheel shaped, axis along x
cylz=lambda x,y,z0,z1,R:S(lambda p:np.maximum(np.hypot(p[...,0]-x,p[...,1]-y)-R,np.maximum(z0-p[...,2],p[...,2]-z1)))
def scooter():
    r=boxs((0,.655,-.5),(.115,.105,.42),.08).mix(ell((0,.63,-.84),(.13,.15,.16)),.08).mix(boxs((0,.5,-.16),(.12,.16,.06),.05,[('x',-.18)]),.08)
    cowl=mirror(ell((.165,.5,-.62),(.125,.17,.335),[('x',.05)]).mix(ell((.15,.55,-.42),(.1,.13,.2)),.06));r=r.mix(cowl,.035).cut(cylx(.23,-.62,.268,.105),.015)
    groove=mirror(S(lambda p:np.abs(ell((.165,.5,-.62),(.145,.2,.37),[('x',.05)])(p))-.0025));r=r.cut(groove&S(lambda p:-(np.abs(X_(p))-.1)),.006)
    floor=boxs((0,.335,.17),(.165,.022,.34),.02).mix(boxs((0,.4,-.12),(.13,.09,.03),.03,[('x',-.25)]),.05)
    zs=lambda p:.575-.17*(Y_(p)-.33)/.62-.95*X_(p)**2+.05*np.clip((.5-Y_(p))/.17,0,1)**2
    w=lambda y:np.interp(y,[.3,.4,.55,.75,.9,.985,1.02],[.16,.2,.262,.292,.262,.17,.09])
    sh=S(lambda p:np.maximum(np.maximum(np.abs(Z_(p)-zs(p))*.95-.011,(np.abs(X_(p))-w(Y_(p)))*.85),np.maximum(.315-Y_(p),Y_(p)-1.0)));rim=S(lambda p:np.hypot((np.abs(X_(p))-w(Y_(p)))*.85,Z_(p)-zs(p))-.0125)&S(lambda p:np.maximum(.33-Y_(p),Y_(p)-.985))
    sh=sh|rim;col=chain([(0,.4,.66),(0,.72,.585),(0,1.0,.49)],[.062,.058,.05],.03).mix(ell((0,.79,.61),(.07,.1,.04)),.03);sh=sh.mix(col,.035)
    fend=(ell((0,.3,.67),(.088,.25,.33),[('x',.12)]).cut(cylx(.23,.64,.262,.064),.012)&S(lambda p:.245+.12*np.clip(Z_(p)-.6,0,1)-Y_(p))).mix(ell((0,.5,.72),(.018,.03,.16),[('x',.3)]),.03)
    head=ell((0,1.045,.475),(.135,.072,.1)).mix(mirror(cap((.09,1.045,.45),(.225,1.052,.4),.05,.03)),.05).mix(cylz(0,1.035,.5,.575,.082),.03)
    return r.mix(floor,.03).mix(sh,.03)|fend|head
# ---------------------------------------------------------------- three-wheeler: steel tub with a rounded nose, and the canvas hood
def auto():
    tub=boxs((0,.63,-.6),(.62,.345,.745),.075);nose=boxs((0,.645,.66),(.6,.36,.66),.1)&S(lambda p:(np.hypot(X_(p)/.63,np.maximum(Z_(p)-.35,0)/.93)-1)*.6)&S(lambda p:((.3-Y_(p))+(Z_(p)-.72)*.62)*.82)
    out=tub.mix(nose,.05);cl=lambda f,y:S(lambda p:f(np.stack([X_(p),np.minimum(Y_(p),y),Z_(p)],-1)))
    b=out-(S(lambda p:cl(out,.8)(p)+.03)&S(lambda p:.415-Y_(p)));door=lambda z0,z1,y0:mirror(boxs((.75,y0+.5,(z0+z1)/2),(.4,.5,(z1-z0)/2),.07));b=(b-door(-.5,.09,.43))-door(.17,.68,.5)
    b=b|(boxs((0,.63,.13),(.57,.22,.018),.012));b=b.mix(ell((0,.78,1.17),(.19,.16,.12)),.05);lip=mirror(S(lambda p:np.maximum(np.abs(np.hypot(Y_(p)-.25,Z_(p)+.85)-.315)-.018,np.abs(np.abs(X_(p))-.6)-.045)))&S(lambda p:.27-Y_(p));b=(b-(S(lambda p:np.maximum(np.hypot(Y_(p)-.25,Z_(p)+.85)-.3,.4-np.abs(X_(p))))&S(lambda p:Y_(p)-.62)))|lip
    crease=S(lambda p:np.abs(Y_(p)-.6-.02*np.cos(Z_(p)*2))-.006);b=b.cut(crease&S(lambda p:-(out(p)+.008)),.008);rear=S(lambda p:np.maximum(np.abs(Y_(p)-.52)-.1,np.abs(X_(p))-.3))&S(lambda p:Z_(p)+1.3)
    for k in range(5):b=b.cut(boxs((0,.44+k*.045,-1.36),(.26,.009,.03),.006),.006)
    return b.cut(cylx(.25,1.08,.3,.1),.02)
def autof():return S(lambda p:np.maximum(np.abs(np.hypot(Y_(p)-.25,Z_(p)-1.08)-.268)-.008,np.maximum(np.abs(X_(p))-.075,.3-Y_(p)+.35*(Z_(p)-1.08))))
def autoc():
    rib=lambda p:sum(np.exp(-((Z_(p)-z)/.035)**2) for z in(-1.24,-.72,-.2,.32,.82));sag=lambda p:.012-.014*rib(p)
    roof=(boxs((0,1.3,-.21),(.615,.5,1.15),.17)&S(lambda p:(1.545-.03*np.clip((Z_(p)+.2)/1.1,-1,1)-Y_(p)))).bump(sag)-boxs((0,1.29,-.21),(.59,.475,1.12),.15);back=(boxs((0,1.3,-.21),(.615,.5,1.15),.17)&S(lambda p:Z_(p)+.93+.2*np.clip((1.45-Y_(p))/.4,0,1))&S(lambda p:.95-Y_(p))).bump(lambda p:.004*np.cos(Y_(p)*23+X_(p)*9))-boxs((0,1.29,-.2),(.592,.6,1.13),.15)
    hem=S(lambda p:np.abs(boxs((0,1.3,-.21),(.615,.5,1.15),.17)(p)+.006)-.013)&S(lambda p:np.abs(Y_(p)-1.55+.03*np.clip((Z_(p)+.2)/1.1,-1,1))-.012)&S(lambda p:-(Z_(p)+.93));return (roof|back|hem)-boxs((0,1.33,-1.36),(.3,.12,.2),.05)
# ---------------------------------------------------------------- small hatchback, cut out of its side, front and top outlines
def poly(P,u,v,r=0.):                                             # outline as (u,v) points, soft corners of radius r
    P=A(P,float)
    def f(p):
        x,y=u(p),v(p);d=np.full(x.shape,1e9);ins=np.zeros(x.shape,bool)
        for a,b in zip(P,np.roll(P,-1,0)):
            e=b-a;t=np.clip(((x-a[0])*e[0]+(y-a[1])*e[1])/(e@e),0,1);d=np.minimum(d,(x-a[0]-t*e[0])**2+(y-a[1]-t*e[1])**2);c=((a[1]>y)!=(b[1]>y));ins^=c&(x<(b[0]-a[0])*(y-a[1])/np.where(b[1]==a[1],1e-9,b[1]-a[1])+a[0])
        d=np.sqrt(d);return np.where(ins,-d,d)-r
    return S(f)
def both(k,*fs):                                                  # intersection with rounded edges
    def f(p):
        a=fs[0](p)
        for q in fs[1:]:b=q(p);h=np.clip(.5-.5*(b-a)/k,0,1);a=b+(a-b)*h+k*h*(1-h)
        return a
    return S(f)
def car():
    side=poly([(1.74,.27),(1.81,.4),(1.81,.56),(1.74,.7),(1.55,.79),(1.0,.925),(.9,.97),(-1.5,1.03),(-1.76,.98),(-1.81,.8),(-1.8,.42),(-1.74,.27)],Z_,Y_,.055);sx=lambda p:np.abs(X_(p))
    front=poly([(-1,.24),(.735,.24),(.752,.42),(.755,.62),(.735,.84),(.7,1.05),(-1,1.05)],sx,Y_,.05);top=poly([(-1,-1.84),(.6,-1.84),(.72,-1.6),(.757,-1.1),(.757,1.0),(.71,1.5),(.56,1.8),(.3,1.85),(-1,1.86)],sx,Z_,.05)
    low=both(.05,side,front,top);belt=S(lambda p:-.012*np.exp(-((Y_(p)-.735-.02*Z_(p))/.03)**2)*win(Z_(p),-1.5,1.35,.2));low=low.bump(lambda p:-belt(p)*1.)
    gs=poly([(.93,.95),(.26,1.42),(-.1,1.485),(-.6,1.5),(-1.28,1.445),(-1.66,.98)],Z_,Y_,.055);gf=poly([(-1,.9),(.7,.9),(.655,1.12),(.56,1.43),(.42,1.52),(-1,1.53)],sx,Y_,.04);cab=both(.045,gs,gf)
    arch=mirror(cylx(.3,1.18,.352,.3)|cylx(.3,-1.15,.352,.3));A2=S(lambda p:arch(p-np.stack([np.sign(X_(p))*.8,0*X_(p),0*X_(p)],-1)));lip=S(lambda p:np.minimum(*[np.abs(np.hypot(Y_(p)-.3,Z_(p)-z)-.362)-.012 for z in(1.18,-1.15)]))&S(lambda p:low(p)-.012)&S(lambda p:.2-Y_(p))
    body=low.mix(cab,.03).cut(A2,.012)|(lip&S(lambda p:.55-sx(p)))
    fw=poly([(.6,1.055),(.17,1.385),(-.35,1.42),(-.38,1.065)],Z_,Y_,.012);rw=poly([(-.47,1.066),(-.45,1.42),(-.95,1.41),(-1.2,1.3),(-1.27,1.085)],Z_,Y_,.012);sidew=S(lambda p:np.maximum(np.minimum(fw(p),rw(p)),.35-sx(p)))
    ws=S(lambda p:np.maximum(poly([(-1,1.0),(.6,1.0),(.485,1.415),(-1,1.44)],sx,Y_,.02)(p),.18-Z_(p)));bw=S(lambda p:np.maximum(poly([(-1,1.12),(.5,1.12),(.45,1.4),(-1,1.415)],sx,Y_,.02)(p),Z_(p)+1.22));wins=sidew|ws|bw
    glass=S(lambda p:cab(p)+.012)&S(lambda p:1.0-Y_(p));body=body-(wins&S(lambda p:-(cab(p)+.02)))
    skin=lambda f,o,d=.03:f&S(lambda p:body0(p)-o)&S(lambda p:-(body0(p)+d));body0=low
    lamp=skin(mirror(ell((.57,.69,1.6),(.2,.085,.4),[('y',.3),('x',.1)])),.005);tail=skin(mirror(poly([(.565,.78),(.6,1.0),(.9,1.02),(.9,.74),(.6,.72)],X_,Y_,.02)&S(lambda p:Z_(p)+1.56)),.007)
    gr=skin(poly([(-.37,.575),(.37,.575),(.4,.645),(-.4,.645)],X_,Y_,.006)&S(lambda p:1.-Z_(p)),.007)|skin(poly([(-.5,.3),(.5,.3),(.56,.41),(-.56,.41)],X_,Y_,.008)&S(lambda p:1.-Z_(p)),.007)|skin(mirror(poly([(.6,.35),(.69,.36),(.7,.46),(.63,.45)],X_,Y_,.008))&S(lambda p:1.-Z_(p)),.006)
    gb=skin(boxs((0,.335,-1.8),(.58,.045,.3),.02),.006)
    def on(P,ax,lo,hi):                                            # the points of a line, moved along one axis onto the skin
        P=np.repeat(A(P,float),1,0);a,b=np.full(len(P),lo,float),np.full(len(P),hi,float)          # inside at lo, outside at hi
        for _ in range(26):m=(a+b)/2;q=P.copy();q[:,ax]=m;i=body(q)<0;a,b=np.where(i,m,a),np.where(i,b,m)
        P[:,ax]=a;return P
    def seam(P,r=.0035):                                           # thin square rod along the points, half sunk
        n=len(P);t=np.gradient(P,axis=0);t/=ln(t)[:,None];N=np.stack([body(P+A(d)*.01)-body(P-A(d)*.01) for d in np.eye(3)],-1);N/=ln(N)[:,None];B=np.cross(t,N);v=np.concatenate([P-B*r+N*.0008,P+N*r*1.1,P+B*r+N*.0008]);f=[]
        for k in range(2):
            for i in range(n-1):a,b=k*n+i,(k+1)*n+i;f+=[(a,a+1,b),(b,a+1,b+1)]
        f=A(f);g=np.cross(v[f[:,1]]-v[f[:,0]],v[f[:,2]]-v[f[:,0]]);bad=(g*np.tile(N,(3,1))[f[:,0]]).sum(1)<0;f[bad]=f[bad][:,::-1];return v,f,np.tile(N,(3,1))
    L=[];ts=lambda a,b,n=9:np.linspace(a,b,n)
    for sg in(1,-1):
        side_=lambda yz:on([(0,y,z) for y,z in yz],0,.3*sg,.95*sg)
        L+=[side_([(y,.64-.05*max(0,.5-y)) for y in ts(.33,1.0)]),side_([(y,-.415) for y in ts(.33,1.04)]),side_([(y,-1.3+.62*max(0,.98-y)*(y>.62)+.62*.36*(y<=.62)-.9*max(0,.62-y)**1.4*-1) for y in ts(.62,1.03)]),side_([(.335,z) for z in ts(.64,-.72)]),side_([(.62-.0*k,z) for k,z in enumerate(ts(1.56,1.83,5))])]
        L+=[on([(sg*x,0,z) for x,z in[(.55,.93),(.6,1.1),(.61,1.3),(.585,1.5),(.5,1.68),(.36,1.76)]],1,.4,1.2)]
        L+=[on([(sg*x,y,0) for x,y in[(.52,1.08),(.53,1.0),(.535,.9),(.53,.8),(.5,.72),(.42,.7)]],2,-1.2,-2.0)]
    L+=[on([(x,0,1.765) for x in ts(-.36,.36,7)],1,.4,1.2),on([(x,.7,0) for x in ts(-.42,.42,7)],2,-1.2,-2.0)]
    o=0;v,f,N=[],[],[]
    for P in L:a,b,c=seam(P);v.append(a);f.append(b+o);N.append(c);o+=len(a)
    v,f,N=map(np.concatenate,(v,f,N));OUT.append(('cars',v,f,N,np.ones(len(v))));print('cars',len(v),'points',len(f),'triangles')
    return body,glass,lamp,tail,gr,gb
if __name__=='__main__':
    Q=float(sys.argv[1]) if len(sys.argv)>1 else 1
    a,k=cow();mesh('cow',a,(-.36,-.03,-1.1),(.36,1.6,1.55),.0125*Q,5200);mesh('cowk',k,(-.3,-.03,-1.1),(.3,1.8,1.3),.0085*Q,900,.2)
    a,k=cowl();mesh('cowl',a,(-.52,-.03,-1.12),(.56,1.1,1.55),.0125*Q,5000);mesh('cowlk',k,(-.52,-.03,-1.1),(.65,1.36,1.27),.0085*Q,900,.2)
    a,k=dog();mesh('dog',a,(-.13,.26,-.45),(.13,.8,.55),.0055*Q,2600);mesh('dogk',k,(-.05,.6,.38),(.05,.7,.53),.0022*Q,150,.2);mesh('dogf',dogf(),(-.06,-.42,-.06),(.06,.06,.08),.004*Q,360);mesh('dogh',dogh(),(-.07,-.42,-.12),(.07,.07,.1),.004*Q,420)
    a,k=dogs();mesh('dogs',a,(-.33,-.02,-.35),(.36,.26,.33),.0055*Q,2600);mesh('dogsk',k,(-.0,-.02,-.1),(.4,.2,.35),.0022*Q,150,.2)
    mesh('scoot',scooter(),(-.32,.2,-1.05),(.32,1.14,1.05),.008*Q,6200,.3);mesh('auto',auto(),(-.7,.24,-1.4),(.7,1.08,1.34),.0105*Q,6000,.3);mesh('autof',autof(),(-.1,.25,.76),(.1,.56,1.4),.0065*Q,500,.2);mesh('autoc',autoc(),(-.68,.9,-1.42),(.68,1.84,1.0),.0105*Q,3400,.3)
    a,g,l,t,k,kb=car();mesh('car',a,(-.86,.16,-1.92),(.86,1.6,1.94),.0135*Q,7000,.28);mesh('carg',g,(-.76,.9,-1.76),(.76,1.58,1.02),.016*Q,1400,.1);mesh('carl',l,(-.84,.55,1.15),(.84,.82,1.95),.007*Q,1500,.1);mesh('cart',t,(-.86,.66,-1.95),(.86,1.08,-1.45),.007*Q,600,.1);mesh('cark',k,(-.78,.27,1.4),(.78,.68,1.95),.006*Q,700,.1);mesh('carb',kb,(-.7,.27,-1.95),(.7,.4,-1.6),.006*Q,160,.1)
    save('public/data/models.bin')
