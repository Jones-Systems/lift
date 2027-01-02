"""What sitting height, measured by the person, adds to hip to ankle. See ANCHOR.md.

usage: python3 -B anchor_sitting.py <work> <natural sets folder> <nhanes folder> [--real <real-work>]
Height minus sitting height is one of the five marks that set the bench's own hip, so a check by sitting height could look
good by agreeing with itself. Every verdict therefore leaves that mark out of the truth; the circular answer is only shown.
"""
import argparse, json
from pathlib import Path
from tempfile import TemporaryDirectory
import numpy as np
from anchor import (DRAWS, GRID, IDS, SPAN, SPREAD, STATED, WALL_HEIGHT, Z80, average, calibrate, columns, compare, donors, fuse, groups,
                    height_errors, interval, landmarks, louder, readings, real_people, resample, slips, table, today, widened)

# Centre, spread, share of 10 cm slips. Good: hard level seat, back to a wall, sitting tall. Bad: slumped, or the seat sinks.
SITTING = dict(good=(-.5, 1.5, 0), bad=(-3, 3.2, .05), worse=(-3, 5., .05))
OTHER = dict(good='central', bad='pessimistic', worse='pessimistic')
STATED_SITTING = 2.5
ONE = np.array([0, 1, 0])
NAMES = {'today': 'Today', 'wall': 'Height on a wall', 'sit': 'Sitting height', 'sit, wall': 'Sitting height and height on a wall',
         'span, wall': 'Height and arm span on a wall', 'all': 'All three', 'all, long span': 'All three, span marked long'}
WITHOUT = {'sit': 'today', 'sit, wall': 'wall', 'all': 'span, wall'}


def answers(d, typed, level, mark, seed=270103, error=None, stated=STATED_SITTING, gate=3.):
    """{name: (cm, half width of the 80% range)}. `d['sat']`, if there, is each person's real sitting height."""
    rng, h, raw, n = np.random.default_rng(seed), d['h'], d['raw'], d['rounds']
    shape, fixed = typed.shape, lambda x: (x[0], Z80*x[1])
    on_h, on_leg, plus, scatter = mark
    wall = h + slips(rng, shape, WALL_HEIGHT[OTHER[level]])
    span, far = (d['truth'][:, 0] + slips(rng, shape, SPAN[k]) for k in ((OTHER[level]), 'optimist'))
    sat = d['sat'] if 'sat' in d else on_h*h + on_leg*d['truth'][:, 1] + plus + rng.normal(0, scatter, shape)
    sit = (sat + slips(rng, shape, error or SITTING[level]), np.hypot(stated, scatter), np.array([on_h, 0, on_leg]), plus)
    arm = lambda x: (x, STATED['span'], ONE, 0)
    c, b, v = today(raw, wall, n)
    out = {'today': today(raw, typed, n)[:2], 'wall': (c, widened(b, v, wall, STATED['wall'])),
           'sit': fixed(fuse(raw, typed, n, STATED['typed'], sit, gate=gate)), 'sit, wall': fixed(fuse(raw, wall, n, STATED['wall'], sit, gate=gate))}
    if np.isfinite(d['truth'][:, 0]).any():
        out |= {'span, wall': fixed(fuse(raw, wall, n, STATED['wall'], arm(span))), 'all': fixed(fuse(raw, wall, n, STATED['wall'], [arm(span), sit]))}
        if level != 'good': out['all, long span'] = fixed(fuse(raw, wall, n, STATED['wall'], [arm(far), sit]))
    return out


def judge(good, bad, exact, name, length, pass_cover):
    """The rule written before the first check was scored, one line per clause that fails. Rows are `compare` output."""
    fails = []
    for how, rows in (('good', good), ('bad', bad), ('exact height', exact)):
        mine = {r['group']: r for r in rows if r['name'] == name and r['length'] == length}
        all_ = mine['All']
        if how != 'exact height':
            best = min(r['change'] for g, r in mine.items() if g in ('short leg', 'long leg', 'short span', 'long span'))
            if not (all_['hi'] < 0 and (all_['change'] <= -.3 or best <= -.5)): fails.append(f"{how}: gain {all_['change']:+.2f}")
            if pass_cover and not 75 <= all_['cover'] <= 88: fails.append(f"{how}: range holds {all_['cover']:.0f}%")
            fell = [g for g, r in mine.items() if r['cover'] - r['cover0'] < -2*np.sqrt(max(r['cover0']*(100 - r['cover0']), 1)/r['n'])]
            if fell: fails.append(f'{how}: range falls for {", ".join(fell)}')
        worse = [g for g, r in mine.items() if r['lo'] > 0]
        if worse: fails.append(f'{how}: worse for {", ".join(worse)}')
    return '; '.join(fails) or 'meets it'


def fitted(d, typed, wall, mark, sd):
    """A cross-check that shares no formula with `fuse`: RMS of the best straight-line fit, tested on people left out of it."""
    rng, on = np.random.default_rng(9), np.isfinite(d['raw'][:, 1])
    sat = (d['sat'] if 'sat' in d else mark[0]*d['h'] + mark[1]*d['truth'][:, 1] + mark[2] + rng.normal(0, mark[3], typed.shape)) + rng.normal(0, sd, typed.shape)
    fold, out = np.unique([p['person'] for p in d['rows']], return_inverse=True)[1][on] % 5, []
    for height in (typed, wall):
        for extra in ([], [sat]):
            X = np.stack([height, height*d['raw'][:, 1], *extra, np.ones(typed.shape)], -1)[:, on]
            y, miss = np.broadcast_to(d['truth'][on, 1], X.shape[:2]), np.empty(X.shape[:2])
            for f in range(5):
                a, b = X[:, fold != f].reshape(-1, X.shape[-1]), y[:, fold != f].ravel()
                miss[:, fold == f] = X[:, fold == f] @ np.linalg.lstsq(a, b, rcond=None)[0] - y[:, fold == f]
            out.append(np.sqrt((miss**2).mean()))
    return out


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    for name in ('work', 'natural', 'nhanes'): parser.add_argument(name, type=Path)
    parser.add_argument('--real', type=Path)
    args = parser.parse_args()
    marks, t = landmarks(args.work/'data'), height_errors(args.nhanes)
    left_out = marks['sitting height']
    with TemporaryDirectory() as scratch:
        sets = {}
        for name, folder in (('Ordinary', args.natural), ('Stress grid', args.work/'types-dev/primary')):
            (tmp := Path(scratch)/name).mkdir()
            sets[name] = columns(readings(folder, tmp))
        if args.real: sets |= real_people(args.real, Path(scratch))
    # Ordinary people's real sitting heights, first against a leg set without that mark, then against the leg as drawn.
    d = sets['Ordinary']
    who = {k[0][0] + k[1]: v for k, v in marks['sat'].items()}
    sat, moved = np.array([who[p['person']] for p in d['rows']]).T
    leg = np.c_[np.zeros(len(moved)), moved]
    own = d | dict(sat=sat, raw=d['raw'] + leg/d['h'][:, None], truth=d['truth'] + leg)
    circular = d | dict(sat=sat)
    def relation(x):
        X = np.c_[x['h'], x['truth'][:, 1], np.ones(len(sat))]
        c = np.linalg.lstsq(X, sat, rcond=None)[0]
        return *c, float(np.std(sat - X @ c))
    print('Sitting height = a height + b leg + c, and scatter. Mark left out, 733 development people:', np.round(left_out, 3).tolist(),
          '; these people, left out:', np.round(relation(own), 3).tolist(), '; mark left in:', np.round(relation(circular), 3).tolist(),
          f'; leg moves by SD {moved.std():.2f} when the mark is left out; sitting height SD {sat.std():.2f}')
    cases = {'Ordinary': (d, left_out), 'Ordinary, real sitting height': (own, left_out), 'Stress grid': (sets['Stress grid'], left_out),
             'Circular: mark left in': (circular, relation(circular))} | {k: (v, left_out) for k, v in sets.items() if k.startswith('real')}

    runs = {}
    for name, (x, mark) in cases.items():
        counts = resample(x)
        typed = x['h'] + donors(t, x['h'], x['sex'], np.random.default_rng(5))
        exact = np.broadcast_to(x['h'], typed.shape)
        for factor in (1, 1.5):
            y = x if factor == 1 else louder(x, factor)
            for how, height, level in (('good', typed, 'good'), ('bad', typed, 'bad'), ('worse', typed, 'worse'), ('exact', exact, 'good')):
                a = answers(y, height, level, mark)
                runs[name, factor, how] = y, a, compare(y, a, counts), {k: compare(y, {v: a[v], k: a[k]}, counts, v) for k, v in WITHOUT.items() if k in a and v != 'today'}
    pick = lambda rows, n, length='hipToAnkle', group='All': next((r for r in rows if (r['length'], r['name'], r['group']) == (length, n, group)), None)

    for factor in (1, 1.5):
        body = []
        for name in cases:
            good, bad, worst, exact = (runs[name, factor, k] for k in ('good', 'bad', 'worse', 'exact'))
            r = pick(good[2], 'today')
            body.append((name, 'Today', f"{r['rms']:.2f}, {r['cover']:.0f}%") + ('',)*6)
            for n in list(NAMES)[1:-1]:
                if not pick(good[2], n): continue
                g, b = pick(good[2], n), pick(bad[2], n)
                extra = [interval(pick(k[3][n], n)) if n in k[3] else '' for k in (good, bad)]
                body.append((name, NAMES[n], f"{g['rms']:.2f}, {g['cover']:.0f}% / {b['rms']:.2f}, {b['cover']:.0f}%", interval(g), interval(b), interval(pick(worst[2], n)), interval(pick(exact[2], n)), *extra))
        table(f'Hip to ankle, scan error ×{factor}', ['People', 'With', 'RMS, in range: good / bad', 'Change, done well', 'Change, done badly', 'Badly, SD 5', 'If typed height was exact', 'Gain over the same checks without sitting height, well', 'Same, badly'], body)
    body = []
    for name in list(cases)[:3]:
        for factor in (1, 1.5):
            for n in ('sit', 'sit, wall', 'all'):
                for length in ('hipToAnkle', 'armSpan') if n == 'all' else ('hipToAnkle',):
                    body.append((name, f'×{factor}', NAMES[n], 'leg' if length == 'hipToAnkle' else 'arm', judge(*(runs[name, factor, k][2] for k in ('good', 'bad', 'exact')), n, length, name != 'Stress grid')))
    table('The rule, clause by clause', ['People', 'Scan error', 'With', 'Length', 'What fails'], body)

    for factor in (1, 1.5):
        body = []
        for name in list(cases)[:3]:
            for group in GRID[3]:
                for n in ('today', 'wall', 'sit', 'sit, wall', 'all'):
                    g, b = (pick(runs[name, factor, k][2], n, group=group) for k in ('good', 'bad'))
                    body.append((name, group, g['n'], NAMES[n], f"{g['bias']:+.2f} / {b['bias']:+.2f}", f"{g['rms']:.2f} / {b['rms']:.2f}", f"{g['p90']:.1f} / {b['p90']:.1f}", f"{g['cover']:.0f} / {b['cover']:.0f}%", *(('', '') if n == 'today' else (interval(g), interval(b)))))
        table(f'Hip to ankle by build, well / badly, scan error ×{factor}', ['People', 'Build', 'n', 'With', 'Bias', 'RMS', '90th percentile', 'In range', 'Change, well', 'Change, badly'], body)

    body = []
    for name in list(cases)[:3]:
        for n in ('today', 'wall', 'span, wall', 'all', 'all, long span'):
            g, b = (pick(runs[name, 1, k][2], n, 'armSpan') for k in ('good', 'bad'))
            if b: body.append((name, NAMES[n], f"{g['rms']:.2f}, {g['cover']:.0f}%" if g else '—', f"{b['rms']:.2f}, {b['cover']:.0f}%", interval(g), interval(b), interval(pick(runs[name, 1, 'bad'][2], n))))
    table('Arm span with the combined checks', ['People', 'With', 'Well', 'Badly', 'Arm change, well', 'Arm change, badly', 'Leg change, badly'], body)

    body = []
    for how in ('good', 'bad'):
        for n in ('today', 'wall', 'sit', 'sit, wall', 'all'):
            y, a = runs['Ordinary', 1, how][:2]
            g, stress = runs['Stress grid', 1, how][:2]
            person = np.array([p['person'] for p in y['rows']])
            cm, half = (v[..., 1] for v in a[n])
            fit = {s: calibrate(cm, half, y['truth'][:, 1], person, s) for s in (.8, .95)}
            line = [NAMES[n], how, *(f'±{fit[s][1]:.1f} ({fit[s][2]:.0f}%)' for s in fit)]
            for dd, aa in ((y, a), (g, stress)):
                for group in GRID[3][::2]:
                    ratio = (np.abs(aa[n][0][..., 1] - dd['truth'][:, 1])/aa[n][1][..., 1])[:, groups(dd)[group]]
                    line.append(' / '.join(f'{100*(ratio[np.isfinite(ratio)] <= fit[s][0]).mean():.0f}' for s in fit))
            typed = y['h'] + donors(t, y['h'], y['sex'], np.random.default_rng(5))
            away = cm - average(y['h'] if 'wall' in n or n == 'all' else typed)[..., 1]
            true, ok, speaks = (y['truth'] - average(y['h']))[:, 1], np.isfinite(cm), np.abs(away) > half
            body.append(line + [f'±{half[ok].mean():.1f}', f'{100*(np.sign(away) == np.sign(true))[ok].mean():.0f}%', f'{100*speaks[ok].mean():.0f}%', f'{100*(np.sign(away) == np.sign(true))[ok & speaks].mean():.0f}%'])
    table(f'Ranges set on ordinary people (80% / 95%), and what they can say. Average alone ±{Z80*SPREAD[1]:.1f}', ['With', 'Done', '80% range', '95% range', 'Ordinary, short leg', 'Ordinary, long leg', 'Grid, short leg', 'Grid, long leg', 'Own half width', 'Right side of average', 'Range leaves the average out', 'Right when it does'], body)

    body = []
    for name in list(cases)[:3]:
        x, mark = cases[name]
        typed, counts = x['h'] + donors(t, x['h'], x['sex'], np.random.default_rng(5)), resample(x)
        for shift, sd in ((0, .5), (0, 1), (0, 2), (0, 3), (0, 4), (0, 5), (-1, 2), (-2, 2), (-3, 2), (-4, 2)):
            a = answers(x, typed, 'good', mark, error=(shift, sd, 0), stated=max(.5, sd))
            rows = compare(x, {k: a[k] for k in ('today', 'sit', 'sit, wall')}, counts)
            line = [name, shift, sd]
            for n in ('sit', 'sit, wall'):
                line += [f"{r['rms']:.2f} ({interval(r)}), {r['cover']:.0f}%" for r in (pick(rows, n, group=k) for k in ('All', 'short leg'))]
            body.append(line)
    table('How well must someone measure it? The app knows the spread but not the bias; wall height done well', ['People', 'Bias', 'SD', 'Sitting height: all', 'Sitting height: short leg', 'With wall height: all', 'With wall height: short leg'], body)

    body = []
    for name in list(cases)[:3]:
        x, mark = cases[name]
        typed = x['h'] + donors(t, x['h'], x['sex'], np.random.default_rng(5))
        wall = x['h'] + slips(np.random.default_rng(6), typed.shape, WALL_HEIGHT['central'])
        for sd in (.5, 1.5, 3.2): body.append((name, sd, *(f'{v:.2f}' for v in fitted(x, typed, wall, mark, sd))))
    table('Cross-check: RMS of a straight-line fit, tested on people left out', ['People', 'SD of sitting height', 'Typed height', 'Typed and sitting height', 'Wall height', 'Wall and sitting height'], body)


if __name__ == '__main__': main()
