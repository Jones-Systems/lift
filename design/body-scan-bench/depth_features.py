"""Everything a distance map says about one stand, kept as a few numbers, for depth.py. Runs again only for people not done yet.

usage: python3 -B depth_features.py <set folder with scans and seen> <distance images> <out.jsonl> <seed> [setting ...]
"""
import json, sys
from pathlib import Path
import numpy as np
from depth_arms import HIGH, MAP, SIDES, STEP, WIDE, follow, leg, arm, look, rays, rows, size, usual, vision
from depth_sensor import focal, sense

# Skin to hip-joint distance, cm, for an average drawn person. The belly and hips are left out: weight changes them most.
# Ankles and shins are left out too: thin parts near the floor or a wall read too far away.
PARTS = dict(nose=13.9, sternum=8.3, thigh=7.7, knee=2.1)


def distances(m, v):
    """Distance to the hips as seen from four broad places, each with the usual thickness there taken off."""
    shoulder, hip = ((v['left' + p] + v['right' + p])/2 for p in ('Shoulder', 'Hip'))
    at = dict(nose=[v['nose']], sternum=[shoulder + .05*(hip - shoulder)], thigh=[.4*v[s + 'Hip'] + .6*v[s + 'Knee'] for s in SIDES], knee=[v[s + 'Knee'] for s in SIDES])
    out = []
    for p, more in PARTS.items():
        z = [x for x in (look(m, *q) for q in at[p]) if np.isfinite(x)]
        out.append(np.mean(z) + more if z else np.nan)
    return out


def standing(m, v, photo, f, near):
    """Top of head above the floor in cm. The head is followed up from the nose until the map falls back to the room."""
    a, b = np.radians([photo['pitch'], photo['roll']])
    up = np.array([-np.tan(b), 1, -np.tan(a)]); up /= np.linalg.norm(up)
    c0, r0 = int(v['nose'][0]/STEP), int(v['nose'][1]/STEP)
    face = np.nanmedian(m[r0 - 2:r0 + 3, c0 - 2:c0 + 3])
    tops = []
    for c in range(c0 - 3, c0 + 4):
        col = m[max(r0 - 45, 0):r0 - 4, c][::-1]                     # upward from just above the nose
        out = np.where(col > face + 30)[0]
        if len(out) and np.isfinite(col[:out[0] + 1]).sum() > 3:
            i = out[0]
            before = col[:i][np.isfinite(col[:i])][-1]
            tops.append(r0 - 5 - i + 1 - np.clip((face + 30 - before)/(col[i] - before), 0, 1) + .5)
    r, c = np.mgrid[:MAP[0], :MAP[1]] + .5
    ray = np.stack([(c*STEP - WIDE/2)/f, (HIGH/2 - r*STEP)/f, -np.ones(MAP)], -1)
    y = ray @ up*m
    floor = (r > v['leftAnkle'][1]/STEP) & (np.abs(m - near) < 60) & np.isfinite(m)   # the strip of floor around the feet
    low = np.sort(y[floor])
    if len(tops) < 3 or len(low) < 40: return np.nan
    top = np.array([(v['nose'][0] - WIDE/2)/f, (HIGH/2 - np.median(tops)*STEP)/f, -1]) @ up*(face + 8)   # the crown sits behind the face
    return top - np.median(low)


def stand(photo, row, z, wall, pose, how, seed, k):
    v = vision(row)
    if not v: return None
    person, own = np.random.default_rng([seed, 1]), np.random.default_rng([seed, 2, k])
    wrong = focal(how, np.random.default_rng([seed, 4]))
    m = sense(z, wall, pose, photo['f'], how, person, own)
    f = photo['f']*wrong
    r = rays(v, photo, f)
    flat = usual(r)
    d = distances(m, v)
    near = np.nanmedian(d)
    hair = abs(np.random.default_rng([seed, 5]).normal(0, 3)) if how == 'pessimistic' else 0
    arms = {s: follow(m, v, s, near, f, np.zeros(3)) for s in SIDES} if np.isfinite(near) else {}
    return dict(arm=arm(flat)/size(flat), leg=leg(flat)/size(flat), size=size(flat), depth=d, tall=standing(m, v, photo, f, near) + hair,
                arms={s: [*x, seen, *l] for s, (x, seen, l) in arms.items()}, rays={j: p.tolist() for j, p in r.items()})


def main(folder, images, out, seed, *settings):
    out = Path(out)
    done = {(r['scan'], r['how']) for r in map(json.loads, out.open())} if out.exists() else set()
    seen = {r['id']: r for r in rows(folder, 'seen')}
    with out.open('a') as f:
        for n, s in enumerate(rows(folder, 'scans')):
            file = Path(images)/f"{s['scan']}.npz"
            todo = [h for h in settings or ('typical', 'pessimistic', 'poor, short') if (s['scan'], h) not in done]
            if not todo or not file.exists(): continue
            d = np.load(file)
            d = {k: d[k] for k in d.files}
            for how in todo:
                got = [stand(p, seen[p['id']], d[f'z{k}'], float(d[f'wall{k}']), d[f'pose{k}'], how, int(seed)*10000 + n, k) for k, p in enumerate(s['photos'])]
                f.write(json.dumps(dict(scan=s['scan'], how=how, stands=got)) + '\n')


if __name__ == '__main__':
    np.seterr(all='ignore')
    import warnings; warnings.simplefilter('ignore')
    main(*sys.argv[1:])
