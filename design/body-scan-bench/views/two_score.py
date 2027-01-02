"""Matched pairs on two surfaces: how far the seen seated leg moves per true cm. Phone height taken as known (no front photos here)."""
import json; import numpy as np; from level_thigh import rd,points,seen_leg
S={(k,r['id']):r for k in('mhr','anny') for r in rd(f'seen5-{k}.jsonl')}; D={}
for m in rd('meta5.jsonl'):
    P=points(S.get((m['surface'],m['id']),{})); g=seen_leg(P,m['f'],(0,0),m['height'],m['near'],90.,False) if P else None
    if g: D[m['surface'],m['bmi'],m['i'],m['off']]=np.array([g[0],g[1],m['thigh'],m['shin']])
rng=np.random.default_rng(917)
for s in('mhr','anny'):
    for b in(25,46):
        I=[i for i in range(15) if (s,b,i,-4.75) in D and (s,b,i,4.75) in D]; d=np.array([D[s,b,i,4.75]-D[s,b,i,-4.75] for i in I]); al=np.array([D[k] for k in D if k[:2]==(s,b)])
        f=lambda x:(x[:,0]/x[:,2],x[:,1]/x[:,3],(x[:,0]+x[:,1])/(x[:,2]+x[:,3])); z=f(d); ci=np.percentile([z[2][rng.integers(len(I),size=len(I))].mean() for _ in range(5000)],[2.5,97.5]); e=al[:,0]+al[:,1]-al[:,2]-al[:,3]
        print(f'{s:5s} BMI {b}: pairs {len(I)}/15 | seen per true cm: thigh {z[0].mean():.2f} shin {z[1].mean():.2f} leg {z[2].mean():.2f} [{ci[0]:.2f}, {ci[1]:.2f}] | seen leg minus true {e.mean():+.1f} / {e.std():.1f}')
