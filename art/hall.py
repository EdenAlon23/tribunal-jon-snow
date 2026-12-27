import sys; sys.path.insert(0,'.')
from common import *
W,H=560,1240; mode=sys.argv[1]; scale=float(sys.argv[2]); samples=int(sys.argv[3])
s=reset(int(W*scale),int(H*scale),samples); random.seed(7)
st=mat('stone',stone); ir=mat('iron',iron)
# metres: view is 1.62 wide, 3.59 high, centre x=0 z=1.8
mortar=mat('mortar',lambda n,b:(b.inputs['Base Color'].__setattr__('default_value',(.05,.043,.036,1))))
bm=bmesh.new(); bmesh.ops.create_grid(bm,size=3); w=obj('back',bm,mortar); w.rotation_euler=(math.pi/2,0,0); w.location=(0,.05,1.8)
z=-.2; row=0; k=0
while z<4:
    h=random.choice([.24,.27,.3,.33]); x=-1.4-random.random()*.4
    while x<1.4:
        l=random.uniform(.38,.72); k+=1
        block(x+l/2,.09+random.uniform(-.012,.012),z+h/2,l-.014,.2,h-.014,st,seed=k); x+=l
    z+=h; row+=1
# clustered pier: a big shaft and two thin ones, in drums
def shaft(x,y,r):
    z=-.3; global k
    while z<4.2:
        h=random.uniform(.42,.6); k+=1
        o=lathe([(r*.985,0),(r,.008),(r,h-.012),(r*.985,h-.004)],st); o.location=(x,y,z); o.rotation_euler=(0,0,random.random()*6); z+=h
shaft(0,-.06,.17); shaft(-.225,-.01,.068); shaft(.225,-.01,.068)
def ring(z):
    for x,y,r in((0,-.06,.17),(-.225,-.01,.068),(.225,-.01,.068)):
        lathe([(r,-.07),(r+.018,-.06),(r+.02,-.045),(r+.008,-.03),(r+.034,-.012),(r+.04,.008),(r+.03,.026),(r+.006,.036),(r+.014,.05),(r,.062)],st).location=(x,y,z)
ring(1.02); ring(3.28)
# torch: wrought bracket, ring and cresset with a wooden stave
ty,tz=-.40,1.72
bk=block(0,-.235,1.5,.075,.02,.42,ir,j=.003,bev=.006)
curve([(0,-.24,1.36),(0,-.33,1.33),(0,-.43,1.42),(0,-.42,1.56),(0,ty,1.6)],.011,ir)
curve([(0,-.24,1.64),(0,-.3,1.66),(0,ty+.03,1.63)],.011,ir)
for sx in(-1,1): curve([(0,-.245,1.33),(sx*.05,-.25,1.27),(sx*.075,-.25,1.33),(sx*.045,-.25,1.36),(sx*.03,-.25,1.33)],.0065,ir)
def wood(n,b):
    a=noise_node(n,5); m=n.nodes.new('ShaderNodeMapping'); 
    r=ramp(n,a.outputs['Fac'],[(.3,(.03,.018,.01)),(.7,(.12,.07,.04))]); n.links.new(r.outputs['Color'],b.inputs['Base Color']); b.inputs['Roughness'].default_value=.7; bump(n,b,[(a.outputs['Fac'],.7,.01)])
wd=mat('wood',wood)
lathe([(.014,1.12),(.02,1.13),(.024,1.6),(.03,1.72)],wd).location=(0,ty,0)
for zz,r in((1.6,.036),(1.665,.052),(1.775,.075)): 
    bpy.ops.mesh.primitive_torus_add(location=(0,ty,zz),major_radius=r,minor_radius=.0075,major_segments=64); bpy.context.object.data.materials.append(ir)
for i in range(8):
    a=i*math.pi/4; c,sn=math.cos(a),math.sin(a); curve([(c*.03,ty+sn*.03,1.59),(c*.055,ty+sn*.055,1.67),(c*.078,ty+sn*.078,1.78),(c*.088,ty+sn*.088,1.83)],.0055,ir)
def coal(n,b):
    a=noise_node(n,30); r=ramp(n,a.outputs['Fac'],[(.45,(0,0,0)),(.62,(1,.16,.01))]); n.links.new(r.outputs['Color'],b.inputs['Emission Color']); b.inputs['Emission Strength'].default_value=9; b.inputs['Base Color'].default_value=(.01,.008,.007,1); bump(n,b,[(a.outputs['Fac'],1,.02)])
co=mat('coal',coal); lathe([(.02,1.64),(.05,1.68),(.066,1.75),(.06,1.785),(.02,1.8)],co).location=(0,ty,0)
dx={'a':(-.035,1.9,15),'b':(.035,1.93,17),'c':(0,1.98,13)}.get(mode)
if dx:
    for z,e,r in((dx[1],dx[2],.045),(dx[1]+.13,dx[2]*.55,.03)):
        l=bpy.data.lights.new('f','POINT'); l.energy=e; l.color=(1,.42,.13); l.shadow_soft_size=r; o=bpy.data.objects.new('f',l); o.location=(dx[0]*(1 if z<2 else 1.6),ty-.02,z); bpy.context.collection.objects.link(o)
if 1:
    s.world.node_tree.nodes['Background'].inputs[0].default_value=(.25,.36,.55,1); s.world.node_tree.nodes['Background'].inputs[1].default_value=.05
    l=bpy.data.lights.new('m','AREA'); l.energy=34; l.color=(.55,.7,1); l.size=1.2; o=bpy.data.objects.new('m',l); o.location=(-1.6,-2.2,5); o.rotation_euler=(math.radians(38),0,math.radians(-32)); bpy.context.collection.objects.link(o)
c=bpy.data.cameras.new('c'); c.lens=85; c.sensor_fit='VERTICAL'; c.sensor_height=36; o=bpy.data.objects.new('c',c); o.location=(0,-8.4,1.75); o.rotation_euler=(math.pi/2,0,0); bpy.context.collection.objects.link(o); s.camera=o
s.view_settings.view_transform='Standard'; s.render.image_settings.file_format='OPEN_EXR' if len(sys.argv)>4 else 'PNG'
s.render.filepath=f'{sys.argv[4] if len(sys.argv)>4 else "."}/hall-{mode}'; bpy.ops.render.render(write_still=True)
