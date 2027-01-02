"""The 45 stress-grid people of draw_lifts.py, same clothes, room and phone, side on, sitting: good and poor pose."""
import sys; from draw import *
from scans import outfit,choose,CHIN_DOWN; from people import survey,LENGTHS
R=Path(sys.argv[1]); Q=Path(sys.argv[2]); Q.mkdir(parents=True,exist_ok=True); part,parts=int(sys.argv[3]),int(sys.argv[4])
class Plain(Lifter):
    """Natural people need no girth gain."""
    def person(self,row,rng): return dict(Factory.person(self,row,rng),factor=1.)
def sit(f,p,near,other,fl,kn,yaw,arms,slump,ap,N,head):
    plain=f.model.state; o=fl+N(3)
    f.model.state=lambda q:plain({**q,f'{other}_upleg_rz':-(o+SIGN*slump)*DEG,f'{other}_knee_bend':(kn+N0)*DEG,f'{other}_upleg_ry':(16-ap)*DEG,'spine_bend0':slump*1.2*DEG})
    N0=N(4); skin,J=f.lift(p,near,fl+SIGN*slump,kn,yaw,arms,lean=-slump,head=head,ab=ap); f.model.state=plain
    return skin,J
SIGN=-1
f=Plain(R/'work/data'); w=Wardrobe(f); f.model.faces.astype('<u4').tofile(Q/'faces.bin')
g=list(grid(R/'work/data','types-dev')); pick=np.random.default_rng(20270102); chosen=[]
for leg in range(3):
    pool=[x for x in g if x[2][3]==leg]; chosen+=[pool[i] for i in pick.choice(len(pool),15,replace=False)]
f=Lifter(R/'work/data'); jobs,meta=[],[]
for n,(S_,j_,cell,row) in enumerate(chosen):
    if n%parts!=part: continue
    rng=np.random.default_rng([178,n]); N=lambda s:float(rng.normal(0,s)); p=f.build_rest(f.person(row,np.random.default_rng([SETS_TYPES['types-dev'][0],S_,j_,12])))
    wear=dict(skin=3,top='fitted',bottom='leggings',shoes=False,top_color=int(rng.integers(8)),bottom_color=int(rng.integers(8)),shoe_color=0,hair=int(rng.integers(5)),hair_length=.15,loose=.6,hem=.5,seed=int(rng.integers(1<<30)))
    room,light=room_and_light(rng); room['wall']=max(room['wall'],1.); cam=dict(f=24/43.267*np.hypot(WIDTH,HEIGHT),d=2.6,h=.9,pitch=0.,roll=0.)
    rng=np.random.default_rng([179,n]); face=1 if n%2 else -1; near='r' if face>0 else 'l'
    for k,name in enumerate(('sit','sitpoor')):
        poor=name.endswith('poor'); other='l' if near=='r' else 'r'; W_=dict(wear,bottom='loose',loose=max(wear['loose'],.7)) if poor else wear; things=[]
        yaw=face*90+N(15 if poor else 8); ap=N(10 if poor else 6)
        if name.startswith('up'):
            fl,kn=(72+N(15),80+N(15)) if poor else (85+N(10),88+N(8)); arms={q:(-30+N(4),75+N(5),15+abs(N(5))) for q in 'lr'}
            skin,J=f.lift(p,near,fl,kn,yaw,arms,lean=N(3 if poor else 1.5),head=CHIN_DOWN+N(4),ab=ap)
        else:
            fl,kn=(80+N(12),84+N(10)) if poor else (88+N(5),88+N(8)); slump=(15+N(8)) if poor else (4+N(6))
            arms={q:(-50+N(4),55+N(5),20+abs(N(5))) for q in 'lr'}
            if poor and n%4<2: arms[near]=(-84+N(3),4+N(4),8.)
            # pelvis tips back by slump while thighs and shins keep their place in the room and the trunk curls forward again
            skin,J=sit(f,p,near,other,fl,kn,yaw,arms,slump,ap+8,N,CHIN_DOWN+N(4))
            h=(J['leftHip']+J['rightHip'])/2; off=np.array([h[0]*.5,0,h[2]]); skin=skin-off; J={q:v-off for q,v in J.items()}; h=h-off
            bottom=skin[(np.abs(skin[:,0]-h[0])<8)&(np.abs(skin[:,2])<18)&(skin[:,1]<h[1])&(skin[:,1]>h[1]-25)][:,1].min()/100+(.04 if poor else .01)
            things=[dict(size=[.40,bottom,.44],at=[float(h[0]/100-face*.05),bottom/2,0.],color=[.42,.30,.2])]
        c=dict(cam,d=cam['d']+N(.08)); job,truth=photo(f,w,skin,J,W_,dict(room,things=room['things']+things),light,c,f'v4-{S_:03d}-{j_}-{name}',Q,4000+n*5+k)
        jobs.append(job); meta.append(dict(id=job['id'],n=n,scene=S_,j=j_,cell=cell,pose=name,near=near,flex=float(fl),f=cam['f'],pitch=cam['pitch'],roll=cam['roll'],camh=cam['h'],truth=truth,height=row['stature'],sex=row['sex'],thigh=row['thigh'],shin=row['shin'],bmi=row['bmi'],bottom=W_['bottom'],J={a_:b.round(2).tolist() for a_,b in J.items()}))
for n,r in(('jobs',jobs),('meta',meta)): (Q/f'{n}-{part}.part').write_text(''.join(json.dumps(x)+'\n' for x in r))
