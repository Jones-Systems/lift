"""Best-case hip height from leg lifts: real joints, exactly side on, zero Vision error.
Learn how the knee usually departs from a fixed-hip circle (mean and covariance against thigh angle) from everyone else, then GLS."""
import glob,re,sys; from pathlib import Path; import numpy as np
from lifts import lifts,mocap,d
GRID=np.arange(5,121,5.)
def load(minpeak):
    rows=[]
    for path in sorted(glob.glob('comfi/mocap*Lower*')):
        p=re.search(r'__(\d{4})__',path).group(1); j=mocap(d,p,'Lower')
        st={k:np.nanmedian(v[:40],0)*100 for k,v in j.items()}
        for L in lifts(j):
            s=L['side']; up=np.arange(L['a'],L['top']+1)
            if len(up)<5 or L['peak']<minpeak or L['ab']>30: continue
            f=np.nanmean(L['f'][up],0); f/=np.linalg.norm(f)
            K=j[s+'Knee'][up]*100; x=(K-st[s+'Hip'])@f; y=(K-st[s+'Hip'])[:,2]
            th=np.degrees(np.arctan2(x,-y)) # angle about the STANDING hip, i.e. what a fixed-hip circle would call it
            T=np.linalg.norm(st[s+'Hip']-st[s+'Knee']); r=np.hypot(x,y)-T
            o=np.argsort(th); g=GRID[(GRID>=max(5,th.min()))&(GRID<=th.max())]
            rows.append(dict(p=p,side=s,peak=th.max(),knee=L['knee'],g=g,e=np.interp(g,th[o],r[o]),T=T))
    return rows
def solve(rows,noise=0.,bent=None,hx=2.,rng=None):
    """LOPO: e(g) ~ N(mu(g),C(g,g')) + basis [1(R), sin(cx), -cos(cy)] * unknown; returns cy error per lift."""
    out=[]
    for p in sorted({r['p'] for r in rows}):
        tr=[r for r in rows if r['p']!=p]
        M=np.full((len(tr),len(GRID)),np.nan)
        for i,r in enumerate(tr): M[i,np.searchsorted(GRID,r['g'])]=r['e']
        mu=np.nanmean(M,0); D=M-mu; ok=~np.isnan(D); D0=np.where(ok,D,0); n=ok.T.astype(float)@ok; C=D0.T@D0/np.maximum(n,1)
        w,V=np.linalg.eigh(C); C=(V*np.maximum(w,.01))@V.T+.05*np.eye(len(GRID))+noise**2*np.eye(len(GRID))
        for r in rows:
            if r['p']!=p: continue
            k=np.searchsorted(GRID,r['g']); t=np.radians(r['g']); A=np.c_[np.ones(len(t)),np.sin(t),-np.cos(t)]
            z=r['e']-mu[k]+(rng.normal(0,noise,len(t)) if noise else 0); W=np.linalg.inv(C[np.ix_(k,k)])
            J=A.T@W@A; J[1,1]+=1/hx**2; est=np.linalg.solve(J,A.T@W@z)
            out.append((p,r['peak'],est[2],np.linalg.inv(J)[2,2]**.5))
    return out
if __name__=='__main__':
    rng=np.random.default_rng(1)
    for mp in(45,75,90):
        rows=load(mp); M=np.array([np.interp([30,60,90],r['g'],r['e'],right=np.nan) for r in rows])
        print('\npeak >=',mp,'lifts',len(rows),'people',len({r['p'] for r in rows}),'| knee-to-standing-hip minus thigh at 30/60/90: mean',np.nanmean(M,0).round(1),'SD',np.nanstd(M,0).round(1))
        for noise in(0,.3,.6,1.):
            o=solve(rows,noise,rng=rng); e=np.array([x[2] for x in o]); who=np.array([x[0] for x in o]); m=np.array([e[who==p].mean() for p in sorted(set(who))])
            print(' noise %.1f: one lift RMS %.1f (model sd %.1f) | person mean of %.1f lifts RMS %.2f SD %.2f'%(noise,np.sqrt(np.mean(e**2)),np.mean([x[3] for x in o]),len(e)/len(m),np.sqrt(np.mean(m**2)),m.std(ddof=1)))
