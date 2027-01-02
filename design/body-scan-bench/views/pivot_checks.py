"""pivot.py again with straighter knees, lower lifts, and the ankle arc instead of the knee arc."""
import sys; from pivot import *
def run(p,sel,seg='joint'):
    M=marks(p); j=mocap(d,p,'Lower'); u=10 if np.nanmedian(np.abs(M['LASI'][:,2]))>10 else .01
    P=np.stack([M[k]/u for k in('LASI','RASI','LPSI','RPSI')],1); ref=np.nanmedian(P[:40],0); c0=ref.mean(0); R=[];C=[]
    for X in P:
        if np.isnan(X).any(): R.append(np.full((3,3),np.nan)); C.append(np.full(3,np.nan)); continue
        c=X.mean(0); U,_,V=np.linalg.svd((ref-c0).T@(X-c)); D=np.diag([1,1,np.sign(np.linalg.det(V.T@U.T))]); R.append(V.T@D@U.T); C.append(c)
    R,C=np.array(R),np.array(C); tilt=[]
    for s in('left','right'):
        K=j[s+'Knee']*100; H=j[s+'Hip']*100; A=j[s+'Ankle']*100; loc=lambda Y:np.einsum('nji,nj->ni',R,Y-C)+c0
        q,hq,a=loc(K),loc(H),loc(A); st=np.nanmedian(hq,0); v=q-st; n=np.linalg.norm(v,axis=1); ang=np.degrees(np.arccos(-v[:,2]/n)); w=a-q; kn=np.degrees(np.arccos(np.clip((v*w).sum(1)/n/np.linalg.norm(w,axis=1),-1,1)))
        m=~np.isnan(q).any(1)&~np.isnan(kn)&sel(ang,kn)
        if m.sum()<30 or np.ptp(ang[m])<50: continue
        y=(q if seg=='knee' else a)[m]; az=np.degrees(np.arctan2(v[m,1],v[m,0])); b=(np.round(ang[m]/8)*100+np.round(az/30)).astype(int); wt=1/np.array([np.sum(b==x) for x in b])**.5
        x=np.linalg.lstsq(np.c_[2*y,np.ones(len(y))]*wt[:,None],(y**2).sum(1)*wt,rcond=None)[0]; c=x[:3]; r=np.sqrt(x[3]+c@c)
        yield (c-st)[2],(c-st)[1],(np.linalg.norm(y-c,axis=1)-r).std(),ang[m].max(),j and st[2]-np.nanmedian(A[:40,2])
import glob
P=[re.search(r'__(\d{4})__',f).group(1) for f in sorted(glob.glob('comfi/*Lower__markers*'))]
for name,sel,seg in(('knee, any knee bend',lambda a,k:a>=0,'knee'),('knee, knee bend<35',lambda a,k:k<35,'knee'),('knee, bend<35, lift<60',lambda a,k:(k<35)&(a<60),'knee'),('ankle, knee bend<12',lambda a,k:k<12,'ankle'),('ankle, knee bend<25',lambda a,k:k<25,'ankle')):
    E=np.array([x for p in P for x in run(p,sel,seg)]); print('%-26s legs %d | pivot above given hip %.1f / %.1f cm, forward-back %.1f/%.1f, fit resid %.2f, mean max lift %.0f'%(name,len(E),E[:,0].mean(),E[:,0].std(),E[:,1].mean(),E[:,1].std(),E[:,2].mean(),E[:,3].mean()))
for p in P[:0]: pass
H={p:100*float(re.search(r'height: (\S+)',(d/f'metadata__{p}.yaml').read_text()).group(1)) for p in P if (d/f'metadata__{p}.yaml').exists()}
print(len(H))
