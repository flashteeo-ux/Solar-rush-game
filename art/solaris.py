"""SOLARIS 07 — original twin vector racer. Blender 4.3+
Rebuild with "blender -b -t 2 --python art/solaris.py" from the game folder.
Append "-- path/to/preview-folder" to render rear / top / profile angles.
Blender coordinates X starboard, Y forward, Z up. glTF travels along -Z.
"""
from pathlib import Path
from math import cos, sin, pi, radians
import sys
import bpy
import bmesh
from mathutils import Vector

ROOT = Path(__file__).resolve().parents[1]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version = 0
scene = bpy.context.scene
model = bpy.data.collections.new("Solaris 07")
scene.collection.children.link(model)
parts = []

def material(name, color, metallic=0., rough=.34, gain=0):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    col = tuple(((int(color[i:i+2],16)/255+.055)/1.055)**2.4 for i in (0,2,4)) + (1,)
    mat.diffuse_color = col
    mat.use_backface_culling = True
    bsdf = mat.node_tree.nodes.get('Principled BSDF')
    bsdf.inputs['Base Color'].default_value = col
    bsdf.inputs['Metallic'].default_value = metallic
    bsdf.inputs['Roughness'].default_value = rough
    if gain:
        bsdf.inputs['Emission Color'].default_value = col
        bsdf.inputs['Emission Strength'].default_value = gain
    return mat

white = material('Porcelain', 'fff9ea', .13, .29)
red = material('Vermilion', 'f83218', .14, .3)
gold = material('Amber', 'ffac21', .45, .31)
carbon = material('Carbon', '111521', .23, .52)
chassis = material('Graphite', '292e3e', .49, .38)
steel = material('Titanium', '586176', .68, .34)
metal = material('Piston', '9a9eb1', .81, .32)
brass = material('Burnt', 'bb6233', .62, .35)
canopy = material('Canopy', '172039', .69, .14)
led = material('Plasma', '00dfff', .23, .2, 2.8)
hot = material('Core', '9cfbff', .02, .19, 4)
night = material('Brake', 'ff2611', .16, .19, 3.5)
orange = material('Pulse', 'ff9a16', .18, .21, 3.6)
ink = material('Ink','121421',.1,.4)
blue = material('Ion','0072f6',.1,.4,1.3)

def solid(name, verts, faces, mat, bev=0):
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(verts, [], faces)
    mesh.update()
    if len(faces)>2:
        bm=bmesh.new()
        bm.from_mesh(mesh)
        bmesh.ops.recalc_face_normals(bm,faces=bm.faces[:])
        bm.to_mesh(mesh)
        bm.free()
    mesh.materials.append(mat)
    ob=bpy.data.objects.new(name,mesh)
    model.objects.link(ob)
    parts.append(ob)
    if bev:
        mod = ob.modifiers.new('Edge highlight', 'BEVEL')
        mod.width=bev
        mod.segments=2 if bev >= .025 else 1
        mod.limit_method='ANGLE'
        mod.angle_limit=radians(12)
        mod.harden_normals = True
    return ob

def sections(n, rings, mat, bev=0):
    k,m=len(rings),len(rings[0])
    faces=[tuple(range(m)),tuple(range(m*k-1,m*(k-1)-1,-1))]
    for i in range(k-1):
        for j in range(m):
            a=i*m+j
            b=i*m+((j+1)%m)
            faces.append((a,b,b+m,a+m))
    return solid(n, [p for ring in rings for p in ring], faces,mat,bev)
def panel(n,poly,vector,m,bev=0):
    return sections(n,[poly,[Vector(p)+Vector(vector) for p in poly]],m,bev)
def tab(n,poly,z,thick,m,bev=0):
    return panel(n,[(x,y,z) for x,y in poly],(0,0,thick),m,bev)
def box(n,x,y,z,w,l,h,mat,bev=0):
    return tab(n,[(x+i*w/2,y+j*l/2) for i,j in ((1,1),(1,-1),(-1,-1),(-1,1))],z-h/2,h,mat,bev)
def arch(n, series, mat, bev=0, s=1, cut=.60):
    # longitudinal stations [y, centre, half width, bottom, top]
    return sections(n,[[(s*(x+i*w),y,lo+(hi-lo)*j)
        for i,j in ((-cut,1),(cut,1),(1,.61),(1,.26),(.68,0),(-.68,0),(-1,.26),(-1,.61))]
        for y,x,w,lo,hi in series],mat,bev)

def facet(n,pts,mat):
    return solid(n,pts,[(0,1,2),(2,3,0)] if len(pts)==4 else [tuple(range(len(pts)))],mat)
def mark(n, points, proj, mat):
    vs=[proj(*q) for q in points]
    # Deck markings must face up in a one-sided real-time renderer.
    if sum(a[0]*b[1]-a[1]*b[0] for a,b in zip(vs,vs[1:]+vs[:1])) < 0:
        vs.reverse()
    return facet(n,vs,mat)
def digits(n, proj, m):
    """Hand-drawn signwriting on a normalized 1 by 1 field."""
    glyphs=[
        [(0,.12),(.12,.26),(.12,.75),(0,.88)],
        [(0,.88),(.12,.75),(.15,.81),(.32,.81),(.45,.91),(.36,1),(.09,1)],
        [(.32,.81),(.33,.78),(.33,.22),(.45,.1),(.45,.91)],
        [(0,.12),(.09,0),(.36,0),(.45,.10),(.33,.22),(.30,.19),(.15,.19),(.12,.26)],
        [(.53,.74),(.66,.74),(.66,.81),(1,.81),(1,1),(.53,1)],
        [(.84,.81),(.59,0),(.75,0),(1,.81)],
    ]
    for f in glyphs:
        mark(n,[(x+.126*y-.063,y) for x,y in f],proj,m)

def turbine(s):
    x=s*1.15
    z=-.04
    # Twelve facets with flats along width. Sloped silver lips surround the plasma cavity.
    def points(y,w,h, off):
        return [(x+(u*w),y,z+v*h+off) for u,v in [
            (-.64,1),(.64,1),(.91,.71),(1,.36),(1,-.36),(.91,-.71),
            (.64,-1),(-.64,-1),(-.91,-.71),(-1,-.36),(-1,.36),(-.91,.71)]]
    def shell(n,a,b,w,h,m,scale=1., bev=0, off=0):
        sections(n,[points(a,w,h,off),points(b,w*scale,h*scale,off)],m,bev)
    shell('Exhaust casing',-1.82,-2.56,.612,.51,chassis,.98,.024)
    shell('Manifold',-2.26,-2.70,.633,.514,carbon,.92,.018)
    shell('Vector ring',-2.53,-2.77,.621,.506,steel,.95,.016)
    shell('Heat seam',-2.616,-2.657,.615,.502,brass)
    shell('Coolant',-2.658,-2.678,.613,.502,led)
    shell('Nozzle',-2.702,-2.82,.599,.489,carbon,.967,.009)
    shell('Bezel',-2.74,-2.842,.569,.446,metal,.98,.009)
    shell('Inner liner',-2.79,-2.845,.535,.414,chassis)
    shell('Ion sink',-2.832,-2.85,.511,.379,blue)
    shell('Ion ring',-2.840,-2.856,.498,.366,led)
    shell('Induction',-2.852,-2.86,.437,.300,carbon)
    shell('Pulse rim',-2.857,-2.862,.405,.256,blue)
    shell('Pulse shell',-2.859,-2.868,.373,.229,led)
    shell('Flame',-2.863,-2.873,.320,.168,hot)
    for i in [0,1,2,3,4,5,6,7,8,9,10,11]:
        # Short fins around the ventral nozzle, like a variable geometry jet.
        u,v=points(-2.675,.608,.497,0)[i],points(-2.675,.608,.497,0)[(i+1)%12]
        r,t=points(-2.823,.592,.487,0)[i],points(-2.823,.592,.487,0)[(i+1)%12]
        def lerp(a,b,f): return Vector(a).lerp(Vector(b),f)
        normal=(lerp(u,v,.5)-Vector((x,-2.675,z))).normalized()
        for j in range(3 if i%6==0 else 1):
            q=3 if i%6==0 else 1
            a=(j+.085)/q
            b=(j+.915)/q
            panel('Rotor petals',[lerp(u,v,a),lerp(u,v,b),lerp(r,t,b-.03),lerp(r,t,a+.03)],normal*.017,steel,.006)
    for i in (-1,1):
        box('Flow vane',x+i*.477,-2.864,z,.026,.02,.25,steel,.005)

# Central carbon spine, from the diffuser to the tip.
arch('Monocoque',[
 (-2.46,0,.54,-.40,.20),(-1.86,0,.80,-.54,.38),(-.58,0,1.06,-.53,.48),
 (.75,0,.91,-.44,.32),(2.38,0,.51,-.33,.139),(3.40,0,.19,-.18,.00)
],carbon,.035)
arch('Keel',[
 (-2.31,0,.36,-.58,-.32),(-1,0,.58,-.59,-.38),(.7,0,.59,-.49,-.22),(2.40,0,.35,-.35,-.14)
],chassis,.03)
arch('Red splitter',[(1.39,0,.795,-.34,.04),(2.54,0,.512,-.30,-.05),(3.465,0,.196,-.18,-.058)],red,.024)
arch('Chin',[ (1.8,0,.686,-.19,.265),(2.42,0,.565,-.169,.19),(3.468,0,.18,-.08,.03)],white,.021)
arch('Bonnet',[(.97,0,.806,-.11,.374),(1.82,0,.692,-.09,.293),(2.36,0,.551,-.084,.193)],white,.024)
arch('Canopy rim',[(-1.00,0,.53,.26,.644),(-.27,0,.677,.22,.770),(.50,0,.616,.19,.692),
    (1.23,0,.493,.21,.53),(2.11,0,.325,.135,.236)],gold,.018,cut=.52)
arch('Seal', [(-1.13,0,.52,.32,.65),(-.35,0,.694,.26,.876),(.51,0,.640,.225,.771),
    (1.23,0,.505,.241,.589),(2.10,0,.296,.193,.258)],carbon,.02,cut=.52)
arch('Cockpit', [(-.96,0,.494,.38,.715),(-.38,0,.668,.304,.948),(.39,0,.616,.33,.88),
    (1.22,0,.497,.26,.62),(1.96,0,.282,.235,.289)],canopy,.036,cut=.54)
arch('Roll hoop',[(-.91,0,.58,.34,.760),(-.43,0,.703,.30,.955),(-.324,0,.69,.31,.948)],red,.024,cut=.54)
arch('Seal', [(-.402,0,.677,.32,.956),(-.354,0,.685,.32,.953)],carbon,.005,cut=.54)
# Nose stripe shaped to each sloped panel.
for y1,y2,h1,h2,w1,w2 in [(1.80,2.36,.296,.195,.16,.15),(2.36,3.43,.202,.036,.15,.074)]:
    facet('Signal stripe',[(-w1,y1,h1+.006),(w1,y1,h1+.006),(w2,y2,h2+.006),(-w2,y2,h2+.006)],red)

for s in (-1,1):
    turbine(s)
    # Rib along the outside of the cockpit and the forward hull.
    arch('Hip',[
       (-1.64,.81,.38,-.36,.29),(-.72,.89,.48,-.33,.32),(.29,.844,.39,-.284,.253),
       (1.58,.653,.27,-.21,.12),(2.70,.434,.121,-.143,.048)
    ],chassis,.03,s)
    arch('Flank',[
       (-1.44,.665,.19,.143,.456),(-.42,.755,.151,.105,.466),
       (1.00,.660,.13,.103,.365),(1.9,.502,.116,.072,.245),(2.90,.29,.103,-.06,.106)
    ],white,.018,s)
    # Aero fork, upper/lower lip.
    def terrace(n,pts,z,h,m,b=.01):
        tab(n,[(x*s,y) for x,y in pts],z,h,m,b)
    terrace('Canard base',[(.44,2.67),(.62,2.6),(1.39,.78),(.95,.96),(.62,1.39)],-.23,.146,carbon)
    terrace('Canard shell',[(.47,2.80),(.62,2.74),(1.42,.83),(1.09,.98),(.62,1.65)],-.105,.136,white,.022)
    terrace('Canard edge',[(.64,2.70),(.76,2.56),(1.473,.724),(1.249,.891),(1.16,1.26)],-.118,.164,red,.015)
    terrace('Canard gold',[(.930,1.45),(1.056,1.435),(1.13,1.275),(1.010,1.30)],.032,.005,gold,.002)
    # Contrasting diagonal racing livery at the forward winglet.
    for i in range(2):
        x=1.049+i*.056
        y=1.741-i*.142
        terrace('Forward band',[(x-.12,y-.011),(x+.013,y+.016),(x+.044,y-.064),(x-.08,y-.097)],.047,.004,ink,.001)
    arch('Front light',[(2.522,.464,.049,-.008,.089),(2.900,.292,.040,.005,.060)],hot,.006,s)
    # Swept delta aerofoil, mechanical support underneath.
    terrace('Delta spar',[(.59,1.44),(.99,1.20),(2.142,-1.08),(2.23,-2.258),
                         (1.58,-2.01),(.81,-1.38)],-.239,.303,carbon,.034)
    terrace('Outer delta',[(1.00,.902),(1.26,.596),(2.30,-1.415),(2.32,-2.337),
                        (1.91,-2.12),(1.66,-1.52)],-.175,.203,chassis,.022)
    terrace('Blade',[(1.094,1.102),(1.30,.789),(2.326,-1.412),(2.326,-1.668),
                     (1.796,-1.103),(1.30,-.05)],-.058,.213,white,.018)
    terrace('Blade edge',[(1.44,.51),(2.36,-1.24),(2.35,-2.44),(2.063,-2.223),(2.084,-1.253)],-.153,.235,red,.018)
    terrace('Chevron',[(2.105,-1.274),(2.32,-1.571),(2.32,-2.09),(2.07,-1.829)],.083,.016,carbon,.006)
    terrace('Chevron',[(2.09,-1.91),(2.32,-2.14),(2.32,-2.258),(2.09,-2.01)],.083,.016,gold,.002)
    box('Nav',s*2.273,-2.359,-.019,.123,.093,.084,night,.012)
    # Shoulders enclose a substantial rear engine with an uncovered hot tail.
    arch('Nacelle',[
       (-2.29,1.15,.653,-.52,.454),(-1.83,1.14,.70,-.555,.465),
       (-.71,1.15,.665,-.493,.446),(.346,1.04,.515,-.356,.282),(1.01,.946,.31,-.196,.176)
       ],chassis,.032,s)
    arch('Ventral shell',[
       (-2.361,1.210,.60,-.519,-.19),(-1.59,1.255,.709,-.578,-.132),
       (-.632,1.23,.692,-.518,-.133),(.426,1.05,.461,-.389,-.15)
       ],white,.025,s)
    arch('Lateral armor',[
       (-2.511,1.692,.131,-.299,.23),(-1.68,1.75,.249,-.256,.32),
       (-.644,1.693,.212,-.225,.29),(.690,1.162,.216,-.205,.22)
       ],red,.021,s)
    arch('Intake',[
        (-2.445,1.189,.57,.11,.464),(-2.109,1.201,.616,.18,.505),
        (-1.404,1.22,.676,.161,.548),(-.284,1.135,.60,.120,.481),(.766,.946,.355,.08,.302)
       ],carbon,.025,s)
    # Exhaust cooling slats and upper shell with diagonal brand stripes.
    for i in range(4):
        y=-2.466+i*.102
        box('Engine louvers',s*1.14,y,.486+i*.012,.638,.062,.056,steel if i%3 else metal,.007)
    arch('Shoulder panel',[
        (-2.036,1.18,.644,.19,.54),(-1.447,1.223,.706,.17,.592),
        (-.307,1.13,.63,.129,.522),(.70,.959,.421,.08,.340),
        (1.46,.774,.244,.003,.240)
        ],white,.02,s,cut=.66)
    # livery station widths measured from the central seam in the shoulder cap
    for y0,y1,z0,z1,x0,x1,w0,w1 in [
        (-2.023,-1.447,.54,.592,1.18,1.223,.644,.706),
        (-1.447,-.307,.592,.522,1.223,1.13,.706,.63),
        (-.307,.70,.522,.340,1.13,.959,.63,.421),
        (.70,1.443,.340,.242,.959,.774,.421,.244)
    ]:
        def stripe(a,b,mat):
            mark('Livery',[(x0+a*w0,y0,z0),(x0+b*w0,y0,z0),(x1+b*w1,y1,z1),(x1+a*w1,y1,z1)],
                   lambda x,y,z: (s*x,y,z+.0055),mat)
        stripe(.037,.651,red)
        stripe(-.105,-.049,carbon)
    for i in range(3):
        y=-1.835+i*.168
        z=.54+(y+2.036)*.0883
        mark('Scallops',[(.804,.0),(1.012,.0),(1.065,.091),(.842,.091)],
             lambda x,d:(x*s,y+d,z+.005+d*.088),ink)
    for idx in range(3):
        y=-.842+idx*.29
        x0=1.381-idx*.021
        z0=.522-(y+.307)*.0614
        mark('Solar crest',[(0,.00),(.154,.0),(.057,.193),(-.097,.193)],
             lambda x,d:((x0+x)*s,y+d,z0+.011-d*.0614),white)
    # Swept rudders lean outward. Their root is a dark housing holding heat-dissipation tubes.
    arch('Rudder mount',[
        (-2.667,1.703,.111,.048,.362),(-2.072,1.748,.187,.017,.462),
        (-1.357,1.826,.189,.116,.433),(-.476,1.682,.128,.111,.272)
    ],carbon,.019,s)
    def rudder(n,poly,m,depth,off=0):
        panel(n,[(s*(1.604+.511*z+off),y,z+.19*max(0,z-.3)) for y,z in poly],(s*depth,0,0),m,.012 if depth>.05 else .003)
    rudder('Rudder spar',[(-.543,.201),(-1.491,.775),(-2.855,1.116),(-2.470,.32),(-2.163,.228)],chassis,.147)
    rudder('Rudder blade',[(-.402,.222),(-1.641,.943),(-2.823,1.117),(-2.451,.528),(-1.412,.328)],white,.171,-.016)
    rudder('Rudder edge',[(-1.612,.946),(-2.046,1.151),(-2.971,1.185),(-2.723,.788),(-2.31,.762)],red,.194,-.025)
    for j in range(2):
        y0=-2.66+j*.175
        for off in (-.032,.169):
            rudder('Fin pinstripes',[(y0,.847),(y0+.082,.849),(y0-.056,1.09),(y0-.143,1.09)],white,.008,off)
    rudder('Rudder hinge',[(-1.626,.349),(-2.595,.461),(-2.498,.332),(-1.732,.213)],steel,.177,-.016)
    rudder('Rudder light',[(-2.593,.681),(-2.770,.821),(-2.573,.464),(-2.483,.455)],night,.166,-.011)
    # Supports, links and colour breaks at the root of the fins.
    for i in range(3):
        arch('Hydraulic',[
          (-2.535,1.735+i*.064,.037,.172-.108*i,.249-.108*i),
          (-1.938,1.828+i*.071,.037,.236-.108*i,.308-.108*i)
        ], metal if i!=1 else brass,.007,s)
    for i in range(3):
        box('Stator link',s*(1.286+i*.225),-2.498,.416-i*.049,.061,.091,.105,gold if i==2 else brass,.006)
    # Gold heat sink fins in the shoulder vents.
    for j in (-1,1):
        box('Manifold rail',s*(1.140+j*.343),-2.269,.501,.033,.435,.047,gold,.006)
    # Rear-facing brake / position lights at the inner side of each nacelle.
    box('Flank warning',s*.593,-2.523,.196,.097,.073,.315,night,.017)
    box('Ventral link',s*.611,-2.467,-.178,.128,.180,.261,steel,.008)
    for i in range(3):
        box('Grille',s*.674,-2.522,-.033-i*.078,.153,.099,.039,brass,.005)

# Engine deck in the middle. Broad number field sweeps down towards the aerodynamic tail.
arch('Dorsal frame',[
    (-2.575,0,.515,-.177,.314),(-2.12,0,.687,.05,.473),(-1.16,0,.739,.074,.66),(-.522,0,.658,.250,.889)
],chassis,.020,cut=.74)
arch('Tail cover',[
    (-2.46,0,.577,.168,.40),(-1.06,0,.751,.221,.742),(-.591,0,.603,.401,.858)
],white,.025,cut=.76)
for s in (-1,1):
    mark('Pinstripe',[(.370,-2.44),(.428,-2.44),(.567,-1.058),(.499,-1.058)],
        lambda x,y:(x*s,y,.407+(y+2.46)*.2443),red)
digits('Number 07',lambda x,y:(.018+(x-.5)*.710,-2.243+y*1.025, .408+(.217+y*1.025)*.2443),ink)
for i in range(3):
    box('Heat vents',0,-.989+i*.117,.768+i*.028,.818-i*.039,.076,.021,carbon,.009)
box('Rear display',0,-2.470,.018,1.011,.258,.399,carbon,.052)
for s in (-1,1):
    def rear(n,coords,mat,depth):
        panel(n,[(s*x,-2.604,z) for x,z in coords],(0,-depth,0),mat,.006)
    rear('Rear lamp',[(0,.022),(.47,.159),(.47,.053),(0,-.049)],night,.036)
    rear('Rear lamp strip',[(0,.025),(.466,.163),(.466,.143),(0,.002)],orange,.042)
    rear('Rear lamp',[(.124,-.076),(.468,.000),(.468,-.036),(.124,-.114)],night,.025)
box('Splitter',0,-2.460,-.255,1.16,.300,.078,red,.018)
for i in range(-3,4):
    panel('Diffuser',[(i*.154,-1.833,-.332),(i*.154,-2.640,-.239),(i*.154,-2.467,-.534),(i*.154,-2.033,-.49)],(.033,0,0),steel,.007)

# Keep an editable original, batch the render meshes to one draw per finish in the GLB.
scene.world=bpy.data.worlds.new("Solaris World")
scene.world.color=(.48,.52,.65)
for a in bpy.context.screen.areas:
    if a.type=='VIEW_3D':
        a.spaces.active.shading.color_type='MATERIAL'
        a.spaces.active.overlay.show_overlays=False
        a.spaces.active.region_3d.view_rotation=(Vector((0,0,0))-Vector((3.5,-8,4.8))).to_track_quat('-Z','Y')
        a.spaces.active.region_3d.view_distance=10
bpy.ops.wm.save_as_mainfile(filepath=str(ROOT/'art'/'solaris.blend'),compress=True)
bpy.ops.object.select_all(action='SELECT')
bpy.context.view_layer.objects.active=parts[0]
bpy.ops.object.convert(target='MESH')
bpy.ops.object.join()
bpy.context.object.name='Solaris 07'
bpy.ops.export_scene.gltf(filepath=str(ROOT/'public'/'models'/'solaris.glb'),use_selection=True,export_format='GLB',export_yup=True,export_texcoords=False,export_cameras=False,export_lights=False,export_animations=False)

if '--' in sys.argv:
    out=Path(sys.argv[sys.argv.index('--')+1])
    out.mkdir(parents=True,exist_ok=True)
    scene.render.engine='CYCLES'
    scene.cycles.samples=8
    scene.cycles.use_denoising=False
    scene.cycles.max_bounces=4
    scene.render.resolution_x,scene.render.resolution_y=1080,730
    scene.render.resolution_percentage=100
    scene.view_settings.view_transform='AgX'
    scene.view_settings.look='AgX - Medium High Contrast'
    scene.view_settings.exposure=.12
    for name, loc, color, power, size in [
        ('Sun',(-3.0,4.5,5), (1,.66,.38),1100,4),
        ('Side',(7,-2,2.), (.64,.85,1),650,4),
        ('Sky',(-4,-2,7), (.88,.93,1),425,3)]:
        lamp=bpy.data.lights.new(name,'AREA')
        lamp.color=color
        lamp.energy=power
        lamp.shape='DISK'
        lamp.size=size
        li=bpy.data.objects.new(name,lamp)
        scene.collection.objects.link(li)
        li.location=loc
        li.rotation_euler=(Vector((0,0,0))-li.location).to_track_quat('-Z','Y').to_euler()
    floor=material('Floor','31364d',.18,.55)
    box('Base',0,0,-1.04,110,110,.1,floor)
    cam=bpy.data.objects.new('Camera',bpy.data.cameras.new('Camera'))
    scene.collection.objects.link(cam)
    scene.camera=cam
    for name,loc,focal in [
        ('rear',(5.9,-9.3,5.55),45),
        ('top',(0,-.4,13),42),
        ('chase',(0,-9.7,3.05),43),
        ('front',(-7,8,3.3),44),
    ]:
        cam.location=loc
        cam.rotation_euler=(Vector((0,-.55 if name!='top' else .23,.1))-cam.location).to_track_quat('-Z','Y').to_euler()
        cam.data.lens=focal
        scene.render.filepath=str(out/(name+'.png'))
        bpy.ops.render.render(write_still=True)
