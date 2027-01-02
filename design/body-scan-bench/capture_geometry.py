"""What distance, phone height, tilt and arm position do to a reading, without drawing anything. See CAPTURE.md.

Moves the phone (or the arms) around the joints of photos that Vision has already read, keeps where Vision put each point
on that body, and runs the app's estimator again. So it shows perspective and pose alone. Fewer pixels are not in it.
usage: python3 capture_geometry.py <folder with scans-*.jsonl and seen-*.jsonl>
"""
import json, subprocess, sys, tempfile
from pathlib import Path
import numpy as np
from score import HERE, rows, truth
from scans import rotation

W, H = 1512, 2016
SIDES = ('left', 'right')


def solid(photo, seen):
    """Joints in metres in a level frame under the phone (x across, y up from the phone, z toward it), and Vision's offsets there."""
    plain, lift = seen.get('crop') or seen['whole'], seen.get('lift', {})
    weak = lambda r: min((r.get('joints', {}).get(n, [0, 0, 0])[2] for n in photo['truth']), default=0)
    found = lift if weak(plain) < .4 and weak(lift) > weak(plain) else plain
    x0, y0, w, h = found['box']
    f, tilt = photo['f'], rotation(photo['pitch'], photo['roll'], 0)
    out = {}
    for n, (u, v, z) in photo['truth'].items():
        if n not in found.get('joints', {}): return None
        a, b, c = found['joints'][n]
        at = np.array([(u-.5)*W*z/f, (.5-v)*H*z/f, -z])
        off = np.array([((x0+a*w)/W-u)*W*z/f, -((y0+b*h)/H-v)*H*z/f, 0])
        out[n] = tilt @ at, tilt @ off, c
    return out


def arms(body, sweep=1., level=1.):
    """Scales how far each arm segment points toward or away from the phone, and up or down, keeping its length."""
    body = dict(body)
    for side in SIDES:
        joints = [side+p for p in ('Shoulder', 'Elbow', 'Wrist')]
        old = [body[j][0] for j in joints]
        new = [old[0]]
        for a, b in zip(old, old[1:]):
            d = b - a; size = np.linalg.norm(d); d = d/size
            up, out = np.arcsin(d[1])*level, np.arctan2(d[2], abs(d[0]))*sweep
            new.append(new[-1] + size*np.array([np.sign(d[0])*np.cos(up)*np.cos(out), np.sin(up), np.cos(up)*np.sin(out)]))
        for j, p in zip(joints, new): body[j] = p, body[j][1], body[j][2]
    return body


def photo_from(body, name, stand, f, distance=None, raised=None, pitch=0., roll=0., levelling=0.):
    """Both records for a phone at this distance from the hips, this high above them, tilted this much."""
    hip = (body['leftHip'][0] + body['rightHip'][0])/2
    distance = -hip[2] if distance is None else distance
    shift = np.array([0, 0 if raised is None else -raised - hip[1], -distance - hip[2]])
    turn, seen, real = rotation(pitch, roll, 0).T, {}, {}
    for n, (p, off, score) in body.items():
        for store, q in ((real, turn @ (p+shift)), (seen, turn @ (p+shift+off))):
            store[n] = [W/2 - f*q[0]/q[2], H/2 + f*q[1]/q[2]]
    span = max(seen['leftAnkle'][1], seen['rightAnkle'][1]) - seen['nose'][1]
    side = max(span/.58, 720)
    x = np.mean([seen['nose'][0], seen['leftAnkle'][0], seen['rightAnkle'][0]])
    box = [x - side/2, (seen['nose'][1]+max(seen['leftAnkle'][1], seen['rightAnkle'][1]))/2 - side/2, side, side]
    size = int(min(side, 1024))
    joints = {n: [(a-box[0])/side, (b-box[1])/side, body[n][2]] for n, (a, b) in seen.items()}
    return (dict(id=name, view='front', stand=stand, f=f, pitch=pitch+levelling, roll=roll, truth={}),
            dict(id=name, photo=[W, H], crop=dict(box=box, size=[size, size], joints=joints, personCount=1, poseCount=1, personAligned=True, revision=1)))


def estimates(scans, seen):
    with tempfile.TemporaryDirectory() as tmp:
        for name, lines in (('scans-0', scans), ('seen-0', seen)):
            (Path(tmp)/f'{name}.jsonl').write_text('\n'.join(map(json.dumps, lines)))
        subprocess.run(['node', '--no-warnings', HERE/'estimate.mjs', tmp, tmp+'/out'], check=True)
        return [json.loads(line) for line in Path(tmp+'/out').read_text().splitlines()]


def run(people, change):
    scans, seen = [], []
    for s, bodies in people:
        photos = []
        for k, body in enumerate(bodies):
            p, r = change(s, k, body)
            photos.append(p); seen.append(r)
        scans.append(dict(scan=s['scan'], heightCm=s['heightCm'], photos=photos))
    out = []
    for (s, _), r in zip(people, estimates(scans, seen)):
        out.append([r.get('used', {}).get(k, {}).get('cm', np.nan) - truth(s)[k] for k in ('armSpan', 'hipToAnkle')])
    return np.array(out).T


def versus(a, b, scene, draws=2000):
    """Change in RMS with a paired 95% interval over scenes."""
    ok = np.isfinite(a) & np.isfinite(b)
    _, at = np.unique(scene, return_inverse=True)
    terms = np.stack([np.bincount(at, np.where(ok, x, 0)) for x in (np.nan_to_num(a)**2, np.nan_to_num(b)**2, np.ones(len(a)))], 1)
    pick = np.random.default_rng(183794).integers(len(terms), size=(draws, len(terms)))
    x, y, n = np.vstack([terms.sum(0), terms[pick].sum(1)]).T
    d = np.sqrt(x/n) - np.sqrt(y/n)
    return f'{d[0]:+.3f} [{np.percentile(d[1:], 2.5):+.3f}, {np.percentile(d[1:], 97.5):+.3f}]'


def main(folder):
    seen = {r['id']: r for r in rows(folder, 'seen-')}
    people = []
    for s in rows(folder, 'scans-'):
        bodies = [solid(p, seen[p['id']]) for p in s['photos'] if p['view'] == 'front']
        if all(bodies): people.append((s, bodies))
    scene = np.array([s.get('scene', i) for i, (s, _) in enumerate(people)])
    f = 24/43.267*np.hypot(W, H)
    jitter = lambda s, k: np.random.default_rng([int(s['heightCm']*1000), k]).normal(size=4)
    place = lambda **o: lambda s, k, b: photo_from(b, f'{s["scan"]}-{k}', k+1, f, **o)
    posed = lambda **o: lambda s, k, b: photo_from(arms(b, **o), f'{s["scan"]}-{k}', k+1, f, distance=2.6)
    def handled(spread, distance=2.6):  # the phone off hip height, pitched, rolled and with the level's own error, per `spread` bench SDs
        return lambda s, k, b: photo_from(b, f'{s["scan"]}-{k}', k+1, f, distance=distance, raised=.09*spread*jitter(s, 9)[0],
            pitch=1.3*spread*jitter(s, 9)[1], roll=spread*jitter(s, 9)[2], levelling=.25*jitter(s, k)[3])
    cases = {'2.6 m, hip height, level': place(distance=2.6, raised=0.)}
    cases.update({f'{d} m': place(distance=d, raised=0.) for d in (1.6, 2.05, 2.3, 2.8, 3.0, 3.2, 3.6, 4.0, 8.0)})
    cases.update({f'phone {100*r:+.0f} cm from hip height': place(distance=2.6, raised=r) for r in (-.4, -.2, .2, .4)})
    cases.update({f'pitched {p:+.1f}°, reading right': place(distance=2.6, raised=0., pitch=p) for p in (-2.9, 2.9)})
    cases.update({f'level reading off {e:+.1f}°': place(distance=2.6, raised=0., levelling=e) for e in (-1., -.5, .5, 1.)})
    cases.update({'phone handled as the bench assumes': handled(1), 'twice as roughly': handled(2), 'half as roughly': handled(.5)})
    for share in (.0, .5, .75, 1.5, 2.): cases[f'arms {share:g} × as far forward or back'] = posed(sweep=share)
    for share in (.0, .5, 1.5): cases[f'arms {share:g} × as far off level'] = posed(level=share)
    cases['arms half both'] = posed(sweep=.5, level=.5)
    print(f'{len(people)} people\n\n| Case | Arm returned | bias | RMS | change in RMS (95%) | Leg bias | RMS | change in RMS (95%) |\n|---|---|---|---|---|---|---|---|')
    base = None
    for name, change in cases.items():
        e = run(people, change)
        base = e if base is None else base
        cells = [name, str(np.isfinite(e[0]).sum())]
        for x, y in zip(e, base): cells += [f'{np.nanmean(x):+.2f}', f'{np.sqrt(np.nanmean(x**2)):.2f}', versus(x, y, scene)]
        print('| ' + ' | '.join(cells) + ' |', flush=True)


if __name__ == '__main__': main(Path(sys.argv[1]))
