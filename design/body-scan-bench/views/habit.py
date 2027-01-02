"""How much of the forward/back sweep of arms held out to the side is a person's habit? COMFI 'Upper': separate raises by the same person. usage: habit.py <comfi folder>"""
import glob,re,sys; from pathlib import Path; import numpy as np
from lifts import mocap
d=Path(sys.argv[1]); rows=[]
for path in sorted(glob.glob(f'{d}/mocap*__Upper__joint*')):
    p=re.search(r'__(\d{4})__',path).group(1); j=mocap(d,p,'Upper'); l=(j['leftShoulder']-j['rightShoulder'])*[1,1,0]; l/=np.linalg.norm(l,axis=1,keepdims=True); f=np.cross(l,[0,0,1.])
    S={}
    for s,g in(('left',1),('right',-1)):
        v=j[s+'Wrist']-j[s+'Shoulder']; v/=np.linalg.norm(v,axis=1,keepdims=True); S[s]=(np.degrees(np.arcsin(v[:,2])),np.degrees(np.arctan2((v*f).sum(1),g*(v*l).sum(1))))
    ok=(abs(S['left'][0])<20)&(abs(S['right'][0])<20)&(abs(S['left'][1])<45)&(abs(S['right'][1])<45); i=np.where(ok)[0]
    if not len(i): continue
    for g in np.split(i,np.where(np.diff(i)>20)[0]+1):
        if len(g)>=4: rows.append((p,len(g)/40,np.median(S['left'][1][g]),np.median(S['right'][1][g])))
who=np.array([r[0] for r in rows]); P=[p for p in sorted(set(who)) if (who==p).sum()>=2]; print(len(rows),'raises,',len(P),'people with two or more; raises each',[int((who==p).sum()) for p in P])
def share(P,y):
    G=[y[who==p] for p in P]; n=np.array([len(g) for g in G]); N=n.sum(); k=len(G); m=np.concatenate(G).mean(); W=sum(((g-g.mean())**2).sum() for g in G)/(N-k); B=sum(len(g)*(g.mean()-m)**2 for g in G)/(k-1); n0=(N-(n**2).sum()/N)/(k-1); b=max((B-W)/n0,0); return b/(b+W),b**.5,W**.5,m
rng=np.random.default_rng(0)
for name,y in(('left',np.array([r[2] for r in rows])),('right',np.array([r[3] for r in rows])),('mean of both',np.array([(r[2]+r[3])/2 for r in rows]))):
    s=share(P,y); b=[share([P[i] for i in rng.integers(len(P),size=len(P))],y)[0] for _ in range(2000)]; print(f'{name}: average forward {s[3]:+.1f} deg, between people {s[1]:.1f}, raise to raise {s[2]:.1f}, habit share {s[0]:.2f} [{np.percentile(b,2.5):.2f}, {np.percentile(b,97.5):.2f}]')
