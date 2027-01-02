"""lifts_best_case.py again, with the pivot found from the pelvis markers as the truth instead of the recording's hip."""
import lifts_best_case as F, numpy as np; from pivot import functional
import lifts
orig=F.mocap; cache={}
def load(minpeak,which):
    import glob,re; rows=[]
    for path in sorted(glob.glob('comfi/mocap*Lower__joint*')):
        p=re.search(r'__(\d{4})__',path).group(1); j=orig(F.d,p,'Lower'); st={k:np.nanmedian(v[:40],0)*100 for k,v in j.items()}; fn=cache.setdefault(p,functional(p))
        for L in F.lifts(j):
            s=L['side']; up=np.arange(L['a'],L['top']+1)
            if len(up)<5 or L['peak']<minpeak or L['ab']>30: continue
            f=np.nanmean(L['f'][up],0); f/=np.linalg.norm(f); hip=st[s+'Hip'] if which=='given' else fn[s][0]
            K=j[s+'Knee'][up]*100; x=(K-hip)@f; y=(K-hip)[:,2]; th=np.degrees(np.arctan2(x,-y)); T=np.linalg.norm(hip-st[s+'Knee']); r=np.hypot(x,y)-T; o=np.argsort(th); g=F.GRID[(F.GRID>=max(5,th.min()))&(F.GRID<=th.max())]
            rows.append(dict(p=p,side=s,peak=th.max(),g=g,e=np.interp(g,th[o],r[o]),T=T))
    return rows
rng=np.random.default_rng(1)
for which in('given','pivot'):
    for mp in(75,90):
        rows=load(mp,which)
        for noise in(0,.5,1.):
            o=F.solve(rows,noise,rng=rng); e=np.array([x[2] for x in o]); who=np.array([x[0] for x in o]); m=np.array([e[who==p].mean() for p in sorted(set(who))])
            print(which,'peak>=%d noise %.1f: %d lifts %d people, one lift RMS %.2f, person mean RMS %.2f'%(mp,noise,len(e),len(m),np.sqrt(np.mean(e**2)),np.sqrt(np.mean(m**2))))
