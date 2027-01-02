"""Arm span from several views fused into one skeleton, on known joints plus Vision's measured error (bank.py).
The model only; arms_sim.py uses it."""
import sys,json; import numpy as np
B = str(__import__('pathlib').Path(__file__).resolve().parents[1])
sys.path.insert(0,B)
D2R=np.pi/180; ARM=('Shoulder','Elbow','Wrist')
def rot(a): c,s=np.cos(a*D2R),np.sin(a*D2R); return np.array([[c,0,s],[0,1,0],[-s,0,c]])
def skeleton(L,arms,yaw):
    """cm; y up, z to the phone, hips' midline at x=z=0. arms: side -> (up, forward, bend)"""
    Q={}; sh=L['torso']+L['thigh']+L['shin']+L.get('ank',7.)
    for s,g in(('left',1),('right',-1)):
        u,f,b=arms[s]; aim=lambda e,f:np.array([g*np.cos(e*D2R)*np.cos(f*D2R),np.sin(e*D2R),np.cos(e*D2R)*np.sin(f*D2R)])
        a=np.array([g*L['shoulders']/2,sh,0]); e=a+L['upper']*aim(u,f); w=e+L['fore']*aim(u+.3*b,f+b)
        for n,p in zip(ARM,(a,e,w)): Q[s+n]=p
    H=L['stature']; Q['nose']=np.array([0,.93*H,.095*H]); Q['ankles']=np.array([0,.045*H,-.045*H])
    R=rot(yaw); return {k:R@v for k,v in Q.items()}
def see(Q,D,h): return {k:np.array([v[0]/(D-v[2]),(v[1]-h)/(D-v[2])]) for k,v in Q.items()}
def front_reading(o):
    """as the app does it: everything at one distance, height scale from nose to ankle"""
    s=(o['nose'][1]-o['ankles'][1])/.87; z=dict(nose=.095,Elbow=-.025,ankles=-.045)
    p={k:v*(1-z.get(k.replace('left','').replace('right',''),0)*s) for k,v in o.items()}; d=lambda a,b:np.linalg.norm(p[a]-p[b])
    return (d('leftShoulder','rightShoulder')+sum(d(q+'Shoulder',q+'Elbow')+d(q+'Elbow',q+'Wrist') for q in('left','right')))/(p['nose'][1]-p['ankles'][1])*1.097
KEYS=[q+n for q in('left','right') for n in ARM]
def fuse(obs,views,H,h,noise,asked,turn_sd,share):
    """One skeleton: shoulders, upper, fore and shoulder height shared; a usual sweep per arm plus each view's own; each view's distance and turn free.
    Gauss-Newton with every finite difference evaluated in one batch."""
    V=len(views); base=np.array([.190,.157,.142,.815])*H; sd=np.array([.02,.012,.012,.02])*H; asked=np.array(asked,float); own=8*max(1-share,.05)**.5; com=8*max(share,.05)**.5
    use=np.array([[not(v=='side' and k[:4]=='left') for k in KEYS]+[v!='back',True] for v in views])
    O=np.array([[obs[i].get(k,np.full(2,np.nan)) for k in KEYS+['nose','ankles']] for i in range(V)]); O=np.where(use[...,None],O,0)
    def res(X):  # X: (batch, 6+8V)
        n=len(X); L=X[:,:4]*sd+base; c=X[:,4:6]; p=X[:,6:].reshape(n,V,8); P=np.zeros((n,V,8,3))
        for j,g in((0,1),(1,-1)):
            u=p[:,:,2+j]*D2R; f=(p[:,:,4+j]+c[:,None,j])*D2R; b=p[:,:,6+j]*D2R; aim=lambda e,f:np.stack([g*np.cos(e)*np.cos(f),np.sin(e),np.cos(e)*np.sin(f)],-1)
            A=np.zeros((n,V,3)); A[...,0]=g*L[:,None,0]/2; A[...,1]=L[:,None,3]; E=A+L[:,None,None,1]*aim(u,f); W=E+L[:,None,None,2]*aim(u+.3*b,f+b); P[:,:,3*j],P[:,:,3*j+1],P[:,:,3*j+2]=A,E,W
        P[:,:,6]=[0,.93*H,.095*H]; P[:,:,7]=[0,.045*H,-.045*H]
        t=(asked+p[:,:,1])*D2R; co,si=np.cos(t)[...,None],np.sin(t)[...,None]; x=co*P[...,0]+si*P[...,2]; z=-si*P[...,0]+co*P[...,2]; D=(260*np.exp(p[:,:,0]))[...,None]-z
        r=np.where(use[...,None],np.stack([x/D,(P[...,1]-h)/D],-1)-O,0)*260/noise
        pr=np.stack([p[:,:,1]/turn_sd,p[:,:,2]/8,p[:,:,3]/8,p[:,:,4]/own,p[:,:,5]/own,(p[:,:,6]-6)/6,(p[:,:,7]-6)/6],-1)
        return np.concatenate([X[:,:4],c/com,pr.reshape(n,-1),r.reshape(n,-1)],1)
    m=6+8*V; x=np.zeros(m); x[6:].reshape(V,8)[:,6:]=6; step=np.full(m,1e-3); best=np.inf; lam=1e-3
    for _ in range(40):
        R=res(x+np.vstack([np.zeros(m),np.diag(step)])); r=R[0]; J=((R[1:]-r)/step[:,None]).T; A=J.T@J; g=J.T@r; cost=r@r
        d=-np.linalg.solve(A+lam*np.diag(np.diag(A)),g); new=x+d; c2=res(new[None])[0]; c2=c2@c2
        if c2<cost: x,lam=new,lam/5
        else: lam*=10
        if abs(cost-c2)<1e-6*cost and c2<=cost or lam>1e8: break
    L=x[:4]*sd+base; return (L[0]+2*(L[1]+L[2]))*1.097
