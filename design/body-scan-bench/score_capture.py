"""Compares photos taken as asked with the same people's photos taken as today. See CAPTURE.md.

usage: python3 score_capture.py <output of draw_capture.py> [--types <work>/types-dev] [--ask NAME] [--base NAME] [--if-weak] [--single | --why]
The folder holds scans-*.jsonl and seen-*.jsonl. --types adds the grid's existing photos as the controls. --single scores every
photo as its own visit; otherwise the two stands of one person are one visit, as in the app. --why counts what stopped each photo.
--base names the photos to compare with, when they are not today's. People marked as unchanged count as the same photo twice.
--if-weak keeps a first photo unless a needed point was missing or weak, and only then takes the one asked for.
"""
import argparse, json, subprocess, tempfile
from collections import defaultdict
from pathlib import Path
import numpy as np
from score import HERE, rows, truth
from type_grid import SETS_TYPES


def load(folder, types, single):
    """Visits by (ask, person, tone[, stand]) and every reading by photo."""
    scans, seen = rows(folder, 'scans-'), {r['id']: r for r in rows(folder, 'seen-')}
    if types:
        for kind, tones in (('primary', {'control': 4}), ('repeats', {f'tone{i}': i for i in range(1, 8)} | {'near': 4, 'far': 4})):
            for s in rows(types/kind, 'scans-'):
                if s['condition'] in tones:
                    ask = s['condition'] if s['condition'] in ('near', 'far') else 'today'
                    for p in s['photos']: scans.append(dict(s, photos=[p], ask=ask, tone=tones[s['condition']], stand=p['stand'], set='grid'))
            seen.update({r['id']: r for r in rows(types/kind, 'seen-')})
    visits = {}
    for s in scans:
        key = (s['ask'], s['person'], s['tone'], *([s['stand']] if single else []))
        if key in visits: visits[key]['photos'] += s['photos']
        else: visits[key] = dict(s, scan='|'.join(map(str, key)), photos=list(s['photos']))
    return visits, seen


def estimates(visits, seen):
    with tempfile.TemporaryDirectory() as tmp:
        used = {p['id'] for v in visits.values() for p in v['photos']}
        for name, lines in (('scans-0', visits.values()), ('seen-0', [r for i, r in seen.items() if i in used])):
            (Path(tmp)/f'{name}.jsonl').write_text('\n'.join(map(json.dumps, lines)))
        subprocess.run(['node', '--no-warnings', HERE/'estimate.mjs', tmp, tmp+'/out', '--rescue'], check=True)
        found = {r['scan']: r for r in map(json.loads, Path(tmp+'/out').read_text().splitlines())}
    return {key: found[v['scan']] for key, v in visits.items()}


def outcome(visit, result):
    """Arm miss, leg miss, arm in range, leg in range. NaN when not measured."""
    out = []
    for k in ('armSpan', 'hipToAnkle'):
        u, t = result['used'].get(k), truth(visit)[k]
        out += [u['cm']-t, float(u['low'] <= t <= u['high'])] if u else [np.nan, np.nan]
    return out


def paired(new, old, block, weight=1., draws=4000):
    """Changes in RMS (people measured both times) and in no-result rate (everyone), with 95% intervals over blocks."""
    _, at = np.unique(block, return_inverse=True)
    both = np.isfinite(new) & np.isfinite(old)
    sums = np.stack([np.bincount(at, x*weight) for x in (np.where(both, new, 0)**2, np.where(both, old, 0)**2, both*1., np.isnan(new)*1., np.isnan(old)*1., np.ones(len(new)))], 1)
    pick = np.random.default_rng(183794).integers(len(sums), size=(draws, len(sums)))
    a, b, n, x, y, m = np.vstack([sums.sum(0), sums[pick].sum(1)]).T
    with np.errstate(all='ignore'): change = np.sqrt(a/n) - np.sqrt(b/n)
    show = lambda v, unit='': f'{v[0]:+.2f} [{np.nanpercentile(v[1:], 2.5):+.2f}, {np.nanpercentile(v[1:], 97.5):+.2f}]' + unit
    return show(change), show(100*(x-y)/m)


def line(label, old, new, block, key, w):
    a, b = old[:, key], new[:, key]
    mean = lambda e: np.average(e[np.isfinite(e)], weights=w[np.isfinite(e)])
    def rms(e):
        if not np.isfinite(e).any(): return '—'
        order = np.argsort(abs(e)); order = order[np.isfinite(e[order])]; share = np.cumsum(w[order])/w[order].sum()
        return f'{mean(e):+.2f} / {np.sqrt(mean(e**2)):.2f} / {abs(e[order][min(np.searchsorted(share, .9), len(order)-1)]):.2f}'
    cover = lambda e: f'{100*mean(e):.0f}' if np.isfinite(e).any() else '—'
    change, refused = paired(b, a, block, w)
    return f'| {label} | {len(a)} | {w[np.isnan(a)].sum():.0f} → {w[np.isnan(b)].sum():.0f} of {w.sum():.0f} | {refused} | {rms(a)} | {rms(b)} | {change} | {cover(old[:, key+1])} → {cover(new[:, key+1])} |'


def groups(v):
    """Every group a visit belongs to."""
    h, arm, leg = v['heightCm'], v['spanCm'], truth(v)['hipToAnkle']
    a, l = arm - (1.118*h - 15.55), leg - (.4705*h + 1.13)
    yield 'All'
    yield v['sex']
    yield 'height ≤155' if h <= 155 else 'height ≥185' if h >= 185 else 'height 155–185'
    yield 'short span' if a <= -7 else 'long span' if a >= 7 else 'middle span'
    yield 'short leg' if l <= -3.5 else 'long leg' if l >= 3.5 else 'middle leg'
    if v.get('bmi'): yield 'BMI 30+' if v['bmi'] >= 29.5 else 'BMI under 30'
    yield f'tone {v["tone"]}'
    yield 'tones 1–4' if v['tone'] < 5 else 'tones 5–7'


def weak_points(photo, seen):
    """Points under the estimator's 0.40 in the reading the app would use, left and right together."""
    row, names = seen[photo['id']], photo['truth']
    score = lambda r, n: (r or {}).get('joints', {}).get(n, [0, 0, 0])[2]
    weakest = lambda r: min(score(r, n) for n in names)
    plain, lift = row.get('crop') or row['whole'], row.get('lift')
    found = lift if weakest(plain) < .4 and weakest(lift) > weakest(plain) else plain
    return {n.replace('left', '').replace('right', '').lower() for n in names if score(found, n) < .4}


def why(visits, seen, results):
    """Photos refused, by ask, skin tone and drawn hair."""
    print('| Ask | Set | Tone | Hair | Photos | No nose | Other weak point | Arms | Other |\n|---|---|---|---|---|---|---|---|---|')
    table = defaultdict(lambda: np.zeros(5, int))
    for key, v in visits.items():
        reason, weak = results[key].get('reason'), weak_points(v['photos'][0], seen)
        column = (0 if reason is None else 1 if 'nose' in weak else 2 if weak else 3 if reason == 'arms_position' else 4)
        for tone in (v['tone'], 'all'):
            for hair in ('light' if v['wear']['hair'] > 1 else 'dark', 'any'):
                table[v['ask'], v['set'], str(tone), hair] += np.eye(5, dtype=int)[0] + (np.eye(5, dtype=int)[column] if column else 0)
    for key in sorted(table): print('| ' + ' | '.join([*key, *map(str, table[key])]) + ' |')


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('folder', type=Path); p.add_argument('--types', type=Path); p.add_argument('--ask'); p.add_argument('--base', default='today'); p.add_argument('--single', action='store_true'); p.add_argument('--if-weak', action='store_true'); p.add_argument('--why', action='store_true')
    args = p.parse_args()
    visits, seen = load(args.folder, args.types, args.single or args.why)
    if args.if_weak:
        for key, v in visits.items():
            first = visits.get((args.base, *key[1:]))
            if key[0] == args.ask and first:
                by_stand = {p['stand']: p for p in v['photos']}
                v['photos'] = [by_stand.get(p['stand'], p) if weak_points(p, seen) else p for p in first['photos']]
    results = estimates(visits, seen)
    if args.why: return why(visits, seen, results)
    for name in [args.ask] if args.ask else sorted({k[0] for k in visits} - {args.base}):
        for kind in ('natural', 'grid'):
            pairs = [((args.base, *k[1:]), k) for k, v in visits.items() if k[0] == name and v['set'] == kind and (args.base, *k[1:]) in visits]
            pairs += [(k, k) for k, v in visits.items() if pairs and k[0] == args.base and v['set'] == kind and v.get('unchanged')]
            # A half-drawn visit must not meet a whole one.
            pairs = [(a, b) for a, b in pairs if len(visits[a]['photos']) == len(visits[b]['photos'])]
            if not pairs: continue
            old, new = (np.array([outcome(visits[p[i]], results[p[i]]) for p in pairs]) for i in (0, 1))
            members = defaultdict(list)
            for i, (a, _) in enumerate(pairs):
                for g in groups(visits[a]): members[g].append(i)
            block = np.array([str(visits[a].get('scene', visits[a]['person'])) for a, _ in pairs])
            w = np.array([visits[a].get('weight', 1.) for a, _ in pairs])
            for key, label in ((0, 'Arm span'), (2, 'Hip to ankle')):
                print(f'\n### {name}, {kind}: {label}\n\n| Group | Visits | No result | Change, points | Today: bias / RMS / p90 | Asked: bias / RMS / p90 | RMS change | In range % |\n|---|---|---|---|---|---|---|---|')
                for g in sorted(members, key=lambda g: (g != 'All', g)):
                    i = np.array(members[g]); print(line(g, old[i], new[i], block[i], key, w[i]))
                saved = np.isnan(old[:, key]) & np.isfinite(new[:, key])
                lost = np.isfinite(old[:, key]) & np.isnan(new[:, key])
                rest = np.isfinite(old[:, key]) & np.isfinite(new[:, key])
                r = lambda m: f'{m.sum()} (RMS {np.sqrt(np.mean(new[m, key]**2)):.2f}, in range {100*np.mean(new[m, key+1]):.0f}%)' if m.any() else '0'
                print(f'\nRescued {r(saved)}; measured both times {r(rest)}; lost {lost.sum()}.')


if __name__ == '__main__': main()
