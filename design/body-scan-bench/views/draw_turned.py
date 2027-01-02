"""Natural-mix people with arms out, seen from the front (two stands), behind, turned 40 degrees each way, and side on."""
import sys; from draw import *
from scans import outfit,choose,CHIN_DOWN; from people import survey,LENGTHS
R=Path(sys.argv[1]); Q=Path(sys.argv[2]); Q.mkdir(parents=True,exist_ok=True); part,parts=int(sys.argv[3]),int(sys.argv[4])
f=Factory(R/'work/data'); w=Wardrobe(f); f.model.faces.astype('<u4').tofile(Q/'faces.bin')
chosen=choose(survey(R/'work/data'),'dev-more')[:50]
VIEWS=[('front0',0),('front1',0),('back',180),('left40',40),('right40',-40),('side',90)]
jobs,meta=[],[]
for n,row in enumerate(chosen):
    if n%parts!=part: continue
    rng=np.random.default_rng([78,n]); p=f.person(row,np.random.default_rng([303,n])); N=lambda s:float(rng.normal(0,s))
    wear=outfit(row['sex'],rng); room,light=room_and_light(rng); room['wall']=max(room['wall'],1.)
    hip=f.pose(p,dict(l=(0,0,0),r=(0,0,0)),dict(l=8,r=8))[1]['leftHip'][1]/100
    cam=dict(f=float(rng.choice([24,26]))/43.267*np.hypot(WIDTH,HEIGHT),d=float(rng.uniform(2.0,3.2)),h=hip+N(.09),pitch=N(1.3),roll=N(1.))
    for k,(name,yaw) in enumerate(VIEWS):
        arms={q:[N(4.5),N(6.),abs(N(7.))] for q in 'lr'}; sh={q:float(np.clip(rng.normal(8,3),0,15)) for q in 'lr'}
        skin,J=f.pose(p,arms,sh,yaw=yaw+N(4),lean=N(1.3),side_lean=N(.8),knee=abs(N(2.5)),stance=float(rng.uniform(-8,2)),spine=N(2),head=CHIN_DOWN+N(4))
        c=dict(cam,d=cam['d']+N(.08)); job,truth=photo(f,w,skin,J,wear,room,light,c,f'v2-{n:03d}-{name}',Q,2000+n*7+k)
        jobs.append(job); meta.append(dict(id=job['id'],n=n,view=name,f=cam['f'],pitch=cam['pitch'],roll=cam['roll'],truth=truth,height=row['stature'],span=row['span'],sex=row['sex'],L={q:row[q] for q in LENGTHS},J={a:b.round(2).tolist() for a,b in J.items()},wear=wear['top']))
for n,r in(('jobs',jobs),('meta',meta)): (Q/f'{n}-{part}.part').write_text(''.join(json.dumps(x)+'\n' for x in r))
