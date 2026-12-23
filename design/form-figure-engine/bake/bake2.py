import pickle,json,numpy as np,trimesh,time,sys
from scipy.spatial import cKDTree
from scipy.sparse import coo_matrix,diags
from scipy.optimize import least_squares
t0=time.time(); D=pickle.load(open("build/stage1.pkl","rb")); bones,B,mus,MM,SK=[D[k] for k in("bones","B","mus","MM","SK")]
N=lambda v:v/np.linalg.norm(v)
bv={}
for (seg,n,_),(v,f) in zip(bones,B): bv.setdefault(n,np.zeros((0,3))); bv[n]=np.r_[bv[n],v]
full={}
def sphere(p,r0):
    c=p.mean(0)
    for _ in range(12):
        r=least_squares(lambda q:np.linalg.norm(p-q[:3],axis=1)-q[3],np.r_[c,r0],loss="soft_l1",f_scale=.001).x
        d=np.abs(np.linalg.norm(p-r[:3],axis=1)-r[3]); p2=p[d<np.quantile(d,.92)]; c=r[:3]; r0=r[3]
        if len(p2)<40: break
        p=p2
    return r[:3],r[3],float(np.abs(np.linalg.norm(p-r[:3],axis=1)-r[3]).mean())
J={};LM={}
for S,w,sg in(("L","left",1),("R","right",-1)):
    fe=bv[f"{w} femur"]; med=-sg
    top=fe[(fe[:,1]>fe[:,1].max()-.055)]; m=top[(top[:,0]*med)>np.quantile(top[:,0]*med,.55)]
    c,r,e=sphere(m,.024); J["fem"+S]=c; print(w,"hip centre",c.round(3),"r mm",round(r*1000,1),"resid mm",round(e*1000,2))
    lo=fe[fe[:,1]<fe[:,1].min()+.045]; a=lo[np.argmax(lo[:,0])]; b=lo[np.argmin(lo[:,0])]; kc=(a+b)/2; J["tib"+S]=kc; LM["kneeAx"+S]=N((a-b)*[1,1,1]).tolist()
    ti=bv[f"{w} tibia"]; fi=bv[f"{w} fibula"]; lm=fi[np.argmin(fi[:,1])]; tl=ti[ti[:,1]<ti[:,1].min()+.02]; mm=tl[np.argmax(tl[:,0]*med)]; J["foot"+S]=(lm+mm)/2+[0,.004,0]
    mt=[bv[f"{w} {o} metatarsal bone"] for o in "first second third fourth fifth".split()]; hd=[q[np.argsort(-q[:,2])[:max(4,len(q)//10)]].mean(0) for q in mt]; J["toe"+S]=(hd[0]+hd[1]+hd[2])/3; LM["mt2"+S]=hd[1].tolist(); LM["mt1"+S]=hd[0].tolist();LM["mt5"+S]=hd[4].tolist()
    ca=bv[f"{w} calcaneus"]; LM["heel"+S]=ca[np.argmin(ca[:,2])].tolist()
    hu=bv[f"{w} humerus"]; top=hu[hu[:,1]>hu[:,1].max()-.05]; ax=N(hu[hu[:,1]>hu[:,1].max()-.05].mean(0)-hu[hu[:,1]<hu[:,1].min()+.03].mean(0)); m=top[(top[:,0]*med)>np.quantile(top[:,0]*med,.5)]
    c,r,e=sphere(m,.023); J["hum"+S]=c; print(w,"GH centre",c.round(3),"r mm",round(r*1000,1),"resid mm",round(e*1000,2))
    lo=hu[hu[:,1]<hu[:,1].min()+.035]; q=lo-lo.mean(0); ml=np.array([1,0,0])-ax*ax[0]; u=np.linalg.svd(q-(q@ax)[:,None]*ax,full_matrices=False)[2][0]; u*=np.sign(u[0]); a=lo[np.argmax(lo@u)]; b=lo[np.argmin(lo@u)]; ec=(a+b)/2; J["ulna"+S]=ec; LM["elbAx"+S]=N(a-b).tolist()
    ra=bv[f"{w} radius"]; ul=bv[f"{w} ulna"]; rh=ra[ra[:,1]>ra[:,1].max()-.012].mean(0); uh=ul[ul[:,1]<ul[:,1].min()+.012].mean(0); rl=ra[ra[:,1]<ra[:,1].min()+.014].mean(0)
    J["rad"+S]=rh; LM["ulnaHead"+S]=uh.tolist(); LM["radDist"+S]=rl.tolist()
    cp=bv[f"{w} capitate"]; lu=bv[f"{w} lunate"]; J["hand"+S]=(cp[np.argmax(cp[:,1])]+lu.mean(0))/2
    for f,o in(("index","second"),("middle","third"),("ring","fourth"),("little","fifth")):
        prev=J["hand"+S]
        for p,k in(("proximal","1"),("middle","2"),("distal","3")):
            v=bv[f"{p} phalanx of {w} {f} finger"]; d=np.linalg.norm(v-prev,axis=1); J[f[0]+k+S]=v[np.argsort(d)[:max(3,len(v)//10)]].mean(0); prev=J[f[0]+k+S]
        LM[f"tip_{f[0]}"+S]=v[np.argmax(np.linalg.norm(v-prev,axis=1))].tolist()
    prev=J["hand"+S]
    for n,k in((f"{w} first metacarpal bone","thA"),(f"proximal phalanx of {w} thumb","thB"),(f"distal phalanx of {w} thumb","thC")):
        v=bv[n]; d=np.linalg.norm(v-prev,axis=1); J[k+S]=v[np.argsort(d)[:max(3,len(v)//10)]].mean(0); prev=J[k+S]
    cl=bv[f"{w} clavicle"]; J["clav"+S]=cl[np.argsort(np.abs(cl[:,0]))[:12]].mean(0); J["scap"+S]=cl[np.argsort(-np.abs(cl[:,0]))[:12]].mean(0)
    J["pat"+S]=J["tib"+S].copy(); LM["patella"+S]=bv[f"{w} patella"].mean(0).tolist()
dc=lambda n:bv[n].mean(0)
for k,o in(("L5","fifth"),("L4","fourth"),("L3","third"),("L2","second"),("L1","first")): J[k]=dc(f"intervertebral disk of {o} lumbar vertebra")
J["thorax"]=dc("intervertebral disk"); J["neckA"]=dc("intervertebral disk of first thoracic vertebra")*.35+dc("intervertebral disk of seventh cervical vertebra")*.65
J["neckB"]=dc("intervertebral disk of fourth cervical vertebra"); a=bv["atlas"]; J["head"]=np.r_[0,a[:,1].max(),a[:,2].mean()]
J["pelvis"]=(J["femL"]+J["femR"])/2
par=dict(pelvis=None,L5="pelvis",L4="L5",L3="L4",L2="L3",L1="L2",thorax="L1",neckA="thorax",neckB="neckA",head="neckB")
for S in "LR":
    par.update({"clav"+S:"thorax","scap"+S:"clav"+S,"hum"+S:"scap"+S,"ulna"+S:"hum"+S,"rad"+S:"ulna"+S,"hand"+S:"rad"+S,"thA"+S:"hand"+S,"thB"+S:"thA"+S,"thC"+S:"thB"+S,"fem"+S:"pelvis","pat"+S:"fem"+S,"tib"+S:"fem"+S,"foot"+S:"tib"+S,"toe"+S:"foot"+S})
    for f in "imrl": par.update({f+"1"+S:"hand"+S,f+"2"+S:f+"1"+S,f+"3"+S:f+"2"+S})
# half-rotation helpers (volume at deep flexion)
HP=[("hipH","pelvis","fem"),("kneeH","fem","tib"),("shoH","scap","hum"),("elbH","hum","ulna")]
names=list(par); 
for S in "LR":
    for h,a,b in HP: names.append(h+S); par[h+S]=(a if a=="pelvis" else a+S); J[h+S]=J[b+S]
idx={n:i for i,n in enumerate(names)}
# symmetric check
print("asym mm",{k:round(float(np.linalg.norm(J[k+"L"]*[-1,1,1]-J[k+"R"]))*1000,1) for k in("fem","tib","foot","hum","ulna","hand")})
for k in("thigh","fem tib"),("shank","tib foot"),("uparm","hum ulna"),("forearm","ulna hand"): a,b=k[1].split(); print(k[0],round(float(np.linalg.norm(J[a+"R"]-J[b+"R"])),3),end=" ")
segv={}
for (seg,n,_),(v,f) in zip(bones,B): segv.setdefault(seg,[]).append(v if len(v)<4000 else v)
tree={s:cKDTree(np.concatenate(v)) for s,v in segv.items()}
def adj(nv,f):
    i=np.r_[f[:,0],f[:,1],f[:,2],f[:,1],f[:,2],f[:,0]]; j=np.r_[f[:,1],f[:,2],f[:,0],f[:,0],f[:,1],f[:,2]]
    A=coo_matrix((np.ones(len(i)),(i,j)),shape=(nv,nv)).tocsr(); A.data[:]=1; d=np.asarray(A.sum(1)).ravel(); return diags(1/np.maximum(d,1))@A
def weights(v,f,segs,p=3.0,it=6,eps=.006):
    d=np.stack([tree[s].query(v)[0] for s in segs],1); w=1/(d+eps)**p; w/=w.sum(1,keepdims=True); A=adj(len(v),f)
    for _ in range(it): w=.5*w+.5*(A@w)
    return w
def full_w(w,segs,sho=None):
    # `sho` scales the shoulder helper per vertex. Chest, lat and armpit tissue pulls straight from trunk to arm;
    # swinging it round the joint would throw it outward when the arm goes overhead.
    o=np.zeros((len(w),len(names)),np.float32)
    for k,s in enumerate(segs): o[:,idx[s]]+=w[:,k]
    for S in "LR":
        for h,a,b in HP:
            bs=[idx[b+S]]+([idx["rad"+S]] if b=="ulna" else [])
            ai=idx[a if a=="pelvis" else a+S]; wa=o[:,ai].copy(); wb=o[:,bs].sum(1); t=wa+wb; q=np.divide(wb,t,out=np.zeros_like(t),where=t>1e-6)
            ha=np.where(q<.5,1-2*q,0); hh=np.where(q<.5,2*q,2-2*q); hb=np.where(q<.5,0,2*q-1); use=(wa>1e-4)&(wb>1e-4)
            if h=="shoH" and sho is not None: ha=sho*ha+(1-sho)*(1-q); hh=sho*hh; hb=sho*hb+(1-sho)*q
            sc=np.divide(hb*t,wb,out=np.ones_like(t),where=use)
            for k in bs: o[:,k]=np.where(use,o[:,k]*sc,o[:,k])
            o[:,ai]=np.where(use,ha*t,wa); o[:,idx[h+S]]=np.where(use,hh*t,0)
    return o
# ---------- authored muscles, fitted to this body
def trunk_hit(groups): 
    vs=[];fs=[];k=0
    for (n,p,s,g,S),(v,f) in zip(mus,MM):
        if g in groups: vs.append(v);fs.append(f+k);k+=len(v)
    for (seg,n,_),(v,f) in zip(bones,B):
        if seg in("thorax","L1","L2","L3","L4","L5","pelvis"): vs.append(v);fs.append(f+k);k+=len(v)
    return trimesh.Trimesh(np.concatenate(vs),np.concatenate(fs),process=False)
skin=trimesh.Trimesh(*SK,process=False)
def outer(mesh,o,d):
    loc,ri,_=mesh.ray.intersects_location(o,d,multiple_hits=True); r=np.full(len(o),np.nan)
    for l,i in zip(loc,ri):
        t=(l-o[i])@d[i]; r[i]=np.nanmax([r[i],t])
    return r
def smooth(g,n):
    for _ in range(n):
        q=g.copy(); q[1:-1,1:-1]=(g[1:-1,1:-1]*2+g[:-2,1:-1]+g[2:,1:-1]+g[1:-1,:-2]+g[1:-1,2:])/6; q[0,1:-1]=(g[0,1:-1]*2+g[0,:-2]+g[0,2:])/4; q[-1,1:-1]=(g[-1,1:-1]*2+g[-1,:-2]+g[-1,2:])/4
        q[1:-1,0]=(g[1:-1,0]*2+g[:-2,0]+g[2:,0])/4; q[1:-1,-1]=(g[1:-1,-1]*2+g[:-2,-1]+g[2:,-1])/4; g=q
    return g
def shell(P,Nr,th):
    a,b=P.shape[:2]; v=np.r_[(P+Nr*th[...,None]).reshape(-1,3),(P-Nr*.0015).reshape(-1,3)]; f=[]; K=a*b
    for i in range(a-1):
        for j in range(b-1):
            q=[i*b+j,i*b+j+1,(i+1)*b+j+1,(i+1)*b+j]; f+=[[q[0],q[1],q[2]],[q[0],q[2],q[3]]]; f+=[[K+q[0],K+q[2],K+q[1]],[K+q[0],K+q[3],K+q[2]]]
    ed=[(i,j) for j in range(b) for i in(0,)]+[(i,b-1) for i in range(1,a)]+[(a-1,j) for j in range(b-2,-1,-1)]+[(i,0) for i in range(a-2,0,-1)]
    e=[i*b+j for i,j in ed]
    for x,y in zip(e,e[1:]+e[:1]): f+=[[x,K+x,K+y],[x,K+y,y]]
    m=trimesh.Trimesh(v,f,process=False); trimesh.repair.fix_normals(m); return m
extra=[]
deep=trunk_hit(["obliques","erectors","serratus","backdeep"])
pub=bv["right hip bone"]; py=float(pub[(np.abs(pub[:,0])<.02)&(pub[:,2]>pub[:,2].max()-.03)][:,1].max()); xi=bv["xiphoid process"][:,1].min(); r5=bv["left fifth costal cartilage"][:,1].min()
for sg,S in((1,"L"),(-1,"R")):
    a,b=44,11; ys=np.linspace(py,r5-.005,a); P=np.zeros((a,b,3)); th=np.zeros((a,b))
    wid=np.interp(ys,[py,py+.1,py+.2,ys[-1]],[.026,.052,.068,.074]); u=np.linspace(0,1,b)
    x=.004+u[None]*(wid[:,None]-.004); o=np.stack([sg*x,np.repeat(ys[:,None],b,1),np.full((a,b),.0)],-1).reshape(-1,3); d=np.tile([0,0,1.],(a*b,1))
    zd=outer(deep,o,d).reshape(a,b); zs=outer(skin,o,d).reshape(a,b); z=np.where(np.isnan(zd),zs-.022,np.minimum(np.maximum(zd,zs-.026),zs-.012)); P=np.stack([sg*x,np.repeat(ys[:,None],b,1),z],-1); P=smooth(P,14)
    v=(ys-py)/(ys[-1]-py); cuts=np.array([.47,.64,.81]); gap=np.min(np.abs(v[:,None]-cuts)/.022,1); belly=np.clip(gap,0,1)**.6
    th=(.0095*np.sin(np.pi*np.clip(u*.94+.03,0,1))**.45)[None]*(.32+.68*belly[:,None])*np.clip(np.minimum(v/.06,(1-v)/.05),.15,1)[:,None]
    n=np.cross(np.gradient(P,axis=0),np.gradient(P,axis=1)); n*=np.sign(n[...,2:3]); n/=np.linalg.norm(n,axis=-1,keepdims=True)
    m=shell(P,n,th); extra.append((f"{'left' if sg>0 else 'right'} rectus abdominis",m,["pelvis","L5","L4","L3","L2","L1","thorax"],"abs",S,None))
    # latissimus: spinous T7..L5 -> iliac crest; insertion anterior-medial proximal humerus
    w="left" if sg>0 else "right"; org=[]
    for o_ in "seventh eighth ninth tenth eleventh twelfth".split(): q=bv[f"{o_} thoracic vertebra"]; org.append(q[np.argmin(q[:,2])])
    for o_ in "first second third fourth fifth".split(): q=bv[f"{o_} lumbar vertebra"]; org.append(q[np.argmin(q[:,2])])
    hb=bv[f"{w} hip bone"]
    for xx in(.05,.08,.105): q=hb[(np.abs(hb[:,0]*sg-xx)<.012)]; q=q[q[:,2]<J["pelvis"][2]+.01]; org.append(q[np.argmax(q[:,1])])
    org=np.array(org); org[:11,0]=sg*.004; s=np.r_[0,np.cumsum(np.linalg.norm(np.diff(org,axis=0),axis=1))]; a,b=40,30; so=np.linspace(0,s[-1],a); O=np.stack([np.interp(so,s,org[:,k]) for k in range(3)],1)
    H=J["hum"+S]; E=J["ulna"+S]; ax=N(E-H); med=N(np.array([-sg,0,.35])); f0=np.linspace(0,1,a)
    I=H+ax*(.035+.045*(1-f0))[:,None]+med*.013    # lower fibres insert higher (tendon twist)
    axil=np.stack([np.full(a,sg*.150),np.interp(f0,[0,.45,1],[1.175,1.135,1.09]),np.full(a,-.012)],1)  # wraps lateral wall below the armpit
    t=np.linspace(0,1,b); Q=np.zeros((a,b,3))
    for j,tt in enumerate(t): Q[:,j]=((1-tt)**2)[...,None]*O+2*tt*(1-tt)*(axil*[1,1,1]+[0,0,-.03])+tt**2*I if False else (1-tt)**2*O+2*tt*(1-tt)*(axil+[sg*.02,0,-.03])+tt**2*I
    Q=Q.reshape(-1,3); c=np.stack([np.zeros(len(Q)),Q[:,1],np.full(len(Q),.045)],1); dv=Q-c; L=np.linalg.norm(dv,axis=1); dv/=L[:,None]
    hd=outer(deep,c,dv); hs=outer(skin,c,dv); tt=np.tile(t,a); tgt=np.where(np.isnan(hd),L,hd+.002); k=np.clip((1-tt)/.38,0,1); k=k*k*(3-2*k); R=L*(1-k)+tgt*k; R=np.where(tt<.7,np.minimum(R,hs-.004),R)
    P=smooth((c+dv*R[:,None]).reshape(a,b,3),10); n=np.cross(np.gradient(P,axis=0),np.gradient(P,axis=1)); n/=np.linalg.norm(n,axis=-1,keepdims=True); n*=np.sign(((P-c.reshape(a,b,3))*n).sum(-1,keepdims=True))
    e=np.minimum(f0/.06,(1-f0)/.06).clip(0,1)[:,None]; th=(.0012+.0085*np.clip((t-.12)/.4,0,1)**1.2*np.clip((1-t)/.12,.35,1))[None]*(.35+.65*e)
    m=shell(P,n,th); extra.append((f"{w} latissimus dorsi",m,["pelvis","L5","L4","L3","L2","L1","thorax","scap"+S,"hum"+S],"lats",S,I.mean(0)))
# ---------- assemble
parts=[];VV=[];FF=[];WW=[];ST=[];TD=[];base=0
def push(name,kind,group,side,v,f,w,strand,tend):
    global base
    parts.append(dict(n=name,k=kind,g=group,s=side,v0=base,nv=len(v),f0=sum(len(x) for x in FF),nf=len(f))); VV.append(v);FF.append(f+base);WW.append(w);ST.append(strand);TD.append(tend);base+=len(v)
# Long tendons run on into the fingers and toes, where skin covers them. Drop those triangles.
HF={S:cKDTree(np.concatenate([tree[k].data for k in tree if k[-1]==S and (k[:4] in("hand",) or k[:3] in("thA","thB","thC") or (len(k)==3 and k[1] in "123") or k[:3]=="toe")]+[bv[f"{'left' if S=='L' else 'right'} {o} metatarsal bone"] for o in "first second third fourth fifth".split()])) for S in "LR"}
LB={S:cKDTree(np.concatenate([tree[k+S].data for k in("rad","ulna","hum","tib","fem")]+[bv[f"{'left' if S=='L' else 'right'} {o}"] for o in("calcaneus","talus")])) for S in "LR"}
def trim(v,f,S,arr):
    out=HF[S].query(v)[0]+.004<LB[S].query(v)[0]; fk=f[~out[f].all(1)]; use=np.unique(fk); mp=np.full(len(v),-1); mp[use]=np.arange(len(use)); return v[use],mp[fk],[a[use] for a in arr]
def fibre(v,f,ins):
    c=v.mean(0); u,s,vt=np.linalg.svd(v-c,full_matrices=False); ax=vt[0]; h=(v-c)@ax; lo,hi=h.min(),h.max(); t=(h-lo)/(hi-lo+1e-9)
    perp=(v-c)-h[:,None]*ax; nb=24; bi=np.clip((t*nb).astype(int),0,nb-1); cen=np.array([perp[bi==k].mean(0) if (bi==k).any() else [0,0,0] for k in range(nb)]); rr=np.linalg.norm(perp-cen[bi],axis=1); R=np.array([np.sqrt((rr[bi==k]**2).mean()) if (bi==k).any() else 0 for k in range(nb)])
    R=np.convolve(np.pad(R,1,mode="edge"),[.25,.5,.25],"valid"); Rm=np.quantile(R,.85)+1e-9; tn=1-np.clip((np.interp(t*nb-.5,np.arange(nb),R)/Rm-.28)/.3,0,1); tn*=np.clip(1-np.minimum(t,1-t)/.34,0,1)**.5
    if ins is not None: q=v-ins; st=q/np.linalg.norm(q,axis=1,keepdims=True)
    else: C=np.stack([np.interp(t*nb-.5,np.arange(nb),cen[:,k]) for k in range(3)],1); st=np.clip((perp-C)/(Rm*2.2),-1,1)
    return st,tn
for (n,p,s,g,S),(v,f) in zip(mus,MM):
    ins=None
    if g in("pecs","gluteMax","gluteMed","trapMid","trapUpper","trapLower","deltFront","deltSide","deltRear","serratus"):
        d=tree[[x for x in s if x[:3] in("hum","fem","sca")][0]].query(v)[0]; ins=v[np.argsort(d)[:max(4,len(v)//40)]].mean(0)
    st,tn=fibre(v,f,ins)
    if g=="itb" or "tendon" in n: tn[:]=1
    # Muscles that cross the shoulder travel a long way overhead, so their weights are spread more evenly.
    w=weights(v,f,s,p=2.4,it=22,eps=.012) if g in("pecs","deltFront","deltSide","deltRear","lats","cuff","biceps","triceps") else weights(v,f,s,it=16) if g=="forearm" else weights(v,f,s)
    if g in("forearm","shin","calves"):
        v,f,(w,st,tn)=trim(v,f,S,[w,st,tn])
        if len(f)==0: continue
    push(n,"muscle",g,S,v,f,full_w(w,s,np.zeros(len(v)) if g in("pecs","lats","pecminor") else None),st,tn)
for n,m,s,g,S,ins in extra:
    v,f=np.asarray(m.vertices),np.asarray(m.faces); st,tn=fibre(v,f,ins)
    if g=="lats":
        nb=30; j=np.tile(np.arange(30),40); j=np.r_[j,j]/29.; tn=np.clip(1-(j-.13)/.16,0,1)*np.repeat(np.tile(np.clip((np.arange(40)/39-.25)/.35,0.25,1),2).reshape(2,40),30,axis=1).ravel()+np.clip((j-.93)/.07,0,1); tn=np.clip(tn,0,1)
    else:
        u=np.tile(np.linspace(0,1,11),44); vv=np.repeat(np.linspace(0,1,44),11); g0=np.min(np.abs(vv[:,None]-np.array([.47,.64,.81]))/.02,1); tn=np.clip(1-g0,0,1); tn=np.r_[tn,tn]
    push(n,"muscle",g,S,v,f,full_w(weights(v,f,s,p=2.2 if g=="lats" else 3,it=16),s,np.zeros(len(v)) if g=="lats" else None),st,tn)
bg={}
for (seg,n,_),(v,f) in zip(bones,B): bg.setdefault(seg,[]).append((n,v,f))
for seg,l in bg.items():
    k=0;vs=[];fs=[];ca=[]
    for n,v,f in l: vs.append(v);fs.append(f+k);k+=len(v);ca.append(np.full(len(v),1. if("cartilage" in n or "disk" in n) else 0.))
    v=np.concatenate(vs); w=np.zeros((len(v),len(names)),np.float32); w[:,idx[seg]]=1; push(seg,"bone",seg,seg[-1] if seg[-1] in "LR" else "",v,np.concatenate(fs),w,np.zeros_like(v),np.concatenate(ca))
# skin: outer shell component only
# The source skin has two walls. The inner one shows through and doubles the arms, so keep only faces that can
# see daylight, clean up stragglers by their neighbours, and take the largest connected sheet.
rg=np.random.default_rng(3); fc=skin.triangles_center; fn0=skin.face_normals; see=np.zeros(len(fc))
for _ in range(14):
    r=rg.normal(size=fc.shape); r/=np.linalg.norm(r,axis=1,keepdims=True); q=fn0+r*.9; q/=np.linalg.norm(q,axis=1,keepdims=True); see+=~skin.ray.intersects_any(fc+fn0*.0006,q)
fa=skin.face_adjacency; Af=coo_matrix((np.ones(2*len(fa)),(np.r_[fa[:,0],fa[:,1]],np.r_[fa[:,1],fa[:,0]])),shape=(len(fc),)*2).tocsr(); sc=(see>0).astype(float)
for _ in range(8): sc=(sc+Af@sc)/(1+np.asarray(Af.sum(1)).ravel())
good=np.flatnonzero(sc>.5); fk=np.zeros(len(fc),bool); fk[good]=1; e2=fa[fk[fa].all(1)]; cc=trimesh.graph.connected_components(e2,nodes=good); big=max(cc,key=len); print("skin faces",len(fc),"outer",len(big))
s2=trimesh.Trimesh(skin.vertices,skin.faces[big],process=False); s2.remove_unreferenced_vertices(); v,f=np.array(s2.vertices),np.array(s2.faces)
def rims(f):
    """Every open edge loop, in fan order. Where two loops touch at a vertex they come back as two loops."""
    ed=np.r_[f[:,[0,1]],f[:,[1,2]],f[:,[2,0]]]; key=set(map(tuple,ed)); nx={}
    for a,b in sorted(key):
        if (b,a) not in key: nx.setdefault(b,[]).append(a)
    out=[]
    for s in sorted(nx):
        path=[s]
        while path and nx.get(path[-1]):
            c=nx[path[-1]].pop()
            if c in path: i=path.index(c); out.append(path[i:]); path=path[:i+1]
            else: path.append(c)
    return [l for l in out if len(l)>2]
# The scan stands with its arms against its ribs, and the two are fused from the elbow to the armpit. Cut them apart
# along the front and back creases, then give the inside of the arm and the ribs a surface of their own.
def arms(v,f):
    y0=v[:,1].min(); y=v[:,1]-y0; nv=[v];nf=[f];k=len(v)
    for sg in(1,-1):
        x=v[:,0]*sg; side=x>.150+.18*(v[:,2]-.025)+.15*(y-1.24); g=nf[0]; m=side[g].sum(1); drop=(m>0)&(m<3)&(y[g].max(1)<1.29)&(y[g].min(1)>1.10)&(x[g].min(1)>.09)&(x[g].max(1)<.23); nf[0]=g[~drop]
        near=lambda l:np.all((x[l]>.09)&(x[l]<.24)&(y[l]>1.1)&(y[l]<1.33)); L=[l for l in rims(nf[0]) if near(l)]; l=max(L,key=len); sd=side[l]; turn=[i for i in range(len(l)) if sd[i]!=sd[i-1]]
        print("armpit",sg,"cut",int(drop.sum()),"rims",[len(q) for q in L],"turns",len(turn)); assert len(turn)==2,"the armpit cut did not leave one clean rim"
        i,j=turn; runs=[l[i:j],l[j:]+l[:i]]
        for r in runs:
            q=v[r]; n=len(r); c=q.mean(0); ring=[np.array(r)]
            for t in(.35,.7): nv.append(q+(c-q)*t); ring.append(np.arange(k,k+n)); k+=n
            nv.append(c[None]); mid=k; k+=1; e=np.arange(n); w=(e+1)%n
            for a,b in zip(ring,ring[1:]): nf+= [np.c_[a[e],a[w],b[e]],np.c_[a[w],b[w],b[e]]]
            nf.append(np.c_[ring[-1][e],ring[-1][w],np.full(n,mid)])
        # The strip that joins the two at the top of the armpit.
        a0,a1,b0,b1=runs[0][0],runs[0][-1],runs[1][0],runs[1][-1]; nf.append(np.array([[a1,b0,b1],[a1,b1,a0]]))
    return np.concatenate(nv),np.concatenate(nf)
v,f=arms(v,f)
# Close the openings (eyes, nostrils, mouth) so the head reads as one sculpted form.
def close(v,f):
    nv=[v];nf=[f];k=len(v);n=0
    for loop in rims(f):
        if len(loop)>90: continue
        nv.append(v[loop].mean(0)[None]); nf.append(np.array([[loop[i],loop[(i+1)%len(loop)],k] for i in range(len(loop))])); k+=1;n+=1
    print("closed openings",n); return np.concatenate(nv),np.concatenate(nf)
ed=np.r_[f[:,[0,1]],f[:,[1,2]],f[:,[2,0]]]; key=set(map(tuple,ed)); rim=np.array(sorted({a for a,b in key if (b,a) not in key}))
v,f=close(v,f); hd=J["head"]
for sg in(1,-1):
    q=v[rim]; q=q[(q[:,1]>hd[1]+.02)&(q[:,1]<hd[1]+.085)&(q[:,2]>hd[2]+.055)&(q[:,0]*sg>.014)&(q[:,0]*sg<.052)]; 
    if len(q)<4: print("no eye rim",sg,len(q)); continue
    b=trimesh.creation.icosphere(2,.0125); c=q.mean(0)-[0,0,.0085]; print("eye",c.round(3)); f=np.r_[f,b.faces+len(v)]; v=np.r_[v,b.vertices+c]
# A neutral, covered figure: the groin is replaced by a smooth membrane between the lower belly and the thighs.
from scipy.sparse.linalg import spsolve
from scipy.sparse import identity
gy=J["pelvis"][1]; R=(np.abs(v[:,0])<.066)&(v[:,1]>gy-.135)&(v[:,1]<gy+.045)&(v[:,2]>J["pelvis"][2]+.0); A0=adj(len(v),f); ri=np.flatnonzero(R); bi=np.flatnonzero(~R); K=(identity(len(v))-A0).tocsr()
v[ri]=np.stack([spsolve(K[ri][:,ri].tocsc(),-(K[ri][:,bi]@v[bi][:,k])) for k in range(3)],1); s2=trimesh.Trimesh(v,f,process=False); print("covered",len(ri))
segs=[s for s in names if s in tree and not s.startswith("pat")]; d=np.stack([tree[s].query(v)[0] for s in segs],1); nr=d.argmin(1); si={s:i for i,s in enumerate(segs)}
def nb(s):
    o={s}; p=par[s]; 
    if p in si:o.add(p)
    for c in segs:
        if par[c]==s:o.add(c)
    if s.startswith("rad"): o.add("hum"+s[-1])
    if s.startswith("hum"): o|={"thorax","scap"+s[-1],"rad"+s[-1]}
    if s=="thorax": o|={"humL","humR","scapL","scapR"}
    return o
al=np.zeros((len(segs),len(segs)),bool)
for s in segs:
    for q in nb(s): al[si[s],si[q]]=1
A=adj(len(v),f)
# The scan stands with its hands against its thighs, so distance alone would glue hip skin to the fingers.
# Distance along the skin tells them apart: a hip is a long walk from a fingertip.
from scipy.sparse.csgraph import dijkstra
e=s2.edges_unique; el=np.linalg.norm(v[e[:,0]]-v[e[:,1]],axis=1); G=coo_matrix((np.r_[el,el],(np.r_[e[:,0],e[:,1]],np.r_[e[:,1],e[:,0]])),shape=(len(v),len(v))).tocsr()
far=np.ones_like(d,bool)
for S in "LR":
    seed=[int(np.argmin(np.linalg.norm(v-LM[f"tip_{q}"+S],axis=1))) for q in "imrl"]; gd=dijkstra(G,indices=seed,min_only=True)
    arm=[si[s] for s in segs if s[-1]==S and (s[:4] in("hand","ulna") or s[:3] in("rad","thA","thB","thC") or (len(s)==3 and s[1] in "123"))]; hum=[si["hum"+S]]
    L=float(np.linalg.norm(J["hum"+S]-J["ulna"+S])+np.linalg.norm(J["ulna"+S]-J["hand"+S])); fa=gd<.18+L*.62; ua=gd<.20+L*1.12
    far[:,arm]&=fa[:,None]; far[:,hum]&=ua[:,None]; leg=[si[s] for s in segs if s[-1]==S and s[:3] in("fem","tib","foo","toe")]+[si["pelvis"]]; far[:,leg]&=~ua[:,None]
d=np.where(far,d,9.); nr=d.argmin(1)
w=1/(d+.012)**4*al[nr]*far; w/=w.sum(1,keepdims=True)
for _ in range(48): w=.5*w+.5*(A@w)
# Raising an arm folds the armpit, and a deep squat folds the belly, further than any other skin. Weights change
# more gradually there.
yy=v[:,1]-v[:,1].min(); fold=np.max([np.exp(-(((v[:,0]*sg-.165)/.055)**2+((yy-1.29)/.06)**2+((v[:,2]-.06)/.09)**2)) for sg in(1,-1)],0)[:,None]
belly=np.exp(-((v[:,0]/.15)**4+((yy-.985)/.075)**4))[:,None]*np.clip((v[:,2]-.06)/.05,0,1)[:,None]
for _ in range(160): w+=.5*np.maximum(fold,belly)*(A@w-w)
# Only four bones fit per vertex. Here that cut would fall differently on neighbours and crinkle the fold, so the
# small shares of far bones are handed to the nearest big one first.
k=np.clip(fold*3,0,1)
for S in "LR":
    for q in [s for s in segs if s[-1]==S and s[:4] in("ulna","hand") or s=="rad"+S]: w[:,[si["hum"+S]]]+=k*w[:,[si[q]]]; w[:,[si[q]]]*=1-k
    w[:,[si["scap"+S]]]+=k*w[:,[si["clav"+S]]]; w[:,[si["clav"+S]]]*=1-k
for q in ("L1","L2","L3","L4","L5","pelvis"): w[:,[si["thorax"]]]+=k*w[:,[si[q]]]; w[:,[si[q]]]*=1-k
mask=np.zeros(len(v)); ex=[s for s in segs if s=="head" or s[:4] in("hand","foot") or s[:3] in("toe","thA","thB","thC") or (len(s)==3 and s[0] in "imrl" and s[1] in "123")]
mask=w[:,[si[s] for s in ex]].sum(1)
push("skin","skin","skin","",v,f,full_w(w,segs,np.clip((v[:,1]-(J["humL"][1]-.045))/.05,0,1)),np.zeros_like(v),mask)
V=np.concatenate(VV);Fc=np.concatenate(FF);Wt=np.concatenate(WW);St=np.concatenate(ST);Td=np.concatenate(TD)
# ---------- AO in rest pose
nrm=np.zeros_like(V); fn=np.cross(V[Fc[:,1]]-V[Fc[:,0]],V[Fc[:,2]]-V[Fc[:,0]]); [np.add.at(nrm,Fc[:,k],fn) for k in range(3)]; nrm/=np.linalg.norm(nrm,axis=1,keepdims=True)+1e-12
rng=np.random.default_rng(1); ao=np.ones(len(V))
def aobake(vsel,occ,nr=40,far=.12):
    oc=trimesh.Trimesh(V,Fc[occ],process=False); q=np.flatnonzero(vsel); acc=np.zeros(len(q))
    for _ in range(nr):
        r=rng.normal(size=(len(q),3)); r/=np.linalg.norm(r,axis=1,keepdims=True); d=nrm[q]+r*.98; d/=np.linalg.norm(d,axis=1,keepdims=True)
        o=V[q]+nrm[q]*.0008; t=oc.ray.intersects_first(o,d) if far is None else None
        loc,ri,_=oc.ray.intersects_location(o,d,multiple_hits=False); h=np.zeros(len(q)); h[ri]=np.clip(1-np.linalg.norm(loc-o[ri],axis=1)/far,0,1)**.7; acc+=h
    ao[q]=1-acc/nr
fk=np.empty(len(Fc),object);vk=np.empty(len(V),object)
for p in parts: fk[p["f0"]:p["f0"]+p["nf"]]=p["k"]; vk[p["v0"]:p["v0"]+p["nv"]]=p["k"]
aobake(vk=="muscle",(fk=="muscle")|(fk=="bone")); aobake(vk=="bone",fk=="bone",far=.08); aobake(vk=="skin",fk=="skin",far=.2)
# ---------- floor + export
floor=float(V[vk=="skin"][:,1].min()); V[:,1]-=floor
for k in J: J[k]=J[k]-[0,floor,0]
for k in LM:
    if "Ax" not in k: LM[k]=(np.array(LM[k])-[0,floor,0]).tolist()
ordr=np.argsort(-Wt,1)[:,:4]; ww=np.take_along_axis(Wt,ordr,1); ww/=ww.sum(1,keepdims=True); wq=np.round(ww*255).astype(int); wq[:,0]+=255-wq.sum(1)
lo,hi=V.min(0),V.max(0); q=np.round((V-lo)/(hi-lo)*65535).astype("<u2")
blob=b"";views={}
def put(n,a):
    global blob
    blob+=b"\0"*(-len(blob)%4); views[n]=[len(blob),a.size,a.dtype.str[1:]]; blob+=a.tobytes()
put("pos",q);put("ji",ordr.astype("u1"));put("jw",wq.astype("u1"));put("strand",np.round(np.clip(St,-1,1)*127).astype("i1"));put("tend",np.round(np.clip(Td,0,1)*255).astype("u1"));put("ao",np.round(np.clip(ao,0,1)*255).astype("u1"))
loc=np.concatenate([Fc[p["f0"]:p["f0"]+p["nf"]]-p["v0"] for p in parts]).astype("<u2"); gl=sorted({p["g"] for p in parts if p["k"]=="muscle"}); mv=np.flatnonzero(vk=="muscle"); gi=np.empty(len(V),int)
for p in parts:
    if p["k"]=="muscle": gi[p["v0"]:p["v0"]+p["nv"]]=gl.index(p["g"])
sp=parts[-1]; sv=V[sp["v0"]:sp["v0"]+sp["nv"]]; dd,ii=cKDTree(V[mv]).query(sv); sg=gi[mv[ii]].astype("u1"); H=np.zeros((len(sv),len(gl)+1),np.float32); H[np.arange(len(sv)),np.where((dd>.045)|(Td[sp["v0"]:sp["v0"]+sp["nv"]]>.35),len(gl),sg)]=1; As=adj(len(sv),Fc[sp["f0"]:sp["f0"]+sp["nf"]]-sp["v0"])
for _ in range(9): H=.5*H+.5*(As@H)
t2=np.argsort(-H,1)[:,:2]; h2=np.take_along_axis(H,t2,1); mxw=h2[:,0]/(h2.sum(1)+1e-9); t2=np.where(t2==len(gl),127,t2); put("skinGroup",np.c_[t2,np.round(mxw*255)].astype("u1").ravel())
put("idx",loc)
json.dump(dict(schema="form.anatomy/1",attribution="BodyParts3D, © The Database Center for Life Science licensed under CC Attribution 4.0 International",modified="Simplified, re-oriented, skinned and shaded for Form. Latissimus dorsi and rectus abdominis are Form-authored from standard attachments; they are not in BodyParts3D.",lo=lo.tolist(),hi=hi.tolist(),views=views,groups=gl,joints=[dict(n=n,p=idx[par[n]] if par[n] else -1,c=np.round(J[n],5).tolist()) for n in names],landmarks={k:np.round(v,5).tolist() for k,v in LM.items()},parts=parts),open("build/anatomy.json","w"),separators=(",",":"))
open("build/anatomy.bin","wb").write(blob)
print("\nverts",len(V),"tris",len(Fc),"bin MB",round(len(blob)/1e6,2),"height",round(float(V[:,1].max()),3),"parts",len(parts),"t",round(time.time()-t0,1))
print({k:v.round(3).tolist() for k,v in J.items() if k[-1]!="L" and k in("pelvis","L5","thorax","neckA","head","clavR","scapR","humR","ulnaR","radR","handR","m1R","femR","tibR","footR","toeR")})
print({k:np.round(v,3).tolist() for k,v in LM.items() if k[-1]=="R" and "tip" not in k})
