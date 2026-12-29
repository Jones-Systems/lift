"""Heads for the film "The long road": hair, faces, skin and ageing.

finish(body, eyes, who, age, seed)  dresses one head and returns the new objects.
shape_face(co, who, age)            changes the rest face of one person.

Everything is found from fixed vertex numbers of the shared body mesh
(10582 vertices), so it follows any change made to the body beforehand.
All design numbers are written for one reference head ("canonical", the female
base mesh, metres, facing -Y); two smooth warps carry points to the real head
and back.
"""
import math

import bpy
import numpy as np
from mathutils import Vector
from scipy.interpolate import RBFInterpolator
from scipy.ndimage import gaussian_filter, map_coordinates
from scipy.spatial import cKDTree

NVERT = 10582

# name: (vertex, canonical position) on the middle line
MID = {
    'top': (8063, (0, -.0340, 1.6413)), 'glab': (8022, (0, -.1426, 1.5540)),
    'nasion': (8020, (0, -.1416, 1.5412)), 'bridge': (8017, (0, -.1541, 1.5226)),
    'ntip': (8014, (0, -.1674, 1.5024)), 'subn': (8010, (0, -.1548, 1.4902)),
    'ulip': (8006, (0, -.1569, 1.4725)), 'stom': (7986, (0, -.1496, 1.4667)),
    'llip': (7984, (0, -.1548, 1.4617)), 'mento': (7979, (0, -.1456, 1.4496)),
    'chin': (9282, (0, -.1442, 1.4359)), 'gnath': (7972, (0, -.1289, 1.4215)),
    'throat': (7971, (0, -.0953, 1.4179)), 'fore': (8026, (0, -.1387, 1.5806)),
    'hairl': (9386, (0, -.1192, 1.6122)), 'occ': (8040, (0, .0461, 1.5576)),
    'occhi': (8039, (0, .0351, 1.5953)), 'nape': (9362, (0, .0127, 1.4684)),
    'nape2': (8054, (0, .0175, 1.4258)), 'collar': (9320, (0, -.0697, 1.3751)),
}
# name: (left vertex, right vertex, canonical position of the left one)
SIDE = {
    'wing': (6761, 1628, (.0170, -.1434, 1.4984)), 'mouth': (6832, 1699, (.0255, -.1400, 1.4649)),
    'jaw': (7412, 2279, (.0568, -.0632, 1.4584)), 'jawm': (7054, 1921, (.0441, -.0977, 1.4397)),
    'cheekb': (7898, 2764, (.0631, -.1127, 1.5121)), 'cheek': (7593, 2459, (.0494, -.1269, 1.4849)),
    'eout': (6577, 1444, (.0455, -.1205, 1.5338)), 'einn': (7965, 2831, (.0218, -.1277, 1.5338)),
    'etop': (6720, 1587, (.0356, -.1328, 1.5402)), 'ebot': (6705, 1572, (.0346, -.1312, 1.5291)),
    'binn': (7235, 2102, (.0149, -.1403, 1.5520)), 'bmid': (6908, 1775, (.0350, -.1357, 1.5587)),
    'bout': (6931, 1798, (.0550, -.1212, 1.5515)), 'temple': (7132, 1999, (.0680, -.0888, 1.5558)),
    'eartop': (7865, 2731, (.0798, -.0358, 1.5325)), 'earft': (7756, 2622, (.0723, -.0573, 1.5216)),
    'earfb': (7759, 2625, (.0701, -.0604, 1.4972)), 'lobe': (7848, 2714, (.0725, -.0571, 1.4853)),
    'earbk': (9552, 4256, (.0861, -.0246, 1.5113)), 'mastoid': (7414, 2281, (.0585, -.0285, 1.4830)),
    'side': (9434, 4138, (.0756, -.0442, 1.5735)), 'sideb': (7922, 2788, (.0566, .0219, 1.5648)),
    'necks': (9356, 4067, (.0520, -.0284, 1.4181)), 'sidet': (7603, 2469, (.0481, -.0345, 1.6248)),
    'foreh': (6968, 1835, (.0441, -.1172, 1.5900)),
}
EAR_L = [(7675, 7678), (7683, 7703), (7705, 7714), (7716, 7721), (7723, 7729), (7731, 7750),
         (7752, 7862), (7864, 7884), (9515, 9516), (9519, 9532), (9534, 9538), (9540, 9542),
         (9544, 9546), (9551, 9552), (9554, 9554), (9558, 9558), (9560, 9563), (9623, 9623)]
EAR_R = [(2541, 2544), (2549, 2569), (2571, 2580), (2582, 2587), (2589, 2595), (2597, 2616),
         (2618, 2728), (2730, 2750), (4219, 4220), (4223, 4236), (4238, 4242), (4244, 4246),
         (4248, 4250), (4255, 4256), (4258, 4258), (4262, 4262), (4264, 4267), (4327, 4327)]
NAILS = [(4328, 4372), (9624, 9668)]

AGE = {'young': 0., 'mid': .5, 'older': 1.}
CENTRE = np.array([0., -.045, 1.55])


def _senior(who, age):
    """The two women at the last age, about 75: signs of age that still read when the head is small."""
    return age == 'older' and who in ('hiker', 'dancer')


SKIN = {   # linear base colour, lip colour, warmth of the blush
    'hiker': ((.455, .268, .165), (.400, .165, .120), .9),
    'dancer': ((.565, .355, .245), (.480, .200, .160), 1.),
    'partner': ((.270, .135, .075), (.215, .088, .060), .6),
    'player': ((.100, .046, .026), (.110, .044, .032), .45),
}
IRIS = {'hiker': (.085, .050, .022), 'dancer': (.045, .022, .012),
        'partner': (.032, .015, .008), 'player': (.022, .010, .006)}


def _idx(ranges):
    return np.concatenate([np.arange(a, b + 1) for a, b in ranges])


def _smooth(x, a, b):
    t = np.clip((np.asarray(x, float) - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def _unit(v):
    return v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-12)


# ---------------------------------------------------------------- the face
def shape_face(co, who, age):
    co0 = np.asarray(co, float)
    p = co0.copy()
    a = {'young': 0., 'mid': .5, 'older': 1.35}[age]
    old = _senior(who, age)
    a = 1.75 if old else a

    def at(n):
        return co0[MID[n][0]] if n in MID else co0[SIDE[n][0]]

    X = co0.copy()
    sgn = np.where(X[:, 0] >= 0, 1., -1.)
    X[:, 0] = np.abs(X[:, 0])

    def g(c, sx, sy=None, sz=None):
        c = np.asarray(c, float)
        s = np.array([sx, sy or sx, sz or sx])
        return np.exp(-.5 * (((X - c) / s) ** 2).sum(1))

    off = np.zeros_like(p)      # x is measured outward from the middle line

    def add(w, x=0., y=0., z=0.):
        off[:] += w[:, None] * np.array([x, y, z]) * .001

    zmouth, zchin, ztop = at('stom')[2], at('chin')[2], at('top')[2]
    lateral = _smooth(X[:, 0], .004, .035)
    jaw = lateral * _smooth(X[:, 2], zchin - .028, zchin - .004) * (1 - _smooth(X[:, 2], zmouth, zmouth + .04))
    jaw *= _smooth(-X[:, 1], .035, .065)
    wing, tip, bridge, nas = at('wing'), at('ntip'), at('bridge'), at('nasion')
    G = dict(
        wing=g(wing, .007, .012, .007), tip=g(tip, .009, .012, .008), bridge=g(bridge, .007, .014, .011),
        nas=g(nas, .008, .012, .009), cheekb=g(at('cheekb'), .014, .020, .012), cheek=g(at('cheek'), .013, .020, .013),
        chin=g(at('chin'), .016, .020, .012), brow=g(at('bmid'), .018, .014, .006), glab=g(at('glab'), .014, .012, .008),
        ulip=g(at('ulip'), .016, .010, .0045), llip=g(at('llip'), .016, .010, .005), temple=g(at('temple'), .015, .020, .018),
        fore=g(at('fore'), .035, .020, .018))
    if who == 'hiker':
        add(jaw, x=1.6); add(G['wing'], x=.7); add(G['tip'], x=.4, y=.4, z=-.8); add(G['bridge'], y=-1.6)
        add(G['nas'], y=-1.2); add(G['cheek'], x=2.0, y=-1.2); add(G['chin'], x=1.0, y=.8, z=1.6); add(G['brow'], z=.4)
        add(G['ulip'], y=.5, z=-.3)
    elif who == 'dancer':
        add(jaw, x=-3.6); add(G['cheekb'], x=1.5, y=-1.8, z=.8); add(G['cheek'], x=-2.0, y=1.6)
        add(G['wing'], x=-1.7); add(G['tip'], x=-.9, y=-.3, z=.9); add(G['bridge'], x=-.9, y=.7); add(G['chin'], x=-1.0, y=-1.4, z=-2.6)
        add(G['brow'], z=1.6); add(G['fore'], y=-.8); add(G['ulip'], y=-.6, z=.5)
    elif who == 'partner':
        add(jaw, x=-2.0); add(G['cheek'], x=-1.6, y=1.4); add(G['bridge'], y=-2.4); add(G['nas'], y=-1.6)
        add(G['tip'], y=-1.2, z=-1.0); add(G['wing'], x=.3); add(G['chin'], y=-.6, z=-2.2); add(G['cheekb'], x=-.4, y=-.6)
        add(G['temple'], x=-1.2); add(G['brow'], y=-.6)
    elif who == 'player':
        add(jaw, x=2.8); add(G['wing'], x=2.6, y=-.4); add(G['tip'], x=1.0, y=1.6, z=-.2); add(G['bridge'], x=1.0, y=1.4)
        add(G['nas'], y=1.0); add(G['ulip'], y=-1.4, z=.8); add(G['llip'], y=-1.6, z=-.8); add(G['cheekb'], x=1.4, y=-.8)
        add(G['chin'], x=1.2, y=-.4); add(G['brow'], y=-.6)

    add(g(at('mouth') + [.001, 0, 0], .008, .012, .006), x=.5, z=1.3 + .5 * a)      # a relaxed mouth
    if a > 0:
        # softer lower cheek and jaw line, a little fullness below the chin
        jowl = .5 * (at('jawm') + at('mouth')) + [.006, .006, -.004]
        add(g(jowl, .012, .016, .010), x=2.4 * a, y=-.6 * a, z=-2.2 * a)
        add(g(.5 * (at('gnath') + at('throat')), .022, .022, .012), y=-1.5 * a, z=-2.6 * a)
        add(jaw * (1 - g(jowl, .012, .016, .010)), x=.6 * a)
        # fold from the wing of the nose to the corner of the mouth
        s0, s1 = wing + [.004, .004, .002], at('mouth') + [.006, .003, -.003]
        d = s1 - s0
        t = np.clip(((X - s0) @ d) / (d @ d), 0, 1)
        q = X - (s0 + t[:, None] * d)
        dist = np.linalg.norm(q, axis=1)
        side = q[:, 0] * 1.0 + q[:, 2] * .25
        fade = np.sin(np.pi * np.clip(.18 + .75 * t, 0, 1)) * (1 - (.25 if old else .8) * _smooth(t, .45, .9))
        near = np.exp(-.5 * (dist / .0042) ** 2) * fade
        add(near, y=(1.15 if old else .75) * a, x=-.1 * a)
        add(np.exp(-.5 * ((side - .008) / .0055) ** 2) * np.exp(-.5 * (np.maximum(dist - .008, 0) / .005) ** 2) * fade * (side > 0),
            x=.6 * a, y=-1.0 * a, z=-.8 * a)
        if old:     # fuller jowls beside the chin, hollows above them, thinner lips, a softer neck
            jow = .55 * at('jawm') + .45 * at('mouth') + [.007, .004, -.010]
            add(g(jow, .010, .014, .009), x=2.2, y=-.8, z=-3.0)
            add(g(.72 * at('mouth') + .28 * at('gnath') + [.010, .002, -.006], .0045, .010, .010), x=-1.0, y=1.7)
            add(g(at('cheek') + [.006, .014, .008], .012, .018, .014), x=-2.4, y=1.4)
            add(g(at('ulip'), .017, .010, .0040), y=1.5, z=-.9); add(g(at('llip'), .017, .010, .0045), y=1.3, z=.9)
            add(g(at('throat') + [0, .004, -.012], .012, .022, .016), y=-2.6, z=-1.8)
        # cheeks sink a little, temples hollow, brow and nose tip settle
        add(g(at('cheek') + [.004, .010, .012], .012, .016, .012), x=-1.2 * a, y=.8 * a, z=-.8 * a)
        add(G['temple'], x=-1.8 * a)
        add(G['brow'], z=-1.3 * a)
        add(G['tip'], y=-.6 * a, z=-1.5 * a); add(G['wing'], x=.35 * a)
        add(G['ulip'], y=.8 * a, z=-.4 * a); add(G['llip'], y=.7 * a, z=.4 * a)
        # eye area: soft pouch, trough under it, outer lid a touch lower
        eb = at('ebot')
        add(g(eb + [0, -.001, -.0065], .010, .010, .0030), y=-.9 * a, z=-.4 * a)
        add(g(eb + [-.004, .001, -.013], .011, .012, .0035), y=1.1 * a)
        add(g(at('etop') + [.006, 0, .0045], .009, .010, .0028), y=-.5 * a, z=-1.1 * a)
        ear = np.zeros(len(p), bool); ear[_idx(EAR_L)] = ear[_idx(EAR_R)] = True
        root = at('earft')
        w = ear * _smooth(X[:, 0], root[0] - .004, root[0] + .006)
        off += (w * .07 * a)[:, None] * (X - root)

    # keep the lids on the eyeballs and everything below the neck untouched
    eye = .5 * (at('eout') + at('einn')) + [0, .006, 0]
    lid = np.exp(-.5 * (np.maximum(np.linalg.norm(X - eye, axis=1) - .0125, 0) / .0025) ** 2)
    off *= (1 - .85 * lid)[:, None]
    zn = at('nape2')[2]
    off *= (_smooth(X[:, 2], zn - .012, zn + .010) * (X[:, 0] < .11))[:, None]
    lower = {'young': 0., 'mid': .3, 'older': 1.}[age]
    up = (.0013 if who == 'dancer' else .0017) + .0006 * lower + (.0007 if old else 0)
    ce = .5 * (at('eout') + at('einn')) + [-.0009, .0025, .0008]
    q = X - ce
    r = np.linalg.norm(q, axis=1)
    reach = (1 - _smooth(r, .0155, .0225)) * _smooth(-q[:, 1], .000, .004) * _smooth(.017 - np.abs(q[:, 0]), 0, .009)
    turn = reach * (_smooth(q[:, 2], -.0005, .0035) * (up / .0125) + (1 - _smooth(q[:, 2], -.0045, -.0005)) * (.0005 * lower / .0125))
    ca, sa = np.cos(turn), np.sin(turn)
    off += np.stack([0 * r, q[:, 1] * ca - q[:, 2] * sa - q[:, 1], q[:, 1] * sa + q[:, 2] * ca - q[:, 2]], 1)
    p += off * np.stack([sgn * _smooth(X[:, 0], 0, .002), np.ones(len(p)), np.ones(len(p))], 1)
    return p.astype(np.asarray(co).dtype)


def _ease_face(body, who, k):
    """A calm, friendly face with the mouth closed. Moves only face vertices of the rest mesh, after shape_face."""
    me = body.data
    co = np.empty(len(me.vertices) * 3); me.vertices.foreach_get('co', co); co = co.reshape(-1, 3)
    at = lambda n: co[MID[n][0]].copy() if n in MID else co[SIDE[n][0]].copy()
    mm = .001 * k * np.linalg.norm(at('top') - at('chin')) / .2300
    X = co.copy(); X[:, 0] = np.abs(X[:, 0]); sgn = np.sign(co[:, 0]); off = np.zeros_like(co)

    def add(c, size, x=0., y=0., z=0.):
        off[:] += np.exp(-.5 * (((X - c) / size) ** 2).sum(1))[:, None] * np.array([x, y, z])
    mouth = at('mouth')
    add(mouth + [.001, 0, 0], [.0085, .014, .0075], x=1.3, y=.3, z=2.5)                          # corners up and a touch out
    add((at('stom') + mouth) / 2, [.006, .012, .006], z=.25)
    add(at('cheek') + [-.004, -.004, .016], [.012, .016, .010], x=.5, y=-1.0, z=1.0)             # cheeks follow
    level = {'dancer': .5, 'hiker': .3}.get(who, -.3)
    add(at('binn'), [.009, .012, .006], z=-level)                                               # brow evens out
    add(at('bmid'), [.012, .014, .007], z=.6)
    add(at('glab'), [.007, .010, .009], y=-.4)
    # lower lids rise, turned round the eyeball so they stay on it
    ce = .5 * (at('eout') + at('einn')) + [-.0009, .0025, .0008]
    q = X - ce; r = np.linalg.norm(q, axis=1)
    near = np.exp(-.5 * (np.maximum(r - .0125, 0) / .0025) ** 2)
    off *= (1 - .85 * near)[:, None]
    reach = (1 - _smooth(r, .0155, .0225)) * _smooth(-q[:, 1], 0, .004) * _smooth(.017 - np.abs(q[:, 0]), 0, .009) * (1 - _smooth(q[:, 2], -.0045, -.0005))
    turn = -reach * .6 * mm / .0125
    ca, sa = np.cos(turn), np.sin(turn)
    off *= mm
    off[:, 1] += q[:, 1] * ca - q[:, 2] * sa - q[:, 1]; off[:, 2] += q[:, 1] * sa + q[:, 2] * ca - q[:, 2]
    off *= ((co[:, 2] > at('throat')[2]) & (X[:, 0] < .11))[:, None]
    off[:, 0] *= sgn * _smooth(X[:, 0], 0, .002)
    me.vertices.foreach_set('co', (co + off).ravel()); me.update()


# ---------------------------------------------------------------- the head as a surface
class Head:
    """Rest surface of one real head with canonical coordinates on it."""

    def __init__(self, body, rng, lod='far', ease=0.):
        self.rng = rng
        self.ease = ease
        self.near = lod == 'near'
        me = body.data
        base = np.empty(len(me.vertices) * 3)
        me.vertices.foreach_get('co', base)
        self.base = base = base.reshape(-1, 3)
        real, canon = [], []
        for i, c in MID.values():
            real.append(base[i]); canon.append(c)
        for l, r, c in SIDE.values():
            real += [base[l], base[r]]; canon += [c, (-c[0], c[1], c[2])]
        self.real, self.canon = np.array(real), np.array(canon, float)
        self._to_canon = RBFInterpolator(self.real, self.canon, kernel='linear', degree=1)
        self._to_real = RBFInterpolator(self.canon, self.real, kernel='linear', degree=1)
        v, f = self._surface(body)
        zlow = base[MID['collar'][0]][2] - .02
        keep = (v[:, 2] > zlow) & (np.abs(v[:, 0]) < .13)
        fk = f[keep[f].all(1)]
        ids = np.unique(fk)
        remap = np.full(len(v), -1); remap[ids] = np.arange(len(ids))
        self.v = v[ids]
        fk = remap[fk]
        self.tri = np.concatenate([fk[:, [0, 1, 2]], fk[:, [0, 2, 3]]])
        e1, e2 = self.v[self.tri[:, 1]] - self.v[self.tri[:, 0]], self.v[self.tri[:, 2]] - self.v[self.tri[:, 0]]
        cr = np.cross(e1, e2)
        self.area = .5 * np.linalg.norm(cr, axis=1)
        n = np.zeros_like(self.v)
        for k in range(3):
            np.add.at(n, self.tri[:, k], cr)
        self.n = _unit(n)
        self.c = self._to_canon(self.v)
        ear = np.zeros(NVERT, bool); ear[_idx(EAR_L)] = ear[_idx(EAR_R)] = True
        tree = cKDTree(base)
        self.ear = ear[tree.query(self.v)[1]]
        self.C = self.to_real(CENTRE[None])[0]
        self.scale = np.linalg.norm(base[MID['top'][0]] - base[MID['chin'][0]]) / .2300
        self._shell_table()
        self.tree = cKDTree(self.v)

    def _surface(self, body):
        """Quads of the detailed surface, or the plain mesh when it cannot be evaluated."""
        me = body.data
        try:
            mods = [(m, m.show_viewport) for m in body.modifiers]
            mr = [(m, m.levels) for m in body.modifiers if m.type == 'MULTIRES']
            for m, _ in mods:
                m.show_viewport = m.type == 'MULTIRES'
            for m, _ in mr:
                m.levels = min(1, m.total_levels)
            dg = bpy.context.evaluated_depsgraph_get(); dg.update()
            ev = body.evaluated_get(dg)
            em = ev.to_mesh()
            out = self._arrays(em)
            ev.to_mesh_clear()
            for m, s in mods:
                m.show_viewport = s
            for m, l in mr:
                m.levels = l
            if len(out[0]) >= NVERT:
                return out
        except Exception as err:
            print('heads: detailed surface not available,', err)
        return self._arrays(me)

    @staticmethod
    def _arrays(me):
        v = np.empty(len(me.vertices) * 3); me.vertices.foreach_get('co', v)
        ls = np.empty(len(me.polygons), int); me.polygons.foreach_get('loop_start', ls)
        lt = np.empty(len(me.polygons), int); me.polygons.foreach_get('loop_total', lt)
        vi = np.empty(len(me.loops), int); me.loops.foreach_get('vertex_index', vi)
        k = np.minimum(np.arange(4)[None], lt[:, None] - 1)
        return v.reshape(-1, 3), vi[ls[:, None] + k]

    def few(self, n, far, r, K, Kfar, p=.72):
        """Strands, radius and points per strand: all of them near, fewer but thicker far away."""
        return (n, r, K) if self.near else (far, r * (n / far) ** p, Kfar)

    def to_real(self, c):
        return self._to_real(np.asarray(c, float))

    def to_canon(self, p):
        return self._to_canon(np.asarray(p, float))

    # a radius for every direction from the middle of the head, ears left out
    def _shell_table(self):
        ok = ~self.ear & (self.c[:, 2] > 1.405)
        q = self.v[ok] - self.C
        r = np.linalg.norm(q, axis=1)
        out = (self.n[ok] * q).sum(1) > 0
        q, r = q[out], r[out]
        tree = cKDTree(q / r[:, None])
        el = np.radians(np.linspace(-90, 90, 121)); az = np.radians(np.linspace(-180, 180, 241))
        E, A = np.meshgrid(el, az, indexing='ij')
        d = np.stack([np.cos(E) * np.sin(A), -np.cos(E) * np.cos(A), np.sin(E)], -1).reshape(-1, 3)
        dd, ii = tree.query(d, k=6)
        w = 1 / (dd + .01) ** 2
        tab = ((r[ii] * w).sum(1) / w.sum(1)).reshape(E.shape)
        self.table = gaussian_filter(tab, (1, 1), mode=('nearest', 'wrap'))

    def radius(self, d):
        d = _unit(d)
        e = (np.degrees(np.arcsin(np.clip(d[..., 2], -1, 1))) + 90) / 180 * 120
        a = (np.degrees(np.arctan2(d[..., 0], -d[..., 1])) + 180) / 360 * 240
        return map_coordinates(self.table, [e.ravel(), a.ravel()], order=1, mode='nearest').reshape(e.shape)

    def push(self, P, h):
        q = P - self.C
        r = np.linalg.norm(q, axis=-1)
        m = np.maximum(r, self.radius(q) + h)
        return self.C + q * (m / np.maximum(r, 1e-9))[..., None]

    def sample(self, density, n):
        """n roots (position, normal, canonical position) spread by density(canonical, is_ear)."""
        dv = density(self.c) * ~self.ear
        w = self.area * dv[self.tri].mean(1)
        w = np.where(w > 0, w, 0)
        if w.sum() <= 0:
            z = np.zeros((0, 3)); return z, z, z
        t = self.rng.choice(len(w), n, p=w / w.sum())
        a, b = self.rng.random(n), self.rng.random(n)
        s = a + b > 1
        a[s], b[s] = 1 - a[s], 1 - b[s]
        T = self.tri[t]
        W = np.stack([1 - a - b, a, b], 1)[:, :, None]
        return (self.v[T] * W).sum(1), _unit((self.n[T] * W).sum(1)), (self.c[T] * W).sum(1)


# ---------------------------------------------------------------- where hair grows (canonical)
HAIRLINE = {
    'soft': ([0, 20, 35, 45, 52, 60, 68, 74, 79, 83, 90, 100, 108, 114, 125, 150, 180],
             [1.606, 1.605, 1.600, 1.590, 1.574, 1.553, 1.537, 1.522, 1.514, 1.533, 1.5385, 1.536, 1.524, 1.503, 1.478, 1.459, 1.454]),
    'crisp': ([0, 20, 33, 42, 50, 58, 66, 74, 79, 83, 90, 100, 108, 114, 125, 150, 180],
              [1.604, 1.604, 1.602, 1.594, 1.572, 1.557, 1.536, 1.520, 1.508, 1.533, 1.5385, 1.536, 1.525, 1.508, 1.488, 1.473, 1.470]),
}


def _azel(c):
    return np.degrees(np.arctan2(np.abs(c[..., 0]), -(c[..., 1] - CENTRE[1])))


def _hairline(c, kind, recede=0.):
    az = _azel(c)
    z = np.interp(az, *HAIRLINE[kind])
    if recede:
        z = z + recede * (.004 * _smooth(-az, -50, -10) + .014 * np.exp(-.5 * ((az - 40) / 11) ** 2))
    return c[..., 2] - z


def _noise(c, freq, seed):
    """Cheap smooth noise from a few sine waves, about -1..1."""
    r = np.random.default_rng(seed)
    out = 0
    for _ in range(5):
        k = _unit(r.normal(size=3)) * freq * r.uniform(.6, 1.5)
        out = out + np.sin(c @ k * 2 * math.pi + r.uniform(0, 6.28))
    return out / 2.6


def _grey(rng, c, dark, white, share, temple=.25):
    """Pigment per strand: a natural mix of dark and white hairs, whiter at the temples."""
    n = len(c)
    m = np.clip(rng.normal(dark, .05, n), .02, 1)
    if share > 0:
        az = _azel(c)
        front = np.exp(-.5 * ((az - 62) / 24) ** 2) + .5 * np.exp(-.5 * (az / 25) ** 2)
        s = np.clip(share + temple * (front - .45) + .16 * _noise(c, 28, 5), 0, 1)
        w = rng.random(n) < s
        m = np.where(w, np.clip(rng.normal(white, .02, n), .004, 1), m * (1 - .12 * share))
    return m


# ---------------------------------------------------------------- building strands
def _curves(name, P, rad, mel, mat):
    N, K = P.shape[:2]
    cu = bpy.data.hair_curves.new(name)
    cu.add_curves([K] * N)
    cu.position_data.foreach_set('vector', P.astype(np.float32).ravel())
    a = cu.attributes.get('radius') or cu.attributes.new('radius', 'FLOAT', 'POINT')
    a.data.foreach_set('value', np.broadcast_to(rad, (N, K)).astype(np.float32).ravel())
    m = cu.attributes.new('mel', 'FLOAT', 'CURVE')
    m.data.foreach_set('value', np.asarray(mel, np.float32))
    cu.materials.append(mat)
    ob = bpy.data.objects.new(name, cu)
    bpy.context.scene.collection.objects.link(ob)
    return ob


def _taper(K, r, tip=.35, start=.65):
    t = np.linspace(0, 1, K)
    return r * (1 - (1 - tip) * _smooth(t, start, 1.0))


def _tangent(v, n):
    return _unit(v - (v * n).sum(-1, keepdims=True) * n)


def _short(H, density, n, length, lift, comb, coil=0., turns=1.5, K=6, stray=.25, sink=.0006):
    """Short hair that leaves the skin at an angle and bends toward the comb direction."""
    rng = H.rng
    p, nr, c = H.sample(density, n)
    L = length(c) * rng.uniform(.75, 1.15, len(p))
    d = _tangent(comb(c, p) + rng.normal(0, stray, p.shape), nr)
    t = np.linspace(0, 1, K)[None, :, None]
    lf = np.clip(rng.normal(lift, .12, len(p)), .08, 1)[:, None, None]
    P = p[:, None] + L[:, None, None] * (nr[:, None] * lf * (t - .35 * t ** 2) + d[:, None] * (1 - .6 * lf) * (.45 * t + .55 * t ** 2))
    if coil:
        b = np.cross(nr, d)
        ph = rng.uniform(0, 6.283, len(p))[:, None] + t[..., 0] * turns * 6.283 * rng.uniform(.7, 1.3, len(p))[:, None]
        amp = coil * np.minimum(t[..., 0] * 2.5, 1)
        P = P + (b[:, None] * np.sin(ph)[..., None] + d[:, None] * np.cos(ph)[..., None]) * amp[..., None]
    return P - nr[:, None] * sink, c


def _crown_comb(H):
    crown = np.array([.004, .004, 1.632])

    def comb(c, p):
        d = _unit(c - crown)
        front = _smooth(-c[:, 1], .02, .08)[:, None]
        return d + front * np.array([0, -.5, -.05])
    return comb


def _crop(H, who, age, mat):
    """Close-cropped hair with a clean edge."""
    a = AGE[age]
    kind = 'crisp'
    recede = {'partner': .5 * a, 'player': 1.0 * a}[who]
    if who == 'partner':
        top, side, edge = .0125, .0062, .0030
    else:
        top, side, edge = (.0055, .0032, .0016) if a < 1 else (.0085, .0058, .0034)
    n, r, K = H.few(34000, 9000, .00011 if who == 'partner' else .00010, 7, 5, .55)

    def density(c):
        h = _hairline(c, kind, recede) + .0012 * _noise(c, 160, 3)
        thin = 1 - .30 * a * _smooth(c[:, 2], 1.60, 1.635) * _smooth(-c[:, 1], .02, .08)
        return _smooth(h, -.0010, .0040) * thin

    def length(c):
        h = _hairline(c, kind, recede)
        up = _smooth(c[:, 2], 1.565, 1.615)
        L = side + (top - side) * up
        front = _smooth(-c[:, 1], .02, .06)
        return edge + (L - edge) * _smooth(h, 0, np.where(front > .5, .010, .035)) * (1 + .10 * _noise(c, 45, 8))

    P, c = _short(H, density, n, length, .62, _crown_comb(H), coil=.0011 if who == 'partner' else .0007, turns=1.6, K=K, stray=.35)
    share = {'partner': (0, .30, .86), 'player': (0, .22, .82)}[who][round(a * 2)]
    mel = _grey(H.rng, c, .93 if who == 'partner' else .97, .035 if H.near else .075, share)
    return [_curves('hair_' + who, P, _taper(K, r), mel, mat)]


def _beard(H, who, age, mat):
    a = AGE[age]
    if who == 'player' and a == 0:
        return []

    def lips(c):
        x = np.abs(c[:, 0])
        up = 1.4755 - .0085 * (x / .027) ** 1.6
        lo = 1.4525 + .0115 * (x / .027) ** 2
        return ((c[:, 2] < up + .0008) & (c[:, 2] > lo - .0002) & (x < .0275) & (c[:, 1] < -.12))

    def density(c):
        x, y, z = np.abs(c[:, 0]), c[:, 1], c[:, 2]
        e = .0014 * _noise(c, 130, 6)
        if who == 'partner':
            # cheek line from the sideburn to the corner of the moustache
            top = np.interp(-y, [.055, .075, .10, .125, .140, .16], [1.522, 1.503, 1.488, 1.480, 1.483, 1.4865])
            d = _smooth(top - z + e, 0, .006) * _smooth(z - np.interp(-y, [.04, .07, .10, .13], [1.450, 1.436, 1.424, 1.420]), -.002, .005)
            d = d * _smooth(-y, .054, .064)
            patch = np.exp(-.5 * ((x - .012) / .005) ** 2) * (z < 1.4535) * (z > 1.444)
            d = d * (1 - .55 * patch)
        else:
            m = _smooth(1.4865 - .10 * np.maximum(x - .006, 0) - z + e, 0, .0035) * (z > 1.4655 - .1 * np.maximum(x - .02, 0)) * _smooth(.0305 - x, 0, .004)
            ch = _smooth(1.4515 - z + e, 0, .003) * _smooth(.021 - x + e, 0, .005) * _smooth(z, 1.420, 1.427)
            con = np.exp(-.5 * ((x - .0285) / .0032) ** 2) * (z < 1.468) * (z > 1.44) * .55
            d = np.maximum(np.maximum(m, ch), con) * (y < -.105)
        d = d * ~lips(c)
        philtrum = np.exp(-.5 * (x / .0022) ** 2) * (z > 1.470)
        return d * (1 - .5 * philtrum) * (z < 1.53)

    def length(c):
        z = c[:, 2]
        if who == 'partner':
            L = .0050 + .0045 * _smooth(-z, -1.462, -1.440)
            L = L * (.35 + .65 * _smooth(1.515 - z, 0, .035))
            return np.where((z > 1.466) & (c[:, 1] < -.13), .0055, L)
        return np.where(z > 1.462, .0042, .0050) * (1.75 if a == 1 else 1)

    def comb(c, p):
        x = np.sign(c[:, 0]) * _smooth(np.abs(c[:, 0]), .001, .012)
        d = np.stack([x * .45, np.full(len(c), -.30), np.full(len(c), -1.)], 1)
        m = (c[:, 2] > 1.466) & (c[:, 1] < -.13)
        d[m] = np.stack([x[m] * .9, np.full(m.sum(), -.1), np.full(m.sum(), -.8)], 1)
        return d

    n, r, K = H.few(15000, 5000, .00010, 7, 5, .55) if who == 'partner' else H.few(5000, 2000 if a < 1 else 2900, .00010 if a < 1 else .00013, 7, 5, .55)
    P, c = _short(H, density, n, length, .42, comb, coil=.0008 if who == 'partner' else .0006, turns=1.2, K=K, stray=.30)
    share = {'partner': (0, .38, .92), 'player': (0, .40, .92)}[who][round(a * 2)]
    mel = _grey(H.rng, c, .92, .03 if H.near else .07, share, temple=0)
    # chin whitens first
    chin = np.exp(-.5 * (np.abs(c[:, 0]) / .016) ** 2) * (c[:, 2] < 1.455)
    mel = np.where((H.rng.random(len(mel)) < .5 * chin * (a > 0)), .03, mel)
    return [_curves('beard_' + who, P, _taper(K, r), mel, mat)]


def _bob(H, age, mat):
    """Jaw-length hair with a side part, a light wave, tucked behind the ears."""
    rng = H.rng
    a = AGE[age]
    N, r1, K = H.few(26000, 9000, .00011, 26, 15)
    part = .020

    def density(c):
        h = _hairline(c, 'soft') + .0022 * _noise(c, 110, 2)
        by_part = np.exp(-.5 * ((c[:, 0] - part) / .012) ** 2) * (c[:, 1] < -.01) * (c[:, 2] > 1.59)
        rim = np.exp(-.5 * ((h - .006) / .006) ** 2) * (_azel(c) < 85)
        thin = 1 - (.6 if a == 1 else 0) * np.exp(-.5 * ((_azel(c) - 52) / 11) ** 2) * (1 - _smooth(h, .006, .022))
        return thin * _smooth(h, -.0015, .005) * (1 + 1.3 * by_part + 1.1 * rim + 1.6 * np.exp(-.5 * (((c - [.006, .002, 1.632]) / [.022, .026, .02]) ** 2).sum(1)))
    p, nr, c = H.sample(density, N)
    N = len(p)
    back = _smooth(c[:, 1], -.035, .030)
    s = np.where(c[:, 0] + rng.normal(0, .0012, N) > part * (1 - back), 1., -1.)
    s = np.where(back > .8, np.where(c[:, 0] + rng.normal(0, .004, N) > 0, 1., -1.), s)
    az = _azel(c)
    # clumps: neighbours share a wave and draw together toward the tips
    M = 900 if H.near else 520
    ci = rng.choice(N, M, replace=False)
    lab = cKDTree(p[ci] + s[ci, None] * [.05, 0, 0]).query(p + s[:, None] * [.05, 0, 0])[1]
    layer = rng.random(N) ** .8
    front = _smooth(-az, -122, -72)              # 1 for hair that has to pass behind the ear
    # way points in canonical space
    j = (rng.random(M)[lab] - .5) + .35 * (rng.random(N) - .5)
    over = np.stack([s * (.0800 + .004 * layer), -.030 + .022 * j, 1.5385 + .010 * layer], 1)
    behind = np.stack([s * (.0790 + .006 * layer), -.006 + .026 * j, 1.500 + .010 * j], 1)
    wtip = 1.440 + .030 * rng.random(M)[lab] ** 1.6 + .012 * rng.random(N) ** 2
    tipf = np.stack([s * (.064 + .008 * layer), -.010 + .034 * j, wtip], 1)
    # hair of the back falls straight down from where it leaves the head
    ang = np.arctan2(c[:, 0], c[:, 1] - CENTRE[1])
    ang = np.clip(ang, -1.9, 1.9) * .98
    rb = .088 + .010 * layer
    mid2 = np.stack([np.sin(ang) * rb * .86, CENTRE[1] + np.cos(ang) * (rb + .004), np.full(N, 1.535)], 1)
    low2 = np.stack([np.sin(ang) * rb * .82, CENTRE[1] + np.cos(ang) * (rb - .012), np.full(N, 1.490)], 1)
    tip2 = np.stack([np.sin(ang) * rb * .76, CENTRE[1] + np.cos(ang) * (rb - .030), wtip], 1)
    f = front[:, None]
    W1, W2, W3 = (H.to_real(f * x + (1 - f) * y) for x, y in ((over, mid2), (behind, low2), (tipf, tip2)))
    # start along the skin away from the part, a little lifted
    away = np.stack([s * .9 * (1 - .75 * back), .25 + .75 * np.maximum(front, back), np.full(N, .10)], 1)
    d0 = _tangent(away, nr)
    len1 = np.linalg.norm(W1 - p, axis=1)
    q0 = p + (d0 * .5 + nr * .22) * (len1 * .38)[:, None]
    ctrl = np.stack([p, q0, W1, W2, W3], 1)
    seg = np.linalg.norm(np.diff(ctrl, axis=1), axis=2) + 1e-5
    u = np.concatenate([np.zeros((N, 1)), np.cumsum(seg, 1)], 1); u /= u[:, -1:]
    P = _catmull(ctrl, u, K)
    t = np.linspace(0, 1, K)
    lift = (.0020 + .0105 * layer) * (1 - .35 * front * _smooth(c[:, 2], 1.60, 1.56))
    # more body on the crown, flat at the temples
    lift = lift * (.55 + .95 * _smooth(c[:, 2], 1.56, 1.615)) * (1 - .38 * (1 - _smooth(c[:, 1], -.050, -.012)) * (1 - _smooth(np.abs(c[:, 0] - part), 0, .020)))
    prof = (1 - (1 - np.minimum(t / .34, 1)) ** 1.8)[None]
    P = H.push(P, lift[:, None] * prof - .0004)
    # light wave shared by each clump
    broad = 2.6 * _noise(c, 13, 21) + 1.2 * _noise(c, 30, 22)     # neighbours wave together
    ph = broad[:, None] + (.9 * rng.normal(0, 1, M)[lab] + rng.normal(0, .22, N))[:, None]
    fr = (1.75 + .30 * _noise(c, 16, 23) + .12 * rng.normal(0, 1, M)[lab])[:, None]
    am = (rng.uniform(.0030, .0060, M)[lab] * (1 + .3 * _noise(c, 20, 24)))[:, None] * _smooth(t, .12, .75)[None]
    tan = _unit(np.gradient(P, axis=1))
    out = _unit(P - H.C)
    sd = np.cross(tan, out)
    P = P + sd * (am * np.sin(ph + fr * 6.283 * t))[..., None] + out * (am * .75 * np.cos(ph + .6 + fr * 6.283 * t))[..., None]
    G = P[ci]
    pull = (.55 * _smooth(t, .25, 1.0))[None, :, None]
    P = P + (G[lab] - P) * pull + (rng.normal(0, .0011, (N, 1, 3)) * pull)
    # single hairs that stray
    stray = rng.random(N) < .035
    k = stray.sum()
    P[stray] += out[stray] * (rng.uniform(.001, .007, (k, 1)) * t[None] ** 1.3)[..., None] + rng.normal(0, .0035, (k, 1, 3)) * (t ** 1.5)[None, :, None]
    P[:, 2:] = H.push(P[:, 2:], .0008)
    P[:, 0] = p - nr * .0008
    share = (0, .34, .97)[round(a * 2)]
    mel = _grey(rng, c, .87, .035 if a < 1 else .008, share, .25 if a < 1 else .08)
    mel = np.clip(mel * (1 + .10 * rng.normal(0, 1, M)[lab]), .004, 1)
    rad = np.where(stray, .00006 if H.near else .00009, r1)[:, None] * _taper(K, 1., .45, .7)[None]
    return [_curves('hair_hiker', P, rad, mel, mat), _edge_hairs(H, 'hiker', mel, mat)]


def _edge_hairs(H, who, mel, mat):
    """Short fine hairs that soften the line where the forehead ends."""
    def density(c):
        h = _hairline(c, 'soft') + .0025 * _noise(c, 90, 4)
        return np.exp(-.5 * ((h + .0002) / .0022) ** 2) * (_azel(c) < 80)

    def comb(c, p):
        s = np.sign(c[:, 0]) * _smooth(np.abs(c[:, 0]), 0, .03)
        return np.stack([s * .5, np.full(len(c), .8), .75 - .7 * _smooth(np.abs(c[:, 0]), .03, .07)], 1)
    n, r, K = H.few(700, 260, .00006, 7, 5)
    P, _ = _short(H, density, n, lambda c: np.full(len(c), .014), .22, comb, K=K, stray=.38)
    return _curves('edge_' + who, P, _taper(K, r, .3, .2), mel[:n], mat)


def _catmull(ctrl, u, K):
    """Smooth curve through the control points of every strand, K points each."""
    N, C = ctrl.shape[:2]
    m = np.empty_like(ctrl)
    du = np.maximum(np.diff(u, axis=1), 1e-6)[..., None]
    s = np.diff(ctrl, axis=1) / du
    m[:, 0], m[:, -1] = s[:, 0], s[:, -1]
    m[:, 1:-1] = (s[:, :-1] * du[:, 1:] + s[:, 1:] * du[:, :-1]) / (du[:, 1:] + du[:, :-1])
    out = np.empty((N, K, 3))
    row = np.arange(N)
    for k, t in enumerate(np.linspace(0, 1, K)):
        i = np.clip((t >= u).sum(1) - 1, 0, C - 2)
        h = du[row, i]
        x = ((t - u[row, i])[:, None] / h)
        a0, a1, m0, m1 = ctrl[row, i], ctrl[row, i + 1], m[row, i] * h, m[row, i + 1] * h
        out[:, k] = (2 * x ** 3 - 3 * x ** 2 + 1) * a0 + (x ** 3 - 2 * x ** 2 + x) * m0 + (-2 * x ** 3 + 3 * x ** 2) * a1 + (x ** 3 - x ** 2) * m1
    return out


def _bun(H, age, mat):
    """Hair drawn back over the head into a coiled bun at the upper back."""
    rng = H.rng
    a = AGE[age]
    N, r1, K = H.few(24000, 7000, .00011, 18, 11)
    p, nr, c = H.sample(lambda c: _smooth(_hairline(c, 'soft') + .0020 * _noise(c, 120, 2), -.0012, .005) * (1 + 1.6 * np.exp(-.5 * ((_hairline(c, 'soft') - .006) / .007) ** 2))
                         * (1 - (.6 if a == 1 else 0) * np.exp(-.5 * ((_azel(c) - 52) / 11) ** 2) * (1 - _smooth(_hairline(c, 'soft'), .006, .022))), N)
    B = H.to_real(np.array([[0, .013, 1.629]]))[0]       # high on the crown, so it shows from the front too
    z0 = 1.22                                             # size of the coil
    bd = _unit(B - H.C)
    d0 = _unit(p - H.C)
    M = 1100 if H.near else 600
    ci = rng.choice(N, M, replace=False)
    lab = cKDTree(p[ci]).query(p)[1]
    t = np.linspace(0, 1, K)
    # end on a small ring round the base of the bun, so the hair flows into it
    toward = _tangent(p - B, bd[None])
    end = _unit(B + toward * .021 * z0 - H.C)
    om = np.arccos(np.clip((d0 * end).sum(1), -1, 1))[:, None]
    so = np.maximum(np.sin(om), 1e-4)
    D = (np.sin((1 - t[None]) * om) / so)[..., None] * d0[:, None] + (np.sin(t[None] * om) / so)[..., None] * end[:, None]
    # hair from the sides sags a touch before it rises, as drawn-back hair does
    sag = (np.sin(np.pi * t) * -.055)[None] * (np.abs(c[:, 0]) / .07)[:, None]
    D[..., 2] += sag
    D = _unit(D)
    layer = rng.random(N)
    h = (.0006 + .0042 * layer)[:, None] * (np.minimum(t / .25, 1) ** .8)[None]
    ridge = .0011 * rng.normal(0, 1, M)[lab][:, None] * _smooth(t, .05, .4)[None]
    body = .0085 * _smooth(c[:, 2], 1.545, 1.600)[:, None] * (np.sin(np.pi * np.clip(t * .95 + .03, 0, 1)) ** .8)[None]
    h = h + ridge + .007 * _smooth(t, .82, 1)[None] + body
    P = H.C + D * (H.radius(D) + np.maximum(h, .0003))[..., None]
    G = P[ci]
    P = P + (G[lab] - P) * (.40 * _smooth(t, .1, .7) * (1 - _smooth(t, .85, 1)))[None, :, None]
    P[:, 0] = p - nr * .0008
    stray = rng.random(N) < .022
    k = stray.sum()
    P[stray] += (_unit(P[stray] - H.C) * (rng.uniform(.0008, .006, (k, 1)) * np.sin(np.pi * t * .8)[None])[..., None]
                 + rng.normal(0, .0028, (k, 1, 3)) * (np.sin(np.pi * t))[None, :, None])
    share, white = (0, .36, .96)[round(a * 2)], (.025, .025, .008)[round(a * 2)]
    mel = _grey(rng, c, .97, white, share, .25 if a < 1 else .08)
    rad = np.where(stray, .00006 if H.near else .00009, r1)[:, None] * _taper(K, 1., .8, .9)[None]
    out = [_curves('hair_dancer', P, rad, mel, mat)]

    out.append(_edge_hairs(H, 'dancer', mel, mat))

    # the coil: a twisted rope of hair wound round itself
    e1 = _unit(np.cross(bd, [0, 0, 1.])); e2 = np.cross(bd, e1)
    N2, r2, K2 = H.few(9000, 2000, .00012, 34, 18)
    turns = 2.35
    u0 = rng.uniform(-.12, .92, N2)
    U = np.clip(u0[:, None] + np.linspace(0, .36, K2)[None] * rng.uniform(.6, 1.1, N2)[:, None], 0, 1)
    th = U * turns * 6.283 + .6

    def rope(U):
        th = U * turns * 6.283 + .6
        R = z0 * .0265 * (1 - U) ** .60
        z = .001 + z0 * .0320 * U ** .75
        rr = z0 * (.0155 - .0035 * U)
        cen = R[..., None] * (np.cos(th)[..., None] * e1 + np.sin(th)[..., None] * e2) + z[..., None] * bd
        radial = np.cos(th)[..., None] * e1 + np.sin(th)[..., None] * e2
        return cen, radial, rr
    cen, radial, rr = rope(U)
    phi = rng.uniform(0, 6.283, N2)[:, None] + U * 9.0 + .22 * np.sin(U * 21 + rng.uniform(0, 6.28, N2)[:, None])
    rho = rr * (1 - .28 * rng.random(N2)[:, None] ** 2)
    lock = .06 * np.sin(phi * 7 - U * 30)
    rho = rho * (1 + lock)
    P2 = B + cen + rho[..., None] * (np.cos(phi)[..., None] * radial + np.sin(phi)[..., None] * bd)
    st = rng.random(N2) < .02
    P2[st] += radial[st] * (rng.uniform(.001, .005, (st.sum(), 1)) * np.sin(np.linspace(0, np.pi, K2))[None])[..., None]
    mel2 = _grey(rng, np.repeat(np.array([[0, .013, 1.629]]), N2, 0), .97, white, min(share * 1.25, 1.) if a else 0, 0)
    out.append(_curves('bun_dancer', P2, _taper(K2, r2, .6, .85), mel2, mat))
    out.append(_core(B + bd * .008, bd, .0265 * z0, .019 * z0, mat, (.97, .55, .06)[round(a * 2)]))
    return out


def _core(centre, axis, r, h, mat, mel):
    """Dark soft filling so no light shines through the bun."""
    me = bpy.data.meshes.new('bun_core')
    A, E = np.meshgrid(np.linspace(0, 2 * np.pi, 24, endpoint=False), np.linspace(-np.pi / 2, np.pi / 2, 13))
    e1 = _unit(np.cross(axis, [0, 0, 1.])); e2 = np.cross(axis, e1)
    V = centre + r * (np.cos(E) * np.cos(A))[..., None] * e1 + r * (np.cos(E) * np.sin(A))[..., None] * e2 + h * np.sin(E)[..., None] * axis
    F = [(i * 24 + j, i * 24 + (j + 1) % 24, (i + 1) * 24 + (j + 1) % 24, (i + 1) * 24 + j) for i in range(12) for j in range(24)]
    me.from_pydata([tuple(x) for x in V.reshape(-1, 3)], [], F)
    m = bpy.data.materials.new('hair_core'); _nodes_on(m)
    b = m.node_tree.nodes['Principled BSDF']
    col = _hair_rgb(mel)
    b.inputs['Base Color'].default_value = (*col, 1); b.inputs['Roughness'].default_value = .8
    me.materials.append(m)
    ob = bpy.data.objects.new('bun_core', me)
    bpy.context.scene.collection.objects.link(ob)
    return ob


def _hair_rgb(mel):
    return tuple(np.array([.62, .58, .53]) * (1 - mel) ** 2 + np.array([.022, .013, .009]) * mel)


BROW = np.array([(.0125, -.1425, 1.5525), (.022, -.1420, 1.5560), (.036, -.1350, 1.5588), (.049, -.1250, 1.5562), (.0575, -.1140, 1.5500)])


def _brow_line(who, ease=0.):
    """The hiker's brows start a little higher and arch softly, which keeps her calm when she looks down."""
    return BROW + ([(.0012, 0, .0026), (.0006, 0, .0018), (0, 0, .0010), (0, 0, 0), (0, 0, -.0006)] if who == 'hiker' else 0) + ease * np.array([(0, 0, -.0006 if who == 'hiker' else 0), (0, 0, 0), (0, 0, .0004), (0, 0, .0002), (0, 0, 0)])


def _polyline(c, line):
    """Nearest place on a line of points: distance, 0..1 position, direction."""
    best = np.full(len(c), 9.); pos = np.zeros(len(c)); tan = np.zeros((len(c), 3)); off = np.zeros((len(c), 3))
    n = len(line) - 1
    for i in range(n):
        d = line[i + 1] - line[i]
        t = np.clip(((c - line[i]) @ d) / (d @ d), 0, 1)
        q = c - (line[i] + t[:, None] * d)
        r = np.linalg.norm(q, axis=1)
        m = r < best
        best[m], pos[m], tan[m], off[m] = r[m], (i + t[m]) / n, d / np.linalg.norm(d), q[m]
    return best, pos, tan, off


def _mirror(c):
    m = c.copy(); m[:, 0] = np.abs(m[:, 0]); return m


def _brows(H, who, age, mat):
    a = AGE[age]
    thick = {'hiker': .0031, 'dancer': .0026, 'partner': .0039, 'player': .0037}[who]
    n, r0, K = H.few({'hiker': 900, 'dancer': 800, 'partner': 1150, 'player': 1100}[who], 560, .000085, 5, 4, .5)

    def density(c):
        r, u, _, _ = _polyline(_mirror(c), _brow_line(who, H.ease))
        w = thick * (.80 + .35 * np.sin(np.pi * np.clip(u * 1.1, 0, 1))) * (1 - .62 * _smooth(u, .55, 1))
        end = _smooth(u, -.01, .07) * (1 - .6 * _smooth(u, .92, 1.0))
        return np.exp(-.5 * (r / (w * .62)) ** 2) * (r < w * 1.7) * end * (.55 + .45 * _smooth(u, 0, .2))

    p, nr, c = H.sample(density, n)
    r, u, tan, off = _polyline(_mirror(c), _brow_line(who, H.ease))
    d = tan.copy()
    d[:, 2] += .8 * (1 - .6 * H.ease) * (1 - _smooth(u, 0, .30)) - .55 * np.clip(off[:, 2] / thick, -1, 1) * _smooth(u, .1, .4)
    d[:, 0] *= np.sign(c[:, 0])
    d = _tangent(d + H.rng.normal(0, .14, d.shape), nr)
    L = H.rng.uniform(.0042, .0072, len(p)) * (1 + .15 * a * (who in ('partner', 'player')))
    t = np.linspace(0, 1, K)[None, :, None]
    P = p[:, None] + L[:, None, None] * (d[:, None] * t + nr[:, None] * (.30 * t - .24 * t ** 2)) - nr[:, None] * .0003
    dark = {'hiker': .90, 'dancer': .95, 'partner': .95, 'player': .97}[who]
    share = {'hiker': (0, .10, .62), 'dancer': (0, .08, .55), 'partner': (0, .12, .62), 'player': (0, .12, .62)}[who][round(a * 2)]
    white = .06
    if _senior(who, age):
        share, white = .93, .21
    return _curves('brows_' + who, P, _taper(K, r0, .3, .3), _grey(H.rng, c, dark, white, share, 0), mat)


LID = np.array([(.0225, -.1285, 1.5342), (.028, -.1335, 1.5385), (.034, -.1345, 1.5402), (.040, -.1310, 1.5390), (.0452, -.1230, 1.5347)])
LIDLOW = np.array([(.0245, -.1290, 1.5315), (.029, -.1318, 1.5298), (.0345, -.1322, 1.5290), (.040, -.1292, 1.5298), (.0445, -.1230, 1.5325)])


def _lashes(H, who, age, mat):
    out, rr = [], []
    fem = who in ('hiker', 'dancer')
    _, r0, K = H.few(140, 50, .000075, 6, 4)
    for line, n, L, up in ((LID, 95 if H.near else 36, .0066 if fem else .0056, 1), (LIDLOW, 45 if H.near else 14, .0036, -1)):
        for s in (1, -1):
            u = np.sort(H.rng.uniform(0, 1, n))
            c = np.stack([np.interp(u, np.linspace(0, 1, 5), line[:, k]) for k in range(3)], 1)
            c[:, 0] *= s
            p = H.to_real(c)
            p = H.v[H.tree.query(p)[1]] * .5 + p * .5
            fan = (u - .42) * 1.1
            d = _unit(np.stack([s * fan, np.full(n, -1.), np.full(n, -.10 if up > 0 else -.55)], 1) + H.rng.normal(0, .10, (n, 3)))
            ln = L * H.rng.uniform(.7, 1.1, n) * (.65 + .5 * np.sin(np.pi * np.clip(u * .85 + .12, 0, 1)))
            t = np.linspace(0, 1, K)[None, :, None]
            z = np.array([0, 0, 1.])
            P = p[:, None] + ln[:, None, None] * (d[:, None] * (t - .25 * t ** 2) + z * up * (.10 * t + .42 * t ** 2 if up > 0 else -.10 * t ** 2))
            out.append(P)
    P = np.concatenate(out)
    return _curves('lashes_' + who, P, _taper(K, r0, .2, .2), np.full(len(P), .93), mat)


# ---------------------------------------------------------------- materials
def _nodes_on(m):
    try:
        m.use_nodes = True
    except Exception:
        pass


class _T:
    """Small helper that writes shader arithmetic as nodes."""

    def __init__(self, mat):
        self.t = mat.node_tree
        self.n = self.t.nodes

    def new(self, kind, **kw):
        nd = self.n.new(kind)
        for k, v in kw.items():
            setattr(nd, k, v)
        return nd

    def link(self, a, b):
        self.t.links.new(a, b)

    def put(self, sock, v):
        if isinstance(v, bpy.types.NodeSocket):
            self.link(v, sock)
        elif isinstance(v, (tuple, list)) and len(v) == 3 and len(sock.default_value) == 4:
            sock.default_value = (*v, 1)
        else:
            sock.default_value = v

    def math(self, op, a, b=0., c=None, clamp=False):
        nd = self.new('ShaderNodeMath', operation=op, use_clamp=clamp)
        self.put(nd.inputs[0], a); self.put(nd.inputs[1], b)
        if c is not None:
            self.put(nd.inputs[2], c)
        return nd.outputs[0]

    def attr(self, name):
        return self.new('ShaderNodeAttribute', attribute_name=name)

    def xyz(self, vec):
        nd = self.new('ShaderNodeSeparateXYZ'); self.link(vec, nd.inputs[0]); return nd.outputs

    def noise(self, vec, scale, detail=2., rough=.5):
        nd = self.new('ShaderNodeTexNoise')
        self.link(vec, nd.inputs['Vector'])
        nd.inputs['Scale'].default_value = scale; nd.inputs['Detail'].default_value = detail
        nd.inputs['Roughness'].default_value = rough
        return nd.outputs[0]

    def mix(self, f, a, b, mode='MIX'):
        nd = self.new('ShaderNodeMix', data_type='RGBA', blend_type=mode)
        s = [i for i in nd.inputs if i.enabled]
        self.put(s[0], f); self.put(s[1], a); self.put(s[2], b)
        return [o for o in nd.outputs if o.enabled][0]


def _hair_material(who, age):
    m = bpy.data.materials.new('hair_%s_%s' % (who, age)); _nodes_on(m)
    T = _T(m)
    T.n.clear()
    out = T.new('ShaderNodeOutputMaterial')
    h = T.new('ShaderNodeBsdfHairPrincipled')
    try:
        h.model = 'CHIANG'
    except Exception:
        pass
    h.parametrization = 'MELANIN'
    a = T.attr('mel')
    T.link(a.outputs['Fac'], h.inputs['Melanin'])
    pig = T.new('ShaderNodeMapRange', interpolation_type='SMOOTHSTEP')
    T.link(a.outputs['Fac'], pig.inputs[0]); pig.inputs[1].default_value = .13; pig.inputs[2].default_value = .40
    white = (.74, .85, .97) if _senior(who, age) else (.70, .76, .83)       # cool, so evening light leaves it white
    T.link(T.mix(pig.outputs[0], white, (1., 1., 1.)), h.inputs['Tint'])
    red = {'hiker': .55, 'dancer': .30, 'partner': .35, 'player': .25}[who]
    T.link(T.math('MULTIPLY', pig.outputs[0], red), h.inputs['Melanin Redness'])
    rough = {'hiker': .30, 'dancer': .26, 'partner': .42, 'player': .45}[who]
    h.inputs['Roughness'].default_value = rough
    h.inputs['Radial Roughness'].default_value = .45
    h.inputs['Random Roughness'].default_value = .25
    h.inputs['IOR'].default_value = 1.5
    if _senior(who, age):       # a matt cool white under the shine keeps the hair bright and never blonde
        d = T.new('ShaderNodeBsdfDiffuse')
        T.link(T.mix(pig.outputs[0], (.76, .82, .90), (.16, .16, .17)), d.inputs['Color'])
        mx = T.new('ShaderNodeMixShader'); mx.inputs[0].default_value = .62
        T.link(h.outputs[0], mx.inputs[1]); T.link(d.outputs[0], mx.inputs[2]); T.link(mx.outputs[0], out.inputs[0])
        return m
    T.link(h.outputs[0], out.inputs[0])
    return m


def _set_attr(me, name, kind, arr):
    a = me.attributes.get(name)
    if a:
        me.attributes.remove(a)
    a = me.attributes.new(name, kind, 'POINT')
    a.data.foreach_set('vector' if kind == 'FLOAT_VECTOR' else 'value', np.asarray(arr, np.float32).ravel())


def _skin_masks(H, body, who, age):
    """Places on the skin, kept on the vertices so they stay put when the body moves."""
    base = H.base
    n = len(base)
    head = (base[:, 2] > base[MID['collar'][0]][2] - .03) & (np.abs(base[:, 0]) < .13)
    c = np.full((n, 3), 9.); c[head] = H.to_canon(base[head])
    x, y, z = np.abs(c[:, 0]), c[:, 1], c[:, 2]
    m = _mirror(c)

    def g(p, sx, sy=None, sz=None):
        s = np.array([sx, sy or sx, sz or sx]); return np.exp(-.5 * (((m - np.array(p)) / s) ** 2).sum(1))
    up = 1.4752 - .0095 * (x / .0265) ** 1.7 - .0016 * np.exp(-.5 * (x / .0030) ** 2)
    lo = 1.4538 + .0110 * (x / .0265) ** 2
    lips = _smooth(up - z, -.0012, .0016) * _smooth(z - lo, -.0014, .0018) * (x < .029) * (y < -.125) * _smooth(.0262 - x, 0, .004)
    lips = np.where((x < .027) & (y > -.146) & (y < -.10) & (z > 1.455) & (z < 1.474), np.maximum(lips, .9 * (y < -.12) * (x < .024)), lips)
    ear = np.zeros(n); ear[_idx(EAR_L)] = ear[_idx(EAR_R)] = 1
    blush = np.clip(.85 * g((.043, -.128, 1.500), .016, .020, .012) + .75 * g((0, -.166, 1.502), .013, .016, .010)
                    + .55 * ear + .30 * g((0, -.144, 1.437), .012) + .25 * g((.03, -.13, 1.545), .012, .02, .006), 0, 1)
    dark = np.clip(.9 * g((.030, -.128, 1.5245), .010, .012, .0045) + .7 * g((.022, -.130, 1.535), .005, .008, .006)
                   + .5 * g((.036, -.13, 1.545), .011, .010, .0035), 0, 1)
    _set_attr(body.data, 'sk_face', 'FLOAT_VECTOR', np.stack([lips, blush, dark], 1))
    # shade under the hair
    kind = 'crisp' if who in ('partner', 'player') else 'soft'
    rec = {'partner': .5, 'player': 1.}.get(who, 0) * AGE[age]
    az = np.degrees(np.arctan2(x, -(y - CENTRE[1])))
    scalp = _smooth(_hairline(c, kind, rec), -.0010, .0065) * head * (1 - ear) * (z < 2)
    beard = np.zeros(n)
    if who == 'partner' or who == 'player':
        t = np.interp(-y, [.055, .075, .10, .125, .140, .16], [1.518, 1.500, 1.486, 1.478, 1.481, 1.4845])
        beard = _smooth(t - z, 0, .008) * _smooth(z, 1.418, 1.434) * _smooth(-y, .054, .066) * (1 - lips) * head
        if who == 'player':
            beard = beard * np.where(AGE[age] == 0, .30, .45 + .55 * _smooth(.036 - x, 0, .010))
    d, u, _, _ = _polyline(m, _brow_line(who, H.ease))
    beard = np.maximum(beard, .85 * np.exp(-.5 * (d / (.0030 - .0014 * u)) ** 2) * (1 - .5 * _smooth(u, .8, 1)) * head)
    # hands and feet are a little warmer at joints; nails lighter
    hand = _smooth(np.abs(base[:, 0]), .30, .36) * (base[:, 2] < 1.2)
    _set_attr(body.data, 'sk_hair', 'FLOAT_VECTOR', np.stack([scalp, beard, hand], 1))
    # wrinkles: running coordinate and strength of each group
    browz = np.interp(x, [0, .015, .035, .055, .07], [1.555, 1.5555, 1.561, 1.557, 1.550])
    fu = (z - browz) * 100
    fm = _smooth(fu, .3, 1.0) * (1 - _smooth(fu, 3.6, 4.8)) * _smooth(.058 - x, 0, .02) * (y < -.085)
    o = np.array([.0445, -.122, 1.5335])
    q = m - o
    ang = np.arctan2(q[:, 2], np.maximum(q[:, 0], 1e-4) + np.maximum(q[:, 1], 0) * .8)
    r = np.linalg.norm(q, axis=1)
    cm = _smooth(r, .004, .009) * (1 - _smooth(r, .017, .028)) * _smooth(q[:, 0] + .7 * np.maximum(q[:, 1], 0), .001, .006) * _smooth(1.1 - np.abs(ang), 0, .5)
    _set_attr(body.data, 'sk_wr1', 'FLOAT_VECTOR', np.stack([np.where(head, fu, 0), fm * (1 - .55 * H.ease), ang * cm.clip(0) ** 0], 1))
    line = np.array([(.0205, -.1395, 1.5015), (.0265, -.1385, 1.4880), (.0315, -.1355, 1.4740), (.0340, -.1310, 1.4610)])
    rr, u, tan, off = _polyline(m, line)
    along = (off * tan).sum(1)
    across = _unit(np.cross(tan, np.array([.35, -.93, 0.])))
    across *= np.sign(across[:, :1])
    nu = np.where(head, np.clip((off * across).sum(1) * 1000, -20, 20), 20)
    nm = np.sin(np.pi * np.clip(.12 + .80 * u, 0, 1)) * (1 - _smooth(u, .45, .80)) * (rr < .02) * np.exp(-.5 * (along / .0025) ** 2)
    _set_attr(body.data, 'sk_wr2', 'FLOAT_VECTOR', np.stack([cm, nu, nm], 1))
    neck = _smooth(z, 1.375, 1.395) * (1 - _smooth(z, 1.418, 1.428)) * _smooth(-y, .01, .06) * head
    under = g((.034, -.130, 1.5235), .012, .012, .0045)
    _set_attr(body.data, 'sk_wr3', 'FLOAT_VECTOR', np.stack([np.where(head, (z - 1.40) * 100 + 12 * np.maximum(-y - .07, 0), 0), neck, under], 1))
    if _senior(who, age):
        def stroke(line, wide, fade0=.12, fade1=.25):
            flat = np.array([1, .3, 1])         # depth counts little: these lines are drawn as seen
            r, u, _, _ = _polyline(m * flat, np.array(line) * flat)
            r = np.where(y < -.085, r, 9.)
            return np.exp(-.5 * (r / wide) ** 2) * _smooth(u, -.02, fade0) * (1 - _smooth(u, 1 - fade1, 1.02))
        fold = [(.0195, -.1405, 1.5035), (.0250, -.1390, 1.4910), (.0298, -.1365, 1.4780), (.0325, -.1330, 1.4665)]
        down = [(.0285, -.1370, 1.4620), (.0312, -.1335, 1.4530), (.0325, -.1290, 1.4440), (.0335, -.1240, 1.4370)]
        trough = [(.0205, -.1310, 1.5290), (.0250, -.1335, 1.5225), (.0330, -.1330, 1.5185), (.0420, -.1280, 1.5195), (.0480, -.1220, 1.5240)]
        folds = np.clip(1. * stroke(fold, .0030) + .30 * stroke(fold, .0062) + .34 * stroke(down, .0026) + .16 * stroke(down, .0055), 0, 1)
        eyes = np.clip(1. * stroke(trough, .0024) + .45 * stroke(trough, .0050) + .45 * g((.0535, -.115, 1.533), .007, .012, .008), 0, 1)
        rays = 0
        for a0, a1 in (((.0500, -.1185, 1.5365), (.0610, -.1030, 1.5430)), ((.0505, -.1180, 1.5325), (.0625, -.1010, 1.5325)), ((.0500, -.1190, 1.5285), (.0600, -.1050, 1.5215))):
            rays = rays + stroke([a0, a1], .0013, .1, .5)
        hollow = np.clip(.75 * g((.052, -.108, 1.487), .011, .018, .014) + .8 * g((.0665, -.092, 1.562), .010, .016, .016) + .5 * g((.040, -.112, 1.441), .010, .014, .006), 0, 1)
        _set_attr(body.data, 'sk_old', 'FLOAT_VECTOR', np.stack([folds * head, np.clip(eyes + .7 * rays, 0, 1) * head, hollow * head], 1))
    _set_attr(body.data, 'rest', 'FLOAT_VECTOR', base)


def _skin_material(who, age):
    a = AGE[age]
    tone, lip, warm = SKIN[who]
    tone = np.array(tone); lip = np.array(lip)
    if a > 0:       # skin loses a little saturation and evenness
        grey = tone.mean()
        tone = tone * (1 - .10 * a) + grey * .10 * a
        lip = lip * (1 - .30 * a) + tone * .30 * a
    old = _senior(who, age)
    if old:         # paler lips, a little less pink in the skin
        lip = lip * .55 + tone * np.array([.90, .80, .78]) * .45
        warm = warm * .8
    m = bpy.data.materials.new('skin_%s_%s' % (who, age)); _nodes_on(m)
    T = _T(m)
    b = T.n['Principled BSDF']
    rest = T.attr('rest').outputs['Vector']
    lips, blush, dark = T.xyz(T.attr('sk_face').outputs['Vector'])
    scalp, beard, hand = T.xyz(T.attr('sk_hair').outputs['Vector'])
    big = T.noise(rest, 14, 3); blot = T.noise(rest, 150, 4, .6); fine = T.noise(rest, 900, 3, .6)
    var = T.math('ADD', T.math('MULTIPLY', T.math('SUBTRACT', big, .5), .26), T.math('MULTIPLY', T.math('SUBTRACT', blot, .5), .22 + .14 * a))
    var = T.math('ADD', var, 1.)
    col = T.mix(T.math('MULTIPLY', blush, .52 * warm), tuple(tone), tuple(tone * [1.10, .70, .62]))
    col = T.mix(T.math('MULTIPLY', hand, .35 * warm), col, tuple(tone * [1.04, .82, .76]))
    col = T.mix(T.math('MULTIPLY', T.math('SUBTRACT', blot, .52, clamp=True), 1.6 * warm), col, tuple(tone * [1.05, .74, .68]))
    col = T.mix(T.math('MULTIPLY', dark, .42 + .20 * a), col, tuple(tone * [.70, .58, .60]))
    if a > 0:
        sp = T.noise(rest, 210, 1.5, .5)
        col = T.mix(T.math('MULTIPLY', T.math('SUBTRACT', sp, .66, clamp=True), 2.6 * a), col, tuple(tone * [.66, .50, .42]))
    if old:         # a few faint larger spots, then shade that lies in the folds and hollows
        big_sp = T.noise(rest, 95, 1., .4)
        col = T.mix(T.math('MULTIPLY', T.math('SUBTRACT', big_sp, .66, clamp=True), 3.2), col, tuple(tone * [.70, .54, .44]))
        folds, lines, hollow = T.xyz(T.attr('sk_old').outputs['Vector'])
        col = T.mix(T.math('MULTIPLY', hollow, .42), col, tuple(tone * [.66, .56, .54]))
        col = T.mix(T.math('MULTIPLY', lines, .68), col, tuple(tone * [.40, .28, .28]))
        col = T.mix(T.math('MULTIPLY', folds, .84), col, tuple(tone * [.33, .22, .20]))
    col = T.mix(T.math('MULTIPLY', lips, .85), col, tuple(lip))
    shade = {'hiker': (.055, .030, .018), 'dancer': (.030, .018, .013), 'partner': (.035, .018, .011), 'player': (.018, .009, .006)}[who]
    pale = tone.mean() * np.array([.92, .82, .74])
    sc = np.array(shade) * (1 - .62 * a) + pale * .62 * a
    if old:
        sc = np.array([.30, .29, .28])
    if who == 'player' and a == 1:      # grey stubble has to show on deep skin in strong light
        sc = np.array([.150, .140, .128])
    full = {'hiker': .90, 'dancer': .92, 'partner': .72, 'player': .80}[who]
    col = T.mix(T.math('MULTIPLY', scalp, full), col, tuple(sc))
    col = T.mix(T.math('MULTIPLY', beard, .62 if who == 'partner' or (who == 'player' and a == 1) else .40), col, tuple(sc))
    mul = T.new('ShaderNodeVectorMath', operation='SCALE')
    T.link(col, mul.inputs[0]); T.link(var, mul.inputs['Scale'])
    T.link(mul.outputs[0], b.inputs['Base Color'])
    final = mul.outputs[0]
    b.inputs['Subsurface Weight'].default_value = {'hiker': .22, 'dancer': .25, 'partner': .16, 'player': .10}[who]
    b.inputs['Subsurface Radius'].default_value = (1., .30, .16)
    b.inputs['Subsurface Scale'].default_value = .006
    ro = T.math('ADD', T.math('MULTIPLY', T.math('SUBTRACT', blot, .5), .22), .50 + .02 * a)
    ro = T.math('SUBTRACT', ro, T.math('MULTIPLY', lips, .09))
    T.link(ro, b.inputs['Roughness'])
    b.inputs['Specular IOR Level'].default_value = .42
    # relief, in metres
    h = T.math('MULTIPLY', fine, .00011)
    h = T.math('ADD', h, T.math('MULTIPLY', blot, .00016 + .00010 * a))
    if a > 0:
        wob = T.noise(rest, 45, 2.); wob2 = T.noise(rest, 90, 1.)
        s = .40 if a < 1 else 1.5
        fu, fm, ang = T.xyz(T.attr('sk_wr1').outputs['Vector'])
        cm, nu, nm = T.xyz(T.attr('sk_wr2').outputs['Vector'])
        ku, km, un = T.xyz(T.attr('sk_wr3').outputs['Vector'])

        def crease(u, freq, wobble, sharp, mask, depth):
            ph = T.math('ADD', T.math('MULTIPLY', u, freq), T.math('MULTIPLY', wob, wobble))
            w = T.math('ADD', T.math('MULTIPLY', T.math('COSINE', T.math('MULTIPLY', ph, 6.28318)), .5), .5)
            w = T.math('POWER', w, sharp)
            amp = T.math('MULTIPLY', T.math('SUBTRACT', T.math('MULTIPLY', wob2, 2.2), .55, clamp=True), mask)
            return T.math('MULTIPLY', T.math('MULTIPLY', w, amp), -depth * s)
        lines = [crease(fu, 1.05, .9, 3., fm, .00060), crease(ang, 1.75, .6, 3., cm, .00050 if not old else .00075),
                 crease(ku, .95, .9, 3.5, km, .00070 if not old else .00100), crease(ku, 3.0, 1.8, 3., un, .00030 if not old else .00045)]
        for w in lines:
            h = T.math('ADD', h, w)
        if old:     # the same lines, a tone darker, so they survive a small picture
            deep = T.math('MULTIPLY', T.math('ADD', T.math('ADD', lines[0], lines[1]), T.math('MULTIPLY', lines[2], 1.2)), -900.)
            T.link(T.mix(T.math('MINIMUM', T.math('MULTIPLY', deep, .32), .34), final, tuple(tone * [.56, .44, .42])), b.inputs['Base Color'])
        # fold beside the mouth: a soft valley at zero distance
        v = T.math('EXPONENT', T.math('MULTIPLY', T.math('MULTIPLY', nu, nu), -.055))
        h = T.math('ADD', h, T.math('MULTIPLY', T.math('MULTIPLY', v, nm), -.0007 * s))
    bp = T.new('ShaderNodeBump')
    bp.inputs['Strength'].default_value = 1.; bp.inputs['Distance'].default_value = 1.
    T.link(h, bp.inputs['Height']); T.link(bp.outputs[0], b.inputs['Normal'])
    return m


def _eye_material(who, age):
    m = bpy.data.materials.new('eye_%s_%s' % (who, age)); _nodes_on(m)
    T = _T(m)
    b = T.n['Principled BSDF']
    g = T.attr('gaze').outputs['Vector']
    x, y, z = T.xyz(g)
    r = T.math('SQRT', T.math('ADD', T.math('MULTIPLY', x, x), T.math('MULTIPLY', z, z)))
    back = T.math('GREATER_THAN', y, 0.)
    r = T.math('ADD', r, back)
    ramp = T.new('ShaderNodeValToRGB')
    T.link(r, ramp.inputs[0])
    iris = np.array(IRIS[who])
    e = ramp.color_ramp.elements
    e[0].position, e[0].color = 0., (.002, .002, .002, 1)
    e[1].position, e[1].color = .158, (.002, .002, .002, 1)
    white = np.array([.55, .51, .48]) * (1 - .06 * AGE[age])
    if who in ('partner', 'player'):
        white = white * [.92, .88, .84]
    for pos, c in ((.180, iris * 1.2), (.33, iris * .85), (.43, iris * .42), (.480, iris * .25), (.515, white * .72), (.58, white * .92), (.80, white * [.66, .56, .52])):
        k = e.new(pos); k.color = (*np.clip(c, 0, 1), 1)
    T.link(ramp.outputs[0], b.inputs['Base Color'])
    b.inputs['Roughness'].default_value = .30
    b.inputs['Subsurface Weight'].default_value = 0.
    b.inputs['Coat Weight'].default_value = 1.
    b.inputs['Coat Roughness'].default_value = .03
    b.inputs['Coat IOR'].default_value = 1.33
    b.inputs['Specular IOR Level'].default_value = .10
    return m


def _world(o):
    m = o.matrix_basis.copy()
    return _world(o.parent) @ o.matrix_parent_inverse @ m if o.parent else m


def _finish_eyes(H, body, eyes, who, mat):
    inv = _world(body).inverted()
    for e in eyes:
        # an eyeball that does not sit behind its lids is put back in place
        W = _world(e)
        now = np.array((inv @ W).translation)
        k = 0 if now[0] > 0 else 1
        want = .5 * (H.base[SIDE['eout'][k]] + H.base[SIDE['einn'][k]])
        want = want + np.array([-.0009 * (1 - 2 * k), .0030 if who in ('hiker', 'dancer') else .0007, .0006]) * H.scale
        if np.linalg.norm(now - want) > .003:
            W.translation = _world(body) @ Vector(want)
            e.matrix_world = W
        me = e.data
        v = np.empty(len(me.vertices) * 3); me.vertices.foreach_get('co', v); v = v.reshape(-1, 3)
        M = np.array((inv @ _world(e)).to_3x3())
        w = v @ M.T
        r = np.median(np.linalg.norm(w, axis=1))
        _set_attr(me, 'gaze', 'FLOAT_VECTOR', w / max(r, 1e-6))
        me.materials.clear(); me.materials.append(mat)
        me.polygons.foreach_set('use_smooth', np.ones(len(me.polygons), bool)); me.update()


# ---------------------------------------------------------------- everything together
def finish(body, eyes, who, age, seed=0, lod='far', ease=0.):
    """Skin, eyes and hair for one person. Returns the new objects in rest pose, un-parented.

    lod 'far' suits heads up to about 200 px tall; 'near' grows every strand for close pictures.
    ease 0..1 turns the resting face into a calm, friendly one with the mouth closed."""
    order = ['hiker', 'partner', 'player', 'dancer']
    rng = np.random.default_rng(1000 + 97 * seed + order.index(who))
    ease = float(np.clip(ease, 0, 1))
    if ease:
        _ease_face(body, who, ease)
    H = Head(body, rng, lod, ease)
    _skin_masks(H, body, who, age)
    me = body.data
    mat = _skin_material(who, age)
    if me.materials:
        me.materials[0] = mat
    else:
        me.materials.append(mat)
    _finish_eyes(H, body, eyes, who, _eye_material(who, age))
    hair = _hair_material(who, age)
    if who == 'hiker':
        objs = _bob(H, age, hair)
    elif who == 'dancer':
        objs = _bun(H, age, hair)
    else:
        objs = _crop(H, who, age, hair) + _beard(H, who, age, hair)
    objs += [_brows(H, who, age, hair), _lashes(H, who, age, hair)]
    M = _world(body)
    for o in objs:
        o.matrix_world = M
    return objs
