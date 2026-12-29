"""Props with real shapes: a parked car, worn walking boots, ballet slippers on a peg, a desk chair.

Each body is one smooth solid cut out of its side, front and top outlines, then
turned into a mesh. Glass, door lines and other markings are signed distances
kept on the vertices, so their edges stay crisp in the material.
"""
import math

import bpy
import numpy as np
from scipy.interpolate import splev, splprep
from scipy.ndimage import gaussian_filter, map_coordinates

import core
import sets as s
from core import link, material, rgb


# ---------------------------------------------------------------- solids from outlines
def _curve(points, smooth=.0, n=220, closed=True):
    p = np.array(points, float)
    p = p[np.linalg.norm(p - np.roll(p, 1, 0), axis=1) > 1e-9]
    if closed:
        p = np.r_[p, p[:1]]
    tck, _ = splprep(p.T, s=smooth, k=min(3, len(p) - 1), per=closed)
    return np.array(splev(np.linspace(0, 1, n, endpoint=not closed), tck)).T


def _inside(p, q):
    """Signed distance of points p (n, 2) to a closed outline q, negative inside."""
    a, b = q, np.roll(q, -1, 0)
    best = np.full(len(p), 1e9); ins = np.zeros(len(p), bool)
    for i in range(len(a)):
        e = b[i] - a[i]
        w = p - a[i]
        t = np.clip((w @ e) / max(e @ e, 1e-12), 0, 1)
        d = w - t[:, None] * e
        best = np.minimum(best, (d * d).sum(1))
        c = (a[i, 1] <= p[:, 1]) != (b[i, 1] <= p[:, 1])
        if e[1]:
            ins ^= c & (p[:, 0] < a[i, 0] + (p[:, 1] - a[i, 1]) / e[1] * e[0])
    return np.where(ins, -1, 1) * np.sqrt(best)


class _Outline:
    """An outline sampled into a smooth table of distances."""

    def __init__(self, points, smooth=0., step=.01, pad=.25, soft=1.2, curved=True):
        q = _curve(points, smooth) if curved else np.array(points, float)
        self.lo = q.min(0) - pad; self.step = step
        n = np.ceil((q.max(0) + pad - self.lo) / step).astype(int) + 1
        g = np.stack(np.meshgrid(*[self.lo[k] + step * np.arange(n[k]) for k in (0, 1)], indexing='ij'), -1)
        self.t = gaussian_filter(_inside(g.reshape(-1, 2), q).reshape(n), soft) if soft else _inside(g.reshape(-1, 2), q).reshape(n)

    def __call__(self, u, v):
        c = [(np.asarray(u) - self.lo[0]) / self.step, (np.asarray(v) - self.lo[1]) / self.step]
        sh = np.broadcast(*c).shape
        return map_coordinates(self.t, [np.broadcast_to(x, sh).ravel() for x in c], order=1, mode='nearest').reshape(sh)


def _most(a, b, k):
    """The larger of two distances (what both solids share), rounded over k."""
    h = np.clip(.5 + .5 * (a - b) / k, 0, 1)
    return b + (a - b) * h + k * h * (1 - h)


def _least(a, b, k):
    return -_most(-a, -b, k)


def _solid(f, lo, hi, step, name, soft=.0):
    """Mesh of f(x, y, z) < 0 by averaging the crossings of every small cell."""
    ax = [np.arange(lo[k], hi[k] + step, step) for k in range(3)]
    X, Y, Z = np.meshgrid(*ax, indexing='ij')
    F = f(X, Y, Z)
    if soft:
        F = gaussian_filter(F, soft)
    n = np.array(F.shape); neg = F < 0
    acc = np.zeros((*(n - 1), 3)); cnt = np.zeros(n - 1)
    base = np.stack(np.meshgrid(*[np.arange(m - 1) for m in n], indexing='ij'), -1).astype(float)
    corner = [(i, j, k) for i in (0, 1) for j in (0, 1) for k in (0, 1)]
    cut = lambda A, c: A[c[0]:n[0] - 1 + c[0], c[1]:n[1] - 1 + c[1], c[2]:n[2] - 1 + c[2]]
    for c in corner:
        for d in range(3):
            if c[d]:
                continue
            e = list(c); e[d] = 1
            a, b = cut(F, c), cut(F, e)
            m = cut(neg, c) != cut(neg, e)
            t = np.where(m, a / np.where(m, a - b, 1), 0)
            p = base + c
            p[..., d] += t
            acc += p * m[..., None]; cnt += m
    has = cnt > 0
    idx = np.full(n - 1, -1); idx[has] = np.arange(has.sum())
    V = acc[has] / cnt[has][:, None]
    faces = []
    for d in range(3):
        u, v = (d + 1) % 3, (d + 2) % 3
        sl = [slice(1, m - 1) for m in n]; sl[d] = slice(0, n[d] - 1)
        se = list(sl); se[d] = slice(1, n[d])
        a, b = neg[tuple(sl)], neg[tuple(se)]
        at = np.argwhere(a != b)
        if not len(at):
            continue
        flip = a[tuple(at.T)]
        o = at + 1; o[:, d] -= 1
        q = []
        for du, dv in ((1, 1), (0, 1), (0, 0), (1, 0)):
            w = o.copy(); w[:, u] -= du; w[:, v] -= dv
            q.append(idx[tuple(w.T)])
        q = np.stack(q, 1)
        q[~flip] = q[~flip][:, ::-1]
        faces.append(q)
    Q = np.concatenate(faces)
    Q = Q[(Q >= 0).all(1)]
    # normals straight from the distances, for clean reflections
    G = np.stack([map_coordinates(g, V.T, order=1) for g in np.gradient(F)], 1)
    N = G / np.maximum(np.linalg.norm(G, axis=1, keepdims=True), 1e-9)
    P = V * step + np.array([a[0] for a in ax])
    me = bpy.data.meshes.new(name)
    me.from_pydata(P.tolist(), [], Q.tolist())
    me.shade_smooth()
    me.normals_split_custom_set_from_vertices(N.tolist())
    return link(bpy.data.objects.new(name, me)), P


def _keep(o, **values):
    for k, v in values.items():
        a = o.data.attributes.new(k, 'FLOAT', 'POINT')
        a.data.foreach_set('value', np.asarray(v, np.float32))


class _Nodes:
    def __init__(self, mat):
        self.t = mat.node_tree; self.n = self.t.nodes; self.b = self.n['Principled BSDF']

    def put(self, sock, v):
        if isinstance(v, bpy.types.NodeSocket):
            self.t.links.new(v, sock)
        elif isinstance(v, str):
            sock.default_value = (*rgb(v), 1)
        else:
            sock.default_value = v

    def math(self, op, a, b=0.):
        m = self.n.new('ShaderNodeMath'); m.operation = op; self.put(m.inputs[0], a); self.put(m.inputs[1], b); return m.outputs[0]

    def attr(self, name):
        a = self.n.new('ShaderNodeAttribute'); a.attribute_name = name; return a.outputs['Fac']

    def under(self, d, at=0., soft=.003):
        """1 where the distance d is below `at`."""
        m = self.n.new('ShaderNodeMapRange'); self.put(m.inputs[0], d)
        m.inputs[1].default_value = at - soft; m.inputs[2].default_value = at + soft; m.inputs[3].default_value = 1; m.inputs[4].default_value = 0
        return m.outputs[0]

    def line(self, name, width=.004, soft=.002):
        return self.under(self.math('ABSOLUTE', self.attr(name)), width, soft)

    def mix(self, f, a, b, kind='RGBA'):
        m = self.n.new('ShaderNodeMix'); m.data_type = kind
        i = [x for x in m.inputs if x.enabled]; self.put(i[0], f); self.put(i[1], a); self.put(i[2], b)
        return [x for x in m.outputs if x.enabled][0]

    def noise(self, scale, detail=4., stretch=None):
        c = self.n.new('ShaderNodeTexCoord'); t = self.n.new('ShaderNodeTexNoise'); v = c.outputs['Object']
        if stretch:
            m = self.n.new('ShaderNodeMapping'); m.inputs['Scale'].default_value = stretch; self.t.links.new(v, m.inputs[0]); v = m.outputs[0]
        self.t.links.new(v, t.inputs['Vector']); t.inputs['Scale'].default_value = scale; t.inputs['Detail'].default_value = detail
        return t.outputs[0]

    def bump(self, h, metres):
        b = self.n.new('ShaderNodeBump'); b.inputs['Distance'].default_value = metres; b.inputs['Strength'].default_value = 1
        self.put(b.inputs['Height'], h); self.t.links.new(b.outputs[0], self.b.inputs['Normal'])


def _spin(profile, mat, name, sides=56):
    """Turned shape round the y axis: profile of (radius, y)."""
    a = np.linspace(0, 2 * math.pi, sides + 1); p = np.array(profile, float)
    o = s.grid(np.outer(p[:, 0], np.cos(a)), np.repeat(p[:, 1:], sides + 1, 1), np.outer(p[:, 0], np.sin(a)), name)
    o.data.materials.append(mat); return o


# ---------------------------------------------------------------- the car
def _wheel(x, side):
    rubber = material('tyre', '#1d1f1f', .85); rim = material('alloy', '#8d9290', .38, Metallic=.85); dark = material('wheelwell', '#0d0e0e', .9)
    R = .312
    ps = [_spin([(.205, -.09), (.255, -.102), (.292, -.100), (R - .004, -.082), (R, -.05), (R, .05), (R - .004, .082), (.292, .100), (.255, .102), (.205, .09)], rubber, 'tyre'),
          _spin([(0, .02), (.2, .02), (.206, -.02)], dark, 'brake'),
          _spin([(.176, .055), (.186, .080), (.202, .090), (.210, .086), (.206, .02)], rim, 'rim'),
          _spin([(0, .066), (.022, .066), (.030, .060), (.052, .054), (.058, .03)], rim, 'hub')]
    for k in range(5):
        for off in (-.17, .17):
            a = 2 * math.pi * k / 5 + math.pi / 2
            p0 = np.array([math.cos(a) * .040, .044, math.sin(a) * .040]); b = a + off
            p1 = np.array([math.cos(b) * .190, .066, math.sin(b) * .190]); d = p1 - p0; L = np.linalg.norm(d)
            o = s.box((L, .026, .020), tuple((p0 + p1) / 2), rim, .005); o.rotation_euler = (0, -math.atan2(d[2], d[0]), math.asin(d[1] / L)); ps.append(o)
    e = link(bpy.data.objects.new('wheel', None))
    for p in ps:
        p.parent = e
    e.location = (x, side * .765, R); e.rotation_euler = (0, .37 * side + x, 0 if side > 0 else math.pi)
    return e


def _car_paint():
    m = bpy.data.materials.get('carpaint')
    if m:
        return m
    m = material('carpaint', '#66756f', .34, Coat_Weight=1., Coat_Roughness=.05, Metallic=.15); N = _Nodes(m); b = N.b
    glass = N.math('MAXIMUM', N.under(N.attr('window'), 0, .003), N.under(N.attr('screen'), 0, .004))
    seal = N.math('MAXIMUM', N.under(N.attr('window'), .014, .002), N.under(N.attr('screen'), .012, .002))
    pillar = N.under(N.attr('pillar'), 0, .003)
    line = N.math('MAXIMUM', N.math('MAXIMUM', N.line('door1'), N.line('door2')), N.math('MAXIMUM', N.line('hood'), N.line('tail')))
    trim = N.under(N.attr('trim'), 0, .004)
    lamp = N.under(N.attr('lamp'), 0, .003); red = N.under(N.attr('redlamp'), 0, .003)
    dirt = N.under(N.attr('height'), .42, .22)
    col = N.mix(N.math('MULTIPLY', dirt, .22), '#66756f', '#7d776a')
    col = N.mix(line, col, '#0c0e0e'); col = N.mix(trim, col, '#1e2121'); col = N.mix(lamp, col, '#aeb6b6'); col = N.mix(red, col, '#5d1714')
    col = N.mix(seal, col, '#0d0f0f'); col = N.mix(glass, col, '#131a1c'); col = N.mix(N.math('MULTIPLY', pillar, seal), col, '#0b0c0c')
    N.put(b.inputs['Base Color'], col)
    plain = N.math('MAXIMUM', trim, N.math('MAXIMUM', line, N.math('MULTIPLY', N.math('SUBTRACT', seal, glass), 1.)))
    N.put(b.inputs['Coat Weight'], N.math('SUBTRACT', 1., plain))
    N.put(b.inputs['Roughness'], N.mix(glass, N.mix(plain, .36, .75, 'FLOAT'), .06, 'FLOAT'))
    N.put(b.inputs['Metallic'], N.math('MULTIPLY', N.math('SUBTRACT', 1., N.math('MAXIMUM', plain, N.math('MAXIMUM', seal, N.math('MAXIMUM', lamp, red)))), .15))
    return m


def car(x, y, yaw):
    """A small family hatchback, front toward -x. Returns (parent empty, node of the hazard lamps)."""
    side = _Outline([(-1.93, .20), (-2.02, .30), (-2.055, .46), (-2.035, .62), (-1.95, .74), (-1.74, .845), (-1.42, .925), (-1.12, .985), (-.98, 1.035), (-.72, 1.185),
                     (-.42, 1.335), (-.12, 1.425), (.25, 1.468), (.70, 1.470), (1.15, 1.438), (1.50, 1.385), (1.655, 1.33), (1.78, 1.18), (1.90, 1.00), (1.965, .90), (1.995, .76),
                     (2.045, .62), (2.045, .40), (1.99, .26), (1.88, .20), (.8, .185), (0, .185), (-.9, .185)], .0006)
    front = _Outline([(0, .10), (.70, .12), (.83, .22), (.872, .38), (.884, .60), (.880, .80), (.862, .935), (.812, 1.08), (.742, 1.24), (.672, 1.365), (.575, 1.44), (.38, 1.476), (0, 1.492),
                      (-.38, 1.476), (-.575, 1.44), (-.672, 1.365), (-.742, 1.24), (-.812, 1.08), (-.862, .935), (-.880, .80), (-.884, .60), (-.872, .38), (-.83, .22), (-.70, .12)], .0002)
    h = [(-2.06, 0), (-2.045, .34), (-1.985, .58), (-1.86, .745), (-1.62, .835), (-1.1, .874), (-.3, .886), (.6, .886), (1.2, .876), (1.62, .842), (1.87, .765), (1.995, .60), (2.045, .34), (2.06, 0)]
    plan = _Outline(h + [(a, -b) for a, b in h[-2:0:-1]], .0004)
    wheels = (-1.275, 1.275)

    def bow(X, Y):
        return X + .13 * (Y / .8) ** 2 * np.tanh(X / .7)

    def f(X, Y, Z):
        a = _most(side(bow(X, Y), Z), front(Y, Z), .075)
        a = _most(a, plan(X, Y), .050)
        # shoulder line, a gentle hollow in the doors, lips round the wheel arches
        flank = core.smooth(np.abs(Y), .6, .75) * core.smooth(-np.abs(X), -1.75, -1.4)
        a = a - flank * (.007 * np.exp(-((Z - .865 - .012 * X) / .030) ** 2) - .009 * np.exp(-((Z - .55) / .13) ** 2) + .007 * np.exp(-((Z - .33) / .05) ** 2))
        for wx in wheels:
            r = np.hypot(X - wx, Z - .312)
            a = a - .012 * np.exp(-((r - .375) / .030) ** 2) * core.smooth(np.abs(Y), .6, .75)
            a = _most(a, -np.maximum(r - .358, .54 - np.abs(Y)), .008)
        return a
    o, P = _solid(f, (-2.14, -.96, .14), (2.14, .96, 1.54), .020, 'carbody')
    X, Y, Z = P.T; A = np.abs(Y); B = bow(X, Y); far = 9.
    flank = A > .52
    straight = lambda pts, u, v, soft=.0: _Outline(pts, 0, .008, .3, soft, curved=False)(u, v)
    win = straight([(-.86, 1.010), (-.62, 1.150), (-.33, 1.290), (-.08, 1.362), (.25, 1.398), (.75, 1.398), (1.15, 1.366), (1.36, 1.325), (1.52, 1.150), (1.50, 1.075), (1.36, 1.050), (.6, 1.020), (-.2, 1.000)], X, Z, 1.)
    window = np.where(flank & (A > .55), np.maximum(win, .60 - A), .5)
    pillar = np.where(flank, straight([(.315, .9), (.385, .9), (.385, 1.45), (.315, 1.45)], X, Z), .5)
    pil2 = np.where(flank, straight([(1.235, .9), (1.262, .9), (1.262, 1.45), (1.235, 1.45)], X, Z), .5)
    ws = np.maximum(_Outline([(-.72, 1.030), (0, 1.045), (.72, 1.030), (.585, 1.345), (.40, 1.385), (0, 1.398), (-.40, 1.385), (-.585, 1.345)], 0, .01, .3, .8, curved=False)(Y, Z), X + .20)
    rs = np.maximum(_Outline([(-.66, 1.045), (0, 1.030), (.66, 1.045), (.60, 1.27), (.50, 1.300), (0, 1.310), (-.50, 1.300), (-.60, 1.27)], 0, .01, .3, .8, curved=False)(Y, Z), 1.30 - X)
    door = np.where(flank, 0, .4)
    d1 = straight([(-.80, .335), (.30, .315), (.345, .60), (.350, 1.10), (.345, 1.6), (-.60, 1.6), (-.84, 1.05), (-.875, .90), (-.862, .55)], X, Z, 1.) + door
    d2 = straight([(.300, .315), (.80, .325), (.95, .50), (1.13, .715), (1.33, .800), (1.44, 1.00), (1.50, 1.6), (.345, 1.6), (.350, 1.10), (.345, .60)], X, Z, 1.) + door
    top = np.where((X < -.7) & (Z > .70), straight([(-2.3, -.60), (-1.80, -.655), (-1.4, -.735), (-1.02, -.76), (-1.02, .76), (-1.4, .735), (-1.80, .655), (-2.3, .60)], X, Y, 1.), .4)
    tail = np.where(X > 1.5, straight([(1.5, .66), (2.2, .66), (2.2, 1.60), (1.5, 1.60)], X, Z) * (A < .74) + .4 * (A >= .74), .4)
    low = np.minimum(Z - .255, np.where(X > 1.7, np.maximum(Z - .40, .0) + np.maximum(A - .62, 0) - .0, .5) - .0)
    grille = np.where(X < -1.75, np.minimum(straight([(-.56, .30), (.56, .30), (.62, .44), (-.62, .44)], Y, Z), straight([(-.50, .625), (.50, .625), (.52, .690), (-.52, .690)], Y, Z)), .4)
    lamp = np.where((X < -1.4) & (A > .4), straight([(-2.10, .615), (-1.93, .610), (-1.66, .715), (-1.55, .800), (-1.64, .812), (-1.86, .765), (-2.10, .715)], X, Z, .6) + .0, .4)
    lamp = np.maximum(lamp, .47 - A)
    red = np.where(X > 1.5, straight([(1.700, .845), (1.80, .770), (2.10, .765), (2.10, .955), (1.90, .985), (1.74, .960)], X, Z, .6), .4); red = np.maximum(red, .50 - A)
    _keep(o, window=np.maximum(window, -.0), screen=np.minimum(ws, rs), pillar=np.minimum(pillar, pil2), door1=d1, door2=d2, hood=top, tail=tail, trim=np.minimum(low, grille), lamp=lamp, redlamp=red, height=Z)
    o.data.attributes['window'].data.foreach_set('value', window.astype(np.float32))
    o.data.materials.append(_car_paint()); ps = [o]
    dark = material('wheelwell', '#0d0e0e', .9); paint = material('carpaint_plain', '#66756f', .34, Coat_Weight=1., Coat_Roughness=.05, Metallic=.15); gloss = material('cartrim', '#1a1d1d', .5)
    ps += [s.box((3.7, 1.10, .20), (0, 0, .29), dark, .05), s.box((1.85, 1.52, .10), (0, 0, .205), dark, .03)]
    hz = material('hazard', '#c4732a', .3)
    for sd in (-1, 1):
        ps += [_wheel(wx, sd) for wx in wheels]
        for hx, hz_ in ((.13, .895), (1.14, .925)):
            ps.append(s.box((.19, .030, .030), (hx, sd * .893, hz_), paint, .012))
        shell = s._mesh('primitive_uv_sphere_add', 'mirror', paint, segments=28, ring_count=16, radius=1); shell.scale = (.070, .115, .078); shell.location = (-.665, sd * .985, 1.055); shell.rotation_euler = (0, .12, sd * -.12); shell.data.shade_smooth()
        ps += [shell, s.box((.07, .12, .026), (-.665, sd * .885, 1.005), gloss, .010)]
        for lx, ly, lz, turn, size in ((-1.835, .762, .665, 48, (.105, .022, .045)), (1.835, .775, .870, -58, (.085, .022, .055))):
            q = P[np.argmin(((P - (lx, sd * ly, lz)) ** 2).sum(1))]
            ps.append(s.box(size, tuple(q), hz, .008, (0, 0, sd * -turn)))
    e = link(bpy.data.objects.new('car', None))
    for p in ps:
        p.parent = e
    e.location = (x, y, 0); e.rotation_euler = (0, 0, math.radians(yaw))
    b = hz.node_tree.nodes['Principled BSDF']; b.inputs['Emission Color'].default_value = (*rgb('#ffa64d'), 1)
    return e, b


# ---------------------------------------------------------------- boots
def _boot_leather():
    m = bpy.data.materials.get('bootleather_worn')
    if m:
        return m
    m = material('bootleather_worn', '#4f3a2a', .62); N = _Nodes(m); b = N.b
    big, fine = N.noise(16, 5), N.noise(130, 5)
    worn = N.math('MULTIPLY', N.under(N.attr('worn'), 0, .022), N.math('ADD', N.math('MULTIPLY', big, .9), .10))
    col = N.mix(N.under(big, .5, .16), '#5a4330', '#3c2b1f')
    col = N.mix(worn, col, '#8f7963')
    dark = N.math('MULTIPLY', N.under(N.attr('height'), .040, .018), .55); col = N.mix(dark, col, '#33271d')
    col = N.mix(N.line('seam1', .0016, .0009), col, '#2f2015'); col = N.mix(N.line('seam2', .0014, .0008), col, '#2f2015')
    col = N.mix(N.under(N.attr('lining'), 0, .002), col, '#33291f')
    N.put(b.inputs['Base Color'], col); N.put(b.inputs['Roughness'], N.math('ADD', N.math('MULTIPLY', worn, .28), N.math('ADD', .42, N.math('MULTIPLY', fine, .16))))
    N.bump(N.math('SUBTRACT', N.math('ADD', N.math('MULTIPLY', fine, .5), N.math('MULTIPLY', N.noise(42, 3), .9)), N.math('MULTIPLY', N.math('MAXIMUM', N.line('seam1', .0018, .0012), N.line('seam2', .0016, .0012)), .5)), .0022)
    return m


def _boot(seed=0):
    """One walking boot, toe toward +y, standing on z = 0. Built once per side with small differences."""
    r = np.random.default_rng(seed)
    side = _Outline([(-.094, .028), (-.101, .055), (-.093, .095), (-.090, .128), (-.099, .160), (-.103, .182), (-.088, .191), (-.050, .184), (-.014, .186), (.012, .198), (.026, .196), (.033, .172),
                     (.046, .138), (.070, .110), (.103, .090), (.140, .080), (.174, .070), (.197, .055), (.208, .038), (.204, .026), (.15, .024), (.05, .024), (-.05, .024)], .00001, .003, .08, 1.0)
    pl = [(-.104, 0), (-.096, .024), (-.070, .036), (-.030, .036), (.020, .037), (.070, .043), (.115, .0495), (.155, .0465), (.190, .033), (.208, .013)]
    plan = _Outline(pl + [(a, -b * (.90 if a > .02 else 1)) for a, b in pl[::-1]], .00001, .003, .08, 1.)
    front = _Outline([(0, .0), (.048, .01), (.052, .032), (.051, .055), (.044, .090), (.0385, .120), (.042, .150), (.048, .178), (.046, .215), (0, .22),
                      (-.046, .215), (-.048, .178), (-.042, .150), (-.0385, .120), (-.044, .090), (-.051, .055), (-.052, .032), (-.048, .01)], .00001, .003, .08, 1.)

    def f(X, Y, Z):
        toe = core.smooth(Y, .02, .16)
        a = _most(side(Y, Z), plan(Y, X), .022)
        a = _most(a, front(X, Z) + .0, .024)
        ridge = a + .030 * toe * core.smooth(Z, .055, .115) * (np.abs(X) / .05) ** 2      # vamp rises to a soft ridge
        # collar padding, ankle folds, the flex crease over the toes
        q = ridge - .0055 * np.exp(-((Z - .172 - .10 * np.maximum(Y - .0, 0)) / .012) ** 2) * core.smooth(-Y, -.030, .0)
        q = q + .0022 * np.sin((Z + .30 * Y) * 260 + 1.2 * np.sin(X * 60 + seed)) * np.exp(-((Z - .118) / .022) ** 2) * core.smooth(-Y, -.05, .0)
        q = q + .0020 * np.sin((Y - .25 * np.abs(X)) * 330 + seed) * np.exp(-((Y - .098) / .020) ** 2) * core.smooth(Z, .060, .085)
        mouth = (np.hypot(X / .031, (Y + .040) / .047) - 1) * .036
        room = np.minimum(np.maximum(q + .0085, .080 - Z), np.maximum(mouth, .160 - Z))
        return _most(q, -room, .005)
    o, P = _solid(f, (-.075, -.12, .018), (.075, .222, .216), .0036, 'boot_upper', .5); X, Y, Z = P.T
    lining = np.where(Z > .10, (np.hypot(X / .0285, (Y + .040) / .0455) - 1) * .0285, .02)
    worn = np.minimum(np.hypot(Y - .200, Z - .055) - .040, np.hypot(Y + .10, Z - .06) - .026)
    s1 = Y - (.066 + .9 * (Z - .075)) + .35 * np.abs(X); s2 = np.where(Y < .03, Z - (.088 + .55 * np.maximum(-Y - .03, 0)), .02)
    _keep(o, worn=worn, height=Z, seam1=np.where(Z < .135, s1, .02), seam2=s2, lining=lining)
    o.data.materials.append(_boot_leather()); ps = [o]
    # welt, midsole and a lugged sole with a raised arch
    mid = material('midsole', '#4c4035', .8); rub = material('lugs', '#262422', .9); q = _curve(pl + [(a, -b * (.90 if a > .02 else 1)) for a, b in pl[::-1]], .00001, 80)
    c = q.mean(0); d = q - c; nrm = np.linalg.norm(d, axis=1, keepdims=True)
    for grow, z0, z1, mm, nm in ((.0032, .020, .0275, mid, 'welt'), (.0022, .0065, .0205, rub, 'sole')):
        ring = q + d / nrm * grow; lift = np.where((ring[:, 0] > .165), (ring[:, 0] - .165) * .22, 0); rows = []
        for k, z in ((.0, z0), (1., z0), (1.0, (z0 + z1) / 2), (1., z1), (.0, z1)):
            v = c + (ring - c) * k; rows.append(np.c_[v[:, 1], v[:, 0], z + lift * (k > 0)])
        G = np.array(rows); G = np.concatenate([G, G[:, :1]], 1); w = s.grid(G[..., 0], G[..., 1], G[..., 2], nm); w.data.materials.append(mm); w.data.shade_smooth_by_angle(math.radians(40)) if hasattr(w.data, 'shade_smooth_by_angle') else None; ps.append(w)
    n = 34
    ring = _curve(pl + [(a, -b * (.90 if a > .02 else 1)) for a, b in pl[::-1]], .00001, n)
    for i, (a, b) in enumerate(ring):
        if -.030 < a < .030:
            continue
        t = ring[(i + 1) % n] - ring[i - 1]; ps.append(s.box((.012, .0095, .0095), (b * .945, a * .985, .0047 + max(a - .165, 0) * .22), rub, .0015, (0, 0, math.degrees(math.atan2(t[0], t[1])))))
    # tongue, eyelets and laces
    tg = material('tongue', '#4a3626', .75); T = np.linspace(0, 1, 12); w = np.linspace(-1, 1, 11)
    ty = .030 - .010 * T - .008 * T ** 2; tz = .150 + .068 * T; W = .019 + .005 * T - .006 * T ** 6
    G = s.grid(np.outer(W, w), ty[:, None] - np.outer(np.ones(12) * .015, w ** 2), tz[:, None] - np.outer(.002 + .010 * T, w ** 2), 'tongue'); G.data.materials.append(tg)
    so = G.modifiers.new('t', 'SOLIDIFY'); so.thickness = .007; so.offset = 0; G.modifiers.new('b', 'SUBSURF').render_levels = 1; ps.append(G)
    lace = material('lace', '#a3957b', .9); hook = material('eyelet', '#6f6555', .4, Metallic=.8)
    from scipy.spatial import cKDTree
    tree = cKDTree(P); rows = 6; eye = []
    for i in range(rows):
        u = i / (rows - 1); yy = .083 - .066 * u; zz = .108 + .080 * u
        row = []
        for sd in (-1, 1):
            p = P[tree.query((sd * (.021 + .004 * u), yy, zz))[1]]; row.append(p); m = s._mesh('primitive_uv_sphere_add', 'eyelet', hook, segments=10, ring_count=6, radius=.0036); m.location = tuple(p); ps.append(m)
        eye.append(row)
    out = np.array([0, .5, .85])
    for i in range(rows):
        a, b = eye[i]; up = out * .0075; ps.append(s.tube([tuple(a), tuple(a + up * .8), tuple((a + b) / 2 + up * 1.5), tuple(b + up * .8), tuple(b)], .0020, lace))
        if i < rows - 1:
            for k in (0, 1):
                a, b = eye[i][k], eye[i + 1][1 - k]; ps.append(s.tube([tuple(a), tuple(a + up), tuple((a + b) / 2 + up * 1.7), tuple(b + up), tuple(b)], .0020, lace))
    top = (eye[-1][0] + eye[-1][1]) / 2 + out * .012
    for sd in (-1, 1):      # a loose, tired bow
        j = r.uniform(-.004, .004, 3)
        ps.append(s.tube([tuple(top), tuple(top + (sd * .018, .012, .010)), tuple(top + (sd * .040, .024, -.004 + j[0])), tuple(top + (sd * .036, .030, -.026)), tuple(top + (sd * .014, .016, -.010)), tuple(top)], .0019, lace))
        ps.append(s.tube([tuple(top), tuple(top + (sd * .012, .020, -.004)), tuple(top + (sd * .024 + j[1], .036, -.034)), tuple(top + (sd * .030, .040 + j[2], -.068))], .0019, lace))
    ps.append(s.tube([(0, -.103, .176), (0, -.120, .190), (0, -.122, .206), (0, -.108, .208), (0, -.098, .192)], .0035, tg))
    e = link(bpy.data.objects.new('boot', None))
    for p in ps:
        p.parent = e
    return e


def boots(parent, at=(0, 0, 0)):
    """A pair of worn walking boots standing on the floor at `at`, one leaning a little on the other."""
    e = link(bpy.data.objects.new('boots', None)); e.parent = parent; e.location = at
    a, b = _boot(1), _boot(2); a.parent = b.parent = e
    a.location = (-.052, .02, 0); a.rotation_euler = (0, 0, math.radians(118))
    b.location = (.085, .045, .003); b.rotation_euler = (math.radians(1), math.radians(-7), math.radians(142))
    return e


# ---------------------------------------------------------------- ballet slippers
def _slipper(seed=0):
    """One soft slipper, toe toward +y, sole down at z = 0."""
    L = .236
    pl = [(0, 0), (.006, .017), (.035, .0265), (.080, .0250), (.125, .0300), (.165, .0365), (.200, .0310), (.226, .016), (L, 0)]
    plan = _Outline(pl + [(a, -b * (.88 if a > .1 else 1)) for a, b in pl[-2:0:-1]], .000004, .0025, .05, 1.)
    side = _Outline([(.001, .006), (-.002, .026), (.006, .052), (.018, .056), (.045, .046), (.080, .037), (.115, .036), (.145, .040), (.175, .038), (.205, .029), (.230, .017), (.236, .009), (.226, .002), (.17, .0), (.10, .003), (.05, .001), (.012, .0)], .000004, .0025, .05, 1.)

    def f(X, Y, Z):
        a = _most(side(Y, Z), plan(Y, X), .013)
        a = a + .0016 * np.sin(np.arctan2(X, Z - .012) * 13 + seed) * core.smooth(Y, .188, .214) * core.smooth(Z, .002, .010)          # gathered toe
        a = a + .0014 * np.sin(Y * 210 + 8 * X / .03 + seed) * np.exp(-((Y - .092) / .035) ** 2)
        mouth = np.hypot(X / (.0225 + .02 * np.maximum(Y - .06, 0)), (Y - .074) / .066) - 1
        inner = np.maximum(a + .0042, -(Z - .0045))
        cut = np.minimum(inner, np.maximum(mouth * .024, .022 - Z))
        return _most(a, -cut, .0018)
    o, P = _solid(f, (-.045, -.012, -.008), (.045, .246, .066), .0020, 'slipper', .5); X, Y, Z = P.T
    _keep(o, toe=np.hypot((Y - .222) / 1.25, X * .7, ) - .020, sole=np.where((Z < .0045), np.minimum(np.hypot(X / .024, (Y - .165) / .046) - 1, np.hypot(X / .019, (Y - .036) / .030) - 1) * .02, .02), edge=np.maximum(np.abs(np.hypot(X / (.0225 + .02 * np.maximum(Y - .06, 0)), (Y - .074) / .066) - 1) * .022 - .0035, .024 - Z), heel=np.where(Y < .03, X, .02))
    m = bpy.data.materials.get('slipper_cloth')
    if not m:
        m = material('slipper_cloth', '#d6bfae', .66, Sheen_Weight=.35, Subsurface_Weight=.08, Subsurface_Scale=.004); N = _Nodes(m); n1 = N.noise(26, 5); n2 = N.noise(420, 3)
        col = N.mix(N.under(n1, .48, .16), '#d9c4b2', '#c4aa96'); toe = N.math('MULTIPLY', N.under(N.attr('toe'), .004, .016), N.math('ADD', N.math('MULTIPLY', n1, 1.1), .20)); col = N.mix(toe, col, '#7e6a5c')
        col = N.mix(N.under(N.attr('edge'), 0, .0007), col, '#c39f8b'); col = N.mix(N.under(N.attr('sole'), 0, .002), col, '#a58d7c'); col = N.mix(N.line('heel', .0007, .0006), col, '#a88876')
        N.put(N.b.inputs['Base Color'], col); N.bump(N.math('ADD', N.math('MULTIPLY', n2, .35), n1), .0012)
    o.data.materials.append(m)
    e = link(bpy.data.objects.new('slipper', None)); o.parent = e
    bow = [s.tube([(0, .142, .040), (sd * .008, .146, .046), (sd * .014, .150, .042), (sd * .008, .150, .040), (0, .143, .041)], .0009, m) for sd in (-1, 1)] + [s.tube([(0, .142, .041), (sd * .004, .152, .044), (sd * .010, .166, .042)], .0008, m) for sd in (-1, 1)]
    for p in bow:
        p.parent = e
    return e


def slippers(parent, at=(0, 0, 0)):
    """A pair of ballet slippers hanging heel up by their elastics. `at` is the top of the peg."""
    from mathutils import Euler, Vector
    e = link(bpy.data.objects.new('slippers', None)); e.parent = parent; e.location = at
    band = material('elastic', '#cdb3a1', .75)
    for i, (x, y, z, turn) in enumerate(((-.030, -.018, -.078, (-83, 5, 152)), (.034, -.026, -.096, (-86, -7, 205)))):
        o = _slipper(i); o.parent = e; o.location = (x, y, z); R = Euler([math.radians(v) for v in turn]); o.rotation_euler = R
        for sd in (-1, 1):
            q = Vector((x, y, z)) + R.to_matrix() @ Vector((sd * .022, .040, .036)); peg = Vector((sd * .006 + (.004 if i else -.004), -.004, .006))
            for off in (-.0022, 0, .0022):
                ps = [q + Vector((off, 0, -.004)), q.lerp(peg, .35) + Vector((sd * .010 + off, -.005, 0)), q.lerp(peg, .75) + Vector((sd * .005 + off, -.002, 0)), peg + Vector((off, 0, 0)), Vector((off, .006, .009))]
                t = s.tube([tuple(p) for p in ps], .0014, band); t.parent = e
    return e


# ---------------------------------------------------------------- a desk chair
def desk_chair(x, y, yaw=0, seat=.46, arms=False):
    """A plain office chair with a curved back, facing -y like sets.chair."""
    cloth = material('chaircloth', '#56635f', .92, Sheen_Weight=.2); shell = material('chairshell', '#2c3130', .55); steel = material('chairsteel', '#7b807d', .35, Metallic=.8)
    e = link(bpy.data.objects.new('desk_chair', None)); ps = []
    u = np.linspace(-1, 1, 13); v = np.linspace(-1, 1, 13); U, V = np.meshgrid(u, v)
    a = np.sign(U) * np.abs(U); squash = np.sqrt(np.clip(1 - .5 * V ** 4, 0, 1)); squash2 = np.sqrt(np.clip(1 - .5 * U ** 4, 0, 1))
    pad = s.grid(.245 * a * squash, .235 * V * squash2, seat - .012 - .030 * core.smooth(-V, .55, 1.0) + .012 * U ** 2, 'seat')
    back = s.grid(.225 * U * np.sqrt(np.clip(1 - .55 * V ** 4, 0, 1)), .235 - .055 * U ** 2 + .035 * (V + .15) ** 2 + .045 * V, seat + .385 + .215 * V * np.sqrt(np.clip(1 - .45 * U ** 4, 0, 1)), 'back')
    for o, t in ((pad, .055), (back, .036)):
        o.data.materials.append(cloth); m = o.modifiers.new('t', 'SOLIDIFY'); m.thickness = t; m.offset = 0; b = o.modifiers.new('b', 'SUBSURF'); b.levels = b.render_levels = 3; ps.append(o)
    ps += [s.tube([(0, .10, seat - .055), (0, .24, seat - .060), (0, .315, seat + .04), (0, .300, seat + .20), (0, .275, seat + .34)], .017, shell), s.box((.20, .24, .035), (0, .02, seat - .060), shell, .012),
           s.rod((0, 0, .11), (0, 0, seat - .06), .024, steel), s.rod((0, 0, .085), (0, 0, .24), .033, shell)]
    for k in range(5):
        q = 2 * math.pi * k / 5 + .3; c, d = math.cos(q), math.sin(q); ps.append(s.tube([(0, 0, .125), (c * .10, d * .10, .118), (c * .285, d * .285, .078)], .017, shell))
        for o in (-.012, .012):
            n = np.array([-d, c, 0]); m = np.array([c * .285, d * .285, .029]); ps.append(s.rod(tuple(m + n * (o - .008)), tuple(m + n * (o + .008)), .029, shell))
    for sd in (-1, 1) if arms else ():
        ps.append(s.tube([(sd * .20, .02, seat - .055), (sd * .285, .02, seat - .040), (sd * .290, .02, seat + .10), (sd * .285, .02, seat + .185)], .012, shell)); ps.append(s.box((.055, .23, .026), (sd * .285, -.01, seat + .195), shell, .012))
    for p in ps:
        p.parent = e
    e.location = (x, y, 0); e.rotation_euler = (0, 0, math.radians(yaw)); return e
