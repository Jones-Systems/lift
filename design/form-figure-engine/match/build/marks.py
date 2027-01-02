"""Where does the tracker put each joint of our own figure? Tracks pictures of it, whose true joints are known, and solves
for the steady part of the miss. The answer is the HABIT table in lib.mjs.

usage: side.mjs <scratch folder> <lifts> --bare --out <folder>, then marks.py <scratch folder> <folder>
"""
import json, sys
import cv2
import numpy as np
from solve import J, POINTS, SIDE
from track import poses

LIMBS = {'upperArm': ('shoulder', 'elbow'), 'forearm': ('elbow', 'wrist'), 'hand': ('wrist', 'knuckle'), 'thigh': ('hip', 'knee'), 'shin': ('knee', 'ankle'), 'trunk': ('hip', 'shoulder'), 'neck': ('shoulder', 'ear')}
scratch, folder = sys.argv[1:3]
models, PAD, rows = poses(f'{scratch}/models'), 120, []
for c in json.load(open(f'{folder}/bare.json')):
    im = cv2.imread(f"{folder}/{c['file']}")
    h, w = im.shape[:2]
    true = np.array([[c['marks'][n][s] for s in (0, 1)] for n in SIDE], float)
    slope = np.array([[c['slopes'][n][s] for s in (0, 1)] for n in SIDE], float)      # picture change per metre along each axis
    px = true * [h, -h] + [w / 2 + PAD, h / 2 + PAD]
    lo, hi = px.reshape(-1, 2).min(0), px.reshape(-1, 2).max(0)
    margin = 0.12 * (hi - lo).max()
    im = cv2.copyMakeBorder(im, PAD, PAD, PAD, PAD, cv2.BORDER_REPLICATE)
    a, b = (np.array([[m[0][POINTS[n][s]].mean(0) for s in (0, 1)] for n in SIDE]) for m in ((model(im, [[*(lo - margin), *(hi + margin)]])[0]) for model in models))
    metre = np.median(np.linalg.norm(slope, axis=(2, 3))) / np.sqrt(2)
    rows.append((c['lift'], true, slope, ((a + b) / 2 - [w / 2 + PAD, h / 2 + PAD]) / [h, -h], np.linalg.norm(a - b, axis=-1) / h / metre < 0.045, metre))


def habit(joint, skip=None):
    A = np.concatenate([slope[joint, s] for lift, _, slope, _, ok, _ in rows for s in (0, 1) if ok[joint, s] and lift != skip])
    b = np.concatenate([(got - true)[joint, s] for lift, true, _, got, ok, _ in rows for s in (0, 1) if ok[joint, s] and lift != skip])
    w = np.ones(len(b))
    for _ in range(20):
        x = np.linalg.solve((A * w[:, None]).T @ A + 1e-4 * len(b) * np.eye(3) * np.mean(A ** 2), (A * w[:, None]).T @ b)
        r = np.hypot(*(b - A @ x).reshape(-1, 2).T)
        w = np.repeat(1 / (1 + (r / (2 * np.median(r))) ** 2), 2)
    return x, np.median(np.hypot(*b.reshape(-1, 2).T)), np.median(r)


lifts, scale = sorted({r[0] for r in rows}), np.median([r[5] for r in rows])
print('Steady part of the miss still left after HABIT, in cm across, up, forward; the miss before and after; how far it varies from lift to lift')
for n in SIDE:
    x, before, after = habit(J[n])
    each = np.ptp([habit(J[n], lift)[0] for lift in lifts], axis=0)
    print(f'  {n:9s} {np.round(x * 100, 1)}   {before / scale * 100:.1f} -> {after / scale * 100:.1f}   {np.round(each * 100, 1)}')
print('Angle between each limb as tracked and as it is, in the picture: median, root mean square')
for n, (a, b) in LIMBS.items():
    e = []
    for _, true, _, got, ok, metre in rows:
        for s in (0, 1):
            t, v = true[J[b], s] - true[J[a], s], got[J[b], s] - got[J[a], s]
            if ok[J[a], s] and ok[J[b], s] and np.linalg.norm(t) / metre > (0.04 if n == 'hand' else 0.12): e.append(np.degrees(np.arctan2(t[0] * v[1] - t[1] * v[0], (t * v).sum())))
    print(f'  {n:9s} {np.median(np.abs(e)):4.1f} {np.sqrt(np.mean(np.square(e))):5.1f}')
