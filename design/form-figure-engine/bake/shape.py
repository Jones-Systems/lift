"""Give the scanned man an athlete's frame: shoulders 16 mm wider on each side, narrowing to nothing at the waist.
In: build/anatomy.json + .bin as bake2.py wrote them, kept as build/scan.*. Out: the same two files, reshaped.
Bones, muscles, skin, joints and landmarks all move by one rule, so everything measured from them still agrees."""
import json,re,shutil,zlib,numpy as np
WIDER=.016
ARM=re.compile(r"(hum|ulna|rad|elb|shoH|hand|palm|tip|th[ABC]|[imrl]\d)")
ss=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
def widen(p,arm):
    """Points and how far each belongs to an arm (0 to 1). Arms move as they are; the trunk stretches toward them."""
    p=np.array(p,float);ax=np.abs(p[...,0]);k=ss(0,.15,ax)*ss(.95,1.25,p[...,1]);p[...,0]+=np.sign(p[...,0])*WIDER*np.where(p[...,1]>1.5,0,np.maximum(k,arm));return p
if __name__=="__main__":
    h=json.load(open("build/anatomy.json"))
    if "frame" not in h:
        for e in("json","bin"): shutil.copy("build/anatomy."+e,"build/scan."+e)
    h=json.load(open("build/scan.json"));b=open("build/scan.bin","rb").read();names=[j["n"] for j in h["joints"]]
    view=lambda k,w:np.frombuffer(b,h["views"][k][2],h["views"][k][1],h["views"][k][0]).reshape(-1,w)
    lo,hi=np.array(h["lo"]),np.array(h["hi"]);P=view("pos",3)/65535*(hi-lo)+lo;on=np.array([bool(ARM.match(n)) for n in names]);arm=(on[view("ji",4)]*view("jw",4)/255.).sum(1)
    for p in h["parts"]:
        # A muscle that crosses the shoulder is bone-and-arm at once; only parts of the arm itself move whole.
        if p["k"]!="skin": q=slice(p["v0"],p["v0"]+p["nv"]);arm[q]=arm[q]*(p["k"]=="bone" or p["g"] in("biceps","triceps","forearm","deltFront","deltSide","deltRear"))
    P=widen(P,arm);lo,hi=P.min(0),P.max(0);q=np.round((P-lo)/(hi-lo)*65535).astype("<u2").tobytes();o=h["views"]["pos"][0];b=b[:o]+q+b[o+len(q):]
    for j in h["joints"]: j["c"]=widen(j["c"],float(bool(ARM.match(j["n"])))).round(5).tolist()
    # Directions stay directions. Only points move.
    for k,c in h["landmarks"].items():
        if "Ax" not in k: h["landmarks"][k]=widen(c,float(bool(ARM.match(k)))).round(5).tolist()
    h.update(lo=lo.tolist(),hi=hi.tolist(),frame=dict(widerPerSide=WIDER),bytes=len(b),adler=zlib.adler32(b));json.dump(h,open("build/anatomy.json","w"),separators=(",",":"),ensure_ascii=False);open("build/anatomy.bin","wb").write(b)
    print("frame",{j["n"]:j["c"] for j in h["joints"] if j["n"] in("clavL","scapL","humL","ulnaL","handL")},"landmarks",sorted(h["landmarks"]))
