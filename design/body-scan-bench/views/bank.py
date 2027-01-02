"""Vision's error per view and joint, as a share of height in the picture plane at hip distance. usage: bank.py meta2 seen out"""
import sys,json; import numpy as np; from lift_score import load,pts
W,H=1512,2016
rows=load(sys.argv[1],sys.argv[2]); bank={}; A={}
for r in rows:
    P=pts(r['seen'],'crop') or pts(r['seen'],'whole')
    if not P: A.setdefault(r['view'],[]).append(None); continue
    t={k:np.array(v[:2]) for k,v in r['truth'].items()}; z=np.mean([r['truth'][s+'Hip'][2] for s in('left','right')]); k=100*z/r['f']/r['height']
    v={a:np.array(b[:2]) for a,b in P.items()}
    both=all(s+'Shoulder' in v for s in('left','right'))
    swap=both and r['view']!='side' and (v['leftShoulder'][0]-v['rightShoulder'][0])*(t['leftShoulder'][0]-t['rightShoulder'][0])<0
    nm=lambda a:a if not swap or a=='nose' else('right'+a[4:] if a[0]=='l' else 'left'+a[5:])
    v={nm(a):b for a,b in v.items()}; e={a:((v[a]-t[a])*[k,-k]).tolist()+[P[nm(a)][2]] for a in t if a in v}
    bank.setdefault(r['n'],{})[r['view']]=e; A.setdefault(r['view'],[]).append((e,swap,P,r))
json.dump(bank,open(sys.argv[3],'w'))
for view,x in A.items():
    g=[a for a in x if a]; print(f'\n{view}: read {len(g)}/{len(x)}, names swapped {sum(a[1] for a in g)}')
    for part in('nose','Shoulder','Elbow','Wrist','Hip','Knee','Ankle'):
        for s in(('',) if part=='nose' else('left','right')):
            E=np.array([a[0][s+part]+[a[3]['height']] for a in g if s+part in a[0]]); 
            if len(E)<3: print('  ',s+part,'n',len(E)); continue
            d=E[:,:2]*E[:,3:]
            print('   %-14s n %d conf<.4 %d | across %+.1f / %.1f  up %+.1f / %.1f cm'%(s+part,len(E),(E[:,2]<.4).sum(),d[:,0].mean(),d[:,0].std(),d[:,1].mean(),d[:,1].std()))
