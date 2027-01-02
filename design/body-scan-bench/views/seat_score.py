"""COMFI sitting: does the seen thigh follow the marker thigh? Each leg, Vision points put at the joints' own depth (removes the three-quarter view)."""
import json,sys; import numpy as np; from lifts import d; from real import Camera; from lift_score import load,pts
import re
rows=load('meta-seat.jsonl','seenseat.jsonl'); D={}
for r in rows:
    P=pts(r['seen'],'crop') or pts(r['seen'],'whole')
    if not P: continue
    C=Camera(d,r['person'],0); t={k:np.array(v)*100 for k,v in r['joints'].items()}
    for s in('left','right'):
        if any(s+q not in P for q in('Hip','Knee','Ankle')): continue
        X={q:(C.at*100+C.ray(*P[s+q][:2])*C.depth(t[s+q]/100)*100) for q in('Hip','Knee','Ankle')}
        err=max(np.linalg.norm(X[q]-t[s+q]) for q in('Knee','Ankle'))
        u=t[s+'Knee']-t[s+'Hip']; T=np.linalg.norm(u); u/=T; n=C.at*100-t[s+'Hip']; n/=np.linalg.norm(n); e=X['Hip']-t[s+'Hip']
        D.setdefault((r['person'],s),[]).append((np.linalg.norm(X['Hip']-X['Knee']),T,np.linalg.norm(X['Knee']-X['Ankle']),np.linalg.norm(t[s+'Knee']-t[s+'Ankle']),err,P[s+'Hip'][2],e@u,e[2],np.degrees(np.arccos(abs(u@n)))))
H=lambda p:100*float(re.search(r'height: (\S+)',(d/f'metadata__{p}.yaml').read_text()).group(1))
for name,sides in(('near (right) leg',('right',)),('far (left) leg',('left',)),('both',('left','right'))):
    K=[k for k in D if k[1] in sides]; A=np.array([np.median([x for x in D[k] if x[4]<15] or [[np.nan]*9],0) for k in K]); ok=~np.isnan(A[:,0]); A=A[ok]; h=np.array([H(k[0]) for k in K])[ok]; i=np.arange(len(A))
    def slope(i,c=0,t=1): return np.linalg.lstsq(np.c_[A[i,t],h[i],np.ones(len(i))],A[i,c],rcond=None)[0][0]
    rng=np.random.default_rng(1); b=[slope(rng.integers(len(A),size=len(A))) for _ in range(3000)]; L=A[:,0]+A[:,2]; Lt=A[:,1]+A[:,3]
    dv=lambda v:v-np.c_[h,np.ones(len(h))]@np.linalg.lstsq(np.c_[h,np.ones(len(h))],v,rcond=None)[0]
    print(f'{name}: {len(A)} legs | seen minus marker thigh {np.mean(A[:,0]-A[:,1]):+.1f} / {np.std(A[:,0]-A[:,1]):.2f} cm | slope at fixed height {slope(i):.2f} [{np.percentile(b,2.5):.2f}, {np.percentile(b,97.5):.2f}], corr {np.corrcoef(dv(A[:,0]),dv(A[:,1]))[0,1]:.2f} | marker thigh spread at fixed height {dv(A[:,1]).std():.2f} | leg diff {np.mean(L-Lt):+.1f}/{np.std(L-Lt):.2f} slope {np.linalg.lstsq(np.c_[Lt,h,np.ones(len(h))],L,rcond=None)[0][0]:.2f} | hip along thigh {A[:,6].mean():+.1f}/{A[:,6].std():.1f} up {A[:,7].mean():+.1f}/{A[:,7].std():.1f} | thigh vs line of sight {A[:,8].mean():.0f} | within-person SD of seen thigh {np.mean([np.std([x[0] for x in D[k]]) for k in K]):.2f}')
