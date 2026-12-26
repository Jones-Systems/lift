"""Carry the shipped topology onto the second sculpt. Run after human.py --female in a separate build directory."""
import json,re,zlib
from pathlib import Path
import numpy as np
from scipy.sparse import coo_matrix,diags
from scipy.spatial import cKDTree
from companion import smooth, head_shift

assets=Path(__file__).resolve().parents[3]/"apps/form/assets/figure"
out=Path("build")
a=json.loads((out/"anatomy.json").read_text())
h=json.loads((assets/"figure.json").read_text())
blob=bytearray((assets/"figure.bin").read_bytes())
assert zlib.adler32(blob)==h["adler"] and h["bones"]==[j["n"] for j in a["joints"]]
def view(k):
    offset,n,dtype=h["views"][k]
    return np.frombuffer(blob,dtype="<"+dtype,count=n,offset=offset)
p=view("pos").reshape(-1,3)/65535*np.subtract(h["hi"],h["lo"])+h["lo"]
f=view("idx").astype(int).reshape(-1,3)
n=len(p)
edges=np.stack([f.ravel(),np.roll(f,1,axis=1).ravel()])
A=coo_matrix((np.ones(edges.shape[1]),edges),shape=(n,n)).tocsr()
A=A+A.T
A=diags(1/np.asarray(A.sum(1)).ravel())@A
def blur(v,passes,amount=1):
    step=np.broadcast_to(amount,(n,))[:,None]*.6
    for _ in range(passes): v=v+step*(A@v-v)
    return v
def unit(v): return v/np.maximum(1e-12,np.linalg.norm(v,axis=1,keepdims=True))
def normals(v):
    tri=np.cross(v[f[:,1]]-v[f[:,0]],v[f[:,2]]-v[f[:,0]])
    return unit(np.column_stack([np.bincount(f.ravel(),np.repeat(t,3),minlength=n) for t in tri.T]))
def share(pattern):
    match=np.array([bool(re.match(pattern,b)) for b in h["bones"]])
    return (match[view("bone")]*view("weight")).reshape(n,4).sum(1)/255
arm=share(r"hum|ulna|rad|elbH|hand|th[ABC]|[imrl]\d")
small=share(r"head|foot|toe|hand|th[ABC]|[imrl]\d")
# Sample the difference between corresponding points. Smooth only the displacement so that
# a border in a groove stays in that groove and the fine edges around the eyes survive.
pair=np.load(out/"pair.npz")
source=pair["source"]
p+=normals(p)*((view("height").astype(float)-128)*.0001)[:,None]
d,k=cKDTree(source).query(p,k=12)
w=1/(d*d+.001**2);w/=w.sum(1,keepdims=True)
delta=np.einsum("ijk,ij->ik",(pair["target"]-source)[k],w)
# Spread the displacement over the blades. Closely spaced points there carry markedly
# different amounts of arm and trunk, and need room to separate when the arms rise.
x,y,z=p.T
back=smooth(1.12,1.21,y)*smooth(1.45,1.36,y)*smooth(.21,.15,abs(x))*smooth(0,-.067,z)
shift=blur(delta,7,1-.65*small)
v=p+shift
# The inside of each eye socket has rows closer than a millimetre. Move them with the eye.
socket=smooth(.027,.013,np.linalg.norm(np.c_[abs(x),y,z]-[.0329,1.578,.1218],axis=1))
v+=socket[:,None]*(p+[0,-.0038,.0037-head_shift(1.578)]+np.sign(x[:,None])*[.001,0,0]-v)
# The eyes are separate spheres. Move them as a whole.
for i,key in enumerate(["eyeL","eyeR"]):
    eye=pair[key];centre=(eye.min(0)+eye.max(0))/2
    s=slice(i*len(eye),(i+1)*len(eye))
    assert np.max(np.linalg.norm(p[s]-p[s].mean(0),axis=1))<.015
    v[s]=(p[s]-(p[s].min(0)+p[s].max(0))/2)*1.032+centre
    if i==0: h["eye"]=centre.round(6).tolist()+[.0149]

# One continuous piece of cloth across the chest, round the back and over the shoulders.
# Its signed distance lives on the mesh, so the cloth moves with the same points in every lift.
def top(v):
    x,y,z=v.T
    neck=1.325+.11*smooth(0,.089,abs(x))
    side=.174-.051*smooth(1.225,1.356,y)
    # Sweep below the armpit, clear of the fold that opens when the arm is raised.
    side-=.038*smooth(1.13,1.225,y)*smooth(1.33,1.235,y)*smooth(.067,.025,abs(z+.009))
    return np.minimum.reduce([y-1.087,neck-y,side-abs(x),(.55-arm)*.12])
x,y,z=v.T
shorts=np.minimum(y-.672,.968-y)
below=smooth(-.008,.025,shorts)*(arm<.5)
above=smooth(-.008,.027,top(v))
# Bridge the middle and remove the folds under the fabric. Preserve the outside profile.
front=smooth(.045,.12,z)*smooth(1.10,1.165,y)*smooth(1.33,1.26,y)*smooth(.145,.09,abs(x))
profile=np.interp(y,[1.1,1.155,1.19,1.22,1.25,1.29,1.33],[.146,.152,.161,.163,.154,.119,.094])
v[:,2]+=front*(profile-1.05*x*x-z)
v=blur(v,50,np.maximum(above,below)*(.36+.64*np.exp(-(x/.078)**4)))
# Ease the hollow where the arm rests against the side, leaving room for muscle growth.
pit=np.linalg.norm(np.c_[abs(v[:,0])-.148,v[:,1]-1.245,(v[:,2]+.008)*.62],axis=1)
v=blur(v,54,smooth(.081,.031,pit))
v=blur(v,3,1-small)
soft=blur(v,26,1-small)
up=unit(blur(normals(soft),5))
form=((v-soft)*up).sum(1)
form*=1-smooth(-.006,.002,np.maximum(top(v),np.where(arm<.5,shorts,-1)))
base=v-form[:,None]*up
# Redistribute points along the back (not out from it) where the surface was squeezed.
wide=normals(base)
x,y,z=base.T
# Give the midline and the outer edge of the blade more space as the blade turns.
side=abs(x)-.109
step=blur(base-p,24)-(base-p)
step*=smooth(.054,.023,abs(x))[:,None]
step[:,0]+=.44*x*np.exp(-(x/.02)**2)+.38*np.sign(x)*side*np.exp(-(side/.02)**2)
base+=back[:,None]*(step-wide*(wide*step).sum(1,keepdims=True))
cloth=top(base)
x,y,z=base.T
chest=(abs(x)<.15)&(y>1.14)&(y<1.29)&(z>.063)&(arm<.3)
print("chest",chest.sum(),"points, margin mm",round(1000*cloth[chest].min(),2))
assert chest.sum()>300 and (cloth[chest]>.005).all() and (form[chest]==0).all()
# Contacts follow the surface of the finished clothes (same thickness as view/surface.ts).
fabric=np.maximum(cloth,np.where(arm<.5,np.minimum(y-.672,.968-y),-1))
form[fabric>=-.0005]=0 # includes the half millimetre lost when the seam is packed
cover=np.clip(fabric/.006+.5,0,1)
outside=base+normals(base)*(form*(1-.75*cover)+.0035*cover)[:,None]
for row in a["outline"]:
    band=outside[(abs(y-row[0])<.018)&(abs(x)<.1)]
    row[1:]=[round(band[abs(band[:,0])<.05,2].max(),4),round(band[:,2].min(),4)]
# Pack the same layout for the skin tests. Ship only the views that differ.
def write(path,d): path.write_text(json.dumps(d,ensure_ascii=False,separators=(",",":")))
lo=(base.min(0)-.001).round(5);hi=(base.max(0)+.001).round(5)
view("pos")[:]=np.round((base-lo)/(hi-lo)*65535).ravel()
view("height")[:]=np.clip(np.round(form*1e4+128),0,255)
shared=dict(adler=h["adler"],bytes=len(blob),replace=["pos","height","top"])
h["views"]["top"]=[len(blob),n,"i1"]
blob=blob+np.clip(np.round(cloth*1000),-127,127).astype("i1").tobytes()
h.update(lo=lo.tolist(),hi=hi.tolist(),bind=a["bind"],bytes=len(blob),adler=zlib.adler32(blob))
write(out/"anatomy.json",a)
write(out/"figure.json",h)
(out/"figure.bin").write_bytes(blob)
dest=out/"female";dest.mkdir(exist_ok=True)
write(dest/"anatomy.json",a)
write(dest/"figure.json",dict(h,shared=shared))
(dest/"figure.bin").write_bytes(b"".join(view(k).tobytes() for k in shared["replace"]))
