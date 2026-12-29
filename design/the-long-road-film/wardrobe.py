"""Clothes, shoes and small worn things for the long road film.

    dress(body, who, age, outfit=None) -> [objects]   everything a person wears
    pack(body, who, age)               -> [objects]   a small plain day pack
    settle(person)                                    after person.pose(): cloth falls on the pose
    Settler(body, objects, rig).run(...)              the same, frame by frame

`body` is the shared 10582-vertex body in rest pose at the origin, facing -Y,
with one vertex group per bone. Every garment is cut from the body surface by
smooth fields (sleeve length, hem height, neckline), eased outwards, straightened,
and left to fall under its own weight in a small numpy cloth solver, so it hangs
instead of clinging. Garments carry the same vertex groups as the body.
The body gets a "covered" vertex group for a Mask modifier.
"""
import hashlib, math, os, sys
import bpy
import numpy as np
from scipy.sparse import csr_matrix, coo_matrix, identity, vstack, diags
from scipy.spatial import cKDTree

HERE = os.path.dirname(os.path.abspath(__file__))
def cache_dir():
    d = os.environ.get('FORM_WARDROBE_CACHE')
    if d: return d
    c = sys.modules.get('core'); return os.path.join(getattr(c, 'S', '/nowhere'), 'wardrobe', 'cache')

CODE = hashlib.md5(open(os.path.abspath(__file__), 'rb').read()).hexdigest()[:8]

def cached(tag, parts, make):
    """Keeps finished cloth solves on disk. Everything can be rebuilt without it."""
    CACHE = cache_dir()
    if not os.path.isdir(CACHE): return make()
    h = hashlib.md5(CODE.encode())
    for p in parts: h.update(np.round(np.asarray(p, float), 5).tobytes())
    f = os.path.join(CACHE, f'{tag}_{h.hexdigest()[:16]}.npz')
    if os.path.exists(f):
        try: return np.load(f)['x'].astype(float)
        except Exception: pass
    x = make(); t = f + f'.{os.getpid()}.tmp.npz'; np.savez(t, x=np.asarray(x, np.float32)); os.replace(t, f)
    return x

# ------------------------------------------------------------------ people
BASE = dict(hiker='f', dancer='f', player='m', partner='m')

# joints on the two source bodies, in metres (left side, x > 0)
JOINT = {
    'm': dict(sh=(.195, .010, 1.345), el=(.297, -.004, 1.080), wr=(.385, -.092, .845),
              hip=(.105, .000, .800), kn=(.128, -.002, .470), an=(.170, .050, .085),
              armpit=1.155, split=(.185, .25), crotch=.755, neck=1.405),
    'f': dict(sh=(.165, .008, 1.320), el=(.250, .022, 1.045), wr=(.345, -.050, .845),
              hip=(.095, .000, .800), kn=(.108, -.002, .455), an=(.128, .045, .085),
              armpit=1.165, split=(.148, .20), crotch=.755, neck=1.375),
}

def srgb(h):
    h = h.lstrip('#')
    c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple(x / 12.92 if x <= .04045 else ((x + .055) / 1.055) ** 2.4 for x in c) + (1,)

COL = dict(
    trainer='#7f7e79',
    moss='#545a40', offwhite='#d6cdbc', stone='#978a73', leather='#5b3f2b',
    slate='#4a5a6b', charcoal='#38393b', ochre='#a27434', ink='#272c38',
    sock='#dcd5c7', aubergine='#472e3c', legging='#38383c', ballet='#d3bba8',
    knit='#8c8b88', sage='#a3a797', umber='#4c443d', coat='#766a5e',
    overshirt='#4a4f4a', flat='#3b2f28', fog='#8f9294', clay='#9a6f58',
    canvas='#6a5f50', court='#cfc6b4', rubber='#a3977f', sole='#2c2622', lace='#b9ab93')


# ------------------------------------------------------------------ small mesh kit
class Src:
    """The body as arrays, plus smooth fields used for cutting."""

    def __init__(s, body, base, who=None):
        me = body.data
        n = len(me.vertices)
        v = np.empty(n * 3); me.vertices.foreach_get('co', v)
        s.V = v.reshape(-1, 3)
        ls = np.empty(len(me.polygons), int); lt = ls.copy()
        me.polygons.foreach_get('loop_start', ls); me.polygons.foreach_get('loop_total', lt)
        li = np.empty(len(me.loops), int); me.loops.foreach_get('vertex_index', li)
        s.F = [tuple(li[a:a + b]) for a, b in zip(ls, lt)]
        s.n = n
        s.J = JOINT[base]; s.base = base
        s.C = canon(base, s.V)
        # weights
        s.bones = [g.name for g in body.vertex_groups if g.name != 'covered']
        ix = {g.index: s.bones.index(g.name) for g in body.vertex_groups if g.name != 'covered'}
        r, c, w = [], [], []
        for p in me.vertices:
            for g in p.groups:
                if g.group in ix and g.weight > 1e-4:
                    r.append(p.index); c.append(ix[g.group]); w.append(g.weight)
        s.W = csr_matrix((w, (r, c)), (n, max(1, len(s.bones))))
        s.fields()
        s.E = edges(s.F)
        if base == 'f': s.V = s.soften(s.V, who == 'dancer')
        s.N = vnormals(s.V, tri(s.F))

    def soften(s, V, close=False, rounds=34):
        """Clothes lie on a calmer chest and belly than the bare figure has (that skin is hidden)."""
        up = lambda x, a, b: np.clip((x - a) / (b - a), 0, 1) ** 2 * (3 - 2 * np.clip((x - a) / (b - a), 0, 1))
        w = up(s.z, .90, .98) * (1 - up(s.z, 1.245, 1.29)) * (1 - up(s.y, -.03, .01)) * (1 - up(s.ax, .135, .165)) * ~s.isarm
        E = s.E; A = coo_matrix((np.ones(len(E) * 2), (np.r_[E[:, 0], E[:, 1]], np.r_[E[:, 1], E[:, 0]])), (s.n, s.n)).tocsr(); A = diags(1 / np.maximum(np.asarray(A.sum(1)).ravel(), 1)) @ A
        V = V.copy()
        if close:       # a fitted top holds a fuller middle in by a little more than half
            b = up(s.z, .86, .93) * (1 - up(s.z, 1.10, 1.18)) * (1 - up(s.y, .0, .05)) * ~s.isarm; w = np.maximum(w, b * .8)
            V[:, 1] += .62 * b * np.clip(s.C[:, 1] * s.k - V[:, 1], 0, .05)
        for _ in range(rounds): V += (.6 * w)[:, None] * (A @ V - V)
        return V

    def fields(s):
        J, C = s.J, s.C
        x, y, z = C.T
        ax = np.abs(x)
        P = np.stack([ax, y, z], 1)
        sh, el, wr = (np.array(J[k]) for k in ('sh', 'el', 'wr'))
        L1 = np.linalg.norm(el - sh); L2 = np.linalg.norm(wr - el)
        d1, d2 = (el - sh) / L1, (wr - el) / L2
        s.arm = (np.minimum((P - sh) @ d1, L1) + np.maximum((P - el) @ d2, 0))
        s.isarm = (ax > J['split'][0] + (J['armpit'] - .005 - z) * J['split'][1]) & (z < J['armpit'] + .02 + (ax - J['split'][0]) * .45)
        s.L1, s.L2 = L1, L2
        s.x, s.y, s.z, s.ax = x, y, z, ax
        s.k = (s.V[:, 2].max() - s.V[:, 2].min()) / (z.max() - z.min())   # this body against the source body
        s.tag = np.stack([s.isarm * np.sign(x) * .3,
                          np.clip(x / .02, -1, 1) * np.clip((J['crotch'] - z) / .05, 0, 1) * (~s.isarm) * .12], 1)


_canon = {}
def canon(base, V):
    """Source body coordinates (index space) used only for cutting lines."""
    if base in _canon:
        return _canon[base]
    f = blend_file()
    if f:
        name = 'GEO-body_female_realistic' if base == 'f' else 'GEO-body_male_realistic'
        with bpy.data.libraries.load(f) as (a, b):
            b.objects = [name]
        o = b.objects[0]
        c = np.empty(len(o.data.vertices) * 3); o.data.vertices.foreach_get('co', c)
        me = o.data
        bpy.data.objects.remove(o); bpy.data.meshes.remove(me)
        _canon[base] = c.reshape(-1, 3)
        return _canon[base]
    return V

def blend_file():
    p = os.environ.get('FORM_FILM_BODIES', '')
    if p and os.path.exists(p):
        return p
    try:
        import core
        for k in dir(core):
            v = getattr(core, k)
            if isinstance(v, str) and v.endswith('human_base_meshes_bundle.blend') and os.path.exists(v):
                return v
    except Exception:
        pass
    return None

def tri(F):
    return np.array([(f[0], f[i], f[i + 1]) for f in F for i in range(1, len(f) - 1)], int)

def vnormals(V, T):
    fn = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]])
    N = np.stack([sum(np.bincount(T[:, k], fn[:, a], len(V)) for k in range(3)) for a in range(3)], 1)
    return N / np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-12)

def edges(F):
    e = np.array([(f[i], f[(i + 1) % len(f)]) for f in F for i in range(len(f))], int)
    return np.unique(np.sort(e, 1), axis=0)

def clip(F, M, f):
    """Keep the part where field f >= 0. Vertices close to the line slide onto it,
    so hems stay clean. Returns faces, vertex matrix, and a function carrying fields."""
    n = len(f)
    f = f.copy()
    E = edges(F)
    a, b = E[:, 0], E[:, 1]
    cut = (f[a] >= 0) != (f[b] >= 0)
    a, b = a[cut], b[cut]
    t = f[a] / (f[a] - f[b])
    # slide near vertices
    best = {}
    for i, j, u in zip(a, b, t):
        for p, q, w in ((i, j, u), (j, i, 1 - u)):
            if w < .36 and (p not in best or w < best[p][1]):
                best[p] = (q, w)
    r, c, w = list(range(n)), list(range(n)), [1.] * n
    for p, (q, u) in best.items():
        w[p] = 1 - u; r.append(p); c.append(q); w.append(u); f[p] = 0
    nn = n
    new = {}
    for i, j in zip(a, b):
        if f[i] == 0 or f[j] == 0:
            continue
        u = f[i] / (f[i] - f[j])
        r += [nn, nn]; c += [i, j]; w += [1 - u, u]
        new[(i, j)] = new[(j, i)] = nn; nn += 1
    G = []
    for q in F:
        s = [f[i] for i in q]
        if min(s) >= 0:
            if max(s) > 0: G.append(q)
            continue
        if max(s) <= 0:
            continue
        o = []
        for k, i in enumerate(q):
            j = q[(k + 1) % len(q)]
            if f[i] >= 0: o.append(i)
            if (i, j) in new: o.append(new[(i, j)])
        if len(o) > 2: G.append(tuple(o))
    T = csr_matrix((w, (r, c)), (nn, n))
    used = np.zeros(nn, bool); used[[i for q in G for i in q]] = True
    idx = np.cumsum(used) - 1
    G = [tuple(int(idx[i]) for i in q) for q in G]
    return G, (T @ M)[np.where(used)[0]]

def subdivide(F, M):
    n = M.shape[0]
    E = edges(F); key = {(a, b): n + k for k, (a, b) in enumerate(map(tuple, E))}
    r = list(range(n)); c = list(range(n)); w = [1.] * n
    for k, (a, b) in enumerate(E):
        r += [n + k] * 2; c += [a, b]; w += [.5, .5]
    m = n + len(E); G = []
    for q in F:
        for i in q: r.append(m); c.append(i); w.append(1 / len(q))
        L = len(q)
        e = [key[tuple(sorted((q[i], q[(i + 1) % L])))] for i in range(L)]
        for i in range(L):
            G.append((q[i], e[i], m, e[i - 1]))
        m += 1
    return G, csr_matrix((w, (r, c)), (m, n)) @ M

def loops(F):
    """Ordered boundary loops following face orientation."""
    H = {}
    he = {(q[i], q[(i + 1) % len(q)]) for q in F for i in range(len(q))}
    for a, b in he:
        if (b, a) not in he: H[a] = b
    out = []
    while H:
        s = next(iter(H)); L = [s]; k = H.pop(s)
        while k != s and k in H:
            L.append(k); k = H.pop(k)
        out.append(L)
    return sorted(out, key=len, reverse=True)


class Lap:
    """Uniform Laplacian; edge vertices only listen to edge neighbours."""
    def __init__(s, F, n):
        E = edges(F)
        A = coo_matrix((np.ones(len(E) * 2), (np.r_[E[:, 0], E[:, 1]], np.r_[E[:, 1], E[:, 0]])), (n, n)).tocsr()
        s.bound = np.zeros(n, bool); s.L = loops(F)
        for l in s.L: s.bound[l] = True
        keep = diags((~s.bound).astype(float)) @ A
        r, c = [], []
        for l in s.L:
            for i in range(len(l)):
                r += [l[i], l[i]]; c += [l[i - 1], l[(i + 1) % len(l)]]
        B = coo_matrix((np.ones(len(r)), (r, c)), (n, n)).tocsr()
        A = keep + B
        d = np.maximum(np.asarray(A.sum(1)).ravel(), 1)
        s.A = diags(1 / d) @ A
        s.E = E

    def smooth(s, X, k, lam=.5, mask=None):
        for _ in range(k):
            d = lam * (s.A @ X - X)
            X = X + (d if mask is None else d * mask)
        return X


KEY = .15   # how strongly a collision prefers the skin the cloth was cut from

class Body:
    """Collision surface: dense samples of the body with normals and part tags,
    so a sleeve is pushed by its own arm and a trouser leg by its own leg.
    Finished inner garments can be added, so outer layers lie on top of them."""
    def __init__(s, src, V=None):
        s.src = src
        V = src.V if V is None else V
        G, S = subdivide(src.F, identity(src.n, format='csr'))
        s.S = S; s.G = tri(G)
        s.use = np.where(S @ np.where(src.isarm, src.arm - src.L1 - src.L2, -1) < -.004)[0]    # hands never push cloth
        s.ref = S @ src.V * KEY
        s.extra = []
        s.set(V)

    def add(s, X, T, ref=None):
        s.extra.append((X, vnormals(X, T), (X if ref is None else ref) * KEY)); s.build()

    def set(s, V):
        s.P = s.S @ V
        s.PN = vnormals(s.P, s.G)
        s.build()

    over = None
    def build(s): s.tree = None

    def ready(s):
        s.room = np.concatenate([np.zeros(len(s.use))] + [np.full(len(e[0]), .0045) for e in s.extra])
        P = [s.P[s.use]] + [e[0] for e in s.extra]; s.Q = np.concatenate(P)
        s.N = np.concatenate([s.PN[s.use]] + [e[1] for e in s.extra])
        s.tree = cKDTree(np.c_[s.Q, np.concatenate([s.ref[s.use]] + [e[2] for e in s.extra])])

    def dist(s, X, ref):
        if s.tree is None: s.ready()
        _, i = s.tree.query(np.c_[X, ref * KEY], workers=2)
        n = s.N[i]
        return ((X - s.Q[i]) * n).sum(1) - s.room[i], n

    def push(s, X, ref, ease):
        d, n = s.dist(X, ref)
        k = np.clip(ease - d, 0, .05)

        Y = X + n * k[:, None]
        if s.over is not None:      # straps hold the cloth down
            P, N, h, R0, t = s.over; r, i = t.query(Y, distance_upper_bound=.035); ok = np.isfinite(r); i = i[ok]
            if ok.any():
                q = Y[ok] - P[i]; up = (q * N[i]).sum(1); lat = np.linalg.norm(q - up[:, None] * N[i], axis=1)
                Y[ok] -= N[i] * (np.maximum(up + .0045, 0) * (lat < h[i] * 1.05) * (np.linalg.norm(np.asarray(ref)[ok] - R0[i], axis=1) < .07))[:, None]
        return Y, k > 0


# ------------------------------------------------------------------ garment
class Cloth:
    hold = None
    def __init__(s, src, col, cuts, sub=1):
        F, M = src.F, identity(src.n, format='csr')
        for f in cuts:
            F, M = clip(F, M, M @ np.asarray(f, float))
        for _ in range(sub):
            F, M = subdivide(F, M)
        s.src, s.col, s.F, s.M = src, col, F, M
        s.lap = Lap(F, M.shape[0])
        s.X = M @ src.V
        s.tag = M @ src.tag; s.ref = M @ src.V
        s.T = tri(F)

    def f(s, a):
        return s.M @ np.asarray(a, float)

    def ease(s, e, relax=30, lam=.6):
        """Blow out to `e` off the skin and stretch over the hollows."""
        b = s.col
        X = s.X + (s.M @ s.src.N) * np.reshape(e, (-1, 1))
        for i in range(relax):
            X = s.lap.smooth(X, 2, lam)
            X, _ = b.push(X, s.ref, e)
        s.X = X
        return s

    def legs(s, R, blend=.10):
        """Straight-hanging trouser legs: at least radius R(t) round the leg line."""
        J = s.src.J
        z = s.f(s.src.z); side = np.sign(s.X[:, 0])
        V, C = s.src.V, s.src.C
        # leg line measured on this body
        zs = np.linspace(J['crotch'], .06, 24)
        for sd in (1, -1):
            ax = []
            for q in zs:
                m = (np.abs(s.src.z - q) < .03) & (s.src.x * sd > 0) & (~s.src.isarm) & (np.abs(s.src.y) < .2)
                p = V[m]; ax.append([(p[:, 0].min() + p[:, 0].max()) / 2, (p[:, 1].min() + p[:, 1].max()) / 2, p[:, 2].mean()])
            ax = np.array(ax)
            ax[-4:, 1] = ax[-5, 1] + (ax[-4:, 1] - ax[-5, 1]) * .0
            m = (side == sd) & (z < J['crotch'] + blend)
            c = np.stack([np.interp(-z[m], -zs, ax[:, k]) for k in (0, 1)], 1)
            d = s.X[m][:, :2] - c
            r = np.linalg.norm(d, axis=1) + 1e-6
            w = np.clip((J['crotch'] + blend - z[m]) / (blend + .05), 0, 1); w = w * w * (3 - 2 * w)
            tgt = np.interp(-z[m], -np.array([k[0] for k in R]), [k[1] * s.src.k for k in R])
            # soft max of body radius and pattern radius
            rr = np.maximum(r, tgt)
            # keep the inside seam from crossing the other leg
            q = c + d * ((r + (rr - r) * w) / r)[:, None]
            q[:, 0] = np.where(q[:, 0] * sd < .008, .008 * sd, q[:, 0]) * (w > .5) + q[:, 0] * (w <= .5)
            s.X[m, :2] = q
        return s

    def skirt(s, hemf, drop, flare=.05, step=.013):
        """Grows cloth straight down from the hem (a long coat)."""
        on = np.abs(s.f(hemf)) < 1e-6; l = max(s.lap.L, key=lambda q: on[q].sum()); m = [bool(on[i]) for i in l]
        k = next(i for i in range(len(l)) if m[i] and not m[i - 1]) if not all(m) else 0
        l = l[k:] + l[:k]; run = [i for i in l if on[i]]; closed = all(m)
        run = np.array(run); p = s.X[run]; c = p.mean(0) * [1, 1, 0]; nr = max(2, int(drop / step)); nc = len(run); n = len(s.X)
        rows = [p] + [c + (p - c) * [1 + flare * r / nr, 1 + flare * r / nr, 1] - np.array([0, 0, drop * r / nr]) for r in range(1, nr + 1)]
        ids = [run] + [np.arange(n + r * nc, n + (r + 1) * nc) for r in range(nr)]
        F = list(s.F)
        for r in range(nr):
            for j in range(nc if closed else nc - 1):
                q = (j + 1) % nc; F.append((int(ids[r][q]), int(ids[r][j]), int(ids[r + 1][j]), int(ids[r + 1][q])))
        s.F = F; s.X = np.r_[s.X, np.concatenate(rows[1:])]
        s.M = vstack([s.M] + [s.M[run]] * nr).tocsr(); s.ref = np.r_[s.ref, np.concatenate(rows[1:])]; s.tag = np.r_[s.tag, np.zeros((nr * nc, 2))]
        s.lap = Lap(F, len(s.X)); s.T = tri(F); s.low = np.r_[np.zeros(n), np.repeat(np.arange(1, nr + 1) / nr, nc)]
        return s

    def trunk(s):
        """1 on the body of a garment, fading to 0 where shoulder and upper arm belong to the sleeve."""
        J = s.src.J; ax, cz = s.f(s.src.ax), s.f(s.src.z)
        return np.maximum(np.clip((J['sh'][0] - .02 - ax) / .03, 0, 1), np.clip((J['armpit'] - cz) / .05, 0, 1)) * (np.abs(s.tag[:, 0]) < .02)

    def hang(s, k=.22, zmax=9, amount=1.):
        """Below the widest point above it, cloth hangs instead of following the body."""
        own = s.trunk()
        z = s.X[:, 2]; m = (own > .02) & (z < zmax)
        cy = np.median(s.X[m][:, 1])
        th = np.arctan2(s.X[:, 0], -(s.X[:, 1] - cy)); r = np.hypot(s.X[:, 0], s.X[:, 1] - cy)
        nt, nz = 72, 64
        z0, z1 = z[m].min(), z[m].max() + 1e-6
        it = ((th / (2 * np.pi) + .5) * nt).astype(int) % nt
        iz = np.clip(((z - z0) / (z1 - z0) * nz).astype(int), 0, nz - 1)
        G = np.zeros((nz, nt)); top = m & (own > .6); np.maximum.at(G, (iz[top], it[top]), r[top])
        for _ in range(4):
            G = np.maximum(G, (np.roll(G, 1, 1) + np.roll(G, -1, 1)) / 2 * (G == 0))
        dz = (z1 - z0) / nz
        for i in range(nz - 2, -1, -1):
            G[i] = np.maximum(G[i], G[i + 1] - k * dz)
        for _ in range(3):
            G = (G + np.roll(G, 1, 1) + np.roll(G, -1, 1)) / 3
        t = np.maximum(r, G[iz, it])
        g = np.where(m, 1 + (t / np.maximum(r, 1e-6) - 1) * amount * own, 1)
        s.X[:, 0] *= g; s.X[:, 1] = cy + (s.X[:, 1] - cy) * g
        s.X = s.lap.smooth(s.X, 6, .5)
        return s

    def fall(s, pin, slack=1.03, steps=160, thick=.004, stiff=.9, bend=.12, grav=.00008, extra=None):
        """Small position-based cloth solve on the rest pose; `pin` 1 = held."""
        s.par = dict(slack=slack, thick=thick, stiff=stiff, bend=bend, grav=grav, parts=s.parts()); s.R0 = s.X.copy()
        s.X = cached('rest', [s.X, s.pin if pin is None else pin, slack, 0 if s.hold is None else s.hold, steps, thick, grav], lambda: solve(s.X, s.X, s.F, s.lap.E, s.col, s.ref, pin, slack, steps, thick, stiff, bend, grav, parts=s.par['parts'], hold=s.hold, home=s.R0))
        return s

    def parts(s):
        S = s.src; t = s.tag; P = []; ramp = lambda x: .005 - .045 * (1 - np.clip(x, 0, 1))
        arm = s.f(S.arm); low = S.J['armpit'] - s.f(S.z); body = np.where((np.abs(t[:, 0]) < .01) & (low > .0))[0]
        for sd in (1, -1):
            a = np.where((t[:, 0] * sd > .29) & (arm > .15))[0]
            if len(a) and len(body): P.append((a, body, ramp((arm[a] - .15) / .10), ramp(low[body] / .10)))
        z = S.J['crotch'] - s.f(S.z); l, r = np.where((z > .01) & (t[:, 1] > .02))[0], np.where((z > .01) & (t[:, 1] < -.02))[0]
        if len(l) and len(r): P.append((l, r, ramp((z[l] - .01) / .08), ramp((z[r] - .01) / .08)))
        return P

    def snug(s, field, width=.02, k=1.):
        """Cuffs grip: the last stretch before this edge stays where the skin takes it."""
        d = np.abs(s.f(field)); m = np.abs(s.tag[:, 0]) > .2 if field.max() < .31 and (s.src.isarm & (np.abs(field) < .29)).any() else np.ones(len(d), bool)
        s.pin = np.maximum(s.pin, np.where(m, np.clip(1.6 - d / width, 0, 1) * k, 0)); return s

    def weights(s, smooth=0):
        W = (s.M @ s.src.W)
        if smooth:
            W = W.toarray(); W = s.lap.smooth(W, smooth, .6); W[W < .003] = 0
            W /= np.maximum(W.sum(1, keepdims=True), 1e-9); W = csr_matrix(W)
        if hasattr(s, 'low') and 'thighL' in s.src.bones:
            m = np.where(s.low > 0)[0]; W = W.tolil(); b = s.src.bones; x = np.clip(s.X[m, 0] / .16 * .5 + .5, 0, 1); x = x * x * (3 - 2 * x)
            t = np.clip(s.low[m] * 3, 0, 1); V = np.zeros((len(m), len(b))); V[:, b.index('pelvis')] = .45; V[:, b.index('thighL')] = .55 * x; V[:, b.index('thighR')] = .55 * (1 - x)
            W[m] = W[m].toarray() * (1 - t)[:, None] + V * t[:, None]; W = W.tocsr()
        s.W = W
        return s


def diagonals(F):
    q = np.array([f for f in F if len(f) == 4], int)
    return np.r_[q[:, [0, 2]], q[:, [1, 3]]] if len(q) else np.zeros((0, 2), int)

def bends(F, n):
    """Second-neighbour pairs across each vertex of the quad grid."""
    opp = {}
    for q in F:
        if len(q) != 4: continue
        for i in range(4):
            opp.setdefault(tuple(sorted((q[i], q[(i + 1) % 4]))), []).append((q[(i + 3) % 4], q[(i + 2) % 4], q[i], q[(i + 1) % 4]))
    P = []
    for e, l in opp.items():
        if len(l) == 2:
            a, b = l
            m = {a[2]: a[0], a[3]: a[1]}; k = {b[2]: b[0], b[3]: b[1]}
            for v in e: P.append((m[v], k[v]))
    return np.array(P, int).reshape(-1, 2)

def tethers(X, E, pin):
    """For each point the nearest held point along the cloth: it can never hang further away
    than that, which stops the cloth from stretching under its own weight."""
    from scipy.sparse.csgraph import dijkstra
    src = np.where(np.asarray(pin) > .98)[0]
    if not len(src): return None
    l = np.linalg.norm(X[E[:, 0]] - X[E[:, 1]], axis=1); n = len(X)
    G = coo_matrix((np.r_[l, l], (np.r_[E[:, 0], E[:, 1]], np.r_[E[:, 1], E[:, 0]])), (n, n)).tocsr()
    d, _, a = dijkstra(G, indices=src, min_only=True, return_predecessors=True)
    ok = np.isfinite(d) & (d > 0)
    return a, np.where(ok, d, 1e9)

def apart(X, parts, normals):
    """Keeps sleeves off the body of the garment and one trouser leg off the other."""
    for a, b, ga, gb in parts:
        ta, tb = cKDTree(X[a]), cKDTree(X[b])
        for p, q, t, g0, g1 in ((a, b, tb, ga, gb), (b, a, ta, gb, ga)):
            d, i = t.query(X[p], distance_upper_bound=.05, workers=2); ok = np.isfinite(d)
            if not ok.any(): continue
            v = p[ok]; w = q[i[ok]]; n = normals[w]; s = ((X[v] - X[w]) * n).sum(1)
            k = np.clip(np.minimum(g0[ok], g1[i[ok]]) - s, 0, .03) * .5
            X[v] += n * k[:, None]
    return X

def prepare(R, F, E, pin, slack, stiff, bend, out):
    """Everything about a garment that stays the same from frame to frame."""
    n = len(R)
    Dg, Bd = diagonals(F), bends(F, n)
    A = np.r_[E, Dg, Bd]
    k = np.r_[np.full(len(E), stiff), np.full(len(Dg), stiff * .35), np.full(len(Bd), bend)]
    sl = np.asarray(slack, float)
    sl = np.full(n, sl) if sl.ndim == 0 else sl
    L = np.linalg.norm(R[A[:, 0]] - R[A[:, 1]], axis=1) * (sl[A[:, 0]] + sl[A[:, 1]]) / 2
    ispress = np.r_[np.zeros(len(E) + len(Dg), bool), np.ones(len(Bd), bool)]
    free = 1 - np.clip(np.asarray(pin, float), 0, 1)
    deg = np.bincount(A.ravel(), np.r_[k, k], n) + 1e-9
    i, j = A.T
    wi = free[i]; wj = free[j]; ws = np.maximum(wi + wj, 1e-9)
    u = 1.5 * free / np.maximum(deg, 1); r = np.arange(len(A)); f4 = np.float32
    SP = coo_matrix((np.r_[wi * u[i], -wj * u[j]], (np.r_[i, j], np.r_[r, r])), (n, len(A))).tocsr().astype(f4)
    Q4 = np.array([f if len(f) == 4 else (f[0], f[1], f[2], f[2]) for f in F], int)
    out.update(A=A, L=L.astype(f4), k=(k / ws).astype(f4), free=free.astype(f4), SP=SP, Q4=Q4, T3=tri(F), tie=tethers(R, E, pin))
    return out

def solve(X, R, F, E, col, tag, pin, slack, steps, thick, stiff, bend, grav, damp=.93, start=None, inner=4, parts=(), hold=None, home=None, pre=None, faces=10):
    """X start, R rest shape. Jacobi position-based dynamics; deterministic."""
    if pre is None or 'SP' not in pre: pre = prepare(R, F, E, pin, slack, stiff, bend, {} if pre is None else pre)
    n = len(X); A, L, k, free, SP, Q4, T3, tie = (pre[q] for q in ('A', 'L', 'k', 'free', 'SP', 'Q4', 'T3', 'tie')); i, j = A.T
    V = np.zeros_like(X); X = X.copy()
    X = X.astype(np.float32); V = V.astype(np.float32)
    th4 = np.asarray(thick, float); th4 = th4[Q4].mean(1) * .8 if th4.ndim else np.full(len(Q4), th4 * .8)
    for it in range(steps):
        old = X
        X = X + V * damp * free[:, None]
        X[:, 2] -= grav * free
        if start is not None: X = np.where(free[:, None] > 0, X, start)
        for _ in range(inner):
            d = X[j] - X[i]
            l = np.sqrt((d * d).sum(1)) + 1e-9
            c = (l - L) / l * k
            X = X + SP @ (d * c[:, None])
        if hold is not None and home is not None: X = X + (home - X) * hold
        if tie is not None:
            d = X - X[tie[0]]; l = np.sqrt((d * d).sum(1)) + 1e-9
            X = X - d * (np.maximum(l - tie[1] * 1.03, 0) / l * .5 * free)[:, None]
        if it % 4 == 0 or it > steps - 6:
            X2, hit = col.push(X, tag, thick)
            if it > steps - faces:     # faces too, so knees and elbows never show through
                m = X2[Q4].mean(1); y, h2 = col.push(m, tag[Q4].mean(1), th4)
                if h2.any():
                    d4 = (y - m)[h2]; D4 = np.zeros_like(X2); c4 = np.zeros(n)
                    for a in range(4): np.add.at(D4, Q4[h2, a], d4); np.add.at(c4, Q4[h2, a], 1)
                    X2 = X2 + D4 / np.maximum(c4, 1)[:, None] * 1.3
            if len(parts) and it % 8 == 0:
                X2 = apart(X2.copy(), parts, vnormals(X2, T3))
            X = np.where(free[:, None] > 0, X2, X)
            hit = hit & (free > 0)
        V = X - old
        V[hit] *= .35
        s2 = np.sqrt((V * V).sum(1)); mx = .006
        V *= np.minimum(1, mx / np.maximum(s2, 1e-9))[:, None]
    return X


# ------------------------------------------------------------------ Blender side
_mats = {}
def cloth_mat(name, col, weave=1400., bump=.05, rough=.85, sheen=.22, kind='weave', var=.045):
    key = f'wr_{name}'
    m = bpy.data.materials.get(key)
    if m: return m
    m = bpy.data.materials.new(key); m.use_nodes = True
    nt = m.node_tree; N, L = nt.nodes, nt.links
    b = N.get('Principled BSDF') or N.new('ShaderNodeBsdfPrincipled')
    c = srgb(COL.get(col, col))
    at = N.new('ShaderNodeAttribute'); at.attribute_name = 'rest'
    ns = N.new('ShaderNodeTexNoise'); ns.inputs['Scale'].default_value = 9; ns.inputs['Detail'].default_value = 5
    L.new(at.outputs['Vector'], ns.inputs['Vector'])
    mix = N.new('ShaderNodeMix'); mix.data_type = 'RGBA'
    mix.inputs[6].default_value = tuple(x * (1 - var * 1.6) for x in c[:3]) + (1,)
    mix.inputs[7].default_value = tuple(min(1, x * (1 + var * 1.6)) for x in c[:3]) + (1,)
    L.new(ns.outputs[0], mix.inputs[0]); L.new(mix.outputs[2], b.inputs['Base Color'])
    b.inputs['Roughness'].default_value = rough
    if 'Sheen Weight' in b.inputs:
        b.inputs['Sheen Weight'].default_value = sheen; b.inputs['Sheen Roughness'].default_value = .45
        b.inputs['Sheen Tint'].default_value = tuple(min(1, .4 + x * .6) for x in c[:3]) + (1,)
    b.inputs['Specular IOR Level'].default_value = .25
    fine = N.new('ShaderNodeTexNoise'); fine.inputs['Scale'].default_value = weave; fine.inputs['Detail'].default_value = 2
    L.new(at.outputs['Vector'], fine.inputs['Vector'])
    bp = N.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = bump; bp.inputs['Distance'].default_value = .001
    L.new(fine.outputs[0], bp.inputs['Height']); L.new(bp.outputs[0], b.inputs['Normal'])
    # stitched lines: three signed distances stored on the mesh, a fine dark groove where one is zero
    sa = N.new('ShaderNodeAttribute'); sa.attribute_name = 'seams'
    ab = N.new('ShaderNodeVectorMath'); ab.operation = 'ABSOLUTE'; L.new(sa.outputs['Vector'], ab.inputs[0])
    sp = N.new('ShaderNodeSeparateXYZ'); L.new(ab.outputs[0], sp.inputs[0])
    mn = N.new('ShaderNodeMath'); mn.operation = 'MINIMUM'; L.new(sp.outputs[0], mn.inputs[0]); L.new(sp.outputs[1], mn.inputs[1])
    m2 = N.new('ShaderNodeMath'); m2.operation = 'MINIMUM'; L.new(mn.outputs[0], m2.inputs[0]); L.new(sp.outputs[2], m2.inputs[1])
    # meshes without the attribute read zero everywhere: ask for alpha/length first
    has = N.new('ShaderNodeAttribute'); has.attribute_name = 'has_seams'
    mr = N.new('ShaderNodeMapRange'); mr.interpolation_type = 'SMOOTHSTEP'
    mr.inputs['From Min'].default_value = .0003; mr.inputs['From Max'].default_value = .0016; mr.inputs['To Min'].default_value = 1; mr.inputs['To Max'].default_value = 0
    L.new(m2.outputs[0], mr.inputs['Value'])
    ml = N.new('ShaderNodeMath'); ml.operation = 'MULTIPLY'; L.new(mr.outputs[0], ml.inputs[0]); L.new(has.outputs['Fac'], ml.inputs[1])
    pn = N.new('ShaderNodeAttribute'); pn.attribute_name = 'panel'
    dk = N.new('ShaderNodeMix'); dk.data_type = 'RGBA'; dk.blend_type = 'MULTIPLY'; dk.inputs[7].default_value = (.66, .64, .62, 1)
    L.new(ml.outputs[0], dk.inputs[0]); L.new(mix.outputs[2], dk.inputs[6])
    pk = N.new('ShaderNodeMix'); pk.data_type = 'RGBA'; pk.blend_type = 'MULTIPLY'; pk.inputs[7].default_value = (.50, .47, .43, 1)
    L.new(pn.outputs['Fac'], pk.inputs[0]); L.new(dk.outputs[2], pk.inputs[6]); L.new(pk.outputs[2], b.inputs['Base Color'])
    b2 = N.new('ShaderNodeBump'); b2.inputs['Strength'].default_value = .5; b2.inputs['Distance'].default_value = .0012; b2.invert = True
    L.new(ml.outputs[0], b2.inputs['Height']); L.new(bp.outputs[0], b2.inputs['Normal']); L.new(b2.outputs[0], b.inputs['Normal'])
    if kind == 'rib':       # knit: fine upright ribs
        se = N.new('ShaderNodeSeparateXYZ'); L.new(at.outputs['Vector'], se.inputs[0])
        ax = N.new('ShaderNodeMath'); ax.operation = 'ABSOLUTE'; L.new(se.outputs[0], ax.inputs[0])
        a1 = N.new('ShaderNodeMath'); a1.operation = 'ADD'; L.new(ax.outputs[0], a1.inputs[0]); L.new(se.outputs[1], a1.inputs[1])
        a2 = N.new('ShaderNodeMath'); a2.operation = 'MULTIPLY'; a2.inputs[1].default_value = 950; L.new(a1.outputs[0], a2.inputs[0])
        a3 = N.new('ShaderNodeMath'); a3.operation = 'SINE'; L.new(a2.outputs[0], a3.inputs[0])
        b3 = N.new('ShaderNodeBump'); b3.inputs['Strength'].default_value = .3; b3.inputs['Distance'].default_value = .0015
        L.new(a3.outputs[0], b3.inputs['Height']); L.new(b2.outputs[0], b3.inputs['Normal']); L.new(b3.outputs[0], b.inputs['Normal'])
    return m

def stitch(o, S, panel=None):
    me = o.data
    a = me.attributes.new('seams', 'FLOAT_VECTOR', 'POINT'); a.data.foreach_set('vector', np.asarray(S, np.float32).ravel())
    a = me.attributes.new('has_seams', 'FLOAT', 'POINT'); a.data.foreach_set('value', np.ones(len(me.vertices), np.float32))
    if panel is not None:
        a = me.attributes.new('panel', 'FLOAT', 'POINT'); a.data.foreach_set('value', np.asarray(panel, np.float32))

REG = {}   # what settle() needs to know about every piece

def make(name, X, F, W, bones, mat, body, rest=None):
    me = bpy.data.meshes.new(name)
    me.from_pydata(X.tolist(), [], [list(map(int, f)) for f in F])
    me.update()
    me.polygons.foreach_set('use_smooth', np.ones(len(me.polygons), bool))
    a = me.attributes.new('rest', 'FLOAT_VECTOR', 'POINT')
    a.data.foreach_set('vector', np.asarray(X if rest is None else rest, np.float32).ravel())
    o = bpy.data.objects.new(name, me)
    sc = (body.users_collection or (bpy.context.scene.collection,))[0]
    sc.objects.link(o)
    me.materials.append(mat)
    W = csr_matrix(W)
    gs = [o.vertex_groups.new(name=b) for b in bones]
    for i in range(W.shape[0]):
        for k in range(W.indptr[i], W.indptr[i + 1]):
            gs[W.indices[k]].add([i], float(W.data[k]), 'REPLACE')
    REG[o.name] = dict(kind='skin', X=np.asarray(X, float), W=W, bones=bones, F=F)
    return o

def hem(X, F, W, which, t=.0016, depth=.012):
    """Rolled edge: each open edge turns over and goes back up inside."""
    X = np.asarray(X); W = csr_matrix(W)
    N = vnormals(X, tri(F))
    F = list(F); XX = [X]; idx = [np.arange(len(X))]
    n = len(X)
    for l in which:
        l = np.array(l); p = X[l]
        tang = np.roll(p, -1, 0) - np.roll(p, 1, 0)
        out = np.cross(tang, N[l]); out /= np.maximum(np.linalg.norm(out, axis=1, keepdims=True), 1e-9)
        k = len(l)
        for _ in range(3): out = (out + np.roll(out, 1, 0) + np.roll(out, -1, 0)) / 3
        nn = N[l]
        rings = [p + out * t * .8 - nn * t * .5, p + out * t * .5 - nn * t * 1.7, p - out * depth * .5 - nn * t * 2.2, p - out * depth - nn * t * 1.6]
        prev = l
        for r in rings:
            cur = np.arange(n, n + k); n += k
            XX.append(r); idx.append(l)
            for i in range(k):
                j = (i + 1) % k
                F.append((int(prev[j]), int(prev[i]), int(cur[i]), int(cur[j])))
            prev = cur
    idx = np.concatenate(idx)
    return np.concatenate(XX), F, W[idx], idx


# ------------------------------------------------------------------ outfits
def near_weights(P, X, W, k=3):
    """Weights for added trim: taken from the cloth right under it."""
    d, i = cKDTree(X).query(P, k=k); w = 1 / (d + 1e-4) ** 2; w /= w.sum(1, keepdims=True)
    n = len(P)
    return csr_matrix((w.ravel(), (np.repeat(np.arange(n), k), i.ravel())), (n, len(X))) @ csr_matrix(W)

def grid_faces(nr, nc, closed=False, base=0):
    F = []
    for i in range(nr - 1):
        for j in range(nc if closed else nc - 1):
            k = (j + 1) % nc
            F.append((base + i * nc + j, base + i * nc + k, base + (i + 1) * nc + k, base + (i + 1) * nc + j))
    return F

def smooth_path(p, k=2, closed=False):
    p = p.copy()
    for _ in range(k):
        q = p.copy()
        if closed: p = (np.roll(q, 1, 0) + 2 * q + np.roll(q, -1, 0)) / 4
        else: p[1:-1] = (q[:-2] + 2 * q[1:-1] + q[2:]) / 4
    return p

def resample(p, n, closed=False):
    q = np.r_[p, p[:1]] if closed else p
    s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(q, axis=0), axis=1))]
    t = np.linspace(0, s[-1], n + 1)[:-1] if closed else np.linspace(0, s[-1], n)
    return np.stack([np.interp(t, s, q[:, k]) for k in range(q.shape[1])], 1)

def tube(path, r, sides=6):
    path = np.asarray(path, float); t = np.gradient(path, axis=0); t /= np.linalg.norm(t, axis=1, keepdims=True) + 1e-9
    up = np.array([0, 0, 1.]); a = np.cross(t, up); bad = np.linalg.norm(a, axis=1) < .2; a[bad] = np.cross(t[bad], [1., 0, 0])
    a /= np.linalg.norm(a, axis=1, keepdims=True); b = np.cross(t, a)
    th = np.linspace(0, 2 * np.pi, sides, endpoint=False)
    X = (path[:, None] + r * (np.cos(th)[None, :, None] * a[:, None] + np.sin(th)[None, :, None] * b[:, None])).reshape(-1, 3)
    return X, grid_faces(len(path), sides, True)


class Fit:
    def __init__(s, body, who, age):
        s.body, s.who, s.age = body, who, age
        s.src = Src(body, BASE[who], who); s.col = Body(s.src); s.k = s.src.k
        s.out = []; s.cover = np.zeros(s.src.n)
        s.nk = s.src.J['neck']; s.arm = s.src.L1 + s.src.L2

    # -- cutting lines, all measured on the source body
    def crew(s, back=.028, front=-.045):
        """Round neckline: level at the nape, dropping in front."""
        S = s.src
        t = np.clip((.005 - S.y) / .085, 0, 1.3)
        return np.where(S.isarm, .3, s.nk + back + (front - back) * t ** 1.6 - S.z)

    def vee(s, tip, slope=2.0, back=.030):
        S = s.src
        t = np.clip((.02 - S.y) / .04, 0, 1)
        v = s.nk + tip + slope * S.ax
        return np.where(S.isarm, .3, np.minimum(s.nk + back, v * t + (s.nk + back) * (1 - t)) - S.z)

    def sleeve(s, a): return np.where(s.src.isarm, a - s.src.arm, .3)
    def above(s, z): return np.where(s.src.isarm, .3, s.src.z - z)
    def below(s, z): return np.where(s.src.isarm, -.3, z - s.src.z)
    def gap(s, g): return np.where((s.src.y < .0) & ~s.src.isarm & (s.src.z < s.nk + .05), s.src.ax - g, .3)

    def hide(s, cuts, margins):
        m = np.ones(s.src.n, bool)
        for f, g in zip(cuts, margins): m &= np.asarray(f) > g
        s.cover[m] = 1

    def add(s, name, X, F, W, mat, on=None, rest=None):
        o = make(f'{s.who}_{name}', X, F, W, s.src.bones, mat, s.body, rest)
        s.out.append(o)
        if on is not None: REG[o.name].update(kind='trim', on=on.obj)
        return o

    def finish(s, name, c, mat, t=.0016, depth=.012, only=None, layer=True, stitched=.017):
        """Rolled hems, then the garment joins the collision surface for what goes over it."""
        F0 = getattr(c, 'keep', c.F); used = {i for q in F0 for i in q}
        X, F, W, ix = hem(c.X, F0, c.W, [l for l in c.lap.L if l[0] in used and (only is None or only(l))], t, depth)
        if layer: s.col.add(c.X, c.T, c.X)
        o = s.add(name, X, F, W, mat); c.obj = o.name
        if stitched is not None:
            S = s.src; ed = np.min([np.abs(c.f(q)) for q in c.cuts[1:]], 0) - stitched
            yc = np.where(S.z > S.J['crotch'], .0, np.interp(S.z, [.08, S.J['kn'][2], S.J['crotch']], [S.J['an'][1], S.J['kn'][1], 0.]))
            sd = c.f(np.where(S.isarm | (S.z > S.J['armpit'] - .005), np.copysign(.3, S.y - yc), S.y - yc)); hole = c.f(np.where((S.z > S.J['armpit'] - .03) & (S.ax > S.J['split'][0] - .045), S.arm - .075, np.copysign(.3, S.arm - .075)))
            stitch(o, np.stack([ed, sd, hole], 1)[ix])
        if hasattr(c, 'par'): REG[o.name].update(kind='cloth', c=c, n=len(c.X), body=s.body.name)
        return o

    # -- pieces
    def top(s, name, mat, neck, sleeve, hemz, ease=.012, slack=1.03, hang=.2, steps=140, gap=None, cut_in=None, relax=26, pin_neck=.05, nkmin=.35, wsm=4, sag=.00008, skirt=None, snug=False):
        cuts = [neck, s.sleeve(sleeve), s.above(hemz)]
        if gap: cuts.append(s.gap(gap))
        c = Cloth(s.src, s.col, cuts); c.cuts = cuts
        nk = c.f(neck); c.nk = nk
        e = ease * np.clip(nkmin + np.maximum(nk, 0) / .10, nkmin, 1)
        c.ease(e, relax)
        if hang: c.hang(hang, zmax=c.src.V[:, 2].max() * .73)
        if skirt: c.skirt(s.above(hemz), skirt * s.k); nk = c.nk = c.f(neck); e = ease * np.clip(nkmin + np.maximum(nk, 0) / .10, nkmin, 1)
        c.pin = np.clip(1 - nk / pin_neck, 0, 1)
        if snug:        # a cuffed sleeve keeps its place on the arm instead of sliding down to the elbow
            c.snug(cuts[1]); on = (1 - c.trunk()) * np.clip((c.f(s.src.arm) - .01) / .20, 0, 1); slack = 1 + (slack - 1) * (1 - on); c.hold = (.035 * on)[:, None]
        if steps: c.fall(c.pin, slack, steps, thick=np.minimum(e, .004), grav=sag)
        c.weights(wsm)
        return c

    def bottom(s, waist, hemz, R, ease=.014, slack=1.03, steps=140, trim=None, relax=30, sag=.00008, thick=.005, snug=False):
        cuts = [s.below(waist), s.above(hemz)]
        c = Cloth(s.src, s.col, cuts); c.cuts = cuts
        w = waist - c.f(s.src.z)
        e = ease * np.clip(.25 + w / .12, .25, 1)
        c.ease(e, relax)
        if R: c.legs(R)
        c.X = c.lap.smooth(c.X, 5, .5)
        w0 = c.f(cuts[0])
        c.pin = np.clip(1 - w0 / .03, 0, 1)
        if snug: c.snug(cuts[1])
        if steps: c.fall(c.pin, slack, steps, thick=np.minimum(e, thick), grav=sag)
        c.weights(4)
        if trim: zz = c.f(s.src.z); c.keep = [q for q in c.F if min(zz[i] for i in q) < trim]   # the rest lies under the top
        s.hide(cuts, (.02, .03))
        return c

    def close(s, cuts, ease, relax=8, wsm=0):
        c = Cloth(s.src, s.col, cuts); c.cuts = cuts
        c.ease(np.full(len(c.X), ease), relax, .4); c.weights(wsm)
        return c

    def band(s, name, c, loop, mat, prof, tight=None, close=True):
        """A strip along one open edge. prof: (along the cloth, off the cloth) in metres."""
        l = np.array(loop); p = smooth_path(c.X[l], 2, True); N = vnormals(c.X, c.T)[l]
        tan = np.roll(p, -1, 0) - np.roll(p, 1, 0)
        out = np.cross(tan, N); out /= np.maximum(np.linalg.norm(out, axis=1, keepdims=True), 1e-9)
        for _ in range(4): out = (out + np.roll(out, 1, 0) + np.roll(out, -1, 0)) / 3; N = (N + np.roll(N, 1, 0) + np.roll(N, -1, 0)) / 3
        N /= np.linalg.norm(N, axis=1, keepdims=True); m = p.mean(0)
        R = []
        for q in prof:
            a, b = q[:2]; k = q[2] if len(q) > 2 else 1.
            R.append(m + (p + out * a + N * b - m) * 1.0 + (p - m) * (k - 1))
        X = np.concatenate(R); F = [f[::-1] for f in grid_faces(len(prof), len(l), True)]
        o = s.add(name, X, F, near_weights(X, c.X, c.W), mat, c)
        if np.asarray(getattr(c, 'pin', np.zeros(len(c.X))))[l].min() > .99: REG[o.name]['kind'] = 'worn'   # a cuff on a held edge moves with the limb
        return o

    def collar(s, name, c, mat, start, fall=.040, point=.064, stand=.024, spread=.014):
        """Turned-down collar grown from the neckline, from one front edge round to the other."""
        on = (np.abs(c.nk) < 1e-6) & (c.f(s.src.ax) + (c.f(s.src.y) > -.02) * 1. > start)
        best = max(c.lap.L, key=lambda l: on[l].sum()); l = list(best); m = [bool(on[i]) for i in l]
        if all(m): k = 0
        else:
            k = next(i for i in range(len(l)) if m[i] and not m[i - 1])
            l = l[k:] + l[:k]; m = m[k:] + m[:k]
        # longest run
        runs, cur = [], []
        for i, q in zip(l, m):
            if q: cur.append(i)
            elif cur: runs.append(cur); cur = []
        if cur: runs.append(cur)
        l = max(runs, key=len)
        p = smooth_path(resample(c.X[l], 64), 6); n = len(p); u = np.linspace(-1, 1, n)
        cen = np.array([0, p[:, 1].max() * .5 + p[:, 1].min() * .5 + .012, 0])
        o = p - cen; o[:, 2] = 0; o /= np.linalg.norm(o, axis=1, keepdims=True); o = smooth_path(o, 6); up = np.array([0, 0, 1.])
        tip = np.clip((np.abs(u) - .55) / .45, 0, 1) ** 1.5
        fl = fall + (point - fall) * tip
        st = stand * (1 - .55 * tip)
        d = np.gradient(p, axis=0); d /= np.linalg.norm(d, axis=1, keepdims=True); d *= np.sign(u)[:, None]   # toward the front edge
        ring = lambda a, b, e=0: p + o * np.reshape(a, (-1, 1)) + up * np.reshape(b, (-1, 1)) + d * np.reshape(e, (-1, 1))
        z = tip * .010
        P = [ring(.000, -.004), ring(-.002, st * .5), ring(-.001, st * .92), ring(.0015, st * 1.06), ring(.0045, st * 1.02),
             ring(spread * .55, st * .45, z * .3), ring(spread * .85, st - fl * .55, z * .6), ring(spread * 1.1, st - fl * .85, z * .9), ring(spread * 1.2, st - fl, z),
             ring(spread * 1.2 - .0022, st - fl - .0006, z), ring(spread * 1.1 - .003, st - fl * .85, z * .8), ring(spread * .8 - .003, st - fl * .5, z * .5)]
        X = np.concatenate(P)
        sh = Shell(c.X, c.T)
        for r in range(5, 12):
            q = slice(r * n, r * n + n); lo = .0062 if r < 9 else .0036
            for _ in range(3): X[q] = sh.push(X[q], lo); X[q] = smooth_path(X[q], 1)
        F = grid_faces(len(P), n)
        if not np.dot(np.cross(p[n // 2 + 1] - p[n // 2], P[1][n // 2] - p[n // 2]), -o[n // 2]) > 0: F = [f[::-1] for f in F]
        W = near_weights(p, c.X, c.W)
        W = vstack([W] * len(P)).tocsr()
        return s.add(name, X, F, W, mat, c)

    def placket(s, name, c, mat, z1, z0, button=None, width=.030, step=.085, x0=0., lift=.0022):
        """Front strip with buttons, laid on the finished cloth."""
        from mathutils.bvhtree import BVHTree
        t = BVHTree.FromPolygons(c.X.tolist(), [list(map(int, f)) for f in c.F])
        zs = np.arange(z1, z0, -.012); xs = np.array([-.5, -.46, 0, .46, .5]) * width + x0; L = np.array([-.0004, 1, 1.15, 1, -.0004]) * lift
        G = np.full((len(zs), 5, 3), np.nan)
        for i, z in enumerate(zs):
            for j, x in enumerate(xs):
                h = t.ray_cast((x, -1.5, z), (0, 1, 0))
                if h[0] is not None: G[i, j] = np.array(h[0]) - np.array([0, L[j], 0])
        ok = ~np.isnan(G).any((1, 2)); G = G[ok]
        if len(G) < 4: return
        for _ in range(2): G[1:-1] = (G[:-2] + 2 * G[1:-1] + G[2:]) / 4
        X = G.reshape(-1, 3); F = grid_faces(len(G), 5)
        s.add(name, X, F, near_weights(X, c.X, c.W), mat, c)
        if button is None: return
        BX, BF = [], []; k = max(2, int(step / .012)); r = .0055
        for i in range(2, len(G) - 1, k):
            q = G[i, 2]; n0 = np.cross(G[i, 3] - G[i, 1], G[i + 1, 2] - G[i - 1, 2]); n0 /= np.linalg.norm(n0); n0 = n0 if n0[1] < 0 else -n0
            a = np.array([1., 0, 0]); a -= a @ n0 * n0; a /= np.linalg.norm(a); b = np.cross(n0, a); th = np.linspace(0, 2 * np.pi, 14, endpoint=False)
            b0 = sum(map(len, BX)); ring = lambda rr, h: q + rr * (np.cos(th)[:, None] * a + np.sin(th)[:, None] * b) + n0 * h
            BX += [ring(r, 0), ring(r, .0016), ring(r * .82, .0024), ring(r * .6, .0017), (q + n0 * .0016)[None]]
            BF += [f if n0 @ np.cross(a, b) < 0 else f for f in grid_faces(4, 14, True, b0)] + [(b0 + 42 + j, b0 + 42 + (j + 1) % 14, b0 + 56) for j in range(14)]
        BX = np.concatenate(BX); s.add(name + '_buttons', BX, BF, near_weights(BX, c.X, c.W), button, c)


class Shell:
    def __init__(s, X, T): s.X, s.N = X, vnormals(X, T); s.t = cKDTree(X)
    def push(s, P, e):
        _, i = s.t.query(P, k=4); d = ((P[:, None] - s.X[i]) * s.N[i]).sum(2).mean(1); n = s.N[i].mean(1)
        return P + n * np.maximum(e - d, 0)[:, None]


# ------------------------------------------------------------------ shoes
def shoe(f, kind, sd):
    """A proper shoe built round one foot: sole, upper, opening, laces."""
    from scipy.spatial import ConvexHull
    S = f.src; k = S.k; side = 'L' if sd > 0 else 'R'
    ft = (S.x * sd > 0) & ~S.isarm & (S.z < .16)
    V = S.V[ft]; low = V[V[:, 2] < .05 * k]
    c = low[:, :2].mean(0); q = low[:, :2] - c; w, e = np.linalg.eigh(q.T @ q); d = e[:, 1]; d = d if d[1] < 0 else -d
    lat = np.array([-d[1], d[0]]); lat = lat if lat[0] * sd > 0 else -lat
    uv = np.stack([low[:, :2] @ d, low[:, :2] @ lat], 1); o = np.array([uv[:, 0].min(), 0.]); uv -= o
    Lg = uv[:, 0].max(); vm = (uv[:, 1].max() + uv[:, 1].min()) / 2; uv[:, 1] -= vm; o[1] = vm
    W3 = lambda u, v, z: np.stack([(u + o[0]) * d[0] + (v + o[1]) * lat[0], (u + o[0]) * d[1] + (v + o[1]) * lat[1], z], -1)
    allu = np.stack([V[:, :2] @ d, V[:, :2] @ lat], 1) - o
    style, kind = kind, 'court' if kind == 'trainer' else kind      # a trainer is a low court shoe
    P = dict(boot=dict(c=.006, toe=.012, hc=.128, sole=.024, welt=.006, lace=7, t0=.36, col='leather'),
             court=dict(c=.006, toe=.012, hc=.125, sole=.024, welt=.003, lace=7, t0=.36, col='court'),
             trainer=dict(c=.006, toe=.012, hc=.092, sole=.027, welt=.003, lace=6, t0=.40, col='trainer'),
             flat=dict(c=.0015, toe=.012, hc=0, sole=.009, welt=.002, lace=0, uf=.62, col='flat'),
             ballet=dict(c=-.0045, toe=.007, hc=0, sole=.0025, welt=-.002, lace=0, uf=.70, col='ballet'))[style]
    n = 72
    h = uv[ConvexHull(uv).vertices]; h = resample(h, 240, True)
    cu, cv = Lg * .5, 0.
    t = h - (cu, cv); t /= np.linalg.norm(t, axis=1, keepdims=True); h = h + t * P['c']
    h[:, 0] += np.clip((h[:, 0] / Lg - .72) / .28, 0, 1) * P['toe']
    # a shoe is waisted at the inner arch
    a = np.exp(-((h[:, 0] / Lg - .42) / .16) ** 2); h[:, 1] *= 1 - .10 * a
    h = smooth_path(h, 24, True)
    # start at the toe, run round
    tip = h[:, 0].argmax(); h = np.roll(h, -tip, 0); h = resample(h, n, True); h = smooth_path(h, 2, True)
    if h[n // 4, 1] < h[3 * n // 4, 1]: h = np.r_[h[:1], h[1:][::-1]]
    B = h; phi = np.arange(n) / n
    ang = 2 * np.pi * phi
    topz = lambda u, v: _top(allu, V[:, 2], u, v)
    if P['hc']:
        hc = P['hc'] * k; m = np.abs(V[:, 2] - hc) < .014 * k
        cc = allu[m]; ctr = (cc.max(0) + cc.min(0)) / 2; r = (cc.max(0) - cc.min(0)) / 2 + (.007 if kind == 'boot' else .006)
        K = np.stack([ctr[0] + np.cos(ang) * r[0], ctr[1] + np.sin(ang) * r[1]], 1)
        Kz = hc + .010 * np.cos(ang) + .004 * np.cos(2 * ang) + (.004 if kind == 'court' else 0) * -np.cos(ang)
    else:
        uf = P['uf'] * Lg; ub = B[:, 0].min() + .004
        prof = np.cos(ang); u = (uf + ub) / 2 + (uf - ub) / 2 * prof
        # follow the outline, a little inside it
        hw_p = np.array([np.interp(q, *_edge(B, 1)) for q in u]); hw_n = np.array([np.interp(q, *_edge(B, -1)) for q in u])
        sn = np.sin(ang); shape = np.abs(sn) ** .55
        K = np.stack([u, np.where(sn >= 0, hw_p, hw_n) * shape * .93], 1)
        side_h = (.040 if kind == 'flat' else .030) * k; back_h = (.056 if kind == 'flat' else .050) * k
        tt = np.clip(-prof, 0, 1) ** 3
        Kz = side_h * (1 - tt) + back_h * tt
        fr = np.clip((prof - .55) / .45, 0, 1); fz = np.array([topz(a_, b_) for a_, b_ in K]) + .003
        Kz = Kz * (1 - fr) + np.maximum(fz, side_h) * fr
        Kz = smooth_path(Kz[:, None], 6, True)[:, 0]
    nr = 22
    zs = P['sole']; T = np.linspace(0, 1, nr)
    G = np.zeros((nr, n, 3))
    front = np.clip(np.cos(ang), 0, 1)
    for i, t in enumerate(T):
        s_ = t ** (1.0 + .9 * front) ; hh = t ** (1 - .45 * front)
        pl = B + (K - B) * s_[:, None]
        G[i] = W3(pl[:, 0], pl[:, 1], zs + (Kz - zs) * hh)
    X = G.reshape(-1, 3); F = grid_faces(nr, n, True)
    lap = Lap(F, len(X)); fixed = np.zeros(len(X), bool); fixed[:n] = True; fixed[-n:] = True
    tag = X.copy()
    ease = np.full(len(X), .006 if kind in ('boot', 'court') else .0022 if kind == 'ballet' else .003)
    for i in range(26):
        Y = lap.smooth(X, 2, .55); Y, _ = f.foot.push(Y, tag, ease)
        X = np.where(fixed[:, None], X, Y)
        X[:, 2] = np.maximum(X[:, 2], zs * .9)
    if not P['hc']:
        r0 = len(X) - n; Y, _ = f.foot.push(X[r0:], tag[r0:], ease[r0:]); X[r0:] = Y
    N = vnormals(X, tri(F))
    if (N[n * 5:n * 9] * (X[n * 5:n * 9] - X.mean(0))).sum() < 0: F = [q[::-1] for q in F]; N = -N
    # raised panels: toe cap, heel counter, lace facing
    ti, pi_ = np.repeat(T, n), np.tile(phi, nr); dphi = np.minimum(pi_, 1 - pi_)
    if P['lace']:
        sm = lambda x, a, b: np.clip((x - a) / (b - a), 0, 1) ** 2 * (3 - 2 * np.clip((x - a) / (b - a), 0, 1))
        half = .017 / np.maximum(np.linalg.norm(np.roll(X.reshape(nr, n, 3), -1, 1) - X.reshape(nr, n, 3), axis=2).repeat(1), 1e-6).reshape(nr, n)[:, :3].mean(1) / n
        hf = np.repeat(half, n)
        tongue = sm(ti, .33, .40) * (1 - sm(dphi, hf * .75, hf * 1.0))
        cap = (1 - sm(ti, .20, .25)) * (1 - sm(dphi, .16, .20)); heel = sm(dphi, .36, .40) * (1 - sm(ti, .55, .62))
        X = X + N * (.0016 * np.maximum(cap, heel) - .0022 * tongue)[:, None]
        sm_ = lambda a: np.where(a, 1, 0)
        SS = np.stack([np.where(dphi < .19, (ti - .225) * .16, .3), np.where(ti < .60, (dphi - .38) * .62, .3), np.where(ti > .34, (dphi - hf * 1.35) * .62, .3)], 1)
        PN = np.maximum(cap, heel) * dict(court=.30, trainer=.45).get(style, .35) + tongue * .85
    else: SS, PN = np.stack([(1 - ti) * .16 - .006, np.full(len(X), .3), np.full(len(X), .3)], 1), np.zeros(len(X))
    Gx = X.reshape(nr, n, 3)
    parts = [(X, F, 0)]
    # opening: soft rolled edge
    e = Gx[-1]; cen = e.mean(0); out = e - cen; out[:, 2] = 0; out /= np.linalg.norm(out, axis=1, keepdims=True); up = np.array([0, 0, 1.])
    r = .0042 if P['hc'] else .0012
    rings = [e] + [e - out * (r * (1 - math.cos(q))) + up * (r * 1.1 * math.sin(q)) for q in (.7, 1.5, 2.3, 3.14)] + [e - out * 2.1 * r - up * (.02 if P['hc'] else .006)]
    RX = np.concatenate(rings); RF = grid_faces(len(rings), n, True); parts.append((RX, RF, 0))
    # sole
    uB = B[:, 0] / Lg
    edge = W3(B[:, 0], B[:, 1], np.zeros(n)); mid = edge.mean(0); od = edge - np.roll(edge, 1, 0) ; od = np.stack([od[:, 1], -od[:, 0], od[:, 2] * 0], 1); od += np.roll(od, -1, 0)
    od /= np.linalg.norm(od, axis=1, keepdims=True); od *= np.sign((od * (edge - mid)).sum(1).mean())

    lift = dict(boot=.009, flat=.005, court=.002, ballet=0)[kind]
    zb = lift * np.exp(-((uB - .42) / .10) ** 2) + dict(boot=.007, court=.006, flat=.004, ballet=.001)[kind] * np.clip((uB - .80) / .22, 0, 1) ** 1.6
    zt = zs + (.004 if kind != 'ballet' else .0015)
    wl = P['welt']
    prof = [(-.004, zt + .001), (wl * .6, zt + .001), (wl, zt - .001), (wl + (.001 if kind == 'court' else 0), zs * .55), (wl, None, .0025), (wl - .0025, None, .0)]
    if kind == 'court': prof = [(-.004, zt + .007), (.002, zt + .007), (.0035, zt + .005), (.0035, zt - .003), (.0026, zt - .004), (.0026, zt - .006), (.0040, zt - .007), (.0045, .008), (.0035, None, .0025), (.001, None, 0)]
    rg = [edge + od * p[0] + up * (p[1] if p[1] is not None else 0) + (up * (zb + p[2])[:, None] if p[1] is None else 0) for p in prof]
    bot = rg[-1]; rg += [mid * [1, 1, 0] + (bot - mid * [1, 1, 0]) * [.6, .6, 1], mid * [1, 1, 0] + (bot - mid * [1, 1, 0]) * [.15, .15, 1]]
    SX = np.concatenate(rg); SF = grid_faces(len(rg), n, True); parts.append((SX, SF, 1))
    # laces
    if P['lace']:
        def at(ph, t):
            a = (ph % 1) * n; i = int(a) % n; j = (i + 1) % n; w = a - int(a); b = t * (nr - 1); r0 = min(int(b), nr - 2); v = b - r0
            g = lambda M: (M[r0, i] * (1 - w) + M[r0, j] * w) * (1 - v) + (M[r0 + 1, i] * (1 - w) + M[r0 + 1, j] * w) * v
            return g(Gx) + g(NG) * .0028, g(NG)
        NG = N.reshape(nr, n, 3); ts = np.linspace(P['t0'] + .07, .95, P['lace']); hw = lambda t: float(np.interp(t, T, half)) * .95
        for i, t in enumerate(ts):
            a = [at((x - .5) * 2 * hw(t), t)[0] for x in np.linspace(0, 1, 7)]
            if i == 0: parts.append((*tube(a, .0019), 2))
            else:
                for s_ in (1, -1):
                    pth = []
                    for x in np.linspace(0, 1, 9):
                        tt = ts[i - 1] + (t - ts[i - 1]) * x; pp, nn = at(s_ * (x - .5) * 2 * hw(tt), tt); pth.append(pp + nn * (.0016 * math.sin(math.pi * x) * (1 if s_ > 0 else .1)))
                    parts.append((*tube(pth, .0019), 2))
        p0, n0 = at(0, .95); sx = at(.02, .95)[0] - at(-.02, .95)[0]; sx /= np.linalg.norm(sx); n0 /= np.linalg.norm(n0); dn = np.cross(sx, n0); dn = dn if dn[2] < 0 else -dn
        for s_ in (1, -1):
            lp = [p0 + n0 * .004 + sx * s_ * (.030 * math.sin(math.pi * x)) + sx * s_ * .006 * math.sin(2 * math.pi * x) * 0 + dn * (.006 + .022 * math.sin(math.pi * x) * (1 if x < .5 else .55) + .004 * x) + n0 * .005 * math.sin(math.pi * x) for x in np.linspace(0, 1, 13)]
            parts.append((*tube(lp, .0017), 2))
            en = [p0 + n0 * (.004 + .004 * math.sin(3 * x)) + sx * s_ * (.004 + .018 * x) + dn * (.045 * x) for x in np.linspace(0, 1, 8)]
            parts.append((*tube(en, .0017), 2))
        a = np.linspace(0, 2 * np.pi, 9); parts.append((*tube([p0 + n0 * .004 + sx * .004 * math.cos(q) + dn * .004 * math.sin(q) for q in a], .0024), 2))
    if kind == 'ballet':
        # one elastic across the instep
        ua = .36 * Lg; m = np.abs(allu[:, 0] - ua) < .02
        vs = np.linspace(1, -1, 19); hwp = np.interp(ua, *_edge(B, 1)); hwn = -np.interp(ua, *_edge(B, -1))
        rows = []
        for du in (-.006, -.0055, 0, .0055, .006):
            u_ = ua + du + .012 * np.cos(vs * 1.4); v_ = np.where(vs > 0, vs * hwp, vs * hwn) * .98
            z_ = np.sqrt(np.maximum(1 - np.abs(vs) ** 2.4, 0)) * .085 * k + .026 * k
            rows.append(W3(u_, v_, z_))
        E = np.stack(rows); EX = E.reshape(-1, 3); EF = grid_faces(5, 19); tg = EX.copy()
        for _ in range(60):
            Y = EX.reshape(5, 19, 3).copy(); Y[:, 1:-1] = (Y[:, :-2] + Y[:, 2:]) / 2 * .5 + Y[:, 1:-1] * .5
            Y = Y.reshape(-1, 3); Y, _ = f.foot.push(Y, tg, np.repeat([.0004, .0016, .0018, .0016, .0004], 19)); EX = Y
        parts.append((EX, EF, 2))
    XX, FF, MI = [], [], []; b0 = 0
    for x, g, mi in parts:
        gv = np.asarray(x); XX.append(gv)
        FF += [tuple(int(i) + b0 for i in q) for q in g]; MI += [mi] * len(g); b0 += len(gv)
    XX = np.concatenate(XX)
    uu = (XX[:, :2] @ d - o[0]) / Lg
    toe = np.clip((uu - .62) / .20, 0, 1); toe = toe * toe * (3 - 2 * toe)
    shin = np.clip((XX[:, 2] / k - .085) / .07, 0, 1) * .75
    W = np.zeros((len(XX), len(S.bones)))
    for nme, w in (('toe' + side, toe * (1 - shin)), ('foot' + side, (1 - toe) * (1 - shin)), ('shin' + side, shin)):
        if nme in S.bones: W[:, S.bones.index(nme)] = w
    # what the shoe hides
    fu = (S.V[:, :2] @ d - o[0]); me = (S.x * sd > 0) & ~S.isarm
    if P['hc']: f.cover[me & (S.z < P['hc'] - .022)] = 1
    else: f.cover[me & (S.z < .10) & ((fu > P['uf'] * Lg + .012) | (S.V[:, 2] < .018 * k))] = 1
    mats = dict(boot=[mat_leather(), mat_plain('sole_boot', 'sole', .8), mat_plain('lace_boot', 'lace', .8)],
                court=[cloth_mat('court_upper', 'court', bump=.08, rough=.62, sheen=.1, var=.02), mat_plain('sole_court', 'rubber', .55), mat_plain('lace_court', '#ece5d8', .85)],
                trainer=[cloth_mat('trainer_upper', 'trainer', weave=700, bump=.12, rough=.7, sheen=.12, var=.03), mat_plain('sole_trainer', '#c9c1b2', .6), mat_plain('lace_trainer', '#ddd6c8', .85)],
                flat=[mat_leather('flat_upper', 'flat', .5), mat_plain('sole_flat', 'sole', .7), mat_plain('lace_boot', 'lace', .8)],
                ballet=[cloth_mat('ballet_upper', 'ballet', bump=.06, rough=.6, sheen=.3, var=.02), mat_plain('sole_ballet', 'ballet', .8), mat_plain('elastic', 'ballet', .7)])[style]
    ob = make(f'{f.who}_{style}_{side}', XX, FF, W, S.bones, mats[0], f.body)
    for m in mats[1:]: ob.data.materials.append(m)
    ob.data.polygons.foreach_set('material_index', np.array(MI, np.int32)); ob.data.update()
    fix_normals(ob)
    Sx = np.full((len(XX), 3), .3); Sx[:len(SS)] = SS; Px = np.zeros(len(XX)); Px[:len(PN)] = PN; stitch(ob, Sx, Px)
    f.out.append(ob)
    REG[ob.name]['coll'] = (len(X), tri(F))     # cloth meets the upper only, not laces or sole
    f.shoe_shell = getattr(f, 'shoe_shell', []) + [(X, tri(F))]
    return ob

def _edge(B, sg):
    m = B[:, 1] * sg >= 0; p = B[m]; i = np.argsort(p[:, 0]); return p[i, 0], p[i, 1]

def _top(uv, z, u, v):
    d = np.hypot(uv[:, 0] - u, uv[:, 1] - v); m = d < .012
    return z[m].max() if m.any() else z[d.argmin()]

def fix_normals(o):
    import bmesh
    b = bmesh.new(); b.from_mesh(o.data); bmesh.ops.recalc_face_normals(b, faces=b.faces); b.to_mesh(o.data); b.free()

def mat_plain(name, col, rough):
    key = 'wr_' + name; m = bpy.data.materials.get(key)
    if m: return m
    m = bpy.data.materials.new(key); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = srgb(COL.get(col, col)); b.inputs['Roughness'].default_value = rough; b.inputs['Specular IOR Level'].default_value = .3
    return m

def mat_leather(name='boot_leather', col='leather', rough=.55):
    m = cloth_mat(name, col, weave=260., bump=.22, rough=rough, sheen=0., var=.14)
    m.node_tree.nodes['Principled BSDF'].inputs['Specular IOR Level'].default_value = .4
    return m


LEG = {
    'm': dict(walk=[(.80, .100), (.62, .094), (.47, .080), (.25, .072), (.05, .070)],
              jog=[(.80, .100), (.62, .094), (.47, .080), (.25, .066), (.09, .046)],
              short=[(.80, .106), (.60, .110), (.42, .112)]),
    'f': dict(walk=[(.80, .094), (.62, .084), (.47, .072), (.25, .066), (.05, .064)],
              jog=[(.80, .094), (.62, .086), (.47, .073), (.25, .060), (.09, .043)],
              short=[(.80, .1), (.60, .105), (.42, .11)]),
}

def dress(body, who, age, outfit=None):
    f = Fit(body, who, age); S = f.src; b = S.base; L = f.arm
    f.foot = Body(S)
    out = outfit if outfit not in (None, '', 'sport') else 'sport'
    lay = lambda: [f.col.add(*q) for q in getattr(f, 'shoe_shell', [])]
    white = cloth_mat('tee_offwhite', 'offwhite')
    def shoes(kind):
        for sd in (1, -1): shoe(f, kind, sd)
        lay()
    def under(front=-.045):   # only the part of a tee that shows inside an open neck
        rad = np.where(S.y < 0, .112, .080)
        c = f.top('tee', white, np.minimum(f.crew(front=front), np.where(S.isarm, -.3, rad - np.hypot(S.ax, S.y * .8))), .10, S.J['neck'] - .20, ease=.004, steps=0, hang=0)
        edge = np.minimum(c.nk, c.f(c.cuts[2])); inner = c.f(f.crew(front=front)) > .012
        c.X = c.M @ S.V + (c.M @ S.N) * (.0008 + .0032 * np.clip(np.where(inner, edge / .03, 1), 0, 1))[:, None]
        w = c.f(f.crew(front=front)); f.finish('tee', c, white, only=lambda l: np.abs(w[l]).max() < .004); f.hide(c.cuts, (.03, .03, .03)); return c
    def shirt(name, col, tip, sleeve, hemz, cuff, ease=.013):
        m = cloth_mat(name, col, rough=.82)
        c = f.top(name, m, f.vee(tip), sleeve, hemz, ease=ease, snug=bool(cuff))
        f.finish(name, c, m); f.hide(c.cuts, (.05 if tip < -.05 else .03, .04, .03))
        f.collar(name + '_collar', c, m, .030)
        ztip = c.X[np.abs(c.nk) < 1e-6][:, 2].min()
        f.placket(name + '_placket', c, m, ztip - .001, c.X[np.abs(c.f(c.cuts[2])) < 1e-6][:, 2].max() + .002, mat_plain(name + '_button', '#3a332c' if col != 'sage' else '#8b8371', .45))
        for l in c.lap.L:
            if np.abs(c.tag[l, 0]).mean() > .2:
                r = .0
                if cuff == 'roll': f.band(name + '_cuff', c, l, m, [(-.004, -.001), (.004, .0005), (.006, .003), (.002, .0052), (-.022, .0062), (-.044, .0056), (-.047, .0036), (-.045, .001)])
                elif cuff: f.band(name + '_cuff', c, l, m, [(-.010, .0022), (-.008, .0032), (.022, .0024, .95), (.052, .002, .90), (.0545, .0005, .89), (.052, -.001, .885), (.03, -.0012, .90)])
        return c
    def trousers(name, col, hemz, key, trim, waist=.985, cuff=False, ease=.013, **k):
        m = cloth_mat(name, col)
        c = f.bottom(waist, hemz, LEG[b][key], ease=ease, trim=trim, snug=cuff, **k); f.finish(name, c, m, depth=.02)
        if cuff:
            for l in c.lap.L:
                if c.X[l][:, 2].mean() < .3 * S.k: f.band(name + '_cuff', c, l, m, [(-.012, .001), (-.008, .0032), (.02, .003, .93), (.045, .002, .88), (.047, .0, .87), (.04, -.001, .87)])
        return c
    def tee(name, col, sleeve, hemz, ease=.014, front=-.045, sag=.00008):
        m = cloth_mat(name, col); c = f.top(name, m, f.crew(front=front), sleeve, hemz, ease=ease, sag=sag, snug=sleeve > .4)
        f.finish(name, c, m); f.hide(c.cuts, (.03, .05, .03))
        l = min((l for l in c.lap.L if np.abs(c.nk[l]).max() < 1e-5), key=len, default=None)
        if l is not None: f.band(name + '_rib', c, l, m, [(-.012, .0004), (-.011, .0016), (-.002, .0022), (.004, .0018, .985), (.0055, .0004, .98), (.002, -.0012, .98), (-.006, -.0014, .985)])
        return c

    if out == 'sport' and who in ('hiker', 'partner'):
        shoes('boot')
        trousers('trousers_' + who, 'stone' if who == 'hiker' else 'charcoal', .098, 'walk', .93, thick=.007)
        under()
        if who == 'hiker': shirt('shirt_hiker', 'moss', -.115, L * .74, .845, 'roll')
        else: shirt('shirt_partner', 'slate', -.085, L * .90, .84, True)
    elif out == 'sport' and who == 'player':
        shoes('court'); socks(f, .27)
        if age == 'older': trousers('joggers_ink', 'ink', .105, 'jog', .93, cuff=True)
        else: trousers('shorts_ink', 'ink', .47, 'short', .93, ease=.018, thick=.008)
        tee('tee_ochre', 'ochre', S.L1 * .72, .835, ease=.017)
    elif out == 'sport':
        shoes('ballet')
        fitted(f, 'leggings', 'legging', [f.below(.965), f.above(.085)], .0026, trim=.90)
        fitted(f, 'top_aubergine', 'aubergine', [f.scoop(), f.sleeve(L * .97), f.above(.868)], .0045, relax=22, live=1.012)
    elif out == 'wrap':
        shoes('ballet')
        fitted(f, 'leggings', 'legging', [f.below(.965), f.above(.085)], .0026, trim=.90)
        fitted(f, 'top_aubergine', 'aubergine', [f.scoop(), f.sleeve(L * .97), f.above(.868)], .0045, relax=22, live=1.012)
        overshirt(f, 'wrap', 'knit', L * .90, .885, ease=.018, gap=.035, collar=False, knit=True, tip=-.15)
    elif out == 'day' and who == 'dancer':
        shoes('flat')
        trousers('trousers_day', 'charcoal', .075, 'walk', .93, thick=.007)
        tee('jumper', 'aubergine', L * .97, .84, ease=.013, front=-.03)
        overshirt(f, 'coat', 'coat', L * .95, .80, skirt=.36, ease=.024)
    elif out == 'day' and who == 'player':
        shoes('court')
        trousers('joggers_ink', 'ink', .105, 'jog', .93, cuff=True)
        tee('tee_ochre', 'ochre', S.L1 * .72, .845, ease=.013)
        overshirt(f, 'overshirt', 'overshirt', L * .93, .82, ease=.022)
    elif out in ('office', 'day') and who in ('hiker', 'partner'):
        shoes('flat')
        trousers('trousers_office', 'umber', .075, 'walk', .93, thick=.007)
        under()
        shirt('shirt_office', 'sage' if who == 'hiker' else 'fog', -.075, L * .90, .845, True)
    else:       # 'home': bare feet; 'gym': the same soft clothes with trainers
        if out == 'gym': shoes('trainer'); socks(f, .20)
        trousers('soft_joggers', 'umber' if who != 'player' else 'ink', .13 if out == 'gym' else .115, 'jog', .93, cuff=True)
        c = dict(hiker=('sage', L * .95), partner=('fog', S.L1 * .75), player=('ochre', S.L1 * .75), dancer=('aubergine', L * .95))[who]
        tee('home_' + who, c[0], c[1], .84)
    finish(f)
    return f.out

def fitted(f, name, col, cuts, ease, relax=8, live=0, trim=None):
    m = cloth_mat(name, col, bump=.06, rough=.75, sheen=.25)
    c = f.close(cuts, ease, relax)
    if live:        # close at shoulders and arms, easy from the ribs down, so it falls over the waistband
        nk, z = c.f(cuts[0]), c.f(f.src.z); low = np.clip((1.16 - z) / .16, 0, 1) * (np.abs(c.tag[:, 0]) < .02); low = low * low * (3 - 2 * low)
        c.ease(ease + .0065 * low, 14, .5); c.hang(.40, zmax=f.src.V[:, 2].max() * .73, amount=.45)
        c.pin = np.clip(1 - np.abs(nk) / .02, 0, 1); c.snug(cuts[1]); c.hold = (.05 - .044 * low)[:, None]
        c.fall(c.pin, 1 + (live - 1) * (1 + low), 80, thick=ease + .001 * low, bend=.2, grav=.00004)
    if trim: zz = c.f(f.src.z); c.keep = [q for q in c.F if min(zz[i] for i in q) < trim]
    f.finish(name, c, m, t=.0009 if not live else .0013, depth=.008, only=None if not trim else (lambda l: zz[l].max() < trim - .02)); f.hide(cuts, [.02] * len(cuts))
    return c

def _scoop(f, back=.004, front=.058, half=.090):
    S = f.src; t = np.clip((.02 - S.y) / .05, 0, 1); t = t * t * (3 - 2 * t)
    return np.where(S.isarm, .3, f.nk + .012 + back - front * t * np.clip(1 - (S.ax / half) ** 2, 0, 1) - S.z)
Fit.scoop = _scoop

def socks(f, top, full=False):
    m = cloth_mat('sock', 'sock', kind='rib', bump=.08)
    cuts = [f.below(top)] + ([] if full else [f.above(.075)])
    c = Cloth(f.src, f.foot, cuts); c.cuts = cuts
    z = c.f(f.src.z); c.ease(np.full(len(c.X), .0026), 26 if full else 8, .5); c.weights(3)
    f.finish('socks', c, m, t=.0016, depth=.010, stitched=None); f.hide(cuts, [.02] * len(cuts))
    return c

def overshirt(f, name, col, sleeve, hemz, skirt=None, ease=.022, gap=.045, collar=True, knit=False, tip=-.10):
    m = cloth_mat(name, col, bump=.07, kind='rib' if knit else 'weave', rough=.9 if knit else .85, sheen=.4 if knit else .25)
    c = f.top(name, m, f.vee(tip, 1.5, back=.034 if not knit else .022), sleeve, hemz, ease=ease, gap=gap, steps=140, skirt=skirt)
    f.finish(name, c, m, t=.0022 if not knit else .0032, stitched=.02 if not knit else None)
    if collar: f.collar(name + '_collar', c, m, .045, fall=.05, point=.075, stand=.026, spread=.018)
    return c

def finish(f):
    g = f.body.vertex_groups.get('covered') or f.body.vertex_groups.new(name='covered')
    ix = np.where(f.cover > 0)[0]
    # keep one ring of skin inside every edge
    bad = np.zeros(f.src.n, bool); E = f.src.E
    bad[E[f.cover[E[:, 0]] == 0][:, 1]] = True; bad[E[f.cover[E[:, 1]] == 0][:, 0]] = True
    ix = ix[~bad[ix]]
    g.add([int(i) for i in ix], 1., 'REPLACE')

def pack(body, who, age):
    """A small plain day pack with two padded straps, worn over the shirt."""
    S = Src(body, BASE[who]); k = S.k; J = S.J; col = Body(S)
    f = type('F', (), {})(); f.who, f.body, f.src = who, body, S
    canvas = cloth_mat('pack_' + who, 'canvas' if who == 'hiker' else '#2f333b', weave=900, bump=.10, rough=.8, sheen=.1)
    web = cloth_mat('pack_strap', '#35322d', weave=1200, bump=.10, rough=.85, sheen=.1)
    # the line of the back
    zc = np.linspace(1.03, J['neck'] - .012, 24); tor = ~S.isarm & (S.ax < .06)
    back = np.array([S.V[tor & (np.abs(S.z - z) < .025)][:, 1].max() for z in zc]); back = smooth_path(back[:, None], 6)[:, 0]
    Z = np.array([S.V[tor & (np.abs(S.z - z) < .025)][:, 2].mean() for z in zc]); Z = np.linspace(Z[0], Z[-1], 24)
    nu, nv = 40, 24; th = np.linspace(0, 2 * np.pi, nu, endpoint=False); X = np.zeros((nv, nu, 3))
    v = np.linspace(0, 1, nv)
    sq = lambda c, e: np.sign(c) * np.abs(c) ** e
    end = (1 - np.abs(2 * v - 1) ** 5.5) ** .42; end[[0, -1]] = .30
    for i in range(nv):
        w = .128 * k * (1 - .16 * v[i] ** 2) * (.55 + .45 * end[i]); d = .070 * k * (1.08 - .30 * v[i]) * end[i]
        x = w * sq(np.cos(th), .55); y = d * sq(np.sin(th), .6)
        yb = back[i] + .016
        # flat and following the spine on the wearer's side, full on the far side
        X[i] = np.stack([x, yb + d + y + np.where(y > 0, .012 * k * (1 - (x / w) ** 2) * np.sin(np.pi * v[i]), 0), np.full(nu, Z[i])], 1)
    P = [X.reshape(-1, 3)]; F = grid_faces(nv, nu, True); n = nv * nu
    P += [X[0].mean(0)[None], X[-1].mean(0)[None]]
    F += [(j + 1 if j + 1 < nu else 0, j, n) for j in range(nu)] + [((nv - 1) * nu + j, (nv - 1) * nu + (j + 1) % nu, n + 1) for j in range(nu)]
    P = np.concatenate(P)
    rng = np.sin(P[:, 0] * 41 + 1.3) * np.sin(P[:, 2] * 37 + .4) + .6 * np.sin(P[:, 0] * 23 - P[:, 2] * 61)
    P[:, 1] += .0022 * rng * np.clip((P[:, 1] - (back.max() + .03)) / .05, 0, 1)      # soft, half full
    b = S.bones; ix = lambda q: b.index(q)
    def body_w(Q, soft):
        W = near_weights(Q, S.V, S.W, 6).toarray()
        for sd in 'LR':        # straps never follow the upper arm itself
            for nme in [x for x in b if x.endswith(sd) and x[0] in 'uf' and 'arm' in x]: W[:, ix('clav' + sd)] += W[:, ix(nme)] * .5; W[:, ix('chest')] += W[:, ix(nme)] * .5; W[:, ix(nme)] = 0
        C = np.zeros_like(W); C[:, ix('chest')] = 1
        return csr_matrix(W * (1 - soft) + C * soft)
    CW = np.zeros((len(P), len(b))); t = np.clip((P[:, 2] - Z[0]) / (Z[-1] - Z[0]), 0, 1); CW[:, ix('chest')] = .55 + .45 * t; CW[:, ix('spine2')] = .45 * (1 - t)
    o = make(f'{who}_pack', P, F, CW, b, canvas, body); fix_normals(o); REG[o.name].update(kind='press')
    vv = np.r_[np.repeat(v, nu), 0, 1]
    stitch(o, np.stack([(vv - .74) * (Z[-1] - Z[0]), np.where(P[:, 1] > back.max() + .05, (vv - .40) * (Z[-1] - Z[0]), .3), np.full(len(P), .3)], 1))
    out = [o]
    # lid: a second skin over the top quarter
    m = v >= .72; L = X[m] + 0; cen = L.mean((0, 1)); L = cen + (L - cen) * [1.035, 1.05, 1.03]; r = L.shape[0]
    lp = np.r_[L.reshape(-1, 3), L[-1].mean(0)[None]]; lf = grid_faces(r, nu, True) + [((r - 1) * nu + j, (r - 1) * nu + (j + 1) % nu, r * nu) for j in range(nu)]
    o = make(f'{who}_pack_lid', lp, lf, np.tile(CW[-1], (len(lp), 1)), b, canvas, body); fix_normals(o); out.append(o)
    # straps
    top = Z[-1] - .015; sh = S.V[(np.abs(S.ax - .085) < .02) & ~S.isarm & (S.z < J['neck'] + .05)][:, 2].max()
    fy = lambda x, z: S.V[(np.abs(S.ax - x) < .03) & ~S.isarm & (np.abs(S.z - z) < .03)][:, 1].min()
    zz = lambda q: q * k
    for sd in (1, -1):
        c = np.array([[.050 * k, back[-1] + .035, top], [.066 * k, back[-1] - .02, sh + .012], [.080 * k, -.01, sh + .01], [.092 * k, fy(.09, 1.31) - .01, zz(1.30)],
                      [.104 * k, fy(.10, 1.22) - .01, zz(1.22)], [.138 * k, fy(.13, 1.13), zz(1.13)], [.168 * k, -.01, zz(1.075)], [.150 * k, back[2] - .01, zz(1.05)], [.112 * k, back[1] + .04, Z[1] + .01]])
        c[:, 0] *= sd; q = smooth_path(resample(c, 60), 8); ref = q.copy()
        for _ in range(30):
            q = smooth_path(q, 1); y, _ = col.push(q, ref, .015); y[[0, -1]] = c[[0, -1]]; q = y
        u = np.linspace(0, 1, 60); _, N = col.dist(q, ref); N = smooth_path(N, 10); N /= np.linalg.norm(N, axis=1, keepdims=True)
        N[:3] = N[3]; tn = np.gradient(q, axis=0); tn /= np.linalg.norm(tn, axis=1, keepdims=True); si = np.cross(tn, N); si /= np.linalg.norm(si, axis=1, keepdims=True)
        w = (.024 - .013 * np.clip((u - .55) / .08, 0, 1))[:, None]; h = (.0055 - .0040 * np.clip((u - .55) / .08, 0, 1))[:, None]
        rg = [(-1, 0), (-.96, .6), (-.8, 1), (0, 1.15), (.8, 1), (.96, .6), (1, 0), (.8, -.6), (-.8, -.6)]
        SX = np.stack([q + si * w * a + N * h * z for a, z in rg], 1); sX = SX.reshape(-1, 3)
        o = make(f'{who}_pack_strap_{"L" if sd > 0 else "R"}', sX, grid_faces(60, len(rg), True), body_w(sX, np.repeat(np.clip(np.abs(u - .5) * 2, .35, 1), len(rg))[:, None]), b, canvas if who == 'hiker' else web, body)
        fix_normals(o); REG[o.name].update(kind='strap', line=q, normal=N, half=w.ravel()); out.append(o)
    return out


# ------------------------------------------------------------------ letting cloth fall on a posed body
def _dq(M):
    """Dual quaternions of rigid 4x4 matrices."""
    from scipy.spatial.transform import Rotation
    q = Rotation.from_matrix(M[:, :3, :3]).as_quat()[:, [3, 0, 1, 2]]; t = M[:, :3, 3]
    w, x, y, z = q.T; a, b, c = t.T
    d = .5 * np.stack([-a * x - b * y - c * z, a * w + b * z - c * y, b * w + c * x - a * z, c * w + a * y - b * x], 1)
    return q, d

_lead = {}
def skin(V, W, M):
    """The same volume-keeping blend the rig uses."""
    q, d = _dq(M); W = csr_matrix(W)
    if id(W) not in _lead or _lead[id(W)][0] is not W: _lead[id(W)] = (W, np.asarray(W.argmax(1)).ravel())
    ref = q[_lead[id(W)][1]]
    # signs follow each point's strongest bone
    r = np.repeat(np.arange(W.shape[0]), np.diff(W.indptr)); sg = np.sign((q[W.indices] * ref[r]).sum(1)); sg[sg == 0] = 1
    w = W.data * sg
    A = np.stack([np.bincount(r, w * q[W.indices, k], W.shape[0]) for k in range(4)], 1)
    B = np.stack([np.bincount(r, w * d[W.indices, k], W.shape[0]) for k in range(4)], 1)
    l = np.linalg.norm(A, axis=1, keepdims=True) + 1e-12; A /= l; B /= l
    u, s = A[:, 1:], A[:, :1]
    v = V + 2 * np.cross(u, np.cross(u, V) + s * V)
    t = 2 * (s * B[:, 1:] - B[:, :1] * u + np.cross(u, B[:, 1:]))
    return v + t

def turns(X, Y, E):
    """Best rotation of each vertex neighbourhood from shape X to shape Y."""
    i, j = np.r_[E[:, 0], E[:, 1]], np.r_[E[:, 1], E[:, 0]]
    a, b = X[j] - X[i], Y[j] - Y[i]; n = len(X)
    C = np.stack([np.bincount(i, b[:, r] * a[:, c], n) for r in range(3) for c in range(3)], 1).reshape(n, 3, 3)
    U, _, Vt = np.linalg.svd(C); D = np.linalg.det(U @ Vt); U[:, :, 2] *= np.sign(D)[:, None]
    return U @ Vt

def bone_mats(rig, bones):
    out = []
    for b in bones:
        pb = rig.pose.bones[b]; out.append(np.array(pb.matrix @ pb.bone.matrix_local.inverted()))
    return np.array(out)

class Settler:
    """Runs the cloth of one person on the current pose. Order: shoes and socks first, then
    trousers, then tops, each lying on what is under it."""
    def __init__(s, body, objs, rig):
        s.body, s.rig = body, rig
        s.objs = [o for o in objs if o.name in REG]
        who = [k for k in BASE if s.objs[0].name.startswith(k)][0]
        s.src = Src(body, BASE[who], who); s.col = Body(s.src)
        s.key = s.col.ref; s.prev = {}

    def run(s, steps=110, warm=False):
        """Returns {object name: posed vertices}. First frame: run(110). Following frames, in order:
        run(26, warm=True); 14 steps are enough for slow movement. After a jump in the action,
        start again with run(110), warm=False: it ignores the frame before."""
        rig = s.rig; bones = s.src.bones; M = bone_mats(rig, bones)
        s.col.extra = []; s.col.set(skin(s.src.V, s.src.W, M))
        out, frames = {}, {}; s.col.over = None
        for o in s.objs:        # what lies outside the shirt comes first
            g = REG[o.name]
            if g['kind'] in ('press', 'strap'):
                Y = skin(g['X'], g['W'], M); out[o.name] = Y
                if g['kind'] == 'strap':
                    q = Y.reshape(60, -1, 3); c = q[:, [2, 4]].mean(1) * .5 + q[:, [7, 8]].mean(1) * .5; nn = q[:, 3] - c; nn /= np.linalg.norm(nn, axis=1, keepdims=True)
                    inner = q[:, [7, 8]].mean(1); e = s.col.over; h = g['half']
                    r0 = g['line']
                    s.col.over = (inner, nn, h, r0) if e is None else (np.r_[e[0], inner], np.r_[e[1], nn], np.r_[e[2], h], np.r_[e[3], r0])
        if s.col.over is not None: s.col.over = s.col.over[:4] + (cKDTree(s.col.over[0]),)
        for o in s.objs:
            g = REG[o.name]
            if g['kind'] in ('press', 'strap'): continue
            if g['kind'] in ('skin', 'worn'):
                Y = skin(g['X'], g['W'], M); out[o.name] = Y
                if len(Y) > 200 and g['kind'] == 'skin':
                    if 'coll' not in g: g['coll'] = (len(Y), tri(g['F']))
                    m, T = g['coll']; s.col.add(Y[:m], T, g['X'][:m])
            elif g['kind'] == 'cloth':
                c, n = g['c'], g['n']; X0 = g['X'][:n]
                if 'W0' not in g: g['W0'] = csr_matrix(g['W'][:n])
                Y = skin(X0, g['W0'], M)
                if warm and o.name in s.prev:
                    # last frame's folds ride along with the skeleton
                    Ry, d = s.prev[o.name]; Q = turns(X0, Y, c.lap.E); st = Y + np.einsum('nij,nj->ni', Q, d)
                else: st = Y
                p = c.par
                make = lambda: solve(st, X0, c.F, c.lap.E, s.col, c.ref, c.pin, 1 + (p['slack'] - 1) * .35, steps, p['thick'], p['stiff'], p['bend'], p['grav'], start=Y, pre=c.__dict__.setdefault('pre', {}), faces=10 if not warm else 4, inner=4 if not warm else 3, parts=p['parts'], hold=getattr(c, 'hold', None), home=Y, damp=.9 if not warm else .8)
                Z = cached('pose', [st, X0, M, s.src.V[::50], [steps, warm, s.col.over is None] + [float(e[0].sum()) for e in s.col.extra]], make)
                Q = turns(X0, Y, c.lap.E); s.prev[o.name] = (None, np.einsum('nji,nj->ni', Q, Z - Y))
                T = turns(X0, Z, c.lap.E); frames[o.name] = (X0, Z, T, cKDTree(X0))
                s.col.add(Z, c.T, X0)
                out[o.name] = np.r_[Z, s.ride(g['X'][n:], frames[o.name])] if len(g['X']) > n else Z
            else:
                out[o.name] = s.ride(g['X'], frames[g['on']]) if g['on'] in frames else skin(g['X'], g['W'], M)
        return out

    def ride(s, P, fr, k=3):
        X0, Z, T, t = fr; d, i = t.query(P, k=k); w = 1 / (d + 2e-4) ** 2; w /= w.sum(1, keepdims=True)
        return (w[..., None] * (Z[i] + np.einsum('nkij,nkj->nki', T[i], P[:, None] - X0[i]))).sum(1)

def _still(o, X):
    for m in o.modifiers:
        if m.type == 'ARMATURE': m.show_viewport = m.show_render = False
    o.data.vertices.foreach_set('co', np.asarray(X, np.float32).ravel()); o.data.update()

def settle(person, steps=110):
    """For one still pose: call after person.pose(...). Lets every garment fall on the posed
    body, so knees, elbows, waist and hem fold where they should. Call again after a new pose."""
    bpy.context.view_layer.update()
    s = Settler(person.body, [o for o in person.parts if o.name in REG], person.rig)
    for n, X in s.run(steps).items(): _still(bpy.data.objects[n], X)
    return person

def settle_frames(person, frames, folder, loop=True, steps=26, first=110):
    """For a clip: call after person.animate(...). Solves the cloth frame by frame and hands
    it to the renderer as point caches in `folder` (one small file per garment)."""
    os.makedirs(folder, exist_ok=True); sc = bpy.context.scene; frames = list(frames)
    s = Settler(person.body, [o for o in person.parts if o.name in REG], person.rig)
    rec = {}
    tour = (frames[-12:] if loop else frames[:1]) + frames
    for k, f in enumerate(tour):
        sc.frame_set(f)
        r = s.run(first if k == 0 else steps, warm=k > 0)
        if k >= len(tour) - len(frames):
            for n, X in r.items(): rec.setdefault(n, []).append(X.astype(np.float32))
    for n, A in rec.items():
        A = np.stack(A); g = REG[n]
        if g['kind'] != 'skin' and len(A) > 4:     # calm the small shimmer between frames
            B = (np.roll(A, 1, 0) + 2 * A + np.roll(A, -1, 0)) / 4
            if not loop: B[0], B[-1] = A[0], A[-1]
            A = B
        path = os.path.join(folder, n + '.pc2'); m_, v_ = A.shape[:2]
        with open(path, 'wb') as fh:
            import struct
            fh.write(struct.pack('<12siiffi', b'POINTCACHE2\0', 1, v_, float(frames[0]), 1., m_)); fh.write(A.astype('<f4').tobytes())
        o = bpy.data.objects[n]
        for m in o.modifiers:
            if m.type == 'ARMATURE': m.show_viewport = m.show_render = False
        m = o.modifiers.get('fall') or o.modifiers.new('fall', 'MESH_CACHE')
        m.cache_format = 'PC2'; m.filepath = path; m.frame_start = frames[0]; m.interpolation = 'LINEAR'; m.deform_mode = 'OVERWRITE'
        while o.modifiers[0].name != m.name: o.modifiers.move(list(o.modifiers).index(m), 0)
    return person
