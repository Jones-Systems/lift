"""Redraws the body surface behind existing photos as distance images, for DEPTH.md. No photo is drawn and Vision is not run.

usage: python3 -B depth_draw.py <work> <out folder> grid|natural <part> <parts> [--limit n]
`grid` repeats draw_types.py (types-dev, two stands); `natural` repeats anchor_natural.py (400 people, two stands).
Every joint must match the saved photo's, or it stops. Saves one 480 x 640 image of the body per photo, in millimetres, 0 = no body.
"""
import json, os, sys
from pathlib import Path
from tempfile import TemporaryDirectory
import numpy as np

W, H = 480, 640


def image(mesh, faces, camera):
    """Distance along the camera axis to the nearest body surface, from points spread over every triangle."""
    pose = np.array(camera['pose']).reshape(4, 4).T
    v = np.fromfile(mesh, '<f4').reshape(3, -1, 3)[0]
    x, y, z = ((v - pose[:3, 3]) @ pose[:3, :3]).T
    step = camera['h']/H
    p = np.stack([(camera['w']/2 - x*camera['f']/z)/step, (camera['h']/2 + y*camera['f']/z)/step, -1/z], 1)[faces]   # 1/distance is linear on screen
    size = np.ptp(p[:, :, :2], axis=1).max(1)
    out = np.zeros(W*H)
    for k in range(1, 9):                                              # points at most about half a pixel apart
        use = p[np.clip(np.ceil(size*2), 1, 8) == k] if k < 8 else p[np.ceil(size*2) >= 8]
        if not len(use): continue
        n = k + 1 if k < 8 else int(np.ceil(size.max()*2)) + 1
        for i in range(n + 1):
            for j in range(n + 1 - i):
                q = (use[:, 0]*i + use[:, 1]*j + use[:, 2]*(n - i - j))/n
                c, r = q[:, 0].astype(int), q[:, 1].astype(int)
                ok = (c >= 0) & (c < W) & (r >= 0) & (r < H)
                np.maximum.at(out, r[ok]*W + c[ok], q[ok, 2])
    return np.where(out > 0, 1000/np.where(out > 0, out, 1), 0).round().astype('<u2').reshape(H, W)


def grid(work, tmp):
    from draw_types import visit
    from scans import Wardrobe
    from type_grid import SETS_TYPES, StressFactory, grid as people
    factory, seed = StressFactory(work/'data'), SETS_TYPES['types-dev'][0]
    wardrobe = Wardrobe(factory)
    for scene, j, cell, row in people(work/'data', 'types-dev'):
        yield factory, f'{scene:03d}-{j}-control', lambda scene=scene, j=j, cell=cell, row=row: visit(
            factory, wardrobe, factory.person(row, np.random.default_rng([seed, scene, j, 12])), tmp, seed, scene, j, cell, 'control')


def natural(work, tmp):
    from bodies import Factory
    from people import survey
    from scans import SETS, Wardrobe, choose, scan
    people, seen = survey(f'{work}/data'), {}
    for name in ('dev-rounds', 'dev-more'):
        for p in choose(people, name): seen.setdefault((p['sex'], p['id']), p)
    factory = Factory(f'{work}/data')
    wardrobe, options = Wardrobe(factory), dict(SETS['dev-rounds'], scans=2)
    def draw(i, row):
        person, jobs, photos = factory.person(row, np.random.default_rng([270102, i])), [], []
        for k in range(2):
            [(job, photo)], about = scan(factory, wardrobe, person, f'nat{i:03d}r{k}', options, np.random.default_rng([270102, i, 0]),
                                         np.random.default_rng([270102, i, 1, k]), str(tmp))
            jobs.append(job); photos.append(photo)
        return jobs, about | dict(photos=photos)
    for i, row in enumerate(list(seen.values())[:400]): yield factory, f'nat{i:03d}', lambda i=i, row=row: draw(i, row)


def main(work, out, kind, part, parts, *rest):
    work, out = Path(work), Path(out)
    out.mkdir(parents=True, exist_ok=True)
    saved = work/'types-dev/primary' if kind == 'grid' else Path(os.environ['NATURAL'])
    known = {s['scan']: s for f in sorted(saved.glob('scans-*.jsonl')) for s in map(json.loads, f.open())}
    with TemporaryDirectory(dir='/dev/shm') as tmp:
        for n, (factory, name, draw) in enumerate({'grid': grid, 'natural': natural}[kind](work, Path(tmp))):
            if rest and n >= int(rest[-1]): break
            if n % int(parts) != int(part) or (out/f'{name}.npz').exists(): continue
            jobs, about = draw()
            images = {}
            for k, (job, new, old) in enumerate(zip(jobs, about['photos'], known[name]['photos'])):
                gap = max(abs(a - b) for j in old['truth'] for a, b in zip(new['truth'][j], old['truth'][j]))
                assert gap < 2e-4, f'{name} is not the photo that was read: {gap}'
                images[f'z{k}'] = image(job['mesh'], factory.model.faces, job['camera'])
                images[f'wall{k}'], images[f'pose{k}'] = job['room']['wall'], np.array(job['camera']['pose'])
                os.remove(job['mesh'])
            np.savez_compressed(out/f'.{name}.npz', **images)
            (out/f'.{name}.npz').rename(out/f'{name}.npz')


if __name__ == '__main__': main(*sys.argv[1:])
