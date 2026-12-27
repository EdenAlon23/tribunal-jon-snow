import bpy, bmesh, random, math
from mathutils import Vector, noise
def reset(w,h,samples,transparent=False):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s=bpy.context.scene; s.render.engine='CYCLES'; s.cycles.samples=samples
    s.render.resolution_x=w; s.render.resolution_y=h; s.render.film_transparent=transparent
    s.view_settings.view_transform='AgX'
    try: s.cycles.use_denoising=True; s.cycles.denoiser='OPENIMAGEDENOISE'
    except Exception as e: print('no denoise',e); s.cycles.use_denoising=False
    w=bpy.data.worlds.new('w'); s.world=w; w.use_nodes=True
    return s
def mat(name,build):
    m=bpy.data.materials.new(name); m.use_nodes=True; n=m.node_tree; b=n.nodes.get('Principled BSDF'); build(n,b); return m
def noise_node(n,scale,detail=8,rough=.6,coord='Object'):
    t=n.nodes.new('ShaderNodeTexCoord'); x=n.nodes.new('ShaderNodeTexNoise'); x.inputs['Scale'].default_value=scale; x.inputs['Detail'].default_value=detail; x.inputs['Roughness'].default_value=rough
    n.links.new(t.outputs[coord],x.inputs['Vector']); return x
def ramp(n,src,stops):
    r=n.nodes.new('ShaderNodeValToRGB'); e=r.color_ramp.elements
    while len(e)<len(stops): e.new(.5)
    for el,(p,c) in zip(e,stops): el.position=p; el.color=(*c,1)
    n.links.new(src,r.inputs['Fac']); return r
def bump(n,b,srcs):
    prev=None
    for src,st,d in srcs:
        k=n.nodes.new('ShaderNodeBump'); k.inputs['Strength'].default_value=st; k.inputs['Distance'].default_value=d
        n.links.new(src,k.inputs['Height'])
        if prev: n.links.new(prev.outputs['Normal'],k.inputs['Normal'])
        prev=k
    n.links.new(prev.outputs['Normal'],b.inputs['Normal'])
def obj(name,bm,m,smooth=True):
    me=bpy.data.meshes.new(name); bm.to_mesh(me); bm.free(); o=bpy.data.objects.new(name,me); bpy.context.collection.objects.link(o); o.data.materials.append(m)
    if smooth:
        for p in me.polygons: p.use_smooth=True
    return o
def block(cx,cy,cz,sx,sy,sz,m,j=.006,bev=.012,seed=0):
    bm=bmesh.new(); bmesh.ops.create_cube(bm,size=1); 
    for v in bm.verts: v.co=Vector((v.co.x*sx,v.co.y*sy,v.co.z*sz))
    bmesh.ops.bevel(bm,geom=bm.edges[:],offset=bev,segments=3,affect='EDGES',profile=.6)
    bmesh.ops.subdivide_edges(bm,edges=[e for e in bm.edges if e.calc_length()>.1],cuts=6,use_grid_fill=True)
    off=Vector((seed*3.1,seed*1.7,seed*.9))
    for v in bm.verts: v.co+=noise.noise_vector(v.co*9+off)*j
    o=obj('b',bm,m); o.location=(cx,cy,cz); return o
def lathe(profile,m,seg=96,name='l'):
    bm=bmesh.new(); rings=[]
    for r,z in profile: rings.append([bm.verts.new((r*math.cos(2*math.pi*i/seg),r*math.sin(2*math.pi*i/seg),z)) for i in range(seg)])
    for a,b in zip(rings,rings[1:]):
        for i in range(seg): bm.faces.new((a[i],a[(i+1)%seg],b[(i+1)%seg],b[i]))
    for ring,flip in((rings[0],True),(rings[-1],False)): bm.faces.new(ring[::-1] if flip else ring)
    bmesh.ops.recalc_face_normals(bm,faces=bm.faces[:]); return obj(name,bm,m)
def curve(points,r,m):
    c=bpy.data.curves.new('c','CURVE'); c.dimensions='3D'; c.bevel_depth=r; c.bevel_resolution=6; sp=c.splines.new('NURBS'); sp.points.add(len(points)-1); sp.use_endpoint_u=True; sp.order_u=3
    for p,q in zip(sp.points,points): p.co=(*q,1)
    o=bpy.data.objects.new('c',c); bpy.context.collection.objects.link(o); o.data.materials.append(m); return o
def stone(n,b):
    a=noise_node(n,3.2); f=noise_node(n,38,6,.7); oi=n.nodes.new('ShaderNodeObjectInfo')
    r=ramp(n,a.outputs['Fac'],[(.3,(.13,.115,.1)),(.5,(.24,.215,.185)),(.72,(.34,.31,.27))])
    h=n.nodes.new('ShaderNodeHueSaturation'); mr=n.nodes.new('ShaderNodeMapRange'); mr.inputs['To Min'].default_value=.62; mr.inputs['To Max'].default_value=1.2
    n.links.new(oi.outputs['Random'],mr.inputs['Value']); n.links.new(mr.outputs['Result'],h.inputs['Value']); n.links.new(r.outputs['Color'],h.inputs['Color']); n.links.new(h.outputs['Color'],b.inputs['Base Color'])
    b.inputs['Roughness'].default_value=.88
    v=n.nodes.new('ShaderNodeTexVoronoi'); v.inputs['Scale'].default_value=24; t=n.nodes.new('ShaderNodeTexCoord'); n.links.new(t.outputs['Object'],v.inputs['Vector'])
    bump(n,b,[(a.outputs['Fac'],.5,.03),(v.outputs['Distance'],.18,.008),(f.outputs['Fac'],.55,.008)])
def iron(n,b):
    a=noise_node(n,14); f=noise_node(n,60,5)
    r=ramp(n,a.outputs['Fac'],[(.35,(.018,.017,.017)),(.6,(.05,.046,.043)),(.8,(.12,.06,.03))]); n.links.new(r.outputs['Color'],b.inputs['Base Color'])
    b.inputs['Metallic'].default_value=.85; b.inputs['Roughness'].default_value=.48; bump(n,b,[(a.outputs['Fac'],.5,.006),(f.outputs['Fac'],.3,.002)])
