"""Does one slow forward pass of the arms, added to two still stands, beat a third still stand? Drawn people read by Vision.

usage: python3 several_sweep_score.py <folder that holds visits, grid, sweep-natural and sweep-grid>
       python3 several_sweep_score.py <folder that holds dry-natural and dry-grid> joints
The second form reads nothing with Vision: it takes the drawn bodies' true joints and adds Vision's measured error.
"""
import json, subprocess, sys, tempfile
from pathlib import Path

import numpy as np

from several_moves import FIXED, FOLLOW, STAND, fit, look, versus
from several_sweep import FRAMES
from several_visits import HERE, framed, rows

HOW = {**FOLLOW['ordinary'], 'slide': (.2, .1)}
ARMS = [[side + part for part in ('Shoulder', 'Elbow', 'Wrist')] for side in ('left', 'right')]


def best(row):
    """The reading the app would use: the crop, or its copy with lifted shadows when the crop is weak."""
    weakest = lambda r: min(p[2] for p in r['joints'].values()) if len(r.get('joints', {})) == 13 else 0
    plain = row.get('crop') or row['whole']
    return row['lift'] if weakest(plain) < .4 and weakest(row.get('lift', {})) > weakest(plain) else plain, weakest


def points(photo, row, height):
    """Shoulder, elbow and wrist of both arms in cm at the hips' distance, seen from a level phone; and that distance."""
    found, weakest = best(row)
    if weakest(found) < .4: return None
    x0, y0, w, h = found['box']
    unit = lambda v: v/np.linalg.norm(v)
    up = unit(np.array([-np.tan(np.radians(photo['roll'])), 1, -np.tan(np.radians(photo['pitch']))]))
    ahead = unit(np.array([up[2]*up[0], up[2]*up[1], up[2]**2 - 1]))
    right = np.cross(ahead, up)

    def ray(name):
        x, y, _ = found['joints'][name]
        v = np.array([(x0 + x*w - row['photo'][0]/2)/photo['f'], (row['photo'][1]/2 - y0 - y*h)/photo['f'], -1])
        return np.array([v @ right, v @ up])/(v @ ahead)
    nose, ankle = ray('nose'), (ray('leftAnkle') + ray('rightAnkle'))/2
    far = (nose[1] - ankle[1])/.87                                  # the app's usual depth of the nose and ankles
    distance = .87*height/(nose[1]*(1 - .095*far) - ankle[1]*(1 + .045*far))
    return np.array([[ray(n) for n in arm] for arm in ARMS])*distance, distance


def app(people, stands, raw=False):
    """The app's own arm span from the first stands: the value it uses, or the raw one it saves."""
    with tempfile.TemporaryDirectory() as tmp:
        tmp = Path(tmp)
        (tmp/'scans-0.jsonl').write_text(''.join(json.dumps(dict(s, photos=s['photos'][:stands])) + '\n' for s in people))
        (tmp/'seen-0.jsonl').write_text(''.join(json.dumps(r) + '\n' for s in people for r in s['seen'][:stands]))
        subprocess.run(['node', '--no-warnings', HERE/'estimate.mjs', tmp, tmp/'out', '--rescue'], check=True)
        out = [json.loads(l) for l in (tmp/'out').read_text().splitlines()]
    part = 'lengths' if raw else 'used'
    return np.array([r.get(part, {}).get('armSpan', {}).get('cm', np.nan) for r in out])


def drawn(root):
    """The same visit's two still stands, a third, and the pass, as Vision read them."""
    for mix, folder in (('natural', 'visits'), ('grid', 'grid')):
        still = {s['scan']: s for s in rows(root/folder, 'scans')}
        seen = {r['id']: r for f in (folder, 'sweep-' + mix) for r in rows(root/f, 'seen')}
        for s in rows(root/('sweep-' + mix), 'scans'):
            photos = still[s['scan']]['photos'] + s['photos']
            yield dict(s, mix=mix, photos=photos, seen=[seen[p['id']] for p in photos])


def joints(root):
    """True joints with the error Vision showed on 635 bodies: a part kept by the person, one by the stand, and frame noise."""
    spread = {part: (FIXED[k], STAND[k]) for k, part in enumerate(('Shoulder', 'Elbow', 'Wrist'))}
    spread.update(nose=((.2, .5), (.5, .6)), Ankle=((.3, 1.0), (.4, .7)))
    for mix in ('natural', 'grid'):
        for s in rows(root/('dry-' + mix), 'scans'):
            rng = np.random.default_rng([11, mix == 'grid', *s['person'].encode()])
            kept, stands, seen = {n: rng.normal(size=2) for n in s['photos'][0]['truth']}, {}, []
            for p in s['photos']:
                own = stands.setdefault(p['stand'], {n: rng.normal(size=2) for n in kept})
                row, at = framed(p), {}
                x0, y0, w, h = row['crop']['box']
                for name, (x, y, far) in p['truth'].items():
                    fixed, stand = spread.get(name.replace('left', '').replace('right', ''), ((0, 0), (0, 0)))
                    dx, dy = (kept[name]*fixed + own[name]*stand + rng.normal(0, .5, 2))/100*p['f']/far
                    at[name] = [(x*1512 + dx - x0)/w, (y*2016 + dy - y0)/h, 1]
                row['crop']['joints'] = at
                seen.append(row)
            yield dict(s, mix=mix, seen=seen)


def main(root, source='drawn'):
    people = list(dict(drawn=drawn, joints=joints)[source](Path(root)))
    n = len(people)
    height, span = np.array([s['heightCm'] for s in people]), np.array([s['spanCm'] for s in people])
    xy, kept, distance = np.zeros((n, 3 + FRAMES, 2, 3, 2)), np.zeros((n, 3 + FRAMES), bool), np.full((n, 3 + FRAMES), np.nan)
    for i, s in enumerate(people):
        for f, (photo, row) in enumerate(zip(s['photos'], s['seen'])):
            got = points(photo, row, height[i])
            if got: xy[i, f], distance[i, f], kept[i, f] = *got, True
    print(f'Frames Vision could read: still {100*kept[:, :3].mean():.0f}%, arms coming forward ' + ', '.join(f'{100*v:.0f}%' for v in kept[:, 3:].mean(0)))
    mixes = np.array([s['mix'] for s in people])
    far = np.nanmedian(distance, 1)
    ok = np.isfinite(far) & kept[:, :2].any(1)
    far[~ok] = 240

    def read(frames, takes):
        ends = look(None, height[:1], far[:1], takes, HOW, 1.)[2]
        e = 1.118*height - 15.55 + fit(xy[:, frames], kept[:, frames], height, far, takes, HOW, 1., ends, 1.) - span
        e[~ok] = np.nan
        return e
    one = ('still', 1)
    errors = {'App, 2 stands': app(people, 2) - span, 'App, 3 stands': app(people, 3) - span,
              'Fit, 2 stands': read([0, 1], [one]*2), 'Fit, 3 stands': read([0, 1, 2], [one]*3),
              'Fit, 2 stands + pass': read([0, 1, *range(3, 3 + FRAMES)], [one]*2 + [('pass', FRAMES)])}
    use = np.all([np.isfinite(e) for e in errors.values()], 0)
    for name, e in errors.items():
        for mix in ('natural', 'grid'):                              # remove the mean offset learnt from everyone else
            i = np.where(use & (mixes == mix))[0]
            share = e[i]/height[i]
            e[i] = e[i] - (share.sum() - share)/(len(i) - 1)*height[i]
    print('\n| People | n | ' + ' | '.join(errors) + ' | Pass against app, 3 stands | Pass against fit, 3 stands |\n' + '|---'*(len(errors) + 4) + '|')
    for label, who in (('All', use), ('natural', use & (mixes == 'natural')), ('grid', use & (mixes == 'grid'))):
        last = errors['Fit, 2 stands + pass'][who]
        print(f'| {label} | {who.sum()} | ' + ' | '.join(f'{np.sqrt(np.mean(e[who]**2)):.2f}' for e in errors.values())
              + f" | {versus(last, errors['App, 3 stands'][who])} | {versus(last, errors['Fit, 3 stands'][who])} |")


if __name__ == '__main__': main(*sys.argv[1:])
