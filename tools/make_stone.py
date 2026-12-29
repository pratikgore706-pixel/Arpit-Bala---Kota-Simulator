"""Draws the sandstone of the river palaces: public/tex/ashlar (cut blocks, 2.4 m) and public/tex/carve (four carved bands of 0.6 m, one above the other)."""
import numpy as np,math
from PIL import Image,ImageDraw,ImageFilter
from scipy import ndimage as nd
N=1024;rng=np.random.default_rng(5);OUT='public/tex/'
def noise(beta,ax=1.,ay=1.,seed=0,n=N):                                      # tileable noise, 1/f^beta, stretched by ax and ay
    r=np.random.default_rng(seed);f=np.fft.fft2(r.standard_normal((n,n)));fy,fx=np.meshgrid(np.fft.fftfreq(n)*n*ay,np.fft.fftfreq(n)*n*ax,indexing='ij');k=np.hypot(fx,fy);k[0,0]=1
    v=np.real(np.fft.ifft2(f/k**(beta/1.)));v-=v.mean();return v/v.std()
def normal(h,s):
    gx=(np.roll(h,-1,1)-np.roll(h,1,1))*.5*s;gy=(np.roll(h,-1,0)-np.roll(h,1,0))*.5*s;l=np.sqrt(gx*gx+gy*gy+1);return np.dstack([(-gx/l*.5+.5),(gy/l*.5+.5),(1/l*.5+.5)])
def save(a,n,q=82):Image.fromarray((np.clip(a,0,1)*255+.5).astype(np.uint8)).save(OUT+n+'.webp',quality=q,method=6)
# ---------------------------------------------------------------- cut blocks
row=128;h=np.zeros((N,N));tone=np.zeros((N,N,3));idm=np.zeros((N,N),int);streak=noise(1.35,.25,3.2,1);fine=noise(.35,1,1,2);mid=noise(1.0,1,1,3);wav=noise(1.8,.6,1,4);pit=noise(.8,1,1,6);chis=noise(.5,3.,.35,7);n=0
yy,xx=np.mgrid[0:N,0:N];dist=np.full((N,N),1e3)
for j in range(N//row):
    x=0;cuts=[]
    while x<N-150:
        w=int(rng.uniform(165,390));cuts.append(x);x+=w
    off=int(rng.uniform(0,300));cuts.append(N);ends=cuts
    for a,b in zip(ends,ends[1:]):
        n+=1;c=1+rng.normal(0,.058);q=rng.normal(.006,.02);t=np.array([1+q*.35,1-abs(q)*.25,1-q*1.5])*c;col=(np.arange(a,b)+off)%N;y0=j*row;k=rng.random();ph=rng.uniform(0,9)
        X=np.arange(b-a)[None,:];Y=np.arange(row)[:,None];wob=1.1*np.sin(X*.021+ph)+.8*np.sin(X*.057+ph*2);e=np.minimum(np.minimum(X-1.6-.7*np.sin(Y*.05+ph),(b-a)-1.6-X),np.minimum(Y-1.6-.4*wob,row-1.6-Y+.3*wob));dist[y0:y0+row,col]=e;tone[y0:y0+row,col]=t
        s=streak[y0:y0+row][:,col];f=fine[y0:y0+row][:,col]
        hh=(.9*s if k<.35 else .28*s)+(.55*chis[y0:y0+row][:,col] if .35<=k<.7 else 0)+.22*f+rng.normal(0,1.6)+rng.normal(0,.012)*(X-(b-a)/2)+rng.normal(0,.02)*(Y-row/2);h[y0:y0+row,col]=hh
        tone[y0:y0+row,col]*=(1+.045*np.clip(s,-2,2)*(1.2 if k<.35 else .5))[...,None]
bev=np.clip(dist/7.,0,1);joint=np.clip(1-dist/1.2,0,1);chip=np.clip((pit-1.55)*1.4,0,1)*np.clip(1-dist/26,0,1)+np.clip((pit-2.3)*1.2,0,1)
H=h*.32*np.clip(dist/5,0,1)-(1-bev*bev*(3-2*bev))*5.2-joint*3-chip*3.4
alb=np.array([.86,.825,.785])*tone*(1+.028*fine+.03*mid)[...,None]*(1+.05*np.clip(wav,-2,2))[...,None]
alb*=(1-.34*joint-.16*(1-bev)-.22*chip)[...,None];rain=np.clip(noise(1.2,2.6,.22,9)*.5,0,1);alb*=(1-.07*rain)[...,None];alb*=np.array([1,.985,.965])**np.clip(mid,0,2)[...,None]
save(alb,'ashlar');save(normal(nd.gaussian_filter(H,.6,mode='wrap'),.62),'ashlar_n',86)
# ---------------------------------------------------------------- carved bands
S=2;W,Hh=N*S,256*S
def canvas():return Image.new('L',(W,Hh),0)
def blur(im,r):
    a=np.asarray(im,float)/255;return nd.gaussian_filter(a,r*S,mode=('nearest','wrap'))
def dome(mask,r):                                                            # rounds a flat shape off like a chisel does
    a=np.asarray(mask,float)/255>.5;p=np.concatenate([a[:,-200:],a,a[:,:200]],1);d=nd.distance_transform_edt(p)[:,200:-200];t=np.clip(d/(r*S),0,1);return np.sqrt(1-(1-t)**2)
def petal(d,cx,y0,w,hh,v=255):
    p=[];
    for i in range(33):
        t=i/32;p.append((cx-w/2*math.sin(math.pi*min(1,t*1.15)**.75)*(1 if t<.98 else 0),y0-hh*t))
    d.polygon(p+[(2*cx-x,y) for x,y in p[::-1]],fill=v)
def bands(z):                                                                # string courses above and below
    y=np.arange(Hh)/S;m=np.zeros(Hh)
    for a,b in((0,16),(240,256)):m[(y>=a)&(y<b)]=1
    e=np.clip(np.minimum(np.abs(y-0),np.abs(256-y)),0,20)/20;prof=np.where(m>0,1.15-.35*np.abs(((y%16)/8)-1),0);return np.maximum(z,prof[:,None])
def lotus():
    z=np.zeros((Hh,W));n=16;w=W/n
    for k,(yb,hh,ww,lvl) in enumerate(((236,170,.98,.62),(236,122,.62,.9))):
        im=canvas();d=ImageDraw.Draw(im)
        for i in range(-1,n+1):petal(d,(i+(.5 if k==0 else 1.))*w,yb*S,w*ww,hh*S)
        a=dome(im,20 if k==0 else 14)*lvl;z=np.maximum(z,a)
    im=canvas();d=ImageDraw.Draw(im)
    for i in range(-1,n+1):
        for q in(-.25,0,.25):
            cx=(i+.5)*w;d.line([(cx,220*S),(cx+q*w*.8,95*S)],fill=255,width=3*S)
    z-=blur(im,1)*.16
    im=canvas();d=ImageDraw.Draw(im)
    for i in range(64):cx=(i+.5)*W/64;d.ellipse([cx-9*S,33*S,cx+9*S,51*S],fill=255)
    return bands(np.maximum(z,dome(im,9)*.8))
def vine():
    z=np.zeros((Hh,W));per=W/4;im=canvas();d=ImageDraw.Draw(im);f=lambda x:(128+62*math.sin(x/per*2*math.pi))*S
    pts=[(x,f(x)) for x in range(-20,W+20,4)];d.line(pts,fill=255,width=11*S,joint='curve');z=dome(im,5.5)*.62
    im=canvas();d=ImageDraw.Draw(im);im2=canvas();d2=ImageDraw.Draw(im2)
    for i in range(-1,9):
        cx=(i+.5)*per/2;s=1 if i%2==0 else -1;cy=(128-s*18)*S
        for p in range(8):
            a=p/8*2*math.pi+.2;x,y=cx+math.cos(a)*36*S,cy+math.sin(a)*36*S;d.ellipse([x-19*S,y-19*S,x+19*S,y+19*S],fill=255)
        d2.ellipse([cx-17*S,cy-17*S,cx+17*S,cy+17*S],fill=255)
        for q,(dx,dy) in enumerate(((-78,70),(78,70),(-105,-40),(105,-40))):
            X,Y=cx+dx*S,(128+s*dy)*S;a=math.atan2(dy*s,dx)+.6*(1 if q%2 else -1);L=34*S;pp=[(X+math.cos(a)*L*t-math.sin(a)*15*S*math.sin(math.pi*t),Y+math.sin(a)*L*t+math.cos(a)*15*S*math.sin(math.pi*t)) for t in np.linspace(0,1,14)];qq=[(X+math.cos(a)*L*t+math.sin(a)*15*S*math.sin(math.pi*t),Y+math.sin(a)*L*t-math.cos(a)*15*S*math.sin(math.pi*t)) for t in np.linspace(1,0,14)];d.polygon(pp+qq,fill=255)
    return bands(np.maximum(z,np.maximum(dome(im,13)*.85,dome(im2,12)*1.1)))
def jaali():
    im=canvas();d=ImageDraw.Draw(im);n=16;w=W/n;R=w*.5
    for i in range(-1,n+2):
        for j in range(-1,4):
            cx=(i+(.5 if j%2 else 0))*w;cy=j*w*.8660+40*S
            p=[(cx+R*.62*math.cos(math.pi/6+k*math.pi/3),cy+R*.62*math.sin(math.pi/6+k*math.pi/3)) for k in range(6)];d.polygon(p,fill=255)
            for k in range(6):
                a=k*math.pi/3;x,y=cx+R*1.0*math.cos(a+math.pi/6)*1.155,cy+R*1.0*math.sin(a+math.pi/6)*1.155;r=R*.2;d.polygon([(x+r*math.cos(b),y+r*math.sin(b)) for b in np.linspace(0,2*math.pi,7)],fill=255)
    hole=np.asarray(im,float)/255;hole=nd.gaussian_filter(hole,1.2*S,mode=('nearest','wrap'));y=np.arange(Hh)/S;hole*=((y>22)&(y<234))[:,None];return bands((1-hole)*.75),hole
def niches():
    im=canvas();d=ImageDraw.Draw(im);n=8;w=W/n
    for i in range(n):
        cx=(i+.5)*w;hw=w*.36;p=[]
        for k in range(41):
            u=-1+k/20;y=92-54*(.6*math.sqrt(max(0,1-u*u))+.4*(1-abs(u)))+5*abs(math.sin(u*math.pi*3.5));p.append((cx+u*hw,y*S))
        d.polygon(p+[(cx+hw,226*S),(cx-hw,226*S)],fill=255)
    m=np.asarray(im,float)/255;z=.95-blur(im,1.5)*.95;im=canvas();d=ImageDraw.Draw(im);im2=canvas();d2=ImageDraw.Draw(im2)
    for i in range(n):
        cx=(i+.5)*w;d.polygon([(cx-20*S,222*S),(cx+20*S,222*S),(cx+30*S,186*S),(cx+13*S,172*S),(cx-13*S,172*S),(cx-30*S,186*S)],fill=255);d.line([(cx,175*S),(cx,96*S)],fill=255,width=5*S)
        for q,(dx,dy) in enumerate(((0,-88),(-24,-66),(24,-66),(-30,-38),(30,-38))):d2.ellipse([cx+(dx-13)*S,(184+dy-13)*S,cx+(dx+13)*S,(184+dy+13)*S],fill=255);d.line([(cx,(176)*S),(cx+dx*S,(184+dy)*S)],fill=255,width=4*S)
    return bands(np.maximum(z,np.maximum(dome(im,9)*.6,dome(im2,10)*.75))),m
A,B=lotus(),vine();C,hole=jaali();D,nm=niches();Z=np.concatenate([A,B,C,D],0);Z=nd.zoom(Z,1/S,order=1);hole=nd.zoom(hole,1/S,order=1);Z=nd.gaussian_filter(Z,.7,mode=('nearest','wrap'))
ao=np.clip((nd.gaussian_filter(Z,9,mode=('nearest','wrap'))-Z)*1.25,0,.6);a=np.array([.86,.825,.785])*(1+.03*fine+.045*np.clip(wav,-2,2))[...,None]*(1-ao)[...,None];h2=np.zeros((N,N));h2[512:768]=hole;a*=(1-.86*h2)[...,None];a*=(.93+.14*np.clip(Z,0,1))[...,None]
save(a,'carve');n_=Z*9.5+.12*fine;save(normal(n_,.9),'carve_n',86)
Image.fromarray(np.concatenate([np.clip(np.asarray(Image.open(OUT+f+'.webp').convert('RGB')),0,255) for f in('ashlar','ashlar_n','carve','carve_n')],1)).resize((2000,500)).save('/tmp/w/stone.jpg',quality=88)
