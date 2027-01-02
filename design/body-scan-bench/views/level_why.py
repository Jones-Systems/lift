"""Explanation only: how much of the level-leg scatter is scale, and how much is turning away from side-on? Uses the truth on purpose."""
import sys; import numpy as np; from level_thigh import *
rows=gather('..'); nat={r['id']:r for r in rows if r['set']=='natural'}; grid={r['id']:r for r in rows if r['set']=='grid'}
S={r['id']:r for f in('seen3.jsonl','seen4.jsonl') for r in rd(f)}
for which,meta,R in(('natural','meta3.jsonl',nat),('grid','meta4.jsonl',grid)):
    for m in rd(meta):
        P=points(S[m['id']]) ; r=R[m['n'] if which=='natural' else f"{m['scene']:03d}-{m['j']}-control"]; n={'l':'left','r':'right'}[m['near']]
        if not P or any(n+k not in P for k in('Hip','Knee','Ankle')): continue
        c=lambda a,b:(lambda u:np.hypot(u[0],u[1])/np.linalg.norm(u))(np.subtract(m['J'][n+a],m['J'][n+b])); z=100*np.mean([m['truth'][n+k][2] for k in('Hip','Knee','Ankle')])/m['f']
        px=lambda a,b:np.hypot(P[n+a][0]-P[n+b][0],P[n+a][1]-P[n+b][1])*z
        r[m['pose']+'|exact scale']=[px('Hip','Knee'),px('Knee','Ankle')]; r[m['pose']+'|exact scale and turn']=[px('Hip','Knee')/c('Hip','Knee'),px('Knee','Ankle')/c('Knee','Ankle')]
for pose in('sit','sitpoor','up','uppoor'):
    for k in('','|exact scale','|exact scale and turn'):
        A=[r for r in nat.values() if r.get(pose) and r.get(pose+k) and np.isfinite(r['raw'])]; t=np.array([sum(r[pose+k][:2])-r['leg'] for r in A]); p,w,_=folds(A,pose+k); q,_,_=folds(A,None); y=np.array([r['leg'] for r in A]); d=np.mean([rms(folds(A,pose+k,s)[0]-y)-rms(folds(A,None,s)[0]-y) for s in range(20)])
        print(f'{pose+k:32s} n{len(A)} scatter {t.std():.2f} | with photo {rms(p-y):.2f} vs re-tuned front {compare(p-y,q-y)} (20 splits {d:+.2f}) vs today {compare(p-y,np.array([r["app"] for r in A])-y)}')
