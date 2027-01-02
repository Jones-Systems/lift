"""Splits Body Scan's error into what changes between stands and visits and what a person keeps. See SEVERAL.md.

Works on raw saved lengths (before the pull toward the height average) from several_draw.py folders read by Vision.
usage: python3 several_visits.py <folder with scans-*.jsonl and seen-*.jsonl> [more folders]
"""
import json, subprocess, sys, tempfile
from pathlib import Path

import numpy as np

HERE = Path(__file__).resolve().parent
AVERAGE = dict(armSpan=(1.118, -15.55, 4.83), hipToAnkle=(.4705, 1.13, 2.33))
WIDEN = dict(armSpan=1, hipToAnkle=1.2)
TODAY = dict(armSpan=.026, hipToAnkle=.012)                         # saved error after two stands, as a share of height
NAMES = dict(armSpan='Arm span', hipToAnkle='Hip to ankle')


def rows(folder, kind): return [json.loads(l) for p in sorted(Path(folder).glob(kind + '-*.jsonl')) for l in p.read_text().splitlines()]


def framed(photo, w=1512, h=2016, share=.58, least=720):
    """The app's crop around nose and ankles, for a photo that was never drawn. Only true joints can be read in it."""
    at = {n: (x*w, y*h) for n, (x, y, _) in photo['truth'].items()}
    low, across = max(at['leftAnkle'][1], at['rightAnkle'][1]), [at[n][0] for n in ('nose', 'leftAnkle', 'rightAnkle')]
    side = max((low - at['nose'][1])/share, least)
    wide, tall = min(side, w), min(side, h)
    x = min(max((min(across) + max(across))/2 - wide/2, 0), w - wide)
    y = min(max((low + at['nose'][1])/2 - tall/2, 0), h - tall)
    return dict(id=photo['id'], photo=[w, h], crop=dict(box=[x, y, wide, tall], size=[round(wide), round(tall)], personCount=1, poseCount=1,
                personAligned=True, revision=1, joints={n: [0, 0, 1] for n in at}))


def readings(folder, perfect=False, photos=True):
    """Every visit, read as one stand (each stand) and as two stands, by the app's own estimator."""
    scans = rows(folder, 'scans')
    seen = rows(folder, 'seen') if photos else [framed(p) for s in scans for p in s['photos']]
    with tempfile.TemporaryDirectory() as tmp:
        tmp = Path(tmp)
        alone = [dict(s, scan=f"{s['scan']}:{i}", photos=[p]) for s in scans for i, p in enumerate(s['photos'])]
        (tmp/'scans-0.jsonl').write_text(''.join(json.dumps(s) + '\n' for s in scans + alone))
        (tmp/'seen-0.jsonl').write_text(''.join(json.dumps(s) + '\n' for s in seen))
        subprocess.run(['node', '--no-warnings', HERE/'estimate.mjs', tmp, tmp/'out', '--rescue', *(['--perfect'] if perfect else [])], check=True)
        out = {r['scan']: r for r in map(json.loads, (tmp/'out').read_text().splitlines())}
    return scans, out


def table(scans, out, key):
    """Raw error by person, visit and reading: stand 1, stand 2, both stands. NaN where the app gives nothing."""
    people = list(dict.fromkeys(s['person'] for s in scans))
    visits = max(s['visit'] for s in scans) + 1
    e = np.full((len(people), visits, 3), np.nan)
    truth, height = np.zeros(len(people)), np.zeros(len(people))
    for s in scans:
        i = people.index(s['person'])
        truth[i] = s['spanCm'] if key == 'armSpan' else s['lengths']['thigh'] + s['lengths']['shin']
        height[i] = s['heightCm']
        for k, name in enumerate((s['scan'] + ':0', s['scan'] + ':1', s['scan'])):
            got = out[name].get('lengths', {}).get(key)
            if got: e[i, s['visit'], k] = got['cm'] - truth[i]
    return people, truth, height, e


def parts(e):
    """Variance of one stand that changes between stands, between visits, and stays with the person; and the shared bias."""
    both = np.isfinite(e[..., :2]).all(-1)
    stand = np.mean((e[both][:, 0] - e[both][:, 1])**2)/2
    visit = np.where(both, e[..., :2].mean(-1), np.nan)
    v = visit[np.isfinite(visit).sum(1) >= 2]
    count = np.isfinite(v).sum(1)
    within = np.nansum((v - np.nanmean(v, 1, keepdims=True))**2)/(count - 1).sum()
    means = np.nanmean(v, 1)
    fixed = means.var(ddof=1) - within*np.mean(1/count)
    return stand, max(0, within - stand/2), max(0, fixed), means.mean()


def used(key, height, raw, error):
    """The app's usedLength with a given saved error in cm: value and half-width of the 80% range."""
    slope, plus, spread = AVERAGE[key]
    average, weight = slope*height + plus, spread**2/(spread**2 + error**2)
    return average + weight*(raw - average), 1.28*error*np.sqrt(weight)*WIDEN[key]


def reasons(sets, key):
    """What the same person's clothes and distance do to a visit's reading, in cm. Least squares within each person."""
    x, y, who = [], [], []
    for f, (scans, out) in enumerate(s[0] for s in sets):
        people, _, _, e = table(scans, out, key)
        for s in scans:
            r, w = e[people.index(s['person']), s['visit'], 2], s['wear']
            if np.isfinite(r):
                x.append([w['top'] == 'tshirt', w['bottom'] == 'leggings', w['bottom'] == 'loose', w['shoes'], s['distanceM']])
                y.append(r); who.append((f, s['person']))
    x, y = np.array(x, float), np.array(y)
    index = np.unique([f'{f} {p}' for f, p in who], return_inverse=True)[1]
    for k in range(index.max() + 1): x[index == k] -= x[index == k].mean(0); y[index == k] -= y[index == k].mean()
    found = np.linalg.lstsq(x, y, rcond=None)[0]
    left = y - x @ found
    error = 1.96*np.sqrt(np.diag(np.linalg.inv(x.T @ x))*(left @ left)/(len(y) - index.max() - 1 - x.shape[1]))
    print(f'\nExplains {100*(1 - left @ left/(y @ y)):.0f}% of the change between visits: ' + ', '.join(
        f'{n} {b:+.2f} ±{w:.2f}' for n, b, w in zip(('T-shirt', 'leggings', 'loose trousers', 'shoes', 'per m farther'), found, error)))


def main(folders):
    sets = [(readings(f), readings(f, True)) for f in folders]
    for key in AVERAGE:
        print(f'\n### {NAMES[key]}\n\n| Points | People | No result, visits | Bias | Stand SD | Visit SD | Person SD | One stand RMS | Two stands RMS |\n' + '|---'*9 + '|')
        for which, label in enumerate(('Vision', 'True joints')):
            e = np.concatenate([table(*s[which], key)[3] for s in sets])
            base = np.sqrt(parts(e)[:3])
            rng = np.random.default_rng(5)
            draws = np.array([np.sqrt(parts(e[rng.integers(len(e), size=len(e))])[:3]) for _ in range(500)])
            low, high = np.percentile(draws, [2.5, 97.5], axis=0)
            one, two = np.sqrt(np.nanmean(e[..., :2]**2)), np.sqrt(np.nanmean(e[..., 2]**2))
            offered = e[:, [s['visit'] for s in sets[0][which][0]][0]:]     # grid visits are numbered from 1
            print(f'| {label} | {len(e)} | {100*np.isnan(offered[..., 2]).mean():.1f}% | {parts(e)[3]:+.2f} | '
                  + ' | '.join(f'{b:.2f} [{l:.2f}, {h:.2f}]' for b, l, h in zip(base, low, high)) + f' | {one:.2f} | {two:.2f} |')
            if not which: stand, visit, person, bias = parts(e)
        raw = lambda visits, stands: np.sqrt(bias**2 + person + visit/visits + stand/visits/stands)
        blend = lambda r: r*AVERAGE[key][2]/np.hypot(r, AVERAGE[key][2])
        print('\nFrom those parts, raw error (and after the best pull) in cm for the same number of stands:\n\n| Stands in all | All in one visit | Two per visit |\n|---|---|---|')
        for total in (2, 4, 6, 10, 20):
            a, b = raw(1, total), raw(total/2, 2)
            print(f'| {total} | {a:.2f} ({blend(a):.2f}) | {b:.2f} ({blend(b):.2f}) |')
        reasons(sets, key)


if __name__ == '__main__': main(sys.argv[1:])
