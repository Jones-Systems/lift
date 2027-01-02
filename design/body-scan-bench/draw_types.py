"""Draw controls first, then one-factor repeats. Completed chunks can be resumed."""
import argparse
import json
from pathlib import Path
import subprocess
from tempfile import TemporaryDirectory

import numpy as np

from scans import Wardrobe, scan
from surface import surface
from type_grid import SETS_TYPES, StressFactory, grid

REPEATS = ['near', 'far', 'tilt', 'dim', 'shirt', 'waist'] + [f'tone{i}' for i in (1, 2, 3, 5, 6, 7)]
CHUNK = 6  # scenes


def visit(factory, wardrobe, person, folder, seed, scene, j, cell, condition, wear_also={}):
    body = f'{scene:03d}-{j}'
    name = f'{body}-{condition}'
    distance = {'near': 2.05, 'far': 3.2}.get(condition, 2.6)
    wear = dict(skin=int(condition[-1])-1 if condition.startswith('tone') else 3,
                top='tshirt' if condition == 'shirt' else 'fitted', bottom='leggings', shoes=False, **wear_also)
    options = dict(views=('front',), shots=1, outfit_sex='male', wear=wear,
                   camera=(distance, .90, 2.5 if condition == 'tilt' else 0),
                   exposure=-1.5 if condition == 'dim' else 0)
    # Keep the arm solver and all random draws identical on repeats.
    person = dict(person, arms={}, hip=.90)
    if condition == 'waist':
        y = factory.plain[:, 1]
        increase = np.interp(y, [90, 106, 127], [0, .09, 0])[:, None]
        # The model's resting arms pass through these heights. A height-only
        # mask would move the hands while leaving the joint coordinates fixed.
        increase[~wardrobe.trunk] = 0
        person['gain'] = person['gain'] + (1 + person['gain'])*increase
    jobs, photos = [], []
    for k in range(2):
        frames, info = scan(factory, wardrobe, person, f'{name}-r{k}', options,
                            np.random.default_rng([seed, scene, 21]),
                            np.random.default_rng([seed, scene, 22, k]), str(folder))
        [(job, photo)] = frames
        # Disjoint room textures and image noise even though the old renderer draws
        # its noise offset from just 39 choices. Matched repeats reuse both.
        job['room']['seed'] = seed + scene
        job['light']['seed'] = (1000 if seed == SETS_TYPES['types-dev'][0] else 2000) + scene*2 + k
        job['skipMirror'] = True
        jobs.append(job)
        photos.append(dict(photo, stand=k+1, distanceM=info['distanceM']))
    row = person['row']
    info.update(scan=name, person=body, scene=scene, cell=cell, condition=condition,
                photos=photos, bmi=row['bmi'], audit=person['audit'], build=row['build'])
    return jobs, info


def jsonl(path, records):
    path.write_text(''.join(json.dumps(r) + '\n' for r in records))


def weakest(reading):
    joints = reading.get('joints', {})
    return min(p[2] for p in joints.values()) if len(joints) == 13 else 0


def chunk(work, folder, factory, wardrobe, people, seed, repeats, save):
    with TemporaryDirectory(dir=folder) as scratch:
        tmp = Path(scratch)
        faces = factory.model.faces
        faces.astype('<u4').tofile(tmp/'faces.bin')
        jobs, visits = [], []
        for scene, j, cell, row in people:
            if repeats and j != np.random.default_rng([seed, scene, 31]).integers(6):
                continue
            person = factory.person(row, np.random.default_rng([seed, scene, j, 12]))
            for condition in REPEATS if repeats else ['control']:
                frames, info = visit(factory, wardrobe, person, tmp, seed, scene, j, cell, condition)
                jobs.extend(frames)
                visits.append(info)
        jsonl(tmp/'jobs', jobs)
        args = ['--save', save] if save else []
        subprocess.run([work/'vision', tmp/'jobs', tmp/'seen', *args], check=True)
        seen = [json.loads(line) for line in (tmp/'seen').read_text().splitlines()]
        if [r['id'] for r in seen] != [job['id'] for job in jobs]:
            raise ValueError('Incomplete or reordered Vision output')
        for job, r in zip(jobs, seen):
            r.pop('mirror', None)
            if not repeats:
                plain = r.get('crop') or r['whole']
                lifted = r.get('lift', {})
                found = lifted if weakest(plain) < .4 and weakest(lifted) > weakest(plain) else plain
                r['surface'] = surface(job, found, faces)
        jsonl(tmp/'scans.jsonl', visits)
        jsonl(tmp/'seen.jsonl', seen)
        for key in ('seen', 'scans'):
            (tmp/f'{key}.jsonl').replace(folder/f'{key}-{people[0][0]:03d}.jsonl')


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('work', type=Path)
    p.add_argument('name', choices=SETS_TYPES)
    p.add_argument('--repeats', action='store_true')
    p.add_argument('--save-first', type=Path)
    p.add_argument('--part', type=int, default=0)
    p.add_argument('--parts', type=int, choices=(1, 2, 3), default=1)
    p.add_argument('--stop', type=int, help='Stop before this scene number (chunk boundary)')
    args = p.parse_args()
    if not 0 <= args.part < args.parts:
        p.error('Expected 0 <= part < parts')
    if args.save_first and args.name != 'types-dev':
        p.error('Only preview development photos')
    work = args.work.resolve()
    if work.is_relative_to(Path(__file__).resolve().parents[2]):
        p.error('Keep all generated data outside the repository')
    folder = work/args.name/('repeats' if args.repeats else 'primary')
    folder.mkdir(parents=True, exist_ok=True)
    people = list(grid(work/'data', args.name))
    factory = StressFactory(work/'data')
    wardrobe = Wardrobe(factory)
    for i in range(args.part*CHUNK, len(people)//6, args.parts*CHUNK):
        if args.stop and i >= args.stop:
            break
        if (folder/f'scans-{i:03d}.jsonl').exists():
            continue
        chunk(work, folder, factory, wardrobe, people[i*6:(i+CHUNK)*6], SETS_TYPES[args.name][0],
              args.repeats, args.save_first if i == 0 else None)
        print(f'{args.name} {folder.name} through scene {i+CHUNK}', flush=True)


if __name__ == '__main__':
    main()
