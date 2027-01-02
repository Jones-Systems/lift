"""Real people: how much of the error comes back in another recording, or from another camera? COMFI, 17 people. See SEVERAL.md.

usage: python3 several_real.py <work folder prepared by run.sh --real>
Both recordings are from one session in the same clothes, so this can show what repeats within a visit, not between visits.
"""
import json, subprocess, sys, tempfile
from pathlib import Path

import numpy as np

from real import chain, mocap
from several_visits import HERE, rows


def raw(folder, keep):
    """Raw saved lengths per person from the frames whose id passes `keep`."""
    with tempfile.TemporaryDirectory() as tmp:
        tmp = Path(tmp)
        scans = [dict(s, photos=[p for p in s['photos'] if keep(p['id'])]) for s in rows(folder, 'scans')]
        (tmp/'scans-0.jsonl').write_text(''.join(json.dumps(s) + '\n' for s in scans if s['photos']))
        (tmp/'seen-0.jsonl').write_text(''.join(json.dumps(r) + '\n' for r in rows(folder, 'seen')))
        subprocess.run(['node', '--no-warnings', HERE/'estimate.mjs', tmp, tmp/'out'], check=True)
        return {r['scan']: {k: v['cm'] for k, v in r.get('lengths', {}).items() if isinstance(v, dict) and 'cm' in v}
                for r in map(json.loads, (tmp/'out').read_text().splitlines())}


def split(title, a, b, truth):
    """Error that differs between two readings, and error that both share."""
    who = [p for p in truth if p in a and p in b]
    e = np.array([[a[p] - truth[p], b[p] - truth[p]] for p in who])
    e = e - e.mean(0)
    def parts(e): return np.sqrt(max(0, np.mean((e[:, 0] - e[:, 1])**2)/2)), np.sqrt(max(0, np.mean(e[:, 0]*e[:, 1])))
    draws = np.array([parts(e[i] - e[i].mean(0)) for i in np.random.default_rng(4).integers(len(e), size=(2000, len(e)))])
    low, high = np.percentile(draws, [2.5, 97.5], axis=0)
    print(f'| {title} | {len(e)} | ' + ' | '.join(f'{v:.2f} [{l:.2f}, {h:.2f}]' for v, l, h in zip(parts(e), low, high)) + ' |')


def main(work):
    work = Path(work)
    truth = {s['scan']: 100*chain({n: np.nanmedian(v, 0) for n, v in mocap(work/'data/comfi', s['scan'], 'Static').items()})['leg']
             for s in rows(work/'real-still', 'scans')}
    span = {s['scan']: s['spanCm'] for s in rows(work/'real-arms-out', 'scans')}
    got = {(f, c): raw(work/f'real-{f}', lambda i: c is None or i.split('-')[2] == c) for f in ('still', 'arms-out') for c in (None, '0', '2')}
    of = lambda key, name: {p: v[name] for p, v in got[key].items() if name in v}
    print('| Two readings of the same person | People | Error that changes, SD | Error that repeats, SD |\n|---|---|---|---|')
    split('Hip to ankle: standing still, then arms out', of(('still', None), 'hipToAnkle'), of(('arms-out', None), 'hipToAnkle'), truth)
    split('Hip to ankle: two cameras, standing still', of(('still', '0'), 'hipToAnkle'), of(('still', '2'), 'hipToAnkle'), truth)
    split('Arm span: two cameras, arms out', of(('arms-out', '0'), 'armSpan'), of(('arms-out', '2'), 'armSpan'), span)


if __name__ == '__main__': main(sys.argv[1])
