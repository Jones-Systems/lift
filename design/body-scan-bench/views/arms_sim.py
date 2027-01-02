"""usage: arms_sim.py <work> <bank.json> <set natural|grid> <persist> <turn_sd> <n> <seed> <out.json>
Known joints + Vision's measured error. Each person gets four photos per plan; the error bank keeps one donor's views together."""
from fused import *
from pathlib import Path
from people import survey,LENGTHS
from scans import choose
from type_grid import grid
work,bank,which,persist,turn,n,seed,out=sys.argv[1],json.load(open(sys.argv[2])),sys.argv[3],float(sys.argv[4]),float(sys.argv[5]),int(sys.argv[6]),int(sys.argv[7]),sys.argv[8]
data=Path(work)/'data'
if which=='natural': people=choose(survey(data),'dev-more'); cells=[None]*len(people)
else: g=list(grid(data,'types-dev')); people=[x[3] for x in g]; cells=[x[2] for x in g]
rng=np.random.default_rng(seed); order=rng.permutation(len(people))[:n]; donors=[b for b in bank.values() if all(v in b and all(s+a in b[v] for s in('left','right') for a in(*ARM,'Ankle')) for v in('front0','front1','back','left40','right40'))]
donors=[b for b in donors if all('nose' in b[v] for v in('front0','front1','left40','right40'))]
mean={}  # average error of each view: removed in the fused fit, as a fixed calibration would
for v in('front0','front1','back','left40','right40','side'):
    for a in [s+q for s in('left','right') for q in ARM]+['nose','ankles']:
        E=[np.mean([b[v][s+'Ankle'][:2] for s in('left','right')],0) if a=='ankles' else b[v][a][:2] for b in donors if v in b and (a=='ankles' and all(s+'Ankle' in b[v] for s in('left','right')) or a in b[v])]
        mean[v,a]=np.mean(E,0) if E else np.zeros(2)
for s,o in(('left','right'),('right','left')):pass
print(len(donors),'donors',file=sys.stderr)
res=[]
for i in order:
    L=dict(people[i]); H=L['stature']; L={k:L[k] for k in LENGTHS}; habit=rng.normal(0,6,2); habit_up=0
    D=rng.uniform(200,320); h=.52*H+rng.normal(0,9); b=donors[rng.integers(len(donors))]
    def shot(view,ask,key,sd):
        arms={s:(rng.normal(0,4.5),persist**.5*habit[q]+(1-persist)**.5*rng.normal(0,6),abs(rng.normal(0,7))) for q,s in enumerate(('left','right'))}
        Q=skeleton(L,arms,ask+rng.normal(0,sd)); d=D+rng.normal(0,8); o=see(Q,d,h); e=b[key]
        for a in o:
            x=np.mean([e[s+'Ankle'][:2] for s in('left','right')],0) if a=='ankles' else np.array(e.get(a,[np.nan]*2)[:2]); o[a]=o[a]+x*H/d
        return o
    F=[shot('front',0,k,4) for k in('front0','front1','front0','front1')]; Bk=[shot('back',180,'back',max(4,turn/2)) for _ in range(2)]
    T=[shot('turn',40,'left40',turn),shot('turn',-40,'right40',turn)]
    def clean(o,key,d=260): return {a:v-mean[key,a]*H/260 for a,v in o.items()}
    r=[front_reading(o) for o in F]; fb=[]
    k=np.mean([(o['leftShoulder'][1]+o['rightShoulder'][1]-2*o['ankles'][1])/2/(o['nose'][1]-o['ankles'][1]) for o in F[:2]])
    for o in Bk:
        o=dict(o); o['nose']=np.array([0,o['ankles'][1]+((o['leftShoulder'][1]+o['rightShoulder'][1])/2-o['ankles'][1])/k]); fb.append(front_reading(o))
    row=dict(i=int(i),H=H,span=people[i]['span'],sex=people[i]['sex'],cell=cells[i],two=np.mean(r[:2]),four=np.mean(r),frontback=np.mean(r[:2]+fb))
    nz=1.2; c=[clean(F[0],'front0'),clean(F[1],'front1')]
    row['fused4front']=fuse(c+[clean(F[2],'front0'),clean(F[3],'front1')],['front']*4,H,h,nz,[0]*4,turn,persist)/H
    row['fusedturn']=fuse(c+[clean(T[0],'left40'),clean(T[1],'right40')],['front','front','turn','turn'],H,h,nz,[0,0,40,-40],turn,persist)/H
    row['fusedback']=fuse(c+[clean(x,'back') for x in Bk],['front','front','back','back'],H,h,nz,[0,0,180,180],turn,persist)/H
    if b.get('side') and all(a in b['side'] for a in('rightShoulder','rightElbow','rightWrist','rightAnkle','nose')):
        keep=rng; rng=np.random.default_rng([99,int(i)]); sb=dict(b['side']); sb.setdefault('leftAnkle',sb['rightAnkle']); b=dict(b,side=sb); G=[shot('side',90,'side',turn) for _ in range(2)]; rng=keep
        row['fusedside']=fuse(c+[clean(o,'side') for o in G],['front','front','side','side'],H,h,nz,[0,0,90,90],turn,persist)/H
    res.append(row)
json.dump(res,open(out,'w'))
