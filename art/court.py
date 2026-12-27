import sys; sys.path.insert(0,'.')
from common import *
sc=float(sys.argv[1]); s=reset(int(1600*sc),int(640*sc),int(sys.argv[2])); s.view_settings.view_transform='AgX'; s.view_settings.look='AgX - Medium High Contrast'; random.seed(5)
st=mat('stone',stone); ir=mat('iron',iron)
def oak(n,b):
    x=noise_node(n,3.5,9); x.inputs['Distortion'].default_value=1; r=ramp(n,x.outputs['Fac'],[(.3,(.018,.009,.005)),(.7,(.11,.05,.022))]); n.links.new(r.outputs['Color'],b.inputs['Base Color']); b.inputs['Roughness'].default_value=.45; bump(n,b,[(x.outputs['Fac'],.4,.01)])
wd=mat('oak',oak)
cloth=mat('cloth',lambda n,b:(b.inputs['Base Color'].__setattr__('default_value',(.09,.008,.013,1)),b.inputs['Roughness'].__setattr__('default_value',.95)))
from random import uniform as U
wins=[(-2.3,.42,3.0,4.6),(0,.5,3.0,5.3),(2.3,.42,3.0,4.6)]
def arch(cx,r,z0,z1,grow=0,n=14):
    r+=grow; pts=[(cx-r,z0-grow)]; zs=z1-r*1.55
    R=2*r
    for i in range(n+1): a=math.pi-i/n*math.pi/3; pts.append((cx+r+R*math.cos(a),zs+R*math.sin(a)))
    for i in range(1,n+1): a=math.pi/3-i/n*math.pi/3; pts.append((cx-r+R*math.cos(a),zs+R*math.sin(a)))
    pts.append((cx+r,z0-grow)); return pts
# far wall: curve with holes, plus coursed blocks around the openings
def plate(outer,holes,y,th,m):
    c=bpy.data.curves.new('w','CURVE'); c.dimensions='2D'; c.fill_mode='BOTH'; c.extrude=th/2; c.bevel_depth=.012
    for ps in [outer]+holes:
        sp=c.splines.new('POLY'); sp.points.add(len(ps)-1); sp.use_cyclic_u=True
        for p,q in zip(sp.points,ps): p.co=(q[0],q[1],0,1)
    o=bpy.data.objects.new('w',c); o.rotation_euler=(math.pi/2,0,0); o.location=(0,y,0); bpy.context.collection.objects.link(o); c.materials.append(m); return o
def wallmat(n,b):
    stone(n,b); t=n.nodes.new('ShaderNodeTexCoord'); br=n.nodes.new('ShaderNodeTexBrick'); br.inputs['Scale'].default_value=1; br.inputs['Brick Width'].default_value=.72; br.inputs['Row Height'].default_value=.34; br.inputs['Mortar Size'].default_value=.012; br.inputs['Mortar Smooth'].default_value=.6; br.inputs['Color1'].default_value=(.75,.75,.75,1); br.inputs['Color2'].default_value=(1.25,1.25,1.25,1); br.inputs['Mortar'].default_value=(.25,.25,.25,1)
    n.links.new(t.outputs['Object'],br.inputs['Vector']); src=b.inputs['Base Color'].links[0].from_socket; mx=n.nodes.new('ShaderNodeMix'); mx.data_type='RGBA'; mx.blend_type='MULTIPLY'; mx.inputs[0].default_value=1; n.links.new(src,mx.inputs[6]); n.links.new(br.outputs['Color'],mx.inputs[7]); n.links.new(mx.outputs[2],b.inputs['Base Color'])
    k=n.nodes.new('ShaderNodeBump'); k.inputs['Strength'].default_value=1; k.inputs['Distance'].default_value=.03; k.invert=True; n.links.new(br.outputs['Fac'],k.inputs['Height']); n.links.new(b.inputs['Normal'].links[0].from_socket,k.inputs['Normal']); n.links.new(k.outputs['Normal'],b.inputs['Normal'])
wm=mat('wall',wallmat)
plate([(-9,-.5),(9,-.5),(9,9),(-9,9)],[arch(*w) for w in wins],4.2,.7,wm)
for w in wins:
    for g,d in((.20,.10),(.11,.05)): plate(arch(*w,grow=g),[arch(*w,grow=g-.10)],3.8-d,.16,st)
    curve([(w[0],4.2,w[2]),(w[0],4.2,w[3])],.035,st)
    for i in range(1,5): z=w[2]+i*(w[3]-w[2])/5.4; curve([(w[0]-w[1],4.2,z),(w[0]+w[1],4.2,z)],.012,ir)
# floor flags
k=100
for iy in range(-8,10):
    x=-8+U(0,.6)
    while x<8:
        l=U(.7,1.2); k+=1; block(x+l/2,iy*.62,-.05+U(-.006,.006),l-.012,.608,.1,st,j=.003,seed=k); x+=l
# dais: three steps
for i in range(3): 
    x=-5
    while x<5: 
        l=U(1,1.7); k+=1; block(x+l/2,2.6+i*.32,.09+i*.18,l-.01,2.6,.18,st,j=.004,seed=k); x+=l
top=.54
def seat(cx,h):
    y=3.35
    plate(arch(cx,.44,top,h),[],y,.09,wd); plate(arch(cx,.44,top,h),[arch(cx,.33,top+1.0,h-.22)],y-.07,.07,wd); plate(arch(cx,.24,top+1.05,h-.5),[arch(cx,.19,top+1.1,h-.6)],y-.06,.05,wd)
    block(cx,y-.36,top+.5,.80,.72,.09,wd,j=.001); block(cx,y-.30,top+.24,.74,.56,.46,wd,j=.001)
    for sx in(-1,1):
        block(cx+sx*.42,y-.34,top+.42,.07,.70,.84,wd,j=.001); block(cx+sx*.42,y-.38,top+.88,.12,.80,.07,wd,j=.001)
        lathe([(.045,0),(.05,.1),(.045,.2),(.06,.24),(.03,.30),(.05,.36),(.0001,.42)],wd,32).location=(cx+sx*.42,y,h-.80)
    block(cx,y-.40,top+.57,.68,.60,.07,cloth,j=.004,bev=.03)
seat(-1.75,2.75); seat(0,3.05); seat(1.75,2.75)
# piers with torches
for sx in(-1,1):
    for y,xx in((1.2,3.75),(-2.2,3.95)):
        for dx,dy,r in((0,0,.30),(-.36,-.05,.11),(.36,-.05,.11),(0,-.36,.11)):
            z=-.1
            while z<8: h=U(.5,.8); o=lathe([(r*.985,0),(r,.01),(r,h-.012),(r*.985,h-.004)],st,64); o.location=(sx*xx+dx,y+dy,z); z+=h
            for zz in(.35,): lathe([(r,0),(r+.09,0),(r+.09,.1),(r+.03,.16),(r+.05,.22),(r,.28)],st,64).location=(sx*xx+dx,y+dy,zz-.35)
    y=1.2-.75; x=sx*3.62
    curve([(x,1.2-.4,1.9),(x,y,1.85),(x,y,2.15)],.025,ir); lathe([(.03,0),(.05,.05),(.11,.3),(.1,.3),(.02,.06)],ir,24).location=(x,y,2.1)
    e=mat('f',lambda n,b:(b.inputs['Emission Color'].__setattr__('default_value',(1,.33,.06,1)),b.inputs['Emission Strength'].__setattr__('default_value',14)))
    lathe([(.05,0),(.095,.08),(.085,.2),(.05,.36),(.02,.5),(.0001,.6)],e,24).location=(x,y,2.36); bpy.context.collection.objects[-1].visible_camera=False
    l=bpy.data.lights.new('t','POINT'); l.energy=120; l.color=(1,.42,.14); l.shadow_soft_size=.1; o=bpy.data.objects.new('t',l); o.location=(x-sx*.05,y-.16,2.66); bpy.context.collection.objects.link(o)
# night outside and moonlight through thin air
sky=mat('sky',lambda n,b:(b.inputs['Base Color'].__setattr__('default_value',(0,0,0,1)),b.inputs['Specular IOR Level'].__setattr__('default_value',0),b.inputs['Emission Color'].__setattr__('default_value',(.13,.24,.45,1)),b.inputs['Emission Strength'].__setattr__('default_value',1.6)))
plate([(-9,-1),(9,-1),(9,9),(-9,9)],[],9,.01,sky)
for q in bpy.data.objects:
    if q.data and getattr(q.data,'materials',None) and q.data.materials and q.data.materials[0]==sky: q.visible_shadow=False; q.visible_diffuse=False; q.visible_volume_scatter=False
l=bpy.data.lights.new('m','SUN'); l.energy=24; l.color=(.62,.78,1); l.angle=.012; o=bpy.data.objects.new('m',l); o.rotation_euler=Vector((.10,-1,-.70)).to_track_quat('-Z','Y').to_euler(); bpy.context.collection.objects.link(o)
bpy.ops.mesh.primitive_cube_add(size=1,location=(0,-1.2,4)); v=bpy.context.object; v.scale=(9.5,10,8.5); m=bpy.data.materials.new('air'); m.use_nodes=True; n=m.node_tree; n.nodes.clear(); a=n.nodes.new('ShaderNodeOutputMaterial'); q=n.nodes.new('ShaderNodeVolumeScatter'); q.inputs['Density'].default_value=.022; q.inputs['Anisotropy'].default_value=.45; n.links.new(q.outputs[0],a.inputs['Volume']); v.data.materials.append(m)
s.world.node_tree.nodes['Background'].inputs[0].default_value=(.3,.42,.6,1); s.world.node_tree.nodes['Background'].inputs[1].default_value=.10
l=bpy.data.lights.new('fill','AREA'); l.energy=150; l.size=5; l.color=(1,.62,.36); o=bpy.data.objects.new('fill',l); o.location=(0,-5,4.6); o.rotation_euler=(Vector((0,3.2,1.6))-o.location).to_track_quat('-Z','Y').to_euler(); bpy.context.collection.objects.link(o)
c=bpy.data.cameras.new('c'); c.lens=31; c.shift_y=.035; o=bpy.data.objects.new('c',c); o.location=(0,-7.6,1.95); o.rotation_euler=(math.radians(90),0,0); bpy.context.collection.objects.link(o); s.camera=o
s.render.filepath='court.png'; bpy.ops.render.render(write_still=True)
