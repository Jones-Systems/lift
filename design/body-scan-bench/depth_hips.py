"""Does the shape of the skin around the hips, as a LiDAR map shows it, say where the hip joint is? Leg length, exact height. See DEPTH.md.

usage: python3 -B depth_hips.py <work> <natural sets> <saved pairs> <folder with distance images> [--read]
--read first turns distance images that are new into a few numbers each (f-hips.jsonl).
"""
import json, sys
from pathlib import Path
from tempfile import TemporaryDirectory
import numpy as np
from anchor import average, columns, interval, compare, readings, resample, table, today
from depth_arms import STEP, look, rows, vision
from depth_sensor import sense
from hip_outline import pair_set, ridge

LINE = np.arange(-14, 15)                                            # steps of 1% of height, up to down, around Vision's hip
HOWS = ('perfect', 'typical', 'pessimistic')


def profile(m, v, photo, height):
    """Skin depth against the belly, on a line down each thigh and one between them, in cm for a 170 cm person; then Vision's own proportions."""
    hip, shoulder, ankle = ((v['left' + p] + v['right' + p])/2 for p in ('Hip', 'Shoulder', 'Ankle'))
    px = (ankle[1] - v['nose'][1])/87                                # photo pixels in 1% of height
    r, c = int(hip[1]/STEP), int(hip[0]/STEP)
    belly = np.nanmedian(m[r - 12:r - 6, c - 3:c + 4])
    out = []
    for off in (-5, 0, 5):
        z = np.array([look(m, hip[0] + off*px, hip[1] + q*px) for q in LINE]) - belly
        z = np.where(np.isfinite(z), np.clip(z, -40, 40), 40)        # the room behind, seen between the legs
        out.append(z/height*170)
    return [*((out[0] + out[2])/2), *out[1], (ankle[1] - hip[1])/px, (hip[1] - shoulder[1])/px]


def read(name, scans, seen, images, out, label='z'):
    done = {(r['set'], r['scan'], r['how']) for r in map(json.loads, out.open())} if out.exists() else set()
    seen = {r['id']: r for r in seen}
    with out.open('a') as f:
        for s in scans:
            file = images/f"{s['scan']}.npz"
            if not file.exists() or (name, s['scan'], HOWS[-1]) in done: continue
            d = np.load(file)
            for how in HOWS:
                got = []
                for k, p in enumerate(s['photos']):
                    v = vision(seen[p['id']])
                    if not v: continue
                    key = [hash_(s['scan']), k]
                    m = sense(d[f'{label}{k}'], float(d[f'wall{k}']), d[f'pose{k}'], p['f'], how, np.random.default_rng(key[:1]), np.random.default_rng(key))
                    got.append(profile(m, v, p, s['heightCm']))
                f.write(json.dumps(dict(set=name, scan=s['scan'], how=how, numbers=np.mean(got, 0).tolist() if got else None)) + '\n')


def hash_(text): return int.from_bytes(text.encode(), 'little') % (1 << 31)


def main(work, natural, pairs, folder, *flags):
    np.seterr(all='ignore')
    import warnings; warnings.simplefilter('ignore')
    folder, out = Path(folder), Path(folder)/'f-hips.jsonl'
    saved = sorted(p for p in Path(pairs).glob('*-rounds') if (folder/'pairs'/f'{p.name[:-7]}.npz').exists())
    people = {'natural': (rows(natural, 'scans'), rows(natural, 'seen'), folder/'natural', 'z'),
              'grid': (rows(f'{work}/types-dev/primary', 'scans'), rows(f'{work}/types-dev/primary', 'seen'), folder/'grid', 'z'),
              **{label: (*pair_set(saved, label), folder/'pairs', label) for label in ('mhr', 'anny')}}
    sets = {}
    with TemporaryDirectory(dir=folder) as tmp:
        for name, (scans, seen, images, label) in people.items():
            if '--read' in flags: read(name, scans, seen, images, out, label)
            part = Path(tmp)/name; (part/'in').mkdir(parents=True)
            for n, r in (('scans-0', scans), ('seen-0', seen)): (part/'in'/f'{n}.jsonl').write_text(''.join(json.dumps(x) + '\n' for x in r))
            sets[name] = columns(readings(part/'in', part))
    got = {(r['set'], r['scan'], r['how']): r['numbers'] for r in map(json.loads, out.open()) if r['numbers']}

    def chosen(name):
        d = sets[name]
        k = [i for i, p in enumerate(d['rows']) if (name, p['scan'], HOWS[-1]) in got and np.isfinite(d['raw'][i, 1])]
        part = {c: (v[k] if c != 'rows' else [v[i] for i in k]) for c, v in d.items()}
        h = part['h']
        first = (part['raw'][:, 1]*h - average(h)[:, 1])/h*100
        return part, {how: np.c_[first, np.array([got[name, p['scan'], how] for p in part['rows']])] for how in HOWS}

    N, X = chosen('natural')
    y = (N['truth'][:, 1] - average(N['h'])[:, 1])/N['h']*100
    fold = np.unique([p['person'] for p in N['rows']], return_inverse=True)[1] % 5
    body = []
    for trained in (('typical',), ('typical', 'pessimistic')):
        def fit(use, columns_): return ridge(np.concatenate([X[t][use][:, columns_] for t in trained]), np.tile(y[use], len(trained)))
        for name in sets:
            d, Q = chosen(name)
            h = d['h']
            for how in HOWS:
                answers = {'today': tuple(x[None] for x in today(d['raw'], h, d['rounds'])[:2])}
                for label, use in (('re-tuned', [0]), ('skin', list(range(Q[how].shape[1])))):
                    p = fit(np.ones(len(y), bool), use)(Q[how][:, use])
                    if name == 'natural':
                        for k in range(5): p[fold == k] = fit(fold != k, use)(Q[how][fold == k][:, use])
                    cm = average(h); cm[:, 1] += p*h/100
                    answers[label] = cm[None], np.ones((1, len(h), 2))
                vs = {base: [r for r in compare(d, answers, resample(d), base) if r['length'] == 'hipToAnkle' and r['name'] == 'skin'] for base in ('today', 're-tuned')}
                a, b = vs['today'][0], vs['re-tuned'][0]
                body.append((' + '.join(trained), name, how, a['n'], f"{a['bias']:+.2f}", f"{a['rms']:.2f}", interval(a), interval(b), ', '.join(r['group'] for r in vs['today'] if r['lo'] > 0 and r['group'] != 'All')))
    table('Leg length with the skin around the hips, exact height', ['Constants from', 'People', 'Phone', 'n', 'Bias', 'RMS', 'Against today', 'Against today re-tuned', 'Groups clearly worse'], body)


if __name__ == '__main__': main(*sys.argv[1:])
