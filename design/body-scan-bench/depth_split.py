"""Where the gain between today's wrist sample and perfect joint depth goes. Arm span, two stands, exact height. See DEPTH.md.

usage: python3 -B depth_split.py <work> <natural sets> <folder with grid/ and natural/ distance images> [natural|grid]
"""
import json, subprocess, sys
from pathlib import Path
from tempfile import TemporaryDirectory
import numpy as np
from anchor import interval, resample
from depth_arms import JOINTS, arm, follow, look, place, rays, rows, size, usual, vision
from depth_sensor import SETTINGS, sense

SETTINGS['no mixing'] = SETTINGS['typical'] | dict(edge=0)           # the typical phone, but with clean edges
SETTINGS['half mixing'] = SETTINGS['typical'] | dict(edge=.5)
CALLED = {'perfect': 'no noise', 'typical': 'typical phone', 'no mixing': 'typical phone with clean edges', 'half mixing': 'typical phone with half the edge mixing', 'pessimistic': 'poor phone'}

ARMS = ('Shoulder', 'Elbow', 'Wrist')


def stand(photo, row, images, k, seed):
    """Every way of reading one photo: {name: arm chain as a share of nose to ankle}."""
    v = vision(row)
    if not v: return None
    f, truth = photo['f'], photo['truth']
    r, flat = rays(v, photo, f), None
    flat = usual(r)
    base = arm(flat)/size(flat)
    true = {j: truth[j][2]*100 for j in JOINTS}
    hips = (true['leftHip'] + true['rightHip'])/2
    person, again = (lambda: np.random.default_rng([seed, 1])), (lambda: np.random.default_rng([seed, 2, k]))
    maps = {how: sense(images[f'z{k}'], float(images[f'wall{k}']), images[f'pose{k}'], f, how, person(), again()) for how in CALLED}
    got = {how: {j: look(m, *v[j]) for j in JOINTS} for how, m in maps.items()}
    noise = np.random.default_rng([seed, 3, k])
    got['noisy'] = {j: z + noise.normal(0, 2) for j, z in got['perfect'].items()}
    got['joint'], got['joint, noisy'] = true, {j: z + noise.normal(0, 2) for j, z in true.items()}
    tall = (r['nose'][1] - (r['leftAnkle'][1] + r['rightAnkle'][1])/2)/.87
    out = {'today, no depth': base}

    def app(d, skin=.02):                                            # wristScale in bodyScan.ts, height exact
        ankles, wrists = (d['leftAnkle'] + d['rightAnkle'])/2, (d['leftWrist'] + d['rightWrist'])/2
        middle = (d['nose'] + ankles)/2
        height = middle*size(flat)/.87
        h = photo['heightCm']
        ok = (abs(height/h - 1) < .2 and abs(d['leftWrist'] - d['rightWrist']) < .25*height and abs(d['leftAnkle'] - d['rightAnkle']) < .12*height
              and abs((ankles - d['nose'])/height - .12) < .12 and abs(wrists - middle) < .14*height)
        return base*(1 + .4*np.clip((wrists - middle - skin*height)/middle, -.07, .07)) if ok else base

    def solid(d, keep=ARMS):
        """The arm in 3D from a depth at each joint, other joints at their usual depth; a joint with no value goes to its usual place."""
        depth = {j: hips*(1 - {'nose': .095, 'Elbow': -.025, 'Knee': -.015, 'Ankle': -.045}.get(j.replace('left', '').replace('right', ''), 0)*tall) for j in JOINTS}
        shoulders = [d[s + 'Shoulder'] for s in ('left', 'right') if np.isfinite(d[s + 'Shoulder'])]
        middle = np.mean(shoulders) if shoulders else np.nan
        for s in ('left', 'right'):
            for p in keep:
                z = d[s + p] - middle + hips
                if np.isfinite(z) and abs(z - hips) < 45: depth[s + p] = z
            if 'Elbow' not in keep: depth[s + 'Elbow'] = (depth[s + 'Shoulder'] + depth[s + 'Wrist'])/2
        P = place(r, depth)
        return arm(P)/size(P)
    out["app's wrist rule, true joint depth"] = app(true, -.02)
    out["app's wrist rule, skin, no noise"] = app(got['perfect'])
    out["app's wrist rule, skin, 2 cm noise"] = app(got['noisy'])
    out["app's wrist rule, typical phone"] = app(got['typical'])
    out["app's wrist rule, poor phone"] = app(got['pessimistic'])
    for name, d in (('true joint depth', got['joint']), ('true joint depth, 2 cm noise', got['joint, noisy']), ('skin at each point, no noise', got['perfect']),
                    ('skin, 2 cm noise', got['noisy']), ('skin, typical phone with clean edges', got['no mixing']), ('skin, typical phone', got['typical']), ('skin, poor phone', got['pessimistic'])):
        out[f'3D: {name}'] = solid(d)
    out['3D: true wrist depth only, straight arm'] = solid(true, ('Shoulder', 'Wrist'))
    for how, m in maps.items():
        fit = {}
        for s in ('left', 'right'):
            x, _, l = follow(m, v, s, hips, f, np.array([0, 0, 0.]))
            a = x + 0
            fit |= {s + 'Shoulder': hips + a[0], s + 'Elbow': hips + a[0] + a[1]*l[0], s + 'Wrist': hips + a[0] + a[1]*l.sum() + a[2]*l[1]}
        out[f'3D: line along the arm, {CALLED[how]}'] = solid(fit)
    return out, {how: {j: z/100 for j, z in d.items() if np.isfinite(z)} for how, d in got.items()}


def app_itself(path, people, depths):
    """The shipped estimator on the same photos, with no depth and with each simulated map's 3 x 3 samples."""
    with TemporaryDirectory() as tmp:
        out = {}
        for how in (None, *depths):
            extra = []
            if how:
                (Path(tmp)/'depth').write_text(json.dumps(depths[how])); extra = ['--depth', f'{tmp}/depth']
            subprocess.run(['node', '--no-warnings', Path(__file__).parent/'estimate.mjs', path, f'{tmp}/out', '--rescue', *extra], check=True)
            found = {r['scan']: r for r in map(json.loads, open(f'{tmp}/out'))}
            out[how] = np.array([[found[s['scan']]['used'].get('armSpan', {}).get('cm', np.nan) - s['spanCm'], found[s['scan']].get('lengths', {}).get('depth') == 'lidar'] for s in people])
    counts = resample(dict(rows=[dict(scene=s.get('scene'), person=s['person']) for s in people]))
    for how in out:
        ok = np.isfinite(out[how][:, 0]) & np.isfinite(out[None][:, 0])
        new, old = (np.where(ok, out[h][:, 0], 0)**2 for h in (how, None))
        change = np.sqrt(counts @ new/(counts @ ok)) - np.sqrt(counts @ old/(counts @ ok))
        lo, hi = np.percentile(change[1:], [2.5, 97.5])
        yield how or 'no depth', ok.sum(), np.sqrt(new.sum()/ok.sum()), 100*out[how][ok, 1].mean(), interval(dict(change=change[0], lo=lo, hi=hi))


def main(work, natural, folder, only=None):
    for title, path, images in (('Ordinary people', natural, 'natural'), ('Stress grid', f'{work}/types-dev/primary', 'grid')):
        if only not in (None, images): continue
        seen = {r['id']: r for r in rows(path, 'seen')}
        people, values, depths = [], [], {}
        for n, s in enumerate(rows(path, 'scans')):
            file = Path(folder)/images/f"{s['scan']}.npz"
            if not file.exists(): continue
            d = np.load(file)
            both = [stand(p | dict(heightCm=s['heightCm']), seen[p['id']], d, k, n) for k, p in enumerate(s['photos'])]
            if not all(both): continue
            people.append(s)
            values.append([[b[name] for name in both[0][0]] for b, _ in both])
            names = list(both[0][0])
            for p, (_, maps) in zip(s['photos'], both):
                for how, z in maps.items(): depths.setdefault(how, {})[p['id']] = z
        h, span = np.array([s['heightCm'] for s in people]), np.array([s['spanCm'] for s in people])
        off, y = span - 1.118*h + 15.55, np.array(values)*h[:, None, None]*1.097          # people, stands, ways
        print(f'\n### {title}, {len(people)} with both stands read\n\n| Depth used | Noise in cm of true span | Best possible error, cm | Share of the gap closed |\n|---|---|---|---|')
        best = []
        for i in range(len(names)):
            z = y[:, :, i].mean(1) - 1.118*h + 15.55
            X = np.c_[off, h - h.mean(), np.ones(len(h))]
            b = np.linalg.lstsq(X, z, rcond=None)[0]
            noise = np.std(z - X @ b)/b[0]
            best.append((noise, (4.83**-2 + noise**-2)**-.5))
        low, high = best[0][1], best[names.index('3D: true joint depth')][1]
        for name, (noise, post) in zip(names, best): print(f'| {name} | {noise:.2f} | {post:.2f} | {100*(low - post)/(low - high):.0f}% |')
        print('\n| The app itself, given | People | Arm RMS, cm | Stands-pair used depth | Change |\n|---|---|---|---|---|')
        for how, n, rms, share, change in app_itself(path, people, {h: depths[h] for h in ('perfect', 'noisy', 'no mixing', 'half mixing', 'typical', 'pessimistic')}):
            print(f'| {how} | {n} | {rms:.2f} | {share:.0f}% | {change} |')


if __name__ == '__main__': main(*sys.argv[1:])
