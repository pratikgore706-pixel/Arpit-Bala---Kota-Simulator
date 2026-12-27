"""Render a quick preview of a built character: python preview.py out.png file.blend [file.blend ...]"""
import bpy,sys,math
from mathutils import Vector
out=sys.argv[1];bl=sys.argv[2:]
bpy.ops.wm.read_factory_settings(use_empty=True);S=bpy.context.scene
for i,b in enumerate(bl):
    bpy.ops.import_scene.gltf(filepath=b);r=[o for o in bpy.context.selected_objects if o.type=='ARMATURE'][0]
    r.location.x+=i*.9
S.render.engine='CYCLES';S.cycles.samples=24;S.cycles.use_denoising=False;S.render.film_transparent=False
w=bpy.data.worlds.new('w');S.world=w;w.use_nodes=True;w.node_tree.nodes['Background'].inputs[0].default_value=(.25,.28,.33,1)
def light(p,e,s):
    l=bpy.data.lights.new('l','AREA');l.energy=e;l.size=s;o=bpy.data.objects.new('l',l);S.collection.objects.link(o);o.location=p;o.rotation_euler=(Vector((0,0,1.3))-Vector(p)).to_track_quat('-Z','Y').to_euler()
light((-2,-3,3),180,1.5);light((3,1,2.6),130,1)
from PIL import Image
n=len(bl);shots=[('full',(( n-1)*.45,-3.4-n*.9,1.1),((n-1)*.45,0,.9),50,700),('face',(0.0,-.85,1.62),(0,0,1.60),55,700),('side',(.62,-.55,1.66),(0,0,1.60),50,700),('back',(-.4,2.6,1.4),(0,0,1.0),40,700)]
ims=[]
for nm,p,t,l,h in shots:
    c=bpy.data.cameras.new(nm);c.lens=l;c.clip_start=.01;o=bpy.data.objects.new(nm,c);S.collection.objects.link(o);o.location=p;o.rotation_euler=(Vector(t)-Vector(p)).to_track_quat('-Z','Y').to_euler();S.camera=o
    S.render.resolution_x=620;S.render.resolution_y=h;S.render.filepath=f'/tmp/w/_{nm}.png';bpy.ops.render.render(write_still=True);ims.append(Image.open(S.render.filepath).convert('RGB'))
s=Image.new('RGB',(620*len(ims),700));[s.paste(i,(620*k,0)) for k,i in enumerate(ims)];s.save(out)
