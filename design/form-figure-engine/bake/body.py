"""Build the body's surface from what is under it: every scanned muscle and bone, fused into one skin.
In: build/stage1.pkl, build/anatomy.json + .bin. Out: build/body.npz.
Drawing muscles on a smooth skin gives tubes with lines on them. Here the calf, the teardrop above the knee, the
kneecap and the point of the elbow are the shapes of the real parts, so borders fall where the form changes. Muscle
alone looks flayed, so the last step lays skin and the fat of a fit person back over it."""
import json,pickle,re,numpy as np,trimesh,fast_simplification,time
from scipy import ndimage as nd
from skimage.measure import marching_cubes
from shape import widen
T=time.time();H=.0025
h=json.load(open("build/anatomy.json"));b=open("build/anatomy.bin","rb").read();D=pickle.load(open("build/stage1.pkl","rb"))
view=lambda k,w:np.frombuffer(b,h["views"][k][2],h["views"][k][1],h["views"][k][0]).reshape(-1,w)
P=view("pos",3)/65535*(np.array(h["hi"])-h["lo"])+h["lo"];IX=view("idx",3).astype(int);part=lambda p:(P[p["v0"]:p["v0"]+p["nv"]],IX[p["f0"]:p["f0"]+p["nf"]])
Jc={j["n"]:np.array(j["c"]) for j in h["joints"]}
skin=part(next(p for p in h["parts"] if p["k"]=="skin"))
# stage1 is before the body was set on the floor; the skeleton tells how far it moved.
fem=np.concatenate([v for (s,n,_),(v,f) in zip(D["bones"],D["B"]) if n=="left femur"]);off=np.array([0,0,0.])
bp=next(p for p in h["parts"] if p["k"]=="bone" and p["n"]=="femL");off[1]=part(bp)[0][:,1].max()-fem[:,1].max();print("floor shift",off.round(4))
ARMB=re.compile(r"(hum|ulna|rad|hand|th[ABC]|[imrl]\d)");ofarm=lambda k,g:bool(ARMB.match(g)) if k=="bone" else g.split("/")[0] in("biceps","triceps","forearm","deltFront","deltSide","deltRear")
items=[("bone",s,n,v+off,f) for (s,n,_),(v,f) in zip(D["bones"],D["B"])]+[("muscle",g+"/"+S,n,v+off,f) for (n,p,s,g,S),(v,f) in zip(D["mus"],D["MM"])]+[("muscle",p["g"]+"/"+p["s"],p["n"],*part(p)) for p in h["parts"] if p["k"]=="muscle" and p["g"] in("abs","lats") and re.search("rectus abd|latissimus",p["n"])]
# The first two lists come from before the frame was widened (shape.py); the parts read from the asset are already wide.
raw=len(D["bones"])+len(D["mus"]);items=[(k,g,n,widen(v,float(ofarm(k,g))) if i<raw else v,f) for i,(k,g,n,v,f) in enumerate(items)]
lo=skin[0].min(0)-.03;dim=np.ceil((skin[0].max(0)+.03-lo)/H).astype(int);print("grid",dim,dim.prod()/1e6)
def solid(v,f):
    """Voxels inside a part. Many scanned parts have open ends, so a part is a thin wall whose inside is filled."""
    m=trimesh.Trimesh(v,f,process=False);n=int(m.area/(H*.27)**2)+200;r=np.random.default_rng(1).random((n,2));t=np.searchsorted(np.cumsum(m.area_faces)/m.area,np.random.default_rng(2).random(n)).clip(0,len(f)-1)
    q=np.r_[r[:,0:1]+r[:,1:]>1];r=np.where(q,1-r,r);tri=v[f[t]];p=tri[:,0]+(tri[:,1]-tri[:,0])*r[:,:1]+(tri[:,2]-tri[:,0])*r[:,1:]
    a=np.maximum(((v.min(0)-lo)/H).astype(int)-3,0);z=np.minimum(((v.max(0)-lo)/H).astype(int)+5,dim);g=np.zeros(z-a,bool);i=((p-lo)/H).astype(int)-a;g[tuple(i.T)]=1
    g=np.pad(g,6);wall=g.sum()
    # Close small openings a little at a time, and stop as soon as the inside holds water.
    for k in range(1,6):
        c=nd.binary_closing(g,iterations=k);w=nd.binary_fill_holes(c)
        if w.sum()>1.12*c.sum() or k==5: break
    w=nd.binary_opening(w,iterations=1)|c;return a,z,w[6:-6,6:-6,6:-6]
arm=np.zeros(dim,bool);trunk=np.zeros(dim,bool)
for k,g,n,v,f in items:
    a,z,o=solid(v,f);sl=tuple(slice(x,y) for x,y in zip(a,z));isarm=ofarm(k,g)
    (arm if isarm else trunk)[sl]|=o
print("parts filled",round(time.time()-T))
sd=lambda o:(nd.distance_transform_edt(~o)-nd.distance_transform_edt(o)).astype(np.float32)*H
a,z,o=solid(*skin);K=np.zeros(dim,bool);K[tuple(slice(x,y) for x,y in zip(a,z))]=o;print('skin litres',round(K.sum()*H**3*1000,1));ds=sd(K)
Xg,Yg,Zg=[lo[k]+(np.arange(dim[k])+.5)*H for k in range(3)];Y=Yg[None,:,None];AX=np.abs(Xg)[:,None,None]
# The scan's own skin fills what muscles leave open: belly, seat, neck, back of the knee. It lies this far inside.
wrist,ankle=(Jc["handL"][1]+Jc["handR"][1])/2,(Jc["footL"][1]+Jc["footR"][1])/2
inset=np.interp(Yg,[ankle-.01,ankle+.07,.45,.62,.80,.95,1.10,1.30,1.42,1.47,1.50],[0,.009,.014,.020,.021,.015,.016,.024,.022,.010,0])[None,:,None]
# Keep the scan's covered, neutral front between the thighs.
groin=np.exp(-((AX/.075)**4+((Y-.86)/.075)**4));inset=inset*(1-.85*groin)
from concurrent.futures import ThreadPoolExecutor
pool=ThreadPoolExecutor(4);da,dt=pool.map(sd,(arm,trunk));isA=(da<dt)&(AX>.12)&(Y<Jc["humL"][1]+.02)
hand=np.clip((wrist+.045-Y)/.05,0,1);ins=np.where(isA&(Y<1.36),.015*(1-hand),inset);core=ds<-np.maximum(ins,.0008)
def fuse(o,r):
    """Fill the gaps between parts with a rounded web, so grooves are soft valleys and not cuts."""
    out=nd.distance_transform_edt(~o)*H<r;return (nd.distance_transform_edt(out)*H>r)|o
A,B=pool.map(lambda q:fuse(*q),((arm|(core&isA),.007),(trunk|(core&~isA),.010)))
# Arms hang against the ribs and thighs. Below the armpit they stay two bodies with a gap between them. Chest and back
# tendons run into the upper arm there, so what lies close to its bone counts as arm.
sa,sb=pool.map(sd,(A,B));pit=1.335;G=np.stack(np.meshgrid(Xg,Yg,Zg,indexing="ij"),-1).astype(np.float32);axis=np.full(dim,9.,np.float32)
for S_ in "LR":
    p,q=Jc["hum"+S_],Jc["ulna"+S_];u=(q-p)/np.linalg.norm(q-p);w=G-p.astype(np.float32);t=np.clip(w@u.astype(np.float32),0,np.linalg.norm(q-p));axis=np.minimum(axis,np.linalg.norm(w-t[...,None]*u.astype(np.float32),axis=-1))
del G,w
# Skin and a little fat. The surface settles part of the way from the bare muscle to the scan's own skin, which keeps
# every form but makes the grooves shallow. It never rises more than CAP, so limbs stay separate.
SOFT,CAP,UNDER=.55,.012,.003
bare=nd.gaussian_filter(sd(A|B),1.2);k=SOFT*np.clip((1.49-Y)/.05,0,1)*np.clip((Y-ankle)/.08,0,1)*(1-hand*isA)*(1-.9*np.exp(-(AX/.045)**4)*(Y<.80))
skinned=np.maximum(bare+k*np.minimum(ds+UNDER-bare,0),bare-CAP);print("skin over muscle mm, 50/90/99%",(np.percentile((bare-skinned)[np.abs(skinned)<.002],[50,90,99])*1000).round(1))
split=nd.gaussian_filter(np.minimum(sa,axis-.036)-np.maximum(sb,.036-axis),2.);gap=(Y<pit)&(np.abs(split)<.013)
both=(skinned<0)&~gap
both=nd.binary_fill_holes(both);sf=sd(both)-.0010;sf=nd.gaussian_filter(sf,1.15);print("field",round(time.time()-T))
v,f,_,_=marching_cubes(sf,0.0);v=lo+(v+.5)*H;m=trimesh.Trimesh(v,f[:,::-1],process=False);cc=trimesh.graph.connected_components(m.face_adjacency,nodes=np.arange(len(f)));m=trimesh.Trimesh(v,m.faces[max(cc,key=len)],process=False);m.remove_unreferenced_vertices()
if m.volume<0: m.invert()
print("fine mesh",len(m.vertices),len(m.faces),"closed",m.is_watertight,"holes through",(2-m.euler_number)//2,"litres",round(m.volume*1000,1))
v,f=fast_simplification.simplify(np.asarray(m.vertices,np.float32),np.asarray(m.faces),target_count=92000,agg=4);m=trimesh.Trimesh(v,f,process=True);print("body",len(m.vertices),len(m.faces),"closed",m.is_watertight)
near=lambda o,q:nd.map_coordinates(o,((q-lo)/H-.5).T,order=1)
MU=[(g,n,v,f) for k,g,n,v,f in items if k=="muscle"]
np.savez("build/body.npz",v=m.vertices,f=m.faces,arm=np.where(m.vertices[:,1]<pit+.004,near(split,m.vertices)<0,near(sa,m.vertices)<near(sb,m.vertices)),off=off);pickle.dump(dict(muscles=MU,bones={n:v for k,g,n,v,f in items if k=="bone" and re.search("(left|right) (ulna|patella|tibia|fibula)$",n)}),open("build/muscles.pkl","wb"));print("s",round(time.time()-T))
