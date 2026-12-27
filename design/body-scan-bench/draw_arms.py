"""Four matched front views per development body. See README.md for the limits of these drawings."""
import json, subprocess, sys, tempfile
from pathlib import Path
import numpy as np
from scans import Factory, SETS, Wardrobe, choose, scan, survey


class ArmCase(Factory):
    def pose(self, person, arms, shoulders, **kwargs):
        if 'hip' in person:  # leave the initial standing-height calculation alone
            if self.case == 'down':
                arms[self.side] = (-80, 10, 7)
                shoulders[self.side] = -3
            elif self.case == 'bent':
                arms[self.side] = (0, 0, 95)
        return super().pose(person, arms, shoulders, **kwargs)

    def alter_mesh_or_room(self, job, photo, distance):
        camera = job['camera']
        pose = np.reshape(camera['pose'], (4, 4)).T
        side = 'left' if self.side == 'l' else 'right'

        def point(part):
            x, y, z = photo['truth'][side + part]
            return (pose @ [(x-.5)*camera['w']*z/camera['f'], (.5-y)*camera['h']*z/camera['f'], -z, 1])[:3]

        if self.case == 'missing':
            # Drop triangles past the elbow plane. The intact reference still supplies leg truth.
            elbow = point('Elbow')
            axis = point('Wrist') - elbow
            vertices = np.fromfile(job['mesh'], dtype='<f4').reshape(3, -1, 3)[0]
            faces = self.model.faces.reshape(-1, 3)
            keep = ((vertices-elbow) @ axis <= 0)[faces].all(axis=1)
            assert .01 < 1-keep.mean() < .25
            job['faces'] = job['mesh'] + '.faces'
            faces[keep].astype('<u4').tofile(job['faces'])
        elif self.case == 'hidden':
            # Put an opaque screen just outside the shoulder, between the person and camera.
            shoulder = photo['truth'][side + 'Shoulder'][0]
            sign = 1 if shoulder > .5 else -1
            z = distance - .65
            x = (shoulder-.5 + sign*.025)*camera['w']*z/camera['f']
            position = pose @ [x + sign*.55, 0, -z, 1]
            job['room']['things'].append(dict(size=[1.1, 3, .02], at=position[:3].tolist(), color=[.37, .41, .44]))


def main(work, output):
    output.mkdir(parents=True, exist_ok=False)
    people = choose(survey(work/'data'), 'dev')[:40]
    factory = ArmCase(work/'data')
    wardrobe = Wardrobe(factory)
    options = dict(SETS['dev'], views=['front'], shots=1)
    for start in range(0, len(people), 5):
        with tempfile.TemporaryDirectory(dir=output) as folder:
            folder = Path(folder)
            factory.model.faces.astype('<u4').tofile(folder/'faces.bin')
            jobs, scans = [], []
            for i in range(start, start+5):
                factory.side = 'lr'[(i//2) % 2]
                for case in ('down', 'bent', 'hidden', 'missing'):
                    factory.case = case
                    seed = [options['seed'], i]
                    person = factory.person(people[i], np.random.default_rng(seed))
                    photos, row = scan(factory, wardrobe, person, f'{case}{i:03d}r0', options,
                                       np.random.default_rng([*seed, 0]), None, folder)
                    (job, photo), = photos
                    factory.alter_mesh_or_room(job, photo, row['distanceM'])
                    jobs.append(job)
                    scans.append(row)
            (folder/'jobs').write_text(''.join(json.dumps(j)+'\n' for j in jobs))
            seen = output/f'seen-{start}.jsonl'
            subprocess.run([work/'vision', folder/'jobs', seen], check=True)
            assert sorted(json.loads(line)['id'] for line in seen.read_text().splitlines()) == sorted(j['id'] for j in jobs)
            (output/f'scans-{start}.jsonl').write_text(''.join(json.dumps(s)+'\n' for s in scans))


if __name__ == '__main__': main(Path(sys.argv[1]), Path(sys.argv[2]))
