"""Build reference/<lift>.json from tracked clips. Reads scratch, writes only derived numbers.

usage: reference.py <scratch folder> [lift ...] [--to folder]
The scratch folder holds pose/<shot>.npz from track.py. clips.json, beside this file, says which part of which clip to
use and roughly where its camera stood.
"""
import json, sys, os
import numpy as np
from solve import Fit, POINTS, SIDE, J, PHASES, BONES, flat_views, project, rotation

DRIVER = {'back-squat': ('hip', 'ankle', -1), 'bench-press': ('wrist', 'shoulder', -1), 'bent-over-row': ('wrist', 'ankle', 1), 'biceps-curl': ('wrist', 'elbow', 1), 'calf-raise': ('hip', 'toe', 1),
          'deadlift': ('shoulder', 'ankle', 1), 'lateral-raise': ('wrist', 'shoulder', 1), 'overhead-press': ('wrist', 'shoulder', 1), 'pull-up': ('shoulder', 'wrist', 1), 'push-up': ('shoulder', 'wrist', -1),
          'reverse-lunge': ('hip', 'heel', -1), 'romanian-deadlift': ('shoulder', 'ankle', -1)}
SHARE = {'back-squat': .6, 'bent-over-row': .5, 'deadlift': .7, 'romanian-deadlift': .5, 'overhead-press': .35, 'biceps-curl': .15, 'lateral-raise': .1, 'calf-raise': .2, 'reverse-lunge': .2}
LIMBS = {'upperArm': ('shoulder', 'elbow'), 'forearm': ('elbow', 'wrist'), 'hand': ('wrist', 'knuckle'), 'trunk': ('hip', 'shoulder'), 'thigh': ('hip', 'knee'), 'shin': ('knee', 'ankle'), 'neck': ('shoulder', 'ear')}


def load(path, view):
    """Joints as (frame, joint, side, xy) in units of picture height with y up, and a 0..1 trust in each."""
    d = np.load(path)
    h, w = float(d['h']), float(d['w'])
    t, p, q, s, u = d['t'], d['p'], d['q'], d['s'], d['u']
    keep = (t >= view['from']) & (t <= view['to'])
    t, p, q, s, u = t[keep], p[keep], q[keep], s[keep], u[keep]
    X, W = np.zeros((len(t), len(SIDE), 2, 2)), np.zeros((len(t), len(SIDE), 2))
    # Pixels per half metre, from whichever limb is seen most nearly side-on: a trunk that points at the camera looks short.
    size = max(np.percentile(np.linalg.norm(p[:, a] - p[:, b], axis=1), 85) / m * 0.5 for a, b, m in ((5, 11, .5), (6, 12, .5), (11, 13, .42), (12, 14, .42), (13, 15, .41), (14, 16, .41), (5, 7, .28), (6, 8, .28), (7, 9, .265), (8, 10, .265)))
    for j, n in enumerate(SIDE):
        for k in (0, 1):
            i = POINTS[n][k]
            a, b = p[:, i].mean(1), q[:, i].mean(1)
            # The two models were trained apart. Where they place a joint in different spots, at least one is guessing.
            gap = np.linalg.norm(a - b, axis=1) / size
            X[:, j, k] = (a + b) / 2
            W[:, j, k] = np.exp(-(gap / (0.09 if n != 'ear' else 0.07)) ** 2) * np.clip((s[:, i].mean(1) - 1.0) / 1.5, 0, 1)
            edge = 0.012 * h                               # a joint outside the picture is guessed at its edge
            inside = (X[:, j, k, 0] > edge) & (X[:, j, k, 0] < w - edge) & (X[:, j, k, 1] > edge) & (X[:, j, k, 1] < h - edge)
            W[:, j, k] *= inside
    X[..., 0] = (X[..., 0] - w / 2) / h
    X[..., 1] = (h / 2 - X[..., 1]) / h
    if view.get('mirror'):
        X = X[:, :, ::-1] * [-1, 1]
        W = W[:, :, ::-1]
    for joint, side in view.get('drop', []):
        W[:, J[joint], {'L': 0, 'R': 1}[side]] = 0
    return t, X, W, w / h


def smooth(y, n):
    k = np.hanning(n + 2)[1:-1]
    return np.convolve(np.pad(y, n // 2, mode='edge'), k / k.sum(), 'valid')


def driver(X, W, lift, view):
    a, b, sign = DRIVER[lift]
    a, b = view.get('driver', [a, b])
    def height(n):
        if lift == 'reverse-lunge' and n in ('heel', 'ankle', 'toe'):
            return X[:, J[n], 0, 1]
        w = W[:, J[n]] + 1e-6
        w = np.median(w, 0) if n not in ('hip', 'shoulder') else np.ones(2)
        return (X[:, J[n], :, 1] * w).sum(1) / w.sum()
    # The lower joint is planted or slow, so its jitter is averaged away.
    return sign * (height(a) - (np.median(height(b)) if b in ('ankle', 'heel', 'toe') else height(b)))


def stepping(X, part):
    """In a lunge the foot goes back before the hips drop, so hip height alone cannot tell the first half of the step
    from standing. The share travelled is the mean of the two: how far the hips dropped and how far the foot went."""
    way, f, p = part
    foot = np.stack([smooth(X[f, J['ankle'], 1, k], 3) for k in (0, 1)], 1)
    stood = foot[0] if way == 'out' else foot[-1]
    gone = np.linalg.norm(foot - stood, axis=1)
    gone = np.clip(gone / (gone[-1] if way == 'out' else gone[0]), 0, 1)
    return way, f, (np.clip(p, 0, 1) + gone) / 2


def halves(t, g, view):
    """Split the clip at the ends of each rep. Returns (way, frames, share of the way travelled)."""
    g = smooth(g, view.get('smooth', 5))
    lo, hi = np.percentile(g, 3), np.percentile(g, 97)
    need = view.get('swing', 0.6) * (hi - lo)
    turns, k, last = [], 0, 0
    # Alternate between far lows and far highs; a wobble smaller than `need` is not a rep.
    state, best = None, 0
    for i in range(1, len(g)):
        if state is None:
            if g[i] - g[:i + 1].min() > need: turns.append(int(np.argmin(g[:i + 1]))); state, best = 1, i
            elif g[:i + 1].max() - g[i] > need: turns.append(int(np.argmax(g[:i + 1]))); state, best = -1, i
        elif state == 1:
            if g[i] > g[best]: best = i
            elif g[best] - g[i] > need: turns.append(best); state, best = -1, i
        else:
            if g[i] < g[best]: best = i
            elif g[i] - g[best] > need: turns.append(best); state, best = 1, i
    if state is not None: turns.append(best)
    out = []
    for a, b in zip(turns[:-1], turns[1:]):
        way = 'out' if g[b] > g[a] else 'back'
        ga, gb = g[a], g[b]
        if abs(gb - ga) < 0.75 * (hi - lo): continue       # a half cut short by the edit, or a shallow warm-up
        p = (g[a:b + 1] - ga) / (gb - ga)
        out.append((way, np.arange(a, b + 1), p if way == 'out' else 1 - p))
    return out, g


def resample(X, W, parts, band):
    """Joint positions at each level, pooling every rep of the clip with a local straight-line fit."""
    K = len(PHASES)
    O, V, spread = np.zeros((K,) + X.shape[1:]), np.zeros((K,) + W.shape[1:]), np.zeros((K,) + W.shape[1:])
    for k, level in enumerate(PHASES):
        way = 'out' if k < 11 else 'back'
        idx = np.concatenate([f for w, f, p in parts if w == way] or [np.zeros(0, int)])
        pr = np.concatenate([p for w, f, p in parts if w == way] or [np.zeros(0)])
        if not len(idx): continue
        c = np.exp(-((pr - level) / band) ** 2 / 2)
        for j in range(X.shape[1]):
            for s in (0, 1):
                w = c * W[idx, j, s]
                if w.sum() < 0.6 or w.sum() < 0.25 * c.sum(): continue
                A = np.stack([np.ones(len(idx)), pr - level], 1)
                for _ in range(3):                         # a few rounds of down-weighting frames that jumped
                    # Frames crowd at the ends of a rep. The slope makes up for that, so it is damped only a little.
                    N = (A * w[:, None]).T @ A + np.diag([1e-9, 0.02 * band ** 2 * w.sum()])
                    B = np.linalg.solve(N, (A * w[:, None]).T @ X[idx, j, s])
                    r = np.linalg.norm(X[idx, j, s] - A @ B, axis=1)
                    m = np.sqrt((w * r ** 2).sum() / w.sum()) + 1e-4
                    w = c * W[idx, j, s] / (1 + (r / (1.5 * m)) ** 2)
                O[k, j, s], V[k, j, s], spread[k, j, s] = B[0], min(1, (w.sum() / c.sum())), m
    return O, V, spread


def observe(scratch, lift, group):
    """What each camera saw of one athlete at every level of the rep: places, trust in them, and where in the clip."""
    obs, ws, info = [], [], []
    for view in group['views']:
        t, X, W, aspect = load(f"{scratch}/pose/{view['shot'].split('/')[0]}.npz", view)
        g = driver(X, W, lift, view)
        parts, gs = halves(t, g, view)
        if lift == 'reverse-lunge': parts = [stepping(X, part) for part in parts]
        if view.get('reps'): parts = [parts[i] for i in view['reps']]
        O, V, sp = resample(X, W, parts, view.get('band', 0.07))
        obs.append(O); ws.append(V)
        sec = {w: [float(t[f[-1]] - t[f[0]]) for ww, f, p in parts if ww == w] for w in ('out', 'back')}
        info.append(dict(aspect=aspect, halves=[(w, float(t[f[0]]), float(t[f[-1]])) for w, f, p in parts], seconds=sec, t=t, g=gs))
        # A frame of the clip nearest each level, for the side-by-side picture.
        times = []
        for k, level in enumerate(PHASES):
            c = [(abs(p[i] - level), float(t[f[i]])) for ww, f, p in parts if ww == ('out' if k < 11 else 'back') for i in range(len(f))]
            times.append(round(min(c)[1], 3) if c else None)
        info[-1]['times'] = times
    if not all((w.sum((1, 2)) > 0).any() for w in ws):
        raise RuntimeError(f"{group['id']}: no complete rep in one of the views")
    return obs, ws, info


def solve(lift, group, obs, ws, info, start):
    focal = [v.get('focal', 0.87 * max(1, i['aspect'])) for v, i in zip(group['views'], info)]
    pitch = [v.get('pitch', np.degrees(np.arctan(np.radians(v['posts'][1]) * f)) if 'posts' in v else 2) for v, f in zip(group['views'], focal)]
    fit = Fit(obs, ws, lift, [v['yaw'] for v in group['views']], start, lunge=lift == 'reverse-lunge', share=SHARE.get(lift, 0), pitch0=pitch, focal=focal,
              posts=[v.get('posts') for v in group['views']], heels_low=group.get('heelsLow', False)).solve()
    return fit


def solid(fit, both):
    """Limb directions in space as solved from this athlete alone, left then right. Only for telling front from back."""
    out = {}
    for n, (a, b) in LIMBS.items():
        d = both[:, J[b]] - both[:, J[a]]
        d = d.mean(1, keepdims=True) if n in ('trunk', 'neck') else d
        out[n] = np.round(d / np.linalg.norm(d, axis=-1, keepdims=True), 2).tolist()
    return out


def limbs(fit):
    cams, L, both, flat = flat_views(fit)
    out = []
    for v in range(fit.V):
        F, W = flat[v], fit.w[v]
        d = {}
        for n, (a, b) in LIMBS.items():
            if n in ('trunk', 'neck'):
                # The middle of the body, from whichever sides can be seen: each side's own line less its known sideways step.
                size = np.median(np.linalg.norm((both[:, J[b]] - both[:, J[a]]).mean(1), axis=1))
                across = rotation(*cams[v][:3])[:2, 0]
                step = ((both[:, J[b]] - both[:, J[a]])[..., :1]) * across
                w = np.sqrt(W[:, J[a]] * W[:, J[b]])
                x = ((F[:, J[b]] - F[:, J[a]] - step) * w[..., None]).sum(1) / np.maximum(w.sum(1), 1e-6)[:, None] / size
                d[n] = (x[:, None], w.max(1)[:, None])
            else:
                size = L[BONES.index((a, b))]
                d[n] = ((F[:, J[b]] - F[:, J[a]]) / size, np.sqrt(W[:, J[a]] * W[:, J[b]]))
        out.append(d)
    return cams, L, both, out


if __name__ == '__main__':
    args, here = sys.argv[1:], os.path.dirname(os.path.abspath(__file__))
    target = args.pop(args.index('--to') + 1) if '--to' in args else os.path.join(here, '..', 'reference')
    args = [a for a in args if a != '--to']
    scratch, wanted = args[0], args[1:]
    clips = json.load(open(f'{here}/clips.json'))
    guess = json.load(open(f'{here}/guess.json'))
    os.makedirs(target, exist_ok=True)
    os.makedirs(f'{scratch}/fit', exist_ok=True)
    r3 = lambda a: np.round(np.asarray(a, float), 3).tolist()
    for lift, groups in clips.items():
        if wanted and lift not in wanted: continue
        res, groups = [], [g for g in groups if not g.get('skip')]
        seen = [observe(scratch, lift, g) for g in groups]
        # Solve twice. The first pass starts from our figure, the second from the other athletes, so that what a camera
        # cannot see is filled in from real lifters and not from the figure this reference will judge.
        first = [solve(lift, g, *s, np.array(guess[lift], float)) for g, s in zip(groups, seen)]
        facing = [max(abs(np.cos(np.radians(v['yaw']))) for v in g['views']) for g in groups]
        for i, (g, (obs, ws, info)) in enumerate(zip(groups, seen)):
            others = [(first[k].body(), max(0.05, facing[k]) ** 2) for k in range(len(groups)) if k != i]
            fit = solve(lift, g, obs, ws, info, sum(b * w for b, w in others) / sum(w for _, w in others))
            cams, L, both, V = limbs(fit)
            views = []
            for v, view in enumerate(g['views']):
                uv, _ = project(cams[v], both)
                miss = np.linalg.norm(uv - fit.obs[v], axis=-1) / np.exp(cams[v][3] - cams[v][4])
                rms = float(np.sqrt((fit.w[v] * miss ** 2).sum() / fit.w[v].sum()))
                c = cams[v]
                print(f"{lift:18s} {view['shot']:6s} halves {len(info[v]['halves'])}  yaw {np.degrees(c[0]):6.1f}  pitch {np.degrees(c[1]):5.1f}  roll {np.degrees(c[2]):4.1f}  focal {np.exp(c[3]):4.2f}  distance {np.exp(c[4]):4.1f} m (give or take {np.degrees(fit.spread[v][0]):.1f}, {np.degrees(fit.spread[v][1]):.1f})  miss {rms * 100:4.1f} cm  seen {(fit.w[v] > .3).mean():.2f}", flush=True)
                w = lambda a: np.where(np.asarray(a) < 0.15, 0, np.round(a, 2)).tolist()
                views.append(dict(shot=view['shot'], camera=dict(yaw=round(float(np.degrees(c[0])), 2), pitch=round(float(np.degrees(c[1])), 2), roll=round(float(np.degrees(c[2])), 2), distance=round(float(np.exp(c[4])), 3), focal=round(float(np.exp(c[3])), 4), across=round(float(c[5]), 4), up=round(float(c[6]), 4)),
                                  picture=dict(aspect=round(info[v]['aspect'], 4), mirror=bool(view.get('mirror')), times=info[v]['times'],
                                               joints={n: r3(fit.obs[v][:, J[n]]) for n in SIDE}, seen={n: w(fit.w[v][:, J[n]]) for n in SIDE}),
                                  range=[min(h[1] for h in info[v]['halves']), max(h[2] for h in info[v]['halves'])], seconds={k: round(float(np.median(s)), 2) if s else None for k, s in info[v]['seconds'].items()},
                                  limbs={n: dict(at=r3(x), seen=w(s)) for n, (x, s) in V[v].items()}))
            np.savez_compressed(f"{scratch}/fit/{g['id']}.npz", q=fit.q, both=both, L=L, cams=cams)
            res.append({**{k: g[k] for k in ('id', 'title', 'source', 'licence', 'holdout', 'note') if k in g}, 'solid': solid(fit, both), 'views': views})
        if res: json.dump(dict(lift=lift, levels=11, athletes=res), open(f'{target}/{lift}.json', 'w'), separators=(',', ':'))
