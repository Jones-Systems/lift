"""Arm and body readings from Vision's points plus a distance map. Used by depth.py; see DEPTH.md."""
import json
from pathlib import Path
import numpy as np
from depth_sensor import MAP, SETTINGS, focal, sense

WIDE, HIGH = 1512, 2016
SIDES = ('left', 'right')
STEP = HIGH/MAP[0]                                                   # photo pixels per map pixel
TOWARD = dict(nose=.095, Shoulder=0, Elbow=-.025, Wrist=0, Hip=0, Knee=-.015, Ankle=-.045)   # the app's usual depths
JOINTS = ('nose', *(s + p for p in ('Shoulder', 'Elbow', 'Wrist', 'Hip', 'Knee', 'Ankle') for s in SIDES))


def rows(folder, prefix): return [json.loads(x) for p in sorted(Path(folder).glob(prefix + '*.jsonl')) for x in p.open()]


def vision(row):
    """The reading the app would use, in photo pixels, or nothing."""
    weakest = lambda r: min([r['joints'][j][2] for j in JOINTS]) if r and len(r.get('joints', {})) >= 13 else 0
    plain = row.get('crop') or row.get('whole')
    found = row['lift'] if weakest(plain) < .4 and weakest(row.get('lift')) > weakest(plain) else plain
    if weakest(found) < .4: return None
    x, y, w, h = found['box']
    return {j: np.array([x + found['joints'][j][0]*w, y + found['joints'][j][1]*h]) for j in JOINTS}


def rays(points, photo, f):
    """Across and up per unit of distance from a level phone, plus the phone's tilt needed to go back to camera distance."""
    a, b = np.radians([photo['pitch'], photo['roll']])
    up = np.array([-np.tan(b), 1, -np.tan(a)]); up /= np.linalg.norm(up)
    ahead = np.array([up[2]*up[0], up[2]*up[1], up[2]**2 - 1]); ahead /= np.linalg.norm(ahead)
    turn = np.array([np.cross(ahead, up), up, ahead])
    return {j: turn @ np.array([(p[0] - WIDE/2)/f, (HIGH/2 - p[1])/f, -1]) for j, p in points.items()}


def place(rays, depth): return {j: rays[j]*depth[j] for j in depth}


def size(P): return P['nose'][1] - (P['leftAnkle'][1] + P['rightAnkle'][1])/2


def gap(P, a, b): return np.linalg.norm(P[a] - P[b])


def arm(P): return gap(P, 'leftShoulder', 'rightShoulder') + sum(gap(P, s + 'Shoulder', s + 'Elbow') + gap(P, s + 'Elbow', s + 'Wrist') for s in SIDES)


def leg(P): return sum(gap(P, s + 'Hip', s + 'Knee') + gap(P, s + 'Knee', s + 'Ankle') for s in SIDES)/2


def usual(r):
    """Every joint at its usual depth, hips at distance 1: today's reading. Depth across the body is dropped, as the app does."""
    tall = (r['nose'][1] - (r['leftAnkle'][1] + r['rightAnkle'][1])/2)/.87
    P = {j: v*(1 - TOWARD[j.replace('left', '').replace('right', '')]*tall) for j, v in r.items()}
    return {j: np.array([v[0], v[1], 0]) for j, v in P.items()}


def look(m, x, y, reach=1):
    """The app's own lookup: the middle of 3 x 3 map pixels, or nothing where fewer than five have a value."""
    c, r = int(x/STEP), int(y/STEP)
    v = m[max(r - reach, 0):r + reach + 1, max(c - reach, 0):c + reach + 1]
    v = np.sort(v[np.isfinite(v)])
    return v[len(v)//2] if len(v) >= ((2*reach + 1)**2 + 1)//2 else np.nan


NOISE, LINKED = 1.5, 8.                                              # cm of map error, and cm along the arm over which it repeats
PRIOR = np.array([3., .14, .10])                                     # shoulder depth (cm), slope of the arm, extra slope of the forearm


def follow(m, points, side, distance, f, centre):
    """Shoulder depth, arm slope and forearm's extra slope, from the nearest of five values across the arm at each step along it.

    `centre` is the usual answer: it holds the usual sweep and the way an arm gets thinner toward the wrist.
    """
    S, E, W = (points[side + p] for p in ('Shoulder', 'Elbow', 'Wrist'))
    u, v = np.linalg.norm(E - S), np.linalg.norm(W - E)
    cm = distance/f
    t = np.arange(0, u + v, STEP)
    along = np.where((t < u)[:, None], S + (E - S)*(t/u)[:, None], E + (W - E)*((t - u)/v)[:, None])
    way = np.where((t < u)[:, None], (E - S)/u, (W - E)/v)
    off = np.stack([-way[:, 1], way[:, 0]], 1)
    spots = along[:, None] + off[:, None]*np.arange(-2, 3)[None, :, None]*STEP
    c, r = np.clip((spots[..., 0]/STEP).astype(int), 0, MAP[1] - 1), np.clip((spots[..., 1]/STEP).astype(int), 0, MAP[0] - 1)
    z = m[r, c]
    good = np.isfinite(z).sum(1) >= 2
    z = np.where(good, np.nanmin(np.where(np.isfinite(z), z, np.inf), 1), 0) - distance
    good &= np.abs(z) < 45
    X = np.stack([np.ones(len(t)), t*cm, np.maximum(t - u, 0)*cm], 1)
    each = STEP*cm/LINKED/NOISE**2
    weight = each*good
    for _ in range(4):
        A = X.T @ (X*weight[:, None]) + np.diag(PRIOR**-2)
        x = np.linalg.solve(A, X.T @ (weight*z) + centre/PRIOR**2)
        weight = each*good*np.minimum(1, 1.5*NOISE/np.maximum(np.abs(z - X @ x), 1e-6))
    return x, good.mean(), np.array([u, v])*cm
