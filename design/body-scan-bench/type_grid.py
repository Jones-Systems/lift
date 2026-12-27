"""Balanced stress cases. See BODY-TYPES.md for dimension sources and extrapolations."""
from itertools import product

import numpy as np

from bodies import Factory
from people import LENGTHS, survey
from scans import SETS, choose

# Independent generation streams. The split also excludes the separate draw in NO-RESULT.md.
SETS_TYPES = {'types-dev': (9214703, 3), 'types-held': (5986231, 2)}
SEX = ('female', 'male')
HEIGHT = ((140, 155), (156, 184), (185, 205))
ARM = ((-13, -7), (-6, 6), (7, 13))
LEG = ((-6, -3.5), (-3, 3), (3.5, 6))
SIZE = ((18, 21), (22, 29), (30, 39), (45, 49))
# NHANES 2021–23 adult medians, 5th/50th/85th/95th waist and hip girths (cm).
GIRTH = {'female': (161.2, [73.8, 95.7, 116.9, 129.2], [89.7, 106.8, 126, 138.4]),
         'male': (175.2, [79.3, 100.9, 119.8, 133.2], [89.5, 103.6, 115.8, 129.1])}


def available(data, name):
    people = survey(data)
    key = lambda p: (p['sex'], p['id'])
    used = {key(p) for old in SETS for p in choose(people, old)}
    draw = np.random.default_rng(825317)
    for sex in ('male', 'female'):
        pool = [p for p in people if p['sex'] == sex and key(p) not in used]
        used.update(key(p) for p in draw.choice(pool, 70, replace=False))
    # Partition before sampling so neither seed can draw the other's templates.
    rng = np.random.default_rng(SETS_TYPES[name][0])
    pools = {}
    for sex in SEX:
        pool = [p for p in people if p['sex'] == sex and key(p) not in used]
        assert len(set(map(key, pool))) == len(pool)
        pools[sex] = pool[int(name == 'types-held')::2]
        rng.shuffle(pools[sex])
    return pools


def dimensions(template, cell, rng):
    """Preserve the template's segment splits, hand contribution and approximate torso proportions."""
    _, h, a, l, b = cell
    height = rng.uniform(*HEIGHT[h])
    span = 1.118*height - 15.55 + rng.uniform(*ARM[a])
    leg = .4705*height + 1.13 + rng.uniform(*LEG[l])
    bmi = rng.uniform(*SIZE[b])
    ratio = height/template['stature']
    row = {k: template[k]*ratio for k in LENGTHS}
    # Use a common head/foot allowance, retaining some of the template variation.
    allowance = height - row['torso'] - row['thigh'] - row['shin']
    row['torso'] = height - leg - (.25*allowance + .75*.23*height)
    for k in ('thigh', 'shin'):
        row[k] = leg*template[k]/(template['thigh'] + template['shin'])
    change = (span - template['span']*ratio)/(2*(row['upper'] + row['fore']))
    for k in ('upper', 'fore'):
        row[k] *= 1 + change

    reference, waist, hip = GIRTH[template['sex']]
    build = np.array(template['build']).reshape(3, 2)
    # Pair marginal percentiles as stress targets. Extrapolate the top bin and scale
    # girths as sqrt(height) at constant nominal BMI (volume proportional to height²).
    girths = np.array([waist[b], hip[b]])*np.sqrt(height/reference)*rng.uniform(.97, 1.03)
    if b == 3:
        girths *= 1.06
    # At the large end the Army template's typically narrow abdomen is a poor
    # guide. Blend toward the depth/width ratios seen at BMI 33–38.
    if b >= 2:
        build[:2, 1] = .3*build[:2, 1] + .7*build[:2, 0]*[.78, .75 if template['sex'] == 'male' else .71]
    current = np.pi*np.sqrt((build[:2]**2).mean(axis=1))
    build[:2] *= (girths/current)[:, None]
    build[2] *= np.sqrt(ratio*girths[0]/current[0])
    if b >= 2:
        build[2] = .3*build[2] + .7*build[0]*[.84, 1.0 if template['sex'] == 'male' else 1.09]
    return dict(row, id=template['id'], sex=template['sex'], span=span, bmi=bmi, build=build.flatten().tolist())


def grid(data, name):
    seed, cycles = SETS_TYPES[name]
    pools = available(data, name)
    # Each six-person block shares a scene and poses. Offsets walk every factorial cell once per cycle.
    for cycle in range(cycles):
        for block, (a, l, b) in enumerate(product(range(3), range(3), range(4))):
            scene = cycle*36 + block
            for j in range(6):
                cell = (j % 2, j % 3, (a+j) % 3, (l+j) % 3, (b+2*j) % 4)
                rng = np.random.default_rng([seed, scene, j, 11])
                row = dimensions(pools[SEX[cell[0]]].pop(), cell, rng)
                yield scene, j, cell, row


class StressFactory(Factory):
    """Fit at normal stature to avoid stretching only the neck on very short or tall bodies."""

    def person(self, row, rng):
        factor = row['stature']/172.6
        scaled = {**row, **{k: row[k]/factor for k in LENGTHS}, 'build': np.array(row['build'])/factor}
        person = super().person(scaled, rng)
        person.update(row=row, factor=factor)
        # Fit girths and fingertips on the neutral mesh, before any clothing or stand.
        neutral = dict(arms=dict(l=(0, 0, 0), r=(0, 0, 0)), shoulders=dict(l=0, r=0))
        skin, joints = super().pose(person, **neutral)
        skin *= factor
        wrist = (joints['leftWrist'][0] - joints['rightWrist'][0])*factor
        hands = (row['span'] - wrist)/(np.ptp(skin[:, 0]) - wrist)
        for side in 'lr':
            person['scale'][f'scale_{side}_hands'] = np.log2(hands)
        # Smoothly transfer the remaining width and depth correction along the torso.
        x, y, _ = self.plain.T
        levels = [90, 106, 127]
        rings = [(np.abs(y-level) < 1.3) & (np.abs(x) < 22) for level in levels]
        extent = lambda v: np.array([np.ptp(v[ring][:, [0, 2]], axis=0) for ring in rings])
        target = np.array(row['build']).reshape(3, 2)[[1, 0, 2]]
        gain = target/extent(skin)
        # Constrain the section between the abdomen and chest too. The clipped
        # shape model otherwise leaves a conspicuous hollow on large bodies.
        if row['bmi'] >= 30:
            levels.insert(2, 117)
            under = skin[(np.abs(y-117) < 1.3) & (np.abs(x) < 22)]
            between = (.45*target[1] + .55*target[2])/np.ptp(under[:, [0, 2]], axis=0)
            gain = np.insert(gain, 2, between, axis=0)
        fade = np.clip((30 - np.abs(x))/8, 0, 1)
        person['gain'] = np.stack([np.interp(y, [54, *levels, 145], [1, *g, 1]) for g in gain.T], 1)
        person['gain'] = (person['gain'] - 1)*fade[:, None]
        skin, _ = self.pose(person, **neutral)
        lengths = np.array(self.lengths(self.model.state(person['scale'])[0]))*factor
        miss = np.abs(lengths - [row[k] for k in LENGTHS[:-1]])
        person['audit'] = dict(bones=float(miss.max()), stature=float(np.ptp(skin[:, 1]) - row['stature']),
                               span=float(np.ptp(skin[:, 0]) - row['span']),
                               breadth=(extent(skin) - target).flatten().tolist())
        return person

    def pose(self, person, *args, **kwargs):
        skin, joints = super().pose(person, *args, **kwargs)
        # Centre each correction on the body's midline so a lean doesn't move the whole body.
        hip = (joints['leftHip'] + joints['rightHip'])/2
        shoulder = (joints['leftShoulder'] + joints['rightShoulder'])/2
        centre = hip + ((skin[:, 1:2] - hip[1])/(shoulder[1] - hip[1]))*(shoulder - hip)
        skin[:, [0, 2]] += (skin - centre)[:, [0, 2]]*person['gain']
        return skin*person['factor'], {k: p*person['factor'] for k, p in joints.items()}
