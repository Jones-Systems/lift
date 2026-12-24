"""Bake the drawn figure: one smooth, continuous body on which every surface muscle is raised, outlined and named.
In: build/anatomy.json + build/anatomy.bin. Out: build/figure.json + build/figure.bin.
Each point stores a base position and a height, so an app can show more or less definition from the same file."""
import json,re,sys,zlib,numpy as np,trimesh
from scipy.sparse import coo_matrix,diags
from scipy.sparse.csgraph import dijkstra
from scipy.spatial import cKDTree
EDGE,EARZ=.0125,.050
h=json.load(open("build/anatomy.json"));b=open("build/anatomy.bin","rb").read()
view=lambda k,w:np.frombuffer(b,h["views"][k][2],h["views"][k][1],h["views"][k][0]).reshape(-1,w)
lo,hi=np.array(h["lo"]),np.array(h["hi"]);P=view("pos",3)/65535*(hi-lo)+lo;IX=view("idx",3).astype(int);names=[j["n"] for j in h["joints"]]
def part(p): return P[p["v0"]:p["v0"]+p["nv"]],IX[p["f0"]:p["f0"]+p["nf"]]
sk=next(p for p in h["parts"] if p["k"]=="skin");v,f=part(sk);s=slice(sk["v0"],sk["v0"]+sk["nv"])
W=np.zeros((len(v),len(names)));ji,jw=view("ji",4)[s],view("jw",4)[s]/255.
for k in range(4): np.add.at(W,(np.arange(len(v)),ji[:,k]),jw[:,k])
A0=view("ao",1)[s]/255.
# Keep the body only; the eyeballs are separate pieces.
cc=trimesh.graph.connected_components(np.r_[f[:,:2],f[:,1:]],nodes=np.arange(len(v)));big=np.zeros(len(v),bool);big[max(cc,key=len)]=1;f=f[big[f[:,0]]];new=np.cumsum(big)-1;f=new[f];v,W,A0=v[big],W[big],A0[big]
X=np.c_[v,W,A0]
# ---------- even, fine mesh: split long edges, always both sides at once so no crack can open
while True:
    e=np.sort(np.r_[f[:,[0,1]],f[:,[1,2]],f[:,[2,0]]],1);u,inv=np.unique(e,axis=0,return_inverse=True);inv=inv.reshape(3,-1).T
    mid0=(X[u[:,0],:3]+X[u[:,1],:3])/2;long=np.linalg.norm(X[u[:,0],:3]-X[u[:,1],:3],axis=1)>np.where((mid0[:,1]>1.54)&(mid0[:,1]<1.625)&(((np.abs(mid0[:,0])>.055)&(np.abs(mid0[:,2]-EARZ)<.035))|(mid0[:,2]>.12)),.0055,EDGE)
    if not long.any(): break
    mid=np.full(len(u),-1);mid[long]=len(X)+np.arange(long.sum());X=np.r_[X,(X[u[long,0]]+X[u[long,1]])/2];m=mid[inv];n=(m>=0).sum(1);out=[f[n==0]]
    g,q=f[n==3],m[n==3];out+=[np.c_[g[:,0],q[:,0],q[:,2]],np.c_[g[:,1],q[:,1],q[:,0]],np.c_[g[:,2],q[:,2],q[:,1]],q]
    for r in range(3):
        o=[r,(r+1)%3,(r+2)%3]
        t=(n==1)&(m[:,r]>=0);g=f[t][:,o];a=m[t][:,r];out+=[np.c_[g[:,0],a,g[:,2]],np.c_[a,g[:,1],g[:,2]]]
        t=(n==2)&(m[:,o[2]]<0);g=f[t][:,o];a,c=m[t][:,o[0]],m[t][:,o[1]];out+=[np.c_[a,g[:,1],c],np.c_[g[:,0],a,c],np.c_[g[:,0],c,g[:,2]]]
    f=np.concatenate(out)
v,W,A0=X[:,:3],X[:,3:-1],X[:,-1];nv=len(v);q=(head_:=W[:,names.index("head")]>.9)&(np.abs(v[:,1]-1.583)<.01);print("head at ear height x",v[q].min(0).round(3),v[q].max(0).round(3));print("points",nv,"triangles",len(f))
e=np.unique(np.sort(np.r_[f[:,[0,1]],f[:,[1,2]],f[:,[2,0]]],1),axis=0);A=coo_matrix((np.ones(2*len(e)),(np.r_[e[:,0],e[:,1]],np.r_[e[:,1],e[:,0]])),shape=(nv,nv)).tocsr();A=diags(1/np.asarray(A.sum(1)).ravel())@A
share=lambda rx:W[:,[i for i,n in enumerate(names) if re.match(rx,n)]].sum(1)
head,arm,fine,foot=share("head$"),share("hum|ulna|rad|elbH|hand|th[ABC]|[imrl][123]"),share("hand|th[ABC]|[imrl][123]"),share("foot|toe")
def relax(x,n,free=1.):
    k=np.broadcast_to(np.asarray(free)*.6,(nv,)); k=k[:,None] if x.ndim>1 else k
    for _ in range(n): x=x+k*(A@x-x)
    return x
hold=np.clip(1-np.maximum.reduce([head*.75,fine*.97,foot*.85]),.0,1)
base=relax(v,24,hold);nor=trimesh.Trimesh(base,f,process=False).vertex_normals.copy();wide=relax(nor,12);wide/=np.linalg.norm(wide,axis=1,keepdims=True)+1e-9
base=base+wide*relax(((v-base)*wide).sum(1),20)[:,None]
# The scan has empty eye sockets and no ears. Fill the sockets to a closed, relaxed lid and raise a simple ear.
sock=np.exp(-(((np.abs(base[:,0])-.0335)/.0165)**2+((base[:,1]-1.594)/.0125)**2)**2)*(base[:,2]>.10)*(head>.5);b1=base.copy()
for _ in range(160): base=base+(A@base-base)*sock[:,None]*.6
lidz=.0045*np.exp(-(((np.abs(base[:,0])-.0335)/.0125)**2+((base[:,1]-1.5935)/.0085)**2));base[:,2]+=lidz*(base[:,2]>.10)*(head>.5)
side_=np.abs(base[:,0])>.05;u,w_=(base[:,2]-EARZ+.25*(base[:,1]-1.583))/.0155,(base[:,1]-1.583)/.031;rr=np.hypot(u,w_*(1+.12*(w_<0)));ear=np.where(rr<1.25,np.clip((1.12-rr)/.22,0,1)*(.0125-.0065*np.exp(-(rr/.55)**2))*np.clip(1-.45*u,.3,1.5),0)*side_*(head>.5)
base[:,0]+=np.sign(base[:,0])*ear;base[:,2]-=ear*.45
# ---------- which muscle is outermost here, and how deep
HIDE={"backdeep","pecminor","rhomboids","rotators","hipflex","erectors"}
RULES=[("rectus femoris","Rectus femoris"),("vastus med","Vastus medialis"),("vastus","Vastus lateralis"),("biceps femoris","Biceps femoris"),("semi(membr|tend)","Inner hamstrings"),("lateral head of .* gastro","Outer calf"),("gastro","Inner calf"),("calcaneal","-"),("soleus|plantaris|popliteus","Soleus"),
 ("fibularis","Fibularis"),("tibialis anterior|extensor (dig.*longus|hall)","Shin"),("flexor (digitorum longus|hallucis)|tibialis posterior","Soleus"),("adductor|pectineus|gracilis","Inner thigh"),("sartorius","Sartorius"),("gluteus max","Gluteus maximus"),("gluteus|tensor","Gluteus medius"),("iliotibial","-"),
 ("clavicular part of .* pect","Upper chest"),("pectoralis","Chest"),("acromial","Side deltoid"),("clavicular part of .* delt","Front deltoid"),("spinal part","Rear deltoid"),("coracobr|heads? of .*biceps brachii","Biceps"),("brachialis","Brachialis"),("long head of .* triceps","Long triceps"),("triceps","Lateral triceps"),("anconeus","-"),
 ("brachioradialis|extensor carpi radialis","Brachioradialis"),("extensor|abductor poll|supinator","Forearm extensors"),("flexor|palmaris|pronator","Forearm flexors"),("infraspin|teres minor|supraspin|subscap","Rotator cuff"),("teres major","Teres major"),("latissimus","Latissimus dorsi"),
 ("descending","Upper trapezius"),("transverse part","Middle trapezius"),("ascending","Lower trapezius"),("sternocleido","Sternocleidomastoid"),("scalen|splenius|levator|hyoid","Neck"),("external oblique","External oblique"),("serratus ant","Serratus anterior"),("rectus abd","Abdominals")]
labels=[dict(name="",group="",side="")];key={};VV=[];FF=[];LB=[];k=0
for p in h["parts"]:
    if p["k"]!="muscle" or p["g"] in HIDE: continue
    if p["n"]=="" or "vein" in p["n"]: continue
    nm=next((t for r,t in RULES if re.search(r,p["n"])),None); assert nm,p["n"]
    pv,pf=part(p); sd="L" if pv[:,0].mean()>0 else "R"
    if nm=="-": lab=0
    else:
        q=(nm,p["g"],sd)
        if q not in key: key[q]=len(labels);labels.append(dict(name=nm,group=p["g"],side=sd))
        lab=key[q]
    VV.append(pv);FF.append(pf+k);LB.append(np.full(len(pf),lab));k+=len(pv)
M=trimesh.Trimesh(np.concatenate(VV),np.concatenate(FF),process=False);LB=np.concatenate(LB);nl=len(labels);print("named muscles",nl-1)
ARM={"forearm","biceps","triceps"};TRUNK={"lats","obliques","serratus","abs","pecs","gluteMax","gluteMed","quads","adductors","hams"}
isarm=np.array([l["group"] in ARM for l in labels]);istrunk=np.array([l["group"] in TRUNK for l in labels]);isleg=np.array([l["group"] in("quads","hams","adductors","sartorius","calves","shin") for l in labels])
votes=np.zeros((nv,nl));dep=np.zeros(nv);cnt=np.zeros(nv);rg=np.random.default_rng(5)
for i in range(16):
    d=-wide+(rg.normal(size=wide.shape)*.16 if i else 0);d/=np.linalg.norm(d,axis=1,keepdims=True);o=base+wide*.007
    loc,ri,ti=M.ray.intersects_location(o,d,multiple_hits=False);t=np.linalg.norm(loc-o[ri],axis=1)-.007;lb=LB[ti]
    ok=(t<.036)&~(isarm[lb]&(arm[ri]<.35))&~(istrunk[lb]&(arm[ri]>.65))&(head[ri]<.75);votes[ri[ok],lb[ok]]+=1;dep[ri[ok]]+=t[ok];cnt[ri[ok]]+=1
votes[:,0]+=np.clip(4-cnt,0,4)*.6+20*np.clip(fine*1.6-.5,0,1)+20*np.clip(foot*1.5-.5,0,1)+20*np.clip(head*2-1.1,0,1);votes/=votes.sum(1,keepdims=True)+1e-9
votes=relax(votes,14);lab=votes.argmax(1)
# Small islands join whatever surrounds them.
for _ in range(3):
    same=e[lab[e[:,0]]==lab[e[:,1]]]
    for c in trimesh.graph.connected_components(same,nodes=np.arange(nv),min_len=1):
        if len(c)<nv*(.0012 if lab[c[0]] else .0019):
            r=(A[c]@np.eye(nl)[lab]).sum(0); r[lab[c[0]]]=0
            if r.sum(): lab[c]=r.argmax()
# Some muscles sit too deep under this scan's skin for the rays to separate, so these are placed from landmarks.
def name_it(nm,g,sd,on):
    if (nm,g,sd) not in key: key[(nm,g,sd)]=len(labels);labels.append(dict(name=nm,group=g,side=sd))
    lab[on]=key[(nm,g,sd)]
is_=lambda *n:np.isin(lab,[i for i,l in enumerate(labels) if l["name"] in n]);x,y,z=base.T;ax=np.abs(x);body=arm<.5;fz=wide[:,2]
for sd,sg in(("L",1),("R",-1)):
    on=x*sg>0
    # Back of the forearm: the extensors take the outer rear half.
    q=on&is_("Forearm flexors","Forearm extensors","Brachioradialis");r=np.round(y,2);cx,cz=(np.array([t_[q&(np.abs(y-yy)<.02)].mean() if (q&(np.abs(y-yy)<.02)).any() else 0 for yy in np.unique(r[q])]) for t_ in(ax,z))
    turn=.5*(ax-np.interp(y,np.unique(r[q]),cx))-.86*(z-np.interp(y,np.unique(r[q]),cz));lab[q&(turn>.004)]=key[("Forearm extensors","forearm",sd)];lab[q&(turn<=.004)&is_("Forearm extensors")]=key[("Forearm flexors","forearm",sd)]
    # The lat wraps round the side of the ribs to the armpit.
    lab[on&body&is_("")&(fz<.12)&(y<1.33)&(y>.995+np.clip(ax-.07,0,1)*1.5)&(head<.01)]=key[("Latissimus dorsi","lats",sd)]
    lab[on&body&is_("External oblique")&(fz<.05)&(y<1.33)&(y>1.10+np.clip(ax-.07,0,1)*.5)]=key[("Latissimus dorsi","lats",sd)]
    # Shoulder blade: infraspinatus above teres major, both above the top edge of the lat.
    t=on&body&is_("Latissimus dorsi","")&(fz<0)&(y<1.45);top=1.318+(ax-.1)*.35
    name_it("Rotator cuff","cuff",sd,t&(y>top)&(ax>.05)&(head<.05));name_it("Teres major","lats",sd,t&(y<=top)&(y>top-.03)&(ax>.088))
    # Lower back: the long columns on both sides of the spine.
    name_it("Spinal erectors","erectors",sd,on&body&is_("Latissimus dorsi","")&(fz<-.1)&(ax<np.interp(y,[.95,.99,1.09,1.16,1.215],[.022,.042,.043,.033,0])))
    # Abdominals: two columns in four rows between the ribs and the shorts.
    t=on&body&is_("Abdominals","External oblique","")&(fz>.1)&(y>.93)&(y<1.25)&(ax<np.interp(y,[.93,1.0,1.10,1.20,1.25],[.035,.054,.063,.066,.058]));lab[is_("Abdominals")&on&~t]=key[("External oblique","obliques",sd)]
    row=np.searchsorted([1.058,1.122,1.183],y+.10*ax);labels[key[("Abdominals","abs",sd)]]=dict(name="Abdominals",group="abs",side=sd);lab[t&(row==0)]=key[("Abdominals","abs",sd)]
    for r in(1,2,3): labels.append(dict(name="Abdominals",group="abs",side=sd));lab[t&(row==r)]=len(labels)-1
# Under the shorts the inner thigh is left unnamed near the groin, so no colour is ever shown there.
lab[is_("Inner thigh")&(y>.80)]=0
# Serratus shows as finger-like slips along the ribs, not as one patch.
for sd in "LR":
    q=np.flatnonzero(lab==key[("Serratus anterior","serratus",sd)]);u=y[q]-.55*z[q];row=np.searchsorted(np.quantile(u,[.27,.52,.76]),u)
    for r in(1,2,3): labels.append(dict(labels[key[("Serratus anterior","serratus",sd)]]));lab[q[row==r]]=len(labels)-1
# The rhomboids lie wholly under the middle trapezius, so an app colours the muscle that covers them.
for l in labels:
    if l["group"]=="trapMid": l["over"]="rhomboids"
# Drop names that ended up with no skin of their own.
use=np.unique(np.r_[0,lab]);lab=np.searchsorted(use,lab);labels=[labels[i] for i in use]
nl=len(labels)
x2=lab[e[:,0]]!=lab[e[:,1]];cnt_l=np.bincount(lab,minlength=nl)
# Points on the larger muscle's side of a border become the border itself: they belong to both muscles and sit at distance 0.
a,b2=e[x2].T;big=(cnt_l[lab[a]]*1000+lab[a])>(cnt_l[lab[b2]]*1000+lab[b2]);own=np.where(big,a,b2);oth=np.where(big,b2,a);lab2=lab.copy()
T=np.zeros((nv,nl));np.add.at(T,(own,lab[oth]),1);bd=np.unique(own);lab2[bd]=T[bd].argmax(1)
# Slide them along the skin until each border is a smooth line, not a row of triangle corners.
isb=np.zeros(nv,bool);isb[bd]=1;k=e[isb[e].all(1)];C=coo_matrix((np.ones(2*len(k)),(np.r_[k[:,0],k[:,1]],np.r_[k[:,1],k[:,0]])),shape=(nv,nv)).tocsr();dg=np.asarray(C.sum(1)).ravel();C=diags(1/np.maximum(dg,1))@C;mv=(isb&(dg>1)&(fine<.1)&(head<.5)&(foot<.1))[:,None]
free=(~isb&(fine<.1)&(head<.5)&(foot<.1))[:,None]
for _ in range(14):
    st=(C@base-base)*mv*.5+(A@base-base)*free*.3;st-=(st*wide).sum(1,keepdims=True)*wide;base=base+st
el=np.linalg.norm(base[e[:,0]]-base[e[:,1]],axis=1);G=coo_matrix((np.r_[el,el],(np.r_[e[:,0],e[:,1]],np.r_[e[:,1],e[:,0]])),shape=(nv,nv)).tocsr()
dist=dijkstra(G,indices=bd,min_only=True,limit=.05);dist=np.minimum(dist,.05);
# ---------- height: the scan's own relief, plus a rounded cushion for each muscle, plus the groove between them
have=cnt>3;D=np.where(have,dep/np.maximum(cnt,1),0);w=have.astype(float)
for _ in range(60): D=np.where(have,D,A@D)
D=relax(D,5);relief=np.clip(relax(D,80)-D,-.007,.007)*np.clip(relax(w,6),0,1)
size=np.zeros(nl);np.maximum.at(size,lab,dist);full=np.clip(size[lab]/.02,.35,1.15)
cush=(1-np.exp(-(dist/.0095)))*full*.0066*(lab>0);groove=-.0011*np.exp(-(dist/.004)**2)
soft=relax(((lab>0)*1.),10);hgt=relax(relief*.75*soft+cush+groove*np.clip(soft*1.4,0,1),2)*np.clip(1.15-head*1.4-fine*1.2-foot*1.1,0,1)
print("height mm",(hgt.min()*1000).round(1),(hgt.max()*1000).round(1))
# Smoothing can fold a few triangles over in tight places such as the wrist. Relax those until they lie flat.
for _ in range(30):
    tn_=np.cross(base[f[:,1]]-base[f[:,0]],base[f[:,2]]-base[f[:,0]]);bad=np.unique(f[(tn_*wide[f].mean(1)).sum(1)<.2*np.linalg.norm(tn_,axis=1)]);bad=bad[(fine[bad]<.5)&(head[bad]<.5)&(foot[bad]<.5)]
    if not len(bad): break
    base[bad]+=.6*((A@base)[bad]-base[bad]);hgt[bad]*=.8
print("folded points left",len(bad))
# ---------- fibres: a coordinate that counts across the fibres of each muscle, so an app can draw them at any size
from scipy.sparse.linalg import spsolve
from scipy.sparse import identity
# Fan-shaped muscles run toward the bone they pull on. The rest run along their own length.
FAN={"Chest":(.165,1.345,.10),"Upper chest":(.165,1.345,.10),"Latissimus dorsi":(.155,1.345,.05),"Teres major":(.165,1.34,.06),"Rotator cuff":(.18,1.40,.05),"Front deltoid":(.205,1.265,.085),"Side deltoid":(.205,1.265,.08),"Rear deltoid":(.205,1.265,.07),
 "Upper trapezius":(.15,1.435,.05),"Middle trapezius":(.16,1.43,.04),"Lower trapezius":(.10,1.41,.01),"Gluteus maximus":(.165,.80,.05),"Gluteus medius":(.165,.875,.06)}
ALONG={"External oblique":(-.62,-.72,.30),"Serratus anterior":(.1,.35,-.93),"Abdominals":(0,1,0),"Spinal erectors":(0,1,0)}
D3=np.zeros((nv,3))
for i,l in enumerate(labels):
    q=np.flatnonzero(lab==i)
    if not i or len(q)<3: continue
    sg=1 if l["side"]=="L" else -1
    if l["name"] in FAN: d=np.array(FAN[l["name"]])*[sg,1,1]-base[q]
    elif l["name"] in ALONG: d=np.tile(np.array(ALONG[l["name"]])*[sg,1,1],(len(q),1))
    else: d=np.tile(np.linalg.svd(base[q]-base[q].mean(0),full_matrices=False)[2][0],(len(q),1))
    D3[q]=d/(np.linalg.norm(d,axis=1,keepdims=True)+1e-9)
D3-=(D3*wide).sum(1,keepdims=True)*wide;D3/=np.linalg.norm(D3,axis=1,keepdims=True)+1e-9;turnx=np.cross(wide,D3)
k=e[(lab[e[:,0]]==lab[e[:,1]])&(lab[e[:,0]]>0)];rise=((base[k[:,1]]-base[k[:,0]])*(turnx[k[:,0]]+turnx[k[:,1]])/2).sum(1);m_=len(k)
Gd=coo_matrix((np.r_[-np.ones(m_),np.ones(m_)],(np.r_[np.arange(m_),np.arange(m_)],np.r_[k[:,0],k[:,1]])),shape=(m_,nv)).tocsr()
across=spsolve((Gd.T@Gd+identity(nv)*1e-5).tocsc(),Gd.T@rise);print("fibre coordinate mm",(across.min()*1000).round(),(across.max()*1000).round())
# Turning the palm over spreads evenly down the forearm, from the elbow (ulna) to the wrist (radius).
Jc={j["n"]:np.array(j["c"]) for j in h["joints"]};W=W.copy()
for sd in "LR":
    iu,ir=names.index("ulna"+sd),names.index("rad"+sd);E,ax_=Jc["ulna"+sd],Jc["hand"+sd]-Jc["ulna"+sd];t=np.clip((((base-E)@ax_)/(ax_@ax_)-.08)/.86,0,1);both=W[:,iu]+W[:,ir];W[:,iu]=both*(1-t);W[:,ir]=both*t
    # The scan's hands hang beside the thighs, so a few forearm points still follow the hip. Give them back to the arm.
    low=np.flatnonzero((arm>.25)&(((base-E)@ax_)/(ax_@ax_)>.12)&(base[:,0]*ax_[0]>0));own=np.array([bool(re.match(r"(hum|ulna|rad|elbH|hand|th[ABC]|[imrl]\d)",n)) and n.endswith(sd) for n in names])
    stray=W[low][:,~own].sum(1);print("forearm points partly on another part",int((stray>.02).sum()));W[np.ix_(low,np.flatnonzero(~own))]=0
    for _ in range(4): W[low]=W[low]*.5+.5*(A[low]@W)
    W[np.ix_(low,np.flatnonzero(~own))]=0;W[low]/=W[low].sum(1,keepdims=True)
# ---------- write
order=np.argsort(-W,1)[:,:4];ww=np.take_along_axis(W,order,1);ww/=ww.sum(1,keepdims=True);wi=np.floor(ww*255).astype(int);wi[:,0]+=255-wi.sum(1)
L,H=base.min(0)-.001,base.max(0)+.001
# Order triangles so neighbours sit together: it draws faster and packs smaller.
from scipy.sparse.csgraph import reverse_cuthill_mckee
o=reverse_cuthill_mckee(G,symmetric_mode=True);r=np.empty(nv,int);r[o]=np.arange(nv);f=r[f];f=f[np.argsort(f.min(1),kind="stable")]
blob=b"";views={}
def put(n,a):
    global blob
    blob+=b"\0"*(-len(blob)%4);views[n]=[len(blob),a.size,a.dtype.str[1:]];blob+=a.tobytes()
put("pos",np.round((base[o]-L)/(H-L)*65535).astype("<u2"));put("idx",f.astype("<u2" if nv<65536 else "<u4"));put("bone",order[o].astype("u1"));put("weight",wi[o].astype("u1"))
put("height",np.clip(np.round(hgt[o]*1e6/100)+128,0,255).astype("u1"));put("label",lab[o].astype("u1"));put("other",lab2[o].astype("u1"));put("fibre",np.clip(np.round(across[o]*1e5)+32768,0,65535).astype("<u2"));put("edge",np.clip(np.round(dist[o]/.02*255),0,255).astype("u1"));put("ao",np.round(np.clip(relax(A0,6),0,1)[o]*255).astype("u1"))
json.dump(dict(schema="form.figure/1",attribution=h["attribution"],lo=L.round(5).tolist(),hi=H.round(5).tolist(),count=nv,bones=names,views=views,labels=labels,bytes=len(blob),adler=zlib.adler32(blob)),open("build/figure.json","w"),ensure_ascii=False,separators=(",",":"));open("build/figure.bin","wb").write(blob)
ct=np.bincount(lab,minlength=nl);print("MB",round(len(blob)/1e6,2),{l["name"]+l["side"]:int(c) for l,c in zip(labels,ct)})
