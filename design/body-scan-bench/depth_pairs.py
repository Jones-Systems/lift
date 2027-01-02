"""Redraws the matched drawings of two body models (SECOND-MODEL.md, with the leg varied as in ARM.md) as distance images, for DEPTH.md.

Same skeletons, poses, clothes and rooms; only the skin differs. The leg is 4.75 cm shorter than, equal to or longer than average.
usage: python3 -B depth_pairs.py <work> <anny.whl> <folder of saved pairs> <out> <first person> <last person>
"""
import json, sys
from pathlib import Path
from tempfile import TemporaryDirectory
from types import SimpleNamespace
import numpy as np
import scans, second
from bodies import Factory
from depth_draw import image
from people import survey


def main(work, wheel, saved, out, first, last):
    m, a, out = Factory(f'{work}/data'), second.Anny(Path(wheel)), Path(out)
    out.mkdir(parents=True, exist_ok=True)
    people = scans.choose(survey(f'{work}/data'), 'dev')
    for i in range(int(first), int(last)):
        for variant in range(3):
            row = dict(people[i])
            old = row['thigh'] + row['shin']
            leg = .4705*row['stature'] + 1.13 + (variant - 1)*4.75
            row['torso'] += old - leg
            for k in ('thigh', 'shin'): row[k] *= leg/old
            for bmi in (25, 46):
                name, n = f'{i}-{variant}-{bmi}', i*3 + variant
                if (out/f'{name}.npz').exists(): continue
                known = {s['photos'][0]['id']: s['photos'][0]['truth'] for s in map(json.loads, (Path(saved)/f'{name}-rounds/scans.jsonl').open())}
                a.shape(row, 'old' if i % 4 in (1, 2) else 'young', bmi)
                person = m.person(row, np.random.default_rng([7213, i]))
                person['hip'] = m.pose(person, dict(l=(0, 0, 0), r=(0, 0, 0)), dict(l=8, r=8))[1]['leftHip'][1]/100
                images = {}
                with TemporaryDirectory(dir='/dev/shm') as tmp:
                    for stand in range(2):
                        held = {}
                        for label, model in (('mhr', m), ('anny', a)):
                            mesh = m.model if model is m else a
                            def pose(person, *args, **kwargs):
                                if model is m: held['pose'] = m.pose(person, *args, **kwargs)
                                skin, joints = held['pose']
                                p = skin if model is m else a.fit(joints, row['stature'])
                                return second.resize(second.match_hands(p.copy(), joints, row), mesh.faces, joints, row, bmi), joints
                            [(job, photo)], _ = scans.scan(SimpleNamespace(model=mesh, pose=pose), second.Outfit(model), person, f'{label}r{stand}', dict(views=['front'], shots=1),
                                                           np.random.default_rng([7213, i]), np.random.default_rng([7213, i, 1, stand]), tmp)
                            gap = max(abs(x - y) for j, t in known[photo['id']].items() for x, y in zip(t, photo['truth'][j]))
                            assert gap < 1e-3, f'{name} {label} is not the photo that was read: {gap}'
                            images[f'{label}{stand}'] = image(job['mesh'], mesh.faces, job['camera'])
                            images[f'wall{stand}'], images[f'pose{stand}'] = job['room']['wall'], np.array(job['camera']['pose'])
                np.savez_compressed(out/f'{name}.npz', **images)
                print(name, flush=True)


if __name__ == '__main__': main(*sys.argv[1:])
