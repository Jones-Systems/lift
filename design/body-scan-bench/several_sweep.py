"""Draws one slow pass of level arms from just behind to well in front, in the same visit as several_draw.py. See SEVERAL.md.

usage: python3 several_sweep.py natural|grid <data> <out> <people or scenes> [full]     full: all three still stands, for people not drawn before
Visit 1 of each person: a third still stand (s2), then five frames (m0 to m4). People follow as `ordinary` in several_moves.py, with
uneven pace and range, arms that wander, and shoulders that slide forward with the arms.
"""
import json, sys
from pathlib import Path

import numpy as np

import several_draw
from scans import HAIR, SKIN, Wardrobe, scan
from several_moves import FOLLOW, ROUGH

VISIT, FRAMES = 1, 5


def path(rng, how=FOLLOW['ordinary']):
    """Angles per frame and arm in degrees: up, upper arm forward, forearm forward; and how far the collar bones follow."""
    shared, t = rng.normal(), np.linspace(0, 1, FRAMES)
    both = lambda mean, sd: mean + sd*(.8*shared + .6*rng.normal(size=2))

    def drift(size):
        k = np.array([1.5, 2.5, 3.5])[:, None]
        wave = np.concatenate([np.sin(np.pi*k*t), np.cos(np.pi*k*t)])*np.array([.75, .5, .35]*2)[:, None]
        return size*(rng.normal(size=(2, 6)) @ wave).T
    plane = both(*how['plane'])
    gone = t[:, None]**np.exp(rng.normal(0, ROUGH['pace']))*(1 + rng.normal(0, ROUGH['size'], 2))
    forward = plane - 12 + 62*how['reach']*gone
    bend = abs(rng.normal(0, how['bend'], 2)) + drift(how['bend']/4)
    upper = forward + drift(how['drift'])
    return rng.normal(0, 4.5, 2) + drift(3), upper, forward + drift(how['drift']) + bend, max(0, rng.normal(.2, .1))


def main(mix, data, out, which, full=None):
    first, *rest = [int(v) for v in which.replace('-', ',').split(',')]
    wanted = set(range(first, rest[0] + 1)) if '-' in which else {first, *rest}
    out, seed, jobs, scans, wardrobe, k = Path(out), several_draw.SEED[mix], [], [], None, VISIT
    out.mkdir(parents=True, exist_ok=True)
    for factory, i, name, about, person in several_draw.people(mix, data, wanted):
        if wardrobe is None:
            wardrobe = Wardrobe(factory)
            factory.model.faces.astype('<u4').tofile(out/'faces.bin')
        row, look = person['row'], np.random.default_rng([seed, i, 1])
        keep = dict(skin=int(look.integers(len(SKIN))), hair=int(look.integers(len(HAIR))),
                    hair_length=float(look.uniform(0, 1.0 if row['sex'] == 'female' else .3)))
        pose = type(factory).pose.__get__(factory)
        factory.pose = pose
        person['hip'] = pose(person, dict(l=(0, 0, 0), r=(0, 0, 0)), dict(l=8, r=8))[1]['leftHip'][1]/100
        up, upper, fore, slide = path(np.random.default_rng([seed, i, 6, k]))
        photos = []
        for name_, stand, frame in [(f's{s}', s, None) for s in ((0, 1, 2) if full else (2,))] + [(f'm{f}', 3, f) for f in range(FRAMES)]:
            def posed(person, arms, shoulders, **rest):
                if frame is None: return pose(person, arms, shoulders, **rest)
                sway = np.random.default_rng([seed, i, 7, k, frame]).normal(0, .5, 3)
                rest.update(yaw=rest['yaw'] + sway[0], lean=rest['lean'] + sway[1], side_lean=rest['side_lean'] + sway[2])
                arms = {s: (up[frame, a], upper[frame, a], fore[frame, a] - upper[frame, a]) for a, s in enumerate('lr')}
                person['scale'] = {**plain, **{f'{s}_clavicle_rz': slide*np.radians(max(0, upper[frame, a])) for a, s in enumerate('lr')}}
                try: return pose(person, arms, shoulders, **rest)
                finally: person['scale'] = plain
            plain, factory.pose = person['scale'], posed
            [(job, photo)], info = scan(factory, wardrobe, person, f'{name}v{k}{name_}', dict(views=('front',), shots=1, wear=keep),
                                        np.random.default_rng([seed, i, 2, k]), np.random.default_rng([seed, i, 3, k, stand]), str(out))
            job.update(mesh=Path(job['mesh']).name, faces='faces.bin', skipMirror=True)
            if frame is not None: job['light']['seed'] += 40*(frame + 1)
            jobs.append(job)
            photos.append(dict(photo, stand=stand + 1, frame=frame))
        factory.pose = pose
        scans.append({**info, **about, 'scan': f'{name}v{k}', 'person': name, 'visit': k, 'photos': photos})
    for kind, records in (('jobs', jobs), ('scans', scans)):
        (out/f'{kind}-{first:03d}.jsonl').write_text(''.join(json.dumps(r) + '\n' for r in records))


if __name__ == '__main__': main(*sys.argv[1:])
