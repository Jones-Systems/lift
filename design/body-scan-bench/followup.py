"""Compare identical observations before and after the depth correction. Run with run.sh, not as a tuning loop."""
import json, pathlib, subprocess, sys
import numpy as np
from people import averages, group, survey
from score import estimate, rows, table, truth

BEFORE = '5a32d03163a2b0489a90e58413609edba979110b'
# Freeze the depth-only comparison. Later camera changes can add leg readings.
AFTER = 'fce473289b950991cf62748361ac5b9ae238b743'
DRAWS = 20


def compare(work, name, lines):
    folder = work/name
    real = name == 'real-arms-out'
    scans = {s['scan']: s for s in rows(folder, 'scans-') if real or s['scan'].endswith('r0')}
    if real:
        surface = {p['id']: p['surface'] for p in rows(folder, 'seen-')}
    else:
        surface = json.loads((folder/'surface.json').read_text())
        if name == 'fresh-rounds' and (len(scans) != 500 or len({s['person'] for s in scans.values()}) != 500):
            raise ValueError('Expected 500 distinct participants')
    before = estimate(work, name, 'before', ['--source', 'WORK/before.ts'])
    if before != estimate(work, name, 'without-depth', ['--source', 'WORK/after.ts']):
        raise ValueError('Camera-only results changed')
    rounds = (1,) if real else (1, 2)
    ids = {n: {i if n == 1 else i[:-2] + 'x2': s for i, s in scans.items()} for n in rounds}

    def measure(results, n, key='armSpan'):
        values = []
        for i, s in ids[n].items():
            r = results[i]
            if r.get('lengths', {}).get('hipToAnkle') != before[i].get('lengths', {}).get('hipToAnkle'):
                raise ValueError('Leg reading changed')
            found = key in r.get('lengths', {})
            if found != (key in before[i].get('lengths', {})): raise ValueError('The set of estimates changed')
            if not found: continue
            t = s['spanCm'] if key == 'armSpan' else truth(s)[key]
            prior = lines[key][0]*s['heightCm'] + lines[key][1]
            used = r['used'][key]
            values.append([r['lengths'][key]['cm'] - t, used['cm'] - t, prior - t, used['low'] <= t <= used['high'],
                           np.sign(used['cm'] - prior) == np.sign(t - prior), r['lengths']['depth'] == 'lidar'])
        return np.array(values)

    output = []
    for n in rounds:
        if not real: output.append(summary(n, 'Leg, both', len(scans), [measure(before, n, 'hipToAnkle')]))
        output.append(summary(n, 'Arm, before', len(scans), [measure(before, n)]))
    for sd in (0, 2, 5):
        noise, trials = np.random.default_rng(8549), {n: [] for n in rounds}
        for _ in range(DRAWS if sd else 1):
            sensor = {p: {k: v + sd*.01*noise.normal() for k, v in sorted(parts.items())}
                      for p, parts in sorted(surface.items())}
            path = folder/'sensor.json'
            path.write_text(json.dumps(sensor))
            after = estimate(work, name, 'depth', ['--source', 'WORK/after.ts', '--depth', str(path)])
            for n in rounds: trials[n].append(measure(after, n))
        for n in rounds:
            output.append(summary(n, f'Arm, +{sd} cm noise', len(scans), trials[n], measure(before, n)))
    table(name + ' (cm)', ('Rounds offered', 'Model', 'Results', 'Depth used', 'Bias', 'Raw SD', 'RMS', 'Height RMS',
          'Explained', 'Median / height', 'Right side', 'Coverage', 'RMS gain (paired 95% interval)'), output)


def summary(rounds, label, total, trials, before=None):
    raw, used, guess, cover, side, depth = np.moveaxis(np.array(trials), -1, 0)
    rms = lambda e: np.sqrt(np.mean(e**2))
    percent = lambda x: f'{100*np.mean(x):.1f}%'
    interval = '-'
    if before is not None:
        # Average squared errors over noise first. Resample people, not individual frames or draws.
        boot = np.random.default_rng(196).integers(len(before), size=(5000, len(before)))
        gain = np.sqrt((before[:, 1]**2)[boot].mean(1)) - np.sqrt((used**2).mean(0)[boot].mean(1))
        lo, hi = np.percentile(gain, [2.5, 97.5])
        interval = f'{rms(before[:, 1])-rms(used):.3f} ({lo:.3f} to {hi:.3f})'
    return (rounds, label, f'{used.shape[1]}/{total}', percent(depth), f'{raw.mean():+.2f}', f'{raw.std():.2f}',
            f'{rms(used):.3f}', f'{rms(guess):.3f}', percent(1 - rms(used)**2/rms(guess)**2),
            f'{np.median(abs(used)):.2f} / {np.median(abs(guess)):.2f}', percent(side), percent(cover), interval)


def main(work, real):
    for filename, revision in (('before.ts', BEFORE), ('after.ts', AFTER)):
        (work/filename).write_bytes(subprocess.check_output(
            ['git', 'show', revision + ':apps/form/src/body/scan/bodyScan.ts'], cwd=pathlib.Path(__file__).parent))
    lines = averages([p for p in survey(work/'data') if group(p) == 'dev'])
    compare(work, 'fresh-rounds', lines)
    if real: compare(work, 'real-arms-out', lines)


if __name__ == '__main__': main(pathlib.Path(sys.argv[1]).resolve(), '--real' in sys.argv)
