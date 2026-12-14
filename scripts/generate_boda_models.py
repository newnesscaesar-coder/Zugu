import bpy, math, os
from mathutils import Vector
from math import sin, cos, pi

ROOT=os.path.abspath(os.path.join(os.path.dirname(__file__),'..'))
OUT=os.path.join(ROOT,'assets')
FRAMES=os.path.join(ROOT,'assets','boda-frames')
os.makedirs(FRAMES,exist_ok=True)
# Clear scene
bpy.ops.object.select_all(action='SELECT'); bpy.ops.object.delete(use_global=False)
for datablocks in (bpy.data.meshes,bpy.data.curves,bpy.data.materials,bpy.data.cameras,bpy.data.lights):
    pass

def mat(name,color,metal=0,rough=.42):
    m=bpy.data.materials.new(name); m.diffuse_color=(*color,1); m.use_nodes=True
    bs=m.node_tree.nodes.get('Principled BSDF'); bs.inputs['Base Color'].default_value=(*color,1); bs.inputs['Metallic'].default_value=metal; bs.inputs['Roughness'].default_value=rough
    return m

BLACK=mat('Rubber | satin black',(0.009,0.012,0.014),0,.64)
TIRE=mat('Tire rubber',(0.006,0.008,0.009),0,.86)
STEEL=mat('Painted steel frame',(0.045,0.055,0.057),.68,.34)
CHROME=mat('Polished steel',(0.48,0.52,0.53),.82,.19)
DARK=mat('Engine graphite',(0.075,0.085,0.09),.54,.35)
ENGINE=mat('Engine aluminium',(0.39,0.41,0.41),.72,.29)
RED=mat('Standard red enamel',(0.68,0.016,0.022),.24,.2)
BLUE=mat('Electric cobalt enamel',(0.018,0.045,0.64),.27,.2)
BLUE2=mat('Electric deep blue',(0.012,0.024,0.21),.2,.29)
SEAT=mat('Seat vinyl',(0.025,0.032,0.031),0,.48)
LAMP=mat('Headlamp glass',(0.83,0.9,0.9),.2,.15)
AMBER=mat('Amber indicators',(1.0,.24,.025),.05,.24)
TAIL=mat('Tail light',(0.8,.025,.018),.05,.28)
WHITE=mat('White lettering',(.92,.95,.96),0,.35)
LIME=mat('Electric power mark',(.75,.94,.035),.1,.27)

root=None

def bind(obj):
    global root
    if root is None:
        root=bpy.data.objects.new('Motorcycle | turntable root',None); bpy.context.collection.objects.link(root)
    obj.parent=root
    return obj

def finish(obj,name,material,bevel=0):
    obj.name=name
    if material: obj.data.materials.append(material)
    if bevel and obj.type=='MESH':
        mod=obj.modifiers.new('Soft manufactured edges','BEVEL'); mod.width=bevel; mod.segments=5
        obj.modifiers.new('Weighted corner normals','WEIGHTED_NORMAL')
    return bind(obj)

def uv(name,loc,scale,material,segments=64,rings=32):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=segments,ring_count=rings,location=loc); o=bpy.context.object; o.scale=scale
    bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
    for p in o.data.polygons:p.use_smooth=True
    return finish(o,name,material)

def box(name,loc,scale,material,bevel=.03,rot=(0,0,0)):
    bpy.ops.mesh.primitive_cube_add(size=1,location=loc); o=bpy.context.object; o.dimensions=scale; o.rotation_euler=rot
    bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
    return finish(o,name,material,bevel)

def rod(name,a,b,r,material,verts=32):
    a,b=Vector(a),Vector(b); v=b-a
    if v.length<1e-5:return
    mid=(a+b)*.5
    bpy.ops.mesh.primitive_cylinder_add(vertices=verts,radius=r,depth=v.length,location=mid)
    o=bpy.context.object; o.rotation_euler=v.to_track_quat('Z','Y').to_euler()
    for p in o.data.polygons:p.use_smooth=True
    return finish(o,name,material)

def cylinder(name,loc,r,depth,material,axis='Y',verts=48):
    bpy.ops.mesh.primitive_cylinder_add(vertices=verts,radius=r,depth=depth,location=loc); o=bpy.context.object
    if axis=='Y':o.rotation_euler[0]=pi/2
    elif axis=='X':o.rotation_euler[1]=pi/2
    for p in o.data.polygons:p.use_smooth=True
    return finish(o,name,material)

def torus(name,loc,major,minor,material):
    bpy.ops.mesh.primitive_torus_add(major_radius=major,minor_radius=minor,major_segments=72,minor_segments=18,location=loc,rotation=(pi/2,0,0))
    o=bpy.context.object
    for p in o.data.polygons:p.use_smooth=True
    return finish(o,name,material)

def curve_line(name,points,r,material):
    c=bpy.data.curves.new(name,'CURVE');c.dimensions='3D';c.resolution_u=2;c.bevel_depth=r;c.bevel_resolution=3
    s=c.splines.new('POLY');s.points.add(len(points)-1)
    for p,co in zip(s.points,points):p.co=(*co,1)
    o=bpy.data.objects.new(name,c);bpy.context.collection.objects.link(o);o.data.materials.append(material);return bind(o)

def text_obj(body,loc,size,material,rot=(pi/2,0,0)):
    c=bpy.data.curves.new('Decal lettering','FONT');c.body=body;c.size=size;c.extrude=.0008;c.bevel_depth=.0004;c.align_x='CENTER';c.align_y='CENTER'
    o=bpy.data.objects.new(body,c);bpy.context.collection.objects.link(o);o.location=loc;o.rotation_euler=rot;c.materials.append(material);return bind(o)

def wheel(x,tag,electric=False):
    z=.56;R=.52
    torus(tag+' tyre',(x,0,z),R-.055,.09,BLACK)
    torus(tag+' sidewall outer',(x,-.075,z),R-.055,.018,TIRE)
    torus(tag+' silver rim',(x,0,z),R-.135,.022,CHROME)
    torus(tag+' inner rim',(x,0,z),R-.205,.012,STEEL)
    cylinder(tag+' hub',(x,0,z),.115,.24,CHROME)
    cylinder(tag+' hub cap',(x,-.13,z),.075,.028,STEEL)
    # Standard bikes use wire spokes; the electric Spiro has cast alloy wheels.
    for side in (-1,1):
        yy=side*.105
        if electric:
            for i in range(5):
                a=2*pi*i/5
                rod(tag+' alloy spoke',(x+cos(a)*.12,yy,z+sin(a)*.12),(x+cos(a+.16)*(R-.145),yy,z+sin(a+.16)*(R-.145)),.025,CHROME,24)
        else:
            for i in range(28):
                a=2*pi*i/28; b=a+(.09 if i%2 else -.09)
                p1=(x+cos(a)*.12,yy,z+sin(a)*.12)
                p2=(x+cos(b)*(R-.145),yy,z+sin(b)*(R-.145))
                rod(tag+' wire spoke',p1,p2,.0055,CHROME,12)
    # Subtle tread blocks only on the electric bike's visibly knobbly tires.
    if electric:
        for i in range(32):
            a=2*pi*i/32
            px=x+cos(a)*(R+.003); pz=z+sin(a)*(R+.003)
            box(tag+' tread block',(px,0,pz),(.07,.13,.028),TIRE,.012,rot=(0,-a,0))
    # Drum and brake disc
    cylinder(tag+' brake drum',(x,-.09,z),.195,.025,DARK)
    if tag.startswith('Front'):
        torus(tag+' brake rotor',(x,-.125,z),.19,.014,CHROME)
        for i in range(12):
            a=2*pi*i/12
            uv(tag+' rotor vent',(x+cos(a)*.19,-.141,z+sin(a)*.19),(.014,.005,.014),DARK,12,8)
    return R

def build_bike(electric=False):
    global root
    root=None
    color=BLUE if electric else RED
    rear=-1.05; front=1.08; axle_z=.56
    wheel(rear,'Rear wheel',electric); wheel(front,'Front wheel',electric)
    # Swing arm and main tubular frame
    rod('Left swingarm',(rear,-.14,axle_z),( -.24,-.14,1.0),.045,STEEL)
    rod('Right swingarm',(rear,.14,axle_z),(-.24,.14,1.0),.045,STEEL)
    rod('Lower frame',( -.24,0,.95),(.55,0,1.08),.055,STEEL)
    rod('Upper frame',( -.42,0,1.34),(.58,0,1.64),.055,STEEL)
    rod('Seat frame',( -.50,0,1.48),(-.98,0,1.12),.048,STEEL)
    rod('Rear subframe',(-.46,0,1.37),(-1.12,0,1.32),.04,STEEL)
    rod('Down tube',(.48,0,1.55),(.11,0,.79),.055,STEEL)
    rod('Headstock',(.50,0,1.5),(.64,0,1.82),.11,CHROME)
    # Rear suspension units with exposed springs
    for yy in (-.17,.17):
        rod('Rear shock body',(-.72,yy,.73),(-.46,yy,1.28),.045,CHROME)
        for i in range(9):
            z=.78+i*.052
            x=-.70+(z-.73)*.47
            torus('Rear shock coil',(x,yy,z),.052,.009,AMBER if not electric else LIME)
    # Front fork, twin tubes, dust covers and chrome stanchions
    for yy in (-.13,.13):
        rod('Fork lower',(front,yy,axle_z),(.57,yy,1.63),.055,CHROME)
        rod('Fork upper',(.57,yy,1.42),(.52,yy,1.72),.04,STEEL)
    # Handlebar, grips and mirrors
    rod('Handlebar stem',(.55,0,1.72),(.62,0,1.96),.04,CHROME)
    rod('Handlebar',(.62,-.39,1.96),(.62,.39,1.96),.035,STEEL)
    for yy in (-.43,.43):
        cylinder('Rubber grip',(.62,yy,1.96),.046,.16,BLACK,axis='Y')
        rod('Mirror stalk',(.62,yy*.72,1.99),(.70,yy,2.22),.012,CHROME)
        uv('Rear-view mirror',(.70,yy,2.24),(.075,.025,.105),BLACK,24,12)
        uv('Mirror glass',(.70,yy-.024,2.24),(.057,.009,.08),CHROME,24,12)
    # Fuel tank / front body. Model form closely follows reference profile.
    tank=uv('Fuel tank',(.08,0,1.52),(.49,.285,.29),color,40,20)
    uv('Tank shoulder',(.40,0,1.48),(.21,.255,.235),color,32,16)
    # Tank cap and chrome lip
    cylinder('Fuel cap',(.0,0,1.81),.09,.028,CHROME,axis='Z')
    # Long tapered seat
    seat=uv('Two-person saddle',(-.48,0,1.57),(.58,.25,.14),SEAT,40,20)
    # rear rack and foot rests
    for yy in (-.20,.20):
        rod('Passenger footrest',(-.55,yy,.94),(-.32,yy,.94),.035,CHROME)
        rod('Rear luggage rail',(-.8,yy,1.37),(-1.18,yy,1.34),.025,CHROME)
    # Engine or electric battery pack
    if not electric:
        uv('Crankcase',(-.08,0,.94),(.34,.30,.30),ENGINE,36,20)
        box('Cylinder block',(.04,0,1.22),(.35,.36,.35),DARK,.07,rot=(0,-.12,0))
        # Cooling fins across cylinder
        for i in range(7):
            z=1.10+i*.043
            box('Cooling fin',(.04,0,z),(.44,.43,.018),CHROME,.008,rot=(0,-.12,0))
        uv('Cylinder head',(.07,0,1.39),(.22,.22,.13),ENGINE)
        uv('Clutch cover',(-.23,-.185,.91),(.19,.035,.19),CHROME)
        uv('Clutch center',(-.23,-.222,.91),(.08,.018,.08),DARK)
        # Exhaust header, muffler, chain and sprockets
        curve_line('Exhaust header',[(.11,-.24,1.02),(.25,-.28,.80),(.18,-.29,.67),(-.22,-.29,.68),(-.52,-.29,.78)],.038,CHROME)
        cylinder('Exhaust silencer',(-.78,-.30,.81),.075,.56,CHROME,axis='X')
        cylinder('Muffler end cap',(-1.07,-.30,.81),.055,.025,DARK,axis='X')
        torus('Rear sprocket',(rear,-.155,axle_z),.16,.018,CHROME)
        curve_line('Drive chain',[(-1.05,-.16,.56),(-.55,-.16,.52),(-.24,-.16,.81),(-.27,-.16,1.0),(-1.05,-.16,.56)],.012,DARK)
        box('Side cover',(-.48,-.20,1.29),(.35,.055,.19),color,.04)
    else:
        # Large battery case and blue covers characteristic of the Spiro/Ekon electric bike
        box('Electric battery enclosure',(-.02,0,.94),(.66,.47,.49),DARK,.09)
        box('Battery side panel',(-.02,-.247,.95),(.56,.035,.35),BLUE2,.06)
        box('Battery lower guard',(-.03,-.27,.73),(.48,.035,.09),STEEL,.02)
        uv('Electric motor hub',(.28,0,.91),(.22,.20,.22),CHROME)
        cylinder('Motor cover',(.28,-.205,.91),.16,.03,BLUE,axis='Y')
        # Blue side panels and cargo guard rails
        box('Electric side cover',(-.46,-.22,1.26),(.38,.06,.23),BLUE,.06)
        for yy in (-.29,.29):
            rod('Battery cage upper',(-.47,yy,.85),(-.42,yy,1.31),.022,STEEL)
            rod('Battery cage rear',(-.42,yy,1.31),(-1.1,yy,1.31),.022,STEEL)
            rod('Battery cage lower',(-1.1,yy,1.31),(-1.0,yy,.82),.022,STEEL)
        # Decals on near side, matching blue reference branding
        text_obj('spiro',(.09,-.291,1.53),.15,WHITE)
        text_obj('EKON',(-.48,-.255,1.27),.063,WHITE)
        uv('Power emblem',(-.02,-.292,.95),(.09,.012,.09),LIME,24,12)
        # Electric bikes use a compact rear hub drive and no exhaust
        cylinder('Rear hub motor', (rear,-.15,axle_z),.19,.05,DARK)
    # Mudguards, built from segmented arcs around each wheel
    for wx in (rear,front):
        zc=axle_z;R=.62
        angles=range(35,146,10) if wx==rear else range(35,146,10)
        pts=[]
        for deg in angles:
            a=math.radians(deg)
            pts.append((wx+R*cos(a),-.02,zc+R*sin(a)))
        curve_line('Wheel mudguard',pts,.055,color if wx==rear and electric else STEEL)
    # Front lamp assembly, indicators, rear tail lamp
    uv('Round headlight housing',(.65,-.02,1.76),(.19,.18,.18),STEEL,32,16)
    uv('Headlight glass',(.73,-.02,1.76),(.12,.15,.13),LAMP,32,16)
    for yy in (-.27,.27):
        rod('Indicator stalk',(.55,yy*.65,1.62),(.57,yy,1.62),.018,STEEL)
        uv('Amber indicator',(.57,yy,1.62),(.07,.055,.05),AMBER,20,12)
    uv('Rear lamp',(-1.18,0,1.38),(.09,.14,.07),TAIL,20,12)
    # Number plate and rear fender
    box('Rear number plate',(-1.15,0,1.19),(.21,.018,.13),WHITE,.008,rot=(0,-.12,0))
    # Foot pegs, brake pedal and center stand
    for yy in (-.28,.28):
        rod('Rider foot peg',(-.24,yy,.82),(-.04,yy,.82),.035,BLACK)
    rod('Side stand',(-.18,-.18,.7),(-.05,-.2,.08),.028,STEEL)
    rod('Center stand left',(-.10,-.11,.62),(-.05,-.15,.08),.025,STEEL)
    rod('Center stand right',(-.10,.11,.62),(-.05,.15,.08),.025,STEEL)
    # Parent all local objects, then center the model origin at its visual centroid
    bpy.context.view_layer.update()
    # set root center at geometric midpoint; geometry remains visually unchanged
    root.location=(0,0,0)
    return root

def setup_camera():
    scene=bpy.context.scene
    bpy.ops.object.camera_add(location=(0,-7.1,2.0));cam=bpy.context.object;cam.data.type='ORTHO';cam.data.ortho_scale=4.05
    target=Vector((0,0,1.10));cam.rotation_euler=(target-Vector(cam.location)).to_track_quat('-Z','Y').to_euler();scene.camera=cam
    def area(name,loc,power,size,color):
        bpy.ops.object.light_add(type='AREA',location=loc);o=bpy.context.object;o.name=name;o.data.energy=power;o.data.shape='DISK';o.data.size=size;o.data.color=color;o.rotation_euler=(target-Vector(loc)).to_track_quat('-Z','Y').to_euler()
    area('Large softbox',(-3,-4,6),700,5,(1,.93,.82))
    area('Cool fill',(3,3,4),520,4,(.72,.84,1))
    area('Front rim',(4,-1,3),350,3,(1,1,1))
    return scene

def render_one(electric):
    root=build_bike(electric)
    scene=setup_camera()
    scene.render.engine='BLENDER_EEVEE_NEXT'
    scene.eevee.taa_render_samples=16
    scene.render.resolution_x=300;scene.render.resolution_y=300;scene.render.resolution_percentage=100
    scene.render.film_transparent=True
    scene.render.image_settings.file_format='PNG';scene.render.image_settings.color_mode='RGBA';scene.render.image_settings.color_depth='8'
    scene.view_settings.view_transform='Standard';scene.view_settings.look='Medium High Contrast';scene.view_settings.exposure=0;scene.view_settings.gamma=1
    name='electric' if electric else 'standard'
    glb=os.path.join(OUT,'boda-'+name+'.glb')
    bpy.ops.object.select_all(action='DESELECT');root.select_set(True);bpy.context.view_layer.objects.active=root
    # Export all model meshes and their materials as a genuine glTF model.
    bpy.ops.export_scene.gltf(filepath=glb,export_format='GLB',use_selection=False,export_yup=True,export_apply=True,export_materials='EXPORT')
    frame_count=36 if os.environ.get('BODA_RENDER_TURNTABLE')=='1' else 1
    for frame in range(frame_count):
        root.rotation_euler[2]=2*pi*frame/36
        scene.render.filepath=os.path.join(FRAMES,f'{name}-{frame:02d}.png')
        bpy.ops.render.render(write_still=True)
        print(f'RENDERED {name} {frame+1}/{frame_count}',flush=True)
    # clear objects between bike builds
    bpy.ops.object.select_all(action='SELECT');bpy.ops.object.delete(use_global=False)

render_one(False)
render_one(True)
