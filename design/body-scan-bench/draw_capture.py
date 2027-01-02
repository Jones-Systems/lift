"""Redraws bench photos with one thing about the capture changed, as jobs for vision.swift. See CAPTURE.md.

The body, its pose, its clothes and every random draw stay the same, so a changed photo is matched to its control.
usage: python3 draw_capture.py <work> <output folder> <plan.json>
The plan is a list of {"set": "natural", "i": 0} or {"set": "grid", "scene": 0, "stand": 1, "tone": 7}, each with "ask": a name in ASKS.
A natural item can also carry "weight", how many people it stands for, and "unchanged", when the ask being tested would change nothing.
"""
import json, sys
from pathlib import Path
import numpy as np
from draw_types import jsonl, visit
from people import survey
from scans import SETS, SKIN, Factory, Wardrobe, choose, rotation, scan
from type_grid import SETS_TYPES, StressFactory, grid

FRONT = dict(key=900., ambient=1.0)
# What a person is asked to do, as a change to the drawing. Names joined by "+" are applied in order.
ASKS = {
    'today': {},
    'lamp': dict(light=FRONT, source=[.9, 2.2, 3.0]),          # every light on, and a lamp or window beside the phone
    'halflamp': dict(light=dict(key=500., ambient=.7), source=[1.6, 2.0, 3.0]),
    'plain': dict(plain=.82),                                  # nothing behind, a light wall at least 1 m away
    'expose': dict(ev=2.),                                     # the camera's exposure set for the person, so the wall washes out
    'gain': dict(ev=2.), 'gain1': dict(ev=1.),
    'bright': dict(person=4.),                                 # only the person is brighter
    'noisy': dict(shot=1.1e-3),                                # an ordinary room's noise and blur; photos without this have no noise
    'dimnoisy': dict(shot=1.2e-2),                             # a dim room's
    'up1': dict(ev=1., boost=1.),                              # the meter wrong by a whole stop, on someone who needed nothing
    'darkhair': dict(hair=0),
    'again': dict(again=1),                                    # the next frame of the same burst
    'metered': dict(meter=.2),                                 # brightened, by up to 2 EV, until the person's skin is mid-grey
    'half': dict(meter=.2, share=.5),                          # the same, when the phone manages half of it
    'far': dict(distance=3.2), 'mid': dict(distance=2.8),
    'level': dict(level=.5),                                   # the phone half as far from level, and from hip height
    'line': dict(arms=.5), 'halfline': dict(arms=.75),         # arms half as far out of line with the shoulders
}


class Straighter(Factory):
    """Moves the arms toward straight out to the sides, by the share the person manages."""
    share = 1.

    def pose(self, person, arms, shoulders, **kwargs):
        if 'hip' in person and self.share != 1:
            arms = {s: tuple(a*self.share for a in arms[s]) for s in arms}
        return super().pose(person, arms, shoulders, **kwargs)


class StraighterStress(Straighter, StressFactory):
    pass


def project(job, photo, pose):
    """New truth for a camera that moved around the same body."""
    old, camera = np.reshape(job['camera']['pose'], (4, 4)).T, job['camera']
    w, h, f = camera['w'], camera['h'], camera['f']
    truth = {}
    for name, (x, y, z) in photo['truth'].items():
        world = old @ [(x-.5)*w*z/f, (.5-y)*h*z/f, -z, 1]
        c = np.linalg.inv(pose) @ world
        truth[name] = [float(.5 + f*c[0]/-c[2]/w), float(.5 - f*c[1]/-c[2]/h), float(-c[2])]
    off = [photo[k] - v for k, v in zip(('pitch', 'roll'), gravity(old))]  # keep the level's own error
    pitch, roll = gravity(pose)
    camera['pose'] = [float(v) for v in pose.T.reshape(-1)]
    photo.update(truth=truth, depth={k: v[2] for k, v in truth.items()}, pitch=pitch+off[0], roll=roll+off[1])


def gravity(pose):
    down = pose[:3, :3].T @ [0, -1., 0]
    return [float(np.degrees(np.arctan2(down[i], -down[1]))) for i in (2, 0)]


def skin_light(skin, job):
    """About how bright the person's skin comes out, 0 to 1 in linear light. The bench exposes for the whole middle of the photo."""
    light = lambda c: float(np.array(c)**2.2 @ [.2126, .7152, .0722])
    room = .6*light(job['room']['wallColor']) + .25*light(job['room']['floorColor']) + .15*light(skin)
    return .3*light(skin)/room*2**job['light']['ev']


def grain(shot, brightness):
    """Width of an even noise with the spread that Brooks et al. (CVPR 2019, eq. 1 and 3) give a pixel this bright."""
    read = np.exp(2.18*np.log(shot) + 1.2)
    return float(np.sqrt(12*(read + shot*brightness)))


def exposure_for(skin, job, target, seed):
    """Extra exposure for a meter on the person. The bench exposes for the whole middle of the photo, mostly wall and floor.

    Brightness is estimated from surface colours, so the meter is given a random error of half a stop. It never darkens.
    """
    return float(np.clip(np.log2(target/skin_light(skin, job)) + np.random.default_rng([849201, seed]).normal(0, .5), 0, 2))


def ask(job, photo, hip, change, skin, seed):
    """Applies everything that leaves the body where it is."""
    light, room = job['light'], job['room']
    light.update(change.get('light', {}))
    if 'source' in change: light['from'] = change['source']
    if 'plain' in change:
        room.update(things=[], wall=max(room['wall'], 1.), wallColor=[change['plain']]*3)
    boost = change.get('boost', 0)
    if 'shot' in change: light['grain'] = grain(change['shot'], skin_light(skin, job))
    light['ev'] += change.get('ev', 0)
    if 'meter' in change:
        boost = exposure_for(skin, job, change['meter'], seed)*change.get('share', 1)
        light['ev'] += boost; photo['extraEV'] = boost
    if 'grain' in light:
        # Charge the extra exposure twice: as pure gain, which multiplies the noise, and as a longer shutter, which smears.
        # Hands drifting 10 cm/s, about the most the live guide lets pass as still, smear 0.9 px in 1/60 s at 2.6 m.
        light['grain'] *= 2**boost
        light['blur'] = float(np.hypot(light['blur'], .26*2**boost))
    if 'again' in change: light['seed'] += 40*change['again']
    pose = np.reshape(job['camera']['pose'], (4, 4)).T.copy()
    if 'distance' in change: pose[2, 3] = change['distance'] + change.get('jitter', 0)
    if 'level' in change:
        share = change['level']
        t = pose[:3, :3]
        aim = np.degrees(np.arctan2(t[0, 2], t[2, 2]))
        pitch = np.degrees(np.arcsin(-t[1, 2])); roll = np.degrees(np.arctan2(t[1, 0], t[1, 1]))
        pose[:3, :3] = rotation(pitch*share, roll*share, aim)
        pose[1, 3] = hip + (pose[1, 3]-hip)*share
    project(job, photo, pose)
    if change.get('person'):
        mesh = np.fromfile(job['mesh'], '<f4').reshape(3, -1, 3)
        mesh[2] = np.minimum(mesh[2]*change['person'], 1)
        job['mesh'] = job['mesh'].replace('.mesh', '-bright.mesh')
        mesh.tofile(job['mesh'])


def merged(name):
    change = {}
    for part in name.split('+'): change.update(ASKS[part])
    return change


class Studio:
    def __init__(self, work, folder):
        self.work, self.folder = work, folder
        self.plain, self.stress = Straighter(work/'data'), StraighterStress(work/'data')
        self.wardrobe = Wardrobe(self.plain)
        self.natural = choose(survey(work/'data'), 'dev-more')
        self.grid = {(scene, j): (cell, row) for scene, j, cell, row in grid(work/'data', 'types-dev')}
        self.plain.model.faces.astype('<u4').tofile(folder/'faces.bin')

    def draw(self, item):
        """One photo and what is known about it."""
        change, body = merged(item['ask']), {}
        factory = self.plain if item['set'] == 'natural' else self.stress
        factory.share = 1.
        if item['set'] == 'natural':
            i, seed = item['i'], SETS['dev-more']['seed']
            person = factory.person(self.natural[i], np.random.default_rng([seed, i]))
            person['hip'] = factory.pose(person, dict(l=(0, 0, 0), r=(0, 0, 0)), dict(l=8, r=8))[1]['leftHip'][1]/100
            options = dict(SETS['dev-more'])
            if 'hair' in change: options['wear'] = dict(hair=change['hair'])
            factory.share = change.get('arms', 1.)
            [(job, photo)], info = scan(factory, self.wardrobe, person, f'n{i:03d}', options,
                                        np.random.default_rng([seed, i, 0]), None, str(self.folder))
            body = dict(person=f'n{i:03d}', stand=1)
        else:
            seed, scene, k = SETS_TYPES['types-dev'][0], item['scene'], item['stand'] - 1
            j = int(np.random.default_rng([seed, scene, 31]).integers(6))
            cell, row = self.grid[scene, j]
            person = factory.person(row, np.random.default_rng([seed, scene, j, 12]))
            person['hip'] = .90
            factory.share = change.get('arms', 1.)
            jobs, info = visit(factory, self.wardrobe, person, self.folder, seed, scene, j, cell, f'tone{item["tone"]}',
                               dict(hair=change['hair']) if 'hair' in change else {})
            Path(jobs[1-k]['mesh']).unlink()
            job, photo = jobs[k], info['photos'][k]
            change = dict(change, jitter=photo['distanceM'] - 2.6)
            body = dict(stand=k+1)
        ask(job, photo, person['hip'], change, SKIN[info['wear']['skin']], item.get('i', item.get('scene')))
        mesh = Path(job['mesh'])
        name = f'{info["scan"].split("-tone")[0]}-t{item.get("tone", info["wear"]["skin"]+1)}-s{body["stand"]}-{item["ask"]}'
        mesh.rename(self.folder/f'{name}.mesh')
        for old in self.folder.glob(f'{mesh.stem.removesuffix("-bright")}.mesh'): old.unlink()
        job.update(id=name, mesh=f'{name}.mesh', faces='faces.bin', skipMirror=True)
        photo.update(id=name, stand=body['stand'])
        info.update(body, weight=item.get('weight', 1), unchanged=item.get('unchanged', False), distanceM=float(np.reshape(job['camera']['pose'], (4, 4))[3, 2]), photos=[photo], scan=name, ask=item['ask'], tone=info['wear']['skin']+1, set=item['set'],
                    light=job['light'], things=len(job['room']['things']), wall=job['room']['wallColor'])
        return job, info


def main(work, folder, plan):
    folder.mkdir(parents=True, exist_ok=True)
    studio = Studio(work, folder)
    jobs, infos = zip(*map(studio.draw, plan))
    jsonl(folder/'jobs.jsonl', jobs)
    jsonl(folder/'scans-0.jsonl', infos)


if __name__ == '__main__':
    main(Path(sys.argv[1]), Path(sys.argv[2]), json.loads(Path(sys.argv[3]).read_text()))
