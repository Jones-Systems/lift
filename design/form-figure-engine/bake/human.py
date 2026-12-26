"""Take the body from the artist-made Human Base Meshes, find its joints and bind its skin to them.
In: the Blender Studio bundle (.blend), build/scan-anatomy.json. Out: build/human.npz (or build/pair.npz with --female) + build/anatomy.json.
Run with Blender's Python module (bpy). The sculptor marked every hinge as a region border, so elbows, wrists, knees,
ankles and finger joints are the centres of those borders. Hips, shoulders and spine follow the scanned skeleton,
placed by height and by depth between the skin of the back and the front."""
import bpy,json,sys,numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
SRC=json.load(open("build/scan-anatomy.json"));bpy.ops.wm.open_mainfile(filepath=sys.argv[1]);unit=lambda a:np.asarray(a,float)/(np.linalg.norm(a)+1e-12)
def mesh(name,level=0):
    o=bpy.data.objects[name]
    for m in o.modifiers: m.levels=m.render_levels=m.sculpt_levels=level
    bpy.context.view_layer.update();e=o.evaluated_get(bpy.context.evaluated_depsgraph_get());d=e.to_mesh();v=np.empty(len(d.vertices)*3,np.float32);d.vertices.foreach_get("co",v);d.calc_loop_triangles();n=len(d.loop_triangles);f=np.empty(n*3,np.int32);d.loop_triangles.foreach_get("vertices",f);p=np.empty(n,np.int32);d.loop_triangles.foreach_get("polygon_index",p)
    s=np.zeros(len(d.polygons),np.int32);a=d.attributes.get(".sculpt_face_set");a and a.data.foreach_get("value",s);e.to_mesh_clear();w=np.array(o.matrix_world)[:3,3]
    return v.reshape(-1,3).astype(float),f.reshape(-1,3),s[p],w
yup=lambda a:np.asarray(a)[...,[0,2,1]]*[1,1,-1]
female="--female" in sys.argv
model="GEO-body_female_realistic" if female else "GEO-body_male_realistic"
v,f,fs,at=mesh(model,1);v=yup(v);floor=np.percentile(v[:,1],.3);v[:,1]-=floor
c0,g0,_,_=mesh(model,0);c2,g2,_,_=mesh(model,2);c0,c2=yup(c0)-[0,floor,0],yup(c2)-[0,floor,0] # a light cage to build on, and the finest sculpt to follow
eyes=[]
for s in "LR": p,q,_,w=mesh(model+".eye."+s);p=yup(p+w-at);p[:,1]-=floor;eyes.append((p,q))
if female:
    from companion import pose, pair, measure, head_shift
    # Recover correspondence before either body is remeshed.
    old=yup(mesh("GEO-body_male_realistic",1)[0])
    fine=yup(mesh("GEO-body_male_realistic",2)[0]);fine[:,1]-=np.percentile(old[:,1],.3)
    v=pose(v);c2=pose(c2);eyes=[(pose(p),q) for p,q in eyes]
    nail=v[np.unique(f[fs==75])].mean(0)
    np.savez("build/pair.npz",middleNail=nail,source=fine,target=c2[pair(bpy)],eyeL=eyes[0][0],eyeR=eyes[1][0])
def ring(a,b):
    r=v[list(set(f[fs==a].ravel())&set(f[fs==b].ravel()))];return (r.min(0)+r.max(0))/2*.5+r.mean(0)*.5
# ---------- joints of the left side, in the pose the body was sculpted in
mid=np.abs(v[:,0])<.035
def depth(y): s=v[mid&(np.abs(v[:,1]-y)<.012)];return s[:,2].min(),s[:,2].max()
O={j["n"]:np.array(j["c"]) for j in SRC["joints"]};old=np.array(SRC["outline"]);J={}
# Metres in the upright bind pose. The hip sits above the thigh ring, the neck just
# below the collar ring, and the base of the skull just below the ear.
HIP,NECK,SKULL=(.8712,1.4006,1.5214) if female else (.862,1.403,1.529)
hipX,hipZ=(.087,.004) if female else (.086,.018)
high=lambda y:np.interp(y,[O["femL"][1],O["neckA"][1],O["head"][1]],[HIP,NECK,SKULL])
for n in("L5","L4","L3","L2","L1","thorax"):
    y=O[n][1];a,b=np.interp(y,old[:,0],old[:,2]),np.interp(y,old[:,0],old[:,1]);k,l=depth(high(y));J[n]=[0,high(y),k+(l-k)*(O[n][2]-a)/(b-a)]
J["neckA"]=[0,NECK,-.003 if female else .006];J["head"]=[0,SKULL,.031-head_shift(SKULL) if female else .026]
J["neckB"]=[0,1.459,.012-head_shift(1.459)] if female else [0,1.465,.013];J["pelvis"]=[0,HIP,hipZ]
# Find the socket under the cap of the deltoid. Take its depth from the arm alone.
x,y=(.174,1.344) if female else (.176,1.338)
up=v[np.unique(f[fs==21])];t=up[(up[:,1]>y-.013)&(up[:,1]<y+.012)&(up[:,0]>x-.011)]
gh=np.array([x,y,(t[:,2].min()+t[:,2].max())/2+(.005 if female else 0)])
J["humL"]=gh;J["scapL"]=gh+[-.024,.030,-.006];J["clavL"]=[.018,1.372,.024] if female else [.018,1.366,.035]
el=ring(21,12);wr=ring(12,9);J["ulnaL"]=el;J["handL"]=wr;u,w=unit(el-gh),unit(wr-el);axis=unit(np.cross(w,u))
if axis[0]<0: axis=-axis
print("arm lengths",np.linalg.norm(el-gh).round(3),np.linalg.norm(wr-el).round(3),"rest bend",np.degrees(np.arccos(u@w)).round(1),"elbow axis",axis.round(2))
for n,sets in(("i",(76,77,78)),("m",(72,73,74)),("r",(68,69,70)),("l",(64,65,66))):
    a=[ring(9,sets[0]),ring(sets[0],sets[1]),ring(sets[1],sets[2])];a[0]=a[0]+unit(wr-a[0])*.009
    for i in range(3): J[f"{n}{i+1}L"]=a[i]
b=(ring(9,80)+ring(80,81))/2;J["thBL"]=b;J["thCL"]=ring(81,82);J["thAL"]=b+(wr-b)*.58
side=unit(J["i1L"]-J["l1L"]);J["radL"]=el+axis*.017+w*.018;uh=wr-side*.017-w*.006
J["femL"]=np.array([hipX,HIP,hipZ]);J["tibL"]=ring(24,15)+[0,.006,-.002];J["patL"]=J["tibL"];an=ring(15,14)
J["footL"]=np.array([an[0],an[1]+.005 if female else .076,an[2]+.004])
foot=v[np.unique(f[fs==14])]
if female:
    # Toe hinge at the ball of the foot. Follow the second toe from the centre of the heel pad.
    ball=ring(14,25);mt2=ball+.4*(ring(25,48)-ball)
    J["toeL"]=ball-[.004,0,0] # as on the first sculpt, the loaded hinge lies toward the big toe
    heel=[foot[(foot[:,2]<-.073)&(foot[:,1]<.03),0].mean(),0,-.075]
else:
    J["toeL"]=np.array([.222,.018,.052]);mt2=np.array([.231,.018,.064])
    heel=[foot[(foot[:,2]<-.085)&(foot[:,1]<.03),0].mean(),0,-.088]
for h,n in(("hipHL","femL"),("kneeHL","tibL"),("shoHL","humL"),("elbHL","ulnaL")): J[h]=J[n]
fa=unit(mt2-heel);kneeax=unit(np.cross(unit(J["femL"]-J["footL"]),[fa[0],0,fa[2]])*-1);kneeax=kneeax if kneeax[0]>0 else -kneeax;print("knee axis",kneeax.round(2),"toe-out",np.degrees(np.arctan2(fa[0],fa[2])).round(1),"thigh, shank",np.linalg.norm(J["femL"]-J["tibL"]).round(3),np.linalg.norm(J["tibL"]-J["footL"]).round(3))
flip=np.array([-1,1,1]);names=[j["n"] for j in SRC["joints"]]
bind=np.array([np.asarray(J[n],float) if n in J else np.asarray(J[n[:-1]+"L"],float)*flip for n in names])
# ---------- the engine counts palm turn from a palm that faces forward. The sculpted palm faces the thigh.
pron=unit(uh-J["radL"]);q=lambda a:unit(a-(a@pron)*pron);ang=np.arctan2(np.cross(q(axis),q(side))@pron,q(axis)@q(side));print("sculpted palm turn",np.degrees(ang).round(1))
def turned(a,k):
    K=np.array([[0,-k[2],k[1]],[k[2],0,-k[0]],[-k[1],k[0],0]]);return np.eye(3)+np.sin(a)*K+(1-np.cos(a))*K@K
back=turned(-ang,pron);rest=bind.copy();quat=np.tile([0,0,0,1.],(len(names),1))
for i,n in enumerate(names):
    if n[:-1]=="rad" or n[:-1]=="hand" or n[:2]=="th" and n!="thorax" or n[0] in "imrl" and n[1:2].isdigit():
        s=1 if n[-1]=="L" else -1;M=np.diag([s,1,1]);p=J["radL"];rest[i]=M@(p+back@(M@bind[i]-p));k=pron if s>0 else M@pron;a=ang*s;quat[i]=[*(k*np.sin(a/2)),np.cos(a/2)]
outline=[]
for y in np.arange(.80,1.41,.05):
    s=v[(np.abs(v[:,1]-y)<.018)&(np.abs(v[:,0])<.1)];m=s[np.abs(s[:,0])<.05];outline.append([round(float(y),2),round(float(m[:,2].max()),4),round(float(s[:,2].min()),4)])
R=lambda a:[round(float(x),5) for x in a];mark={}
for n,p,ax in(("heel",heel,0),("mt2",mt2,0),("ulnaHead",uh,0),("elbAx",axis,1),("kneeAx",kneeax,1)): mark[n+"L"]=R(p);mark[n+"R"]=R(np.asarray(p)*([1,-1,-1] if ax else [-1,1,1]))
anatomy=dict(schema="form.anatomy/2",attribution=SRC["attribution"],modified="Muscle names and borders carried from the BodyParts3D scan to an artist-made body. Latissimus dorsi and rectus abdominis are Form-authored from standard attachments; they are not in BodyParts3D.",body="Human Base Meshes, Blender Studio, CC0 1.0",
 joints=[dict(n=n,p=j["p"],c=R(c)) for n,j,c in zip(names,SRC["joints"],rest)],landmarks=mark,outline=outline,bind=[[*R(c),*R(q_)] for c,q_ in zip(bind,quat)])
if female: anatomy["figure"]=measure(J,heel,mt2,c2,nail)
json.dump(anatomy,open("build/anatomy.json","w"),ensure_ascii=False,separators=(",",":"));print(outline)
# The companion starts with the shared skin weights, including the supports for the seat and ribs.
if female: sys.exit(0)
# ---------- skin weights: heat flows from every bone through the inside of the body to the skin
END={"pelvis":"L5","L5":"L4","L4":"L3","L3":"L2","L2":"L1","L1":"thorax","thorax":"neckA","neckA":"neckB","neckB":"head"};B=dict(zip(names,bind));KIDS={"clav":"scap","hum":"ulna","ulna":"hand","hand":"m1","fem":"tib","tib":"foot","foot":"toe","thA":"thB","thB":"thC","i1":"i2","i2":"i3","m1":"m2","m2":"m3","r1":"r2","r2":"r3","l1":"l2","l2":"l3"}
tips={"toe":np.array([.24,.012,.112]),"i3":v[np.unique(f[fs==79])].mean(0),"m3":v[np.unique(f[fs==75])].mean(0),"r3":v[np.unique(f[fs==71])].mean(0),"l3":v[np.unique(f[fs==67])].mean(0),"thC":v[np.unique(f[fs==83])].mean(0),"scap":np.array([.085,1.235,-.062])}
ad=bpy.data.armatures.new("rig");ao=bpy.data.objects.new("rig",ad);sc=bpy.context.scene;sc.collection.objects.link(ao);bpy.context.view_layer.objects.active=ao;bpy.ops.object.mode_set(mode="EDIT")
for n in names:
    s=n[:-1] if n[-1] in "LR" and n not in("L5",) else n
    if s in("hipH","kneeH","shoH","elbH","pat","rad"): continue
    e=B[END[n]] if n in END else np.array([0,1.66,.03]) if n=="head" else B[KIDS[s]+n[-1]] if s in KIDS else tips[s]*(1 if n[-1]=="L" else flip)
    b=ad.edit_bones.new(n);b.head=Vector(B[n]);b.tail=Vector(e)
    # The seat hangs from a wide pelvis, and the ribs fill the chest: single lines down the middle would lose both to the limbs.
extra=[("pelvis",[.02,.88,.0],[.135,.925,.0]),("pelvis",[.02,.84,-.03],[.075,.80,-.045]),("thorax",[.01,1.30,.02],[.11,1.27,.03]),("thorax",[.01,1.16,.02],[.115,1.17,.02]),("thorax",[.01,1.34,.05],[.10,1.32,.055])]
for i,(n,a,b_) in enumerate(extra):
    for s in(1,-1): b=ad.edit_bones.new(f"{n}+{i}{s}");b.head=Vector(np.array(a)*[s,1,1]);b.tail=Vector(np.array(b_)*[s,1,1])
bpy.ops.object.mode_set(mode="OBJECT")
md=bpy.data.meshes.new("skin");md.from_pydata(v.tolist(),[],f.tolist());so=bpy.data.objects.new("skin",md);sc.collection.objects.link(so)
bpy.ops.object.select_all(action="DESELECT");so.select_set(True);ao.select_set(True);bpy.context.view_layer.objects.active=ao;bpy.ops.object.parent_set(type="ARMATURE_AUTO")
W=np.zeros((len(v),len(names)));gi={g.index:names.index(g.name.split("+")[0]) for g in so.vertex_groups}
for i,x in enumerate(md.vertices):
    for g in x.groups: W[i,gi[g.group]]+=g.weight
print("skin points without a bone",int((W.sum(1)<.01).sum()))
# ---------- how open each point is to the light around it
n_=np.empty(len(v)*3,np.float32);md.vertices.foreach_get("normal",n_);n_=n_.reshape(-1,3).astype(float);tree=BVHTree.FromPolygons(v.tolist(),f.tolist());k=np.arange(48)+.5;z=1-2*k/48;r=np.sqrt(1-z*z);D=np.c_[r*np.cos(k*2.39996),z,r*np.sin(k*2.39996)]
openness=np.empty(len(v))
for i in range(len(v)):
    c=D@n_[i];on=c>.08;o=Vector(v[i]+n_[i]*.0015);hit=sum(w_ for d,w_ in zip(D[on],c[on]) if tree.ray_cast(o,Vector(d),.35)[0] is None);openness[i]=hit/c[on].sum()
np.savez("build/human.npz",cage=c0,cagef=g0,fine=c2,finef=g2,v=v,f=f,fs=fs,W=W,ao=openness,eyeL=eyes[0][0],eyeLf=eyes[0][1],eyeR=eyes[1][0],eyeRf=eyes[1][1])
