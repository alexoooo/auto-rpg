"""What a garment is cut with: meshes on the rig, tubes, and cloth cut from the body's own surface."""
import bpy, bmesh, math
from mathutils import Vector

def mesh(name,verts,faces,mat,rig,bone=None,weights=None):
 d=bpy.data.meshes.new(name);d.from_pydata(verts,[],faces);d.update();o=bpy.data.objects.new(name,d);bpy.context.collection.objects.link(o);o.data.materials.append(mat)
 for f in d.polygons:f.use_smooth=True
 if bone:weights=[{bone:1} for _ in verts];o['rigidBone']=bone
 if weights:
  for key in set(k for row in weights for k in row):
   g=o.vertex_groups.new(name=key)
   for i,row in enumerate(weights):
    if row.get(key,0)>0:g.add([i],row[key],'REPLACE')
 o.parent=rig;o.modifiers.new('Deform','ARMATURE').object=rig
 # Stable planar UVs for metal/leather surfaces generated in anatomical space.
 uv=d.uv_layers.new(name='UVMap')
 for f in d.polygons:
  for li in f.loop_indices:
   v=d.vertices[d.loops[li].vertex_index].co;uv.data[li].uv=(v.x*2+v.y,v.z*2)
 return o

def tube(name,points,radii,mat,rig,bone,n=12):
 points=[Vector(p) for p in points];verts=[];prev=None
 for i,p in enumerate(points):
  t=(points[min(i+1,len(points)-1)]-points[max(0,i-1)]).normalized()
  if prev is None:
   ref=min([Vector((1,0,0)),Vector((0,1,0)),Vector((0,0,1))],key=lambda v:abs(v.dot(t)))
   u=t.cross(ref).normalized()
  else:u=(prev-t*prev.dot(t)).normalized()
  v=t.cross(u);prev=u;r=radii[i] if isinstance(radii,list) else radii
  for j in range(n):verts.append(p+r*(u*math.cos(j*2*math.pi/n)+v*math.sin(j*2*math.pi/n)))
 faces=[]
 for i in range(len(points)-1):
  for j in range(n):a=i*n+j;b=i*n+(j+1)%n;faces.append((a,b,b+n,a+n))
 faces.extend([tuple(reversed(range(n))),tuple((len(points)-1)*n+j for j in range(n))])
 return mesh(name,verts,faces,mat,rig,bone)

def patch(body,name,predicate,offset,mat,rig,bone=None,smooth=0):
 # Copy real surface topology, UVs and skin weights; preserve shared seam vertices.
 source=body.data;selected=[f for f in source.polygons if predicate(f.center)]
 ids=sorted(set(i for f in selected for i in f.vertices));mapping={v:i for i,v in enumerate(ids)}
 verts=[source.vertices[i].co+source.vertices[i].normal*offset for i in ids]
 faces=[tuple(mapping[i] for i in f.vertices) for f in selected]
 weights=[{body.vertex_groups[g.group].name:g.weight for g in source.vertices[i].groups if body.vertex_groups[g.group].name in rig.data.bones} for i in ids]
 o=mesh(name,verts,faces,mat,rig,bone,weights)
 if source.uv_layers.active:
  for dst,src in zip(o.data.polygons,selected):
   for dl,sl in zip(dst.loop_indices,src.loop_indices):o.data.uv_layers.active.data[dl].uv=source.uv_layers.active.data[sl].uv
 if smooth:
  bm=bmesh.new();bm.from_mesh(o.data)
  for _ in range(smooth):bmesh.ops.smooth_vert(bm,verts=list(bm.verts),factor=.25,use_axis_x=True,use_axis_y=True,use_axis_z=True)
  bm.to_mesh(o.data);bm.free()
 solid=o.modifiers.new('Seam thickness','SOLIDIFY');solid.thickness=.003 if 'armour' not in name else .006;solid.offset=0
 return o

def finish_edges(o,mat,rig):
 # Relax cut boundaries into sewn hems. Skin topology supplies the fit; the
 # boundary finish avoids a stair-step cut across the source polygon rows.
 counts={}
 for f in o.data.polygons:
  for edge in f.edge_keys:counts[edge]=counts.get(edge,0)+1
 links={}
 for (a,c),count in counts.items():
  if count==1:links.setdefault(a,[]).append(c);links.setdefault(c,[]).append(a)
 unseen=set(links);serial=0
 while unseen:
  start=next(iter(unseen));loop=[start];prev=None;cur=start
  while True:
   options=[v for v in links[cur] if v!=prev]
   if not options:break
   nxt=options[0]
   if nxt==start:break
   if nxt in loop:break
   loop.append(nxt);prev,cur=cur,nxt
  unseen.difference_update(loop)
  if len(loop)<5:continue
  pts=[o.data.vertices[i].co.copy() for i in loop]
  for _ in range(4):pts=[p*.5+(pts[(i-1)%len(pts)]+pts[(i+1)%len(pts)])*.25 for i,p in enumerate(pts)]
  for i,p in zip(loop,pts):o.data.vertices[i].co=p
  centre=sum(pts,Vector())/len(pts)
  bone=o.get('rigidBone') or ('lowerarm_'+('l' if centre.x>0 else 'r') if abs(centre.x)>.30 else 'pelvis' if centre.z<rig.data.bones['thigh_l'].head_local.z+.16 else 'neck_01')
  tube(o.name+'_seam'+str(serial),pts+[pts[0]],.005,mat,rig,bone,8);serial+=1

# Where a forearm's garment begins to narrow and is narrowest, elbow 0 to wrist 1, and how much is taken off it there. Cloth and
# leather laid over the arm at one thickness are twice as wide as the wrist, which then stands in them like a stick in a bucket.
TAPER=(.5,.9,.28)

def taper(o,rig):
 """Narrows `o` along each forearm to the wrist (`TAPER`)."""
 start,end,share=TAPER;b=rig.data.bones
 for v in o.data.vertices:
  elbow,hand=[b[n+('_l' if v.co.x>0 else '_r')].head_local for n in ('lowerarm','hand')]
  down=hand-elbow;along=(v.co-elbow).dot(down)/down.length_squared;axis=elbow+down*along
  if along<=start or (v.co-axis).length>ARM:continue
  f=min(1,(along-start)/(end-start));v.co=axis+(v.co-axis)*(1-share*f*f*(3-2*f))

def bare(body,name,predicate,rig,offset=.0005):
 """The body's own skin where `predicate` holds."""
 o=patch(body,name,predicate,offset,body.data.materials[0],rig)
 o.modifiers.remove(o.modifiers.get('Seam thickness'))
 return o

def lit_as(o,surface):
 """Lights each corner of `o` as `surface`, points with their normals, is lit there, so parts of one skin meet without a seam."""
 from mathutils.kdtree import KDTree
 surface=list(surface);tree=KDTree(len(surface))
 for i,(at,_) in enumerate(surface):tree.insert(at,i)
 tree.balance()
 o.data.normals_split_custom_set_from_vertices([surface[tree.find(v.co)[1]][1] for v in o.data.vertices])

# How far down the upper arm its bare skin begins, of the way to the elbow, and how thick an arm may be, m.
BARE_FROM=.5
ARM=.09

def forearms(body,hands,rig):
 """The arms' skin from inside a sleeve rolled above the elbow down to the hands (`base__skin`)."""
 b=rig.data.bones;wrist=b['hand_l'].head_local
 def arm(p):
  shoulder,elbow,hand=[b[n+('_l' if p.x>0 else '_r')].head_local for n in ('upperarm','lowerarm','hand')]
  down=(elbow-shoulder).normalized();along=(p-shoulder).dot(down)
  upper=along>BARE_FROM*(elbow-shoulder).length and (p-shoulder-down*along).length<ARM
  down=(hand-elbow).normalized();along=(p-elbow).dot(down)
  lower=along>0 and (p-elbow-down*along).length<ARM
  return (upper or lower) and (abs(p.x)<abs(wrist.x)-.065 or p.z>wrist.z+.05)
 o=bare(body,'forearm__skin',arm,rig)
 # Where it meets the hands it is lit as they are, and elsewhere as the whole body.
 edge=[(v.co.copy(),v.normal.copy()) for v in hands.data.vertices];met={tuple(round(x,5) for x in at) for at,_ in edge}
 whole=((v.co+v.normal*.0005,v.normal.copy()) for v in body.data.vertices)
 lit_as(o,edge+[(at,n) for at,n in whole if tuple(round(x,5) for x in at) not in met])
 return o

def refit(dress,kind='man'):
 """Dresses the saved `kind` again with `dress`, leaving the rest of the body alone."""
 from pathlib import Path
 from source_images import unpack_images
 master=Path(__file__).resolve().parents[3]/f'assets/character-lab/{kind}.blend'
 bpy.ops.wm.open_mainfile(filepath=str(master))
 rig,=[o for o in bpy.data.objects if o.type=='ARMATURE']
 dress(rig)
 unpack_images(master,master.parents[1]/'art/textures')
 bpy.context.preferences.filepaths.save_version=0
 bpy.ops.wm.save_as_mainfile(filepath=str(master),compress=True)
