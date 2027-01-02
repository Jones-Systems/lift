"""Draw the same people on several separate visits, two stands each. See SEVERAL.md.

Each visit draws a new outfit, room, light, phone position and pose. Skin and hair stay with the person.
natural: development people with their own survey dimensions. grid: whole scenes of six bodies from the types-dev stress grid.
usage: python3 several_draw.py natural|grid <data> <out> <people or scenes, such as 0-39 or 0,17,34> <first visit> <last visit> [grain]
With `grain` the photos get real image noise, at the width light.noise always asked for. Without it they have none.
Writes jobs-<first>.jsonl and scans-<first>.jsonl for the first person or scene given, so parts can run side by side. Join the jobs files before reading them.
"""
import json, sys
from pathlib import Path

import numpy as np

from bodies import Factory
from people import survey
from scans import HAIR, SKIN, Wardrobe, choose, scan
from type_grid import SETS_TYPES, StressFactory, grid

SEED = dict(natural=20270102, grid=20270103)


def natural(data):
    """Development people only, one row per survey ID, in a fixed order."""
    everyone, used = survey(data), set()
    for name in ('dev-days', 'dev-rounds', 'dev-more', 'dev'):
        for row in choose(everyone, name):
            if (row['sex'], row['id']) not in used:
                used.add((row['sex'], row['id']))
                yield row


def people(mix, data, wanted):
    """Yields index, name, extra facts and the solved body."""
    if mix == 'natural':
        factory = Factory(data)
        for i, row in enumerate(natural(data)):
            if i in wanted: yield factory, i, f'n{i:03d}', {}, factory.person(row, np.random.default_rng([SEED[mix], i]))
        return
    factory, seed = StressFactory(data), SETS_TYPES['types-dev'][0]
    for scene, j, cell, row in grid(data, 'types-dev'):
        if scene in wanted:  # the same solved body as in types-dev
            yield factory, scene*6 + j, f'{scene:03d}-{j}', dict(scene=scene, cell=cell), factory.person(row, np.random.default_rng([seed, scene, j, 12]))


def main(mix, data, out, which, start, stop, grain=None):
    first, *rest = [int(v) for v in which.replace('-', ',').split(',')]
    wanted = set(range(first, rest[0] + 1)) if '-' in which else {first, *rest}
    out, seed = Path(out), SEED[mix]
    out.mkdir(parents=True, exist_ok=True)
    jobs, scans, wardrobe = [], [], None
    for factory, i, name, about, person in people(mix, data, wanted):
        if wardrobe is None:
            wardrobe = Wardrobe(factory)
            factory.model.faces.astype('<u4').tofile(out/'faces.bin')
        row, look = person['row'], np.random.default_rng([seed, i, 1])
        keep = dict(skin=int(look.integers(len(SKIN))), hair=int(look.integers(len(HAIR))),
                    hair_length=float(look.uniform(0, 1.0 if row['sex'] == 'female' else .3)))
        for k in range(int(start), int(stop)):
            photos = []
            for s in range(2):
                [(job, photo)], info = scan(factory, wardrobe, person, f'{name}v{k}s{s}', dict(views=('front',), shots=1, wear=keep),
                                            np.random.default_rng([seed, i, 2, k]), np.random.default_rng([seed, i, 3, k, s]), str(out))
                job.update(mesh=Path(job['mesh']).name, faces='faces.bin', skipMirror=True)
                if grain: job['light'].update(grain=job['light']['noise'], seed=1000 + 100*i + 10*k + s)
                jobs.append(job)
                photos.append(dict(photo, stand=s + 1))
            scans.append({**info, **about, 'scan': f'{name}v{k}', 'person': name, 'visit': k, 'photos': photos})
    for kind, records in (('jobs', jobs), ('scans', scans)):
        (out/f'{kind}-{first:03d}.jsonl').write_text(''.join(json.dumps(r) + '\n' for r in records))


if __name__ == '__main__': main(*sys.argv[1:])
