"""Bake the drawn figure: the artist-made body, with every surface muscle of the scan found and named on it.
In: build/human.npz + anatomy.json (human.py), build/labelled.json/.bin + scan-anatomy.json (the labelled scan).
Out: build/figure.json + build/figure.bin.
The sculptor's forms are kept. Only names, borders and fibre directions come from the scan: it is posed and scaled
like the body, laid onto it, and each border then settles into the nearest crease."""
import json,re,zlib,numpy as np,trimesh
from scipy.sparse import coo_matrix,diags,identity
from scipy.sparse.csgraph import connected_components,dijkstra,reverse_cuthill_mckee
from scipy.sparse.linalg import spsolve,cg
from scipy.spatial import cKDTree
unit=lambda a:np.asarray(a,float)/(np.linalg.norm(a,axis=-1,keepdims=True)+1e-12)
def ss(a,b,x): t=np.clip((x-a)/(b-a),0,1);return t*t*(3-2*t)
def graph(f,n): e=np.unique(np.sort(np.r_[f[:,[0,1]],f[:,[1,2]],f[:,[2,0]]],1),axis=0);A=coo_matrix((np.ones(2*len(e)),(np.r_[e[:,0],e[:,1]],np.r_[e[:,1],e[:,0]])),shape=(n,n)).tocsr();return e,diags(1/np.maximum(np.asarray(A.sum(1)).ravel(),1))@A
def smooth(A,x,n,free=1.):
    k=np.broadcast_to(np.asarray(free,float)*.6,(len(x),));k=k[:,None] if x.ndim>1 else k
    for _ in range(n): x=x+k*(A@x-x)
    return x
D=np.load("build/human.npz");h=json.load(open("build/anatomy.json"));names=[j["n"] for j in h["joints"]];at=names.index;Jc=dict(zip(names,np.array([b[:3] for b in h["bind"]])));mark={k:np.array(p) for k,p in h["landmarks"].items()}
# ---------- an even mesh that is fine where forms are small: split long edges of the sculpt's cage, then lay it on the sculpt
nw_=lambda v,f:trimesh.Trimesh(v,f,process=False).vertex_normals;src=np.c_[D["v"],nw_(D["v"],D["f"])*.02];st=cKDTree(src);v,f=D["cage"],D["cagef"]
small=D["W"][:,[i for i,n in enumerate(names) if re.match(r"(hand|th[ABC]|[imrl][123]|toe|head)",n)]].sum(1)
while True:
    e=np.sort(np.r_[f[:,[0,1]],f[:,[1,2]],f[:,[2,0]]],1);u,inv=np.unique(e,axis=0,return_inverse=True);inv=inv.reshape(3,-1).T;mid=(v[u[:,0]]+v[u[:,1]])/2;tiny=small[cKDTree(D["v"]).query(mid)[1]];long=np.linalg.norm(v[u[:,0]]-v[u[:,1]],axis=1)>np.where((np.abs(mid[:,0])<.055)&(mid[:,1]>1.488)&(mid[:,1]<1.60)&(mid[:,2]>.10),.0042,np.where(tiny>.5,.0082,.0104))
    if not long.any(): break
    ix=np.full(len(u),-1);ix[long]=len(v)+np.arange(long.sum());v=np.r_[v,mid[long]];m=ix[inv];n=(m>=0).sum(1);out=[f[n==0]];g,q=f[n==3],m[n==3];out+=[np.c_[g[:,0],q[:,0],q[:,2]],np.c_[g[:,1],q[:,1],q[:,0]],np.c_[g[:,2],q[:,2],q[:,1]],q]
    for r in range(3):
        o=[r,(r+1)%3,(r+2)%3];t=(n==1)&(m[:,r]>=0);g=f[t][:,o];a=m[t][:,r];out+=[np.c_[g[:,0],a,g[:,2]],np.c_[a,g[:,1],g[:,2]]];t=(n==2)&(m[:,o[2]]<0);g=f[t][:,o];a,c=m[t][:,o[0]],m[t][:,o[1]];out+=[np.c_[a,g[:,1],c],np.c_[g[:,0],a,c],np.c_[g[:,0],c,g[:,2]]]
    f=np.concatenate(out)
nv=len(v);e,A=graph(f,nv);ft=cKDTree(np.c_[D["fine"],nw_(D["fine"],D["finef"])*.01]);fn=nw_(D["fine"],D["finef"])
for _ in range(3): n=nw_(v,f);k=ft.query(np.c_[v,n*.01])[1];v=v+fn[k]*((D["fine"][k]-v)*fn[k]).sum(1,keepdims=True);t=A@v-v;v=v+.25*(t-(t*n).sum(1,keepdims=True)*n)*(small[cKDTree(D["v"]).query(v)[1]]<.3)[:,None]
d,k=st.query(np.c_[v,nw_(v,f)*.02],k=4);w=1/(d+.0005)**2;w/=w.sum(1,keepdims=True);W=(D["W"][k]*w[...,None]).sum(1);A0=(D["ao"][k]*w).sum(1);print("points",nv)
# The two sides of the body are the same. Making them exactly so keeps both arms and both legs equal in every view.
tw=cKDTree(v).query(v*[-1,1,1])[1];print("side to side mm",(np.abs(v[tw]*[-1,1,1]-v).max()*1000).round(2));sw=[at(n[:-1]+("R" if n[-1]=="L" else "L")) if re.search(r"[LR]$",n) else i for i,n in enumerate(names)];W=(W+W[tw][:,sw])/2;A0=(A0+A0[tw])/2
W/=W.sum(1,keepdims=True);share=lambda rx:W[:,[i for i,n in enumerate(names) if re.match(rx,n)]].sum(1);ARM=r"(hum|ulna|rad|elbH|hand|th[ABC]|[imrl]\d)"
fine=share("hand|th[ABC]|[imrl][123]");foot=share("foot|toe");head=share("head$");arm=share(ARM)
# Ribs below the armpit stay with the ribs, or a raised arm would pull a web of skin up with it. Around the armpit the
# bend is spread wide, so the fold opens into a hollow and not a crack.
PIT=np.array([.163,1.262,-.010]);pit=np.exp(-((np.linalg.norm(np.c_[np.abs(v[:,0]),v[:,1],v[:,2]]-PIT,axis=1)/.088)**2)**1.5);cap=np.exp(-((np.linalg.norm(np.c_[np.abs(v[:,0]),v[:,1],v[:,2]]-[.140,1.362,.025],axis=1)/.062)**2)**1.5);rear=np.exp(-((np.linalg.norm(np.c_[np.abs(v[:,0]),v[:,1],v[:,2]]-[.180,1.255,-.055],axis=1)/.075)**2)**1.5)
k=(1-ss(.35,.75,arm))*ss(-.01,.085,PIT[1]+.02-v[:,1])*(v[:,1]>1.0);th=at("thorax")
for i,n in enumerate(names):
    if re.match(r"(hum|ulna|scap|clav)",n): W[:,th]+=W[:,i]*k;W[:,i]*=1-k
W=smooth(A,W,120,np.maximum.reduce([pit,cap,rear]));W=smooth(A,W,6,np.clip(1-np.maximum(fine,foot),0,1)*.8);W/=W.sum(1,keepdims=True)
# ---------- hinges: an elbow and a knee bend at one place, and half-way bones keep hips and shoulders full
def split(up,down,half,h_): m=W[:,up]+W[:,down];W[:,up]=m*np.clip(1-2*h_,0,1);W[:,down]=m*np.clip(2*h_-1,0,1);W[:,half]+=m*(1-np.abs(2*h_-1))
for S,sg in(("L",1),("R",-1)):
    a=unit(Jc["hand"+S]-Jc["hum"+S]);c=Jc["ulna"+S];d=v-c;s=d@a;bend=unit((Jc["hum"+S]-c)/np.linalg.norm(Jc["hum"+S]-c)+(Jc["hand"+S]-c)/np.linalg.norm(Jc["hand"+S]-c));r=unit(d-s[:,None]*a)@bend;fr,bk=ss(.15,.75,r),ss(.15,.75,-r)
    # The point of the elbow belongs to the forearm, the knobs at its sides to the upper arm.
    split(at("hum"+S),at("ulna"+S),at("elbH"+S),smooth(A,ss(-.034,-.004,s)*bk+ss(-.020,.024,s)*fr+ss(-.014,.024,s)*(1-bk-fr),3))
    a=unit(Jc["foot"+S]-Jc["fem"+S]);c=Jc["tib"+S];d=v-c;s=d@a;ahead=unit(np.array([sg*.3,0,1.]));r=unit(d-s[:,None]*a)@ahead;fr,bk=ss(.15,.75,r),ss(.15,.75,-r)
    # The kneecap glides: it turns half as far as the shin.
    split(at("fem"+S),at("tib"+S),at("kneeH"+S),smooth(A,(.5*ss(-.075,-.030,s)+.5*ss(.0,.036,s))*fr+ss(-.022,.020,s)*bk+ss(-.018,.030,s)*(1-bk-fr),3))
    for half,up,down in(("hipH","pelvis","fem"),("shoH","scap","hum")):
        lo,hi=at(down+S),W[:,at(down+S)]+0;others=1-W[:,[at(x+S) for x in((down,"tib","kneeH","foot","toe") if down=="fem" else(down,"ulna","elbH","hand"))]].sum(1);t=np.clip(others,0,1);m=2*np.minimum(t,hi)*.9;W[:,lo]-=m/2
        side=[i for i,n in enumerate(names) if W[:,i].any() and n in("pelvis","L5","L4","thorax","clav"+S,"scap"+S)];tot=W[:,side].sum(1);W[:,side]*=(1-(m/2)/np.maximum(tot,1e-9)).clip(0,1)[:,None];W[:,at(half+S)]+=m
    # Turning the palm spreads evenly down the forearm, from the elbow (ulna) to the wrist (radius).
    E,ax=Jc["ulna"+S],Jc["hand"+S]-Jc["ulna"+S];t=np.clip((((v-E)@ax)/(ax@ax)-.08)/.86,0,1);b=W[:,at("ulna"+S)]+W[:,at("rad"+S)];W[:,at("ulna"+S)]=b*(1-t);W[:,at("rad"+S)]=b*t
W=W.clip(0);W/=W.sum(1,keepdims=True)
# Raise the arms overhead and ease the weights wherever skin still pinches to a point, until it lies smooth.
def turned(p,c,a): a=np.radians(a);R=np.array([[np.cos(a),-np.sin(a),0],[np.sin(a),np.cos(a),0],[0,0,1]]);return (p-c)@R.T+c
def raised(W):
    q=v*W[:,[i for i,n in enumerate(names) if not re.match(r"(hum|shoH|scap|clav|ulna|rad|elbH|hand|th[ABC]|[imrl]\d)",n)]].sum(1)[:,None]
    for S,sg in(("L",1),("R",-1)):
        a=unit(Jc["ulna"+S]-Jc["hum"+S]);lift=165-np.degrees(np.arccos(-a[1]));c0,c1,c2=(Jc[n+S] for n in("clav","scap","hum"));P1=lambda p:turned(p,c0,sg*18);P2=lambda p:P1(turned(p,c1,sg*38));top=P2(c2[None])[0]
        up=lambda p,k:turned(p-c2+top,top,sg*k)
        for i,n in enumerate(names):
            if n[-1]!=S or not re.match(r"(hum|shoH|scap|clav|ulna|rad|elbH|hand|th[ABC]|[imrl]\d)",n) or not W[:,i].any(): continue
            q+=W[:,[i]]*(P1(v) if n[:4]=="clav" else P2(v) if n[:4]=="scap" else up(v,(lift+56)/2) if n[:4]=="shoH" else up(v,lift))
    return q
def sharp(q): n=nw_(q,f);d=q[e[:,1]]-q[e[:,0]];b=np.abs(((n[e[:,1]]-n[e[:,0]])*d).sum(1)/((d**2).sum(1)+1e-12));t=np.zeros(nv);np.maximum.at(t,e.ravel("F"),np.r_[b,b]);return t
near=np.maximum(*[1-ss(.13,.20,np.linalg.norm(v-(Jc["hum"+S]-[0,.06,0]),axis=1)) for S in "LR"])
for r in range(14):
    t=sharp(raised(W));m=smooth(A,np.clip((t-22)/40,0,1)*near,5)
    if r%13==0: print("raised-arm pinch, 99.5th percentile",np.percentile(t[near>.5],[95,99.5]).round(0))
    W=smooth(A,W,16,np.clip(m*2.5,0,1))
W/=W.sum(1,keepdims=True);np.save("build/raised.npy",raised(W))
# ---------- form: the sculpted body is a calm base plus the relief of its muscles, which a build can turn up or down
keep=np.clip(np.maximum.reduce([head*1.6-.2,fine*1.5,foot*1.5]),0,1);HEM,WAIST=.672,.968
# Cloth spans the grooves and folds under it, and the shorts have a plain front.
cloth=ss(HEM-.004,HEM+.03,v[:,1])*(1-ss(WAIST-.03,WAIST+.004,v[:,1]))*(arm<.5);v=smooth(A,v,60,cloth*(.35+.65*np.exp(-(v[:,0]/.07)**4)))
# Folds in the sculpt that are sharper than skin are eased, so a bigger build cannot turn them into a jagged edge.
v=smooth(A,v,50,np.exp(-((np.linalg.norm(np.c_[np.abs(v[:,0]),v[:,1],v[:,2]]-PIT,axis=1)/.042)**2)**2));n=nw_(v,f);tight=np.zeros(nv);dv=v[e[:,1]]-v[e[:,0]];b_=((n[e[:,1]]-n[e[:,0]])*dv).sum(1)/((dv**2).sum(1)+1e-12);np.maximum.at(tight,e.ravel("F"),np.r_[-b_,-b_]);v=smooth(A,v,14,smooth(A,np.clip((tight-14)/30,0,1)*(1-keep),3));v=smooth(A,v,8,np.exp(-(v[:,0]/.012)**2)*(1-keep))
base=smooth(A,v,26,1-keep);nor=trimesh.Trimesh(base,f,process=False).vertex_normals.copy();wide=unit(smooth(A,nor,5));form=((v-base)*wide).sum(1);base=v-form[:,None]*wide;print("relief mm",(np.percentile(form,[1,50,99])*1000).round(1))
fold=np.cross(base[f[:,1]]-base[f[:,0]],base[f[:,2]]-base[f[:,0]]);print("folded triangles",int(((fold*wide[f].mean(1)).sum(1)<0).sum()))
# ---------- pose and scale the labelled scan like this body
o=json.load(open("build/labelled.json"));b=open("build/labelled.bin","rb").read();sk=json.load(open("build/scan-anatomy.json"));Oj={j["n"]:np.array(j["c"]) for j in sk["joints"]};om={k:np.array(p) for k,p in sk["landmarks"].items()}
rd=lambda k,w:np.frombuffer(b,o["views"][k][2],o["views"][k][1],o["views"][k][0]).reshape(-1,w)
P=rd("pos",3)/65535*(np.array(o["hi"])-o["lo"])+o["lo"];F=rd("idx",3).astype(int);L0=rd("label",1).ravel().astype(int);OB=rd("bone",4);OW=rd("weight",4)/255.;on=trimesh.Trimesh(P,F,process=False).vertex_normals
OWf=np.zeros((len(P),len(names)));[np.add.at(OWf,(np.arange(len(P)),OB[:,k]),OW[:,k]) for k in range(4)]
def frame(c,e_,x): y=unit(c-e_);x=unit(x-(x@y)*y);return np.stack([x,y,np.cross(x,y)],1)
def girth(p,c,e_,on_): d=p-c;a=e_-c;t=(d@a)/(a@a);q=on_&(t>.35)&(t<.75);return np.median(np.linalg.norm(d[q]-t[q,None]*a,axis=1))
ypts=np.array([[0,0],[Oj["femL"][1]-.123,.757],*[[Oj[n][1],Jc[n][1]] for n in("femL","L3","thorax")],[1.30,1.215],[1.397,1.366],[Oj["neckA"][1],Jc["neckA"][1]],[Oj["head"][1],Jc["head"][1]],[P[:,1].max(),v[:,1].max()]])
def spans(p,far,lim): # half width, back and front of the trunk at each height
    ys=np.arange(.70,1.70,.02);out=[]
    for y in ys: s=p[far&(np.abs(p[:,1]-y)<.012)];m=s[np.abs(s[:,0])<.06];out.append([np.percentile(np.abs(s[:,0]),98),m[:,2].min(),m[:,2].max()] if len(m)>3 else [np.nan]*3)
    r=np.array(out);[np.put(r[:,k],np.flatnonzero(np.isnan(r[:,k])),np.interp(ys[np.isnan(r[:,k])],ys[~np.isnan(r[:,k])],r[~np.isnan(r[:,k]),k])) for k in range(3)];return ys,r
oarm=OWf[:,[i for i,n in enumerate(names) if re.match(ARM,n)]].sum(1);ya,ra=spans(P,oarm<.3,0);yb,rb=spans(v,arm<.3,0)
def trunk(p):
    y=np.interp(p[:,1],ypts[:,0],ypts[:,1]);A_=np.stack([np.interp(p[:,1],ya,ra[:,k]) for k in range(3)],1);B_=np.stack([np.interp(y,yb,rb[:,k]) for k in range(3)],1);return np.c_[p[:,0]*B_[:,0]/A_[:,0],y,B_[:,1]+(p[:,2]-A_[:,1])/(A_[:,2]-A_[:,1])*(B_[:,2]-B_[:,1])]
Q=np.zeros_like(P);T=trunk(P)
for i,n in enumerate(names):
    w=OWf[:,i]
    if not w.any(): continue
    S=n[-1];k={"hum":("hum","ulna","elbAx"),"elbH":("ulna","hand","elbAx"),"ulna":("ulna","hand","elbAx"),"fem":("fem","tib","kneeAx"),"kneeH":("tib","foot","kneeAx"),"tib":("tib","foot","kneeAx"),"pat":("tib","foot","kneeAx")}.get(n[:-1])
    if n[:-1]=="rad": k=("ulna","hand","across")
    if k:
        c,e_,x=k;ax=lambda Z,M,new:(M["elbAx"+S] if x=="across" and not new else unit(Z["i1"+S]-Z["l1"+S])*(1 if S=="L" else -1) if x=="across" else M[x+S]);R0,R1=frame(Oj[c+S],Oj[e_+S],ax(Oj,om,0)),frame(Jc[c+S],Jc[e_+S],ax(Jc,mark,1));l=np.linalg.norm(Jc[c+S]-Jc[e_+S])/np.linalg.norm(Oj[c+S]-Oj[e_+S]);sd=1 if S=="L" else -1;isarm=c in("hum","ulna")
        g=girth(v,Jc[c+S],Jc[e_+S],(arm>.6 if isarm else arm<.3)&(v[:,0]*sd>0))/girth(P,Oj[c+S],Oj[e_+S],(oarm>.6 if isarm else oarm<.3)&(P[:,0]*sd>0));q=((P-Oj[c+S])@R0)*[g,l,g]@R1.T+Jc[c+S]
        if w.sum()>50 and S=="L": print(n,"length",l.round(2),"girth",g.round(2))
    elif re.match(r"(hand|th[ABC]|[imrl]\d|foot|toe)",n): root="hand" if n[:-1]!="foot" and n[:-1]!="toe" else "foot";q=P-Oj[root+S]+Jc[root+S]
    else: q=T
    Q+=w[:,None]*q
# Lay it onto the skin, first broadly and then closely.
_,OA=graph(F,len(P));nw=trimesh.Trimesh(v,f,process=False).vertex_normals;NW=.05;tree=cKDTree(np.c_[v,nw*NW])
for it in range(36):
    qn=trimesh.Trimesh(Q,F,process=False).vertex_normals;d,k=tree.query(np.c_[Q,qn*NW]);step=v[k]-Q;step*=np.minimum(1,.05/np.maximum(np.linalg.norm(step,axis=1,keepdims=True),1e-9));Q=Q+smooth(OA,step,int(np.interp(it,[0,30],[160,6])))
np.savez("build/warp.npz",v=Q,f=F,lab=L0,p=P);gap=np.linalg.norm(v[k]-Q,axis=1);print("scan to body mm, 50/95%",(np.percentile(gap,[50,95])*1000).round(1))
# ---------- names: votes from the scan, then every border slides into the crease beside it
labels=o["labels"];nl=len(labels);qn=trimesh.Trimesh(Q,F,process=False).vertex_normals;d,k=cKDTree(np.c_[Q,qn*NW]).query(np.c_[v,nw*NW],k=10);wt=np.exp(-(d/.006)**2)+1e-6;votes=np.zeros((nv,nl));[np.add.at(votes,(np.arange(nv),L0[k[:,j]]),wt[:,j]) for j in range(10)];votes/=votes.sum(1,keepdims=True)
mir=[next((i for i,m in enumerate(labels) if i!=j and m["name"]==l["name"] and m["side"]!=l["side"] and [x for x,y in enumerate(labels) if y["name"]==m["name"] and y["side"]==m["side"]].index(i)==[x for x,y in enumerate(labels) if y["name"]==l["name"] and y["side"]==l["side"]].index(j)),j) for j,l in enumerate(labels)];votes=(votes+votes[tw][:,mir])/2
votes[:,0]+=20*np.clip(fine*1.6-.4,0,1)+20*np.clip(foot*1.5-.5,0,1)+20*np.clip(head*2-1.0,0,1);votes/=votes.sum(1,keepdims=True)
vs=smooth(A,v,2);sn=unit(trimesh.Trimesh(vs,f,process=False).vertex_normals);de=vs[e[:,1]]-vs[e[:,0]];bendy=((sn[e[:,1]]-sn[e[:,0]])*de).sum(1)/((de**2).sum(1)+1e-12);c=np.exp(-np.maximum(-bendy-2,0)/9.)+.004;print("crease 1/m",np.percentile(bendy,[1,5,50]).round(1))
Lw=coo_matrix((np.r_[c,c],(np.r_[e[:,0],e[:,1]],np.r_[e[:,1],e[:,0]])),shape=(nv,nv)).tocsr();LAM=.12;M=(diags(np.asarray(Lw.sum(1)).ravel()+LAM)-Lw).tocsr();pre=diags(1/M.diagonal());x=np.zeros_like(votes)
for j in np.flatnonzero(votes.max(0)>.01): x[:,j]=cg(M,LAM*votes[:,j],x0=votes[:,j],rtol=1e-4,maxiter=400,M=pre)[0]
lab=x.argmax(1)
def tidy(lab,least=.0008,bare=.0016):
    for _ in range(3):
        same=e[lab[e[:,0]]==lab[e[:,1]]];_,cc=connected_components(coo_matrix((np.ones(len(same)),same.T),shape=(nv,nv)),directed=False);n=np.bincount(cc);small=n[cc]<np.where(lab>0,least,bare)*nv
        for i in np.unique(cc[small]):
            q=np.flatnonzero(cc==i);r=(A[q]@np.eye(nl)[lab]).sum(0);r[lab[q[0]]]=0
            if r.sum(): lab[q]=r.argmax()
    return lab
is_=lambda *n:np.isin(lab,[i for i,l in enumerate(labels) if l["name"] in n]);x_,y,z=v.T
# Under the shorts the inner thigh is left unnamed near the groin, so no colour is ever shown there.
lab[is_("Inner thigh")&(y>.70)]=0
# Bare patches: the scan's skin lay too thick there to tell which muscle was under it.
key={(l["name"],l["side"]):i for i,l in reversed(list(enumerate(labels)))};ax_=np.abs(x_);zero=(lab==0);side_=x_>0
def give(nm,on):
    for S,m in(("L",side_),("R",~side_)): lab[on&m]=key[(nm,S)]
body_=arm<.5;back_=nw[:,2]<-.1
give("Rotator cuff",zero&back_&(y>1.255)&(y<1.37)&(ax_>.05));give("Teres major",zero&back_&(y>1.20)&(y<=1.255)&(ax_>.05));give("Latissimus dorsi",zero&body_&(nw[:,2]<.25)&(y>1.0)&(y<=1.20)&(ax_>.07))
give("Forearm extensors",zero&(arm>.9)&(fine<.25)&(y<Jc["ulnaL"][1]-.012));give("Rectus femoris",zero&(nw[:,2]>.05)&(y>.69)&(y<.835)&(ax_>.085)&(fine<.1)&body_)
# The four heads of the thigh by where they lie round the bone: teardrop inside, broad sheet outside, straight one between.
for S,sg in(("L",1),("R",-1)):
    c=Jc["fem"+S];a=unit(Jc["tib"+S]-c);l=np.linalg.norm(Jc["tib"+S]-c);d=v-c;t=d@a/l;fr=np.array([sg*.32,0,1.]);fr=unit(fr-(fr@a)*a);md=np.cross(a,fr)*sg;md*=np.sign(md[0]*-sg);th=np.degrees(np.arctan2(d@md,d@fr));q=is_("Rectus femoris","Vastus medialis","Vastus lateralis")&(x_*sg>0)
    vm=q&(t>.50)&(th>np.interp(t,[.5,.65,.85,1],[48,24,12,4]));vl=q&(th<np.interp(t,[0,.3,.7,.9,1],[-34,-30,-24,-12,-4]));lab[q]=key[("Rectus femoris",S)];lab[vm]=key[("Vastus medialis",S)];lab[vl]=key[("Vastus lateralis",S)]
seat=(nw[:,2]<-.15)&(y>.742)&(y<.93)&(np.abs(x_)>np.interp(y,[.742,.78,.82,.89,.93],[.075,.03,.012,.016,.035]))&(arm<.5)
for S,sg in(("L",1),("R",-1)): lab[seat&(x_*sg>0)&is_("","Inner thigh","Spinal erectors")]=next(i for i,l in enumerate(labels) if l["name"]=="Gluteus maximus" and l["side"]==S)
# What is still bare under the seat and at the back of the thigh belongs to the muscle beside it.
bare=(lab==0)&(nw[:,2]<-.05)&(y>.60)&(y<.80)&(ax_>.045)&body_&(fine<.05);near_=np.flatnonzero(is_("Gluteus maximus","Biceps femoris","Inner hamstrings"));lab[bare]=lab[near_[cKDTree(v[near_]).query(v[bare])[1]]]
lab=smooth(A,np.eye(nl)[lab],9).argmax(1);lab=tidy(lab);r_=v[:,0]<0;lab[r_]=np.array(mir)[lab[tw[r_]]];use=np.unique(np.r_[0,lab]);lab=np.searchsorted(use,lab);labels=[labels[i] for i in use];nl=len(labels)
# ---------- borders
x2=lab[e[:,0]]!=lab[e[:,1]];cnt=np.bincount(lab,minlength=nl);a,b2=e[x2].T;big=(cnt[lab[a]]*1000+lab[a])>(cnt[lab[b2]]*1000+lab[b2]);own=np.where(big,a,b2);oth=np.where(big,b2,a);lab2=lab.copy();T=np.zeros((nv,nl));np.add.at(T,(own,lab[oth]),1);bd=np.unique(own);lab2[bd]=T[bd].argmax(1)
isb=np.zeros(nv,bool);isb[bd]=1;k=e[isb[e].all(1)];C=coo_matrix((np.ones(2*len(k)),(np.r_[k[:,0],k[:,1]],np.r_[k[:,1],k[:,0]])),shape=(nv,nv)).tocsr();dg=np.asarray(C.sum(1)).ravel();C=diags(1/np.maximum(dg,1))@C;calm=keep<.3;mv=(isb&(dg>1)&calm)[:,None];free=(~isb&calm)[:,None]
for _ in range(12):
    st=(C@base-base)*mv*.5+(A@base-base)*free*.3;st-=(st*wide).sum(1,keepdims=True)*wide;base=base+st
el=np.linalg.norm(base[e[:,0]]-base[e[:,1]],axis=1);G=coo_matrix((np.r_[el,el],(np.r_[e[:,0],e[:,1]],np.r_[e[:,1],e[:,0]])),shape=(nv,nv)).tocsr();dist=np.minimum(dijkstra(G,indices=bd,min_only=True,limit=.05),.05)
dist=np.maximum(smooth(A,dist,2)-.0036,0)
# Where named muscle stops at the wrist and the ankle there is no edge to see, only tendon.
for n in("handL","handR","footL","footR"): d=np.linalg.norm(base-Jc[n],axis=1);dist=np.maximum(dist,.05*(1-ss(.07,.10,d)) if n[0]=="h" else .05*(1-ss(.11,.15,d)))
# ---------- fibres: a coordinate that counts across the fibres of each muscle, so an app can draw them at any size
g_=lambda *p:tuple(p);hx,hy,hz=Jc["humL"];ins=Jc["humL"]+.45*(Jc["ulnaL"]-Jc["humL"])+[.02,0,.01]
FAN={"Chest":g_(hx+.005,hy-.055,hz+.02),"Upper chest":g_(hx+.005,hy-.055,hz+.02),"Latissimus dorsi":g_(hx-.02,hy-.05,hz-.02),"Teres major":g_(hx-.01,hy-.05,hz-.01),"Rotator cuff":g_(hx+.01,hy+.01,hz-.02),"Front deltoid":ins,"Side deltoid":ins,"Rear deltoid":ins,"Upper trapezius":g_(hx-.025,hy+.035,hz-.02),"Middle trapezius":g_(hx-.02,hy+.03,hz-.03),"Lower trapezius":g_(.10,hy+.01,-.07),"Gluteus maximus":g_(.165,.785,-.02),"Gluteus medius":g_(.165,.855,.0)}
ALONG={"External oblique":(-.62,-.72,.30),"Serratus anterior":(.1,.35,-.93),"Abdominals":(0,1,0),"Spinal erectors":(0,1,0)};D3=np.zeros((nv,3))
for i,l in enumerate(labels):
    q=np.flatnonzero(lab==i)
    if not i or len(q)<3: continue
    sg=1 if l["side"]=="L" else -1;d=np.array(FAN[l["name"]])*[sg,1,1]-base[q] if l["name"] in FAN else np.tile(np.array(ALONG[l["name"]])*[sg,1,1],(len(q),1)) if l["name"] in ALONG else np.tile(np.linalg.svd(base[q]-base[q].mean(0),full_matrices=False)[2][0],(len(q),1));D3[q]=unit(d)
D3-=(D3*wide).sum(1,keepdims=True)*wide;D3=unit(D3);turnx=np.cross(wide,D3);k=e[(lab[e[:,0]]==lab[e[:,1]])&(lab[e[:,0]]>0)];rise=((base[k[:,1]]-base[k[:,0]])*(turnx[k[:,0]]+turnx[k[:,1]])/2).sum(1);m_=len(k)
Gd=coo_matrix((np.r_[-np.ones(m_),np.ones(m_)],(np.r_[np.arange(m_),np.arange(m_)],np.r_[k[:,0],k[:,1]])),shape=(m_,nv)).tocsr();across=spsolve((Gd.T@Gd+identity(nv)*1e-5).tocsc(),Gd.T@rise)
# ---------- eyes join the head, then everything is written
eye=[D["eyeL"],D["eyeR"]];ef=[D["eyeLf"],D["eyeRf"]];n0,f0=nv,f;X=lambda a,fill:np.r_[a,np.full((sum(map(len,eye)),)+a.shape[1:],fill)]
base=np.r_[base,*eye];f=np.r_[f,ef[0]+n0,ef[1]+n0+len(eye[0])];form,lab,lab2,dist,across,A0=X(form,0),X(lab,0),X(lab2,0),X(dist,.05),X(across,0),X(smooth(A,A0,3),.8);W=X(W,0.);W[n0:,at("head")]=1;nv=len(base)
e=np.unique(np.sort(np.r_[f[:,[0,1]],f[:,[1,2]],f[:,[2,0]]],1),axis=0);G=coo_matrix((np.ones(2*len(e)),(np.r_[e[:,0],e[:,1]],np.r_[e[:,1],e[:,0]])),shape=(nv,nv)).tocsr()
order=np.argsort(-W,1)[:,:4];ww=np.take_along_axis(W,order,1);print("weight lost to the four-bone limit",(1-ww.sum(1)).max().round(3));ww/=ww.sum(1,keepdims=True);wi=np.floor(ww*255).astype(int);wi[:,0]+=255-wi.sum(1)
L,H=base.min(0)-.001,base.max(0)+.001;o_=reverse_cuthill_mckee(G,symmetric_mode=True);r=np.empty(nv,int);r[o_]=np.arange(nv);f=r[f];f=f[np.argsort(f.min(1),kind="stable")];blob=b"";views={}
def put(n,a):
    global blob
    blob+=b"\0"*(-len(blob)%4);views[n]=[len(blob),a.size,a.dtype.str[1:]];blob+=a.tobytes()
u8=lambda a:np.clip(np.round(a),0,255).astype("u1")
put("pos",np.round((base[o_]-L)/(H-L)*65535).astype("<u2"));put("idx",f.astype("<u2" if nv<65536 else "<u4"));put("bone",order[o_].astype("u1"));put("weight",wi[o_].astype("u1"));put("height",u8(form[o_]*1e4+128));put("label",lab[o_].astype("u1"));put("other",lab2[o_].astype("u1"));put("fibre",np.clip(np.round(across[o_]*1e5)+32768,0,65535).astype("<u2"));put("edge",u8(dist[o_]/.02*255));put("ao",u8(A0[o_]*255))
json.dump(dict(schema="form.figure/2",attribution=h["attribution"],body=h["body"],lo=L.round(5).tolist(),hi=H.round(5).tolist(),count=nv,bones=names,bind=h["bind"],views=views,labels=labels,bytes=len(blob),adler=zlib.adler32(blob)),open("build/figure.json","w"),ensure_ascii=False,separators=(",",":"));open("build/figure.bin","wb").write(blob)
print("points",nv,"triangles",len(f),"MB",round(len(blob)/1e6,2),{l["name"]+l["side"]:int(c) for l,c in zip(labels,np.bincount(lab,minlength=nl)) if l["side"]!="R"})
np.savez("build/dress.npz",v=v,f=f0,lab=lab[:n0],W=W[:n0])
