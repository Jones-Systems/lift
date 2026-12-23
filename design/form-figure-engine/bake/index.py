import csv,collections,json,glob,os
el=collections.defaultdict(list);cnt=collections.Counter()
for r in csv.reader(open("raw/isa_element_parts.txt"),delimiter="\t"):
    if r[0].startswith("FMA"): el[r[2]].append(r[1]);cnt[r[1]]+=1
files={os.path.basename(p)[:-4]:p for p in glob.glob("build/obj/**/*.obj",recursive=True)}
out={}
for fj,names in el.items():
    if fj not in files: continue
    s=sorted(names,key=lambda n:cnt[n]); t="skin" if "skin" in names else "bone" if any("bone organ" in n or n=="bone" for n in names) else "muscle" if any("muscle" in n for n in names) else "cart" if any("cartilage" in n or "disk" in n for n in names) else "other"
    out[fj]=dict(name=s[0],type=t,path=files[fj],kb=os.path.getsize(files[fj])//1024)
json.dump(out,open("build/index.json","w"))
c=collections.defaultdict(list)
for k,v in out.items(): c[v["type"]].append(v)
for t,v in c.items(): print(t,len(v),sum(x["kb"] for x in v)//1024,"MB")
for t in ("skin","bone","muscle","cart"): print("\n##",t,"; ".join(sorted(x["name"]+":"+str(x["kb"]) for x in c[t] if not x["name"].startswith("left"))))
