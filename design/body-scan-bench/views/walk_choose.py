"""Pick circular-walking frames where the camera sees the person from the side, over a spread of thigh angles."""
import sys,glob,re,json,subprocess; from pathlib import Path; import numpy as np
from lifts import mocap,d
from real import Camera,people
FF='ffmpeg'
def choose(p,cam=2,n=18,lo=70,hi=110):
    j=mocap(d,p,'CircularWalking'); C=Camera(d,p,cam); h=(j['leftHip']+j['rightHip'])/2
    l=(j['leftHip']-j['rightHip'])*[1,1,0]; l/=np.linalg.norm(l,axis=1,keepdims=True); f=np.cross(l,[0,0,1.]); v=C.at-h
    az=np.degrees(np.arctan2((v*l).sum(1),(v*f).sum(1))); out=[]
    ok=(abs(az)>lo)&(abs(az)<hi)&(np.linalg.norm(v[:,:2],axis=1)>1.8)
    near=np.where(az>0,1,0); K=np.where(near[:,None],j['leftKnee'],j['rightKnee']); H=np.where(near[:,None],j['leftHip'],j['rightHip'])
    t=K-H; fl=np.degrees(np.arctan2((t*f).sum(1),-t[:,2])); idx=np.where(ok&~np.isnan(fl))[0]
    if not len(idx): return [],az,fl,j
    # spread over thigh angle
    want=np.linspace(*np.percentile(fl[idx],[2,98]),n); pick=[]
    for w in want:
        for i in idx[np.argsort(abs(fl[idx]-w))]:
            if all(abs(i-q)>4 for q in pick): pick.append(int(i)); break
    return sorted(pick),az,fl,j
if __name__=='__main__':
    for p in people(d):
        try: k,az,fl,j=choose(p)
        except FileNotFoundError: continue
        print(p,len(k),np.round(fl[k]).astype(int).tolist(),np.round(az[k]).astype(int).tolist())
