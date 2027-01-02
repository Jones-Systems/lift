"""One bent side-on still: what it adds to today's front scan. Five folds over bodies; the front scan is re-tuned the same way for a fair comparison."""
import sys,json; import numpy as np; from lift_score import load,pts
work,meta,seen=sys.argv[1:4]; base=json.load(open(work+'/work/types-dev/baseline-primary.json')); bodies={}
for r in load(meta,seen): bodies.setdefault((r['scene'],r['j']),{})[r['pose']]=r
def legs(r):
    P=pts(r['seen'],'crop') or pts(r['seen'],'whole'); n,o=('left','right') if r['near']=='l' else('right','left'); cm=100*r['truth'][n+'Hip'][2]/r['f']; v={k:np.array(a[:2])*cm for k,a in P.items()}
    t={k:np.array(a[:2])*cm for k,a in r['truth'].items()}; c=lambda m:sum(np.linalg.norm(v[m+q]-t[n+q]) for q in('Knee','Ankle')); m=min((n,o),key=c)
    return np.linalg.norm(v[m+'Hip']-v[m+'Knee']),np.linalg.norm(v[m+'Knee']-v[m+'Ankle'])
B=[]
for k,b in bodies.items():
    s=base[f'{k[0]:03d}-{k[1]}-control']
    if 'hipToAnkle' not in s.get('lengths',{}): continue
    r=b['a0']; B.append(dict(H=r['height'],leg=r['thigh']+r['shin'],T=r['thigh'],cell=r['cell'],raw=s['lengths']['hipToAnkle']['cm'],app=s['used']['hipToAnkle']['cm'],**{p:legs(q) for p,q in b.items()}))
H=np.array([b['H'] for b in B]); leg=np.array([b['leg'] for b in B]); M=.4705*H+1.13; dev=leg-M; raw=np.array([b['raw'] for b in B])-M; app=np.array([b['app'] for b in B])
g=lambda p,i:np.array([b[p][i] for b in B]); hc=H-H.mean()
cand={'front scan':[raw],'side still, standing':[g('a0',0)-.235*H,g('a0',1)-.235*H],'thigh 60':[g('a60',0)-.235*H,g('a60',1)-.235*H],'thigh 90':[g('a90',0)-.235*H,g('a90',1)-.235*H],'thigh 75-105 mean':[(g('a75',0)+g('a90',0)+g('a105',0))/3-.235*H,(g('a75',1)+g('a90',1)+g('a105',1))/3-.235*H]}
for n in list(cand)[1:]: cand['front + '+n]=[raw]+[sum(cand[n])]
for target in(4.0,2.33):
    lo,hi=.5,50
    for _ in range(40):
        s=(lo*hi)**.5; w=np.exp(-dev**2/2/s**2); sd=np.sqrt((w*dev**2).sum()/w.sum()); lo,hi=(s,hi) if sd<target else(lo,s)
    w/=w.sum(); print('true spread %.2f, effective bodies %.0f | app as is %.2f'%(np.sqrt((w*dev**2).sum()),1/(w**2).sum(),np.sqrt((w*(app-leg)**2).sum())))
    for n,X in cand.items():
        E=[]
        for rep in range(20):
            X1=np.c_[np.stack(X,1),hc,np.ones(len(B))] ; f=np.random.default_rng(rep).permutation(len(B))%5; p=np.zeros(len(B))
            for q in range(5): t=f!=q; s=np.sqrt(w[t])[:,None]; p[~t]=X1[~t]@np.linalg.lstsq(X1[t]*s,dev[t]*s[:,0],rcond=None)[0]
            E.append(np.sqrt((w*(p-dev)**2).sum()))
        print('   %-34s %.2f'%(n,np.mean(E)))
