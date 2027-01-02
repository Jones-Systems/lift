"""usage: arms_score.py <persist>...  Arm span from simulated views. Every plan is tuned the same way on natural folds; the grid gets the natural fit."""
import json,sys; import numpy as np
from level_thigh import rms,compare
PLANS=('two','four','frontback','fused4front','fusedturn','fusedback','fusedside')
for p in sys.argv[1:]:
    N,G=([r for r in json.load(open(f'arms-{s}-{p}.json')) if 'fusedside' in r] for s in('natural','grid')); arr=lambda R,k:np.array([r[k] for r in R])
    def today(R): H=arr(R,'H'); M=1.118*H-15.55; w=4.83**2/(4.83**2+(.026*H)**2); return M+w*(arr(R,'two')*H-M)-arr(R,'span')
    H,s=arr(N,'H'),arr(N,'span'); f=np.arange(len(N))%5; Hg,sg=arr(G,'H'),arr(G,'span'); E={'today':(today(N),today(G))}; post=lambda H:1.28/np.sqrt(1/4.83**2+1/(.026*H)**2); W={'today':(post(H),post(Hg))}
    for k in PLANS:
        X=np.c_[arr(N,k)*H,H,np.ones(len(H))]; e=np.zeros(len(H))
        for q in range(5): t=f!=q; e[~t]=X[~t]@np.linalg.lstsq(X[t],s[t],rcond=None)[0]-s[~t]
        E[k]=e,np.c_[arr(G,k)*Hg,Hg,np.ones(len(Hg))]@np.linalg.lstsq(X,s,rcond=None)[0]-sg; W[k]=(1.28*E[k][0].std(),)*2
    print(f'\nshared sweep {p}: {len(N)} natural, {len(G)} grid')
    for k,(e,g) in E.items(): print('  %-12s'%k+' | '.join('%s %.2f, vs today %s, vs 4 fronts %s, vs 4 fused fronts %s'%(n,rms(x),compare(x,E['today'][i]),compare(x,E['four'][i]),compare(x,E['fused4front'][i])) for i,(n,x) in enumerate((('natural',e),('grid',g)))))
    for k,ee in E.items(): print('  %-12s'%k+' | '.join('%s bias %+.2f, 90%% within %.2f, 80%% range holds %.0f%%'%(n,x.mean(),np.quantile(abs(x),.9),100*np.mean(abs(x)<W[k][i])) for i,(n,x) in enumerate(zip(('natural','grid'),ee))))
    ce=np.array(arr(G,'cell').tolist())
    for k in('fusedturn','fusedback'):
        bad=[(n,compare(E[k][1][ce[:,i]==v],E['today'][1][ce[:,i]==v])) for i,q in enumerate((('women','men'),('short','midheight','tall'),('shortspan','midspan','longspan'),('shortleg','midleg','longleg'),('bmi18','bmi22','bmi30','bmi45'))) for v,n in enumerate(q)]; print('     ',k,'grid groups vs today:',' | '.join(f'{a} {b}' for a,b in bad))
