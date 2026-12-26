"""Bake the drawn figure: one smooth, continuous body on which every surface muscle is raised, outlined and named.
In: build/anatomy.json + build/anatomy.bin. Out: build/figure.json + build/figure.bin.
Each point stores a base position and a height, so an app can show more or less definition from the same file."""
import json,pickle,re,sys,zlib,numpy as np,trimesh
from scipy.sparse import coo_matrix,diags
from scipy.sparse.csgraph import dijkstra
from scipy.spatial import cKDTree
EDGE,EARZ=.0125,.050
h=json.load(open("build/anatomy.json"));b=open("build/anatomy.bin","rb").read()
view=lambda k,w:np.frombuffer(b,h["views"][k][2],h["views"][k][1],h["views"][k][0]).reshape(-1,w)
lo,hi=np.array(h["lo"]),np.array(h["hi"]);P=view("pos",3)/65535*(hi-lo)+lo;IX=view("idx",3).astype(int);names=[j["n"] for j in h["joints"]]
def part(p): return P[p["v0"]:p["v0"]+p["nv"]],IX[p["f0"]:p["f0"]+p["nf"]]
Jc={j["n"]:np.array(j["c"]) for j in h["joints"]};unit=lambda a:a/(np.linalg.norm(a,axis=-1,keepdims=True)+1e-12)
sk=next(p for p in h["parts"] if p["k"]=="skin");sv,sf=part(sk);s=slice(sk["v0"],sk["v0"]+sk["nv"])
SW=np.zeros((len(sv),len(names)));ji,jw=view("ji",4)[s],view("jw",4)[s]/255.
for k in range(4): np.add.at(SW,(np.arange(len(sv)),ji[:,k]),jw[:,k])
SA=view("ao",1)[s].ravel()/255.
# The surface comes from body.py. Away from the hinges it moves as the scanned skin does.
BD=np.load("build/body.npz");INNER=pickle.load(open("build/muscles.pkl","rb"));v,f,isa=BD["v"].astype(float),BD["f"].astype(int),BD["arm"]
ARMJ=[i for i,n in enumerate(names) if re.match(r"(hum|ulna|rad|elbH|hand|th[ABC]|[imrl]\d)",n)];sarm=SW[:,ARMJ].sum(1)
W=np.zeros((len(v),len(names)));A0=np.zeros(len(v));low=v[:,1]<1.30
leg=v[:,1]<.83;sg_,vs=v[:,0]>0,sv[:,0]>0
for on,src in((~low,np.ones(len(sv),bool)),(low&isa,sarm>.5),(low&~isa&~leg,sarm<.5),(leg&~isa&sg_,(sarm<.5)&vs),(leg&~isa&~sg_,(sarm<.5)&~vs)):
    q=np.flatnonzero(src);d,k=cKDTree(sv[q]).query(v[on],k=6);w=1/(d+.004)**2;w/=w.sum(1,keepdims=True);W[on]=(SW[q][k]*w[...,None]).sum(1);A0[on]=(SA[q][k]*w).sum(1)
X=np.c_[v,W,A0,isa]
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
v,W,A0,isa=X[:,:3],X[:,3:-2],X[:,-2],X[:,-1]>.5;nv=len(v);q=(head_:=W[:,names.index("head")]>.9)&(np.abs(v[:,1]-1.583)<.01);print("head at ear height x",v[q].min(0).round(3),v[q].max(0).round(3));print("points",nv,"triangles",len(f))
e=np.unique(np.sort(np.r_[f[:,[0,1]],f[:,[1,2]],f[:,[2,0]]],1),axis=0);A=coo_matrix((np.ones(2*len(e)),(np.r_[e[:,0],e[:,1]],np.r_[e[:,1],e[:,0]])),shape=(nv,nv)).tocsr();A=diags(1/np.asarray(A.sum(1)).ravel())@A
share=lambda rx:W[:,[i for i,n in enumerate(names) if re.match(rx,n)]].sum(1)
head,arm,fine,foot=share("head$"),share("hum|ulna|rad|elbH|hand|th[ABC]|[imrl][123]"),share("hand|th[ABC]|[imrl][123]"),share("foot|toe")
def relax(x,n,free=1.):
    k=np.broadcast_to(np.asarray(free)*.6,(nv,)); k=k[:,None] if x.ndim>1 else k
    for _ in range(n): x=x+k*(A@x-x)
    return x
# In the scan the arms rest on the ribs and the thighs touch, so its skin there follows both. Past the shoulder and the
# hip, a limb follows its own bones only.
ss=lambda a,b_,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b_-a),0,1))
def own(on,root,end,keep,half,near_,far):
    a=unit(Jc[end]-Jc[root]);d=(v-Jc[root])@a;k=on*ss(near_,far,d);main=names.index(root)
    for i,n in enumerate(names):
        if not re.fullmatch(keep,n) or n==half: W[:,main]+=W[:,i]*k;W[:,i]*=1-k
for sd,sg in(("L",1),("R",-1)):
    mine=v[:,0]*sg>0
    own(isa&mine,"hum"+sd,"hand"+sd,rf"(hum|ulna|rad|elbH|shoH|hand|th[ABC]|[imrl]\d){sd}.*","shoH"+sd,.02,.09)
    own(~isa&mine&(v[:,1]<.90),"fem"+sd,"foot"+sd,rf"(fem|tib|kneeH|hipH|pat|foot|toe){sd}.*","hipH"+sd,.10,.20)
    # The ribs below the armpit stay with the ribs, or a raised arm would drag a web of skin up with it.
    k=(~isa&mine)*ss(.0,.05,1.352-v[:,1])*(v[:,1]>1.0);th=names.index("thorax")
    for i,n in enumerate(names):
        if re.match(r"(hum|ulna|rad|elbH|shoH|scap|clav)",n): W[:,th]+=W[:,i]*k;W[:,i]*=1-k
# The copied weights are uneven where the two surfaces differ. Even them out, so a deep bend folds cleanly.
W=relax(W,30,np.clip(1-np.maximum.reduce([head,fine*1.2,foot]),0,1)*np.where((np.abs(v[:,0])>.10)&(v[:,1]>1.0),.7,1));W/=W.sum(1,keepdims=True)
# Where chest and shoulder meet the arm, the bend is spread wide and the cut corner of the armpit is rounded, or the
# chest would end in a shelf when the arm swings back.
pitx=(Jc["humL"][0]-Jc["humR"][0])/2-.012;axil=np.exp(-(((np.abs(v[:,0])-pitx)/.060)**2+((v[:,1]-1.352)/.052)**2)**1.5)
blade=np.exp(-(((np.abs(v[:,0])-.075)/.075)**2+((v[:,1]-1.36)/.085)**2)**2)*(v[:,2]<.05) # skin glides over the shoulder blade
W=relax(W,90,np.maximum(axil,blade));W/=W.sum(1,keepdims=True);v=relax(v,30,np.exp(-(((np.abs(v[:,0])-pitx)/.045)**2+((v[:,1]-1.335)/.026)**2)**1.5))
# ---------- hinges: an elbow and a knee bend at one place
def hinge(up,down,extra,half,root,end,mark,lay):
    """Splits the limb's share between the two bones. `lay` gives, by side, how far the lower bone has taken over."""
    global W
    c,a=Jc[down],unit(Jc[end]-Jc[root]);out=mark-c;out=unit((out-(out@a)[:,None]*a).mean(0));d=v-c;s_=d@a;r_=unit(d-s_[:,None]*a)@out
    back,front=ss(.15,.75,r_),ss(.15,.75,-r_);x=lay(s_,mark,c,a);hh=x[0]*back+x[1]*front+x[2]*(1-back-front);hh=relax(hh,3)
    ids=[names.index(n) for n in(up,down,half,*extra)];m=W[:,ids].sum(1);t=np.stack([np.clip(1-2*hh,0,1),np.clip(2*hh-1,0,1),1-np.abs(2*hh-1)],1)*m[:,None]
    k=ss(.3,.7,m)[:,None];n_=W[:,ids]*(1-k);n_[:,:3]+=t*k;W[:,ids]=n_
for sd,w_ in(("L","left"),("R","right")):
    ul,pa=INNER["bones"][w_+" ulna"],INNER["bones"][w_+" patella"];a=unit(Jc["hand"+sd]-Jc["hum"+sd]);q=(ul-Jc["ulna"+sd])@a;tip=ul[q<q.min()+.012];print("elbow point above the hinge mm",(-q.min()*1000).round(1),"kneecap mm",(((pa-Jc["tib"+sd])@unit(Jc["foot"+sd]-Jc["fem"+sd]))*1000)[[0]].round(1),(ul[:,1].max()-Jc["ulna"+sd][1]).round(3))
    # The point of the elbow belongs to the forearm; the knobs at its sides belong to the upper arm.
    hinge("hum"+sd,"ulna"+sd,["rad"+sd],"elbH"+sd,"hum"+sd,"hand"+sd,tip,lambda s_,m,c,a:(ss(((m-c)@a).min()-.020,((m-c)@a).min()+.002,s_),ss(-.020,.022,s_),ss(-.004,.022,s_)))
    # The kneecap glides: it turns half as far as the shin.
    def knee(s_,m,c,a):
        q=(m-c)@a;return .5*ss(q.min()-.035,q.min()+.004,s_)+.5*ss(q.max()-.002,q.max()+.034,s_),ss(-.020,.018,s_),ss(-.012,.030,s_)
    hinge("fem"+sd,"tib"+sd,[],"kneeH"+sd,"fem"+sd,"foot"+sd,pa,knee)
hold=np.clip(1-np.maximum.reduce([head*.75,fine*.97,foot*.85]),.0,1)
# Fusing can leave a few pinholes where parts meet. Close them before anything is measured from the surface.
calm=(np.maximum.reduce([head,fine,foot])<.1)
for _ in range(40):
    m_=trimesh.Trimesh(v,f,process=False).vertex_normals;pit=calm&((m_*(A@m_)).sum(1)<.8)
    if not pit.any(): break
    pit=calm&((A@pit.astype(float))>.05);v=np.where(pit[:,None],v+.7*(A@v-v),v)
print("pinhole points left",int(pit.sum()))
v=relax(v,3,hold);base=relax(v,9,hold);nor=trimesh.Trimesh(base,f,process=False).vertex_normals.copy();wide=relax(nor,6);wide/=np.linalg.norm(wide,axis=1,keepdims=True)+1e-9
form=((v-base)*wide).sum(1);base=v-form[:,None]*wide
# The scan has empty eye sockets and no ears. Fill the sockets to a closed, relaxed lid and raise a simple ear.
sock=np.exp(-(((np.abs(base[:,0])-.0335)/.0165)**2+((base[:,1]-1.594)/.0125)**2)**2)*(base[:,2]>.10)*(head>.5);b1=base.copy()
for _ in range(160): base=base+(A@base-base)*sock[:,None]*.6
lidz=.0045*np.exp(-(((np.abs(base[:,0])-.0335)/.0125)**2+((base[:,1]-1.5935)/.0085)**2));base[:,2]+=lidz*(base[:,2]>.10)*(head>.5)
side_=np.abs(base[:,0])>.05;u,w_=(base[:,2]-EARZ+.25*(base[:,1]-1.583))/.0155,(base[:,1]-1.583)/.031;rr=np.hypot(u,w_*(1+.12*(w_<0)));ear=np.where(rr<1.25,np.clip((1.12-rr)/.22,0,1)*(.0125-.0065*np.exp(-(rr/.55)**2))*np.clip(1-.45*u,.3,1.5),0)*side_*(head>.5)
base[:,0]+=np.sign(base[:,0])*ear;base[:,2]-=ear*.45
# ---------- which muscle this is: the nearest real one, or none over bone, tendon and joints
HIDE={"backdeep","pecminor","rhomboids","rotators","hipflex","erectors","sartorius"}
RULES=[("rectus femoris","Rectus femoris"),("vastus med","Vastus medialis"),("vastus","Vastus lateralis"),("biceps femoris","Biceps femoris"),("semi(membr|tend)","Inner hamstrings"),("lateral head of .* gastro","Outer calf"),("gastro","Inner calf"),("calcaneal","-"),("soleus|plantaris|popliteus|flexor (digitorum longus|hallucis)|tibialis posterior","Soleus"),
 ("fibularis|tibialis anterior|extensor (dig.*longus|hall)","Shin"),("adductor|pectineus|gracilis","Inner thigh"),("gluteus max","Gluteus maximus"),("gluteus|tensor fasc","Gluteus medius"),
 ("clavicular part of .* pect","Upper chest"),("pectoralis","Chest"),("acromial","Side deltoid"),("clavicular part of .* delt","Front deltoid"),("spinal part","Rear deltoid"),("coracobr|heads? of .*biceps brachii","Biceps"),("brachialis","Brachialis"),("long head of .* triceps","Long triceps"),("triceps","Lateral triceps"),("anconeus","-"),
 ("brachioradialis|extensor carpi radialis","Brachioradialis"),("extensor|abductor poll|supinator","Forearm extensors"),("flexor|palmaris|pronator","Forearm flexors"),("infraspin|teres minor|supraspin|subscap","Rotator cuff"),("teres major","Teres major"),("latissimus","Latissimus dorsi"),
 ("descending","Upper trapezius"),("transverse part","Middle trapezius"),("ascending","Lower trapezius"),("sternocleido","Sternocleidomastoid"),("scalen|splenius|levator|hyoid","Neck"),("external oblique","External oblique"),("serratus ant","Serratus anterior"),("rectus abd","Abdominals")]
labels=[dict(name="",group="",side="")];key={};pts={};rg=np.random.default_rng(5)
def scatter(v_,f_,n):
    t=v_[f_];ar=np.linalg.norm(np.cross(t[:,1]-t[:,0],t[:,2]-t[:,0]),axis=1);t=t[np.searchsorted(np.cumsum(ar)/ar.sum(),rg.random(n)).clip(0,len(f_)-1)];r=rg.random((n,2));r=np.where(r.sum(1,keepdims=True)>1,1-r,r);return t[:,0]+(t[:,1]-t[:,0])*r[:,:1]+(t[:,2]-t[:,0])*r[:,1:]
for g_,n_,v_,f_ in INNER["muscles"]:
    g,sd=g_.split("/")
    if g in HIDE or "vein" in n_ or "iliotibial" in n_: continue
    nm=next((t for r,t in RULES if re.search(r,n_)),None); assert nm,n_
    q=0 if nm=="-" else key.setdefault((nm,g,"L" if v_[:,0].mean()>0 else "R"),len(key)+1);pts.setdefault(q,[]).append(scatter(v_,f_,6000))
for (nm,g,sd),q in sorted(key.items(),key=lambda x:x[1]): labels.append(dict(name=nm,group=g,side=sd))
nl=len(labels);print("named muscles",nl-1);near=np.full((nv,nl),.05)
for q,l in pts.items():
    d,_=cKDTree(np.concatenate(l)).query(v,distance_upper_bound=.05);near[:,q]=np.minimum(d,.05)
bone=cKDTree(np.concatenate(list(INNER["bones"].values()))).query(v)[0];near[:,0]=np.minimum(np.minimum(near[:,0],np.where(bone<np.where(arm>.5,.0055,.012),bone+.0005,.05)),np.where(arm>.5,.013,.019))
for i,l in enumerate(labels):
    if l["group"] in("biceps","triceps","forearm"): near[arm<.3,i]=.05
    elif i and l["group"][:4]!="delt": near[arm>.8,i]=.05
# Some muscles lie a few millimetres deeper in the scan than the edge of their neighbour, yet are what one sees there.
LIFT={"Latissimus dorsi":.004,"Forearm extensors":.0005,"Long triceps":.002,"Lateral triceps":.003,"Brachialis":.0015,"Teres major":.005,"Rotator cuff":.010,"Neck":.004,"Upper trapezius":.002,"Vastus lateralis":.002,"Vastus medialis":.001,"Rectus femoris":.001}
for i,l in enumerate(labels): near[:,i]=np.where(near[:,i]<.05,np.maximum(near[:,i]-LIFT.get(l["name"],0),0),.05)
# The flat tendon of the external oblique covers the abdominals. What shows through it is the abdominals.
ab=np.concatenate([p for q,l in pts.items() if q and labels[q]["group"]=="abs" for p in l]);on=(cKDTree(ab[:,:2]).query(v[:,:2])[0]<.004)&(wide[:,2]>.15)&(arm<.5)&(v[:,1]>.86)
for i,l in enumerate(labels):
    if l["group"]=="abs": near[on&((v[:,0]>0)==(l["side"]=="L")),i]=0
# Below mid-thigh the inner thigh is tendon only; the teardrop above the knee is the vastus medialis. The kneecap is bone.
kc=np.minimum(*[cKDTree(INNER["bones"][s_+" patella"]).query(v)[0] for s_ in("left","right")])
for i,l in enumerate(labels):
    if l["name"]=="Inner thigh": near[:,i]=np.where(v[:,1]<.62,.05,near[:,i])
    if l["name"]=="Vastus medialis": near[:,i]=np.where((v[:,1]<.66)&(near[:,i]<.05),np.maximum(near[:,i]-.004,0),near[:,i])
    if l["group"]=="quads": near[v[:,1]<Jc["tib"+l["side"]][1]+.004,i]=.05
    # The triceps ends in the point of the elbow, which is bone.
    if l["group"]=="triceps": near[v[:,1]<Jc["ulna"+l["side"]][1]+.012,i]=.05
    # Hamstring tendons that wrap to the front of the shin are not drawn as muscle.
    if l["name"] in("Inner hamstrings","Biceps femoris"): near[(v[:,1]<.50)&(wide[:,2]>-.25)|(v[:,1]<.425),i]=.05
    # Seen from behind, the flank belongs to the latissimus down to the waist.
    if l["name"] in("External oblique","Serratus anterior"): near[(wide[:,2]<-.35)&(v[:,1]>1.03),i]=.05
    if i: near[(kc<.011)&(wide[:,2]>.2)|(v[:,1]<.17),i]=.05
near[(kc<.011)&(wide[:,2]>.2),0]=0
votes=np.exp(-(near-near.min(1,keepdims=True))/.0016);votes/=votes.sum(1,keepdims=True)+1e-30
votes[:,0]+=20*np.clip(fine*1.6-.5,0,1)+20*np.clip(foot*1.5-.5,0,1)+20*np.clip(head*2-1.1,0,1);votes/=votes.sum(1,keepdims=True)
votes=relax(votes,10);lab=votes.argmax(1);print('first pass',{l['name']+l['side']:int(c) for l,c in zip(labels,np.bincount(lab,minlength=nl)) if c<150})
# Small islands join whatever surrounds them.
for _ in range(3):
    same=e[lab[e[:,0]]==lab[e[:,1]]]
    for c in trimesh.graph.connected_components(same,nodes=np.arange(nv),min_len=1):
        if len(c)<nv*(.0008 if lab[c[0]] else .0019):
            r=(A[c]@np.eye(nl)[lab]).sum(0); r[lab[c[0]]]=0
            if r.sum(): lab[c]=r.argmax()
# Some muscles sit too deep under this scan's skin for the rays to separate, so these are placed from landmarks.
def name_it(nm,g,sd,on):
    if (nm,g,sd) not in key: key[(nm,g,sd)]=len(labels);labels.append(dict(name=nm,group=g,side=sd))
    lab[on]=key[(nm,g,sd)]
is_=lambda *n:np.isin(lab,[i for i,l in enumerate(labels) if l["name"] in n]);x,y,z=base.T;ax=np.abs(x);body=arm<.5;fz=wide[:,2]
for sd,sg in(("L",1),("R",-1)):
    on=x*sg>0
    # Lower back: the long columns on both sides of the spine.
    name_it("Spinal erectors","erectors",sd,on&body&is_("Latissimus dorsi","","Lower trapezius")&(fz<-.1)&(y<1.215)&(ax<np.interp(y,[.965,1.0,1.09,1.16,1.215],[.0,.040,.043,.033,0])))
    # Abdominals: two columns in four rows between the ribs and the shorts.
    t=on&is_("Abdominals");ay=np.concatenate([v_ for g_,n_,v_,f_ in INNER["muscles"] if g_.startswith("abs")])[:,1];lo_,hi_=ay.min(),ay.max()
    row=np.searchsorted(lo_+np.array([.47,.64,.81])*(hi_-lo_),y);lab[t&(row==0)]=key[("Abdominals","abs",sd)]
    for r in(1,2,3): labels.append(dict(name="Abdominals",group="abs",side=sd));lab[t&(row==r)]=len(labels)-1
# Fat hides the lower and inner edge of the largest seat muscle, which left ragged holes. It covers the whole seat
# but for the cleft and the flat of the sacrum above it.
sac=np.interp(y,[.80,.83,.90,.93,.975],[.045,.016,.012,.020,.060])
for sd,sg in(("L",1),("R",-1)): lab[(x*sg>sac)&body&(fz<-.12)&(y>.812)&(y<.965)&is_("","Inner thigh","Inner hamstrings","Biceps femoris","Spinal erectors")]=key[("Gluteus maximus","gluteMax",sd)]
lab[is_("Gluteus maximus")&(y>.985)]=0
# Under the shorts the inner thigh is left unnamed near the groin, so no colour is ever shown there.
lab[is_("Inner thigh")&(y>.765)]=0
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
quiet=1-.45*np.exp(-((y-1.17)/.13)**4)*(arm<.5)
size=np.zeros(nl);np.maximum.at(size,lab,dist);full=np.clip(size[lab]/.02,.35,1.1);cush=(1-np.exp(-(dist/.010)))*full*.0024*(lab>0);groove=-.0007*np.exp(-(dist/.004)**2)
soft=relax((lab>0)*1.,8);hgt=(form*1.15*quiet+relax(cush+groove*np.clip(soft*1.4,0,1),2))*np.clip(1.15-head*1.4-fine*1.2-foot*1.1,0,1)+form*np.clip(head*1.4+fine*1.2+foot*1.1-.15,0,1)
print("height mm",(hgt.min()*1000).round(1),(hgt.max()*1000).round(1))
# Smoothing can fold a few triangles over in tight places such as the wrist. Relax those until they lie flat.
for _ in range(30):
    tn_=np.cross(base[f[:,1]]-base[f[:,0]],base[f[:,2]]-base[f[:,0]]);bad=np.unique(f[(tn_*wide[f].mean(1)).sum(1)<.2*np.linalg.norm(tn_,axis=1)]);bad=bad[(fine[bad]<.5)&(head[bad]<.5)&(foot[bad]<.5)]
    if not len(bad): break
    base[bad]+=.6*((A@base)[bad]-base[bad]);hgt[bad]*=.8
print("folded points left",len(bad))
# Raising the muscles can sharpen a groove into a crack. Find sharp edges on the raised body and ease the skin there.
for n_ in range(60):
    q=trimesh.Trimesh(base+wide*hgt[:,None],f,process=False);sharp=np.zeros(nv);sharp[np.unique(q.face_adjacency_edges[q.face_adjacency_angles>.75])]=1;sharp*=calm&(y<1.46)&(fz<.6)
    if n_==0: first=int(sharp.sum())
    if not sharp.any(): break
    near_=np.minimum(1,(A@(A@sharp)>0)*.5+sharp*.5);hgt=hgt+near_*.6*(A@hgt-hgt);base=base+near_[:,None]*.5*(A@base-base)
print("sharp points",first,"->",int(sharp.sum()))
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
