import sys; sys.path.insert(0,'.')
from common import *
sc=float(sys.argv[1]); s=reset(int(1600*sc),int(720*sc),int(sys.argv[2])); s.view_settings.view_transform='AgX'; s.view_settings.look='AgX - Medium High Contrast'; random.seed(5)
st=mat('stone',stone); ir=mat('iron',iron)
def oak(n,b):
    x=noise_node(n,3.5,9); x.inputs['Distortion'].default_value=1; r=ramp(n,x.outputs['Fac'],[(.3,(.018,.009,.005)),(.7,(.11,.05,.022))]); n.links.new(r.outputs['Color'],b.inputs['Base Color']); b.inputs['Roughness'].default_value=.45; bump(n,b,[(x.outputs['Fac'],.4,.01)])
wd=mat('oak',oak)
cloth=mat('cloth',lambda n,b:(b.inputs['Base Color'].__setattr__('default_value',(.09,.008,.013,1)),b.inputs['Roughness'].__setattr__('default_value',.95)))
from random import uniform as U
def arch(cx,r,z0,z1,grow=0,n=14):
    r+=grow; pts=[(cx-r,z0-grow)]; zs=z1-r*1.55
    R=2*r
    for i in range(n+1): a=math.pi-i/n*math.pi/3; pts.append((cx+r+R*math.cos(a),zs+R*math.sin(a)))
    for i in range(1,n+1): a=math.pi/3-i/n*math.pi/3; pts.append((cx-r+R*math.cos(a),zs+R*math.sin(a)))
    pts.append((cx+r,z0-grow)); return pts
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

# the outer gate: an arch of three orders, two oak leaves with iron straps, a torch on each side
D=(0,1.25,0,3.0)
plate([(-9,-.5),(9,-.5),(9,9),(-9,9)],[arch(*D,grow=.42)],.6,.8,wm)
for i,(g0,y) in enumerate(((.42,.32),(.28,.50),(.14,.68))): plate(arch(*D,grow=g0+.02),[arch(*D,grow=g0-.14)],y,.22,st)
for g0,y,r in((.40,.19,.045),(.265,.38,.04),(.125,.56,.035)):
    curve([(x,y,z) for x,z in arch(*D,grow=g0,n=24)],r,st)
def oaks(n,b): oak(n,b); t=n.nodes.new('ShaderNodeTexCoord')
x=-1.25; k=0
while x<1.24:
    w=.178; k+=1; block(x+w/2,.86,1.6,w-.008,.07,3.4,wd,j=.0015,bev=.008,seed=k); x+=w+.0006
curve([(0,.80,0),(0,.80,3.2)],.012,ir)
for sx in(-1,1):
    for z in(.55,1.35,2.12):
        block(sx*.63,.81,z,1.12,.022,.085,ir,j=.002,bev=.004,seed=z)
        for i in range(7):
            bpy.ops.mesh.primitive_uv_sphere_add(radius=.022,location=(sx*(.18+i*.155),.795,z)); bpy.context.object.data.materials.append(ir)
    bpy.ops.mesh.primitive_torus_add(location=(sx*.2,.755,1.62),rotation=(math.radians(82),0,0),major_radius=.095,minor_radius=.014,major_segments=64); bpy.context.object.data.materials.append(ir)
    lathe([(.0001,0),(.05,.0),(.04,.02),(.02,.05),(.0001,.055)],ir,32).rotation_euler=(math.pi/2,0,0); bpy.context.collection.objects[-1].location=(sx*.2,.80,1.72)
k=200
for iy in range(-6,3):
    x=-8+U(0,.6)
    while x<8: l=U(.6,1.0); k+=1; block(x+l/2,iy*.55+.1,-.05+U(-.008,.008),l-.014,.536,.1,st,j=.004,seed=k); x+=l
for sx in(-1,1):
    x=sx*2.55; y=-.18
    block(x,.18,1.62,.09,.03,.5,ir,j=.003,bev=.006)
    curve([(x,.17,1.45),(x,.0,1.42),(x,y,1.52),(x,y,1.72)],.016,ir)
    lathe([(.018,1.3),(.026,1.32),(.03,1.8),(.036,1.9)],wd,32).location=(x,y,0)
    for zz,r in((1.80,.045),(1.87,.064),(1.99,.092)):
        bpy.ops.mesh.primitive_torus_add(location=(x,y,zz),major_radius=r,minor_radius=.009,major_segments=48); bpy.context.object.data.materials.append(ir)
    for i in range(8):
        a=i*math.pi/4; c0,s0=math.cos(a),math.sin(a); curve([(x+c0*.035,y+s0*.035,1.79),(x+c0*.068,y+s0*.068,1.88),(x+c0*.096,y+s0*.096,2.0),(x+c0*.108,y+s0*.108,2.06)],.0068,ir)
    def coal(n,b):
        q=noise_node(n,24); r=ramp(n,q.outputs['Fac'],[(.45,(0,0,0)),(.62,(1,.16,.01))]); n.links.new(r.outputs['Color'],b.inputs['Emission Color']); b.inputs['Emission Strength'].default_value=9; b.inputs['Base Color'].default_value=(.01,.008,.007,1)
    lathe([(.025,1.86),(.06,1.9),(.08,1.97),(.07,2.01),(.02,2.03)],mat('coal',coal),32).location=(x,y,0)
    for dz,e in((.18,75),(.36,38)):
        l=bpy.data.lights.new('t','POINT'); l.energy=e; l.color=(1,.42,.14); l.shadow_soft_size=.06; o=bpy.data.objects.new('t',l); o.location=(x-sx*.02,y-.03,2.0+dz); bpy.context.collection.objects.link(o)
l=bpy.data.lights.new('m','AREA'); l.energy=170; l.color=(.5,.66,1); l.size=2; o=bpy.data.objects.new('m',l); o.location=(-3.5,-6,7); o.rotation_euler=(Vector((0,.5,1.4))-o.location).to_track_quat('-Z','Y').to_euler(); bpy.context.collection.objects.link(o)
s.world.node_tree.nodes['Background'].inputs[0].default_value=(.3,.42,.6,1); s.world.node_tree.nodes['Background'].inputs[1].default_value=.05
l=bpy.data.lights.new('fill','AREA'); l.energy=26; l.color=(1,.66,.42); l.size=1.4; o=bpy.data.objects.new('fill',l); o.location=(-1.6,-3.2,3.4); o.rotation_euler=(Vector((.3,.8,1.4))-o.location).to_track_quat('-Z','Y').to_euler(); l.spread=math.radians(50); bpy.context.collection.objects.link(o)
c=bpy.data.cameras.new('c'); c.lens=48; c.shift_y=.02; o=bpy.data.objects.new('c',c); o.location=(0,-9.6,1.55); o.rotation_euler=(math.radians(90),0,0); bpy.context.collection.objects.link(o); s.camera=o
s.render.filepath=sys.argv[3]; bpy.ops.render.render(write_still=True)
