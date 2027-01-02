"""Fits one skeleton to all of a person's still stands together and compares it with the app. Vision's own points. See SEVERAL.md.

Three comparisons: one visit as the app takes it, and, with --pool, every visit of a person in one fit.
One offset, as a share of height, is learnt on the natural people only, leaving each person out, and used for both mixes.
usage: python3 several_fit.py <grid folder> <natural folder> [more natural folders] [--pool]
"""
import sys

import numpy as np

from several_moves import FOLLOW, SPREAD, fit, look
from several_pool import LABELS
from several_sweep_score import app, points
from several_visits import AVERAGE, TODAY, rows, used

CHECK = (1., 1.)                                                    # cm of error that turns with the arm, and per frame. Fixed before scoring


def load(folder, mix):
    seen = {r['id']: r for r in rows(folder, 'seen')}
    return [dict(s, mix=mix, seen=[seen[p['id']] for p in s['photos']]) for s in rows(folder, 'scans')]


def joint(groups):
    """Arm span for each list of visits from one person, from every stand that Vision could read."""
    stands = [[(p, r) for s in g for p, r in zip(s['photos'], s['seen'])] for g in groups]
    most, n = max(map(len, stands)), len(groups)
    height = np.array([g[0]['heightCm'] for g in groups])
    xy, kept, far = np.zeros((n, most, 2, 3, 2)), np.zeros((n, most), bool), np.full((n, most), 240.)
    for i, pairs in enumerate(stands):
        for f, (photo, row) in enumerate(pairs):
            got = points(photo, row, height[i])
            if got: xy[i, f], far[i, f], kept[i, f] = *got, True
    takes, how, out = [('still', 1)]*most, FOLLOW['ordinary'], []
    for i in np.array_split(np.arange(n), max(1, n//150)):
        ends = look(None, height[:1], far[:1], takes, how, CHECK[0])[2]
        out.append(fit(xy[i], kept[i], height[i], far[i], takes, how, CHECK[0], ends, CHECK[1]))
    return np.where(kept.any(1), 1.118*height - 15.55 + np.concatenate(out), np.nan)


def rms(e): return np.sqrt(np.mean(e**2))


def change(a, b, block, draws=2000):
    """RMS of a minus RMS of b with a paired 95% interval over people, or whole scenes on the grid."""
    index = np.unique(block, return_inverse=True)[1]
    sums = np.stack([np.bincount(index, v) for v in (a**2, b**2, np.ones(len(a)))], 1)
    pick = np.random.default_rng(3).integers(len(sums), size=(draws, len(sums)))
    gain = lambda s: np.sqrt(s[..., 0]/s[..., 2]) - np.sqrt(s[..., 1]/s[..., 2])
    low, high = np.percentile(gain(sums[pick].sum(1)), [2.5, 97.5])
    return f'{gain(sums.sum(0)):+.2f} [{low:+.2f}, {high:+.2f}]'


def report(title, visits, today, new, height, span):
    """Same people, same photos. Offset from the natural people who are not being scored."""
    natural = np.array([v['mix'] == 'natural' for v in visits])
    person = np.array([v['person'] for v in visits])
    block = np.array([str(v.get('scene', v['person'])) for v in visits])
    ok = np.isfinite(today) & np.isfinite(new)
    share = (new - span)/height
    offset = np.array([np.mean(share[ok & natural & (person != p)]) for p in person])
    new = new - offset*height
    a, b = new - span, today - span
    half = used('armSpan', height, span, TODAY['armSpan']*height)[1]
    print(f'\n{title}\n\n| Group | Readings | App bias | App RMS | Fit bias | Fit RMS | 90th percentile miss, app then fit | Fit against app | Today\'s range holds, app then fit |\n' + '|---'*9 + '|')
    for mix in ('natural', 'grid'):
        here = ok & (natural == (mix == 'natural'))
        if not here.any(): continue
        off = (span - AVERAGE['armSpan'][0]*height - AVERAGE['armSpan'][1])
        sex = np.array([v['sex'] == 'female' for v in visits])
        groups = [(f'**All {mix}**', here)]
        if mix == 'grid':
            cells = np.array([v.get('cell', [-1]*5) for v in visits])
            groups += [(label, here & (cells[:, c] == k)) for c, labels in enumerate(LABELS) for k, label in enumerate(labels)]
        else:
            tall = np.median(height[here])
            groups += [('female', here & sex), ('male', here & ~sex), ('shorter half', here & (height <= tall)), ('taller half', here & (height > tall)),
                       ('short span', here & (off < -SPREAD/2)), ('middle span', here & (abs(off) <= SPREAD/2)), ('long span', here & (off > SPREAD/2))]
        for label, w in groups:
            if w.sum() < 5: continue
            print(f'| {label} | {w.sum()} | {b[w].mean():+.2f} | {rms(b[w]):.2f} | {a[w].mean():+.2f} | {rms(a[w]):.2f} | {np.percentile(abs(b[w]), 90):.2f} then {np.percentile(abs(a[w]), 90):.2f} | '
                  f'{change(a[w], b[w], block[w])} | {100*np.mean(abs(b[w]) <= half[w]):.0f}% then {100*np.mean(abs(a[w]) <= half[w]):.0f}% |')


def main(grid, *natural):
    pool = '--pool' in natural
    visits = load(grid, 'grid') + [v for k, f in enumerate(f for f in natural if f != '--pool') for v in load(f, 'natural')]
    groups = [[v] for v in visits]
    if pool:
        people = {}
        for v in visits: people.setdefault((v['mix'], v['person']), []).append(v)
        groups = [g for g in people.values()]
        alone = app(visits, 2)
        index = {id(v): i for i, v in enumerate(visits)}
    first = [g[0] for g in groups]
    height, span = np.array([v['heightCm'] for v in first]), np.array([v['spanCm'] for v in first])
    if not pool:
        report('One visit', first, app(visits, 2), joint(groups), height, span)
        return
    # the app's side: mean of the raw visits with one pull, as several_pool.py does
    from several_pool import NEVER
    raw = app(visits, 2, raw=True)
    mean = np.array([np.nanmean([raw[index[id(v)]] for v in g]) for g in groups])
    count = np.array([np.isfinite([raw[index[id(v)]] for v in g]).sum() for g in groups])
    never, today = NEVER['armSpan']*height, TODAY['armSpan']*height
    pooled = used('armSpan', height, mean, np.sqrt(never**2 + (today**2 - never**2)/np.maximum(count, 1)))[0]
    report(f'All visits of a person ({max(map(len, groups))})', first, pooled, joint(groups), height, span)


if __name__ == '__main__': main(*sys.argv[1:])
