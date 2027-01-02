"""How much of today's arm-span noise comes from the unseen forward/back sweep? Stress grid, two stands. Slope and noise of each reading at fixed height."""
import glob,json,sys; import numpy as np
R=sys.argv[1]; P=R+'/work/types-dev/primary/'
rd=lambda n:[json.loads(l) for f in sorted(glob.glob(P+n+'*.jsonl')) for l in open(f)]
S={r['id']:r for r in rd('seen')}; W,H=1512,2016
def chain(Q):
    d=lambda a,b:np.linalg.norm(Q[a]-Q[b]); return d('leftShoulder','rightShoulder')+sum(d(s+'Shoulder',s+'Elbow')+d(s+'Elbow',s+'Wrist') for s in('left','right'))
def rays(pt,f): return {k:np.array([(x*W-W/2)/f,(H/2-y*H)/f,1.]) for k,(x,y,*_) in pt.items()}
OFF=dict(nose=.095,Shoulder=0,Elbow=-.025,Wrist=0,Hip=0,Knee=-.015,Ankle=-.045)
def reading(pt,f,depth=None):
    """app-like: every point at its assumed depth (share of height toward the phone), or at its true depth if given"""
    r=rays(pt,f); na=(r['leftAnkle'][1]+r['rightAnkle'][1])/2; s=(r['nose'][1]-na)/.87; Q={}
    for k,v in r.items():
        z=(1-OFF[k.replace('left','').replace('right','')]*s) if depth is None else depth[k]/depth['mid']
        Q[k]=v*z if depth is not None else np.array([v[0]*z,v[1]*z,0])
    return chain(Q)/(Q['nose'][1]-(Q['leftAnkle'][1]+Q['rightAnkle'][1])/2)
rows=[]
for s in rd('scans'):
    a={k:[] for k in('vision','perfect points','vision + true depth','perfect + true depth')}
    for p in s['photos']:
        g=S[p['id']].get('crop') or S[p['id']].get('whole')
        if not g or len(g.get('joints',{}))<13: continue
        b=g['box']; v={k:((b[0]+x*b[2])/W,(b[1]+y*b[3])/H) for k,(x,y,c) in g['joints'].items()}; t=p['truth']; dep={k:q[2] for k,q in t.items()}; dep['mid']=(dep['leftHip']+dep['rightHip'])/2
        a['vision'].append(reading(v,p['f'])); a['perfect points'].append(reading(t,p['f'])); a['vision + true depth'].append(reading(v,p['f'],dep)); a['perfect + true depth'].append(reading(t,p['f'],dep))
    if len(a['vision'])==2: rows.append((s,{k:np.array(x)*s['heightCm']*1.097 for k,x in a.items()}))
h=np.array([s['heightCm'] for s,_ in rows]); span=np.array([s['spanCm'] for s,_ in rows]); print(len(rows),'scans with two readings')
M=1.118*h-15.55
for k in rows[0][1]:
    two=np.array([a[k] for _,a in rows]); y=two.mean(1)
    X=np.c_[span-M,h-h.mean(),np.ones(len(h))]; b=np.linalg.lstsq(X,y-M,rcond=None)[0]; e=(y-M-X@b); between=(two[:,0]-two[:,1]).std()/2
    n=e.std()/b[0]; post=(1/(1/4.83**2+1/n**2))**.5
    print('%-22s slope %.2f noise SD of 2-stand mean %.2f (of which varies stand to stand %.2f) -> noise in true-cm %.2f, best posterior at natural spread %.2f'%(k,b[0],e.std(),between,n,post))
