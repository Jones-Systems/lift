"""Vision's side-on error on real people walking. Vision's points go back into the room at the joint's own depth; the clip's time lag is fitted from moving feet."""
import json,sys; import numpy as np; from lifts import d,mocap; from real import Camera; from lift_score import load,pts
rows=load(sys.argv[1],sys.argv[2]); reading=sys.argv[3] if len(sys.argv)>3 else 'crop'; out=[]; allr=[]
J={}
for r in rows:
    p=r['person']; P=pts(r['seen'],reading) or pts(r['seen'],'whole')
    if not P: continue
    if p not in J: J[p]=(mocap(d,p,'CircularWalking'),Camera(d,p,2))
    j,C=J[p]; i=r['frame']; near,far=('left','right') if r['az']>0 else('right','left'); t={k:np.array(v) for k,v in r['joints'].items()}
    right=C.turn[:,0]*[1,1,0]; right/=np.linalg.norm(right)
    h=(t['leftHip']+t['rightHip'])/2; l=(t['leftHip']-t['rightHip'])*[1,1,0]; f=np.cross(l/np.linalg.norm(l),[0,0,1.]); face=np.sign(f@right)
    put=lambda n,a:C.at+C.ray(*P[a][:2])*C.depth(t[n])
    if any(s+q not in P for s in('left','right') for q in('Hip','Knee','Ankle')): continue
    cost=lambda a:sum(np.linalg.norm(put(near+q,a+q)-t[near+q]) for q in('Knee','Ankle'))
    m=near if cost(near)<=cost(far) else far
    for q in('Hip','Knee','Ankle'):
        e=(put(near+q,m+q)-t[near+q])*100; v=(j[near+q][min(i+3,len(h)*0+len(j[near+q])-1)]-j[near+q][max(i-3,0)])/6*100
        allr.append((p,r['id'],q,e@right*face,e[2],v@right*face,r['flex'],v[2],P[m+q][2],r['az'],near!=m))
ppl=sorted({a[0] for a in allr}); Q=('Hip','Knee','Ankle'); lag={}
for p in ppl:
    a=[x for x in allr if x[0]==p]; y=np.array([x[3] for x in a]); X=np.array([[x[2]==q for q in Q]+[x[5]] for x in a],float)
    w=np.ones(len(y))
    for _ in range(10):
        b=np.linalg.lstsq(X*w[:,None],y*w,rcond=None)[0]; w=1/np.sqrt(1+((y-X@b)/3)**2)
    lag[p]=b[3]
print('frames the markers run ahead (-):',{p:round(float(v),1) for p,v in lag.items()})
E={}
for x in allr: E.setdefault(x[1],{})[x[2]]=(x[3]-lag[x[0]]*x[5],x[4]-lag[x[0]]*x[7],x)
for q in Q:
    a=np.array([[*e[q][:2],e[q][2][6]] for e in E.values() if q in e]); who=np.array([e[q][2][0] for e in E.values() if q in e])
    keep=(abs(a[:,:2])<15).all(1); a,who=a[keep],who[keep]
    pm=np.array([a[who==p].mean(0) for p in ppl if (who==p).any()]); within=np.sqrt(np.mean([a[who==p].var(0) for p in ppl if (who==p).sum()>3],0)); sl=[np.mean([np.polyfit(a[who==p][:,2],a[who==p][:,c],1)[0]*30 for p in ppl if (who==p).sum()>6]) for c in(0,1)]
    print('%-5s n %d/%d | fwd %+.1f, between people %.1f, within %.1f | up %+.1f, between %.1f, within %.1f | change per +30 deg of thigh swing: fwd %+.1f up %+.1f'%(q,keep.sum(),len(keep),pm[:,0].mean(),pm[:,0].std(),within[0],pm[:,1].mean(),pm[:,1].std(),within[1],*sl))
print('swapped sides',sum(x[10] for x in allr)//3,'of',len(E))
