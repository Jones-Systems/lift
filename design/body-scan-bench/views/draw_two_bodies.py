"""Matched seated pairs on two body surfaces. Same skeleton, pose, clothes, room and phone; legs 4.75 cm shorter or longer than average for the height
(torso makes up the difference); simulated BMI 25 and 46. Girth is fitted standing, then the finished surface is bent."""
import sys; from draw import *; import second as S; from people import survey,LENGTHS; from scans import choose,CHIN_DOWN
R=Path(sys.argv[1]); Q=Path(sys.argv[2]); part,parts=int(sys.argv[3]),int(sys.argv[4]); SIGN=-1
class Plain(Lifter):
    def person(self,row,rng): return dict(Factory.person(self,row,rng),factor=1.)
f=Plain(R/'work/data'); a=S.Anny(Path('anny.whl')); rows=choose(survey(R/'work/data'),'dev')[:15]; jobs={'mhr':[],'anny':[]}; meta=[]
for k,m in(('mhr',f.model),('anny',a)): (Q/k).mkdir(parents=True,exist_ok=True); m.faces.astype('<u4').tofile(Q/k/'faces.bin')
def sit(p,near,other,fl,kn,yaw,arms,slump,ap,N,head):
    plain=f.model.state; o=fl+N(3); k2=kn+N(4)
    f.model.state=lambda q:plain({**q,f'{other}_upleg_rz':-(o+SIGN*slump)*DEG,f'{other}_knee_bend':k2*DEG,f'{other}_upleg_ry':(16-ap)*DEG,'spine_bend0':slump*1.2*DEG})
    out=f.lift(p,near,fl+SIGN*slump,kn,yaw,arms,lean=-slump,head=head,ab=ap); f.model.state=plain; return out
T=dict(arms=dict(l=(0,0,0),r=(0,0,0)),shoulders=dict(l=8,r=8))
for i,row0 in enumerate(rows):
    if i%parts!=part: continue
    for v,off in enumerate((-4.75,4.75)):
        row=dict(row0); leg=.4705*row['stature']+1.13+off; was=row['thigh']+row['shin']; row.update(thigh=row['thigh']*leg/was,shin=row['shin']*leg/was,torso=row['torso']-(leg-was))
        p=f.person(row,np.random.default_rng([7213,i])); stand,J0=Factory.pose(f,p,**T)
        for bmi in(25,46):
            rng=np.random.default_rng([80,i]); N=lambda s:float(rng.normal(0,s)); face=1 if i%2 else -1; near,other=('r','l') if face>0 else('l','r')
            wear=dict(skin=int(rng.integers(5)),top='tshirt',bottom='leggings',shoes=False,top_color=int(rng.integers(8)),bottom_color=int(rng.integers(8)),shoe_color=0,hair=int(rng.integers(5)),hair_length=.2,loose=.5,hem=.5,seed=5)
            room,light=room_and_light(rng); room['wall']=max(room['wall'],1.); cam=dict(f=24/43.267*np.hypot(WIDTH,HEIGHT),d=2.6,h=.9,pitch=0.,roll=0.)
            arms={q:(-50+N(4),55+N(5),20+abs(N(5))) for q in 'lr'}; pose=(near,other,88+N(5),88+N(8),face*90+N(8),arms,4+N(6),8+N(6),N,CHIN_DOWN+N(4)); state=rng.bit_generator.state
            # MHR: put the standing girth change back on the rest mesh
            fat=S.resize(stand.copy(),f.model.faces,J0,row,bmi); rng.bit_generator.state=state; skinM,J=sit(dict(p,rest=p['rest']+(fat-stand)),*pose)
            # Anny: fit and fill it out standing, then bend the finished surface onto the same seated joints
            a.shape(row,'old' if i%4 in(1,2) else 'young',bmi); st=S.resize(a.fit(J0,row['stature']),a.faces,J0,row,bmi); keep=a.rest,a.j; a.rest=st; a.j={k:v for k,v in J0.items() if k!='nose'}
            # the bending step works in the body's own frame: undo the turn first
            c,s=np.cos(pose[4]*DEG),np.sin(pose[4]*DEG); Y=np.array([[c,0,s],[0,1,0],[-s,0,c]]); Jb={k:v@Y for k,v in J.items()}; skinA=a.fit(Jb,Jb['nose'][1]+row['stature']-J0['nose'][1])@Y.T; a.rest,a.j=keep
            for name,m,skin in(('mhr',f,skinM),('anny',a,skinA)):
                h=(J['leftHip']+J['rightHip'])/2; o=np.array([h[0]*.5,0,h[2]]); sk=skin-o; jj={q:x-o for q,x in J.items()}; h=h-o
                z=sk[(np.abs(sk[:,0]-h[0])<8)&(np.abs(sk[:,2])<18)&(sk[:,1]<h[1])&(sk[:,1]>h[1]-30)]; b=(z[:,1].min() if len(z) else h[1]-10)/100+.01
                things=[dict(size=[.40,b,.44],at=[float(h[0]/100-face*.05),b/2,0.],color=[.42,.30,.2])]
                fake=type('M',(),dict(model=type('X',(),dict(faces=m.model.faces if name=='mhr' else a.faces))))
                job,truth=photo(fake,S.Outfit(m),sk,jj,dict(wear),dict(room,things=things),light,cam,f'v5-{i:02d}-{v}-{bmi}',Q/name,5000+i*7+v)
                jobs[name].append(job); meta.append(dict(id=job['id'],surface=name,i=i,off=off,bmi=bmi,near=near,f=cam['f'],truth=truth,height=row['stature'],thigh=row['thigh'],shin=row['shin']))
for k in jobs: (Q/k/f'jobs-{part}.part').write_text(''.join(json.dumps(x)+'\n' for x in jobs[k]))
(Q/f'meta-{part}.part').write_text(''.join(json.dumps(x)+'\n' for x in meta))
