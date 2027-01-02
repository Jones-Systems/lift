"""Hip height from side-on knee raises: drawn bodies' Vision error at each thigh angle + real people's pelvis motion (COMFI) laid on top.
Everything is learned from other bodies (5 folds) and other COMFI people. usage: lift_fit.py <work> meta1 seen1 [vision 0|1] [pelvis 0|1]"""
import sys,json,glob; import numpy as np; import lifts_best_case as F; from lift_score import load,pts
work,meta,seen=sys.argv[1:4]; useV=float(sys.argv[4]) if len(sys.argv)>4 else 1; useP=float(sys.argv[5]) if len(sys.argv)>5 else 1; NL=3
G=np.arange(10,106,5.); rng=np.random.default_rng(3)
base=json.load(open(work+'/work/types-dev/baseline-primary.json'))
bodies={}
for r in load(meta,seen): bodies.setdefault((r['scene'],r['j']),{})[r['pose']]=r
def one(b):
    """hip, knee, ankle error of Vision (cm, forward/up) against thigh angle, for the near leg"""
    out={}
    for pose,r in b.items():
        P=pts(r['seen'],'crop') or pts(r['seen'],'whole')
        if not P: continue
        n,o=('left','right') if r['near']=='l' else('right','left'); face=1 if r['near']=='r' else -1; t={k:np.array(v[:2])*[1,-1] for k,v in r['truth'].items()}; cm=100*r['truth'][n+'Hip'][2]/r['f']; v={k:np.array(a[:2])*[1,-1] for k,a in P.items()}
        c=lambda m:sum(np.linalg.norm(v[m+q]-t[n+q]) for q in('Knee','Ankle')) if all(m+q in v for q in('Hip','Knee','Ankle')) else 1e9
        m=min((n,o),key=c)
        if c(m)>1e8: continue
        u=t[n+'Knee']-t[n+'Hip']; ang=np.degrees(np.arctan2(u[0]*face,-u[1])); out[pose]=(ang,{q:(v[m+q]-t[n+q])*cm*[face,1] for q in('Hip','Knee','Ankle')})
    return out
B=[]
for k,b in bodies.items():
    e=one(b); r=b['a0']; s=f'{k[0]:03d}-{k[1]}-control'
    if sum(p in e for p in('a0','a20','a40','a60','a75','a90','a105'))<6 or 'a0' not in e or 'hipToAnkle' not in base[s].get('lengths',{}): continue
    a=sorted((e[p] for p in('a0','a20','a40','a60','a75','a90','a105') if p in e),key=lambda x:x[0]); ang=[x[0] for x in a]
    kv=np.stack([np.interp(G,ang,[x[1]['Knee'][i] for x in a]) for i in(0,1)],1)
    B.append(dict(k=k,cell=r['cell'],H=r['height'],leg=r['thigh']+r['shin'],T=r['thigh'],knee=kv*useV,hip0=e['a0'][1]['Hip']*useV,ank0=e['a0'][1]['Ankle'][1]*useV,app=base[s]['used']['hipToAnkle']['cm'],raw=base[s]['lengths']['hipToAnkle']['cm'],sidehip=e['a0'][1]['Hip'][1],bmi=r['bmi']))
L=F.load(75); byp={}
for r in L: byp.setdefault(r['p'],[]).append(r)
ppl=sorted(byp); print(len(B),'bodies,',len(ppl),'COMFI people')
def curve(r): return np.interp(G,r['g'],r['e'],left=r['e'][0],right=np.nan)
def radial(b,cv,org):
    th=np.radians(G); K=(b['T']+np.nan_to_num(cv)*b['H']/175*useP)[:,None]*np.c_[np.sin(th),-np.cos(th)]+b['knee']-org; return np.where(np.isnan(cv),np.nan,np.hypot(*K.T)),np.arctan2(K[:,0],-K[:,1])
fold=np.array([i%5 for i in range(len(B))])[np.random.default_rng(5).permutation(len(B))]; donor=[ppl[i] for i in rng.integers(len(ppl),size=len(B))]
est=[]
for i,b in enumerate(B):
    tr=[c for q,c in enumerate(B) if fold[q]!=fold[i]]; cu=[curve(r) for p in ppl if p!=donor[i] for r in byp[p]]
    M=np.array([radial(c,cu[(7*n+m)%len(cu)],np.zeros(2))[0]-c['T'] for n,c in enumerate(tr) for m in range(6)]); mu=np.nanmean(M,0); D=M-mu; ok=~np.isnan(D); Z=np.where(ok,D,0); C=Z.T@Z/np.maximum(ok.T.astype(float)@ok,1); w,V=np.linalg.eigh(C); C=(V*np.maximum(w,.02))@V.T+.1*np.eye(len(G))
    hx=np.mean([c['hip0'] for c in tr],0); ha=np.mean([c['ank0'] for c in tr]); org0=b['hip0']-hx; es=[]
    for r in (byp[donor[i]]*NL)[:NL]:
        cv=curve(r); k=np.where(~np.isnan(cv))[0]; org=org0.copy()
        for _ in range(4):
            rr,t=radial(b,cv,org); A=np.c_[np.ones(len(k)),np.sin(t[k]),-np.cos(t[k])]; W=np.linalg.inv(C[np.ix_(k,k)]); J=A.T@W@A; g=A.T@W@(rr[k]-mu[k]); J[1,1]+=1/2**2; g[1]+=(org0[0]-org[0])/2**2; x=np.linalg.solve(J,g); org=org+np.clip(x[1:],-10,10)
        es.append(org[1])
    est.append(np.mean(es)-(b['ank0']-ha))
est=np.array(est); H=np.array([b['H'] for b in B]); leg=np.array([b['leg'] for b in B]); app=np.array([b['app'] for b in B]); raw=np.array([b['raw'] for b in B]); M0=.4705*H+1.13; dev=leg-M0
print('arc hip height error: bias %+.2f SD %.2f | correlation with true leg deviation %.2f'%(est.mean(),est.std(),np.corrcoef(est,dev)[0,1]))
rms=lambda e:np.sqrt(np.mean(e**2)); side=np.array([b['sidehip'] for b in B]); side=side-side.mean()
def cv(X,prior):
    """ridge-free regression with the true spread pinned to a natural or grid population: weight bodies so deviation has SD prior"""
    w=np.exp(-dev**2/2/prior**2)/np.exp(-dev**2/2/4.1**2) if prior<4 else np.ones(len(dev)); w=np.minimum(w,np.percentile(w,95)); X=np.c_[X,np.ones(len(dev))]; p=np.zeros(len(dev))
    for f in range(5):
        t=fold!=f; s=np.sqrt(w[t])[:,None]; p[~t]=X[~t]@np.linalg.lstsq(X[t]*s,dev[t]*s[:,0],rcond=None)[0]
    return p,w
for name,prior in(('grid spread',9),('natural spread',2.33)):
    o=[]
    for lab,X in(('front scan only',np.c_[raw-M0]),('arc only',np.c_[dev+est]),('side still only',np.c_[dev+side]),('front + side still',np.c_[raw-M0,dev+side]),('front + arc',np.c_[raw-M0,dev+est]),('all',np.c_[raw-M0,dev+est,dev+side])):
        p,w=cv(X,prior); o.append((lab,np.sqrt(np.sum(w*(p-dev)**2)/w.sum())))
    w=w/w.sum(); print(name,'true SD %.2f'%np.sqrt(np.sum(w*dev**2)),'| app as is %.2f |'%np.sqrt(np.sum(w*(app-leg)**2)),', '.join('%s %.2f'%x for x in o))
