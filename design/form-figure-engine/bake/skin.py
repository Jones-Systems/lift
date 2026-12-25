"""Bind the skin of the neck, shoulders and upper trunk so that it moves like a body and not like a doll.
In: build/poses.json + build/poses.f32, every bone in every lift over the whole rep (tools/poses.mjs). Used by dress.py.
Weights that look right at rest say nothing about a hang. So the figure is first posed as an elastic solid: skin over
flesh, held by ribs, shoulder blades, collarbones, neck and arm bones. That gives the shape the skin should take in the
poses that differ most. Then every point gets the few bones that carry it there, in step with its neighbours."""
import json,re,numpy as np,trimesh
from scipy.sparse import coo_matrix,csc_matrix,diags
from scipy.sparse.linalg import splu
from scipy.spatial import Delaunay,cKDTree
POSES,GRID=20,.015        # poses laid out; spacing of the points inside the flesh, in metres
LOW,HIGH,ARM=1.07,1.535,.20 # the skin that is bound anew: from the waist to the jaw, and this far down the upper arm
EASE=.10                  # from here down to ARM the skin passes over to the arm bone alone
BEND,SKIN,SWELL=2.,.01,.3 # how far a turn spreads; how firm the skin is against the flesh; how much squeezed flesh bulges
PULL,CALM,FEW,REACH=.8,5.,.1,.1 # agreement with the neighbours, times this on the ribs; cost of a fifth bone; cost of a bone out of its reach
ramp=lambda x,w:np.clip(x/w,0,1)
# How far a point lies above the line from the skull's base past the ears and along the jaw to the chin: 0 on it, 1 from 2 cm up. The skull carries all of that.
skull=lambda p:ramp(p[:,1]-np.interp(p[:,2],[-.06,.02,.10],[1.575,1.515,1.455]),.02)
def links(f): return np.unique(np.sort(np.r_[f[:,[0,1]],f[:,[1,2]],f[:,[2,0]]],1),axis=0)
def seg(p,a,b): t=np.clip(((p-a)@(b-a))/((b-a)@(b-a)),0,1);return np.linalg.norm(p-a-t[:,None]*(b-a),axis=1)

def poses(names):
    """The poses that lie furthest apart in how neck and shoulders sit on the ribs: turn and move of each bone."""
    h=json.load(open("build/poses.json"));assert h["bones"]==names,"build/poses.json is for another skeleton: run tools/poses.mjs again"
    M=np.fromfile("build/poses.f32","<f4").reshape(-1,len(names),12).astype(float);R,T=M[...,:9].reshape(-1,len(names),3,3),M[...,9:];th=names.index("thorax")
    back=np.swapaxes(R[:,th],1,2);R=np.einsum("pij,pbjk->pbik",back,R);T=np.einsum("pij,pbj->pbi",back,T-T[:,[th]])
    key=[i for i,n in enumerate(names) if re.match(r"(neck|head|clav|scap|shoH|hum)",n)];rest=np.array(h["rest"])[key]
    seen=np.concatenate([np.einsum("pbij,bj->pbi",R[:,key],rest+d)+T[:,key] for d in np.eye(3)*.08],1).reshape(len(R),-1)
    pick=[int(np.linalg.norm(seen-seen.mean(0),axis=1).argmax())];d=np.linalg.norm(seen-seen[pick[0]],axis=1)
    while len(pick)<POSES: pick.append(int(d.argmax()));d=np.minimum(d,np.linalg.norm(seen-seen[pick[-1]],axis=1))
    print("skin poses",[f"{h['ids'][j//h['N']]} {j%h['N']/h['N']:.2f}" for j in pick]);return R[pick],T[pick]

def nearest_turn(S,q,n=2):
    """The turn nearest to each matrix, from the last one on (Müller and others, 2016)."""
    for _ in range(n):
        M=S@q.transpose(0,2,1);d=np.abs(M[:,0,0]+M[:,1,1]+M[:,2,2])+1e-9;x,y,z=(M[:,2,1]-M[:,1,2])/d/2,(M[:,0,2]-M[:,2,0])/d/2,(M[:,1,0]-M[:,0,1])/d/2;k=2/(1+x*x+y*y+z*z);r=np.empty_like(q)
        r[:,0,0],r[:,0,1],r[:,0,2]=1-(y*y+z*z)*k,(x*y-z)*k,(x*z+y)*k;r[:,1,0],r[:,1,1],r[:,1,2]=(x*y+z)*k,1-(x*x+z*z)*k,(y*z-x)*k;r[:,2,0],r[:,2,1],r[:,2,2]=(x*z-y)*k,(y*z+x)*k,1-(x*x+y*y)*k;q=r@q
    return q

def flesh(v,f,p,free,arm,J):
    """Points inside the body, and which bone holds each one: "" for none, "deep" for the shares of the skin around it."""
    vn=trimesh.Trimesh(v,f,process=False).vertex_normals;near=cKDTree(v);inside=lambda c:((c[:,None]-v[(j:=near.query(c,k=3)[1])])*vn[j]).sum(2).mean(1)<0
    g=np.stack(np.meshgrid(*[np.arange(a,b,GRID) for a,b in zip(p.min(0),p.max(0))],indexing="ij"),-1).reshape(-1,3);g=g+np.random.default_rng(1).uniform(-.2,.2,g.shape)*GRID
    g=g[cKDTree(p).query(g,distance_upper_bound=.2)[0]>.55*GRID];g=g[(g[:,1]>p[free][:,1].min()-.01)&(g[:,1]<1.56)&((arm(g)<ARM+.03)|(np.abs(g[:,0])<.15))];g=g[inside(g)];deep=cKDTree(v).query(g)[0]
    q=np.r_[p,g];t=Delaunay(q).simplices;c=q[t];longest=np.linalg.norm(c[:,[0,0,0,1,1,2]]-c[:,[1,2,3,2,3,3]],axis=2).max(1);size=np.abs(np.einsum("ij,ij->i",np.cross(c[:,1]-c[:,0],c[:,2]-c[:,0]),c[:,3]-c[:,0]))/6
    ok=(longest<.045)&(size>1e-12);t,size,c=t[ok],size[ok],c[ok];ok=inside(c.mean(1));t,size=t[ok],size[ok]
    held=np.full(len(g),"",object);held[(((g-[0,1.15,-.012])/(np.array([.118,.215,.082])*[.7,.85,.7]))**2).sum(1)<1]="thorax"
    for S,sg in(("L",1),("R",-1)):
        m=np.array([sg,1,1]);h,s,c,e=(J[n+S] for n in("hum","scap","clav","ulna"));u=(e-h)/np.linalg.norm(e-h)
        held[(seg(g,s+m*[.004,.004,-.004],m*[.075,1.315,-.068])<.012)|(seg(g,m*[.075,1.30,-.066],m*[.088,1.235,-.060])<.012)]="scap"+S # its spine and its inner edge
        held[seg(g,c,s+m*[-.004,.004,.012])<.010]="clav"+S;held[(np.linalg.norm(g-h,axis=1)<.016)|(seg(g,h+u*.10,e)<.013)]="hum"+S
    y=g[:,1];neck=lambda a,b,r:seg(g,J[a],J[b])<r
    held[neck("thorax","neckA",.02)&(y<1.40)&(y>1.30)]="thorax";held[neck("neckA","neckB",.026)&(y>=1.40)]="neckA";held[neck("neckB","head",.028)&(y>=1.465)]="neckB";held[(y>1.53)|(skull(g)==1)]="head"
    held[(held=="")&(deep>.006+(y-1.09)*.3)]="deep" # low on the ribs the skin hardly slides over what lies under it
    return g,held,t,size

def lay(p,tets,size,tri,free,start,Y,Rb):
    """Where the elastic body comes to rest in every pose, with everything that is not free kept in place."""
    n,K=len(p),len(Rb);I,Jn,C=[],[],[];area=SKIN*np.linalg.norm(np.cross(p[tri[:,1]]-p[tri[:,0]],p[tri[:,2]]-p[tri[:,0]]),axis=1)/2
    for r,s in((tets,size),(tri,area)):
        for a in range(r.shape[1]):
            for b in range(a+1,r.shape[1]): i,j=r[:,a],r[:,b];c=s/np.maximum(((p[i]-p[j])**2).sum(1),4e-6);I+=[i,j];Jn+=[j,i];C+=[c,c]
    A=coo_matrix((np.concatenate(C),(np.concatenate(I),np.concatenate(Jn))),shape=(n,n)).tocsr();A.sum_duplicates();A=A/A.data.mean();a=A.tocoo();i,j,w=a.row,a.col,a.data;deg=np.asarray(A.sum(1)).ravel();A=A.astype("f4");dg=deg.astype("f4")
    D=[coo_matrix(((w*(p[i,c]-p[j,c])).astype("f4"),(i,j)),shape=(n,n)).tocsr() for c in range(3)];ds=[np.asarray(d.sum(1)).ravel().astype("f4") for d in D]
    rest=np.zeros((n,3,3));[np.add.at(rest[:,r,c],i,w*(p[i,c]-p[j,c])*(p[i,r]-p[j,r])) for r in range(3) for c in range(3)];vol=np.linalg.det(rest).astype("f4").repeat(K);span=(deg*np.median(np.linalg.norm(p[i]-p[j],axis=1))**2).repeat(K)[:,None,None].astype("f4")
    fix=np.where(free,1e-6,1e3)*deg;lu=splu(csc_matrix(diags(deg+fix)-A.astype(float)),permc_spec="MMD_AT_PLUS_A",options=dict(SymmetricMode=True),diag_pivot_thresh=0.)
    for _ in range(60): start=np.where(free[:,None],(A@start)/dg[:,None],start)
    X=X0=(start[:,None,:]@Y)[:,0];a,_,b=np.linalg.svd(np.einsum("nb,pbij->npij",start,Rb).reshape(-1,3,3));a[:,:,2]*=np.sign(np.linalg.det(a@b))[:,None];Q=(a@b).astype("f4")
    for _ in range(40):
        S=np.stack([(ds[c][:,None]*X-D[c]@X).reshape(n*K,3) for c in range(3)],2);swell=np.clip(np.maximum(np.linalg.det(S)/vol,.05)**-SWELL,.8,1.8)[:,None,None]
        Q=nearest_turn(S+BEND*span*((A@Q.reshape(n,-1))/dg[:,None]).reshape(-1,3,3),Q)
        G=(Q*swell).reshape(n,K,3,3).astype("f4");X=lu.solve((sum((ds[c][:,None]*(g:=G[...,c].reshape(n,-1))+D[c]@g)/2 for c in range(3))+fix[:,None]*X0).astype(float)).astype("f4")
    return X

def reach(k,p):
    """Which points a bone may hold at all (none, unless it is listed here), and how far out of its reach each one is: 0 within, 1 well outside."""
    y,z,x=p[:,1],p[:,2],np.abs(p[:,0]);own=p[:,0]*(-1 if k[-1]=="R" else 1);b=re.sub("[LR]$","",k) if k[0]!="L" else k
    return {"thorax":(y<1.50,0*y),"L1":(y<1.20,ramp(y-1.09,.03)),"L2":(y<1.20,ramp(y-1.13,.04)),"pelvis":(y<1.15,ramp(y-1.11,.04)),**dict.fromkeys(("L5","L4","L3"),(y<1.15,ramp(y-1.08,.03))),
        "neckA":((y>1.33)&(x<.13),ramp(x-.08,.03)),"neckB":((y>1.40)&(x<.085),ramp(1.44-y,.03)),"head":(y>1.455,0*y),"clav":((own>-.012)&(y>1.27)&(z>-.06),ramp(own-.125,.04)),"scap":((own>.004)&(y<1.46),ramp(1.16-y,.04)),
        "hum":((own>.004)&(y<1.42),np.maximum(ramp(.165-own,.04),ramp(1.18-y,.04))),"shoH":((own>.004)&(y<1.42),np.maximum(ramp(.07-own,.04),ramp(1.13-y,.04)))}.get(b,(y<0,0*y))

def fit(p,A,Y,X,free,W0,may,far):
    """At most four shares per point that sum to one and carry it to its laid place, in step with its neighbours."""
    n=len(p);Z=Y-X[:,None,:];G=Z@Z.transpose(0,2,1);pull=(PULL*(1+CALM*ramp(1.24-p[:,1],.08)))[:,None].astype("f4");G[:,range(G.shape[1]),range(G.shape[1])]+=pull
    def shares(W,ok): u=np.where(ok,W,-9.);s=-np.sort(-u,1);c=(np.cumsum(s,1)-1)/np.arange(1,u.shape[1]+1);r=(s>c).sum(1)-1;return (np.maximum(u-c[np.arange(n),r][:,None],0)*ok).astype("f4")
    def rounds(W,ok,m,cost=lambda W:0):
        g=G*(ok[:,:,None]&ok[:,None,:]);h=np.linalg.norm(g,axis=(1,2))[:,None]+1e-9
        for _ in range(m):
            to=pull*(A@W)-cost(W);z,V,t=W,W,1.
            for _ in range(12): new=shares(z-((g@z[...,None])[...,0]-to)/h,ok);t2=(1+np.sqrt(1+4*t*t))/2;z=(new+(t-1)/t2*(new-V)).astype("f4");V,t=new,t2
            W=np.where(free[:,None],V,W0)
        return W
    def blur(W):
        for _ in range(3): W=.5*W+.5*(A@W)
        return W
    W=rounds(W0,may,40)
    # Where five bones compete the weakest two fade together, so the four that stay never change with a jump.
    for much in(.1,.3,1.,3.):
        def cost(W): r=blur(W);fifth=-np.partition(-r,4,1)[:,4:5];return REACH*far+(FEW*much*np.clip(2-r/(fifth+1e-6),0,1)).astype("f4")
        W=rounds(W,may,12,cost)
    four=may&(np.argsort(np.argsort(-blur(W),1),1)<4);four[~free]=W0[~free]>0;return rounds(shares(W,four),four,20)

def bind(v,f,W,names,J):
    """New weights for the points of the neck, shoulders and upper trunk; all others keep theirs."""
    at=names.index;R,T=poses(names);K=len(R);share=lambda rx:W[:,[i for i,n in enumerate(names) if re.match(rx,n)]].sum(1);h,ax=J["humL"],J["ulnaL"]-J["humL"];arm=lambda q:((np.c_[np.abs(q[:,0]),q[:,1:]]-h)@ax)/np.linalg.norm(ax)
    # Jaw, lips and eyelids are fixed to the skull. Half bound to the neck they slide and gape whenever it bends.
    W=W.copy();s=skull(v)[:,None];W*=1-s;W[:,at("head")]+=s[:,0]
    # Further down than ARM the upper arm follows its own bone alone.
    k=ramp(arm(v)-ARM+.05,.05)*(share("(hum|ulna|rad|elbH|hand)")>.5)
    for S in "LR":
        for n in("shoH"+S,"scap"+S,"clav"+S,"thorax"): m=k*(v[:,0]*(1 if S=="L" else -1)>0)*W[:,at(n)];W[:,at(n)]-=m;W[:,at("hum"+S)]+=m
    chain=share("(hum|shoH|ulna|rad|elbH|hand)");on=(v[:,1]>LOW)&(v[:,1]<HIGH)&(share("head$")<.75)&((arm(v)<ARM)|(share("(hum|ulna|rad|elbH|hand)")<.5));e=links(f);ring=on.copy();ring[e[on[e].any(1)].ravel()]=1;sub=np.flatnonzero(ring);new=np.full(len(v),-1);new[sub]=np.arange(len(sub))
    tri=new[f[ring[f].all(1)]];p,free,n=v[sub],on[sub],len(sub);g,held,tets,size=flesh(v,f,p,free,arm,J);d,k=cKDTree(p).query(g,k=6);d=1/(d+1e-3)**2;Wg=(W[sub][k]*(d/d.sum(1,keepdims=True))[...,None]).sum(1)
    q=np.r_[p,g];loose=np.r_[free,held==""];use=[i for i in range(len(names)) if W[sub][:,i].any()];may,far=(np.stack(a,1) for a in zip(*[reach(names[i],p) for i in use]));may[~free]=W[sub][~free][:,use]>0;may[~may.any(1),use.index(at("thorax"))]=1
    for b in set(held)-{"","deep"}: Wg[held==b]=np.eye(len(names))[at(b)]
    Y=(np.einsum("pbij,nj->nbpi",R[:,use],q)+T[:,use].transpose(1,0,2)[None]).reshape(len(q),len(use),3*K).astype("f4");w=np.r_[W[sub],Wg][:,use].astype("f4")
    X=lay(q,tets,size,tri,loose,w,Y,R[:,use])[:n];s=links(tri);A=coo_matrix((np.ones(2*len(s),"f4"),(s.T.ravel(),s[:,::-1].T.ravel())),shape=(n,n)).tocsr();A=(diags(1/np.asarray(A.sum(1)).ravel())@A).tocsr().astype("f4")
    Y=Y[:n];w=fit(p,A,Y,X,free,W[sub][:,use].astype("f4"),may,far.astype("f4"));gap=np.linalg.norm(((w[:,None,:]@Y)[:,0]-X).reshape(n,K,3),axis=2)[free]*1000;print("skin points",int(free.sum()),"flesh",len(g),"mm from the laid skin, 50/90/99%",np.percentile(gap,[50,90,99]).round(1))
    out=W.copy();out[sub[free]]=0;out[np.ix_(sub[free],use)]=w[free]
    # Drawn tight between chest and arm, the skin would meet the stiff arm at an angle and break the biceps in two. So it passes over with no slope at either end.
    s=ramp(arm(v)-EASE,ARM-EASE)*ramp(chain-.5,.4)*on;s=s*s*(3-2*s)
    for S,sg in(("L",1),("R",-1)): m=s*(v[:,0]*sg>0);out*=1-m[:,None];out[:,at("hum"+S)]+=m
    return out
