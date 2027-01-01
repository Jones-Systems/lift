"""Compare a candidate bodyScan.ts to the pinned app on identical two-stand visits."""
import argparse
from collections import Counter, defaultdict
import hashlib
from itertools import combinations
import json
from pathlib import Path
import subprocess
from tempfile import TemporaryDirectory

import numpy as np

from draw_types import REPEATS, CHUNK
from score import HERE, LENGTHS, rows, truth
from type_grid import SETS_TYPES

BASE = '9edf8f4c2bf40d284d25c6d1ef2a50c210222e3d'
LABELS = [('female', 'male'), ('140–155', '156–184', '185–205'),
          ('short span', 'middle span', 'long span'), ('short leg', 'middle leg', 'long leg'),
          ('BMI 18–21', 'BMI 22–29', 'BMI 30–39', 'BMI 45–49')]


def visits(folder, expected):
    scans = rows(folder, 'scans-')
    photos = [p['id'] for s in scans for p in s['photos']]
    seen = [r['id'] for r in rows(folder, 'seen-')]
    if (len(scans) != expected or len(set(s['scan'] for s in scans)) != expected
            or len(set(photos)) != 2*expected or photos != seen
            or any([p['stand'] for p in s['photos']] != [1, 2] for s in scans)):
        raise ValueError(f'Incomplete or inconsistent two-stand set in {folder}')
    for s in scans:
        audit = s['audit']
        if not (audit['bones'] < .1 and abs(audit['span']) < .1 and abs(audit['stature']) < .1
                and max(map(abs, audit['breadth'])) < 1):
            raise ValueError('Mesh outside neutral fit tolerance')
    if folder.name == 'repeats':
        cohort = {s['person'] for s in scans}
        if len(cohort) != expected//len(REPEATS):
            raise ValueError('Repeat cohort changed between conditions')
        for label, members in groups(scans, 'repeats'):
            if len(members) != len(cohort) or {s['person'] for s in members} != cohort:
                raise ValueError(f'Missing or duplicate people for {label}')
    else:
        cells = Counter(tuple(s['cell']) for s in scans)
        if (len({s['person'] for s in scans}) != expected or len(cells) != 216
                or set(cells.values()) != {expected//216}):
            raise ValueError('Incomplete or duplicate grid members')
    return scans


def estimate(folder, source, mode, tmp):
    output = tmp/'estimates'
    args = ['node', '--no-warnings', HERE/'estimate.mjs', folder, output, '--source', source, '--rescue']
    if mode == 'depth':
        noise = np.random.default_rng(849832 if folder.parent.name == 'types-dev' else 893117)
        depth = {r['id']: {k: v + noise.normal(0, .02) for k, v in r['surface'].items()}
                 for r in rows(folder, 'seen-')}
        (tmp/'depth').write_text(json.dumps(depth))
        args += ['--depth', tmp/'depth']
    if mode == 'perfect':
        args += ['--perfect']
    subprocess.run(args, check=True)
    return {r['scan']: r for r in map(json.loads, output.read_text().splitlines())}


def errors(scans, results, key):
    out = []
    for s in scans:
        result = results[s['scan']]
        target = truth(s)[key]
        h = s['heightCm']
        average = 1.118*h - 15.55 if key == 'armSpan' else .4705*h + 1.13
        used = result['used'].get(key)
        if used:
            miss = used['cm'] - target
            if not np.isfinite([miss, used['low'], used['high']]).all():
                raise ValueError('Non-finite estimate')
            out.append((miss, average-target, used['low'] <= target <= used['high']))
        else:
            out.append((np.nan, average-target, np.nan))
    return np.asarray(out).T


def bootstrap(scene, a, b):
    """Paired change in RMS on common successes and refusal rate over everyone.
    Resample scenes intact to retain dependence from shared poses and rooms.
    """
    blocks, index = np.unique(scene, return_inverse=True)
    valid = np.isfinite(a) & np.isfinite(b)
    count = lambda x: np.bincount(index, weights=x)
    delta = np.isnan(a).astype(float) - np.isnan(b)
    terms = np.stack([count(np.where(valid, x*x, 0)) for x in (a, b)]
                     + [count(valid), count(delta), count(np.ones(len(a)))], axis=1)
    rng = np.random.default_rng(183794)
    samples = terms[rng.integers(len(blocks), size=(2000, len(blocks)))].sum(axis=1)
    x, y, n, d, m = np.vstack([terms.sum(axis=0), samples]).T
    change = (np.sqrt(x) - np.sqrt(y))/np.sqrt(np.where(n, n, np.nan))
    def interval(v):
        if not np.isfinite(v[0]):
            return '—'
        lo, hi = np.nanpercentile(v[1:], [2.5, 97.5])
        return f'{v[0]:+.3f} [{lo:+.3f}, {hi:+.3f}]'
    detectable = 2.80*np.nanstd(change[1:]) if valid.sum() > 1 else np.nan
    return interval(change), interval(100*d/m), int(valid.sum()), detectable


def rms(x):
    return np.sqrt(np.mean(x*x))


def report(label, scans, candidate, baseline, key):
    e, h, covered = errors(scans, candidate, key)
    b = errors(scans, baseline, key)[0]
    scene = [s['scene'] for s in scans]
    change, refusals, pairs, _ = bootstrap(scene, e, b)
    people = bootstrap(np.arange(len(e)), e, b)[0] if len(set(scene)) < len(e) else change
    vs_height = bootstrap(scene, e, h)[0]
    ok = np.isfinite(e)
    x = e[ok]
    if len(x):
        median, p90 = np.percentile(abs(x), [50, 90])
        stats = [f'{x.mean():+.2f}', f'{rms(x):.2f}', f'{median:.2f}', f'{p90:.2f}',
                 f'{100*covered[ok].mean():.1f}', f'{rms(h[ok]):.2f}']
    else:
        stats = ['—']*6
    # Keep full success metrics separate from the paired comparison if acceptance changes.
    values = [label, f'{len(x)}/{len(e)}', f'{100*(~ok).mean():.1f}', *stats, str(pairs), change, refusals, vs_height, people]
    return '| ' + ' | '.join(values) + ' |'


def groups(scans, mode):
    grouped = defaultdict(list)
    for s in scans:
        if mode == 'repeats':
            grouped[s['condition']].append(s)
        else:
            grouped['All'].append(s)
            for labels, k in zip(LABELS, s['cell']):
                grouped[labels[k]].append(s)
    order = REPEATS if mode == 'repeats' else ['All', *(v for labels in LABELS for v in labels)]
    return [(label, grouped[label]) for label in order]


def split_error(scans, observed, perfect, key):
    """Compare only visits where both estimators actually used the same two stands."""
    parts = []
    for s in scans:
        a, b = (run[s['scan']] for run in (observed, perfect))
        if any(key not in r['used'] or r['lengths']['rounds'] != 2 for r in (a, b)):
            continue
        raw, ideal = a['lengths'][key]['cm'], b['lengths'][key]['cm']
        parts.append((ideal - truth(s)[key], raw - ideal, a['used'][key]['cm'] - raw))
    if not parts:
        return '—'
    return f"{len(parts)} | " + ' | '.join(f'{x.mean():+.2f} ({rms(x):.2f})' for x in np.array(parts).T)


def contrasts(scans, results, key, mode, reference):
    """Compare each condition to camera-only controls on the same people."""
    if mode == 'repeats':
        by_body = {s['person']: s for s in reference[0]}
        for group, members in groups(scans, mode):
            controls = [by_body[s['person']] for s in members]
            a, b = errors(members, results, key)[0], errors(controls, reference[1], key)[0]
            yield group, bootstrap([s['scene'] for s in members], a, b)
    elif mode == 'depth':
        a, b = errors(scans, results, key)[0], errors(scans, reference[1], key)[0]
        yield 'depth', bootstrap([s['scene'] for s in scans], a, b)


def arm_precision(scans, results):
    """Resample shared scenes together even when only one group occurs in some scenes."""
    e = errors(scans, results, 'armSpan')[0]
    scene = np.array([s['scene'] for s in scans])
    count = scene.max() + 1
    draws = np.random.default_rng(714790).integers(count, size=(2000, count))
    lines = ['\n### Arm RMS differences across groups (cm)\n',
             '| Contrast | Difference [95% interval] | Detectable at 80% power |', '|---|---|---|']
    for axis, labels in enumerate(LABELS):
        estimates = []
        for j in range(len(labels)):
            use = np.isfinite(e) & np.array([s['cell'][axis] == j for s in scans])
            n = np.bincount(scene[use], minlength=count)
            squared = np.bincount(scene[use], weights=e[use]**2, minlength=count)
            estimates.append(np.sqrt(np.r_[squared.sum(), squared[draws].sum(1)] / np.r_[n.sum(), n[draws].sum(1)]))
        for i, j in combinations(range(len(labels)), 2):
            delta = estimates[i] - estimates[j]
            lo, hi = np.percentile(delta[1:], [2.5, 97.5])
            mde = 2.80*delta[1:].std()
            lines.append(f'| {labels[i]} minus {labels[j]} | {delta[0]:+.2f} [{lo:+.2f}, {hi:+.2f}] | {mde:.2f} |')
    return lines


def main():
    parser = argparse.ArgumentParser(description=__doc__, allow_abbrev=False)
    parser.add_argument('work', type=Path)
    parser.add_argument('candidate', nargs='?', type=Path, help='Path to bodyScan.ts')
    parser.add_argument('--first-cycle', action='store_true', help='Development preview on one complete factorial grid')
    parser.add_argument('--baseline', action='store_true', help='Prepare the pinned baseline once')
    parser.add_argument('--set', choices=SETS_TYPES, default='types-dev')
    parser.add_argument('--open-held', action='store_true', help='Coordinator only, after freeze')
    parser.add_argument('--mode', choices=('primary', 'depth', 'repeats'), default='primary')
    args = parser.parse_args()
    held = args.set == 'types-held'
    if args.first_cycle and (held or args.mode != 'primary'):
        parser.error('--first-cycle is for types-dev primary only')
    if held and not args.open_held:
        parser.error('types-held is sealed. Coordinator authorization and --open-held required.')
    if args.baseline == bool(args.candidate):
        parser.error('Provide either a candidate or --baseline')
    root = args.work.resolve()/args.set
    folder = root/('repeats' if args.mode == 'repeats' else 'primary')
    if folder.resolve() != folder or 'types-held' in args.work.resolve().parts:
        parser.error('Use the original work folder, without set aliases')
    expected = SETS_TYPES[args.set][1]*36*(len(REPEATS) if args.mode == 'repeats' else 6)
    if args.first_cycle:
        preview = root/'first-cycle'
        if preview.resolve() != preview:
            parser.error('Use original first-cycle folder')
        preview.mkdir(exist_ok=True)
        for i in range(0, 36, CHUNK):
            for prefix in ('scans', 'seen'):
                name = f'{prefix}-{i:03d}.jsonl'
                if not (preview/name).exists():
                    (preview/name).hardlink_to(folder/name)
        folder = preview
        expected = 216
    run = 'first-cycle' if args.first_cycle else args.mode
    saved = root/f'baseline-{run}.json'
    receipt = 'baseline' if args.baseline else 'candidate'
    started = root/f'{receipt}-{run}.started'
    if held and started.exists():
        parser.error('Held pass already started. Reconcile its receipt before any further action.')
    if args.baseline and saved.exists():
        parser.error(f'Already scored {saved}')
    scans = visits(folder, expected)
    if args.baseline and args.mode != 'primary':
        control = visits(root/'primary', SETS_TYPES[args.set][1]*216)
        reference = control, json.loads((root/'baseline-primary.json').read_text())
    with TemporaryDirectory() as scratch:
        tmp = Path(scratch)
        if args.baseline:
            source = tmp/'baseline.ts'
            source.write_bytes(subprocess.check_output(['git', 'show', BASE+':apps/form/src/body/scan/bodyScan.ts'], cwd=HERE))
        else:
            source = args.candidate.resolve()
            baseline = json.loads(saved.read_text())
        digest = hashlib.sha256(source.read_bytes()).hexdigest()
        if held:
            # Leave a receipt even on interruption. Reconcile it before any new run.
            with started.open('x') as f:
                f.write(digest+'\n')
        result = estimate(folder, source, args.mode, tmp)
        if args.baseline:
            baseline = result
        if set(result) != set(baseline) or set(result) != {s['scan'] for s in scans}:
            raise ValueError('Mismatched visit IDs')
        if args.baseline and not held and args.mode == 'primary':
            perfect = estimate(folder, source, 'perfect', tmp)
            (root/f'perfect-{run}.json').write_text(json.dumps(perfect))
    title = f'## {args.set} {run} · estimator SHA256 {digest}'
    lines, public = [title], [title]
    for key, label in LENGTHS.items():
        header = [f'\n### {label}\n', '| Group | Returned | None % | Bias | RMS | Median | p90 | Cover % | Height RMS | Pairs | Δ RMS | Δ none pp | Δ vs height | Δ RMS by body |',
                  '|' + '---|'*14]
        lines.extend(header)
        public.extend(header)
        if args.baseline and args.mode == 'repeats':
            cohort = {s['person'] for s in scans}
            controls = [s for s in control if s['person'] in cohort]
            lines.append(report('Matched control (tone4)', controls, reference[1], reference[1], key))
        for group, members in groups(scans, args.mode):
            row = report(group, members, result, baseline, key)
            lines.append(row)
            if group == 'All':
                public.append(row)
        if args.baseline and args.mode != 'primary':
            lines.extend(['', '| Versus camera control | Δ RMS | Δ none pp | Pairs | Detectable Δ |', '|---|---|---|---|---|'])
            for group, (delta, rate, pairs, detectable) in contrasts(scans, result, key, args.mode, reference):
                lines.append(f'| {group} | {delta} | {rate} | {pairs} | {detectable:.2f} |')
        if args.baseline and not held and args.mode == 'primary':
            lines.extend(['', '| Group | Both stands | Geometry | Placement | Pull |', '|---|---|---|---|---|'])
            for group, members in groups(scans, args.mode):
                lines.append(f'| {group} | {split_error(members, result, perfect, key)} |')
    if args.baseline and not held and args.mode == 'primary':
        lines.extend(arm_precision(scans, result))
    if args.baseline or held:
        out = saved if args.baseline else root/f'candidate-{args.mode}-{digest}.json'
        with out.open('x') as f:
            json.dump(result, f)
        out.with_suffix('.md').write_text('\n'.join(lines)+'\n')
    if held and args.mode == 'repeats':
        print('Sealed repeat results saved.')
    else:
        print('\n'.join(public if held else lines))


if __name__ == '__main__':
    main()
