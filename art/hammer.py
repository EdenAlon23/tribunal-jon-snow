import sys; sys.path.insert(0,'.')
from common import *
import os
s=reset(400,300,int(sys.argv[2]),True); s.render.use_motion_blur=True; s.render.motion_blur_shutter=.45; s.view_settings.view_transform='Standard'
def oak(dark):
    def f(n,b):
        t=n.nodes.new('ShaderNodeTexCoord'); mp=n.nodes.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value=(14,14,1.6); n.links.new(t.outputs['Object'],mp.inputs['Vector'])
        x=n.nodes.new('ShaderNodeTexNoise'); x.inputs['Scale'].default_value=2.2; x.inputs['Detail'].default_value=9; x.inputs['Roughness'].default_value=.62; x.inputs['Distortion'].default_value=.5; n.links.new(mp.outputs[0],x.inputs['Vector'])
        a=(.05,.022,.01) if dark else (.085,.04,.017); r=ramp(n,x.outputs['Fac'],[(.32,tuple(q*.35 for q in a)),(.5,a),(.7,tuple(q*2.3 for q in a))]); n.links.new(r.outputs['Color'],b.inputs['Base Color']); b.inputs['Roughness'].default_value=.42; b.inputs['Coat Weight'].default_value=.25; b.inputs['Coat Roughness'].default_value=.3
        bump(n,b,[(x.outputs['Fac'],.35,.004)])
    return f
ok=mat('oak',oak(False)); dk=mat('dk',oak(True)); ir=mat('iron',iron)
piv=bpy.data.objects.new('p',None); bpy.context.collection.objects.link(piv); piv.location=(1.02,0,.60)
def par(o): o.parent=piv; o.matrix_parent_inverse=piv.matrix_world.inverted()
bpy.context.view_layer.update()
hx=-.28; z0=.30; h=.56
prof=[(.0001,0),(.165,0),(.186,.012),(.19,.03),(.19,.10),(.178,.115),(.182,.13),(.196,.19),(.2,.28),(.196,.37),(.182,.43),(.178,.445),(.19,.46),(.19,.53),(.186,.548),(.165,.56),(.0001,.56)]
o=lathe(prof,ok,128); o.location=(hx,0,z0); par(o)
for z in(.035,.465):
    o=lathe([(.189,0),(.199,.003),(.202,.012),(.202,.048),(.199,.057),(.189,.06)],ir,128); o.location=(hx,0,z0+z); par(o)
    for i in range(10):
        a=i*math.pi/5+.3; bpy.ops.mesh.primitive_uv_sphere_add(radius=.013,location=(hx+.201*math.cos(a),.201*math.sin(a),z0+z+.03)); q=bpy.context.object; q.data.materials.append(ir); [setattr(p,'use_smooth',True) for p in q.data.polygons]; par(q)
hp=[(.0001,0),(.03,0),(.034,.01),(.034,.10),(.044,.125),(.044,.14),(.032,.165),(.029,.3),(.034,.55),(.043,.78),(.047,.95),(.040,1.06),(.05,1.09),(.054,1.12),(.045,1.155),(.02,1.17),(.0001,1.172)]
o=lathe(hp,ok,64); o.rotation_euler=(0,math.pi/2,0); o.location=(hx+.13,0,z0+.28); par(o)
o=lathe([(.03,0),(.058,.004),(.06,.03),(.05,.045),(.033,.05)],ir,64); o.rotation_euler=(0,math.pi/2,0); o.location=(hx+.19,0,z0+.28); par(o)
b=lathe([(.0001,0),(.30,0),(.315,.015),(.318,.06),(.30,.085),(.285,.10),(.285,.13),(.297,.15),(.30,.20),(.285,.225),(.24,.23),(.0001,.226)],dk,128); b.location=(hx,0,.07)
b=lathe([(.299,0),(.307,.003),(.307,.035),(.299,.038)],ir,128); b.location=(hx,0,.07+.155)
bpy.ops.mesh.primitive_plane_add(size=6,location=(0,0,.07)); g=bpy.context.object; g.is_shadow_catcher=True
ang=[22,24,27,30,32.5,34,34,31,24,13,0,0,5.5,8,6.5,2.5,0,1.2,.6,0]
for i,a in enumerate(ang): piv.rotation_euler=(0,math.radians(a),0); piv.keyframe_insert('rotation_euler',frame=i+1)
def area(loc,e,c,size):
    l=bpy.data.lights.new('l','AREA'); l.energy=e; l.color=c; l.size=size; o=bpy.data.objects.new('l',l); o.location=loc; o.rotation_euler=(Vector((0,0,.45))-Vector(loc)).to_track_quat('-Z','Y').to_euler(); bpy.context.collection.objects.link(o)
area((-2.2,-1.6,1.9),75,(1,.62,.32),.7); area((2.4,-1.8,2.4),38,(1,.8,.62),1.2); area((1,2.4,2.2),60,(.55,.72,1),1)
s.world.node_tree.nodes['Background'].inputs[1].default_value=.12
c=bpy.data.cameras.new('c'); c.lens=70; o=bpy.data.objects.new('c',c); o.location=(.13,-4.1,1.55); o.rotation_euler=(Vector((.13,0,.60))-o.location).to_track_quat('-Z','Y').to_euler(); bpy.context.collection.objects.link(o); s.camera=o
os.makedirs('ham',exist_ok=True)
for f in eval(sys.argv[1]): s.frame_set(f); s.render.filepath=os.path.abspath(f'ham/{f:02d}'); bpy.ops.render.render(write_still=True)
