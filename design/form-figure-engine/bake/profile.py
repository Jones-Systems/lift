# Adds the trunk's skin outline (front and back depth by height) to the asset header, so contacts such as a
# bar on the chest or a back on a bench use the measured body surface.
import json,sys,numpy as np
h=json.load(open(sys.argv[1]+'/anatomy.json'));b=open(sys.argv[1]+'/anatomy.bin','rb').read()
o,n,_=h['views']['pos'];lo,hi=np.array(h['lo']),np.array(h['hi'])
V=np.frombuffer(b,'<u2',n,o).reshape(-1,3)/65535*(hi-lo)+lo;p=h['parts'][-1];V=V[p['v0']:p['v0']+p['nv']]
rows=[]
for y in np.arange(.85,1.46,.05):
    s=V[(abs(V[:,1]-y)<.018)&(abs(V[:,0])<.1)]; m=s[abs(s[:,0])<.05]
    rows.append([round(float(y),2),round(float(m[:,2].max()),4),round(float(s[:,2].min()),4)])
h['outline']=rows;h['bytes']=len(b);import zlib;h['adler']=zlib.adler32(b);json.dump(h,open(sys.argv[1]+'/anatomy.json','w'),separators=(',',':'),ensure_ascii=False);print(rows)
