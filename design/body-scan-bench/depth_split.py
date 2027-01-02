"""Where the gain between today's wrist sample and perfect joint depth goes. Arm span, two stands, exact height. See DEPTH.md.

usage: python3 -B depth_split.py <work> <natural sets> <folder with grid/ and natural/ distance images>
"""
import sys
from pathlib import Path
import numpy as np
from depth_arms import JOINTS, arm, follow, look, place, rays, rows, size, usual, vision
from depth_sensor import focal, sense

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
    maps = {how: sense(images[f'z{k}'], float(images[f'wall{k}']), images[f'pose{k}'], f, how, person(), again()) for how in ('perfect', 'typical', 'pessimistic')}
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
        middle = np.nanmean([d[s + 'Shoulder'] for s in ('left', 'right')])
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
                    ('skin, 2 cm noise', got['noisy']), ('skin, typical phone', got['typical']), ('skin, poor phone', got['pessimistic'])):
        out[f'3D: {name}'] = solid(d)
    out['3D: true wrist depth only, straight arm'] = solid(true, ('Shoulder', 'Wrist'))
    for how, m in maps.items():
        fit = {}
        for s in ('left', 'right'):
            x, _, l = follow(m, v, s, hips, f, np.array([0, 0, 0.]))
            a = x + 0
            fit |= {s + 'Shoulder': hips + a[0], s + 'Elbow': hips + a[0] + a[1]*l[0], s + 'Wrist': hips + a[0] + a[1]*l.sum() + a[2]*l[1]}
        out[f'3D: line along the arm, {dict(perfect="no noise", typical="typical phone", pessimistic="poor phone")[how]}'] = solid(fit)
    return out


def main(work, natural, folder):
    for title, path, images in (('Ordinary people', natural, 'natural'), ('Stress grid', f'{work}/types-dev/primary', 'grid')):
        seen = {r['id']: r for r in rows(path, 'seen')}
        people, values = [], []
        for n, s in enumerate(rows(path, 'scans')):
            file = Path(folder)/images/f"{s['scan']}.npz"
            if not file.exists(): continue
            d = np.load(file)
            both = [stand(p | dict(heightCm=s['heightCm']), seen[p['id']], d, k, n) for k, p in enumerate(s['photos'])]
            if all(both): people.append(s); values.append([[b[name] for name in both[0]] for b in both]); names = list(both[0])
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


if __name__ == '__main__': main(*sys.argv[1:])
