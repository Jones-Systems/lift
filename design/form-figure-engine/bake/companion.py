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
