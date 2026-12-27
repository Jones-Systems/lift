"""Summarise matched stands from second.py, resampling whole people across sizes and models."""
import json, sys
from pathlib import Path
import numpy as np
from second import SIZES, PARTS, SIDES

MODELS = ('mhr','anny')


def offsets(photo, seen):
    # Follow estimate.mjs --rescue, including whole-image fallback.
    plain = seen.get('crop',seen['whole'])
    lift = seen.get('lift',{})
    weakest = lambda read: min(read.get('joints',{}).get(k,[0,0,0])[2] for k in photo['truth'])
    read = lift if weakest(plain)<.4 and weakest(lift)>weakest(plain) else plain
    x,y,w,h = read['box']
    values = []
    for part in PARTS:
        pair = []
        for side,sign in zip(SIDES,(1,-1)):
            k = side+part
            if k not in read.get('joints',{}): continue
            u,v,_ = read['joints'][k]
            tx,ty,z = photo['truth'][k]
            pair.append(np.array([ty*seen['photo'][1]-y-v*h,sign*(x+u*w-tx*seen['photo'][0])])*100*z/photo['f'])
        values.append(np.mean(pair,0) if pair else [np.nan,np.nan])
    return values


def cell(folder, model):
    def read(name): return [json.loads(line) for line in (folder/(name+'.jsonl')).read_text().splitlines()]
    scans = [s for s in read('scans') if s['scan'].startswith(model)]
    seen = {r['id']:r for r in read('seen')}
    assert len(scans)==2 and len(seen)==4
    points = [offsets(p,seen[p['id']]) for s in scans for p in s['photos']]
    result, = [r for r in read('result') if r['scan']==model+'x2']
    s = scans[0]
    lengths = s['lengths']
    errors = []
    for key,truth,average in [('armSpan',s['spanCm'],1.118*s['heightCm']-15.55),
                              ('hipToAnkle',lengths['thigh']+lengths['shin'],.4705*s['heightCm']+1.13)]:
        if key not in result['used']:
            errors.append([np.nan]*4)
            continue
        used = result['used'][key]
        errors.append([result['lengths'][key]['cm']-truth,used['cm']-truth,average-truth,used['low']<=truth<=used['high']])
    return np.nanmean(points,0),errors,s['gap'],result['status']=='unable_to_assess'


def describe(errors):
    valid = errors[np.isfinite(errors[:,0])]
    if not len(valid): return '0 | — | — | — | —'
    raw,used,height,covered = valid.T
    rms = lambda x: np.sqrt(np.mean(x*x))
    stats = [raw.mean(),rms(raw),used.mean(),rms(used),*np.percentile(abs(used),[50,90]),100*covered.mean(),rms(height)]
    return ' | '.join([str(len(valid)), '/'.join(f'{x:.2f}' for x in stats[:2]),
                       '/'.join(f'{x:.2f}' for x in stats[2:6]), f'{stats[6]:.0f}%', f'{stats[7]:.2f}'])


def interval(x):
    x = x[np.isfinite(x)]
    if not len(x): return 0,None
    draws = np.random.default_rng(914).choice(x,(10000,len(x))).mean(1)
    return len(x),np.round([x.mean(),*np.percentile(draws,[2.5,97.5])],3)


def main(work,count):
    hips = []
    for model in MODELS:
        rows = []
        for size in SIZES:
            p,e,g,f = map(np.array,zip(*(cell(work/f'{i}-{size}-rounds',model) for i in range(count))))
            rows.append(p[:,3])
            print(model,size,'gap',round(g.mean(),2),'refused',f.sum(),'points',np.isfinite(p[:,:,0]).sum(0))
            print('|',model,size,'|',' | '.join(f'{up:.1f}/{out:.1f}' for up,out in np.nanmean(p,0)),'|')
            print('|',model,size,'|',f'{100*f.mean():.0f}%','|',describe(e[:,0]),'|',describe(e[:,1]),'|')
        hips.append(np.array(rows))
    for axis in (0,1):
        for i in (0,1):
            delta = [h[-1,:,axis]-h[i,:,axis] for h in hips]
            print(('up','out')[axis],SIZES[i],'to 46',*[interval(x) for x in (*delta,delta[1]-delta[0])])


if __name__ == '__main__': main(Path(sys.argv[1]),int(sys.argv[2]))
