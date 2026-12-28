"""Quick close-ups of built characters: python preview_face.py out.jpg a.glb [b.glb ...]"""
import bpy,sys,math
from mathutils import Vector
from PIL import Image
out=sys.argv[1];ims=[]
for b in sys.argv[2:]:
    bpy.ops.wm.read_factory_settings(use_empty=True);S=bpy.context.scene;bpy.ops.import_scene.gltf(filepath=b)
    h=max((o.matrix_world@v.co).z for o in bpy.data.objects if o.type=='MESH' and o.name.startswith('body') for v in o.data.vertices)-.13
    S.render.engine='CYCLES';S.cycles.samples=8;S.cycles.use_denoising=False;w=bpy.data.worlds.new('w');S.world=w;w.use_nodes=True;w.node_tree.nodes['Background'].inputs[0].default_value=(.30,.32,.36,1)
    for p,e in(((-1.4,-2,h+1),70),((1.6,.8,h+.8),60)):
        l=bpy.data.lights.new('l','AREA');l.energy=e;l.size=.8;o=bpy.data.objects.new('l',l);S.collection.objects.link(o);o.location=p;o.rotation_euler=(Vector((0,0,h))-Vector(p)).to_track_quat('-Z','Y').to_euler()
    for p,t,ln in(((0,-.85,h),(0,0,h-.03),62),((.55,-.62,h),(0,0,h-.03),62),((.5,1.6,h),(0,0,h-.2),50)):
        c=bpy.data.cameras.new('c');c.lens=ln;c.clip_start=.01;o=bpy.data.objects.new('c',c);S.collection.objects.link(o);o.location=p;o.rotation_euler=(Vector(t)-Vector(p)).to_track_quat('-Z','Y').to_euler();S.camera=o
        S.render.resolution_x=520;S.render.resolution_y=560;S.render.filepath='/tmp/w/_f.png';bpy.ops.render.render(write_still=True);ims.append(Image.open('/tmp/w/_f.png').convert('RGB'))
s=Image.new('RGB',(520*3,560*(len(ims)//3)));[s.paste(i,(520*(k%3),560*(k//3))) for k,i in enumerate(ims)];s.save(out,quality=88)
