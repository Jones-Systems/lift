"""Vision's error on side-on leg lifts of drawn bodies, in the thigh's own axes, and what thigh length the points imply."""
import sys,json; import numpy as np
W,H=1512,2016
def pts(row,reading):
    r=row.get(reading)
    if not r or 'joints' not in r: return None
    x,y,w,h=r['box']; return {k:(x+a*w,y+b*h,c) for k,(a,b,c) in r['joints'].items()}
def load(meta,seen):
    S={json.loads(l)['id']:json.loads(l) for l in open(seen)}; out=[]
    for l in open(meta):
        m=json.loads(l); m['seen']=S.get(m['id'],{}); out.append(m)
    return out
def near(P,side,part): return P.get({'l':'left','r':'right'}[side]+part)
if __name__=='__main__':
    rows=load(sys.argv[1],sys.argv[2]); reading=sys.argv[3] if len(sys.argv)>3 else 'crop'
    poses=list(dict.fromkeys(r['pose'] for r in rows)); tab={}
    for r in rows:
        P=pts(r['seen'],reading) or pts(r['seen'],'whole'); s=r['near']; n={'l':'left','r':'right'}[s]
        o={'l':'right','r':'left'}[s]
        t={k:np.array(v[:2])*[1,-1] for k,v in r['truth'].items()}; z=r['truth'][n+'Hip'][2]; cm=100*z/r['f']
        fwd=np.sign(t[n+'Ankle'][0]-t[n+'Hip'][0]) if r['flex']>30 else None
        face=1 if s=='r' else -1
        if not P or any(n+q not in P for q in('Hip','Knee','Ankle')): tab.setdefault(r['pose'],[]).append(None); continue
        v={k:np.array(a[:2])*[1,-1] for k,a in P.items()}
        # left/right labels may swap side on: take whichever labelled leg fits the near leg's knee and ankle
        alt=all(o+q in v for q in('Hip','Knee','Ankle')) and sum(np.linalg.norm(v[o+q]-t[n+q]) for q in('Knee','Ankle'))<sum(np.linalg.norm(v[n+q]-t[n+q]) for q in('Knee','Ankle'))
        m=o if alt else n
        th=(t[n+'Knee']-t[n+'Hip']); L=np.linalg.norm(th); u=th/L; w=np.array([-u[1],u[0]])*face
        e={q:(v[m+q]-t[n+q])*cm for q in('Hip','Knee','Ankle')}
        tab.setdefault(r['pose'],[]).append(dict(hipA=e['Hip']@u,hipP=e['Hip']@w,kneeA=e['Knee']@u,kneeP=e['Knee']@w,hx=e['Hip'][0]*face,hy=e['Hip'][1],kx=e['Knee'][0]*face,ky=e['Knee'][1],ax=e['Ankle'][0]*face,ay=e['Ankle'][1],
            T=np.linalg.norm(v[m+'Knee']-v[m+'Hip'])*cm,S=np.linalg.norm(v[m+'Ankle']-v[m+'Knee'])*cm,true=r['thigh'],trueS=r['shin'],h=r['height'],bmi=r['bmi'],swap=alt,conf=min(P[m+q][2] for q in('Hip','Knee','Ankle'))))
    for p in poses:
        g=[x for x in tab[p] if x]; c=lambda k:np.array([x[k] for x in g]); f=lambda k:'%+.1f/%.1f'%(c(k).mean(),c(k).std())
        h=c('h'); X=np.c_[c('true'),h,np.ones(len(g))]; b=np.linalg.lstsq(X,c('T'),rcond=None)[0]; XL=np.c_[c('true')+c('trueS'),h,np.ones(len(g))]; b2=np.linalg.lstsq(XL,c('T')+c('S'),rcond=None)[0]
        print('%5s n %d/%d swap %d conf %.2f | bias/SD cm hip fwd %s up %s  knee fwd %s up %s  ankle fwd %s up %s | hip along thigh %s knee along %s | seen thigh per true thigh %.2f (resid %.1f) leg %.2f (%.1f)'%(p,len(g),len(tab[p]),c('swap').sum(),c('conf').mean(),f('hx'),f('hy'),f('kx'),f('ky'),f('ax'),f('ay'),f('hipA'),f('kneeA'),b[0],(c('T')-X@b).std(),b2[0],(c('T')+c('S')-XL@b2).std()))
