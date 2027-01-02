"""Builds monster_with_rider.glb from Ducati_monster.3dm.  Run: python src/build_monster.py"""
import os, tempfile
ROOT=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC=os.path.join(ROOT,'assets','source','Ducati_monster.3dm')
OUT=os.path.join(ROOT,'assets','models','monster_with_rider.glb')
TMP=tempfile.mkdtemp()
import bpy, bmesh, math, numpy as np
from mathutils import Vector, Matrix, noise
from PIL import Image, ImageDraw
V=Vector; pi=math.pi
bpy.ops.wm.read_factory_settings(use_empty=True)
S=bpy.context.scene; S.render.fps=60
col=S.collection

# ---------- textures ----------
def img(name,arr,data=False):
    p=f'{TMP}/{name}.png'; Image.fromarray(np.clip(arr,0,255).astype(np.uint8)).save(p)
    i=bpy.data.images.load(p); i.pack()
    if data: i.colorspace_settings.name='Non-Color'
    return i
def normal_from(h,k):
    dx=(np.roll(h,-1,1)-np.roll(h,1,1))*k; dy=(np.roll(h,1,0)-np.roll(h,-1,0))*k
    n=np.dstack([-dx,-dy,np.ones_like(h)]); n/=np.linalg.norm(n,axis=2,keepdims=True)
    return (n*.5+.5)*255
rng=np.random.default_rng(3)
def grain(sz,s):
    a=Image.fromarray((rng.random((sz//s,sz//s))*255).astype(np.uint8)).resize((sz,sz),Image.BICUBIC)
    return np.asarray(a,float)/255
yy,xx=np.mgrid[0:256,0:256]
weave=(((xx//16)+(yy//16))%4<2)
carbon=img('carbon',np.dstack([np.where(weave,38,14)+6*np.sin((np.where(weave,xx,yy))*pi/4)]*3))
leatherN=img('leather_n',normal_from(grain(512,4),2.2),True)
asphN=img('grain_n',normal_from(grain(256,2),1.0),True)
def mat(name,color=(.8,.8,.8),metal=0,rough=.5,tex=None,ntex=None,nstr=1,coat=0,emit=None,alpha=1):
    m=bpy.data.materials.new(name); m.use_nodes=True; nt=m.node_tree
    b=nt.nodes['Principled BSDF']
    lin=lambda c:(c/12.92 if c<.04045 else ((c+.055)/1.055)**2.4)
    b.inputs['Base Color'].default_value=(*[lin(c) for c in color],1)
    b.inputs['Metallic'].default_value=metal; b.inputs['Roughness'].default_value=rough
    if coat: b.inputs['Coat Weight'].default_value=coat; b.inputs['Coat Roughness'].default_value=.04
    if tex:
        t=nt.nodes.new('ShaderNodeTexImage'); t.image=tex; nt.links.new(t.outputs['Color'],b.inputs['Base Color'])
    if ntex:
        t=nt.nodes.new('ShaderNodeTexImage'); t.image=ntex
        n=nt.nodes.new('ShaderNodeNormalMap'); n.inputs['Strength'].default_value=nstr
        nt.links.new(t.outputs['Color'],n.inputs['Color']); nt.links.new(n.outputs['Normal'],b.inputs['Normal'])
    if emit: b.inputs['Emission Color'].default_value=(*emit,1); b.inputs['Emission Strength'].default_value=1.5
    if alpha<1: b.inputs['Alpha'].default_value=alpha; m.blend_method='BLEND'
    m.use_backface_culling=False
    return m

# livery: side view x[-1.15,1.0] z[0.1,1.25]
X0,X1,Z0,Z1=-1.15,1.0,.1,1.25; W,H=2048,1096
def P(x,z): return ((x-X0)/(X1-X0)*W,(Z1-z)/(Z1-Z0)*H)

from PIL import ImageFont
white=(238,238,234); black=(12,12,14); red=(192,10,22); dred=(112,4,14); grey=(120,122,128)
li=Image.new('RGB',(W,H),red); d=ImageDraw.Draw(li)
def poly(pts,c): d.polygon([P(*p) for p in pts],fill=c)
def line(pts,c,w): d.line([P(*p) for p in pts],fill=c,width=w,joint='curve')
poly([(.86,.74),(.56,.725),(.28,.79),(.08,.72),(.07,.66),(.28,.56),(.50,.50),(.38,.34),(.56,.36),(.72,.62)],white)
poly([(-.2,.05),(.75,.05),(.64,.30),(.40,.27),(.10,.24),(-.2,.30)],black)
line([(.98,.79),(.78,.755),(.52,.775),(.30,.815)],black,16)
poly([(-1.08,1.02),(-.80,.955),(-.52,.85),(-.46,.79),(-.66,.845),(-.86,.93)],white)
poly([(.86,.86),(.74,.915),(.62,.93),(.70,.88)],black)
poly([(-.2,1.10),(.22,1.10),(.34,.95),(.24,.94),(.12,1.0),(-.2,1.0)],black)
fn=ImageFont.load_default(size=150)
li.save(TMP+'/livery.png'); livery=bpy.data.images.load(TMP+'/livery.png'); livery.pack()

paint=mat('Paint_Livery',rough=.28,tex=livery,coat=1,metal=.15)
carb=mat('CarbonFibre',rough=.35,tex=carbon,coat=.6,metal=.2)
rubber=mat('Tyre_Rubber',(.07,.07,.075),rough=.82,ntex=asphN,nstr=.5)
blk=mat('Black_Plastic',(.06,.06,.065),rough=.5,ntex=asphN,nstr=.25)
alu=mat('Brushed_Aluminium',(.72,.73,.75),metal=1,rough=.38)
dark=mat('Anodised_Dark',(.19,.19,.21),metal=1,rough=.42)
gold=mat('Gold_Anodised',(.85,.62,.22),metal=1,rough=.3)
steel=mat('Steel_Disc',(.55,.55,.57),metal=1,rough=.3)
chainm=mat('Chain_Steel',(.5,.42,.25),metal=1,rough=.42)
ti=mat('Titanium',(.52,.47,.43),metal=1,rough=.33)
redm=mat('Red_Anodised',(.72,.05,.07),metal=.8,rough=.3)
rimm=mat('Rim_Gloss_Black',(.04,.04,.045),metal=.6,rough=.22,coat=1)
seatm=mat('Seat_Suede',(.05,.05,.055),rough=.9,ntex=leatherN,nstr=1)
screen=mat('Windscreen',(.12,.14,.17),metal=.3,rough=.04,alpha=.38)
lens=mat('Headlight',(.9,.95,1),metal=.4,rough=.08,emit=(.6,.7,.8))
tail=mat('TailLight',(.8,.02,.02),rough=.15,emit=(.7,0,0))
suitK=mat('Leather_Black',(.055,.055,.062),rough=.46,ntex=leatherN,nstr=.5)
suitR=mat('Leather_Red',(.70,.05,.07),rough=.42,ntex=leatherN,nstr=.5)
suitW=mat('Leather_White',(.87,.87,.85),rough=.44,ntex=leatherN,nstr=.5)
helmW=mat('Helmet_White',(.9,.9,.88),rough=.18,coat=1)
helmR=mat('Helmet_Red',(.72,.04,.06),rough=.18,coat=1,metal=.2)
helmK=mat('Helmet_Black',(.04,.04,.045),rough=.2,coat=1)
visor=mat('Visor_Iridium',(.16,.13,.2),metal=1,rough=.06,coat=1)

# ---------- geometry helpers ----------
def obj(name,bm,m,parent=None,smooth=True,origin=None):
    me=bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    o=bpy.data.objects.new(name,me); col.objects.link(o)
    for mm in (m if isinstance(m,list) else [m]): me.materials.append(mm)
    if smooth:
        for p in me.polygons: p.use_smooth=True
        me.set_sharp_from_angle(angle=math.radians(38))
    boxuv(me, m[0] if isinstance(m,list) else m)
    if parent: attach(o,parent)
    return o
def boxuv(me,m):
    uv=me.uv_layers.new(name='UVMap')
    for p in me.polygons:
        n=p.normal; ax=max(range(3),key=lambda i:abs(n[i]))
        for li_ in p.loop_indices:
            c=me.vertices[me.loops[li_].vertex_index].co
            if m==paint: u=((c.x-X0)/(X1-X0), (c.z-Z0)/(Z1-Z0))
            else:
                a,b=[c[i] for i in range(3) if i!=ax]; k=9 if m==carb else 6; u=(a*k,b*k)
            uv.data[li_].uv=u
def attach(o,p):
    bpy.context.view_layer.update()
    o.parent=p; o.matrix_parent_inverse=Matrix.Identity(4)
    # shift mesh into parent space
    if o.type=='MESH': o.data.transform(p.matrix_world.inverted())
    else: o.matrix_basis=p.matrix_world.inverted()@o.matrix_basis
def empty(name,loc=(0,0,0),parent=None,rot=None):
    o=bpy.data.objects.new(name,None); col.objects.link(o); o.empty_display_size=.05
    M=Matrix.Translation(loc)@(rot or Matrix.Identity(4))
    o.matrix_basis=M
    if parent: attach(o,parent)
    bpy.context.view_layer.update(); return o
def box(name,c,s,m,parent=None,rot=None,bev=.012):
    bm=bmesh.new(); bmesh.ops.create_cube(bm,size=1)
    bmesh.ops.scale(bm,vec=s,verts=bm.verts)
    if bev: bmesh.ops.bevel(bm,geom=bm.edges[:],offset=min(bev,min(s)*.4),segments=3,affect='EDGES',profile=.6)
    bmesh.ops.transform(bm,matrix=Matrix.Translation(c)@(rot or Matrix.Identity(4)),verts=bm.verts)
    return obj(name,bm,m,parent)
def cyl(name,a,b,r,m,parent=None,r2=None,seg=24,cap=True,bm=None):
    a,b=V(a),V(b); d_=b-a; own=bm is None
    bm=bm or bmesh.new()
    M=Matrix.Translation((a+b)/2)@d_.to_track_quat('Z','Y').to_matrix().to_4x4()
    bmesh.ops.create_cone(bm,cap_ends=cap,segments=seg,radius1=r,radius2=r if r2 is None else r2,depth=d_.length,matrix=M)
    if own: return obj(name,bm,m,parent)
def tube(name,pts,radii,m,parent=None,seg=14,flat=1.0):
    pts=[V(p) for p in pts]
    if not isinstance(radii,list): radii=[radii]*len(pts)
    P_,R_=[],[]
    n=len(pts)
    for i in range(n-1):
        p0,p1,p2,p3=pts[max(i-1,0)],pts[i],pts[i+1],pts[min(i+2,n-1)]
        for k in range(8):
            t=k/8
            P_.append(.5*((2*p1)+(-p0+p2)*t+(2*p0-5*p1+4*p2-p3)*t*t+(-p0+3*p1-3*p2+p3)*t**3))
            R_.append(radii[i]*(1-t)+radii[i+1]*t)
    P_.append(pts[-1]); R_.append(radii[-1])
    bm=bmesh.new(); rings=[]; prev=None
    for i,p in enumerate(P_):
        t=(P_[min(i+1,len(P_)-1)]-P_[max(i-1,0)]).normalized()
        if prev is None: u=t.orthogonal().normalized()
        else: u=(prev-t*prev.dot(t)).normalized()
        prev=u; w=t.cross(u)
        rings.append([bm.verts.new(p+(u*math.cos(a)+w*math.sin(a)*flat)*R_[i]) for a in [2*pi*j/seg for j in range(seg)]])
    for a,b in zip(rings,rings[1:]):
        for j in range(seg): bm.faces.new((a[j],a[(j+1)%seg],b[(j+1)%seg],b[j]))
    bm.faces.new(rings[0][::-1]); bm.faces.new(rings[-1])
    bmesh.ops.recalc_face_normals(bm,faces=bm.faces)
    return obj(name,bm,m,parent)
def lathe(name,profile,c,m,parent=None,seg=96,closed=True):
    # profile (radius, y); axis = Y through c
    bm=bmesh.new(); rings=[]
    for i in range(seg):
        a=2*pi*i/seg
        rings.append([bm.verts.new((c[0]+r*math.cos(a),c[1]+y,c[2]+r*math.sin(a))) for r,y in profile])
    n=len(profile)
    for i in range(seg):
        a,b=rings[i],rings[(i+1)%seg]
        for j in range(n if closed else n-1):
            bm.faces.new((a[j],b[j],b[(j+1)%n],a[(j+1)%n]))
    bmesh.ops.recalc_face_normals(bm,faces=bm.faces)
    return obj(name,bm,m,parent)
def surf(name,rows,m,parent=None,thick=.008,sub=2,mirror=False):
    out=[]
    for sgn in ([1,-1] if mirror else [1]):
        bm=bmesh.new()
        g=[[bm.verts.new((p[0],p[1]*sgn,p[2])) for p in r] for r in rows]
        for a,b in zip(g,g[1:]):
            for j in range(len(a)-1):
                f=(a[j],a[j+1],b[j+1],b[j]); bm.faces.new(f if sgn>0 else f[::-1])
        o=obj(name+('' if not mirror else ('_L' if sgn>0 else '_R')),bm,m,None,smooth=False)
        md=o.modifiers.new('s','SUBSURF'); md.levels=md.render_levels=sub
        if thick:
            md=o.modifiers.new('t','SOLIDIFY'); md.thickness=thick; md.offset=0
        dg=bpy.context.evaluated_depsgraph_get()
        me=bpy.data.meshes.new_from_object(o.evaluated_get(dg)); o.modifiers.clear(); o.data=me
        for p in me.polygons: p.use_smooth=True
        me.set_sharp_from_angle(angle=math.radians(50))
        while me.uv_layers: me.uv_layers.remove(me.uv_layers[0])
        boxuv(me,m)
        if parent: attach(o,parent)
        out.append(o)
    return out

# ---------- hierarchy ----------
root=empty('SportBike')
body=empty('Chassis',parent=root)
FA,RA=V((.71,0,.292)),V((-.71,0,.315))
rake=math.radians(25); up=V((-math.sin(rake),0,math.cos(rake)))
head=FA+up*.66
steer=empty('Steering',head,root,Matrix.Rotation(-rake,4,'Y'))
fsus=empty('Front_Suspension',head,steer,Matrix.Rotation(-rake,4,'Y'))
fwheel=empty('Front_Wheel',FA,fsus)
pivot=V((-.17,0,.42))
swing=empty('Swingarm',pivot,root)
rwheel=empty('Rear_Wheel',RA,swing)


import rhino3dm as r, numpy as np
f=r.File3dm.Read(SRC)
names=[l.Name for l in f.Layers]; P=[]
for o in f.Objects:
    g=o.Geometry
    if type(g).__name__!='Mesh': continue
    v=np.array([[p.X,p.Y,p.Z] for p in (g.Vertices[j] for j in range(len(g.Vertices)))])
    fc=[]
    for j in range(g.Faces.Count):
        a=g.Faces[j]; a=[a[k] for k in range(4)]; fc.append(a[:3] if a[2]==a[3] else a)
    P.append((names[o.Attributes.LayerIndex],v,fc))

SC=1.42/1.55
def conv(v): return np.stack([-.71+(v[:,1]-.37)*SC, -(v[:,0]+.12)*SC, .315+(v[:,2]-.355)*SC],1)
# ---- layered surface materials ----
def tile(name,a,data=True): return img(name,a,data)
def smoothn(sz,s):
    a=grain(sz,s); return (a+np.roll(a,1,0)+np.roll(a,1,1))/3
flakeN=tile('flake_n',normal_from(grain(512,2),.55))
peelN=tile('peel_n',normal_from(smoothn(512,16),1.4))
castN=tile('cast_n',normal_from(grain(512,3),1.6))
g_=grain(512,2); g_=np.tile(g_[:,:1],(1,512))
brushN=tile('brush_n',normal_from(g_,.9))
def orm(name,rough,var,metal,scale=8):
    r=np.clip(rough+(smoothn(512,scale)-.5)*var,0.04,1)
    return tile(name,np.dstack([np.full_like(r,1),r,np.full_like(r,metal)])*255)
def pbr(name,color,rough,var,metal,nimg=None,nstr=.3,coat=0,peel=False):
    m=mat(name,color,metal=metal,rough=rough,coat=coat); nt=m.node_tree; b=nt.nodes['Principled BSDF']
    t=nt.nodes.new('ShaderNodeTexImage'); t.image=orm(name+'_orm',rough,var,metal)
    sp=nt.nodes.new('ShaderNodeSeparateColor'); nt.links.new(t.outputs['Color'],sp.inputs[0])
    nt.links.new(sp.outputs['Green'],b.inputs['Roughness']); nt.links.new(sp.outputs['Blue'],b.inputs['Metallic'])
    def nm(im,st,sock):
        t=nt.nodes.new('ShaderNodeTexImage'); t.image=im
        n=nt.nodes.new('ShaderNodeNormalMap'); n.inputs['Strength'].default_value=st
        nt.links.new(t.outputs['Color'],n.inputs['Color']); nt.links.new(n.outputs['Normal'],b.inputs[sock])
    if nimg: nm(nimg,nstr,'Normal')
    if peel: nm(peelN,.06,'Coat Normal')
    return m
red_paint=pbr('Paint_Red_Metallic_Clearcoat',(.66,.015,.035),.30,.06,.55,flakeN,.22,1,True)
frame_p=pbr('Trellis_Red_Gloss',(.62,.02,.03),.28,.08,.35,castN,.08,1,True)
cast=pbr('Engine_Cast_Alloy',(.36,.36,.38),.50,.22,1,castN,.45)
engblk=pbr('Engine_Black_Crinkle',(.16,.16,.17),.46,.14,.75,castN,.5)
plas=pbr('Satin_Black_Composite',(.055,.055,.062),.46,.14,0,castN,.18)
brushed=pbr('Brushed_Stainless',(.70,.70,.71),.30,.06,1,brushN,.14)
heat=pbr('Exhaust_Heat_Tint',(.66,.60,.54),.27,.07,1,brushN,.12)
wheelm=pbr('Wheel_Gloss_Black',(.07,.07,.075),.24,.08,.7,None,0,1)
goldm=pbr('Fork_Gold_Anodised',(.86,.60,.20),.27,.10,1,brushN,.15,.6)
discm=pbr('Brake_Disc_Machined',(.58,.57,.56),.30,.20,1,brushN,.5)
seat_=pbr('Seat_Grip_Vinyl',(.05,.05,.055),.70,.2,0,leatherN,.7)
lensw=mat('Lens_Clear',(.92,.95,1),metal=.6,rough=.05,coat=1,emit=(.35,.4,.45))
lensr=mat('Lens_Red',(.75,.02,.02),rough=.08,coat=1,emit=(.45,0,0))
lev_R=empty('Brake_Lever',(.40,-.17,.985),steer); lev_L=empty('Clutch_Lever',(.40,.17,.985),steer)
thr=empty('Throttle_Grip',(.316,-.23,.98),steer)
bpy.context.view_layer.update()
grips={'L':V((.4696,.2748,.906)),'R':V((.4696,-.2748,.906))}
TANK={5}; SEAT={18}; RED={2,3,4,7,8,9,56,57,59,65}
FW={1,10,11,16,17,23,125}; RW={0,13,14,15,22,29,117,20}; TYRES={30,31}
STEER={2,3,4,6,19,21,25,26,27,28,36,37,45,46,53,58,59,71,72,84,99,100,110,113,118,143,150,151,156,166,168,175}
EXH={38,39,47,48,49,50}
count=0
def classify(i,L,c,e):
    if i in FW: return fwheel
    if i in RW: return rwheel
    if i in (32,62): return thr
    if i==114: return lev_R
    if i==139: return lev_L
    if i in STEER or i in (33,63): return steer
    if i in (35,40) or (c[1]>1.66 and c[2]<.72): return fsus
    if i in (61,80,165): return swing
    return body
def material(i,L,c):
    if i in TANK or i in RED: return red_paint
    if i in SEAT: return seat_
    if i in (66,): return frame_p
    if i in (38,39): return brushed
    if i in EXH: return heat
    if L=='Farolas': return lensr if c[1]<.5 else lensw
    if i in (10,11,16,17,15): return discm
    if i in (0,1): return wheelm
    if L=='MetalRojo': return red_paint
    if L=='MetalAmll': return goldm
    if L=='PlastGris': return cast
    return engblk if (.7<c[1]<1.5 and c[2]<.62) else plas
for i,(L,v,fc) in enumerate(P):
    if i in TYRES: continue
    c=(v.min(0)+v.max(0))/2; e=v.max(0)-v.min(0)
    bm=bmesh.new(); vs=[bm.verts.new(p) for p in conv(v)]
    for f in fc:
        try: bm.faces.new([vs[j] for j in f])
        except ValueError: pass
    bmesh.ops.remove_doubles(bm,verts=bm.verts,dist=.0008)
    bmesh.ops.recalc_face_normals(bm,faces=bm.faces)
    big=max(e)>.09 and len(bm.faces)>12
    lv=2 if i in TANK|SEAT|{9,65} else (1 if big and len(bm.faces)<900 else 0)
    cl=bm.edges.layers.float.new('crease_edge')
    for ed in bm.edges:
        if len(ed.link_faces)!=2 or ed.calc_face_angle(0)>math.radians(36): ed[cl]=.9 if len(ed.link_faces)!=2 or lv<2 else .75
    me=bpy.data.meshes.new('t'); bm.to_mesh(me); bm.free()
    o=bpy.data.objects.new('t',me); col.objects.link(o)
    if lv: md=o.modifiers.new('s','SUBSURF'); md.levels=md.render_levels=lv
    me2=bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    bpy.data.objects.remove(o); bm=bmesh.new(); bm.from_mesh(me2)
    obj(f'Ducati_{i:03d}',bm,material(i,L,c),classify(i,L,c,e)); count+=1
print('PARTS',count)
# high-resolution treaded tyres
def tyre(pre,c,R,hw,par):
    prof=[]
    for i in range(33):
        a=-pi*.62+i/32*pi*1.24
        prof.append((R-hw*.9+hw*.9*math.cos(a), hw*math.sin(a) if abs(a)<pi/2 else math.copysign(hw*(1-.22*(abs(a)-pi/2)),a)))
    prof+=[(R-.083,hw*.70),(R-.083,-hw*.70)]
    lathe(pre+'_Tyre',prof,c,rubber,par)
    for sg in (1,-1):
        for i in range(26):
            pts=[]
            for k_ in range(5):
                f=k_/4; a=2*pi*i/26+f*.20; b=sg*(.20+f*.78); r=R-hw*.9+hw*.9*math.cos(b)+.0005
                pts.append((c.x+r*math.cos(a),c.y+hw*math.sin(b),c.z+r*math.sin(a)))
            tube(pre+'_Tread',pts,[.002,.0036,.0034,.0028,.0008],blk,par,seg=5)
        lathe(pre+'_Wall_Rib',[(R-.05,sg*hw*.955),(R-.056,sg*hw*.94)],c,blk,par,closed=False)
    cyl(pre+'_Valve',c+V((0,.012,-(R-.085))),c+V((0,.028,-(R-.11))),.004,brushed,par,seg=8)
tyre('Front',FA,.298,.062,fwheel); tyre('Rear',RA,.309,.092,rwheel)

# ================= OVERHAUL =================
for o in list(col.objects):
    if o.type!='MESH' or not o.name.startswith('Ducati_'): continue
    i=int(o.name[7:10]); p=o.parent
    if p in (fwheel,rwheel,steer,thr,lev_R,lev_L) or (p==fsus and i!=65) or i in (19,21,175,156,150,35,36,37,40):
        bpy.data.objects.remove(o)
wallm=mat('Tyre_Band',(.72,.72,.70),rough=.6)
def wheel(pre,c,R,hw,par,disc_ys,disc_r):
    prof=[]
    for i in range(25):
        a=-pi*.62+i/24*pi*1.24
        prof.append((R-hw*.9+hw*.9*math.cos(a), hw*math.sin(a)/math.sin(pi*.5) if abs(a)<pi/2 else math.copysign(hw*(1-.22*(abs(a)-pi/2)),a)))
    ri=R-.085
    prof+= [(ri,hw*.72),(ri,-hw*.72)]
    lathe(pre+'_Tyre',prof,c,rubber,par)
    # tread grooves
    for s in (1,-1):
        for i in range(22):
            pts=[]
            for k in range(5):
                f=k/4; a=2*pi*i/22+f*.22; b=s*(.22+f*.75)
                r=R-hw*.9+hw*.9*math.cos(b)+.0006
                pts.append((c.x+r*math.cos(a),c.y+hw*math.sin(b),c.z+r*math.sin(a)))
            tube(f'{pre}_Tread',pts,[.0028,.0042,.004,.0032,.001],blk,par,seg=5)
    w=hw*.75
    lathe(pre+'_Rim',[(ri+.012,w),(ri+.012,w-.01),(ri-.006,w-.018),(ri-.022,.02),(ri-.022,-.02),(ri-.006,-w+.018),(ri+.012,-w+.01),(ri+.012,-w),(ri-.022,-w),(ri-.04,0),(ri-.022,w)],c,rimm,par)
    for s in (1,-1): lathe(pre+'_Rim_Stripe',[(ri+.004,s*(w+.0015)),(ri-.006,s*(w+.0015))],c,redm,par,closed=False)
    cyl(pre+'_Hub',c+V((0,-.075,0)),c+V((0,.075,0)),.048,rimm,par)
    cyl(pre+'_Axle',c+V((0,-.125,0)),c+V((0,.125,0)),.018,alu,par,seg=12)
    for sg in (1,-1):
        lathe(pre+'_Sidewall_Band',[(R-.052,sg*(hw*.93)),(R-.062,sg*(hw*.90))],c,wallm,par,closed=False)
    for i in range(28):
        a=2*pi*i/28; q=c+V(((ri-.004)*math.cos(a),0,(ri-.004)*math.sin(a)))
        for sg in (1,-1): cyl(pre+'_Rim_Bolt',q+V((0,sg*w,0)),q+V((0,sg*(w+.005),0)),.0032,alu,par,seg=6)
    cyl(pre+'_Valve',c+V((0,.01,-(ri-.022))),c+V((0,.03,-(ri-.05))),.004,alu,par,seg=6)
    for i in range(7):
        a=2*pi*i/7
        for off in (-.17,.17):
            p=lambda r,aa: c+V((r*math.cos(aa),0,r*math.sin(aa)))
            tube(pre+'_Spoke',[p(.042,a+off*.2),p(.10,a+off*.35),p(ri-.028,a+off)],[.012,.007,.008],rimm,par,seg=4,flat=2.2)
    for y in disc_ys:
        lathe(pre+'_Disc',[(disc_r,y+.003),(disc_r-.033,y+.003),(disc_r-.033,y-.003),(disc_r,y-.003)],c,steel,par,seg=64)
        for i in range(10):
            a=2*pi*i/10
            q=c+V(((disc_r-.033)*math.cos(a),y,(disc_r-.033)*math.sin(a)))
            tube(pre+'_Disc_Carrier',[c+V((.035*math.cos(a-.4),y,.035*math.sin(a-.4))),q],.007,gold,par,seg=6)
            cyl(pre+'_Bobbin',q+V((0,-.006,0)),q+V((0,.006,0)),.008,alu,par,seg=10)
        for i in range(48):
            a=2*pi*i/48; r=disc_r-(.012 if i%2 else .022)
            for s in (1,-1):
                q=c+V((r*math.cos(a),y+s*.0031,r*math.sin(a)))
                cyl(pre+'_Drill',q,q+V((0,s*.0004,0)),.0035,blk,par,seg=8)
wheel('Front',FA,.298,.062,fwheel,[.078,-.078],.168)
wheel('Rear',RA,.309,.092,rwheel,[-.104],.116)
# ---------- front end ----------
for s in (1,-1):
    y=V((0,s*.108,0))
    cyl('Fork_Lower',FA+y-up*.02,FA+y+up*.25,.028,dark,fsus)
    cyl('Fork_Stanchion',FA+y+up*.23,FA+y+up*.46,.021,alu,fsus)
    cyl('Fork_Upper',FA+y+up*.37,FA+y+up*.69,.031,gold,steer)
    cyl('Fork_Cap',FA+y+up*.69,FA+y+up*.71,.022,redm,steer,seg=8)
    box('Fork_Foot',FA+y,(.065,.045,.07),dark,fsus)
    box('Brake_Caliper',FA+V((-.148,s*.08,.058)),(.055,.055,.13),gold,fsus,Matrix.Rotation(-.35,4,'Y'),.018)
    tube('Brake_Hose',[head+V((0,s*.08,.02)),FA+up*.45+V((-.05,s*.13,0)),FA+V((-.14,s*.11,.12))],.005,blk,steer)
for h in (.47,.65):
    box('Triple_Clamp',FA+up*h,(.09,.28,.035),dark,steer,Matrix.Rotation(-rake,4,'Y'))

# handlebar and cockpit
for sg,side,par,lv in ((1,'L',steer,lev_L),(-1,'R',thr,lev_R)):
    tube('Handlebar_'+side,[(.40,0,.965),(.385,sg*.07,.97),(.34,sg*.13,.992),(.316,sg*.21,.984)],.014,dark,steer)
    cyl('Bar_Stub_'+side,(.316,sg*.20,.983),(.316,sg*.25,.982),.015,dark,steer)
    cyl('Grip_'+side,(.316,sg*.22,.982),(.316,sg*.325,.982),.021,rubber,par)
    for k in range(7): cyl('Grip_Ring',(.316,sg*(.232+k*.013),.982),(.316,sg*(.236+k*.013),.982),.0222,blk,par,seg=20)
    cyl('Bar_End_'+side,(.316,sg*.325,.982),(.316,sg*.352,.982),.019,alu,par)
    box('Switch_Pod_'+side,(.322,sg*.192,.982),(.05,.036,.055),blk,steer,None,.008)
    cyl('Start_Button',(.296,sg*.192,.992),(.288,sg*.192,.992),.007,redm if sg<0 else alu,steer,seg=10)
    cyl('Perch',(.34,sg*.175,.985),(.40,sg*.17,.985),.012,dark,steer,seg=10)
    tube('Lever_'+side,[(.40,sg*.17,.985),(.405,sg*.215,.982),(.372,sg*.325,.976)],[.01,.008,.006],alu,lv)
    cyl('Reservoir',(.39,sg*.14,1.0),(.39,sg*.14,1.035),.022,screen,steer); cyl('Reservoir_Cap',(.39,sg*.14,1.035),(.39,sg*.14,1.046),.025,blk,steer,seg=12)
    tube('Mirror_Stalk_'+side,[(.37,sg*.165,.99),(.41,sg*.25,1.08),(.40,sg*.33,1.12)],.007,blk,steer)
    box('Mirror_'+side,(.40,sg*.365,1.13),(.038,.105,.052),carb,steer,None,.022)
    box('Mirror_Glass_'+side,(.379,sg*.365,1.13),(.004,.09,.04),steel,steer,None,.002)
    tube('Cable',[(.385,sg*.17,.975),(.50,sg*.13,.93),(.47,sg*.09,.80),(.40,sg*.08,.74)],.0045,blk,steer,seg=8)
for y in (-.055,.055):
    cyl('Bar_Riser',(.425,y,.915),(.40,y,.965),.018,alu,steer); box('Riser_Cap',(.40,y,.982),(.045,.032,.018),alu,steer,None,.006)
box('TFT_Dash',(.462,0,.995),(.024,.14,.075),blk,steer,Matrix.Rotation(-.55,4,'Y'),.008)
box('TFT_Screen',(.450,0,.999),(.003,.118,.055),mat('Dash_Display',(.05,.16,.22),rough=.08,emit=(.02,.22,.3)),steer,Matrix.Rotation(-.55,4,'Y'),.001)
# headlight: bucket, reflector, glass, DRL ring
HL=V((.575,0,.885))
cyl('Lamp_Bucket',HL+V((-.085,0,0)),HL,.062,red_paint,steer,r2=.105,seg=48)
def ring(name,x,r,t,m):
    tube(name,[HL+V((x,r*math.cos(a),r*math.sin(a))) for a in np.linspace(0,2*pi,25)],t,m,steer,seg=8)
cyl('Reflector',HL+V((-.004,0,0)),HL+V((.002,0,0)),.097,alu,steer,seg=48)
cyl('Projector',HL,HL+V((.018,0,0)),.038,blk,steer,seg=32); cyl('Projector_Lens',HL+V((.018,0,0)),HL+V((.028,0,0)),.028,lensw,steer,r2=.018,seg=32)
ring('DRL',.008,.079,.0065,lensw); ring('Bezel',.006,.104,.009,dark)
bm=bmesh.new(); bmesh.ops.create_icosphere(bm,subdivisions=4,radius=1)
bmesh.ops.delete(bm,geom=[f for f in bm.faces if f.calc_center_median().x<.05],context='FACES')
bmesh.ops.transform(bm,matrix=Matrix.Translation(HL+V((.006,0,0)))@Matrix.Diagonal((.038,.102,.102,1)),verts=bm.verts)
obj('Lamp_Glass',bm,screen,steer)
for sg in (1,-1):
    box('Lamp_Bracket',(.52,sg*.108,.875),(.05,.012,.05),dark,steer,None,.004)
    tube('Indicator_Stalk',[(.50,sg*.11,.845),(.51,sg*.17,.84)],.009,blk,steer)
    box('Indicator',(.512,sg*.197,.84),(.05,.052,.024),mat('Amber',(.95,.45,.03),rough=.12,coat=1,emit=(.25,.09,0)),steer,None,.01)
# L-twin cylinders with cooling fins
for nm,a,c in (('Front_Cyl',V((.03,0,.43)),V((.21,0,.52))),('Rear_Cyl',V((-.08,0,.47)),V((-.15,0,.64)))):
    d_=(c-a).normalized(); R=d_.to_track_quat('Z','Y').to_matrix().to_4x4()
    cyl(nm,a,c,.07,engblk,body,seg=24)
    for k in range(11): box(nm+'_Fin',a.lerp(c,.08+k*.083),(.165,.235-.003*k,.0055),cast,body,R,.0015)
    box(nm+'_Head',c+d_*.02,(.155,.215,.055),engblk,body,R,.016)
    box(nm+'_Cam_Cover',c+d_*.06,(.12,.18,.035),wheelm,body,R,.014)
    for sg in (1,-1):
        for dx in (-.045,.045):
            q=c+d_*.02+R.to_3x3()@V((dx,sg*.108,0)); cyl('Head_Bolt',q,q+V((0,sg*.008,0)),.007,brushed,body,seg=6)
# clutch and alternator covers
for sg,r in ((-1,.105),(1,.085)):
    c=V((-.08,0,.405))
    def at(y): return c+V((0,sg*y,0))
    cyl('Case_Cover',at(.10),at(.158),r,engblk,body,seg=56); cyl('Cover_Ring',at(.155),at(.168),r*.80,brushed,body,seg=56)
    cyl('Cover_Core',at(.160),at(.174),r*.64,wheelm,body,seg=56); cyl('Cover_Cap',at(.172),at(.184),r*.24,goldm,body,seg=6)
    for k in range(8):
        a=2*pi*k/8; q=c+V((r*.9*math.cos(a),sg*.158,r*.9*math.sin(a))); cyl('Case_Bolt',q,q+V((0,sg*.008,0)),.0065,brushed,body,seg=6)
        tube('Case_Rib',[c+V((r*f*math.cos(a+.39),sg*.176,r*f*math.sin(a+.39))) for f in (.3,.6)],.0045,cast,body,seg=6)
# exhaust hardware, placed along each muffler's own axis
for i in (38,39):
    w=conv(P[i][1]); mid=w.mean(0); _,_,vt=np.linalg.svd(w-mid); ax=vt[0]*(1 if vt[0][0]<0 else -1)
    t=(w-mid)@ax; rad_=np.linalg.norm((w-mid)-np.outer(t,ax),axis=1).max()
    m_,A_=V(mid),V(ax); lo_,hi_=float(t.min()),float(t.max())
    for f in (.14,.78):
        q=m_+A_*(lo_+(hi_-lo_)*f); cyl('Muffler_Band',q,q+A_*.022,rad_*1.02,dark,body,seg=40)
    q=m_+A_*(hi_-.005); cyl('End_Cap',q,q+A_*.035,rad_*.80,carb,body,r2=rad_*.62,seg=40)
    cyl('End_Bore',q+A_*.02,q+A_*.037,rad_*.36,blk,body,seg=24)
for x,z in ((-.71,.315),):
    for sg in (1,-1):
        box('Axle_Block',(x,sg*.128,z),(.085,.022,.055),alu,swing,None,.008); cyl('Axle_Nut',(x,sg*.138,z),(x,sg*.16,z),.022,goldm,swing,seg=6)
def sprocket(name,c,r,n,m,par):
    bm=bmesh.new()
    pts=[((r+(.007 if i%2 else -.004))*math.cos(pi*i/n),(r+(.007 if i%2 else -.004))*math.sin(pi*i/n)) for i in range(2*n)]
    a=[bm.verts.new((c.x+x,c.y-.004,c.z+z)) for x,z in pts]; b=[bm.verts.new((c.x+x,c.y+.004,c.z+z)) for x,z in pts]
    for i in range(2*n): j=(i+1)%(2*n); bm.faces.new((a[i],a[j],b[j],b[i]))
    bm.faces.new(a); bm.faces.new(b[::-1]); bmesh.ops.recalc_face_normals(bm,faces=bm.faces)
    obj(name,bm,m,par,False)
    for i in range(6):
        an=pi*i/3; q=c+V((r*.55*math.cos(an),.002,r*.55*math.sin(an)))
        cyl(name+'_Hole',q,q+V((0,.004,0)),r*.16,blk,par,seg=12)
sprocket('RSprocket',V((RA.x,.090,RA.z)),.122,42,brushed,rwheel)
# ---------- drivetrain ----------
CY=.090
FS=V((-.06,CY,.40)); r1,r2=.045,.122
fsp=empty('Front_Sprocket',FS,root)
sprocket('FSprocket',FS,.045,15,steel,fsp)
# chain path (x,z)
A=np.array([RA.x,RA.z]); B=np.array([FS.x,FS.z]); dv=B-A; L=np.linalg.norm(dv); th=math.atan2(dv[1],dv[0])
be=math.acos((r2-r1)/L)
path=[]
def arc(c,r,a0,a1):
    for t in np.linspace(a0,a1,80): path.append(c+r*np.array([math.cos(t),math.sin(t)]))
arc(B,r1,th+be,th-be)               # clockwise round front
arc(A,r2,th-be,th+be-2*pi)          # then rear
path.append(path[0]); path=np.array(path)
seg=np.linalg.norm(np.diff(path,axis=0),axis=1); cum=np.r_[0,np.cumsum(seg)]; total=cum[-1]
N=int(round(total/.022)); pitch=total/N
def along(s):
    s%=total; x=np.interp(s,cum,path[:,0]); z=np.interp(s,cum,path[:,1]); return x,z
def linkpose(s):
    a=along(s-pitch/2); b=along(s+pitch/2)
    return V(((a[0]+b[0])/2,CY,(a[1]+b[1])/2)), -math.atan2(b[1]-a[1],b[0]-a[0])
bm=bmesh.new()
for y in (-.008,.008):
    r_=bmesh.ops.create_cube(bm,size=1)['verts']
    bmesh.ops.scale(bm,vec=(pitch*.95,.003,.011),verts=r_); bmesh.ops.translate(bm,vec=(0,y,0),verts=r_)
cyl('',(pitch/2,-.01,0),(pitch/2,.01,0),.0055,None,seg=8,bm=bm)
lk=obj('Chain_Link_000',bm,chainm); links=[]
chainroot=empty('Chain',parent=root)
for i in range(N):
    o=lk if i==0 else bpy.data.objects.new(f'Chain_Link_{i:03d}',lk.data)
    if i: col.objects.link(o)
    o.parent=chainroot; links.append(o)

# ---------- controls ----------
def pedal(name,s,par_loc):
    e=empty(name,par_loc,root)
    tube(name+'_Arm',[par_loc,V(par_loc)+V((.13,s*.012,-.035))],.01,alu,e)
    cyl(name+'_Toe',V(par_loc)+V((.13,s*.0,-.035)),V(par_loc)+V((.13,s*.055,-.035)),.012,rubber,e)
    return e
shift=pedal('Gear_Shifter',1,(-.27,.17,.345)); rbrake=pedal('Rear_Brake_Pedal',-1,(-.27,-.17,.345))
stand=empty('Kickstand',(-.12,.15,.27),root)
tube('Kickstand_Leg',[(-.12,.15,.27),(-.38,.17,.25)],.016,dark,stand)
box('Kickstand_Foot',(-.39,.175,.248),(.07,.05,.016),dark,stand)

# ---------- rider ----------
J={'pelvis':(-.31,0,.915),'waist':(-.18,0,1.01),'chest':(0,0,1.13),'neck':(.14,0,1.195),'head':(.215,0,1.23),'top':(.33,0,1.30)}
for s,k in ((1,'L'),(-1,'R')):
    g=grips[k]
    J.update({'sh'+k:(.09,s*.19,1.165),'el'+k:(.24,s*.285,.965),'wr'+k:(g.x-.065,s*abs(g.y),g.z+.02),'ha'+k:(g.x+.015,g.y,g.z+.005),
              'hip'+k:(-.30,s*.105,.90),'kn'+k:(.085,s*.235,.775),'an'+k:(-.235,s*.215,.47),'toe'+k:(-.10,s*.225,.41)})
J={k:V(v) for k,v in J.items()}
bones=[('Hips','pelvis','waist',None),('Spine','waist','chest','Hips'),('Chest','chest','neck','Spine'),('Neck','neck','head','Chest'),('Head','head','top','Neck')]
for k in 'LR':
    bones+=[('UpperArm_'+k,'sh'+k,'el'+k,'Chest'),('Forearm_'+k,'el'+k,'wr'+k,'UpperArm_'+k),('Hand_'+k,'wr'+k,'ha'+k,'Forearm_'+k),
            ('Thigh_'+k,'hip'+k,'kn'+k,'Hips'),('Shin_'+k,'kn'+k,'an'+k,'Thigh_'+k),('Foot_'+k,'an'+k,'toe'+k,'Shin_'+k)]
ad=bpy.data.armatures.new('RiderRig'); arm=bpy.data.objects.new('Rider',ad); col.objects.link(arm); arm.parent=root
bpy.context.view_layer.objects.active=arm; bpy.ops.object.mode_set(mode='EDIT')
for n,a,b,p in bones:
    e=ad.edit_bones.new(n); e.head=J[a]; e.tail=J[b]
    if p: e.parent=ad.edit_bones[p]
e=ad.edit_bones.new('Visor'); e.head=(.235,0,1.275); e.tail=(.235,.1,1.275); e.parent=ad.edit_bones['Head']
bpy.ops.object.mode_set(mode='OBJECT')
def skin(o,bone=None):
    segs=[(n,J[a],J[b]) for n,a,b,p in bones]
    groups={}
    def g(n):
        if n not in groups: groups[n]=o.vertex_groups.new(name=n)
        return groups[n]
    for v in o.data.vertices:
        if bone: g(bone).add([v.index],1,'REPLACE'); continue
        ds=[]
        for n,a,b in segs:
            if n in('Head',): continue
            ab=b-a; t=max(0,min(1,(v.co-a).dot(ab)/ab.length_squared)); ds.append(((v.co-a-ab*t).length,n))
        ds.sort(); ws=[(n,1/(d_**8+1e-12)) for d_,n in ds[:3]]; tot=sum(w for _,w in ws)
        for n,w in ws:
            if w/tot>.01: g(n).add([v.index],w/tot,'REPLACE')
    md=o.modifiers.new('rig','ARMATURE'); md.object=arm; o.parent=arm
# suit: blended volumes -> voxel remesh
parts=[]
def limb(pts,r,flat=1): 
    o=tube('p',pts,r,suitK,flat=flat,seg=20); parts.append(o)
    for p,rr in ((pts[0],r[0]),(pts[-1],r[-1])):
        bm=bmesh.new(); bmesh.ops.create_icosphere(bm,subdivisions=3,radius=rr*.97,matrix=Matrix.Translation(p)); parts.append(obj('p',bm,suitK))
limb([J['pelvis'],J['waist'],J['chest'],V((.08,0,1.165))],[.118,.094,.142,.105])
limb([J['pelvis']+V((0,-.06,0)),J['pelvis']+V((0,.06,0))],[.115,.115])
limb([V((.06,0,1.17)),J['head']],[.07,.055])
limb([V((-.12,0,1.12)),V((-.02,0,1.20)),V((.06,0,1.205))],[.03,.082,.032])  # aero hump
for k in 'LR':
    sh,el,wr=J['sh'+k],J['el'+k],J['wr'+k]
    limb([J['chest']+V((.05,0,.01)),sh],[.10,.083])
    limb([sh,sh.lerp(el,.4),el],[.076,.058,.047]); limb([el,el.lerp(wr,.35),wr],[.056,.052,.033])
    hp,kn,an=J['hip'+k],J['kn'+k],J['an'+k]
    limb([hp,hp.lerp(kn,.4),kn],[.100,.082,.058]); limb([kn,kn.lerp(an,.35),an],[.066,.064,.045])
bpy.ops.object.select_all(action='DESELECT')
for o in parts: o.select_set(True)
bpy.context.view_layer.objects.active=parts[0]; bpy.ops.object.join(); suit=parts[0]; suit.name='Rider_Suit'
md=suit.modifiers.new('r','REMESH'); md.mode='VOXEL'; md.voxel_size=.008
md=suit.modifiers.new('s','SMOOTH'); md.iterations=3; md.factor=.6
md=suit.modifiers.new('d','DECIMATE'); md.ratio=.4
bpy.ops.object.modifier_apply(modifier='r'); bpy.ops.object.modifier_apply(modifier='s'); bpy.ops.object.modifier_apply(modifier='d')
me=suit.data
# creases
nrm=[v.normal.copy() for v in me.vertices]
for v,n in zip(me.vertices,nrm):
    near=min((v.co-J[j+k]).length for j in('el','kn','hip') for k in 'LR')
    w=math.exp(-(near/.09)**2)
    v.co+=n*(noise.noise(v.co*38)*.006*w+noise.noise(v.co*14)*.0012)
# colours baked after skinning
me.materials.clear()
for m in (suitK,suitR,suitW): me.materials.append(m)
for p in me.polygons:
    c=p.center; mi=0; y=abs(c.y); p.use_smooth=True
    for k in 'LR':
        for a,b,f0,f1,m_ in (('sh','el',.0,.55,1),('el','wr',.25,.8,2),('hip','kn',.25,.8,1),('kn','an',.45,.9,2)):
            A_,B_=J[a+k],J[b+k]; ab=B_-A_; t=(c-A_).dot(ab)/ab.length_squared; off=c-A_-ab*t
            if f0<t<f1 and off.length<.11 and off.y*(1 if k=='L' else -1)>.028: mi=m_
    if .06<y<.15 and c.z>1.1 and c.x>-.12: mi=1
    if c.x<-.05 and c.z>1.08 and y<.055: mi=2
    if c.z>1.03 and -.16<c.x<.05 and .10<y<.15: mi=2
    p.material_index=mi
while me.uv_layers: me.uv_layers.remove(me.uv_layers[0])
boxuv(me,suitK); skin(suit)
def rider_part(o,bone): skin(o,bone)

def bake(o,fn,name,size,rough,coat=0,ntex=None):
    bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active=o
    me=o.data
    while me.uv_layers: me.uv_layers.remove(me.uv_layers[0])
    me.uv_layers.new(name='UVMap')
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=math.radians(66),island_margin=.003); bpy.ops.object.mode_set(mode='OBJECT')
    me=o.data; uv=me.uv_layers[0].data; out=np.zeros((size,size,3)); done=np.zeros((size,size),bool)
    me.calc_loop_triangles()
    for tr in me.loop_triangles:
        q=np.array([uv[l].uv[:] for l in tr.loops])*size; p=np.array([me.vertices[v].co[:] for v in tr.vertices])
        lo=np.clip(np.floor(q.min(0))-2,0,size-1).astype(int); hi=np.clip(np.ceil(q.max(0))+2,0,size-1).astype(int)
        gx,gy=np.meshgrid(np.arange(lo[0],hi[0]+1)+.5,np.arange(lo[1],hi[1]+1)+.5)
        T=np.array([q[1]-q[0],q[2]-q[0]]).T; det=np.linalg.det(T)
        if abs(det)<1e-9: continue
        b=np.linalg.inv(T)@np.array([gx.ravel()-q[0,0],gy.ravel()-q[0,1]]); w=np.array([1-b[0]-b[1],b[0],b[1]])
        inside=w.min(0)>=-.002; near=w.min(0)>-.25
        ix=(gx.ravel()-.5).astype(int); iy=size-1-(gy.ravel()-.5).astype(int)
        m=inside|(near&~done[iy,ix])
        if not m.any(): continue
        out[iy[m],ix[m]]=fn((w[:,m].T)@p); done[iy[inside],ix[inside]]=True
    mm=mat(name,rough=rough,coat=coat,tex=img(name,out))
    if ntex:
        nt=mm.node_tree; b_=nt.nodes['Principled BSDF']
        t=nt.nodes.new('ShaderNodeTexImage'); t.image=ntex
        mp=nt.nodes.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value=(5,5,5); tc=nt.nodes.new('ShaderNodeUVMap'); tc.uv_map='UVMap'
        nn=nt.nodes.new('ShaderNodeNormalMap'); nn.inputs['Strength'].default_value=.12
        nt.links.new(tc.outputs['UV'],mp.inputs['Vector']); nt.links.new(mp.outputs['Vector'],t.inputs['Vector'])
        nt.links.new(t.outputs['Color'],nn.inputs['Color']); nt.links.new(nn.outputs['Normal'],b_.inputs['Normal'])
    me.materials.clear(); me.materials.append(mm)
    for p in me.polygons: p.material_index=0

def suit_colors(c):
    n=len(c); out=np.tile([17.,17,20],(n,1)); x,y,z=c[:,0],np.abs(c[:,1]),c[:,2]
    def put(m,col): out[m]=col
    red=(178,18,28); wht=(226,226,222)
    for k,sg in (('L',1),('R',-1)):
        for a,b,f0,f1,cl in (('sh','el',0,.55,red),('el','wr',.25,.8,wht),('hip','kn',.2,.8,red),('kn','an',.45,.9,wht)):
            A_=np.array(J[a+k]); ab=np.array(J[b+k])-A_; t=(c-A_)@ab/(ab@ab); off=c-A_-np.outer(t,ab)
            r=np.linalg.norm(off,axis=1); side=off[:,1]*sg
            base=(t>f0)&(t<f1)&(r<.115)
            put(base&(side>.030),cl); put(base&(side>.020)&(side<=.030),wht if cl==red else red)
    put((y>.065)&(y<.15)&(z>1.10)&(x>-.12),red)
    put((x<-.05)&(z>1.08)&(y<.055),wht)
    put((z>1.03)&(x>-.16)&(x<.05)&(y>.10)&(y<.15),wht)
    for k,sg in (('L',1),('R',-1)):
        A_=np.array(J['hip'+k]); ab=np.array(J['kn'+k])-A_; t=(c-A_)@ab/(ab@ab); off=c-A_-np.outer(t,ab)
        st=(t>.05)&(t<.95)&(off[:,1]*sg>.04)&(np.linalg.norm(off,axis=1)<.12)
        put(st&(np.abs(off[:,2]-.012-.02*t)<.009),wht)
        put(st&(np.abs(off[:,2]-.030-.02*t)<.004),wht)
    put((np.abs(z-1.02-.55*(x+.1)+1.6*y*y)<.012)&(x>-.2)&(x<.1),red)
    # stitched panel seams
    seam=((np.abs(y-.062)<.0018)|(np.abs(y-.153)<.0018))&(z>1.0)
    seam|=(np.abs(z-.985-.35*x)<.0018)&(x<-.1)
    put(seam,(75,75,80))
    return out
bake(suit,suit_colors,'Leather_Suit',2048,.45,0,leatherN)

for s,k in ((1,'L'),(-1,'R')):
    wr,ha,kn,an,toe,el=J['wr'+k],J['ha'+k],J['kn'+k],J['an'+k],J['toe'+k],J['el'+k]
    rider_part(tube('Glove_'+k,[wr.lerp(el,.22),wr,ha+V((-.015,0,.025))],[.038,.036,.04],suitK,flat=1.25),'Hand_'+k)
    for i in range(4):
        y=(i-1.5)*.021*s
        rider_part(tube('Finger',[ha+V((-.025,y,.035)),ha+V((.022,y,.018)),ha+V((.018,y,-.024))],[.012,.0115,.009],suitK,seg=8),'Hand_'+k)
        rider_part(box('Knuckle_Armour',ha+V((-.018,y,.047)),(.022,.017,.01),suitW if i%2 else suitR),'Hand_'+k)
    rider_part(tube('Thumb',[wr+V((.03,-s*.03,0)),ha+V((-.01,-s*.055,-.018))],[.016,.01],suitK,seg=8),'Hand_'+k)
    rider_part(tube('Boot_'+k,[an+(kn-an)*.38,an,an.lerp(toe,.12)],[.058,.055,.052],suitK),'Shin_'+k)
    rider_part(tube('Boot_Foot_'+k,[an+V((-.035,0,-.015)),an.lerp(toe,.45),toe],[.048,.048,.032],suitK,flat=1.1),'Foot_'+k)
    rider_part(box('Toe_Slider',toe+V((0,s*.027,-.008)),(.05,.018,.022),alu),'Foot_'+k)
    rider_part(box('Shin_Armour',an.lerp(kn,.22)+V((.03,s*.04,.01)),(.04,.025,.10),suitR,rot=(kn-an).to_track_quat('Z','Y').to_matrix().to_4x4()),'Shin_'+k)
    n_=V((.35,s*.93,.05)).normalized()
    rider_part(box('Knee_Slider_'+k,kn+n_*.066,(.08,.026,.062),blk,rot=n_.to_track_quat('Y','Z').to_matrix().to_4x4(),bev=.012),'Shin_'+k)
    rider_part(box('Elbow_Slider_'+k,el+V((-.015,s*.05,-.01)),(.06,.022,.04),blk,bev=.01),'Forearm_'+k)
def shell(name,c,rad,rot,m,bone,cut=-.15):
    bm=bmesh.new(); bmesh.ops.create_icosphere(bm,subdivisions=3,radius=1)
    bmesh.ops.delete(bm,geom=[f for f in bm.faces if f.calc_center_median().z<cut],context='FACES')
    bmesh.ops.transform(bm,matrix=Matrix.Translation(c)@rot@Matrix.Diagonal((*rad,1)),verts=bm.verts)
    o=obj(name,bm,m); o.data.set_sharp_from_angle(angle=.5); skin(o,bone)
def facing(n): return V(n).normalized().to_track_quat('Z','Y').to_matrix().to_4x4()
for sg,k in ((1,'L'),(-1,'R')):
    sh,el,kn,an=J['sh'+k],J['el'+k],J['kn'+k],J['an'+k]
    shell('Shoulder_Cup',sh+V((.004,sg*.045,.038)),(.085,.062,.044),facing((0,sg*.75,.65)),helmK,'UpperArm_'+k)
    shell('Shoulder_Plate',sh+V((.01,sg*.056,.049)),(.055,.036,.040),facing((0,sg*.75,.65)),suitR,'UpperArm_'+k,.2)
    shell('Elbow_Shell',el+V((-.022,sg*.036,-.018)),(.052,.036,.030),facing((-.5,sg*.7,-.4)),helmK,'Forearm_'+k)
    shell('Knee_Cup',kn+V((.045,sg*.03,.01)),(.062,.055,.036),facing((.85,sg*.5,.1)),helmK,'Shin_'+k)
    for f_ in (.35,.52,.69):
        p_=an.lerp(kn,f_*.5)
        shell('Boot_Buckle',p_+V((0,sg*.055,0)),(.022,.030,.012),facing((0,sg,0)),alu if f_>.5 else suitR,'Shin_'+k)
    rot_=(J['toe'+k]-an).to_track_quat('X','Z').to_matrix().to_4x4()
    skin(box('Boot_Sole',an.lerp(J['toe'+k],.55)+V((0,0,-.043)),(.175,.082,.018),blk,rot=rot_,bev=.004),'Foot_'+k)
    skin(box('Heel_Guard',an+V((-.04,sg*.02,-.015)),(.035,.085,.055),suitR,rot=rot_,bev=.006),'Foot_'+k)
    wr=J['wr'+k]
    skin(tube('Gauntlet',[wr.lerp(el,.30),wr.lerp(el,.12),wr],[.046,.043,.037],suitK,flat=1.15),'Forearm_'+k)
    skin(tube('Wrist_Strap',[wr.lerp(el,.14),wr.lerp(el,.08)],.0455,suitR,flat=1.16),'Forearm_'+k)

# helmet
HC=V((.255,0,1.275))
def helmet_shell(name,rx,ry,rz,keep,m,thick,bone,mats=None):
    bm=bmesh.new(); bmesh.ops.create_uvsphere(bm,u_segments=72,v_segments=48,radius=1)
    bmesh.ops.delete(bm,geom=[f for f in bm.faces if not keep(f.calc_center_median())],context='FACES')
    unit=[v.co.copy() for v in bm.verts]
    for v,u in zip(bm.verts,unit):
        x,y,z=u
        chin=max(0,x)*max(0,-z)
        tailf=max(0,-x)**3*max(0,1-abs(z-.25)*2.2)
        v.co=(x*rx+chin*.048-tailf*.028,y*ry*(1-.19*max(0,-z))*(1-.06*max(0,x)),z*rz*(1-.10*max(0,-z))-tailf*.004)
    fm=[]
    if mats:
        for f in bm.faces:
            c=f.calc_center_median(); x,y,z=c.x/rx,c.y/ry,c.z/rz
            i=0
            if z>.55-x*.35 and abs(y)<.22: i=1
            if -.15<z+x*.55<.22 and x<.3: i=1
            if z<-.6 or (.22<=z+x*.55<.3 and x<.3): i=2
            f.material_index=i
    rot=Matrix.Rotation(math.radians(8),4,'Y')
    bmesh.ops.transform(bm,matrix=Matrix.Translation(HC)@rot,verts=bm.verts)
    o=obj(name,bm,mats or m,smooth=True)
    for p in o.data.polygons: p.use_smooth=True
    skin(o,bone); return o
def front(c): return c.x>.36 and -.24+abs(c.y)*.10<c.z<.40-abs(c.y)*.28
def helm_colors(c):
    d=c-np.array(HC); a=math.radians(8)
    x=(d[:,0]*math.cos(a)-d[:,2]*math.sin(a))/.15; y=d[:,1]/.128; z=(d[:,0]*math.sin(a)+d[:,2]*math.cos(a))/.135
    out=np.tile([232.,232,228],(len(c),1)); red=(184,14,24); k=(14,14,16)
    v=z+x*.55
    out[(z>.55-x*.35)&(np.abs(y)<.24)]=red
    out[(z>.55-x*.35)&(np.abs(y)<.07)]=k
    out[(v>-.15)&(v<.22)&(x<.3)]=red
    out[(v>=.22)&(v<.30)&(x<.3)]=k
    out[z<-.6]=k
    side=np.abs(y)>.55
    for i in range(3): out[side&(np.abs(z+.35*x-(.28-i*.11))<.022)&(x<.15)&(x>-.75)]=red if i!=1 else k
    return out
sh_=helmet_shell('Helmet_Shell',.15,.128,.135,lambda c:not front(c) and c.z>-.86,helmW,0,'Head')
bake(sh_,helm_colors,'Helmet_Paint',1024,.18,1)
helmet_shell('Helmet_Liner',.135,.115,.122,lambda c:c.z>-.8,blk,0,'Head')
helmet_shell('Visor',.154,.131,.139,lambda c:c.x>.30 and -.27+abs(c.y)*.10<c.z<.43-abs(c.y)*.28,visor,0,'Visor')
for y_ in (-.045,0,.045):
    skin(box('Chin_Vent',HC+V((.168-abs(y_)*.45,y_,-.082)),(.014,.022,.010),blk,rot=Matrix.Rotation(math.radians(20),4,'Y'),bev=.002),'Head')
for sg in (1,-1):
    skin(box('Top_Vent',HC+V((.055,sg*.042,.130)),(.052,.016,.009),blk,rot=Matrix.Rotation(math.radians(12),4,'Y'),bev=.002),'Head')
bm=bmesh.new()
pts=[HC+V(p) for p in ((-.075,-.075,.108),(-.075,.075,.108),(-.19,.055,.082),(-.19,-.055,.082),(-.085,-.06,.085),(-.085,.06,.085))]
vs=[bm.verts.new(p) for p in pts]
for f in ((0,1,2,3),(4,3,2,5),(0,3,4),(1,5,2),(0,4,5,1)): bm.faces.new([vs[i] for i in f])
bmesh.ops.recalc_face_normals(bm,faces=bm.faces)
skin(obj('Helmet_Spoiler',bm,helmK,smooth=False),'Head')
for s in (1,-1):
    rider_part(cyl('Visor_Pivot',HC+V((-.022,s*.122,.015)),HC+V((-.022,s*.140,.015)),.023,alu),'Head')


def stripe_col(c):
    n=len(c); out=np.tile([150.,6,18],(n,1)); y=np.abs(c[:,1])
    out[(y>.012)&(y<.040)]=(236,236,232); out[(y>.047)&(y<.058)]=(14,14,16); return out
for nm_ in ('Ducati_005','Ducati_009','Ducati_065'):
    o=bpy.data.objects.get(nm_)
    if o:
        bake(o,stripe_col,'Stripes_'+nm_,1024,.22,1,flakeN)
        o.data.materials[0].node_tree.nodes['Principled BSDF'].inputs['Metallic'].default_value=.45

# ---------- animation ----------
rest={b.name:b.matrix_local.copy() for b in ad.bones}
for pb in arm.pose.bones: pb.rotation_mode='QUATERNION'
def aim(name,h,t):
    r=rest[name]; d0=r.col[1].to_3d().normalized(); d1=(t-h).normalized()
    R=d0.rotation_difference(d1).to_matrix()@r.to_3x3()
    M=R.to_4x4(); M.translation=h; return M
def ik(a,c,l1,l2,pole):
    d_=c-a; D=min(d_.length,(l1+l2)*.999); u=d_.normalized()
    x=(l1*l1-l2*l2+D*D)/(2*D); h=math.sqrt(max(l1*l1-x*x,0))
    p=pole-a; p=(p-u*p.dot(u)).normalized()
    return a+u*x+p*h, a+u*D
def pose_rider(lean,steerM,breath,visor_a,frame):
    s=lean  # +1 = left turn
    shift_=V((0,.11*s,-.025*abs(s)))
    des={}
    def follow(n,par,local_rot=None):
        M=des[par]@rest[par].inverted()@rest[n]
        if local_rot is not None:
            h=M.translation.copy(); M=local_rot.to_4x4()@M; M.translation=h
        des[n]=M
    M=Matrix.Rotation(.22*s,4,'X')@rest['Hips'].to_3x3().to_4x4(); M.translation=J['pelvis']+shift_; des['Hips']=M
    follow('Spine','Hips',Matrix.Rotation(.08*s+breath,3,'X' if s else 'Y'))
    follow('Chest','Spine',Matrix.Rotation(breath,3,'Y'))
    follow('Neck','Chest',Matrix.Rotation(-.22*s,3,'X'))
    follow('Head','Neck',Matrix.Rotation(-.30*s,3,'X')@Matrix.Rotation(-.12*s,3,'Z') if s>=0 else Matrix.Rotation(-.30*s,3,'X')@Matrix.Rotation(-.12*s,3,'Z'))
    follow('Visor','Head',Matrix.Rotation(visor_a,3,'Y'))
    for sg,k in ((1,'L'),(-1,'R')):
        inside=max(0,s*sg)
        sh=(des['Chest']@rest['Chest'].inverted())@J['sh'+k]
        wr=steerM@J['wr'+k]; ha=steerM@J['ha'+k]
        l1=(J['el'+k]-J['sh'+k]).length; l2=(J['wr'+k]-J['el'+k]).length
        el,wr2=ik(sh,wr,l1,l2,V((.15,sg*(.6+.2*inside),.8-.2*inside)))
        des['UpperArm_'+k]=aim('UpperArm_'+k,sh,el); des['Forearm_'+k]=aim('Forearm_'+k,el,wr2)
        des['Hand_'+k]=aim('Hand_'+k,wr2,wr2+(ha-wr))
        hp=(des['Hips']@rest['Hips'].inverted())@J['hip'+k]
        l1=(J['kn'+k]-J['hip'+k]).length; l2=(J['an'+k]-J['kn'+k]).length
        pole=J['kn'+k].lerp(V((.02,sg*.75,.55)),inside)
        kn,an=ik(hp,J['an'+k],l1,l2,pole)
        des['Thigh_'+k]=aim('Thigh_'+k,hp,kn); des['Shin_'+k]=aim('Shin_'+k,kn,an)
        des['Foot_'+k]=aim('Foot_'+k,an,an+(J['toe'+k]-J['an'+k]))
    for n,M in des.items():
        b=ad.bones[n]; pb=arm.pose.bones[n]
        if b.parent:
            p=b.parent.name; base=des[p]@rest[p].inverted()@rest[n]
        else: base=rest[n]
        basis=base.inverted()@M
        q=basis.to_quaternion()
        if n in prevq: q.make_compatible(prevq[n])
        prevq[n]=q
        pb.rotation_quaternion=q; pb.location=basis.to_translation()
        pb.keyframe_insert('rotation_quaternion',frame=frame); pb.keyframe_insert('location',frame=frame)


# ---------- seat the rider for the naked bike ----------
grips={'L':V((.316,.262,.982)),'R':V((.316,-.262,.982))}
sv=conv(P[18][1]); near=sv[(np.abs(sv[:,0]+.27)<.08)]
seat_z=float(near[:,2].max())
N={'pelvis':V((-.27,0,seat_z+.072))}
for a_,b_,d_ in (('pelvis','waist',(.40,0,.917)),('waist','chest',(.50,0,.866)),('chest','neck',(.66,0,.751))):
    N[b_]=N[a_]+V(d_).normalized()*(J[b_]-J[a_]).length
N['head']=N['neck']+(J['head']-J['neck']); N['top']=N['head']+(J['top']-J['head'])
des={}
for n,a_,b_,p_ in bones[:3]+[bones[3]]: des[n]=aim(n,N[a_],N[b_])
M=rest['Head'].copy(); M.translation=N['head']; des['Head']=M
des['Visor']=des['Head']@rest['Head'].inverted()@rest['Visor']
for sg,k_ in ((1,'L'),(-1,'R')):
    sh=(des['Chest']@rest['Chest'].inverted())@J['sh'+k_]; g=grips[k_]
    wr=g+V((-.062,0,.022)); ha=g+V((.016,0,.006))
    l1=(J['el'+k_]-J['sh'+k_]).length; l2=(J['wr'+k_]-J['el'+k_]).length
    el,wr=ik(sh,wr,l1,l2,V((-.1,sg*.65,.9)))
    hp=(des['Hips']@rest['Hips'].inverted())@J['hip'+k_]
    l1=(J['kn'+k_]-J['hip'+k_]).length; l2=(J['an'+k_]-J['kn'+k_]).length
    an=V((-.30,sg*.205,.425))
    kn,an=ik(hp,an,l1,l2,V((.5,sg*.55,1.0)))
    toe=an+(J['toe'+k_]-J['an'+k_])
    ha2=wr+(ha-wr).normalized()*(J['ha'+k_]-J['wr'+k_]).length
    for nm,h_,t_ in (('UpperArm_',sh,el),('Forearm_',el,wr),('Hand_',wr,ha2),('Thigh_',hp,kn),('Shin_',kn,an),('Foot_',an,toe)):
        des[nm+k_]=aim(nm+k_,h_,t_)
    N.update({'sh'+k_:sh,'el'+k_:el,'wr'+k_:wr,'ha'+k_:ha2,'hip'+k_:hp,'kn'+k_:kn,'an'+k_:an,'toe'+k_:toe})
print('SEAT',seat_z,'wrist gap',(N['wrL']-grips['L']).length)
for n,Md in des.items():
    bn=ad.bones[n]; pb=arm.pose.bones[n]
    base_=des[bn.parent.name]@rest[bn.parent.name].inverted()@rest[n] if bn.parent else rest[n]
    basis=base_.inverted()@Md; pb.rotation_quaternion=basis.to_quaternion(); pb.location=basis.to_translation()
bpy.context.view_layer.update()
skinned=[o for o in col.objects if o.type=='MESH' and any(m.type=='ARMATURE' for m in o.modifiers)]
dg=bpy.context.evaluated_depsgraph_get()
newm={o:bpy.data.meshes.new_from_object(o.evaluated_get(dg),preserve_all_data_layers=True,depsgraph=dg) for o in skinned}
for o,m_ in newm.items(): o.data=m_
bpy.ops.object.select_all(action='DESELECT'); arm.select_set(True); bpy.context.view_layer.objects.active=arm
bpy.ops.object.mode_set(mode='POSE'); bpy.ops.pose.armature_apply(selected=False); bpy.ops.object.mode_set(mode='OBJECT')
J.update(N); rest={b.name:b.matrix_local.copy() for b in ad.bones}
bpy.context.view_layer.update()
spin=[fwheel,rwheel,fsp]
movers=[root,steer,fsus,fwheel,swing,rwheel,fsp,shift,rbrake,stand]+[bpy.data.objects[n] for n in ('Throttle_Grip','Brake_Lever','Clutch_Lever')]
base={o.name:(o.location.copy(),o.rotation_euler.to_quaternion()) for o in movers}
for o in movers: o.rotation_mode='QUATERNION'; o.location,o.rotation_quaternion=base[o.name]
def smooth(t): t=max(0,min(1,t)); return t*t*(3-2*t)
def track(o,name,action):
    ad_=o.animation_data; t=ad_.nla_tracks.new(); t.name=name; t.strips.new(name,1,action); t.mute=True; ad_.action=None
prevq={}
def clip(name,frames):
    for o in movers+links+[arm]:
        o.animation_data_create(); o.animation_data.action=bpy.data.actions.new(f'{name}_{o.name}')
    prevq.clear(); prevo={}
    for f in range(frames+1):
        t=f/frames; T=f/60
        lean=0; st=0; thr=0; bl=0; cl=0; gs=0; rb=0; ks=0; vz=0; wa=0; ch=0; sus=0; sw=0
        if name!='Controls_Demo':
            ang=2*pi*2*t                      # rear wheel turns
            wa=ang; ch=r2*ang
            ch=round(2*2*pi*r2/pitch)*pitch*t
            sus=.006*math.sin(2*pi*4*t); sw=.008*math.sin(2*pi*4*t+1)
        if name in ('Corner_Left','Corner_Right'):
            sg=1 if name=='Corner_Left' else -1
            k=smooth(t*3.2)*smooth((1-t)*3.2); lean=sg*k; st=sg*.06*k; thr=.5*smooth((t-.55)*4)*smooth((1-t)*4)
            bl=.25*smooth(t*5)*smooth((.4-t)*5)
        if name=='Controls_Demo':
            w=lambda a,b: math.sin(pi*max(0,min(1,(t-a)/(b-a))))
            st=.42*math.sin(2*pi*min(1,t/.25))
            thr=.9*w(.25,.38); bl=w(.38,.48); cl=w(.48,.60); gs=w(.52,.62); rb=w(.62,.72); ks=w(.72,.88); vz=w(.86,1)
            sus=.07*w(.38,.52); sw=.06*w(.62,.74)
        ang_f=wa*.315/.30 if False else wa
        def setq(o,q=None,loc=None):
            l0,q0=base[o.name]; qq=q0@q if q else q0.copy()
            if o.name in prevo: qq.make_compatible(prevo[o.name])
            prevo[o.name]=qq.copy()
            o.rotation_quaternion=qq; o.location=l0+(loc or V((0,0,0)))
            o.keyframe_insert('rotation_quaternion',frame=f+1); o.keyframe_insert('location',frame=f+1)
        Q=lambda ax,a: Matrix.Rotation(a,4,ax).to_quaternion()
        th_=abs(lean)*math.radians(48)
        setq(root,Q('X',-lean*math.radians(48)),V((0,0,.08*(1-math.cos(th_)))))
        setq(steer,Q('Z',st)); setq(fsus,None,base[fsus.name][1].__class__() and V((0,0,sus*.9)))
        # wheels roll forward (+X travel)
        setq(fwheel,Q('Y',wa)); setq(rwheel,Q('Y',wa)); setq(fsp,Q('Y',ch/r1))
        setq(swing,Q('Y',sw))
        setq(bpy.data.objects['Throttle_Grip'],Q('Y',-thr))
        setq(bpy.data.objects['Brake_Lever'],Q('Z',.28*bl))
        setq(bpy.data.objects['Clutch_Lever'],Q('Z',-.28*cl))
        setq(shift,Q('Y',-.18*gs)); setq(rbrake,Q('Y',.16*rb))
        # stowed -> deployed
        setq(stand,Q('X',.30*ks)@Q('Y',-1.25*ks))
        for i,o in enumerate(links):
            loc,a=linkpose(i*pitch+ch); o.rotation_mode='QUATERNION'
            q=Q('Y',a)
            if o.name in prevo: q.make_compatible(prevo[o.name])
            prevo[o.name]=q.copy(); o.location=loc; o.rotation_quaternion=q
            o.keyframe_insert('location',frame=f+1); o.keyframe_insert('rotation_quaternion',frame=f+1)
        l0,q0=base[steer.name]
        rest_m=Matrix.Translation(head)@Matrix.Rotation(-rake,4,'Y')
        steerM=rest_m@Matrix.Rotation(st,4,'Z')@rest_m.inverted()
        pose_rider(lean,steerM,.012*math.sin(2*pi*t),-.75*vz,f+1)
    for o in movers+links+[arm]: track(o,name,o.animation_data.action)
clip('Ride',120); clip('Corner_Left',240); clip('Corner_Right',240); clip('Controls_Demo',480)


# merge static meshes that share a parent, to cut draw calls
from collections import defaultdict
g=defaultdict(list)
for o in list(col.objects):
    if o.type=='MESH' and not o.name.startswith('Chain_Link'):
        skinned=any(m.type=='ARMATURE' for m in o.modifiers)
        g[(o.parent,skinned, o.name.startswith('Visor') and o.name=='Visor')].append(o)
for (p,sk,vis),l in g.items():
    bpy.ops.object.select_all(action='DESELECT')
    for o in l: o.select_set(True)
    bpy.context.view_layer.objects.active=l[0]
    if len(l)>1: bpy.ops.object.join()
    l[0].name=('Visor' if vis else 'Rider_Body') if sk else p.name+'_Mesh'
for a in col.objects:
    if a.animation_data: a.animation_data.action=None
for o in movers:
    o.location,o.rotation_quaternion=base[o.name]
for pb in arm.pose.bones: pb.rotation_quaternion=(1,0,0,0); pb.location=(0,0,0)
for i,o in enumerate(links):
    loc,a=linkpose(i*pitch); o.location=loc; o.rotation_quaternion=Matrix.Rotation(a,4,'Y').to_quaternion()
if not os.environ.get('SKIP_EXPORT'):
    bpy.ops.export_scene.gltf(filepath=OUT,export_format='GLB',export_animation_mode='NLA_TRACKS',export_force_sampling=True,export_apply=False,export_yup=True,export_tangents=False)
print('DONE',flush=True)
