"""What a phone's whole LiDAR map adds to a Body Scan: the unseen sweep of the arms, and a second opinion on typed height. See DEPTH.md.

usage: python3 -B depth.py <work> <natural sets> <nhanes folder> <folder with f-natural.jsonl and f-grid.jsonl> [--real <real-work> <nhanes folder>]
Needs pandas. Every constant is fitted on ordinary people at the typical setting, leaving out the fold being scored; the grid gets the full fit.
"""
import json, sys
from pathlib import Path
from tempfile import TemporaryDirectory
import numpy as np
from anchor import (IDS, Z80, average, columns, compare, donors, height_errors, interval, louder, readings, real_people, resample, table,
                    today, widened)
from depth_arms import JOINTS, SIDES, TOWARD, arm, size
from people import survey

LEVELS = ('typical', 'pessimistic', 'poor, short')
WAYS = {'ruler': (LEVELS[:1], 'free'), 'ruler, hedged': (LEVELS[:2], 'differences'), 'ruler, alone': (LEVELS[:2], 'alone')}
CHAIN = 1.097                                                        # the app's arm constant


def shape3d(stand, distance, centre):
    """Arm chain over nose-to-ankle with the sweep put back, or nothing when the map does not show a believable arm."""
    if not stand['arms'] or not np.isfinite(distance): return np.nan
    fit = {s: np.array(stand['arms'][s][:3]) + centre for s in SIDES}
    if min(stand['arms'][s][3] for s in SIDES) < .5 or max(abs(stand['arms'][s][1]) for s in SIDES) > .35: return np.nan
    tall, P = stand['size']*distance/.87, {}
    for j in JOINTS:
        part = j.replace('left', '').replace('right', '')
        z = distance - TOWARD[part]*tall
        if part in ('Shoulder', 'Elbow', 'Wrist'):
            s = 'left' if j.startswith('left') else 'right'
            (a, b, c), (u, v) = fit[s], stand['arms'][s][4:6]
            z = distance + a + {'Shoulder': 0, 'Elbow': b*u, 'Wrist': b*(u + v) + c*v}[part]
        P[j] = np.array(stand['rays'][j])*z
    return arm(P)/size(P)


def centre(photos):
    """True average joint line less what the map's line says on average: the arm's thickness, and nothing about one person."""
    gaps = []
    for stand, photo in photos:
        if not stand or not stand['arms']: continue
        t = photo['truth']
        hip = 50*(t['leftHip'][2] + t['rightHip'][2])
        for s in SIDES:
            z = [t[s + p][2]*100 - hip for p in ('Shoulder', 'Elbow', 'Wrist')]
            a, b, c, _, u, v = stand['arms'][s]
            slope = (z[1] - z[0])/u
            gaps.append([z[0] - a, slope - b, (z[2] - z[1])/v - slope - c])
    return np.median(gaps, 0)


def load(path, features, tmp, bmi=None):
    with TemporaryDirectory(dir=tmp) as t: d = columns(readings(path, Path(t)))
    got = {(r['scan'], r['how']): r['stands'] for r in map(json.loads, Path(features).open())}
    keep = [i for i, p in enumerate(d['rows']) if (p['scan'], LEVELS[2]) in got]
    d = {k: (v[keep] if k != 'rows' else [v[i] for i in keep]) for k, v in d.items()}
    photos = {s['scan']: s['photos'] for f in sorted(Path(path).glob('scans-*.jsonl')) for s in map(json.loads, f.open())}
    d['stands'] = {h: [got[p['scan'], h] for p in d['rows']] for h in LEVELS}
    d['photos'] = [photos[p['scan']] for p in d['rows']]
    for p in d['rows']:
        if bmi: p['bmi'] = bmi[p['person']]
    mean = lambda x: np.nanmean(x) if np.isfinite(x).any() else np.nan
    for h in LEVELS:                                                 # height two ways: by nose to ankle, and by head to floor
        far = [[np.nanmean(s['depth']) if s and np.isfinite(s['depth']).sum() >= 2 else np.nan for s in both] for both in d['stands'][h]]
        d[h] = dict(far=far, rulers=np.array([[mean(np.array([s['size']*z/.87 if s else np.nan for s, z in zip(both, f)])),
                                               mean(np.array([s['tall'] if s else np.nan for s in both]))] for both, f in zip(d['stands'][h], far)]))
    d['flat'] = [np.nanmean([s['arm'] if s else np.nan for s in both]) if any(both) else np.nan for both in d['stands'][LEVELS[0]]]
    return d


def ruler_fit(d, typed, people, levels=LEVELS[:1], way='free'):
    """Height from typed height and the map's two rulers: one linear fit for each set of rulers that gave a value.

    'free' may pull everyone toward an average height; 'differences' only weighs how far the rulers are from the typed height;
    'alone' does not use the typed height.
    """
    fits = {}
    for both in (True, False):
        X, y = [], []
        for h in levels:
            r = believable(d[h]['rulers'], typed)
            k = np.isfinite(r).all(-1) if both else np.isfinite(r[..., 0])
            k &= people
            X.append(np.stack([typed[k], r[k, 0], r[k, 1] if both else np.zeros(k.sum()), np.ones(k.sum())], 1)); y.append(np.broadcast_to(d['h'], typed.shape)[k])
        X, y = np.concatenate(X), np.concatenate(y)
        if way == 'free': c = np.linalg.lstsq(X, y, rcond=None)[0]
        elif way == 'differences':
            a, b, plus = np.linalg.lstsq(np.stack([X[:, 1] - X[:, 0], (X[:, 2] - X[:, 0])*both, X[:, 3]], 1), y - X[:, 0], rcond=None)[0]
            c = np.array([1 - a - b*both, a, b*both, plus])
        else:
            b, plus = np.linalg.lstsq(np.stack([(X[:, 2] - X[:, 1])*both, X[:, 3]], 1), y - X[:, 1], rcond=None)[0]
            c = np.array([0, 1 - b*both, b*both, plus])
        fits[both] = c, float(np.std(y - X @ c))
    return fits


def believable(rulers, typed):
    """A ruler more than a tenth away from the typed height is set aside."""
    r = np.broadcast_to(rulers, typed.shape + (2,))
    return np.where(np.abs(r/typed[..., None] - 1) < .1, r, np.nan)


def height(d, typed, how, fits):
    r, out, sd = believable(d[how]['rulers'], typed), typed.copy(), np.full(typed.shape, 3.1)
    for both in (False, True):
        c, e = fits[both]
        k = np.isfinite(r).all(-1) if both else np.isfinite(r[..., 0])
        x = c[0]*typed + c[1]*np.nan_to_num(r[..., 0]) + c[3] + (c[2]*np.nan_to_num(r[..., 1]) if both else 0)
        out, sd = np.where(k, x, out), np.where(k, e, sd)
    return out, sd


def folds(d): return np.unique([p['person'] for p in d['rows']], return_inverse=True)[1] % 5


def by_fold(d, natural, make):
    """make(people to fit on) -> answers for d. Natural people are scored by fits that left their fold out."""
    if d is not natural: return make(np.ones(len(natural['h']), bool))
    f, out = folds(d), None
    for k in range(5):
        got = make(f != k)
        if out is None: out = {n: tuple(np.array(x, float) for x in v) for n, v in got.items()}
        for n, v in got.items():
            for a, b in zip(out[n], v): a[:, f == k] = b[:, f == k]
    return out


def answers(d, typed, how, natural, typed_natural):
    shapes = {}
    def arms(data, level, c):
        key = id(data), level, tuple(c)
        if key not in shapes:
            shapes[key] = np.array([np.nanmean([x if np.isfinite(x := shape3d(s, z, c)) else s['arm']*shapes['ratio'] if 'ratio' in shapes else np.nan
                                                for s, z in zip(both, far) if s] or [np.nan]) for both, far in zip(data['stands'][level], data[level]['far'])])
        return shapes[key]

    def make(use):
        out = {'today': today(d['raw'], typed, d['rounds'])[:2]}
        # B: the app unchanged, with a better height
        for name, (levels, way) in WAYS.items():
            fits = ruler_fit(natural, typed_natural, use, levels, way)
            H, sd = height(d, typed, how, fits)
            cm, half, w = today(d['raw'], H, d['rounds'])
            out[name] = cm, widened(half, w, H, sd)
        # A: one line through the reading for today's shape and one for the 3D shape
        shapes.clear()
        c = centre([(s, p) for i in np.where(use)[0] for s, p in zip(natural['stands'][LEVELS[0]][i], natural['photos'][i])])
        solid, flat = arms(natural, LEVELS[0], c), np.array(natural['flat'])
        ratio = np.nanmedian((solid/flat)[use])
        shapes.clear(); shapes['ratio'] = ratio
        solid = arms(natural, LEVELS[0], c)
        for name, mine, theirs, Hn, H in (('re-tuned, no depth', natural['raw'][:, 0]/CHAIN, d['raw'][:, 0]/CHAIN, typed_natural, typed),
                                          ('arm in 3D', solid, arms(d, how, c), typed_natural, typed),
                                          ('arm in 3D, ruler', solid, arms(d, how, c), height(natural, typed_natural, LEVELS[0], ruler_fit(natural, typed_natural, use))[0],
                                           height(d, typed, how, ruler_fit(natural, typed_natural, use))[0])):
            dev = lambda shape, H: shape*CHAIN*H - average(H)[..., 0]
            k = np.isfinite(natural['raw'][:, 0]) & use
            x, y = dev(mine, Hn)[:, k], (natural['truth'][:, 0] - average(Hn)[..., 0])[:, k]
            X = np.stack([x.ravel(), np.ones(x.size)], 1)
            b = np.linalg.lstsq(X, y.ravel(), rcond=None)[0]
            e = np.std(y.ravel() - X @ b)
            cm = average(H) + np.stack([b[0]*dev(theirs, H) + b[1], np.zeros(H.shape)], -1)
            cm[..., 0] = np.where(np.isfinite(d['raw'][:, 0]), cm[..., 0], np.nan)
            cm[..., 1] = np.nan
            out[name] = cm, np.stack([np.full(H.shape, Z80*e), np.ones(H.shape)], -1)
        return out
    return by_fold(d, natural, make)


NAMES = {'today': 'Today', 're-tuned, no depth': 'Today, re-tuned, no depth', 'arm in 3D': 'A. Arm in 3D', 'ruler': 'B. Height checked by LiDAR',
         'ruler, hedged': 'B2. The same, trusting LiDAR less', 'ruler, alone': 'LiDAR height, nothing typed', 'arm in 3D, ruler': 'C. Both'}


def main(work, natural, nhanes, folder, *flags):
    np.seterr(all='ignore')
    import warnings; warnings.simplefilter('ignore')
    bmi = {p['sex'][0] + p['id']: p['weight']/(p['stature']/100)**2 for p in survey(f'{work}/data')}
    t = height_errors(nhanes)
    sets = {'Ordinary': load(natural, f'{folder}/f-natural.jsonl', folder, bmi), 'Stress grid': load(f'{work}/types-dev/primary', f'{folder}/f-grid.jsonl', folder)}
    for d in sets.values(): d['err'] = donors(t, d['h'], d['sex'], np.random.default_rng(5))
    N = sets['Ordinary']
    body = []
    for name, d in sets.items():
        typed = d['h'] + d['err']
        e = typed - d['h']
        body.append((name, 'Typed, as US adults report it', '', f'{e.mean():+.2f}', f'{e.std():.2f}', ''))
        for how in LEVELS:
            for k, what in enumerate(('Nose to ankle x distance', 'Head to floor')):
                e = d[how]['rulers'][:, k] - d['h']
                body.append((name, what, how, f'{np.nanmean(e):+.2f}', f'{np.nanstd(e):.2f}', f'{100*np.isnan(e).mean():.0f}%'))
            for what, (levels, way) in WAYS.items():
                got = by_fold(d, N, lambda use: {'H': height(d, typed, how, ruler_fit(N, N['h'] + N['err'], use, levels, way))})['H'][0] - d['h']
                body.append((name, NAMES[what], how, f'{got.mean():+.2f}', f'{got.std():.2f}', ''))
    table('Error in height, cm', ['People', 'Ruler', 'Phone', 'Bias', 'SD', 'No value'], body)
    full = {}
    for case in ('US adults', 'exact'):
        for how in LEVELS:
            for name, d in sets.items():
                typed = d['h'] + d['err']*(case != 'exact')
                full[name, case, how] = compare(d, answers(d, typed, how, N, N['h'] + N['err']), resample(d))
    for length, label in zip(IDS, ('Arm span', 'Hip to ankle')):
        body = []
        for (name, case, how), rs in full.items():
            for n, words in NAMES.items():
                r = next((r for r in rs if (r['length'], r['name'], r['group']) == (length, n, 'All')), None)
                if not r: continue
                mine = [q for q in rs if q['length'] == length and q['name'] == n and q['group'] != 'All']
                body.append((name, case, how, words, r['n'], f"{r['bias']:+.2f}", f"{r['rms']:.2f}", f"{r['p90']:.1f}", f"{r['cover']:.0f}%", interval(r) if n != 'today' else '',
                             f"{min(q['change'] for q in mine):+.2f}" if n != 'today' else '', ', '.join(q['group'] for q in mine if q['lo'] > 0) or ''))
        table(f'{label}: change against today', ['People', 'Typed height', 'Phone', 'Estimate', 'n', 'Bias', 'RMS', '90th percentile miss', 'In range', 'RMS change', 'Best group', 'Groups clearly worse'], body)

    extras(sets, full, folder, flags)


def group_rows(full, names, wanted):
    for (name, case, how), rs in full.items():
        if case != 'US adults': continue
        for r in rs:
            if r['name'] in names and (r['length'], r['group']) in wanted:
                yield name, how, r['group'], NAMES[r['name']], r['n'], f"{r['bias']:+.2f}", f"{r['rms']:.2f}", f"{r['p90']:.1f}", f"{r['cover']:.0f}% (today {r['cover0']:.0f}%)", interval(r)


def extras(sets, full, folder, flags):
    N, typed_N = sets['Ordinary'], sets['Ordinary']['h'] + sets['Ordinary']['err']
    wanted = [('armSpan', g) for g in ('short span', 'middle span', 'long span')] + [('hipToAnkle', g) for g in ('short leg', 'middle leg', 'long leg')]
    table('B2 by build, typed height as US adults report it', ['People', 'Phone', 'Build', 'Estimate', 'n', 'Bias', 'RMS', '90th percentile miss', 'In range', 'RMS change'],
          group_rows(full, ('ruler, hedged',), wanted))
    body = []
    for (name, case, how), rs in full.items():                       # does any group's range hold clearly less often?
        for r in rs:
            if r['name'] != 'ruler, hedged' or case != 'US adults': continue
            noise = 200*np.sqrt(.8*.2/r['n'])
            if r['cover'] < r['cover0'] - noise: body.append((name, how, r['length'], r['group'], f"{r['cover0']:.0f}% → {r['cover']:.0f}%"))
    table('B2: groups whose range holds less often than today by more than two standard errors', ['People', 'Phone', 'Length', 'Group', 'Holds'], body or [('none',)*5])
    body = []
    for name, d in sets.items():                                     # the photos have no image noise, so try larger reading errors
        typed = d['h'] + d['err']
        for factor in (1.25, 1.5):
            loud = louder(d, factor)
            for how in LEVELS:
                def make(use):
                    H, sd = height(d, typed, how, ruler_fit(N, typed_N, use, *WAYS['ruler, hedged']))
                    cm, half, w = today(loud['raw'], H, d['rounds'])
                    a, b, _ = today(loud['raw'], typed, d['rounds'])
                    return {'today': (a, b), 'ruler, hedged': (cm, widened(half, w, H, sd))}
                rs = [r for r in compare(d, by_fold(d, N, make), resample(d)) if r['name'] == 'ruler, hedged']
                for key in IDS:
                    mine = [r for r in rs if r['length'] == key]
                    body.append((name, f'×{factor}', how, key, interval(mine[0]), f"{mine[0]['cover']:.0f}%", ', '.join(r['group'] for r in mine if r['lo'] > 0 and r['group'] != 'All')))
    table('B2 with larger reading error than the drawings show', ['People', 'Reading error', 'Phone', 'Length', 'RMS change', 'In range', 'Groups clearly worse'], body)
    body = []
    for shift in (-4, -2, 0, 2, 4):                                  # how wrong may the phone's height be before it stops helping?
        for sd in (1, 2, 3, 4, 6):
            line = [f'{shift:+d}', sd]
            for name, d in sets.items():
                typed = d['h'] + d['err']
                seen = d['h'] + np.random.default_rng(91).normal(shift, sd, typed.shape)
                H = .5*typed + .5*seen - .5*d['err'].mean()          # an even split, with only the usual overstatement taken off
                cm, half, _ = today(d['raw'], H, d['rounds'])
                rs = compare(d, {'today': today(d['raw'], typed, d['rounds'])[:2], 'x': (cm, half)}, resample(d))
                line += [interval(next(r for r in rs if (r['length'], r['name'], r['group']) == (key, 'x', 'All'))) for key in IDS]
            body.append(line)
    table('An even split of typed height and a phone height with this error: RMS change', ['Bias of the phone, cm', 'SD, cm', 'Ordinary, arm', 'Ordinary, leg', 'Grid, arm', 'Grid, leg'], body)
    if '--real' in flags:
        with TemporaryDirectory(dir=folder) as tmp: recorded = real_people(Path(flags[flags.index('--real') + 1]), Path(tmp))
        body = []
        for name, d in recorded.items():
            err = donors(height_errors(flags[flags.index('--real') + 2]), d['h'], d['sex'], np.random.default_rng(5))
            for how in LEVELS:                                       # errors of B2's height, borrowed from ordinary drawn people
                H, sd = by_fold(N, N, lambda use: {'H': height(N, typed_N, how, ruler_fit(N, typed_N, use, *WAYS['ruler, hedged']))})['H']
                pick = np.random.default_rng(6).integers(len(N['h']), size=err.shape)
                gone = np.arange(len(err))[:, None]
                typed = d['h'] + N['err'][gone, pick]
                mine = d['h'] + (H - N['h'])[gone, pick]
                cm, half, w = today(d['raw'], mine, d['rounds'])
                rs = compare(d, {'today': today(d['raw'], typed, d['rounds'])[:2], 'B2': (cm, widened(half, w, mine, sd[gone, pick]))}, resample(d))
                for key in IDS:
                    a, b = (next((r for r in rs if (r['length'], r['name'], r['group']) == (key, n, 'All')), None) for n in ('today', 'B2'))
                    if a: body.append((name, how, key, a['n'], f"{a['rms']:.2f} → {b['rms']:.2f}", interval(b), f"{a['cover']:.0f}% → {b['cover']:.0f}%"))
        table('Recorded people (COMFI), LiDAR simulated', ['Recording', 'Phone', 'Length', 'n', 'RMS', 'RMS change', 'In range'], body)
    d = sets['Ordinary']                                             # without a depth map nothing may change
    blind = d | {h: d[h] | dict(rulers=np.full_like(d[h]['rulers'], np.nan)) for h in LEVELS}
    H, _ = height(blind, typed_N, LEVELS[0], ruler_fit(N, typed_N, np.ones(len(N['h']), bool), *WAYS['ruler, hedged']))
    assert (H == typed_N).all()
    print('\nWithout a depth map the height, and so every answer, is exactly the one typed.')


if __name__ == '__main__': main(*sys.argv[1:])
