"""Bake BodyParts3D 4.0 (CC BY 4.0) into one compact skinned anatomy asset.
Out: anatomy.json (skeleton, landmarks, parts) + anatomy.bin. Units metres, Y up, +Z anterior, +X body-left."""
import json,sys,time,numpy as np,trimesh,fast_simplification
from scipy.spatial import cKDTree
from scipy.sparse import coo_matrix,diags
from concurrent.futures import ProcessPoolExecutor
ix=json.load(open("build/index.json")); by={}
for k,v in ix.items(): by.setdefault(v["name"],[]).append(v["path"])
def conv(p): p=np.asarray(p)/1000; return np.c_[p[:,0],p[:,2]+OFF,-p[:,1]]
OFF=0.0
def rd(path):
    m=trimesh.load(path,process=False); m.merge_vertices(); m.vertices=conv(m.vertices); return m
def one(n,i=0): return rd(by[n][i])
def cat(ns): return trimesh.util.concatenate([one(n) for n in ns])
W=lambda s:"left" if s=="L" else "right"
# ---------- bone -> segment
V=lambda o:f"{o} vertebra"
bones=[]; add=lambda seg,*ns:[bones.append((seg,n,p)) for n in ns if n in by for p in by[n]]
add("pelvis","left hip bone","right hip bone","sacrum","coccyx")
for i,o in enumerate(["fifth","fourth","third","second","first"]):
    add(f"L{5-i}",V(o+" lumbar"),f"intervertebral disk of {o} lumbar vertebra")
for o in "first second third fourth fifth sixth seventh eighth ninth tenth eleventh twelfth".split():
    add("thorax",V(o+" thoracic"),f"intervertebral disk of {o} thoracic vertebra",*[f"{s} {o} rib" for s in("left","right")],*[f"{s} {o} costal cartilage" for s in("left","right")])
add("thorax","manubrium","body of sternum","xiphoid process","intervertebral disk")
for o,s in (("seventh","neckA"),("sixth","neckA"),("fifth","neckA"),("fourth","neckB"),("third","neckB")): add(s,V(o+" cervical"),f"intervertebral disk of {o} cervical vertebra")
add("neckB","axis","intervertebral disk of axis"); add("head","atlas")
for n in "occipital bone;frontal bone;mandible;sphenoid bone;ethmoid;vomer".split(";"): add("head",n)
for s in("left","right"):
    for n in "parietal temporal zygomatic nasal lacrimal palatine".split(): add("head",f"{s} {n} bone")
    add("head",f"{s} maxilla",f"{s} inferior nasal concha")
for n in list(by):
    if "tooth" in n and n.split()[0] in("left","right"): add("head",n)
F=["index","middle","ring","little"]
for S in "LR":
    w=W(S)
    add("clav"+S,f"{w} clavicle"); add("scap"+S,f"{w} scapula"); add("hum"+S,f"{w} humerus"); add("ulna"+S,f"{w} ulna"); add("rad"+S,f"{w} radius")
    for n in "scaphoid lunate triquetral pisiform trapezium trapezoid capitate hamate".split(): add("hand"+S,f"{w} {n}")
    for o in "second third fourth fifth".split(): add("hand"+S,f"{w} {o} metacarpal bone")
    add("thA"+S,f"{w} first metacarpal bone"); add("thB"+S,f"proximal phalanx of {w} thumb"); add("thC"+S,f"distal phalanx of {w} thumb")
    for f in F:
        for p,q in(("proximal","1"),("middle","2"),("distal","3")): add(f[0]+q+S,f"{p} phalanx of {w} {f} finger")
    add("fem"+S,f"{w} femur"); add("pat"+S,f"{w} patella"); add("tib"+S,f"{w} tibia",f"{w} fibula")
    for n in ("calcaneus","talus","cuboid bone","medial cuneiform bone","intermediate cuneiform bone","lateral cuneiform bone"): add("foot"+S,f"{w} {n}")
    add("foot"+S,f"navicular bone of {w} foot",*[f"{w} {o} metatarsal bone" for o in "first second third fourth fifth".split()])
    for t in("big","second","third","fourth","little"):
        for p in("proximal","middle","distal"): add("toe"+S,f"{p} phalanx of {w} {t} toe")
used=set(p for _,_,p in bones); miss=[v["name"] for v in ix.values() if v["type"]=="bone" and v["path"] not in used]
print("unused bones",miss)
# ---------- muscle table: (pattern, segments, group)
sp=["pelvis","L5","L4","L3","L2","L1","thorax"]; nk=["neckA","neckB","head"]
M=[("pectoralis major",["thorax","clav*","hum*"],"pecs"),("pectoralis minor",["thorax","scap*"],"pecminor"),("clavicular part of * deltoid",["clav*","scap*","hum*"],"deltFront"),
("acromial part of * deltoid",["scap*","hum*"],"deltSide"),("spinal part of * deltoid",["scap*","hum*"],"deltRear"),
("descending part of * trapezius",["neckA","neckB","head","clav*","scap*","thorax"],"trapUpper"),("transverse part of * trapezius",["thorax","neckA","scap*"],"trapMid"),("ascending part of * trapezius",["thorax","scap*"],"trapLower"),
("rhomboid",["thorax","neckA","scap*"],"rhomboids"),("serratus anterior",["thorax","scap*"],"serratus"),("levator scapulae",["neckA","neckB","scap*"],"neck"),
("supraspinatus",["scap*","hum*"],"cuff"),("infraspinatus",["scap*","hum*"],"cuff"),("teres minor",["scap*","hum*"],"cuff"),("subscapularis",["scap*","hum*"],"cuff"),("teres major",["scap*","hum*"],"lats"),
("coracobrachialis",["scap*","hum*"],"biceps"),("biceps brachii",["scap*","hum*","rad*"],"biceps"),("brachialis",["hum*","ulna*"],"biceps"),("brachioradialis",["hum*","rad*"],"forearm"),
("long head of * triceps",["scap*","hum*","ulna*"],"triceps"),("triceps brachii",["hum*","ulna*"],"triceps"),("anconeus",["hum*","ulna*"],"triceps"),
("pronator teres",["hum*","ulna*","rad*"],"forearm"),("flexor carpi",["hum*","ulna*","rad*","hand*"],"forearm"),("palmaris longus",["hum*","ulna*","rad*","hand*"],"forearm"),("flexor digitorum superficialis",["hum*","ulna*","rad*","hand*"],"forearm"),("flexor digitorum profundus",["ulna*","rad*","hand*"],"forearm"),("flexor pollicis longus",["ulna*","rad*","hand*"],"forearm"),
("extensor carpi",["hum*","ulna*","rad*","hand*"],"forearm"),("extensor digitorum",["hum*","ulna*","rad*","hand*"],"forearm"),("extensor digiti minimi",["hum*","ulna*","rad*","hand*"],"forearm"),("extensor pollicis",["ulna*","rad*","hand*"],"forearm"),("abductor pollicis longus",["ulna*","rad*","hand*"],"forearm"),("extensor indicis",["ulna*","rad*","hand*"],"forearm"),("supinator",["hum*","ulna*","rad*"],"forearm"),
("gluteus maximus",["pelvis","fem*"],"gluteMax"),("gluteus medius",["pelvis","fem*"],"gluteMed"),("gluteus minimus",["pelvis","fem*"],"gluteMed"),("tensor fasciae",["pelvis","fem*"],"gluteMed"),("iliotibial tract",["pelvis","fem*","tib*"],"itb"),
("piriformis",["pelvis","fem*"],"rotators"),("quadratus femoris",["pelvis","fem*"],"rotators"),("obturator",["pelvis","fem*"],"rotators"),("gemellus",["pelvis","fem*"],"rotators"),
("rectus femoris",["pelvis","fem*","pat*","tib*"],"quads"),("vastus",["fem*","pat*","tib*"],"quads"),("sartorius",["pelvis","fem*","tib*"],"sartorius"),("gracilis",["pelvis","fem*","tib*"],"adductors"),
("semitendinosus",["pelvis","fem*","tib*"],"hams"),("semimembranosus",["pelvis","fem*","tib*"],"hams"),("long head of * biceps femoris",["pelvis","fem*","tib*"],"hams"),("short head of * biceps femoris",["fem*","tib*"],"hams"),
("adductor longus",["pelvis","fem*"],"adductors"),("adductor brevis",["pelvis","fem*"],"adductors"),("adductor magnus",["pelvis","fem*"],"adductors"),("adductor minimus",["pelvis","fem*"],"adductors"),("pectineus",["pelvis","fem*"],"adductors"),
("iliacus",["pelvis","fem*"],"hipflex"),("psoas",sp+["fem*"],"hipflex"),
("gastrocnemius",["fem*","tib*","foot*"],"calves"),("soleus",["tib*","foot*"],"calves"),("calcaneal tendon",["tib*","foot*"],"calves"),("plantaris",["fem*","tib*","foot*"],"calves"),("popliteus",["fem*","tib*"],"calves"),
("tibialis",["tib*","foot*"],"shin"),("fibularis",["tib*","foot*"],"shin"),("extensor digitorum longus",["tib*","foot*"],"shin"),("extensor hallucis longus",["tib*","foot*"],"shin"),("flexor digitorum longus",["tib*","foot*"],"shin"),("flexor hallucis longus",["tib*","foot*"],"shin"),
("iliocostalis",sp+["neckA"],"erectors"),("longissimus",sp+nk,"erectors"),("spinalis",sp+nk,"erectors"),("semispinalis",["thorax"]+nk,"neck"),("splenius",["thorax"]+nk,"neck"),
("serratus posterior",sp,"backdeep"),("external oblique",sp,"obliques"),("sternocleidomastoid",["thorax"]+nk,"neck"),("scalenus",["thorax"]+nk,"neck"),("sternohyoid",["thorax"]+nk,"neck"),("omohyoid",["thorax"]+nk,"neck")]
import fnmatch
SKIP="foot;hand;longus colli;capitis anterior;capitis lateralis;digitorum brevis;hallucis brevis;pollicis brevis;opponens;pharyng;levator veli".split(";")
mus=[]
for n,ps in by.items():
    if any(x in n for x in SKIP): continue
    hits=[m for m in M if fnmatch.fnmatch(n,f"*{m[0]}*")]
    if not hits: continue
    m=max(hits,key=lambda m:len(m[0])) if "digitorum longus" in n or "hallucis longus" in n else hits[0]
    for p in ps:
        S="L" if "left" in n else "R" if "right" in n else None
        if S is None: S="L" if rd(p).centroid[0]>0 else "R"
        mus.append((n,p,[s.replace("*",S) for s in m[1]],m[2],S))
print("muscles",len(mus))
def simp(m,t):
    if len(m.faces)<=t: return m
    v,f=fast_simplification.simplify(m.vertices.astype(np.float32),m.faces.astype(np.int32),target_count=int(t),agg=4)
    r=trimesh.Trimesh(v,f,process=False); r.merge_vertices(); r.remove_unreferenced_vertices(); return r
def job(a):
    p,dens,lo,hi=a; m=rd(p); t=np.clip(m.area*1e4*dens,lo,hi); o=simp(m,t)
    return o.vertices,o.faces
def boneT(n):
    d=1.6
    if "vertebra" in n: d=5
    if any(x in n for x in("phalanx","metacarpal","metatarsal","cuneiform","scaphoid","lunate","capitate")): d=6
    return d
if __name__=="__main__":
    t0=time.time()
    with ProcessPoolExecutor(5) as ex:
        B=list(ex.map(job,[(p,boneT(n),60,3200) for _,n,p in bones],chunksize=8))
        MM=list(ex.map(job,[(p,1.5,160,3400) for _,p,*_ in mus],chunksize=4))
        SK=ex.submit(job,(by["skin"][0],4.5,1000,74000)).result()
    print("simplified",round(time.time()-t0,1),"bones",sum(len(f) for _,f in B),"muscles",sum(len(f) for _,f in MM),"skin",len(SK[1]))
    import pickle; pickle.dump(dict(bones=bones,B=B,mus=mus,MM=MM,SK=SK),open("build/stage1.pkl","wb"))
