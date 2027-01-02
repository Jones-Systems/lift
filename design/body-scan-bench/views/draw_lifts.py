"""45 stress-grid bodies, 15 per leg group, side on with the near leg lifted to eight angles. usage: draw_lifts.py <bench work> <out> <part> <parts>"""
import sys; from draw import *
R=Path(sys.argv[1]); Q=Path(sys.argv[2]); Q.mkdir(parents=True,exist_ok=True)
part,parts=int(sys.argv[3]),int(sys.argv[4])
f=Lifter(R/'work/data'); w=Wardrobe(f); g=list(grid(R/'work/data','types-dev')); f.model.faces.astype('<u4').tofile(Q/'faces.bin')
# 15 bodies per leg group, spread over size and height, drawn once
pick=np.random.default_rng(20270102); chosen=[]
for leg in range(3):
    pool=[x for x in g if x[2][3]==leg]; chosen+=[pool[i] for i in pick.choice(len(pool),15,replace=False)]
POSES=[('a0',0,2),('a20',20,25),('a40',40,45),('a60',60,65),('a75',75,80),('a90',90,92),('a105',105,100),('s60',60,10)]
jobs,meta=[],[]
for n,(s,j,cell,row) in enumerate(chosen):
    if n%parts!=part: continue
    rng=np.random.default_rng([77,s,j]); p=f.build_rest(f.person(row,np.random.default_rng([SETS_TYPES['types-dev'][0],s,j,12])))
    wear=dict(skin=3,top='fitted',bottom='leggings',shoes=False,top_color=int(rng.integers(8)),bottom_color=int(rng.integers(8)),shoe_color=0,hair=int(rng.integers(5)),hair_length=.15,loose=.6,hem=.5,seed=int(rng.integers(1<<30)))
    room,light=room_and_light(rng); room['things']=[]; facing=1 if rng.random()<.5 else -1; near='r' if facing>0 else 'l'
    cam=dict(f=24/43.267*np.hypot(WIDTH,HEIGHT),d=2.7,h=.9,pitch=0.,roll=0.); yaw=facing*90+float(rng.normal(0,4))
    for k,(name,fl,kn) in enumerate(POSES):
        arms={q:(-30+rng.normal(0,3),75+rng.normal(0,4),15) for q in 'lr'}; fl=fl+rng.normal(0,2) if fl else 0
        skin,J=f.lift(p,near,fl,kn+rng.normal(0,3),yaw+rng.normal(0,1),arms,lean=rng.normal(0,1),ab=rng.normal(0,3))
        job,truth=photo(f,w,skin,J,wear,room,light,cam,f'v1-{s:03d}-{j}-{name}',Q,1000+n*10+k)
        jobs.append(job); meta.append(dict(id=job['id'],scene=s,j=j,cell=cell,near=near,pose=name,flex=float(fl),f=cam['f'],truth=truth,thigh=row['thigh'],shin=row['shin'],height=row['stature'],bmi=row['bmi'],sex=row['sex'],J={k:v.round(2).tolist() for k,v in J.items()}))
for n,r in(('jobs',jobs),('meta',meta)): (Q/f'{n}-{part}.part').write_text(''.join(json.dumps(x)+'\n' for x in r))
