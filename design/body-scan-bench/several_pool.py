"""What pooling separate visits gives, for the app's own estimator. See SEVERAL.md.

raw error of a visit = its error with true joints, posed with the given habit (several_habit.py)
                     + what Vision added on that same visit's photos (several_draw.py).
The pooled value is the mean of the raw saved lengths, pulled toward the height average once. Its saved error is
e(n)^2 = P^2 + (today^2 - P^2)/n, where P is what never averages out.
usage: python3 several_pool.py <folder> natural|noisy|ordinary|grid
<folder> holds the photos read by Vision (visits, noisy or grid) and habit-<mix>-0, -0.3 and -0.6. noisy: other natural people, with image noise. ordinary: both of those together.
"""
import sys
from pathlib import Path

import numpy as np

from several_visits import AVERAGE, NAMES, TODAY, parts, readings, table, used

NEVER = dict(armSpan=.016, hipToAnkle=.008)                        # P as a share of height
COUNTS = (1, 2, 3, 5, 10)
# habit: share of each pose angle's variance that is the person's own. same: same clothes, room and phone spot every visit.
SETTINGS = {'none (bench)': ('0', False), 'ordinary': ('0.3', False), 'pessimistic': ('0.6', True),
            'more habit, varied clothes': ('0.6', False), 'bench, same clothes': ('0', True)}
LABELS = [('female', 'male'), ('140–155', '156–184', '185–205'), ('short span', 'middle span', 'long span'),
          ('short leg', 'middle leg', 'long leg'), ('BMI 18–21', 'BMI 22–29', 'BMI 30–39', 'BMI 45–49')]


def load(root, mix):
    photos = root/dict(natural='visits').get(mix, mix)
    vision, still = readings(photos), readings(photos, True)
    habits = {h: readings(root/f'habit-{mix}-{h}', perfect=True, photos=False) for h in ('0', '0.3', '0.6')}
    return vision, still, habits


def order(found, people):
    names, truth, height, e = found
    i = [names.index(p) for p in people]
    return truth[i], height[i], e[i]


def raws(data, key):
    """Raw error of each two-stand visit for each setting: people by ten visits."""
    vision, still, habits = data
    people, truth, height, seen = table(*vision, key)
    added = seen[..., 2] - order(table(*still, key), people)[2][..., 2]
    first = 1 if np.isnan(seen[:, 0, 2]).all() else 0              # grid visits are numbered from 1
    added = added[:, first:]
    out = {}
    for name, (habit, same) in SETTINGS.items():
        own = order(table(*habits[habit], key), people)[2][:, first:, 2]
        k = added.shape[1]
        extra = np.repeat(added[:, :1], own.shape[1], 1) if same else added[:, np.arange(own.shape[1]) % k]
        out[name] = own + extra
    return people, truth, height, out


def pooled(key, truth, height, raw, n):
    """Errors and coverage of the value used, for every run of n visits in a row. Visits without a result are skipped."""
    total = raw.shape[1]
    e, inside, width = [], [], []
    for start in range(0, total, 1 if n == 1 else max(1, total//5)):
        take = raw[:, [(start + k) % total for k in range(n)]]
        count = np.isfinite(take).sum(1)
        mean = np.where(count, np.nansum(take, 1)/np.maximum(count, 1), np.nan)
        today, never = TODAY[key]*height, NEVER[key]*height
        error = np.sqrt(never**2 + (today**2 - never**2)/np.maximum(count, 1))
        value, half = used(key, height, np.round(truth + mean, 1), np.round(error, 1))
        e.append(value - truth)
        inside.append(np.where(np.isfinite(mean), abs(value - truth) <= half, np.nan))
        width.append(half)
    return np.array(e).T, np.array(inside).T, np.array(width).T


def change(a, b, blocks, draws=2000):
    """Change in RMS of people both can read, with a paired 95% interval over people or whole scenes."""
    a, b = np.nanmean(a**2, 1), np.nanmean(b**2, 1)
    use = np.isfinite(a) & np.isfinite(b)
    names, index = np.unique(np.asarray(blocks)[use], return_inverse=True)
    sums = np.stack([np.bincount(index, v) for v in (a[use], b[use], np.ones(use.sum()))], 1)
    pick = np.random.default_rng(3).integers(len(names), size=(draws, len(names)))
    gain = lambda s: np.sqrt(s[..., 0]/s[..., 2]) - np.sqrt(s[..., 1]/s[..., 2])
    low, high = np.percentile(gain(sums[pick].sum(1)), [2.5, 97.5])
    return f'{gain(sums.sum(0)):+.2f} [{low:+.2f}, {high:+.2f}]'


def split(mix, scans, people, truth, height, key):
    """Groups for the harm check: the grid's own cells, or simple cuts of the natural people."""
    about = {s['person']: s for s in scans}
    if mix == 'grid':
        cells = np.array([about[p]['cell'] for p in people])
        return [(label, cells[:, a] == k) for a, labels in enumerate(LABELS) for k, label in enumerate(labels)]
    sex = np.array([about[p]['sex'] == 'female' for p in people])
    off = truth - AVERAGE[key][0]*height - AVERAGE[key][1]
    spread = AVERAGE[key][2]
    return [('female', sex), ('male', ~sex), ('shorter half', height <= np.median(height)), ('taller half', height > np.median(height)),
            ('well below average', off < -.5*spread), ('near average', abs(off) <= .5*spread), ('well above average', off > .5*spread)]


def main(root, mix):
    sets = [load(Path(root), m) for m in (('natural', 'noisy') if mix == 'ordinary' else (mix,))]
    scans = [s for vision, _, _ in sets for s in vision[0]]
    rms = lambda e: np.sqrt(np.nanmean(e**2))
    for key in AVERAGE:
        found = [raws(data, key) for data in sets]
        people, truth, height = (np.concatenate(v) for v in list(zip(*found))[:3])
        settings = {name: np.concatenate([f[3][name] for f in found]) for name in SETTINGS}
        about = {s['person']: s for s in scans}
        blocks = [about[p].get('scene', p) for p in people]
        alone = AVERAGE[key][0]*height + AVERAGE[key][1] - truth
        print(f'\n### {NAMES[key]}, {mix}: {len(people)} people. Height alone {rms(alone):.2f} cm\n')
        print('| Habit | Visits | No result | Raw bias | Raw RMS | Used bias | Used RMS | 90th percentile miss | Range holds | Half-width | Change from one visit |\n' + '|---'*11 + '|')
        for name, raw in settings.items():
            one = pooled(key, truth, height, raw, 1)[0]
            for n in COUNTS:
                e, inside, width = pooled(key, truth, height, raw, n)
                r = [np.nanmean(raw[:, [(s + k) % raw.shape[1] for k in range(n)]], 1) for s in range(raw.shape[1])]
                print(f'| {name} | {n} | {100*np.isnan(e).mean():.1f}% | {np.nanmean(r):+.2f} | {rms(np.array(r)):.2f} | {np.nanmean(e):+.2f} | {rms(e):.2f} | '
                      f'{np.nanpercentile(abs(e), 90):.2f} | {100*np.nanmean(inside):.0f}% | {width.mean():.1f} | {change(e, one, blocks) if n > 1 else ""} |')
        print('\n| Group | People | One visit | 3 visits, ordinary | 5 visits, ordinary | 5 visits, pessimistic | Range holds, 1 then 5 visits, ordinary |\n' + '|---'*7 + '|')
        for label, use in [('All', np.ones(len(people), bool))] + split(mix, scans, people, truth, height, key):
            row = [label, str(use.sum())]
            where = [b for b, u in zip(blocks, use) if u]
            got = {(s, n): pooled(key, truth[use], height[use], settings[s][use], n) for s in ('ordinary', 'pessimistic') for n in (1, 3, 5)}
            row.append(f"{rms(got['ordinary', 1][0]):.2f}")
            row += [change(got[s, n][0], got[s, 1][0], where) for s, n in (('ordinary', 3), ('ordinary', 5), ('pessimistic', 5))]
            row.append(' then '.join(f"{100*np.nanmean(got['ordinary', n][1]):.0f}%" for n in (1, 5)))
            print('| ' + ' | '.join(row) + ' |')


if __name__ == '__main__': main(*sys.argv[1:])
