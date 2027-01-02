"""Draw side-on leg lifts of stress-grid bodies. The girth correction is moved to the rest mesh, so a lifted thigh is not stretched."""
import sys,json; from pathlib import Path; import numpy as np
B = str(__import__('pathlib').Path(__file__).resolve().parents[1])
sys.path.insert(0,B)
from type_grid import StressFactory,SETS_TYPES,grid
from bodies import Factory,DEG
from mhr import normals
from scans import Wardrobe,rotation,room_and_light,WIDTH,HEIGHT
class Lifter(StressFactory):
    def __init__(self,data):
        super().__init__(data); self.extra={}; plain=self.model.state
        self.model.state=lambda q:plain({**q,**self.extra})
    def build_rest(self,person):
        """Fold the grid's girth gain into the rest mesh about the hips' midline."""
        g=person['gain']; P=self.model.state({})[0]; mid=(P[self.at['l_upleg']]+P[self.at['r_upleg']])/2
        r=person['rest'].copy(); r[:,[0,2]]+=(r-mid)[:,[0,2]]*g; return dict(person,rest=r)
    def lift(self,person,side,flex,knee,yaw,arms,tilt=0,lean=0,head=4,ab=0):
        """side leg raised to flex degrees about its hip with knee bend knee. tilt: pelvis rolls back, trunk and standing leg stay put."""
        o='r' if side=='l' else 'l'
        self.extra={f'{side}_upleg_rz':-flex*DEG,f'{side}_knee_bend':knee*DEG,f'{side}_upleg_ry':ab*DEG}
        skin,J=Factory.pose(self,person,arms,dict(l=-3,r=-3),yaw=yaw,lean=lean,head=head); self.extra={}
        f=person['factor']; J={k:v*f for k,v in J.items()}; skin=skin*f
        a=J[('left' if o=='l' else 'right')+'Ankle']; shift=np.array([a[0],0,a[2]]); return skin-shift,{k:v-shift for k,v in J.items()}
def photo(f,w,skin,J,wear,room,light,cam,name,Q,seed):
    dressed,color=w.dress(skin,normals(skin,f.model.faces),wear)
    np.concatenate([(dressed/100).astype('<f4'),normals(dressed,f.model.faces).astype('<f4'),(np.clip(color,0,1)**2.2).astype('<f4')]).tofile(Q/f'{name}.mesh')
    turn,eye=rotation(cam['pitch'],cam['roll'],0),np.array([0,cam['h'],cam['d']]); pose=np.eye(4); pose[:3,:3],pose[:3,3]=turn,eye
    truth={}
    for k,p in J.items():
        c=turn.T@(p/100-eye); truth[k]=[float(WIDTH/2+cam['f']*c[0]/-c[2]),float(HEIGHT/2-cam['f']*c[1]/-c[2]),float(-c[2])]
    job=dict(id=name,mesh=f'{name}.mesh',faces='faces.bin',room=room,light={**light,'seed':seed},skipMirror=True,
             camera=dict(w=WIDTH,h=HEIGHT,f=float(cam['f']),pose=[float(v) for v in pose.T.reshape(-1)]))
    return job,truth
