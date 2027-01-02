"""Is the recording's own hip centre right? Sphere through the knee, seen from the pelvis markers, over each leg's lifts."""
import csv,glob,re; from pathlib import Path; import numpy as np
from lifts import mocap,d
def marks(p):
    L=list(csv.reader((d/f'mocap__aligned__{p}__Lower__markers_trajectories.csv').open())); v=np.array([[float(x) if x else np.nan for x in l] for l in L[1:]]); h=L[0]
    return {n:v[:,[i for i,c in enumerate(h) if re.match(rf'{n}_[XYZ]',c)]] for n in('LASI','RASI','LPSI','RPSI','LKNE','LMKNE','RKNE','RMKNE')}
def functional(p):
    M=marks(p); j=mocap(d,p,'Lower'); u=1000/np.nanmedian(np.abs(M['LASI'][:,2])) if np.nanmedian(np.abs(M['LASI'][:,2]))<10 else 1
    P=np.stack([M[k]*u/10 for k in('LASI','RASI','LPSI','RPSI')],1); ref=np.nanmedian(P[:40],0); c0=ref.mean(0); out={}
    R=[];C=[]
    for X in P:
        if np.isnan(X).any(): R.append(np.full((3,3),np.nan)); C.append(np.full(3,np.nan)); continue
        c=X.mean(0); U,_,V=np.linalg.svd((ref-c0).T@(X-c)); D=np.diag([1,1,np.sign(np.linalg.det(V.T@U.T))]); R.append(V.T@D@U.T); C.append(c)
    R,C=np.array(R),np.array(C)
    for s in('left','right'):
        K=j[s+'Knee']*100; q=np.einsum('nji,nj->ni',R,K-C)+c0; H=j[s+'Hip']*100; hq=np.einsum('nji,nj->ni',R,H-C)+c0
        v=q-np.nanmedian(hq,0); ang=np.degrees(np.arccos(-v[:,2]/np.linalg.norm(v,axis=1))); m=~np.isnan(q).any(1)&(ang>8); q=q[m]
        az=np.degrees(np.arctan2(v[m,1],v[m,0])); b=(np.round(ang[m]/8)*100+np.round(az/30)).astype(int); w=1/np.array([np.sum(b==x) for x in b])**.5  # even out poses
        A=np.c_[2*q,np.ones(len(q))]*w[:,None]; x=np.linalg.lstsq(A,(q**2).sum(1)*w,rcond=None)[0]; c=x[:3]; rad=np.sqrt(x[3]+c@c)
        st=np.nanmedian(hq,0); T=np.nanmedian(np.linalg.norm(K-H,axis=1)); out[s]=(c,c-st,rad,rad-T,(np.linalg.norm(q-c,axis=1)-rad).std(),np.nanstd(hq,0).max())
    return out
if __name__=='__main__':
    E=[]
    for f in sorted(glob.glob('comfi/*Lower__markers*')):
        p=re.search(r'__(\d{4})__',f).group(1); o=functional(p)
        for s,(c,dv,r,dr,res,mv) in o.items(): print(p,s,'functional minus given hip, cm xyz',dv.round(1),'radius diff %+.1f fit resid %.2f; given hip wanders in pelvis %.2f'%(dr,res,mv)); E.append([*dv,dr])
    E=np.array(E); print('mean',E.mean(0).round(2),'SD',E.std(0).round(2))
