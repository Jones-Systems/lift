"""Turns people into photos: the pose, clothes, room, light and camera of a two-photo scan at home.

Everything drawn here is an assumption about home use; the README lists them. Clothes change what the camera sees and
never the joints. usage: python3 scans.py <work> <set> <part> <parts>
"""
import json, pathlib, sys
import numpy as np
from bodies import Factory
from mhr import normals
from people import LENGTHS, group, survey

# People, scans per person, repeat type, shots per view, views and seed. The original held sets are now development data.
SETS = {
    'dev': dict(people=120, scans=1, shots=3, views=('front', 'side'), seed=101),
    'dev-more': dict(people=400, scans=1, shots=1, views=('front',), seed=303),
    'dev-rounds': dict(people=60, scans=3, repeat='round', shots=1, views=('front',), seed=505),
    'dev-days': dict(people=24, scans=6, repeat='day', shots=1, views=('front',), seed=404),
    'dev-wall': dict(people=200, scans=1, shots=1, views=('front',), seed=303, wall=True),
    'held': dict(people=120, scans=1, shots=3, views=('front', 'side'), seed=202),
    'held-rounds': dict(people=200, scans=3, repeat='round', shots=1, views=('front',), seed=606),
    'held-wall': dict(people=200, scans=1, shots=1, views=('front',), seed=606, wall=True),
    'held-days': dict(people=60, scans=3, repeat='day', shots=1, views=('front',), seed=707),
    'fresh-rounds': dict(people=500, scans=2, repeat='round', shots=1, views=('front',), seed=262512),
}
SKIN = [(.96, .87, .81), (.93, .80, .70), (.86, .68, .54), (.74, .55, .41), (.55, .38, .27), (.36, .24, .17), (.24, .16, .12)]
CLOTH = [(.08, .08, .09), (.16, .19, .28), (.45, .46, .48), (.85, .85, .84), (.55, .13, .14), (.12, .30, .26), (.24, .34, .60), (.80, .72, .20)]
HAIR = [(.07, .05, .04), (.18, .11, .07), (.40, .27, .15), (.72, .57, .34), (.55, .54, .52)]
WIDTH, HEIGHT, CHIN_DOWN = 1512, 2016, 4


def outfit(sex, rng):
    top = (rng.choice(['bare', 'fitted', 'tshirt'], p=[.35, .3, .35]) if sex == 'male'
           else rng.choice(['bra', 'fitted', 'tshirt'], p=[.35, .35, .3]))
    pick = lambda options: int(rng.integers(len(options)))
    return dict(top=str(top), bottom=str(rng.choice(['shorts', 'leggings', 'loose'], p=[.4, .3, .3])), shoes=bool(rng.random() < .5),
                skin=pick(SKIN), top_color=pick(CLOTH), bottom_color=pick(CLOTH), shoe_color=pick(CLOTH), hair=pick(HAIR),
                hair_length=float(rng.uniform(0, 1.0) if sex == 'female' else rng.uniform(0, .3)), loose=float(rng.uniform(.4, 1)),
                hem=float(rng.uniform(.35, .85)), seed=int(rng.integers(1 << 30)))


class Wardrobe:
    def __init__(self, factory):
        self.plain = factory.plain
        has = lambda *names: np.array([any(name in bone for name in names) for bone in factory.bone])
        self.arm = has('uparm', 'lowarm', 'wrist', 'thumb', 'index', 'middle', 'ring', 'pinky')
        self.upper_arm, self.head = has('uparm'), has('head', 'eye', 'jaw', 'teeth', 'tongue')
        self.foot = has('foot', 'ball', 'subtalar', 'talocrural', 'transversetarsal')
        self.shin, self.thigh = has('lowleg'), has('upleg')
        self.trunk = ~(self.arm | self.head | self.foot | self.shin | self.thigh)

    def dress(self, skin, normal, wear):
        """Moves the skin out by the cloth and gives each point a colour."""
        x, y, z = self.plain.T
        seed = wear['seed']
        color = np.tile(np.array(SKIN[wear['skin']]), (len(skin), 1))
        color *= 1 + .05*np.sin(x*1.3 + seed % 7)[:, None]*np.cos(y*.9)[:, None]
        wrinkle = .6 + .4*(.5 + .5*np.sin(x*.55 + seed % 11)*np.sin(y*.37 + seed % 5)*np.cos(z*.5))
        out = np.zeros(len(skin))
        if wear['bottom'] == 'leggings':
            where, thick = (self.thigh | self.shin | (self.trunk & (y < 101))) & (y > 14), .15
        else:
            where = (self.thigh & (y > 90 - 41*wear['hem'])) | (self.trunk & (y < 101))
            thick = .3 if wear['bottom'] == 'shorts' else 2.6*wear['loose']*np.clip((101 - y)/14, 0, 1)
        color[where], out = CLOTH[wear['bottom_color']], np.where(where, thick*wrinkle, out)
        if wear['top'] == 'bra': where, thick = self.trunk & (y > 119) & (y < 131), .2
        elif wear['top'] == 'fitted': where, thick = self.trunk & (y > 100) & (y < 143) & ~((np.abs(x) > 14) & (y > 141)), .25
        elif wear['top'] == 'tshirt':
            where = (self.trunk & (y > 93) & (y < 144)) | (self.upper_arm & (np.hypot(x, y - 141.9) < 27))
            thick = 2.2*wear['loose']*np.clip((146 - y)/16, .15, 1)
        else: where, thick = np.zeros(len(skin), bool), 0
        color[where], out = CLOTH[wear['top_color']], np.where(where, np.maximum(out, thick*wrinkle), out)
        if wear['shoes']:
            where = self.foot & (y < 9)
            color[where], out = CLOTH[wear['shoe_color']], np.where(where, .7, out)
        where = self.head & ((y > 166.5) | ((z < 6) & (y > 153 - 8*wear['hair_length'])))
        color[where], out = HAIR[wear['hair']], np.where(where, .4 + 2.2*wear['hair_length'], out)
        mouth = self.head & (z > 12) & (np.abs(y - 157.0) < .9) & (np.abs(x) < 2.4)
        color[mouth] *= (.85, .55, .55)
        color[self.head & (z > 9) & (np.abs(y - 165.2) < .5) & (np.abs(x) > 1.2) & (np.abs(x) < 5)] = np.array(HAIR[wear['hair']])*.8
        return skin + normal*out[:, None], color


def rotation(pitch, roll, aim):
    p, r, y = np.radians([pitch, roll, aim])
    return (np.array([[np.cos(y), 0, np.sin(y)], [0, 1, 0], [-np.sin(y), 0, np.cos(y)]])
            @ np.array([[1, 0, 0], [0, np.cos(p), -np.sin(p)], [0, np.sin(p), np.cos(p)]])
            @ np.array([[np.cos(r), -np.sin(r), 0], [np.sin(r), np.cos(r), 0], [0, 0, 1]]))


def room_and_light(rng):
    color = lambda values, low, high: [float(v) for v in np.clip(values, low, high)]
    kelvin = float(rng.uniform(3000, 6800))
    room = dict(wall=float(rng.uniform(.4, 2.6)), ceiling=float(rng.uniform(2.35, 2.9)), seed=int(rng.integers(1 << 20)),
                floor=str(rng.choice(['wood', 'tile', 'carpet'])),
                floorColor=color(np.array([.62, .5, .38])*rng.uniform(.5, 1.4) + rng.normal(0, .06, 3), .08, .95),
                wallColor=color(rng.uniform(.45, .95) + rng.normal(0, .035, 3), .2, .98), things=[])
    for _ in range(int(rng.integers(0, 6))):
        size = [float(rng.uniform(.2, 1.3)), float(rng.uniform(.2, 2.0)), float(rng.uniform(.05, .3))]
        room['things'].append(dict(size=size, at=[float(rng.uniform(-2, 2)), size[1]/2 if rng.random() < .6 else float(rng.uniform(1, 1.9)),
                                                  -room['wall'] + size[2]/2], color=[float(v) for v in rng.uniform(.08, .9, 3)]))
    around = float(rng.uniform(0, 2*np.pi))
    light = dict(ambient=float(rng.uniform(.35, 1.1)), key=float(rng.uniform(150, 900)), kelvin=kelvin)
    light['from'] = [2.5*np.cos(around), float(rng.uniform(1.8, 2.3)), 2.2 + 1.5*np.sin(around)]
    light.update(blur=float(rng.uniform(.3, 1.6)), ev=float(rng.normal(0, .35)), balance=float(rng.uniform(.6, .95)), noise=float(rng.uniform(.01, .07)))
    return room, light


def scan(factory, wardrobe, person, name, options, rng, again, folder):
    """One visit to the camera. `again` draws what changes when the same person steps away and comes back."""
    row, normal = person['row'], lambda generator, spread: float(generator.normal(0, spread))
    wear = outfit(options.get('outfit_sex', row['sex']), rng)
    wear.update(options.get('wear', {}))
    if 'hip' not in person:
        person['hip'] = factory.pose(person, dict(l=(0, 0, 0), r=(0, 0, 0)), dict(l=8, r=8))[1]['leftHip'][1]/100
    lens = float(rng.choice([24, 26]))
    focal = lens/43.267*np.hypot(WIDTH, HEIGHT)
    distance = float(rng.uniform(1.6, 3.2))
    camera_height = person['hip'] + normal(rng, .09)
    pitch, roll, aim, across = normal(rng, 1.3), normal(rng, 1.0), normal(rng, 2.0), normal(rng, .05)
    facing = 1 if rng.random() < .5 else -1
    room, light = room_and_light(rng)
    if 'camera' in options:
        distance, camera_height, pitch = options['camera']
        roll, aim, across = 0., 0., 0.
        focal = 24/43.267*np.hypot(WIDTH, HEIGHT)
        light['ev'] += options.get('exposure', 0)
    if again is not None:
        rng = again
        distance += normal(rng, .08)
    n = lambda spread: normal(rng, spread)
    stance = {view: dict(yaw=n(4.0) if view == 'front' else facing*90 + n(6.0), lean=n(1.3), side_lean=n(.8), knee=abs(n(2.5)),
                         stance=float(rng.uniform(-8, 2)), spine=n(2.0), head=CHIN_DOWN + n(4.0)) for view in ('front', 'side')}
    arms = dict(front={s: [n(4.5), n(6.0), abs(n(7.0))] for s in 'lr'})
    arms['side'] = {s: [-82 + n(4), 12 + n(9), abs(n(12))] for s in 'lr'}
    shoulders = dict(front={s: float(np.clip(rng.normal(8, 3), 0, 15)) for s in 'lr'}, side=dict(l=-3, r=-3))
    if options.get('wall'):  # back, head and hands touch a wall: less sway in every direction, and the hands sit a little behind the shoulders
        for key, share in (('yaw', .3), ('lean', .3), ('side_lean', .6), ('spine', .4)): stance['front'][key] *= share
        stance['front']['head'] = CHIN_DOWN + (stance['front']['head'] - CHIN_DOWN)*.5
        for arm in arms['front'].values(): arm[1] = -6 + arm[1]/3
        room['wall'] = .16
    photos = []
    for view in options['views']:
        if view == 'side': camera_height, pitch, roll = camera_height + n(.01), pitch + n(.4), roll + n(.3)  # the phone gets nudged
        for shot in range(options['shots']):
            sway = {k: v + n(.5) for k, v in stance[view].items()}
            skin, joints = factory.pose(person, {s: tuple(a + n(.8) for a in arms[view][s]) for s in 'lr'}, shoulders[view], **sway)
            faces = factory.model.faces
            dressed, color = wardrobe.dress(skin, normals(skin, faces), wear)
            photo = f'{name}-{view}-{shot}'
            np.concatenate([(dressed/100).astype('<f4'), normals(dressed, faces).astype('<f4'),
                            (np.clip(color, 0, 1)**2.2).astype('<f4')]).tofile(f'{folder}/{photo}.mesh')
            turn, eye = rotation(pitch, roll, aim), np.array([across, camera_height, distance])
            pose = np.eye(4)
            pose[:3, :3], pose[:3, 3] = turn, eye
            down = turn.T @ np.array([0, -1., 0])  # gravity in the phone's own axes, as FormPhotoMotion.swift reads it
            truth = {}
            for joint, p in joints.items():
                c = turn.T @ (p/100 - eye)
                truth[joint] = [float((WIDTH/2 + focal*c[0]/-c[2])/WIDTH), float((HEIGHT/2 - focal*c[1]/-c[2])/HEIGHT), float(-c[2])]
            job = dict(id=photo, mesh=f'{folder}/{photo}.mesh', faces=f'{folder}/faces.bin', room=room,
                       light={**light, 'seed': int(rng.integers(1, 40))},
                       camera=dict(w=WIDTH, h=HEIGHT, f=float(focal), pose=[float(v) for v in pose.T.reshape(-1)]))
            photos.append((job, dict(id=photo, view=view, pitch=float(np.degrees(np.arctan2(down[2], -down[1])) + n(.25)),
                                     roll=float(np.degrees(np.arctan2(down[0], -down[1])) + n(.25)), f=float(focal), truth=truth,
                                     depth={k: float(p[2]) for k, p in joints.items()})))
    return photos, dict(scan=name, person=row['sex'][0] + row['id'], sex=row['sex'], heightCm=row['stature'], spanCm=row['span'],
                        lengths={k: row[k] for k in LENGTHS}, wear=wear, distanceM=distance, photos=[p for _, p in photos])


def choose(people, name):
    """A different seed alone could select people already seen in a previous run, including repeat visits."""
    options = SETS[name]
    pick, count = np.random.default_rng(options['seed']), options['people']
    if name == 'fresh-rounds':
        key = lambda p: (p['sex'], p['id'])
        used = {key(p) for old in SETS if old.startswith('held') for p in choose(people, old)}
        remaining = [p for p in people if group(p) == 'held' and key(p) not in used]
        pools = [[p for p in remaining if p['sex'] == sex] for sex in ('male', 'female')]
        chosen = [p for pair in zip(*(pick.choice(pool, count//2, False) for pool in pools)) for p in pair]
        assert len(set(map(key, chosen))) == count and used.isdisjoint(map(key, chosen))
        return chosen
    # Preserve the original draw order, including the unused half of each draw.
    everyone = [p for p in people if group(p) == name.split('-')[0]]
    men, women = ([p for p in everyone if p['sex'] == sex] for sex in ('male', 'female'))
    return [p for a, b in zip(pick.choice(len(men), count, False), pick.choice(len(women), count, False)) for p in (men[a], women[b])][:count]


def main(work, name, part, parts):
    options, folder = SETS[name], pathlib.Path(work)/name
    folder.mkdir(parents=True, exist_ok=True)
    factory = Factory(f'{work}/data')
    factory.model.faces.astype('<u4').tofile(folder/'faces.bin')
    wardrobe = Wardrobe(factory)
    chosen = choose(survey(f'{work}/data'), name)
    jobs, scans = [], []
    for i, row in enumerate(chosen):
        if i % parts != part: continue
        person = factory.person(row, np.random.default_rng([options['seed'], i]))
        for k in range(options['scans']):
            rounds = options.get('repeat') == 'round'  # same visit: same clothes, room and phone
            photos, about = scan(factory, wardrobe, person, f'{name.replace("-", "_")}{i:03d}r{k}', options,
                                 np.random.default_rng([options['seed'], i, 0 if rounds else k]),
                                 np.random.default_rng([options['seed'], i, 1, k]) if rounds else None, str(folder))
            jobs += [job for job, _ in photos]
            scans.append(about)
    for kind, rows in (('jobs', jobs), ('scans', scans)):
        (folder/f'{kind}-{part}.jsonl').write_text(''.join(json.dumps(row) + '\n' for row in rows))


if __name__ == '__main__': main(sys.argv[1], sys.argv[2], int(sys.argv[3]), int(sys.argv[4]))
