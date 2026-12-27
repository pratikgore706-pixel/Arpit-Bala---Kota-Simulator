"""Character builder: MakeHuman CC0 base mesh + own clothes, hair, textures -> GLB (runs in Blender's python)."""
import bpy,bmesh,json,math,os,sys,random
import numpy as np
from mathutils import Vector,Matrix
MH='/tmp/a/mh/makehuman/data/'
def load_base():
    V=[];VT=[];F=[];FT=[];G=[];g=None
    for l in open(MH+'3dobjs/base.obj'):
        if l.startswith('v '):V.append([float(x) for x in l.split()[1:4]])
        elif l.startswith('vt '):VT.append([float(x) for x in l.split()[1:3]])
        elif l.startswith('g '):g=l.split()[1]
        elif l.startswith('f '):
            t=[x.split('/') for x in l.split()[1:]]
            F.append([int(x[0])-1 for x in t]);FT.append([int(x[1])-1 for x in t]);G.append(g)
    return np.array(V),np.array(VT),F,FT,np.array(G)
_tc={}
def target(path):
    if path not in _tc:
        I=[];D=[]
        for l in open(MH+'targets/'+path+'.target'):
            if l[0]=='#' or not l.strip():continue
            a=l.split();I.append(int(a[0]));D.append([float(x) for x in a[1:4]])
        _tc[path]=(np.array(I,int),np.array(D).reshape(-1,3))
    return _tc[path]
def shape(V,mods):
    V=V.copy()
    for p,w in mods.items():
        ps=[p]
        if p.startswith('*'):ps=[p[1:].replace('@','l-'),p[1:].replace('@','r-')]
        for q in ps:
            i,d=target(q);V[i]+=d*w
    return V
def macro(sex='male',age='young',weight=0.3,muscle=0.0,race=(.5,.2,.3),height=0.0):
    m={}
    for r,w in zip(('caucasian','asian','african'),race):m[f'macrodetails/{r}-{sex}-{age}']=w
    wn='maxweight' if weight>0 else 'minweight';w=abs(weight)
    mn='maxmuscle' if muscle>0 else 'minmuscle';u=abs(muscle)
    def add(k,x):
        if x>1e-4:m[k]=m.get(k,0)+x
    b=f'macrodetails/universal-{sex}-{age}-'
    add(b+'averagemuscle-averageweight',(1-w)*(1-u));add(b+f'averagemuscle-{wn}',w*(1-u))
    add(b+f'{mn}-averageweight',(1-w)*u);add(b+f'{mn}-{wn}',w*u)
    if height:add(f'macrodetails/height/{sex}-{age}-averagemuscle-averageweight-'+('maxheight' if height>0 else 'minheight'),abs(height))
    return m
KEEP=['root','spine05','spine04','spine03','spine02','spine01','neck01','head','jaw','eye.L','eye.R']
for s in 'LR':KEEP+=[b+'.'+s for b in('clavicle','shoulder01','upperarm01','lowerarm01','lowerarm02','wrist','finger1-1','finger1-2','finger1-3','finger2-1','finger2-2','finger2-3','finger3-1','finger3-2','finger3-3','finger4-1','finger4-2','finger4-3','upperleg01','lowerleg01','foot','toe1-1')]
def rig():
    sk=json.load(open(MH+'rigs/default.mhskel'));W=json.load(open(MH+'rigs/default_weights.mhw'))['weights']
    par={b:d['parent'] for b,d in sk['bones'].items()}
    def up(b):
        s=b[-2:] if b[-2:] in('.L','.R') else ''
        if b.startswith('finger5-'):return 'finger4-'+b[8]+s
        if b.startswith('toe'):return 'toe1-1'+s
        while b not in KEEP:b=par[b]
        return b
    M={b:np.zeros(19158) for b in KEEP}
    for b,l in W.items():
        a=M[up(b)]
        for i,w in l:a[i]+=w
    P={}
    for b in KEEP:
        p=par[b]
        while p and p not in KEEP:p=par[p]
        P[b]=p
    return sk,M,P
def joints(sk,V):
    J={}
    for b in KEEP:
        d=sk['bones'][b];J[b]=(V[sk['joints'][d['head']]].mean(0),V[sk['joints'][d['tail']]].mean(0))
    return J
def B(p):return Vector((p[0]*.1,-p[2]*.1,p[1]*.1))   # MH dm, y-up -> Blender m, z-up
def make_arm(J,P,name):
    a=bpy.data.armatures.new(name);o=bpy.data.objects.new(name,a);bpy.context.scene.collection.objects.link(o)
    bpy.context.view_layer.objects.active=o;bpy.ops.object.mode_set(mode='EDIT')
    for b in KEEP:
        e=a.edit_bones.new(b.replace('.','_'));h,t=J[b];e.head=B(h)
        e.tail=e.head+Vector((0,0,.06))   # identity-like rest frames: easy procedural posing
        e.roll=0
    for b in KEEP:
        if P[b]:a.edit_bones[b.replace('.','_')].parent=a.edit_bones[P[b].replace('.','_')]
    bpy.ops.object.mode_set(mode='OBJECT');return o
def make_mesh(name,V,F,UV=None,W=None,arm=None,mat=None,smooth=True):
    """V in MH space"""
    me=bpy.data.meshes.new(name);me.from_pydata([B(p) for p in V],[],F)
    if UV is not None:
        l=me.uv_layers.new(name='UVMap');k=0;d=l.data
        for f in UV:
            for t in f:d[k].uv=t;k+=1
    o=bpy.data.objects.new(name,me);bpy.context.scene.collection.objects.link(o)
    if W is not None:setw(o,W)
    if mat:me.materials.append(mat)
    if smooth:me.polygons.foreach_set('use_smooth',[True]*len(me.polygons))
    if arm:bind(o,arm)
    return o
def setw(o,W):
    for b,a in W.items():
        ix=np.nonzero(a>1e-3)[0]
        if len(ix)==0:continue
        g=o.vertex_groups.new(name=b.replace('.','_'))
        for i in ix:g.add([int(i)],float(a[i]),'REPLACE')
def bind(o,arm):
    m=o.modifiers.new('Armature','ARMATURE');m.object=arm;o.parent=arm
def sub(M,ids):return {b:a[ids] for b,a in M.items()}
def raster(UVt,A,size):
    """UVt: (n,3,2) tri uvs, A:(n,3,k) attributes -> image (size,size,k), mask"""
    k=A.shape[2];img=np.zeros((size,size,k),np.float32);mask=np.zeros((size,size),bool)
    P=UVt*[size,size];P=P.copy();P[...,1]=size-P[...,1]
    for t in range(len(P)):
        p=P[t];x0,y0=np.floor(p.min(0)).astype(int);x1,y1=np.ceil(p.max(0)).astype(int)
        x0=max(x0,0);y0=max(y0,0);x1=min(x1,size-1);y1=min(y1,size-1)
        if x1<x0 or y1<y0:continue
        X,Y=np.meshgrid(np.arange(x0,x1+1)+.5,np.arange(y0,y1+1)+.5)
        a,b,c=p;d=(b[1]-c[1])*(a[0]-c[0])+(c[0]-b[0])*(a[1]-c[1])
        if abs(d)<1e-9:continue
        u=((b[1]-c[1])*(X-c[0])+(c[0]-b[0])*(Y-c[1]))/d;v=((c[1]-a[1])*(X-c[0])+(a[0]-c[0])*(Y-c[1]))/d;w=1-u-v
        m=(u>=-.02)&(v>=-.02)&(w>=-.02)
        if not m.any():continue
        q=u[m][:,None]*A[t,0]+v[m][:,None]*A[t,1]+w[m][:,None]*A[t,2]
        yy=Y[m].astype(int);xx=X[m].astype(int);img[yy,xx]=q;mask[yy,xx]=True
    return img,mask
def dilate(img,mask,n=8):
    img=img.copy();mask=mask.copy()
    for _ in range(n):
        for dy,dx in((0,1),(0,-1),(1,0),(-1,0)):
            m2=np.roll(mask,(dy,dx),(0,1));i2=np.roll(img,(dy,dx),(0,1));f=m2&~mask;img[f]=i2[f];mask|=f
    return img
_perm=np.random.RandomState(3).rand(64,64,64).astype(np.float32)
def noise(p,s):
    """value noise at Nx3 points"""
    q=p*s;i=np.floor(q).astype(int);f=q-i;f=f*f*(3-2*f);r=0
    for a in(0,1):
        for b in(0,1):
            for c in(0,1):
                r=r+_perm[(i[...,0]+a)%64,(i[...,1]+b)%64,(i[...,2]+c)%64]*np.where(a,f[...,0],1-f[...,0])*np.where(b,f[...,1],1-f[...,1])*np.where(c,f[...,2],1-f[...,2])
    return r
def fbm(p,s,o=4):
    r=0;a=.5
    for k in range(o):r=r+a*noise(p+k*7.3,s*2**k);a*=.5
    return r/(1-.5**o)
def sm(a,b,x):
    t=np.clip((x-a)/(b-a),0,1);return t*t*(3-2*t)
def image(name,arr,out,q=88):
    from PIL import Image
    a=np.clip(arr*255,0,255).astype(np.uint8);p=f'{out}/{name}.png';Image.fromarray(a).save(p)
    im=bpy.data.images.load(p);im.name=name;return im
def material(name,img=None,nor=None,color=(1,1,1,1),rough=.6,metal=0,alpha=None,double=False,orm=None):
    m=bpy.data.materials.new(name);m.use_nodes=True;nt=m.node_tree;b=nt.nodes['Principled BSDF']
    b.inputs['Roughness'].default_value=rough;b.inputs['Metallic'].default_value=metal;b.inputs['Base Color'].default_value=color
    if img:
        t=nt.nodes.new('ShaderNodeTexImage');t.image=img;nt.links.new(t.outputs[0],b.inputs['Base Color'])
        if alpha=='MASK':
            mt=nt.nodes.new('ShaderNodeMath');mt.operation='GREATER_THAN';mt.inputs[1].default_value=.5
            nt.links.new(t.outputs[1],mt.inputs[0]);nt.links.new(mt.outputs[0],b.inputs['Alpha'])
        elif alpha=='BLEND':nt.links.new(t.outputs[1],b.inputs['Alpha'])
    if nor:
        nor.colorspace_settings.name='Non-Color';t=nt.nodes.new('ShaderNodeTexImage');t.image=nor;n=nt.nodes.new('ShaderNodeNormalMap')
        nt.links.new(t.outputs[0],n.inputs[1]);nt.links.new(n.outputs[0],b.inputs['Normal'])
    m.use_backface_culling=not double;return m
