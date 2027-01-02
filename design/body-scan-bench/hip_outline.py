"""Does a person's outline around the hips say where the hip joint is? Needs no LiDAR: any iPhone can cut a person out of a photo. See DEPTH.md.

usage: python3 -B hip_outline.py <work> <natural sets> <saved pairs> <folder with distance images> <nhanes folder> [--read]
--read first measures every new drawing's true outline into outline.jsonl. Errors of a phone's outline are added when scoring.
"""
import json, sys
from pathlib import Path
from tempfile import TemporaryDirectory
import numpy as np
from scipy.ndimage import gaussian_filter1d
from anchor import average, columns, compare, donors, height_errors, interval, readings, resample, table, today
from depth_arms import STEP, rows, vision
from depth_sensor import pooled
from people import survey

FINE, LINE = np.arange(-30, 30.1, .5), np.arange(-20, 21)            # 1% of height, down from Vision's hip: as kept, and as used
SETTINGS = {'perfect': (0, 0), 'typical': (1, 1.4), 'pessimistic': (2, 2.1)}   # cm: edge error, and soft landmarks against the joint


def outline(z, v):
    """Width of the body within 14% of height of the middle, and the gap between the legs, at each height. In % of height."""
    body = pooled(z)[0] > .5
    hip, ankle = ((v['left' + p] + v['right' + p])/2 for p in ('Hip', 'Ankle'))
    px = (ankle[1] - v['nose'][1])/87
    c, out, gap = int(hip[0]/STEP), [], []
    for q in FINE:
        row = body[int(np.clip((hip[1] + q*px)/STEP, 0, 319))]
        left = max(c - int(14*px/STEP), 0)
        xs = np.where(row[left:c + int(14*px/STEP)])[0]
        out.append((xs.max() - xs.min() + 1)*STEP/px if len(xs) else 0)
        gap.append((~row[c - int(3*px/STEP):c + int(3*px/STEP) + 1]).sum()*STEP/px)
    return [*out, *gap]


def pair_set(saved, label):
    """The two stands of each matched visit on one body model, in the form the bench's other sets have."""
    scans, seen = [], []
    for p in saved:
        both, tag = [s for s in rows(p, 'scans') if s['scan'].startswith(label)], p.name[:-7]
        ids = {s['photos'][0]['id'] for s in both}
        photos = [s['photos'][0] | dict(id=f"{tag}-{s['photos'][0]['id']}", stand=k + 1) for k, s in enumerate(both)]
        scans.append(dict(both[0], scan=tag, person=tag.split('-')[0], photos=photos, bmi=int(tag.split('-')[2])))
        seen += [r | dict(id=f"{tag}-{r['id']}") for r in rows(p, 'seen') if r['id'] in ids]
    return scans, seen


def sources(work, natural, pairs, folder):
    saved = sorted(p for p in Path(pairs).glob('*-rounds') if (folder/'pairs'/f'{p.name[:-7]}.npz').exists())
    yield 'natural', rows(natural, 'scans'), rows(natural, 'seen'), 'natural', 'z'
    yield 'grid', rows(Path(work)/'types-dev/primary', 'scans'), rows(Path(work)/'types-dev/primary', 'seen'), 'grid', 'z'
    for label in ('mhr', 'anny'): yield label, *pair_set(saved, label), 'pairs', label


def measure(folder, name, scans, seen, place, label, done, f):
    seen = {r['id']: r for r in seen}
    for s in scans:
        file = folder/place/f"{s['scan']}.npz"
        if (name, s['scan']) in done or not file.exists(): continue
        z = np.load(file)
        got = [outline(z[f'{label}{k}'], v) for k, p in enumerate(s['photos']) if (v := vision(seen[p['id']]))]
        f.write(json.dumps(dict(set=name, scan=s['scan'], stands=got)) + '\n')


def blurred(d, how, seed):
    """The outline as a phone might give it, averaged over stands. Edge errors are new each stand; landmark scatter belongs to the person."""
    edge, shift = SETTINGS[how]
    out = []
    for i, (stands, h) in enumerate(zip(d['outline'], d['h'])):
        rng = np.random.default_rng([seed, i])
        move, both = rng.normal(0, shift)*100/h, []
        for s in stands:
            wide, gap = (np.interp(LINE + move, FINE, x) for x in np.split(np.array(s), 2))
            rough = lambda: gaussian_filter1d(rng.normal(size=len(LINE)), 2)*np.sqrt(4*np.sqrt(np.pi))*edge*1.4*100/h
            both.append(np.r_[wide + rough(), np.maximum(gap + rough()*(gap > 0), 0)])
        out.append(np.mean(both, 0))
    return np.array(out)


def ridge(X, y, penalty=30):
    """The app's own reading keeps its full say; the outline's numbers are held back."""
    mean, sd = X.mean(0), X.std(0) + 1e-9
    Z = (X - mean)/sd
    hold = np.full(Z.shape[1], float(penalty)); hold[0] = 0
    b = np.linalg.solve(Z.T @ Z + np.diag(hold), Z.T @ (y - y.mean()))
    return lambda Q: (Q - mean)/sd @ b + y.mean()


def load(work, natural, pairs, folder, read):
    out, sets = folder/'outline.jsonl', {}
    done = {(r['set'], r['scan']) for r in map(json.loads, out.open())} if out.exists() else set()
    bmi = {p['sex'][0] + p['id']: p['weight']/(p['stature']/100)**2 for p in survey(f'{work}/data')}
    with TemporaryDirectory(dir=folder) as tmp:
        for name, scans, seen, place, label in sources(work, natural, pairs, folder):
            if read:
                with out.open('a') as f: measure(folder, name, scans, seen, place, label, done, f)
            got = {r['scan']: r['stands'] for r in map(json.loads, out.open()) if r['set'] == name and r['stands']}
            part = Path(tmp)/name; (part/'in').mkdir(parents=True)
            for n, r in (('scans-0', scans), ('seen-0', seen)): (part/'in'/f'{n}.jsonl').write_text(''.join(json.dumps(x) + '\n' for x in r))
            d = columns(readings(part/'in', part))
            k = [i for i, p in enumerate(d['rows']) if p['scan'] in got and np.isfinite(d['raw'][i, 1])]
            sets[name] = {c: (v[k] if c != 'rows' else [v[i] for i in k]) for c, v in d.items()}
            sets[name]['outline'] = [got[p['scan']] for p in sets[name]['rows']]
            if name == 'natural':
                for p in sets[name]['rows']: p['bmi'] = bmi[p['person']]
    return sets


def estimates(d, N, typed, how, level='typical', seed=71):
    """Leg length for each typed height: today's, today's re-tuned, and with the outline. Shapes: draws, people, lengths."""
    mean = average(typed)[..., 1]
    feature = lambda d, h: (d['raw'][:, 1]*h - average(h)[..., 1])/h*100
    now = today(d['raw'], typed, d['rounds'])
    answers = {'today': now[:2]}
    y = (N['truth'][:, 1] - average(N['h'])[:, 1])/N['h']*100
    A, B = blurred(N, level, seed), blurred(d, how, seed + (d is not N))
    a0, b0 = feature(N, N['h'])[:, None], feature(d, typed)
    fold = np.unique([p['person'] for p in N['rows']], return_inverse=True)[1] % 5
    for name, X, Q in (('re-tuned', a0, None), ('outline', np.c_[a0, A], B)):
        out, width = np.zeros(typed.shape), np.zeros(len(y))
        for k in range(5): width[fold == k] = ridge(X[fold != k], y[fold != k])(X[fold == k])
        sd = np.std(width - y)
        for g in range(5) if d is N else (None,):
            use, mine = (np.ones(len(y), bool), np.ones(len(d['h']), bool)) if g is None else (fold != g, fold == g)
            go = ridge(X[use], y[use])
            for t in range(len(typed)): out[t, mine] = go(np.c_[b0[t, mine][:, None], Q[mine]] if Q is not None else b0[t, mine][:, None])
        cm = average(typed)
        cm[..., 1] = mean + out*typed/100
        answers[name] = cm, np.broadcast_to((1.28*sd*typed/100)[..., None], cm.shape)
    return answers


def main(work, natural, pairs, folder, nhanes, *flags):
    np.seterr(all='ignore')
    import warnings; warnings.simplefilter('ignore')
    sets = load(work, natural, pairs, Path(folder), '--read' in flags)
    t, N = height_errors(nhanes), sets['natural']
    body, slopes = [], []
    for how, level in (*((h, 'typical') for h in SETTINGS), ('pessimistic', 'pessimistic')):   # the last is the most a fit could do on poor outlines
        shown = how if level == 'typical' else 'pessimistic, and fitted there'
        for name, d in sets.items():
            for case in ('exact', 'US adults'):
                if name in ('mhr', 'anny') and case != 'exact': continue
                typed = d['h'][None] if case == 'exact' else d['h'] + donors(t, d['h'], d['sex'], np.random.default_rng(5))[:40]
                answers = estimates(d, N, typed, how, level)
                old = {(r['name'], r['group']): r for r in compare(d, answers, resample(d), 're-tuned') if r['length'] == 'hipToAnkle'}
                rs = [r for r in compare(d, answers, resample(d)) if r['length'] == 'hipToAnkle']
                for n in answers:
                    r = next(r for r in rs if r['name'] == n and r['group'] == 'All')
                    mine = [q for q in rs if q['name'] == n and q['group'] != 'All']
                    body.append((shown, name, case, n, r['n'], f"{r['bias']:+.2f}", f"{r['rms']:.2f}", f"{r['p90']:.1f}", f"{r['cover']:.0f}%", interval(r) if n != 'today' else '',
                                 interval(old[n, 'All']) if n == 'outline' else '', f"{min(q['change'] for q in mine):+.2f}" if n != 'today' else '', ', '.join(q['group'] for q in mine if q['lo'] > 0)))
                if name in ('mhr', 'anny'):
                    for bmi in (25, 46):
                        for n, (cm, _) in answers.items():
                            who, e = {}, []
                            for p, r, v in zip(d['rows'], d['truth'][:, 1], cm[0, :, 1]):
                                if p['scan'].endswith(str(bmi)): who.setdefault(p['person'], []).append((r, v)); e.append(v - r)
                            s = [np.polyfit(*zip(*v), 1)[0] for v in who.values() if len(v) > 1]
                            slopes.append((shown, name, bmi, n, len(e), f'{np.mean(e):+.2f}', f'{np.sqrt(np.mean(np.square(e))):.2f}', f'{np.mean(s):.2f} ± {np.std(s)/np.sqrt(len(s)):.2f}'))
    table('Leg length with the outline around the hips', ['Outline', 'People', 'Typed height', 'Estimate', 'n', 'Bias', 'RMS', '90th percentile', 'In range', 'Against today', 'Against re-tuned', 'Best group', 'Groups clearly worse'], body)
    table('Matched bodies, exact height: miss, and how far the answer moves per true cm of leg', ['Outline', 'Body model', 'BMI', 'Estimate', 'Visits', 'Bias', 'RMS', 'Slope'], slopes)


if __name__ == '__main__': main(*sys.argv[1:])
