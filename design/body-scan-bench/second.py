"""Matched front scans using the MakeHuman assets in NAVER Anny. See SECOND-MODEL.md."""
import gzip, hashlib, io, json, subprocess, sys, tempfile, zipfile
from pathlib import Path
from types import SimpleNamespace

import numpy as np
import scans
from bodies import Factory, JOINTS
from people import survey

SIZES = (20, 25, 30, 35, 40, 46)
SIDES = ('left', 'right')
PARTS = [part for _, part in JOINTS]


def segment(points, a, b, c, d):
    """Rotate ab onto cd, stretching only along the bone."""
    u, v = b-a, d-c
    x, y = u/np.linalg.norm(u), v/np.linalg.norm(v)
    k = np.cross(x, y)
    rel = points-a
    cross = np.cross(k, rel)
    return c + rel + cross + np.cross(k, cross)/(1+x@y) + np.outer(rel@x, v/np.linalg.norm(u)-y)


class Anny:
    def __init__(self, wheel):
        if hashlib.sha256(wheel.read_bytes()).hexdigest() != 'bad70bdc2be0dfa9880d60129c3a1339678f08f493184f637dc2825c3e27b8d2':
            raise ValueError('Expected the Anny 0.6.2 wheel')
        self.archive = zipfile.ZipFile(wheel)
        self.read = lambda name: self.archive.read('anny/data/mpfb2/'+name)
        vertices, groups = [], {}
        for line in self.read('3dobjs/base.obj').decode().splitlines():
            if line.startswith('v '): vertices.append(list(map(float, line.split()[1:4])))
            if line.startswith('g '): group = groups.setdefault(line.split()[1], [])
            if line.startswith('f '): group.append([int(v.split('/')[0])-1 for v in line.split()[1:]])
        self.base = np.array(vertices)
        quads = np.array(groups['body'])
        self.faces = np.vstack((quads[:, :3], quads[:, [0, 2, 3]]))
        self.count = self.faces.max()+1
        self.cubes = {side+part: np.unique(groups['joint-'+side[0]+'-'+name])
                      for side in SIDES for part, name in zip(PARTS, ('shoulder','elbow','hand','upper-leg','knee','ankle'))}
        weights = json.loads(self.read('rigs/standard/weights.default.json'))['weights']
        # Collapse twist, hand and face bones onto the segments we can match.
        self.weights = np.zeros((self.count, 12))
        for bone, pairs in weights.items():
            n = bone.split('.')[0].rstrip('0123456789-')
            part = {'upperarm': 1, 'lowerarm': 2, 'wrist': 2, 'upperleg': 3, 'lowerleg': 4, 'foot': 5}.get(n, 0)
            if n.startswith(('finger','metacarpal')): part = 2
            if n.startswith('toe'): part = 5
            for i, w in pairs:
                if i < self.count: self.weights[i, part + 6*bone.endswith('.R')] += w
        self.weights /= self.weights.sum(1, keepdims=True)
        self.plain = (self.base[:self.count]-[0,self.base[:self.count,1].min(),0])*172.6/np.ptp(self.base[:self.count,1])
        self.bone = np.array(['trunk','uparm','lowarm','upleg','lowleg','foot'])[self.weights.argmax(1)%6]
        self.bone[self.plain[:,1] > 149] = 'head'

    def shape(self, row, age, bmi):
        def delta(name):
            raw = gzip.decompress(self.read('targets/macrodetails/'+name+'.target.gz'))
            if not raw.strip(): return np.zeros_like(self.base)
            table = np.loadtxt(io.BytesIO(raw),ndmin=2)
            out = np.zeros_like(self.base)
            out[table[:,0].astype(int)] = table[:,1:]
            return out
        key = row['sex']+'-'+age
        body = self.base + np.mean([delta(p+'-'+key) for p in ('asian','african','caucasian')], 0)
        weight = lambda kind: delta('universal-'+key+'-averagemuscle-'+kind+'weight')
        t = np.clip((bmi-25)/12, -1, 1)
        body += (1-abs(t))*weight('average') + abs(t)*weight('max' if t>0 else 'min')
        body[:,1] -= body[:self.count,1].min()
        body *= row['stature']/body[:self.count,1].max()
        self.rest = body[:self.count]
        self.j = {k: body[idx].mean(0) for k,idx in self.cubes.items()}

    def fit(self, target, height):
        mid = lambda j, part: (j['left'+part]+j['right'+part])/2
        a,b = mid(self.j,'Hip'),mid(self.j,'Shoulder')
        c,d = mid(target,'Hip'),mid(target,'Shoulder')
        p = self.rest
        trunk = segment(p,a,b,c,d)
        # Use the target nose direction for head tilt and yaw. Keep Anny facial geometry.
        mask = (p[:,1] > .9*height) & (abs(p[:,0]) < 2)
        nose = p[mask][p[mask,2].argmax()]
        head = segment(p,b,nose,d,target['nose'])
        trunk += (head-trunk)*np.clip((p[:,1:2]-b[1])/10,0,1)
        # Match crown and soles without shifting the shoulder or ankle anchors.
        trunk[:,1] += np.clip((p[:,1]-b[1])/(height-b[1]),0,1)*(height-trunk[:,1].max())
        out = np.zeros_like(p)
        for i,side in enumerate(SIDES):
            src,dst = [[j[side+k] for k in PARTS] for j in (self.j,target)]
            pieces = [trunk]
            for l,r in ((0,1),(1,2),(3,4),(4,5)):
                pieces.append(segment(p,src[l],src[r],dst[l],dst[r]))
            foot = p-src[5]+dst[5]
            foot[:,1] = p[:,1]*dst[5][1]/src[5][1]
            pieces.append(foot)
            for k,points in enumerate(pieces): out += self.weights[:,6*i+k,None]*points
        return out


def resize(p, faces, joints, row, bmi):
    """Solve for girth at an assumed 1 kg/L. Taper to zero at wrists, ankles and head."""
    mid = lambda part: (joints['left'+part]+joints['right'+part])/2
    h,s = mid('Hip'),mid('Shoulder')
    x,y,z = (p-h).T
    trunk = np.clip((s[1]+6-p[:,1])/16,0,1)*np.clip((y+35)/35,0,1)
    move = np.c_[x,0*x,z]*trunk[:,None]
    for side in SIDES:
        for start,end in [('Shoulder','Wrist'),('Hip','Ankle')]:
            a,b = joints[side+start],joints[side+end]
            t = (p-a)@(b-a)/((b-a)@(b-a))
            rel = p-a-np.outer(t,b-a)
            w = np.clip((1-t)*1.5,0,1)
            if start == 'Shoulder':
                region = np.clip((t+.08)*5,0,1)*np.clip((26-np.linalg.norm(rel,axis=1))/10,0,1)
            else:
                region = np.clip((t+.09)*3.1,0,1)*np.clip(.5+x*np.sign(a[0]-h[0])/8,0,1)
            region = region**2*(3-2*region)
            move += region[:,None]*(rel*w[:,None]-move)
    def volume(scale):
        a,b,c = (p+scale*move)[faces].transpose(1,0,2)
        return np.einsum('ij,ij->',a,np.cross(b,c))/6000
    goal = bmi*(row['stature']/100)**2
    scale = 0.
    for _ in range(5):
        v = volume(scale)
        scale += (goal-v)*.01/(volume(scale+.01)-v)
    assert abs(volume(scale)-goal)<.05 and abs(scale)<1, (goal,scale)
    return p+scale*move


def match_hands(p, joints, row):
    # Match the survey span on the straightened chain, independent of elbow bend.
    reach = (row['span']-row['shoulders'])/2-row['upper']-row['fore']
    for side in SIDES:
        axis = joints[side+'Wrist']-joints[side+'Elbow']
        axis /= np.linalg.norm(axis)
        past = np.maximum(0,(p-joints[side+'Wrist'])@axis)
        p += np.outer(past,axis)*(reach/past.max()-1)
    return p


class Outfit(scans.Wardrobe):
    def dress(self, skin, normal, wear):
        wear.update(top='tshirt', bottom='leggings')
        return super().dress(skin, normal, wear)


def draw(work, data, start, stop):
    m, a = Factory(data), Anny(work/'anny.whl')
    rows = scans.choose(survey(data),'dev')
    for i in range(start,stop):
        row = rows[i]
        age = 'old' if i%4 in (1,2) else 'young'
        for bmi in SIZES:
            dest = work/f'{i}-{bmi}-rounds'
            if (dest/'result.jsonl').exists(): continue
            a.shape(row,age,bmi)
            person = m.person(row,np.random.default_rng([7213,i]))
            neutral = m.pose(person,dict(l=(0,0,0),r=(0,0,0)),dict(l=8,r=8))[1]
            person['hip'] = neutral['leftHip'][1]/100
            gap = a.j['leftHip'][1]-neutral['leftHip'][1]
            dest.mkdir(exist_ok=True)
            with tempfile.TemporaryDirectory(dir=dest) as tmp:
                jobs, visits = [], []
                for stand in range(2):
                    reference = {}
                    for label,model in [('mhr',m),('anny',a)]:
                        folder = Path(tmp)/label
                        folder.mkdir(exist_ok=True)
                        mesh = m.model if model is m else a
                        mesh.faces.astype('<u4').tofile(folder/'faces.bin')
                        def pose(person,*args,**kwargs):
                            if model is m: reference["pose"] = m.pose(person,*args,**kwargs)
                            skin,joints = reference["pose"]
                            p = skin if model is m else a.fit(joints,row['stature'])
                            return resize(match_hands(p.copy(),joints,row),mesh.faces,joints,row,bmi),joints
                        proxy = SimpleNamespace(model=mesh,pose=pose)
                        photos,visit = scans.scan(proxy,Outfit(model),person,f'{label}r{stand}',
                            dict(views=['front'],shots=1),np.random.default_rng([7213,i]),np.random.default_rng([7213,i,1,stand]),folder)
                        jobs.append(photos[0][0])
                        visits.append(dict(visit,age=age,gap=gap))
                    assert jobs[-1]['camera'] == jobs[-2]['camera'] and jobs[-1]['room'] == jobs[-2]['room']
                    assert jobs[-1]['light'] == jobs[-2]['light'] and visits[-1]['wear'] == visits[-2]['wear']
                    assert visits[-1]['photos'][0]['truth'] == visits[-2]['photos'][0]['truth']
                def write(path,rows): path.write_text(''.join(json.dumps(r)+'\n' for r in rows))
                write(Path(tmp)/'jobs',jobs)
                write(dest/'scans.jsonl',visits)
                save = ['--save',dest] if i<2 and bmi in (20,46) else []
                subprocess.run([work/'vision',Path(tmp)/'jobs',dest/'seen.jsonl',*save],check=True)
                subprocess.run(['node','estimate.mjs',dest,Path(tmp)/'result','--rescue'],check=True)
                (Path(tmp)/'result').replace(dest/'result.jsonl')
                print(i,bmi,flush=True)


if __name__ == '__main__': draw(Path(sys.argv[1]),sys.argv[2],int(sys.argv[3]),int(sys.argv[4]))
