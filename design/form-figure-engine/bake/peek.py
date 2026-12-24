"""Quick shaded picture of build/body.npz from chosen sides, for checking the shape without the app.
Use: peek.py out.png LOW HIGH YAW,YAW [WIDTH [CENTRE]], in metres and degrees."""
import sys,numpy as np,trimesh
D=np.load("build/body.npz");m=trimesh.Trimesh(D["v"],D["f"],process=False);y0,y1=[float(x) for x in sys.argv[2:4]];from struct import pack;import zlib
R=[];ph=700
for yaw in [float(a) for a in sys.argv[4].split(",")]:
    a=np.radians(yaw);d=np.array([np.sin(a),0,np.cos(a)]);r=np.array([np.cos(a),0,-np.sin(a)]);s=(y1-y0)/ph;w=int(.62/s) if len(sys.argv)<6 else int(float(sys.argv[5])/s);cx=float(sys.argv[6]) if len(sys.argv)>6 else 0
    X,Y=np.meshgrid((np.arange(w)-w/2)*s,y1-np.arange(ph)*s);o=np.array([cx,0,.05])+X[...,None]*r+d*2;o[...,1]=Y;o=o.reshape(-1,3)
    ti=m.ray.intersects_first(o,np.tile(-d,(len(o),1)));tr=m.triangles[ti];p=o+0;n=m.face_normals[ti];L=r*-.5+np.array([0,.6,0])+d*.6;L/=np.linalg.norm(L)
    # smooth normal by barycentric
    q=np.cross(tr[:,1]-tr[:,0],tr[:,2]-tr[:,0]);t=((tr[:,0]-o)*q).sum(1)/((-d*q).sum(1)+1e-12);h=o-d*t[:,None];bc=trimesh.triangles.points_to_barycentric(tr,h).clip(0,1);n=(m.vertex_normals[m.faces[ti]]*bc[...,None]).sum(1);n/=np.linalg.norm(n,axis=1,keepdims=True)+1e-9
    c=np.where(ti<0,235,40+200*np.clip((n@L)*.75+.25,0,1));R.append(c.reshape(ph,w).astype(np.uint8))
g=np.concatenate(R,1);raw=b"".join(b"\0"+r.tobytes() for r in g);ch=lambda t,d:pack(">I",len(d))+t+d+pack(">I",zlib.crc32(t+d))
open(sys.argv[1],"wb").write(b"\x89PNG\r\n\x1a\n"+ch(b"IHDR",pack(">IIBBBBB",g.shape[1],g.shape[0],8,0,0,0,0))+ch(b"IDAT",zlib.compress(raw))+ch(b"IEND",b""))
