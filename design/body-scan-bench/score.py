"""Scores the original and the current estimator against the truth and prints the tables in RESULTS.md.

usage: python3 score.py <work> <set>...
"""
import json, pathlib, subprocess, sys
from concurrent.futures import ThreadPoolExecutor
import numpy as np
from people import averages, group, survey

HERE = pathlib.Path(__file__).resolve().parent
RUNS = {  # name: arguments for estimate.mjs
    'original': ['--source', 'WORK/original.ts', '--reading', 'whole', '--first'],
    'original, looser checks': ['--source', 'WORK/original-loose.ts', '--reading', 'whole', '--first'],
    'new': [],
    'new + mirror': ['--reading', 'crop', '--reading', 'mirror'],
    'new + lifted shadows': ['--rescue'],
    'new, whole photo': ['--reading', 'whole'],
}
LENGTHS = {'armSpan': 'Arm span', 'hipToAnkle': 'Hip to ankle'}
RATIOS = {'torsoToLeg': 'Torso ÷ leg', 'armSpanToHeight': 'Arm span ÷ height', 'shoulderToHip': 'Shoulder ÷ hip',
          'upperArmToForearm': 'Upper arm ÷ forearm', 'femurToTibia': 'Thigh ÷ shin'}
PARTS = ('Shoulder', 'Elbow', 'Wrist', 'Hip', 'Knee', 'Ankle')


def rows(folder, prefix):
    return [json.loads(line) for path in sorted(folder.glob(prefix + '*.jsonl')) for line in path.open()]


def estimate(work, name, run, arguments):
    out = work/name/f'estimate-{run.replace(" ", "-").replace(",", "")}.jsonl'
    subprocess.run(['node', '--no-warnings', str(HERE/'estimate.mjs'), str(work/name), str(out), *[a.replace('WORK', str(work)) for a in arguments]], check=True)
    return {row['scan']: row for row in map(json.loads, out.open())}


def truth(scan):
    l = scan['lengths']
    leg = l['thigh'] + l['shin']
    return {'armSpan': scan['spanCm'], 'hipToAnkle': leg, 'torsoToLeg': l['torso']/leg, 'armSpanToHeight': scan['spanCm']/scan['heightCm'],
            'shoulderToHip': l['shoulders']/l['hips'], 'upperArmToForearm': l['upper']/l['fore'], 'femurToTibia': l['thigh']/l['shin']}


def table(title, head, body):
    print(f'\n### {title}\n\n| ' + ' | '.join(head) + ' |\n|' + '---|'*len(head))
    for line in body: print('| ' + ' | '.join(str(cell) for cell in line) + ' |')


class Group:
    """Development or held-out people: one visit each, plus their repeat visits."""

    def __init__(self, work, kind, names):
        self.kind, self.sets = kind, {name: rows(work/name, 'scans') for name in names}
        with ThreadPoolExecutor(6) as pool:
            tasks = {run: {name: pool.submit(estimate, work, name, run, arguments) for name in names} for run, arguments in RUNS.items()}
        self.results = {run: {name: task.result() for name, task in by_name.items()} for run, by_name in tasks.items()}
        self.single = [(name, scan) for name, scans in self.sets.items() if not name.endswith(('days', 'wall')) for scan in scans if scan['scan'].endswith('r0')]

    def singles(self, run): return [(scan, self.results[run][name][scan['scan']]) for name, scan in self.single if scan['scan'] in self.results[run][name]]


def ratio(result, key):
    return result['femurToTibiaRatio'] if key == 'femurToTibia' else result['ranges'][key]['value']


def reasons(groups):
    body = []
    for g in groups:
        for run in RUNS:
            pairs = g.singles(run)
            count = {}
            for _, r in pairs:
                if r['status'] == 'unable_to_assess': key = f"{r['view']} {r['reason']}"; count[key] = count.get(key, 0) + 1
            body.append((g.kind, run, len(pairs), sum(r['status'] == 'leg_only' for _, r in pairs), f"{100*sum(count.values())/len(pairs):.0f}%",
                         ', '.join(f'{k} {v}' for k, v in sorted(count.items(), key=lambda item: -item[1])) or '-'))
    table('How often there is no result', ('People', 'Estimator', 'Scans', 'Leg only', 'No result', 'Why (scans)'), body)


def lengths(groups, lines, by_sex):
    body = []
    for g in groups:
        for run in ('new', 'new + mirror', 'new + lifted shadows', 'new, whole photo'):
            for key, label in LENGTHS.items():
                pairs = [(s, r) for s, r in g.singles(run) if r.get('lengths', {}).get(key)]
                t = np.array([truth(s)[key] for s, _ in pairs])
                h = np.array([s['heightCm'] for s, _ in pairs])
                raw = np.array([r['lengths'][key]['cm'] for _, r in pairs]) - t
                used = np.array([r['used'][key]['cm'] for _, r in pairs]) - t
                inside = np.mean([r['used'][key]['low'] <= x <= r['used'][key]['high'] for (_, r), x in zip(pairs, t)])
                guess = lines[key][0]*h + lines[key][1] - t
                sexed = np.array([by_sex[s['sex']][key][0]*s['heightCm'] + by_sex[s['sex']][key][1] for s, _ in pairs]) - t
                rms = lambda e: np.sqrt(np.mean(e**2))
                side = np.mean(np.sign(used - guess) == np.sign(-guess))
                body.append((g.kind, run, label, len(pairs), f'{raw.mean():+.1f}', f'{raw.std():.1f}', f'{rms(used):.2f}', f'{rms(guess):.2f}',
                             f'{rms(sexed):.2f}', f'{100*(1 - rms(used)**2/rms(guess)**2):.0f}%', f'{np.median(abs(used)):.1f} / {np.median(abs(guess)):.1f}',
                             f'{np.percentile(abs(used), 95):.1f} / {np.percentile(abs(guess), 95):.1f}', f'{100*side:.0f}%', f'{100*inside:.0f}%'))
    table('Lengths in cm (one visit)', ('People', 'Estimator', 'Length', 'Scans', 'Reading: bias', 'Reading: error SD', 'Used value: error',
          'Average for height: error', 'Average for height and sex: error', 'Variance explained', 'Median miss, used / average',
          '95th pct miss, used / average', 'Right side of average', '80% range holds truth'), body)


def ratios(groups):
    body, frozen = [], {}
    for g in groups:
        old = {s['scan'] for s, r in g.singles('original, looser checks') if r['status'] == 'estimated'}
        for run in ('original, looser checks', 'new, the same scans', 'new'):
            for key, label in RATIOS.items():
                pairs = [(s, r) for s, r in g.singles(run.split(', the')[0]) if r['status'] == 'estimated' and (run == 'new' or s['scan'] in old)]
                y = np.log([truth(s)[key] for s, _ in pairs])
                x = np.log([ratio(r, key) for _, r in pairs])
                h = np.log([s['heightCm']/172 for s, _ in pairs])
                if g.kind == 'dev':  # everything a blend needs is set on development people
                    line = np.polyfit(h, y, 1)
                    offset, spread, error = np.mean(y - x), np.std(y - np.polyval(line, h)), np.std(y - x)
                    frozen[run, key] = line, offset, spread**2/(spread**2 + error**2)
                line, offset, weight = frozen[run, key]
                average = np.polyval(line, h)
                blend = average + weight*(x + offset - average)
                gain = 1 - np.mean((blend - y)**2)/np.mean((average - y)**2)
                shown = '-' if key == 'femurToTibia' else [
                    f"{100*np.mean([r['ranges'][key]['display']['low'] <= np.exp(t + o) <= r['ranges'][key]['display']['high'] for (_, r), t in zip(pairs, y)]):.0f}%"
                    for o in (0, -offset)]
                body.append((g.kind, run, label, len(pairs), f'{100*np.mean(x - y):+.0f}%', f'{100*np.median(abs(np.expm1(x - y))):.1f}%',
                             f'{100*np.percentile(abs(np.expm1(x - y)), 95):.1f}%', f'{100*np.std(x - y):.1f}%', f'{100*np.std(y - average):.1f}%',
                             f'{100*gain:.0f}%', *(shown if shown != '-' else ('-', '-'))))
    table('Ratios', ('People', 'Estimator', 'Ratio', 'Scans', 'Bias', 'Median miss', '95th pct miss', 'Error SD without the bias',
                     'How much people of one height differ (SD)', 'Variance explained by the best blend',
                     'Shown range holds the true ratio', 'The same, once the bias is removed'), body)


def repeats(groups):
    body = []
    for g in groups:
        for name, scans in g.sets.items():
            if name.split('-')[-1] not in ('rounds', 'days'): continue
            for run in ('original, looser checks', 'new', 'new + mirror'):
                if run.startswith('original'): continue
                visits = {}
                for s in scans:
                    r = g.results[run][name][s['scan']]
                    if r['status'] == 'estimated': visits.setdefault(s['scan'][:-2], []).append(
                        {**{k: r.get('lengths', {}).get(k, {}).get('cm', np.nan) for k in LENGTHS}, 'torsoToLeg': 100*np.log(ratio(r, 'torsoToLeg'))})
                pairs = [v for v in visits.values() if len(v) > 1]
                sd = {k: np.sqrt(np.nanmean([np.nanvar([x[k] for x in v], ddof=1) for v in pairs])) for k in pairs[0][0]}
                body.append((g.kind, 'same visit, stands again' if name.endswith('rounds') else 'another day and other clothes', run, len(pairs),
                             f"{sd['armSpan']:.1f} cm", f"{sd['hipToAnkle']:.1f} cm", f"{sd['torsoToLeg']:.1f}%"))
    table('Repeat readings of the same person (SD between full estimates)', ('People', 'Repeat', 'Estimator', 'People scanned', 'Arm span', 'Hip to ankle', 'Torso ÷ leg'), body)


def rounds(groups):
    body = []
    for g in groups:
        name = f'{g.kind}-rounds'
        if name not in g.sets: continue
        people = {s['scan'][:-2]: s for s in g.sets[name]}
        for run in ('new', 'new + mirror'):
            for key, label in LENGTHS.items():
                errors = {}
                for person, s in people.items():
                    got = [g.results[run][name][person + end].get('lengths', {}) for end in ('r0', 'x2', 'x3')]
                    if all(l.get(key) for l in got) and [l['rounds'] for l in got] == [1, 2, 3]: errors[person] = [l[key]['cm'] - truth(s)[key] for l in got]
                sd = [f'{v:.1f}' for v in np.std(list(errors.values()), axis=0)] if errors else ['-']*3
                none = [np.mean([key not in g.results[run][name][person + end].get('lengths', {}) for person in people]) for end in ('r0', 'x2', 'x3')]
                body.append((g.kind, run, label, len(errors), *sd, ' / '.join(f'{100*v:.0f}%' for v in none)))
    table('Error SD of the reading by rounds, in cm', ('People', 'Estimator', 'Length', 'People scanned', 'One round', 'Two', 'Three', 'No result after 1 / 2 / 3'), body)


def wall(groups, lines):
    body, own = [], {}
    for g in groups:
        for name in (f'{g.kind}-rounds' if g.kind == 'held' else 'dev-more', f'{g.kind}-wall'):  # the held-out people are the same in both
            if name not in g.sets or f'{g.kind}-wall' not in g.sets: continue
            for key, label in LENGTHS.items():
                scans = [s for s in g.sets[name] if s['scan'].endswith('r0')]
                pairs = [(s, r) for s, r in ((s, g.results['new'][name][s['scan']]) for s in scans) if r.get('lengths', {}).get(key)]
                t = np.array([truth(s)[key] for s, _ in pairs])
                raw, used = (np.array([r[kind][key]['cm'] for _, r in pairs]) - t for kind in ('lengths', 'used'))
                guess = lines[key][0]*np.array([s['heightCm'] for s, _ in pairs]) + lines[key][1] - t
                stance = name.endswith('wall')
                if g.kind == 'dev': own[stance, key] = np.mean(raw)
                weight = np.mean([lines[key][2]**2/(lines[key][2]**2 + r['lengths'][key]['errorCm']**2) for _, r in pairs])
                fitted = used - weight*own.get((stance, key), 0)
                body.append((g.kind, 'back and hands to a wall' if stance else 'standing free', label, f'{len(pairs)} of {len(scans)}', f'{raw.mean():+.1f}',
                             f'{raw.std():.1f}', f'{np.sqrt(np.mean(used**2)):.2f}', f'{100*(1 - np.mean(used**2)/np.mean(guess**2)):.0f}%', f'{100*(1 - np.mean(fitted**2)/np.mean(guess**2)):.0f}%'))
    table('Standing against a wall, in cm', ('People', 'Stance', 'Length', 'Scans with a result', 'Reading: bias', 'Reading: error SD', 'Used value: error', 'Variance explained',
          'The same, had the constant been set for this stance'), body)


KINDS = {
    'Men': lambda s: s['sex'] == 'male', 'Women': lambda s: s['sex'] == 'female',
    'Three lightest skin tones': lambda s: s['wear']['skin'] <= 2, 'Three darkest skin tones': lambda s: s['wear']['skin'] >= 4,
    'Bare or fitted top': lambda s: s['wear']['top'] != 'tshirt', 'Loose T-shirt': lambda s: s['wear']['top'] == 'tshirt',
    'Shorts or leggings': lambda s: s['wear']['bottom'] != 'loose', 'Loose trousers': lambda s: s['wear']['bottom'] == 'loose',
}


def kinds(groups):
    body = []
    for g in groups:
        lifted = {s['scan']: r for s, r in g.singles('new + lifted shadows')}
        none = lambda results: f"{100*np.mean([r['status'] == 'unable_to_assess' for r in results]):.0f}%"
        for label, belongs in KINDS.items():
            pairs = [(s, r) for s, r in g.singles('new') if belongs(s)]
            cells = []
            for key in LENGTHS:
                e = np.array([r['lengths'][key]['cm'] - truth(s)[key] for s, r in pairs if r.get('lengths', {}).get(key)])
                cells.append(f'{e.std():.1f} ({e.mean():+.1f})')
            body.append((g.kind, label, len(pairs), none([r for _, r in pairs]), none([lifted[s['scan']] for s, _ in pairs]), *cells))
    table('Error SD (and bias) of the reading by person and clothes, in cm', ('People', 'Who', 'Scans', 'No result', 'No result with lifted shadows', *LENGTHS.values()), body)


def distances(groups):
    body = []
    for g in groups:
        for key, label in LENGTHS.items():
            pairs = [(s['distanceM'], r['lengths'][key]['cm'] - truth(s)[key]) for s, r in g.singles('new') if r.get('lengths', {}).get(key)]
            d, e = np.array(pairs).T
            body.append((g.kind, label, *(f'{e[(d >= a) & (d < b)].std():.1f} ({e[(d >= a) & (d < b)].mean():+.1f})' for a, b in ((1.6, 2), (2, 2.4), (2.4, 2.8), (2.8, 3.21)))))
    table('Error SD (and bias) of the reading by distance, in cm', ('People', 'Length', '1.6-2.0 m', '2.0-2.4 m', '2.4-2.8 m', '2.8-3.2 m'), body)


def points(work, g):
    """Where Vision puts each point: cm above the true joint, and how much that differs between people."""
    seen = {row['id']: row for name in g.sets for row in rows(work/name, 'seen')}
    body, ratios = [], {}
    for view in ('front', 'side'):
        for reading in ('whole', 'crop'):
            up = {part: [] for part in PARTS}
            for _, s in g.single:
                photo = next((p for p in s['photos'] if p['view'] == view), None)
                found = photo and seen[photo['id']].get(reading, {}).get('joints')
                if not found: continue
                box, scale = seen[photo['id']][reading]['box'], photo['f']
                at = {n: np.array([box[0] + p[0]*box[2], box[1] + p[1]*box[3], p[2]]) for n, p in found.items()}
                near = max(('left', 'right'), key=lambda side: min(at.get(side + p, [0, 0, 0])[2] for p in ('Shoulder', 'Hip', 'Knee', 'Ankle')))
                for part in PARTS:
                    if view == 'side' and part in ('Elbow', 'Wrist'): continue
                    names = [side + part for side in (('left', 'right') if view == 'front' else (near,)) if side + part in at]
                    if names: up[part].append(np.mean([(photo['truth'][n][1]*2016 - at[n][1])*photo['truth'][n][2]/scale*100 for n in names]))
                sides = ('left', 'right') if view == 'front' else (near,)
                if all(side + p in at for side in sides for p in ('Shoulder', 'Hip', 'Knee', 'Ankle')):
                    q = lambda p: np.mean([at[side + p][:2] for side in sides], 0)
                    leg = np.mean([np.linalg.norm(at[s_ + 'Hip'][:2] - at[s_ + 'Knee'][:2]) + np.linalg.norm(at[s_ + 'Knee'][:2] - at[s_ + 'Ankle'][:2]) for s_ in sides])
                    ratios.setdefault((view, reading), []).append(np.linalg.norm(q('Shoulder') - q('Hip'))/leg)
            body.append((view, reading, *(f'{np.mean(up[p]):+.1f} ± {np.std(up[p]):.1f}' if up[p] else '-' for p in PARTS)))
    table(f'Where Vision puts each point on {g.kind} people: cm above the joint centre, mean ± SD between people', ('View', 'Reading', *PARTS), body)
    body = [(view, reading, len(v), f'{np.mean(v):.3f}', f'{np.percentile(v, 10):.3f} to {np.percentile(v, 90):.3f}') for (view, reading), v in ratios.items()]
    a = [ratio(r, 'armSpanToHeight') for _, r in g.singles('new') if r['status'] == 'estimated']
    table(f'Average ratios in Vision\'s own points on {g.kind} people', ('View', 'Reading', 'Photos', 'Torso ÷ leg (m)', 'Middle 80%'), body)
    print(f'\nWrist span ÷ nose to ankle (a) on {g.kind} people, front, crop: {np.mean(a):.3f}, middle 80% {np.percentile(a, 10):.3f} to {np.percentile(a, 90):.3f}')


def main(work, names):
    work, dev = pathlib.Path(work), [p for p in survey(pathlib.Path(work)/'data') if group(p) == 'dev']
    lines, by_sex = averages(dev), {}
    for sex in ('male', 'female'):
        some = [p for p in dev if p['sex'] == sex]
        by_sex[sex] = {k: np.polyfit([p['stature'] for p in some], [p['span'] if k == 'armSpan' else p['thigh'] + p['shin'] for p in some], 1) for k in LENGTHS}
    print('Average lines from development people (cm per cm of height, plus cm, spread cm):', {k: tuple(round(float(x), 3) for x in v) for k, v in lines.items()})
    groups = [Group(work, kind, [n for n in names if n.split('-')[0] == kind]) for kind in ('dev', 'held') if any(n.split('-')[0] == kind for n in names)]
    reasons(groups); lengths(groups, lines, by_sex); rounds(groups); repeats(groups); wall(groups, lines); distances(groups); kinds(groups); ratios(groups)
    for g in groups: points(work, g)


if __name__ == '__main__': main(sys.argv[1], sys.argv[2:])
