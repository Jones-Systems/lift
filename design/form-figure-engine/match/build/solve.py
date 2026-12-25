"""Turn one athlete's tracked joints into a fixed camera and a table of limb directions.

The camera must not depend on our figure, or a wrong pose could hide inside a convenient camera. It is solved from
facts that hold for any lifter: the body is left/right symmetric in these lifts, bones keep their length, the hands stay
the same distance apart on a bar, a planted foot stays flat and still, and the body balances over (or under) its support.
A symmetric body seen at an angle is seen twice, once per side, which is what recovers depth from a single camera.
"""
import numpy as np

# Joints of one side, then the ear. Numbers index the 133-point whole-body layout: left, right.
SIDE = ['shoulder', 'elbow', 'wrist', 'knuckle', 'hip', 'knee', 'ankle', 'heel', 'toe', 'ear']
POINTS = {'shoulder': ([5], [6]), 'elbow': ([7], [8]), 'wrist': ([9], [10]), 'knuckle': ([96, 100, 104, 108], [117, 121, 125, 129]),
          'hip': ([11], [12]), 'knee': ([13], [14]), 'ankle': ([15], [16]), 'heel': ([19], [22]), 'toe': ([17], [20]), 'ear': ([3], [4])}
J = {n: i for i, n in enumerate(SIDE)}
BONES = [('shoulder', 'elbow'), ('elbow', 'wrist'), ('wrist', 'knuckle'), ('hip', 'knee'), ('knee', 'ankle'), ('ankle', 'heel'), ('ankle', 'toe'), ('heel', 'toe')]
# Typical adult lengths in metres for a 1.75 m person (de Leva 1996 joint centres; hand and foot to the tracked points).
TYPICAL = np.array([0.28, 0.265, 0.085, 0.42, 0.41, 0.085, 0.19, 0.245])
WIDTH = {'shoulder': 0.18, 'hip': 0.095, 'ear': 0.077}
HEEL = 0.012          # the tracker's heel point sits this much higher than its toe point on a flat foot
PHASES = np.r_[np.linspace(0, 1, 11), np.linspace(1, 0, 11)]
OUT = slice(0, 11)
# Share of body mass and where along the segment it acts (de Leva 1996, Table 4).
MASS = [('ear', 'ear', 0, 0.0694), ('mid', 'mid', 0.4486, 0.4346), ('shoulder', 'elbow', .5772, .0542), ('elbow', 'wrist', .4574, .0324), ('wrist', 'knuckle', .79, .0122),
        ('hip', 'knee', .4095, .2832), ('knee', 'ankle', .4395, .0866), ('heel', 'toe', .5, .0274)]


def rotation(yaw, pitch, roll):
    cy, sy, cp, sp, cr, sr = np.cos(yaw), np.sin(yaw), np.cos(pitch), np.sin(pitch), np.cos(roll), np.sin(roll)
    y = np.array([[cy, 0, -sy], [0, 1, 0], [sy, 0, cy]])
    p = np.array([[1, 0, 0], [0, cp, -sp], [0, sp, cp]])
    return np.array([[cr, -sr, 0], [sr, cr, 0], [0, 0, 1]]) @ p @ y


def project(cam, X):
    """Pinhole camera with its axis through the middle of the picture. cam: yaw, pitch, roll, log focal length in picture
    heights, log distance in metres, and where the body's origin sits across and up from the axis, in metres."""
    c = X @ rotation(*cam[:3]).T
    c = c + np.array([cam[5], cam[6], 0])
    k = np.exp(cam[3]) / (np.exp(cam[4]) - c[..., 2])
    return c[..., :2] * k[..., None], c


# Beyond the bones: lengths that are one number for the whole rep but not known in advance.
SPANS = [('spine', 0.49, 0.04), ('neck', 0.20, 0.03), ('grip', 0.30, 0.15), ('knuckles', 0.30, 0.15)]


def steady(gap, common, each):
    """A rule of thumb about bodies can be off for one person by the same amount all through the rep, so it counts once,
    not once per phase: `common` is how far it may be off, `each` how much it may waver."""
    return np.r_[gap.mean() / common, (gap - gap.mean()) / each]


class Fit:
    """One body, one or more views of it. `obs`: per view (phase, joint, side, xy); `w`: weights of the same shape.
    `posts`: per view, tilt of the picture and fan of upright posts per picture height, in degrees, where measurable."""

    def __init__(self, obs, w, lift, yaws, start, lunge=False, share=0.0, pitch0=None, focal=None, posts=None, heels_low=False):
        self.obs, self.w, self.lift, self.lunge, self.share = obs, w, lift, lunge, share
        self.V, self.K = len(obs), len(PHASES)
        self.n = len(SIDE) + (4 if lunge else 0)          # the right leg is its own in a lunge
        self.start = start                                 # (phase, n, 3) first guess
        self.yaws = np.radians(yaws)
        self.pitch0 = np.radians(pitch0 if pitch0 is not None else [5.0] * self.V)
        # Without feet on the floor to judge by, a tilted camera and a leaning lifter look alike: keep near the first guess.
        self.tilt = np.array([np.radians(7 if x[:, J['ankle']].max() > 0.3 or lift in ('bench-press', 'pull-up') else 2.5) for x in w])
        self.focal = np.log(focal if focal is not None else [1.55] * self.V)
        self.posts, self.heels_low = posts or [None] * self.V, heels_low
        self.head = 7 * self.V + len(BONES) + len(SPANS)
        self.trust = [np.ones(x.shape) for x in w]

    def unpack(self, q):
        cams = q[:7 * self.V].reshape(self.V, 7)
        L = np.exp(q[7 * self.V:7 * self.V + len(BONES)]) * TYPICAL
        self.spans = dict(zip([s[0] for s in SPANS], q[7 * self.V + len(BONES):self.head]))
        return cams, L, q[self.head:].reshape(self.K, self.n, 3)

    def body(self):
        return self.unpack(self.q)[2]

    def right(self, P):
        R = P[:, :len(SIDE)] * np.array([-1, 1, 1])
        if self.lunge:
            R = R.copy()
            R[:, J['hip'] + 1:J['toe'] + 1] = P[:, len(SIDE):len(SIDE) + 4]
        return R

    def residuals(self, q):
        cams, L, P = self.unpack(q)
        R = self.right(P)
        out = []
        both = np.stack([P[:, :len(SIDE)], R], 2)          # phase, joint, side, xyz
        for v in range(self.V):
            uv, _ = project(cams[v], both)
            out.append(((uv - self.obs[v]) / (np.exp(cams[v][3] - cams[v][4]) * 0.012) * (self.w[v] * self.trust[v])[..., None]).ravel())
        out.append((cams[:, 2] / np.radians(1.2)).ravel())
        out.append(((cams[:, 1] - self.pitch0) / self.tilt).ravel())
        out.append(((cams[:, 3] - self.focal) / 0.25).ravel())
        out.append((np.maximum(0, np.log(1.6) - cams[:, 4]) / 0.03).ravel())   # nobody films a whole lift from closer
        for v, p in enumerate(self.posts):
            if p is not None:                              # upright posts fan out when the camera looks up or down
                out.append([(np.degrees(np.tan(cams[v, 1]) / np.exp(cams[v, 3])) - p[1]) / 1.0, (np.degrees(cams[v, 2]) - p[0]) / 0.7])
        for name, size, slack in SPANS:
            out.append([(self.spans[name] - size) / slack])
        out.append(((cams[:, 0] - self.yaws) / np.radians(25)).ravel())
        lr = np.log(L / TYPICAL)
        out.append(lr / 0.08)
        out.append([lr[:5].mean() / 0.02])                 # overall size: only fixes the unit of length
        for i, (a, b) in enumerate(BONES):
            out.append((np.linalg.norm(P[:, J[a]] - P[:, J[b]], axis=1) - L[i]) / 0.006)
            if self.lunge and i >= 3:
                out.append((np.linalg.norm(R[:, J[a]] - R[:, J[b]], axis=1) - L[i]) / 0.006)
        for n, common, each in (('shoulder', 0.012, 0.02), ('hip', 0.008, 0.008), ('ear', 0.006, 0.004)):
            x = P[:, J[n], 0]
            out.append(steady(x - WIDTH[n], common, each))
            out.append((x[1:] - x[:-1]) / 0.004)
        spine = np.linalg.norm((P[:, J['shoulder']] - P[:, J['hip']])[:, 1:], axis=1)
        out.append((spine - self.spans['spine']) / 0.02)
        neck = np.linalg.norm((P[:, J['ear']] - P[:, J['shoulder']])[:, 1:], axis=1)
        out.append((neck - self.spans['neck']) / 0.012)
        for half in (P[OUT], P[11:]):
            out.append(((half[2:] - 2 * half[1:-1] + half[:-2]) / 0.02).ravel())
        out.append(((P[10] - P[11]) / 0.01).ravel())
        out.append(((P[0] - P[21]) / 0.03).ravel())
        # Only settles what the pictures leave open, such as which way a limb seen end-on points.
        out.append(((P - self.start) / 0.30).ravel())
        # Filmed from the side, a limb could zigzag toward and away from the camera unseen and spoil the bone lengths.
        for j in range(P.shape[1]):
            if j not in (J['shoulder'], J['hip'], J['ear']):
                out.append(steady(P[:, j, 0] - self.start[:, j, 0], 0.06, 0.06))
        out.extend(self.contacts(P, R))
        return np.concatenate([np.ravel(o) for o in out])

    def contacts(self, P, R):
        out, lift = [], self.lift
        ground = lambda A, still: [steady(A[:, J['heel'], 1] - A[:, J['toe'], 1] - HEEL, 0.010, 0.008), ((A[1:, J['toe']] - A[:-1, J['toe']]) / still).ravel(), ((A[1:, J['heel']] - A[:-1, J['heel']]) / still).ravel()]
        still = 0.003
        if lift in ('back-squat', 'bent-over-row', 'biceps-curl', 'deadlift', 'lateral-raise', 'overhead-press', 'romanian-deadlift', 'bench-press', 'reverse-lunge'):
            out += ground(P, still)
        if lift == 'calf-raise':
            out += [((P[1:, J['toe']] - P[:-1, J['toe']]) / still).ravel(), [0 if self.heels_low else (P[0, J['heel'], 1] - P[0, J['toe'], 1] - HEEL) / 0.01]]
        if lift == 'push-up':
            out += [((P[1:, J['toe']] - P[:-1, J['toe']]) / still).ravel(), ((P[1:, J['wrist']] - P[:-1, J['wrist']]) / still).ravel(), (P[:, J['wrist'], 1] - P[:, J['toe'], 1] - 0.03) / 0.015]
        if lift in ('bench-press', 'back-squat', 'bent-over-row', 'deadlift', 'overhead-press', 'romanian-deadlift', 'pull-up'):
            for n, span in (('wrist', 'grip'), ('knuckle', 'knuckles')):   # hands do not slide along a bar
                out.append((P[:, J[n], 0] - self.spans[span]) / 0.004)
        if lift == 'pull-up':
            out.append(((P[1:, J['wrist']] - P[:-1, J['wrist']]) / still).ravel())
        if lift == 'bench-press':
            # Hips and shoulders rest on one level pad; their joints sit at about the same height above it.
            out.append((P[:, J['shoulder'], 1] - P[:, J['hip'], 1] + 0.02) / 0.04)
        # A knee folds forward of the hip-ankle line, never backward.
        for A in (P, R) if self.lunge else (P,):
            h, k, a = A[:, J['hip']], A[:, J['knee']], A[:, J['ankle']]
            t = np.clip(((k - h) * (a - h)).sum(1) / ((a - h) ** 2).sum(1), 0, 1)[:, None]
            off = k - (h + (a - h) * t)
            if lift in ('push-up', 'pull-up'):
                out.append(np.linalg.norm(np.minimum(0, off[:, 1:]), axis=1) / 0.03 if lift == 'pull-up' else off[:, 1] / 0.03)
            else:
                out.append(np.minimum(0, off[:, 2]) / 0.02)
        if lift not in ('bench-press', 'push-up'):
            z, m = np.zeros(self.K), 0.0
            for a, b, t, share in MASS:
                for A in (P, R):
                    if a == 'mid':
                        p = A[:, J['shoulder']] * (1 - t) + A[:, J['hip']] * t
                    else:
                        p = A[:, J[a]] * (1 - t) + A[:, J[b]] * t
                    z, m = z + p[:, 2] * share / 2, m + share / 2
            hold = P[:, J['knuckle'], 2]
            z, m = z + hold * self.share, m + self.share
            if lift == 'pull-up':
                out.append(steady(z / m - hold, 0.03, 0.04))
            elif self.lunge:
                front = P[:, J['heel'], 2] * 0.4 + P[:, J['toe'], 2] * 0.6
                rear = R[:, J['toe'], 2]
                c = z / m
                out.append((np.maximum(0, c - front) + np.minimum(0, c - rear)) / 0.03)
                out.append([(c[0] - (P[0, J['heel'], 2] + P[0, J['toe'], 2]) / 2) / 0.03])
            else:
                mid = P[:, J['heel'], 2] * 0.42 + P[:, J['toe'], 2] * 0.58
                if lift == 'calf-raise':
                    mid = P[:, J['toe'], 2] - 0.07 - 0.05 * (1 - np.minimum(PHASES, 1))
                out.append(steady(z / m - mid, 0.015, 0.025))
        return out

    def slopes(self, q, r):
        """Finite differences, moving at once every unknown that no residual shares: phases three apart, and the last."""
        D, h = np.zeros((len(r), len(q))), 1e-6
        for i in range(self.head):
            p = q.copy(); p[i] += h
            D[:, i] = (self.residuals(p) - r) / h
        if self.owner is None:
            self.owner = []
            for group in self.groups:                      # which phase of the group each residual belongs to
                own = np.full(len(r), -1)
                for k in group:
                    p = q.copy(); s = self.head + k * self.n * 3
                    p[s:s + self.n * 3] += np.random.default_rng(k).normal(0, 0.011, self.n * 3)
                    own[self.residuals(p) != r] = k
                self.owner.append(own)
        for group, own in zip(self.groups, self.owner):
            for j in range(self.n * 3):
                p = q.copy()
                p[[self.head + k * self.n * 3 + j for k in group]] += h
                d = (self.residuals(p) - r) / h
                rows = np.nonzero(own >= 0)[0]
                D[rows, self.head + own[rows] * self.n * 3 + j] = d[rows]
        return D

    def solve(self, rounds=60):
        self.groups = [[k for k in range(self.K - 1) if k % 3 == m] for m in range(3)] + [[self.K - 1]]
        self.owner = None
        cams = np.zeros((self.V, 7))
        cams[:, 0], cams[:, 1], cams[:, 3] = self.yaws, self.pitch0, self.focal
        both = np.stack([self.start[:, :len(SIDE)], self.right(self.start)], 2)
        for v in range(self.V):                            # scale and offset have a closed form once the angle is guessed
            c = (both @ rotation(*cams[v][:3]).T)[..., :2].reshape(-1, 2)
            o, w = self.obs[v].reshape(-1, 2), self.w[v].ravel()
            mc, mo = (c * w[:, None]).sum(0) / w.sum(), (o * w[:, None]).sum(0) / w.sum()
            s = np.sqrt((((o - mo) ** 2).sum(1) * w).sum() / (((c - mc) ** 2).sum(1) * w).sum())
            cams[v, 4], cams[v, 5:] = cams[v, 3] - np.log(s), mo / s - mc
        q = np.r_[cams.ravel(), np.zeros(len(BONES)), [s[1] for s in SPANS], self.start.ravel()]
        damp, r = 1e-2, self.residuals(q)
        self.steps = 0
        for i in range(rounds):
            D = self.slopes(q, r)
            H, g = D.T @ D, D.T @ r
            while True:
                step = np.linalg.solve(H + damp * np.diag(np.diag(H)) + 1e-9 * np.eye(len(q)), -g)
                lim = np.abs(step[:7 * self.V]).max()      # no camera leaps
                if lim > 0.35: step *= 0.35 / lim
                new = self.residuals(q + step)
                if new @ new < r @ r or damp > 1e6: break
                damp *= 4
            gain = 1 - (new @ new) / (r @ r)
            q, damp, self.steps = q + step, max(damp / 5, 1e-7), i + 1
            # A joint the tracker put in the wrong place must not bend the body: trust fades with distance.
            cams, _, P = self.unpack(q)
            both = np.stack([P[:, :len(SIDE)], self.right(P)], 2)
            for v in range(self.V):
                miss = np.linalg.norm(project(cams[v], both)[0] - self.obs[v], axis=-1) / np.exp(cams[v][3] - cams[v][4])
                self.trust[v] = 1 / np.sqrt(1 + (miss / 0.04) ** 2) if i > 3 else self.trust[v]
            r = self.residuals(q)
            if gain < 1e-4 and i > 12: break
        self.q, self.cost, self.spread = q, r @ r, np.sqrt(np.diag(np.linalg.inv(H + 1e-9 * np.eye(len(q))))[:7 * self.V]).reshape(self.V, 7)
        return self


def flat_views(fit):
    """Observed limb vectors per view with perspective removed: metres in the picture plane, x right and y up."""
    cams, L, P = fit.unpack(fit.q)
    both = np.stack([P[:, :len(SIDE)], fit.right(P)], 2)
    out = []
    for v in range(fit.V):
        _, c = project(cams[v], both)
        k = np.exp(cams[v][3]) / (np.exp(cams[v][4]) - c[..., 2])
        out.append(fit.obs[v] / k[..., None])
    return cams, L, both, out
