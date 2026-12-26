"""Puts one person's lengths and build on the body model, exactly, then poses and dresses them."""
import numpy as np
from mhr import MHR
from people import LENGTHS

SCALES = ('scale_uplegs', 'scale_lowlegs', 'scale_uparms', 'scale_lowarms', 'scale_shoulder_width', 'scale_hip_width',
          'scale_spine_length', 'scale_neck_length')
JOINTS = (('uparm', 'Shoulder'), ('lowarm', 'Elbow'), ('wrist', 'Wrist'), ('upleg', 'Hip'), ('lowleg', 'Knee'), ('foot', 'Ankle'))
DEG = np.pi/180


class Factory:
    def __init__(self, folder):
        self.model = model = MHR(folder)
        self.at = model.joint
        state = model.state({})
        self.bone = np.array(model.names)[model.bones[np.arange(len(model.bones)), model.weights.argmax(1)]]
        self.plain = model.skin(state, model.base)
        middle = (self.plain[:, 1] > 150) & (np.abs(self.plain[:, 0]) < 2)
        self.nose = int(np.where(middle)[0][self.plain[middle][:, 2].argmax()])
        # Build to shape: a linear Gaussian model of six body breadths and depths, learnt from random shapes.
        random = np.random.default_rng(7).normal(size=(260, 20))
        builds = np.array([self.build(np.r_[c, np.zeros(25)]) for c in random])
        self.mean = builds.mean(0)
        self.gain = np.linalg.lstsq(random, builds - self.mean, rcond=None)[0].T

    def build(self, shape):
        points = self.plain + np.tensordot(np.asarray(shape[:20], np.float32), self.model.shapes[:20], 1)
        trunk, out = np.abs(self.plain[:, 0]) < 22, []
        for y in (106, 90, 127):  # waist, hips, chest
            ring = points[(np.abs(self.plain[:, 1] - y) < 1.3) & trunk]
            out += [np.ptp(ring[:, 0]), np.ptp(ring[:, 2])]
        return np.array(out)

    def shape(self, row, rng):
        build = np.array(row['build'])*(172.6/row['stature'])
        K = self.gain.T @ np.linalg.inv(self.gain @ self.gain.T + np.eye(6))
        body = K @ (build - self.mean)
        body = body + (np.eye(20) - K @ self.gain) @ rng.normal(size=20)*.5
        face = rng.normal(size=20)*.8
        return np.r_[np.clip(body, -3, 3), face, rng.normal(size=5)*.5]

    def lengths(self, P):
        at = lambda name: P[self.at[name]]
        gap = lambda a, b: np.linalg.norm(at(a) - at(b))
        shoulder, hip = (at('l_uparm') + at('r_uparm'))/2, (at('l_upleg') + at('r_upleg'))/2
        return [gap('l_upleg', 'l_lowleg'), gap('l_lowleg', 'l_foot'), gap('l_uparm', 'l_lowarm'), gap('l_lowarm', 'l_wrist'),
                gap('l_uparm', 'r_uparm'), gap('l_upleg', 'r_upleg'), np.linalg.norm(shoulder - hip)]

    def person(self, row, rng):
        """Solves the model's scales so that every joint length and the height match the survey row."""
        rest = self.model.rest(self.shape(row, rng))
        want, scale = np.array([row[k] for k in LENGTHS]), np.zeros(8)

        def measure(scale):
            state = self.model.state(dict(zip(SCALES, scale)))
            return np.array(self.lengths(state[0]) + [np.ptp(self.model.skin(state, rest)[:, 1])])
        for _ in range(4):
            now = measure(scale)
            slope = np.array([(measure(scale + np.eye(8)[i]*.05) - now)/.05 for i in range(8)]).T
            scale = scale + np.linalg.solve(slope + 1e-9*np.eye(8), want - now)
        miss = np.abs(measure(scale) - want).max()
        assert miss < .1, f'{row["id"]} is {miss:.2f} cm off'
        return dict(row=row, rest=rest, scale=dict(zip(SCALES, scale)), arms={})

    def pose(self, person, arms, shoulders, yaw=0, lean=0, side_lean=0, knee=0, stance=0, spine=0, head=0):
        """Skin and joints of a standing person, in cm with the floor at zero. Angles are in degrees.

        arms: for each side, how far the arm is raised above level, brought forward, and bent at the elbow.
        """
        q = {**person['scale'], 'spine_bend0': spine*DEG, 'neck_bend': head*DEG}
        for side, sign in (('l', 1), ('r', -1)):
            up, forward, bend = arms[side]
            q[f'{side}_clavicle_ry'] = shoulders[side]*DEG
            aim = lambda e, f: np.array([sign*np.cos(e*DEG)*np.cos(f*DEG), np.sin(e*DEG), np.cos(e*DEG)*np.sin(f*DEG)])
            upper, fore = aim(up, forward), aim(up + bend*.3, forward + bend)
            keys = [f'{side}_uparm_ry', f'{side}_uparm_rz', f'{side}_uparm_twist', f'{side}_elbow_bend']
            kept, wrist = (side, up > -45), self.at[f'{side}_wrist']

            def miss(x):
                P = self.model.chain({**q, **dict(zip(keys, x))}, wrist)
                a, b, c = (P[self.at[f'{side}_{n}']] for n in ('uparm', 'lowarm', 'wrist'))
                return np.r_[(b - a)/np.linalg.norm(b - a) - upper, (c - b)/np.linalg.norm(c - b) - fore, x*.02]
            x = person['arms'].get(kept, np.zeros(4))
            for _ in range(12):
                now = miss(x)
                if np.abs(now[:6]).max() < .004: break
                slope = np.array([(miss(x + np.eye(4)[i]*1e-3) - now)/1e-3 for i in range(4)]).T
                x = x + np.clip(np.linalg.lstsq(slope, -now, rcond=None)[0], -.6, .6)
            person['arms'][kept] = x
            q.update(dict(zip(keys, x)))
            q.update({f'{side}_upleg_ry': -stance*DEG, f'{side}_upleg_rz': -knee/2*DEG, f'{side}_knee_bend': knee*DEG})
        state = self.model.state(q)
        c, s = np.cos(yaw*DEG), np.sin(yaw*DEG)
        a, b = lean*DEG, side_lean*DEG
        whole = (np.array([[c, 0, s], [0, 1, 0], [-s, 0, c]])
                 @ (np.array([[1, 0, 0], [0, np.cos(a), -np.sin(a)], [0, np.sin(a), np.cos(a)]])
                    @ np.array([[np.cos(b), -np.sin(b), 0], [np.sin(b), np.cos(b), 0], [0, 0, 1]])))
        skin, P = self.model.skin(state, person['rest']) @ whole.T, state[0] @ whole.T
        left, right = P[self.at['l_foot']], P[self.at['r_foot']]
        floor = np.array([(left[0] + right[0])/2, skin[:, 1].min(), (left[2] + right[2])/2])
        skin, P = skin - floor, P - floor
        joints = {'nose': skin[self.nose]}
        for side, name in (('l', 'left'), ('r', 'right')):
            for bone, part in JOINTS: joints[name + part] = P[self.at[f'{side}_{bone}']]
        return skin, joints
