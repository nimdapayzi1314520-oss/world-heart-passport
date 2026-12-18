"""Original non-production 3D developer candidates. Run Blender --background --python this.py -- OUTPUT."""
import bpy, math, sys, json, hashlib, random
from pathlib import Path
from mathutils import Vector
root=Path(sys.argv[sys.argv.index('--')+1]).resolve()
root.mkdir(parents=True,exist_ok=True)
# id, stature, shoulder width, waist half-width, skin, hair, cloth, lining, trousers, hair shape, visible role motif
profiles=[
 ('davis',1.85,.245,.137,'C78B68','35251E','394652','D5CCB6','292C34','messy','camera'),
 ('noah',1.89,.280,.165,'C4805C','976B41','B25235','D9AC57','3A4A43','wind','pack'),
 ('luca',1.77,.225,.119,'A35F3F','241912','149480','FFBF59','34324D','curls','drum'),
 ('minato',1.78,.220,.120,'DBA786','252328','2B3F5B','E5DABF','26304B','nape','wrap'),
 ('jaewon',1.80,.231,.129,'EDD1BC','B48254','4B426D','AE9CCF','303149','fringe','hoody'),
 ('elian',1.83,.230,.127,'D8AA90','5A565B','646373','3B3A44','292932','part','watch'),
 ('conor',1.76,.228,.124,'EEBA9A','8E4C31','6E5B39','E3D0AD','4D4140','waves','pick'),
 ('mikkel',1.93,.239,.127,'F2D1B7','D1A96C','72776D','D0CBC0','444A4D','buzz','glasses'),
 ('alonso',1.85,.247,.121,'AE7250','241D1B','E4D9CD','732E42','302B34','slick','ring')
]
def color(rgb):
 vals=[int(rgb[i:i+2],16)/255 for i in (0,2,4)]
 return tuple(v/12.92 if v<=.04045 else ((v+.055)/1.055)**2.4 for v in vals)+(1,)
def mat(label,rgb,rough=.66,metal=0):
 m=bpy.data.materials.new(label);m.use_nodes=True;m.diffuse_color=color(rgb)
 p=m.node_tree.nodes.get("Principled BSDF")
 p.inputs["Base Color"].default_value=m.diffuse_color;p.inputs["Roughness"].default_value=rough;p.inputs["Metallic"].default_value=metal
 return m
manifest=[]
for j,(name,H,S,W,skin_hex,hair_hex,cloth_hex,lining_hex,pants_hex,hair_kind,motif) in enumerate(profiles):
 bpy.ops.wm.read_factory_settings(use_empty=True)
 sc=bpy.context.scene;sc.unit_settings.system='METRIC';sc.unit_settings.scale_length=1
 sc.render.fps=24
 rng=random.Random(j+728)
 skin=mat('Skin',skin_hex,.62); hair=mat('Hair',hair_hex,.72); cloth=mat('Outer textile',cloth_hex,.86)
 lining=mat('Accent textile',lining_hex,.79); pants=mat('Trouser textile',pants_hex,.82)
 white=mat('Sclera','E9E3DA',.44); dark=mat('Leather and pupil','211C22',.48)
 mouth=mat('Lip tone','935F58',.67); trim=mat('Hardware','BCAC8E',.38,.58)
 arm=bpy.data.armatures.new('Edit-ready anatomical joints');rig=bpy.data.objects.new(name+'_rig',arm);sc.collection.objects.link(rig)
 bpy.context.view_layer.objects.active=rig;rig.select_set(True);bpy.ops.object.mode_set(mode='EDIT')
 def bone(n,a,b,parent=None):
  e=arm.edit_bones.new(n);e.head=a;e.tail=b
  if parent:e.parent=arm.edit_bones[parent]
 shoulder=H*.788; hip=H*.517; neck=H*.833; chin=H*.855; head=H*.927; knee=H*.281
 bone('root',(0,0,0),(0,0,.1));bone('pelvis',(0,0,hip),(0,0,hip+.1),'root')
 bone('spine',(0,0,hip+.1),(0,0,shoulder),'pelvis');bone('neck',(0,0,shoulder),(0,0,chin),'spine');bone('head',(0,0,chin),(0,0,H),'neck')
 for side,sign in (('L',-1),('R',1)):
  x=S*sign;el=(x+sign*.088,0,H*.638);wr=(x+sign*.114,0,H*.531)
  bone('upper_arm.'+side,(x,0,shoulder),el,'spine');bone('forearm.'+side,el,wr,'upper_arm.'+side)
  bone('hand.'+side,wr,(wr[0],0,H*.481),'forearm.'+side)
  hx=sign*W*.54
  bone('thigh.'+side,(hx,0,hip),(hx+sign*.023,0,knee),'pelvis')
  bone('shin.'+side,(hx+sign*.023,0,knee),(hx+sign*.018,0,.111),'thigh.'+side)
  bone('foot.'+side,(hx+sign*.018,0,.111),(hx+sign*.018,-.093,.067),'shin.'+side)
 bpy.ops.object.mode_set(mode='OBJECT');rig.show_in_front=True
 def surface(o,n,m,part):
  o.name=n;o.data.materials.append(m)
  for poly in o.data.polygons:poly.use_smooth=True
  bpy.context.view_layer.update();world=o.matrix_world.copy();o.parent=rig;o.parent_type='BONE';o.parent_bone=part;o.matrix_world=world
  return o
 def sphere(n,loc,scale,m,part='head',r=None):
  bpy.ops.mesh.primitive_uv_sphere_add(segments=20,ring_count=12,location=loc)
  o=bpy.context.object;o.scale=scale
  if r:o.rotation_euler=r
  return surface(o,n,m,part)
 def limb(n,a,b,rx,ry,m,part):
  A=Vector(a);B=Vector(b);d=(B-A)
  return sphere(n,(A+B)/2,(rx,ry,d.length*.61),m,part,d.to_track_quat('Z','Y').to_euler())
 def ringform(n,rings,m,part,segments=32):
  verts=[(x+rx*math.cos(k*math.tau/segments),y+ry*math.sin(k*math.tau/segments),z) for z,x,y,rx,ry in rings for k in range(segments)]
  faces=[tuple(range(segments-1,-1,-1)),tuple(range((len(rings)-1)*segments,len(rings)*segments))]
  faces.extend((l*segments+k,l*segments+(k+1)%segments,(l+1)*segments+(k+1)%segments,(l+1)*segments+k) for l in range(len(rings)-1) for k in range(segments))
  mesh=bpy.data.meshes.new(n);mesh.from_pydata(verts,[],faces);mesh.update()
  o=bpy.data.objects.new(n,mesh);sc.collection.objects.link(o);return surface(o,n,m,part)
 # Body built from an editable, tapered ring mesh and separate segmented clothing on rigid joints.
 hem=hip-(.12 if motif=='glasses' else .065 if motif in ('camera','watch','pick') else .02)
 depth=.103 if motif=='pack' else .080
 ringform('Tailored silhouette',[(hem,0,0,W*1.09,depth*.86),(hip+.075,0,0,W,depth),(shoulder-.085,0,0,S*.86,depth*1.17),(shoulder-.026,0,0,S*.97,depth),(neck,0,0,.068,.057)],cloth,'spine')
 sphere('Top layer inset',(0,-depth*.88,shoulder-.10),(.073,.030,.16 if motif!='wrap' else .12),lining,'spine')
 sphere('Collar',(0,-.004,neck-.008),(.081,.064,.028),lining,'spine')
 sphere('Neck',(0,0,(neck+chin)/2),(.053,.047,.062),skin,'neck')
 for side,sg in (('L',-1),('R',1)):
  x=S*sg;el=(x+sg*.088,0,H*.638);wr=(x+sg*.114,0,H*.531);sh=(x*.90,0,shoulder-.012)
  thickness=.077 if motif=='pack' else .060 if motif=='ring' else .055
  fore=skin if motif=='drum' else cloth
  limb('Upper sleeve '+side,sh,el,thickness,thickness*.9,cloth,'upper_arm.'+side)
  limb('Forearm '+side,el,wr,thickness*.73,thickness*.65,fore,'forearm.'+side)
  sphere('Cuff '+side,wr,(.035,.031,.024),lining,'forearm.'+side)
  sphere('Palm '+side,(wr[0],-.001,H*.508),(.031,.023,.045),skin,'hand.'+side)
  sphere('Thumb '+side,(wr[0]-sg*.025,-.011,H*.511),(.012,.014,.025),skin,'hand.'+side)
  hx=sg*W*.54;k=(hx+sg*.023,0,knee);ank=(hx+sg*.018,0,.117)
  limb('Shaped thigh '+side,(hx,0,hip+.004),k,W*.55,.079,pants,'thigh.'+side)
  limb('Tapered lower leg '+side,k,ank,.049 if motif!='drum' else .058,.056,pants,'shin.'+side)
  boot=.064 if motif in ('pack','pick','ring') else .045
  sphere('Footwear '+side,(ank[0],-.044,.057),(.057,.127,boot),dark,'foot.'+side)
  sphere('Outsole '+side,(ank[0],-.045,.024),(.059,.128,.015),lining,'foot.'+side)
 # Individual head shapes, eyes, nose, brow and sculpted hair locks.
 fw=[.085,.091,.083,.075,.081,.081,.085,.078,.084][j];face_d=[.090,.084,.086,.082,.080,.085,.090,.082,.090][j]
 ringform('Facial structure',[(chin,0,-.011,fw*.48,face_d*.48),(chin+.024,0,-.011,fw*.80,face_d*.79),(head-.018,0,0,fw,face_d),(head+.026,0,.008,fw*.95,face_d*.89),(H-.014,0,.012,fw*.62,face_d*.64),(H,0,.013,.025,.024)],skin,'head')
 eyed=head-.016
 for sg in [-1,1]:
  ox=sg*fw*(.53 if motif=='glasses' else .48)
  sphere('Ear',(sg*fw*.98,.012,head-.029),(.019,.020,.032),skin)
  ewidth=.014 if motif in ('wrap','hoody') else .018
  sphere('Eye',(ox,-face_d*.865,eyed),(ewidth,.014,.009 if motif=='wrap' else .011),white)
  sphere('Iris',(ox,-face_d*.997,eyed),(.0065,.004,.0075),dark)
  sphere('Brow',(ox,-face_d*.875,eyed+.019),(.023,.012,.0055),hair,r=(0,sg*(.15 if motif in ('camera','ring') else .05),0))
 sphere('Nose bridge',(0,-face_d*.99,head-.034),(.016,.020,.033),skin,r=(j*.018-.07,0,0))
 sphere('Nose tip',(0,-face_d*1.13,head-.056),(.018,.017,.012),skin)
 sphere('Lip line',(0,-face_d*.88,head-.083),(.024,.013,.0065),mouth)
 cap=.030 if hair_kind=='buzz' else .047
 sphere('Hair base',(0,.018,H-.026),(fw*1.01,face_d,.057 if hair_kind=='nape' else cap),hair)
 for k in range({'curls':40,'buzz':0,'wind':12,'waves':18,'fringe':10,'nape':13,'part':10,'slick':10,'messy':16}[hair_kind]):
  u=(k%10-4.5)/4.5; z=H-.016+(rng.random()*.021 if hair_kind not in ('fringe','slick') else 0)
  if hair_kind=='curls':
   a=k*2.399;rr=(k/40)**.5
   sphere('Curl',(math.cos(a)*fw*rr*.90,.006+math.sin(a)*face_d*rr*.94,z-.020*rr),(.027,.027,.031),hair)
  else:
   y=-.045 if hair_kind in ('fringe','messy','part') else .009
   if hair_kind=='nape' and k>7:y=.058;z-=.053
   sphere('Hair lock',(fw*.79*u,y+(k//10)*.04,z),(.019,.044 if hair_kind=='slick' else .028,.024 if hair_kind=='fringe' else .030),hair,r=(.28+.07*j,(-.5 if hair_kind in ('part','slick') else rng.uniform(-.55,.55)),0))
 # Distinct occupational/wardrobe cues, all geometrically authored.
 if motif=='camera':
  sphere('Documentary camera body',(.09,-.123,shoulder-.14),(.054,.027,.039),dark,'spine')
  sphere('Camera lens',(.088,-.151,shoulder-.14),(.025,.027,.025),trim,'spine')
  limb('Camera strap',(-.092,-.09,shoulder-.01),(.088,-.103,shoulder-.137),.011,.009,dark,'spine')
 if motif=='pack':
  sphere('Rescue pack',(0,.12,shoulder-.13),(.17,.09,.196),lining,'spine')
  for sg in (-1,1):limb('Harness',(sg*.13,-.07,shoulder),(sg*.17,-.082,hip+.14),.022,.012,dark,'spine')
 if motif=='drum':
  sphere('Hand drum',(.113,-.138,hip+.115),(.088,.070,.084),lining,'spine')
  sphere('Drumhead',(.113,-.138,hip+.182),(.081,.071,.014),trim,'spine')
  for k in range(12):sphere('Print dot',((k%4-1.5)*.043,-.096,shoulder-.10-(k//4)*.042),(.014,.010,.012),lining,'spine')
 if motif=='wrap':
  for sg in (-1,1):limb('Overlapping lapel',(sg*.104,-.077,shoulder-.017),(-sg*.060,-.088,hip+.097),.025,.011,lining,'spine')
 if motif=='hoody':
  sphere('Hood behind neck',(0,.046,neck-.037),(.109,.060,.080),lining,'spine')
  for sg in (-1,1):limb('Drawstring',(sg*.027,-.092,neck-.042),(sg*.032,-.102,neck-.144),.006,.006,lining,'spine')
 if motif=='watch':
  sphere('Watch case',(-S-.116,-.025,H*.539),(.025,.021,.016),trim,'forearm.L')
 if motif=='pick':
  for k in range(13):sphere('Freckle',(rng.choice([-1,1])*rng.uniform(.022,.062),-.075,head-rng.uniform(.033,.063)),(.003,.003,.003),hair)
  for k in range(10):sphere('Beard stubble',((k-4.5)*.010,-.060,chin+.024),(.006,.005,.008),hair)
  sphere('Guitar pick',(.101,-.095,shoulder-.144),(.018,.008,.024),trim,'spine')
 if motif=='glasses':
  for sg in (-1,1):
   bpy.ops.mesh.primitive_torus_add(major_segments=20,minor_segments=8,location=(sg*.044,-face_d*1.05,eyed),rotation=(math.pi/2,0,0),major_radius=.026,minor_radius=.0028)
   surface(bpy.context.object,'Thin spectacle rim',trim,'head').scale.z=.74
  limb('Glasses bridge',(-.017,-face_d*1.08,eyed+.008),(.017,-face_d*1.08,eyed+.008),.0025,.0025,trim,'head')
 if motif=='ring':
  sphere('Ring highlight',(S+.123,-.020,H*.496),(.015,.010,.009),trim,'hand.R')
  for k in range(4):sphere('Shirt button',(0,-.117,shoulder-.091-k*.032),(.008,.006,.008),dark,'spine')
 # One authored looping body-language candidate per model. No claim of full animation library/weighted mesh.
 rig['status']='DEV_REVIEW_CANDIDATE';rig['formalAssetReady']=False;rig['provenance']='Original procedural geometry; NineLeads.ts new designs only'
 for f,v in [(1,0),(13,.65),(25,1),(37,.58),(49,0)]:
  for bn,axis in {'head':(.07,.03*(j-4),.10),'spine':(.045,0,.04),'upper_arm.L':(.07,0,.12),'upper_arm.R':(.04,0,-.18),'forearm.R':(-.20,0,.01)}.items():
   p=rig.pose.bones[bn];p.rotation_mode='XYZ';p.rotation_euler=tuple(v*x for x in axis);p.keyframe_insert('rotation_euler',frame=f)
 rig.animation_data.action.name=f'{name}_idle_candidate'
 bpy.context.preferences.filepaths.save_version=0;sc.frame_start=1;sc.frame_end=49;sc.frame_set(1)
 bp=root/f'{name}.blend';gp=root/f'{name}.glb'
 bpy.ops.wm.save_as_mainfile(filepath=str(bp),compress=True)
 bpy.ops.export_scene.gltf(filepath=str(gp),export_format='GLB',export_extras=True,export_animations=True)
 before=sum(o.type=='MESH' for o in sc.objects)
 bpy.ops.wm.read_factory_settings(use_empty=True)
 bpy.ops.import_scene.gltf(filepath=str(gp))
 imported=list(bpy.context.scene.objects); counts={k:sum(o.type==k and (k!='MESH' or o.parent is not None) for o in imported) for k in ('MESH','ARMATURE')}
 actions=[a.name for a in bpy.data.actions]
 verts=[o.matrix_world@Vector(c) for o in imported if o.type=='MESH' and o.parent for c in o.bound_box]
 bounds=[[round(min(v[k] for v in verts),4),round(max(v[k] for v in verts),4)] for k in range(3)]
 assert counts['MESH']==before and counts['ARMATURE']>=1 and actions and 1.60<bounds[2][1]-bounds[2][0]<2.10,(name,before,counts,actions,bounds)
 manifest.append({'id':name,'statureMeters':H,'wardrobeCue':motif,'hairCue':hair_kind,'status':'DEV_REVIEW_CANDIDATE','formalAssetReady':False,'rig':'rigid segment parented to joint bones, no weighted skin','animation':'one idle candidate','reimport':{**counts,'actions':actions,'boundsBlenderXYZ':bounds},'files':{p.name:{'sha256':hashlib.sha256(p.read_bytes()).hexdigest(),'bytes':p.stat().st_size} for p in (bp,gp)}})
 (root/'manifest.json').write_text(json.dumps({'schemaVersion':1,'provenance':'Original procedural dev geometry; NineLeads.ts newDesign descriptions only; material colors, no external textures','units':'glTF meters; Y-up exported from Blender Z-up','assets':manifest},indent=2))
