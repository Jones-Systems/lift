"""Repeats the visits of several_draw.py with a share of each person's pose kept from visit to visit. True joints only, no photos.

usage: python3 several_habit.py natural|grid <data> <out> <people or scenes> <first visit> <last visit> <habit share>
The camera, room, clothes and every other random number match several_draw.py, so the two can be paired photo by photo.
"""
import json, sys, tempfile
from pathlib import Path

import numpy as np

import scans
import several_draw
from scans import Wardrobe

ARM = (4.5, 6.0, 7.0)   # README: raised, swept, bent; degrees


class Bare(Wardrobe):
    def dress(self, skin, normal, wear): return skin, np.ones((len(skin), 3))


def kept(pose, habit, own):
    """Mixes each stand's own angles with the person's. Squares add up, so the spread across people stays the same."""
    a, b = np.sqrt(1 - habit), np.sqrt(habit)

    def mixed(person, arms, shoulders, yaw=0, **rest):
        arms = {s: (a*arms[s][0] + b*own['arms'][s][0], a*arms[s][1] + b*own['arms'][s][1],
                    np.hypot(a*arms[s][2], b*own['arms'][s][2])) for s in 'lr'}
        return pose(person, arms, shoulders, yaw=a*yaw + b*own['yaw'], **rest)
    return mixed


def main(mix, data, out, which, start, stop, habit):
    first, *rest = [int(v) for v in which.replace('-', ',').split(',')]
    wanted = set(range(first, rest[0] + 1)) if '-' in which else {first, *rest}
    out, seed, habit, lines, wardrobe = Path(out), several_draw.SEED[mix], float(habit), [], None
    out.mkdir(parents=True, exist_ok=True)
    scans.normals = lambda points, faces: points                    # the drawing is thrown away, so skip its shading
    with tempfile.TemporaryDirectory(dir='/dev/shm') as scratch:
        for factory, i, name, about, person in several_draw.people(mix, data, wanted):
            wardrobe = wardrobe or Bare(factory)
            pose = type(factory).pose.__get__(factory)
            factory.pose = pose
            person['hip'] = pose(person, dict(l=(0, 0, 0), r=(0, 0, 0)), dict(l=8, r=8))[1]['leftHip'][1]/100
            own = np.random.default_rng([seed, i, 4])
            factory.pose = kept(pose, habit, dict(yaw=own.normal(0, 4), arms={s: own.normal(0, ARM) for s in 'lr'}))
            for k in range(int(start), int(stop)):
                photos = []
                for s in range(2):
                    [(_, photo)], info = scans.scan(factory, wardrobe, person, f'{name}v{k}s{s}', dict(views=('front',), shots=1),
                                                    np.random.default_rng([seed, i, 2, k]), np.random.default_rng([seed, i, 3, k, s]), scratch)
                    (Path(scratch)/f"{photo['id']}.mesh").unlink()
                    photos.append(dict(photo, stand=s + 1))
                lines.append({**info, **about, 'scan': f'{name}v{k}', 'person': name, 'visit': k, 'photos': photos})
    (out/f'scans-{first:03d}.jsonl').write_text(''.join(json.dumps(r) + '\n' for r in lines))


if __name__ == '__main__': main(*sys.argv[1:])
