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


def readings(folder, perfect=False):
    """Every visit, read as one stand (each stand) and as two stands, by the app's own estimator."""
    scans, seen = rows(folder, 'scans'), rows(folder, 'seen')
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
            print(f'| {label} | {len(e)} | {100*np.isnan(e[..., 2]).mean():.1f}% | {parts(e)[3]:+.2f} | '
                  + ' | '.join(f'{b:.2f} [{l:.2f}, {h:.2f}]' for b, l, h in zip(base, low, high)) + f' | {one:.2f} | {two:.2f} |')


if __name__ == '__main__': main(sys.argv[1:])
