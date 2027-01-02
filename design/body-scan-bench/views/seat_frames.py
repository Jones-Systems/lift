"""Five spread frames per person, sitting, left thigh most nearly across camera 0's view."""
import glob,json,subprocess,sys; from pathlib import Path; import numpy as np
from lifts import mocap,d; from real import Camera,people
FF='ffmpeg'; out=Path('seat'); out.mkdir(exist_ok=True); q=(out/'jobs.jsonl').open('w'); m=open('meta-seat.jsonl','w')
for p in people(d):
    j=mocap(d,p,'HammeringSat'); C=Camera(d,p,0); best=[]
    for s in('left','right'):
        v=j[s+'Knee']-j[s+'Hip']; n=v/np.linalg.norm(v,axis=1,keepdims=True); mid=(j[s+'Knee']+j[s+'Hip'])/2; w=C.at-mid; w/=np.linalg.norm(w,axis=1,keepdims=True)
        fl=np.degrees(np.arctan2(np.hypot(v[:,0],v[:,1]),-v[:,2])); az=np.degrees(np.arccos(np.clip((n*w).sum(1),-1,1))); best.append((s,fl,az))
    dist={s:np.nanmedian(np.linalg.norm(j[s+'Knee']-C.at,axis=1)) for s in('left','right')}; s=min(dist,key=dist.get); fl,az=[(a,b) for t,a,b in best if t==s][0]
    ok=np.where((fl>55)&(abs(az-90)<55)&~np.isnan(j[s+'Hip']).any(1))[0]
    print(p,s,'usable',len(ok),'of',len(fl),'| thigh from down %.0f, across view %.0f'%(np.nanmedian(fl),np.nanmedian(az)))
    if len(ok)<50: continue
    k=[int(ok[i]) for i in np.linspace(5,len(ok)-6,5).round().astype(int)]
    v=glob.glob(f'vid/*__{p}__HammeringSat__camera_0.mp4')[0]; sel='+'.join(rf'eq(n\,{i})' for i in k)
    subprocess.run([FF,'-v','error','-y','-threads','2','-i',v,'-vf',f'select={sel}','-fps_mode','passthrough','-q:v','2',str(out/f'seat-{p}-%d.jpg')],check=True)
    for n,i in enumerate(k,1):
        q.write(json.dumps(dict(id=f'seat-{p}-{n}',image=f'seat-{p}-{n}.jpg',skipMirror=True))+'\n'); m.write(json.dumps(dict(id=f'seat-{p}-{n}',person=p,frame=i,near=s,flex=float(fl[i]),across=float(az[i]),joints={a:b[i].tolist() for a,b in j.items()}))+'\n')
