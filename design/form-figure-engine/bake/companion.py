"""Put the second Human Base Mesh sculpt in the study's bind pose. Used by human.py with Blender's Python."""
import numpy as np

def smooth(a,b,x):
    t=np.clip((x-a)/(b-a),0,1)
    return t*t*(3-2*t)

def head_shift(y):
    # Carry the skull back with the shoulders. Without this the head floats above the pad.
    return .010*smooth(1.4006,1.5214,y)

def pose(p):
    x,y,z=p.T
    # The sculpt stands with feet close and back arched. Set the shoulders over the seat,
    # then open each leg from the hip, keeping the soles flat. Use the study's stature.
    z=z-.032*smooth(.88,1.23,y)*smooth(1.46,1.31,y)*smooth(.18,.10,abs(x))*smooth(.11,-.01,z)
    leg=smooth(.01,.06,abs(x))*smooth(.31,.22,abs(x))*smooth(.86,.78,y)
    x=x+np.sign(x)*leg*.0616*np.clip((.85-y)/.77,0,1)
    y=y-.0058*np.clip((y-.08)/.77,0,1)
    out=np.stack((x,y,z),1)*1.032
    out[:,2]-=head_shift(out[:,1])
    return out

def pair(bpy):
    """Blender rotates the first corner of some faces. Match their interior grids from the edges in."""
    def edges(name):
        obj=bpy.data.objects["GEO-body_"+name+"_realistic"]
        mesh=obj.evaluated_get(bpy.context.evaluated_depsgraph_get()).data
        e=np.empty(len(mesh.edges)*2,np.int32);mesh.edges.foreach_get("vertices",e)
        return np.sort(e.reshape(-1,2),1),len(mesh.vertices)
    a,n=edges("male");b,m=edges("female")
    cage=bpy.data.objects["GEO-body_male_realistic"].data
    first=len(cage.vertices)+3*len(cage.edges) # level two inserts three points per edge
    assert n==m==169362
    order=np.arange(n);order[first:]=-1
    def frontier(e,ids):
        near={}
        for i,j in e[(ids[e[:,0]]>=0)^(ids[e[:,1]]>=0)]:
            if ids[i]<0: i,j=j,i
            near.setdefault(j,[]).append(ids[i])
        return {tuple(sorted(adj)):i for i,adj in near.items() if len(adj)>=2}
    while (order<0).any():
        known=np.flatnonzero(order>=0)
        back=np.full(n,-1);back[order[known]]=known
        left=frontier(a,np.where(order<0,-1,np.arange(n)));right=frontier(b,back)
        assert left and left.keys()==right.keys()
        for k,i in left.items(): order[i]=right[k]
    assert np.array_equal(np.sort(order),np.arange(n))
    key=lambda e:np.sort(e[:,0].astype(np.int64)*n+e[:,1])
    assert np.array_equal(key(np.sort(order[a],1)),key(b))
    return order

def measure(j,heel,mt2,v,tip):
    """Joint centres, wrist to middle nail, and the foot projected on the heel to second toe line."""
    crown=v[:,1].max()
    axis=mt2-heel;axis[1]=0
    foot=v[(v[:,0]>0)&(v[:,1]<.08)]
    length=lambda a,b:np.linalg.norm(j[a]-j[b])
    thigh=length("femL","tibL");shin=length("tibL","footL")
    height=100*(crown+thigh+shin+j["footL"][1]-j["femL"][1])
    parts=dict(thigh=thigh,shin=shin,trunk=j["humL"][1]-j["femL"][1],head=crown-j["neckA"][1],
        upper=length("humL","ulnaL"),fore=length("ulnaL","handL"),hand=np.linalg.norm(tip-j["handL"]),
        foot=np.ptp(foot@(axis/np.linalg.norm(axis))))
    parts={k:round(float(m*100),2) for k,m in parts.items()}
    # OWN uses survey widths, not joint separations. Same lines as usualFor(..., "women").
    parts.update(shoulders=round(10.282+.1612*height,1),hips=round(9.192+.1608*height,1))
    return dict(group="women",height=round(height,4),crown=round(crown,6),parts=parts)

def grip(a,base,tip):
    """Fit the relaxed hand to the palm length and pad thickness used by closeHand.
    Move each finger ring and the surrounding skin together, keeping the wrist fixed.
    """
    from scipy.interpolate import RBFInterpolator
    from scipy.spatial.transform import Rotation
    names=[j["n"] for j in a["joints"]]
    bind=np.array(a["bind"])
    at=lambda name:bind[names.index(name+"L"),:3]
    wrist=at("hand")
    unit=lambda x:x/np.linalg.norm(x)
    y=unit(wrist-np.mean([at(f+"1") for f in "imrl"],axis=0))
    z=unit(np.cross(at("i1")-at("l1"),y))
    frame=np.array([np.cross(y,z),y,z]).T
    digits=["thA","thB","thC"]+[f+str(i) for f in "imrl" for i in (1,2,3)]
    rings=(np.array([at(n) for n in digits])-wrist)@frame*1000
    # Grip adjustments in millimetres across the hand, toward the wrist and out through
    # the palm. Draw in the splayed fingers, cup the thumb, and make room for the bar.
    moves=np.array([
        [-2.1, 2.1, 1.26], [-5.0, 5.0, 3.0], [-8.0, 5.0, 7.0],
        [-2.35, 9.77, 0.5], [-2.46, 10.39, 0.0], [-1.47, 10.64, 0.0],
        [-1.39, 9.56, -0.5], [-1.3, 9.67, -1.0], [-1.01, 9.77, -1.0],
        [1.35, 6.47, -0.5], [1.38, 6.26, -1.0], [1.02, 6.22, 0.0],
        [2.39, 5.0, 0.5], [2.59, 5.0, 0.0], [1.54, 5.0, 0.0],
        [0.0, 0.0, 0.0], [-1.0, 5.0, -0.8], [1.0, 5.0, -1.0], [-3.0, 4.0, 3.0], [-2.0, 8.0, 4.0],
    ])
    marks=np.vstack((rings,[0,0,0],[15,-55,21],[-20,-65,17],[40,-55,21],[35,-78,25]))
    shift=RBFInterpolator(marks,moves)
    def fit(points):
        here=(points-wrist)@frame*1000
        placed=here+shift(here)
        # Round the outside of the index and the pad of the thumb toward one another.
        x,y,z=placed.T
        placed[:,0]+=1.5*smooth(38,51,x)*smooth(-100,-123,y)
        # A fixed bar bears on the pad just past the index knuckle. Flatten the pad
        # a quarter millimetre there, leaving both hinges and the back of the hand alone.
        root,middle=(marks+moves)[3:5]
        contact=root+(middle-root)/3
        pad=smooth(16,7,np.linalg.norm(placed[:,:2]-contact[:2],axis=1))
        placed[:,2]-=.25*pad*smooth(4,9,z-contact[2])
        b,c=(marks+moves)[1:3]
        along=(placed-b)@(c-b)/np.dot(c-b,c-b)
        away=placed-b-along[:,None]*(c-b)
        pad=smooth(-.2,.45,along)*smooth(1.2,.88,along)*smooth(21,12,np.linalg.norm(away,axis=1))
        placed+=away*(.3*pad)[:,None]
        return points+((placed-here)*smooth(35,-20,here[:,1])[:,None])@frame.T/1000
    for side,sign in (("L",1),("R",-1)):
        flip=np.array([sign,1,1])
        hand=(base[:,0]*sign>.258)&(base[:,1]>.62)&(base[:,1]<.96)
        base[hand]=fit(base[hand]*flip)*flip
        for name in digits:
            i=names.index(name+side)
            delta=fit(bind[i:i+1,:3]*flip)[0]*flip-bind[i,:3]
            a["bind"][i][:3]=(bind[i,:3]+delta).round(5).tolist()
            joint=a["joints"][i]
            joint["c"]=(np.array(joint["c"])+Rotation.from_quat(bind[i,3:]).inv().apply(delta)).round(5).tolist()
    a["figure"]["parts"]["hand"]=round(float(100*np.linalg.norm(fit(tip[None])[0]-wrist)),2)
