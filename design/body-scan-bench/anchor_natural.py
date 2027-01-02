"""Front photos of ordinary development people, two stands each, drawn the way `dev-rounds` draws them, for ANCHOR.md.

usage: python3 -B anchor_natural.py <work> <new folder> <from> <to>      (people 0 to 400, no held people)
Writes jobs.jsonl, faces.bin and the meshes for vision.swift, and scans-<from>.jsonl with the true lengths.
"""
import json, sys
from pathlib import Path
import numpy as np
from bodies import Factory
from people import survey
from scans import SETS, Wardrobe, choose, scan

SEED, PEOPLE = 270102, 400


def main(work, out, first, last):
    people, seen = survey(f'{work}/data'), {}
    for name in ('dev-rounds', 'dev-more'):
        for p in choose(people, name): seen.setdefault((p['sex'], p['id']), p)
    out = Path(out)
    out.mkdir(parents=True)
    factory = Factory(f'{work}/data')
    factory.model.faces.astype('<u4').tofile(out/'faces.bin')
    wardrobe, options = Wardrobe(factory), dict(SETS['dev-rounds'], scans=2)
    jobs, visits = [], []
    for i, row in list(enumerate(list(seen.values())[:PEOPLE]))[int(first):int(last)]:
        person, shown = factory.person(row, np.random.default_rng([SEED, i])), []
        for k in range(2):
            [(job, photo)], about = scan(factory, wardrobe, person, f'nat{i:03d}r{k}', options, np.random.default_rng([SEED, i, 0]),
                                         np.random.default_rng([SEED, i, 1, k]), str(out))
            jobs.append(job | dict(mesh=Path(job['mesh']).name, faces='faces.bin'))
            shown.append(photo | dict(stand=k + 1))
        visits.append(about | dict(scan=f'nat{i:03d}', photos=shown))
    for name, rows in (('jobs', jobs), (f'scans-{int(first):03d}', visits)):
        (out/f'{name}.jsonl').write_text(''.join(json.dumps(r) + '\n' for r in rows))


if __name__ == '__main__': main(*sys.argv[1:])
