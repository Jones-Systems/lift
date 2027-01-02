"""usage: walk_frames.py <outdir> <person>...  extract the chosen frames as jpg plus a meta line each"""
import sys; from walk_choose import *
out=Path(sys.argv[1]); out.mkdir(parents=True,exist_ok=True)
with (out/'../'/f'meta-{out.name}.jsonl').open('a') as m, (out/'jobs.jsonl').open('a') as q:
    for p in sys.argv[2:]:
        k,az,fl,j=choose(p); v=glob.glob(f'vid/videos*__{p}__CircularWalking__camera_2.mp4')[0]
        sel='+'.join(rf'eq(n\,{i})' for i in k)
        subprocess.run([FF,'-v','error','-y','-threads','1','-i',v,'-vf',f'select={sel}','-fps_mode','passthrough','-q:v','2',str(out/f'cw-{p}-%d.jpg')],check=True)
        for n,i in enumerate(k,1):
            q.write(json.dumps(dict(id=f'cw-{p}-{n}',image=f'cw-{p}-{n}.jpg',skipMirror=True))+'\n')
            m.write(json.dumps(dict(id=f'cw-{p}-{n}',person=p,frame=i,az=float(az[i]),flex=float(fl[i]),joints={a:b[i].tolist() for a,b in j.items()}))+'\n')
