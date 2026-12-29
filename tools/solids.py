"""Smooth solids for statues.py and animals.py: soft shapes that melt into each other (signed distance fields), cut into triangles with marching cubes and thinned out.
File: u32 count, then per solid 8 bytes name, u32 vertices, u32 triangles, 6 f32 box, then u16 x,y,z, i8 normal x,y,z and u8 shade per vertex, u32 or u16 indices."""
import numpy as np,struct,sys
from skimage import measure
import fast_simplification as fs
A=np.array
def ln(p):return np.sqrt((p*p).sum(-1))
class S:                                                    # a solid: f(points) -> distance
    def __init__(s,f):s.f=f
    def __call__(s,p):return s.f(p)
    def __or__(s,o):return S(lambda p:np.minimum(s(p),o(p)))
    def __sub__(s,o):return S(lambda p:np.maximum(s(p),-o(p)))
    def __and__(s,o):return S(lambda p:np.maximum(s(p),o(p)))
    def mix(s,o,k):
        def f(p):a,b=s(p),o(p);h=np.clip(.5+.5*(b-a)/k,0,1);return b+(a-b)*h-k*h*(1-h)
        return S(f)
    def cut(s,o,k):
        def f(p):a,b=s(p),-o(p);h=np.clip(.5-.5*(b-a)/k,0,1);return b+(a-b)*h+k*h*(1-h)
        return S(f)
    def bump(s,g):return S(lambda p:s(p)+g(p))
def ell(c,r,rot=None):                                      # ellipsoid, rot = list of (axis,angle)
    c,r=A(c,float),A(r,float);M=mat(rot)
    def f(p):q=(p-c)@M;k0=ln(q/r);k1=ln(q/(r*r));return k0*(k0-1)/np.maximum(k1,1e-6)
    return S(f)
def mat(rot):
    M=np.eye(3)
    for ax,a in(rot or []):
        c,s=np.cos(a),np.sin(a);M=M@{'x':A([[1,0,0],[0,c,-s],[0,s,c]]),'y':A([[c,0,s],[0,1,0],[-s,0,c]]),'z':A([[c,-s,0],[s,c,0],[0,0,1]])}[ax]
    return M
def cap(a,b,r0,r1=None):                                    # limb between two points
    a,b=A(a,float),A(b,float);r1=r0 if r1 is None else r1;d=b-a;L=(d*d).sum()
    def f(p):t=np.clip(((p-a)@d)/L,0,1);return ln(p-a-t[...,None]*d)-(r0+(r1-r0)*t)
    return S(f)
def chain(pts,rs,k=.05):
    o=None
    for (a,b),(r,q) in zip(zip(pts,pts[1:]),zip(rs,rs[1:])):c=cap(a,b,r,q);o=c if o is None else o.mix(c,k)
    return o
def boxs(c,h,r=.03,rot=None):
    c,h=A(c,float),A(h,float);M=mat(rot)
    def f(p):q=np.abs((p-c)@M)-h+r;return ln(np.maximum(q,0))+np.minimum(q.max(-1),0)-r
    return S(f)
def turned(prof,c=(0,0,0),sx=1.,sz=1.):                     # lathe: list of (radius,height), softened
    P=A(prof,float);c=A(c,float)
    def f(p):
        q=p-c;r=np.hypot(q[...,0]/sx,q[...,2]/sz);y=q[...,1];R=np.interp(y,P[:,1],P[:,0]);dy=np.maximum(P[0,1]-y,y-P[-1,1]);sl=np.interp(y,P[:,1],np.gradient(P[:,0],P[:,1]));d=(r-R)/np.sqrt(1+np.clip(sl,-3,3)**2)*min(sx,sz,1);return np.where(dy>0,np.hypot(np.maximum(d,0),dy),np.maximum(d,dy))
    return S(f)
def torus(c,R,r,rot=None):
    c=A(c,float);M=mat(rot)
    def f(p):q=(p-c)@M;return np.hypot(np.hypot(q[...,0],q[...,2])-R,q[...,1])-r
    return S(f)
def mirror(s):return S(lambda p:s(np.concatenate([np.abs(p[...,:1]),p[...,1:]],-1)))
def ang(p):return np.arctan2(p[...,2],p[...,0])
OUT=[]
def mesh(name,s,lo,hi,step,tris,ao=.35):
    lo,hi=A(lo,float),A(hi,float);n=np.ceil((hi-lo)/step).astype(int)+1;ax=[lo[i]+np.arange(n[i])*step for i in range(3)];V=np.empty(n,np.float32)
    for i in range(0,n[0],24):g=np.stack(np.meshgrid(ax[0][i:i+24],ax[1],ax[2],indexing='ij'),-1);V[i:i+24]=s(g)
    v,f,_,_=measure.marching_cubes(V,0.);v=v*step+lo
    if len(f)>tris:v,f=fs.simplify(v.astype(np.float32),f.astype(np.uint32),1-tris/len(f),agg=4)
    size=(hi-lo).max()
    def put(name,v,f):
        e=step*.8;N=np.stack([s(v+A(d)*e)-s(v-A(d)*e) for d in np.eye(3)],-1);N/=np.maximum(ln(N)[:,None],1e-9);sh=np.ones(len(v))      # how much sky a point sees, from distances along the normal
        for t,w in((.012,.9),(.03,.6),(.07,.4)):h=t*size;sh-=ao*w*np.clip((h-s(v+N*h))/h,0,1)
        a,b,c=(v[f[:,i]] for i in range(3));fl=(np.cross(b-a,c-a)*(N[f[:,0]]+N[f[:,1]]+N[f[:,2]])).sum(-1)<0;f=f.copy();f[fl]=f[fl][:,::-1]
        OUT.append((name,v,f,N,np.clip(sh,.25,1)));print(name,len(v),'points',len(f),'triangles')
    put(name,v,f);put(name+'_',*fs.simplify(v.astype(np.float32),f.astype(np.uint32),.88,agg=5))   # the second one is for looking at from the other bank
def save(path):
  with open(path,'wb') as F:
    F.write(struct.pack('<I',len(OUT)))
    for n,v,f,N,sh in OUT:
        lo,hi=v.min(0),v.max(0);F.write(n.encode().ljust(8,b'\0')+struct.pack('<II6f',len(v),len(f),*lo,*hi));q=np.round((v-lo)/(hi-lo)*65535).astype('<u2');k=np.round(N*127).astype('i1');rec=np.zeros(len(v),dtype=[('p','<u2',3),('n','i1',3),('s','u1')]);rec['p'],rec['n'],rec['s']=q,k,np.round(sh*255);F.write(rec.tobytes())
        if len(rec.tobytes())%4:F.write(b'\0'*(4-len(rec.tobytes())%4))
        F.write(f.astype('<u4' if len(v)>65535 else '<u2').tobytes())
        if len(v)<=65535 and (len(f)*6)%4:F.write(b'\0\0')
