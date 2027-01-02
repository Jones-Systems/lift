"""How sharply do real hips and heads change speed? Sets the limit of `body-jolt` in figure3d/audit.ts.

usage: jolt.py <scratch folder> [shot ...]
Marks every frame of the clips (track.py marks ten a second, too few to see a jolt) into <scratch>/pose-every/, then prints
peak acceleration times the distance between the ends of the path over the square of the top speed, as joltOf() does for the
figure. An even swing scores 2. Marks are smoothed at 6 Hz; the jitter left in them can only raise the score.
"""
import glob, json, os, sys
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
RATE, STEP = 30.5, 1 / 30
SHOTS = 'ca-b2 ca-c cu-b2 de-a2 de-g1 de-g2 de-h la-a lu-d2 lu-e2 oh-b ps-a1 pu-e rd-a rd-b ro-b sq-a sq-c sq-d1'.split()
CAMERA = {'oh-b': 'the camera is jerked at 3.2 s: the wall jumps with the lifter'}
SLOW = 0.1                # metres a second: a part this slow is lost in the jitter of its marks


def low(x, rate, cut=6.0):
    """Second-order Butterworth filter, run forwards and back."""
    n = min(len(x) - 1, int(rate))
    y = np.concatenate([2 * x[:1] - x[n:0:-1], x, 2 * x[-1:] - x[-2:-n - 2:-1]])
    k = np.tan(np.pi * cut / rate / 0.802)
    a0 = 1 + np.sqrt(2) * k + k * k
    b, c, d = k * k / a0, 2 * (k * k - 1) / a0, (1 - np.sqrt(2) * k + k * k) / a0
    for _ in range(2):
        o = y.copy()
        for i in range(2, len(y)): o[i] = b * (y[i] + 2 * y[i - 1] + y[i - 2]) - c * o[i - 1] - d * o[i - 2]
        y = o[::-1]
    return y[n:n + len(x)]


def mark(scratch, shots):
    todo = [s for s in shots if not os.path.exists(f'{scratch}/pose-every/{s}.npz')]
    if not todo: return
    import track
    track.FPS = RATE
    views = {v['shot'].split('/')[0]: v for groups in json.load(open(f'{HERE}/clips.json')).values() for g in groups for v in g['views']}
    find, models = track.YOLOX(f'{scratch}/models/yolox_l.onnx', (640, 640), score_thr=0.4), track.poses(f'{scratch}/models')
    os.makedirs(f'{scratch}/pose-every', exist_ok=True)
    for shot in todo:
        v = views[shot]
        path = next(p for p in glob.glob(f"{scratch}/clips/{glob.escape(v['clip'])}.*") if p.endswith(('.mp4', '.webm')))
        np.savez_compressed(f'{scratch}/pose-every/{shot}.npz', **track.track(path, v['from'], min(v['to'], v['from'] + 6.5), v.get('strip'), find, models, v.get('looks', [[0, 0], [1, 0]])))


def sharp(path, shot, sides):
    z = np.load(path)
    keep = np.r_[True, np.diff(z['t']) > 1e-4]
    t, a, b = z['t'][keep], z['p'][keep][:, :23], z['q'][keep][:, :23]
    p, rate = (a + b) / 2, 1 / np.median(np.diff(t))
    # Pixels in a metre, from whichever limb is seen most nearly side-on.
    size = max(np.percentile(np.linalg.norm(p[:, i] - p[:, j], axis=1), 85) / m for i, j, m in ((5, 11, .49), (6, 12, .49), (11, 13, .42), (12, 14, .42), (13, 15, .41), (14, 16, .41)))
    best, when = None, np.arange(t[0] + .25, t[-1] - .25, STEP)
    for j in sides:                                        # the side that is seen better counts
        x = np.stack([np.interp(when, t, low(p[:, j, q] / size, rate)) for q in (0, 1)], 1)
        sure = (np.interp(when, t, np.linalg.norm(a[:, j] - b[:, j], axis=1) / size) < 0.05)[1:-1]
        if sure.sum() < 20: continue
        peak = np.percentile((np.linalg.norm(x[2:] + x[:-2] - 2 * x[1:-1], axis=1) / STEP ** 2)[sure], 99)
        top = np.percentile(np.linalg.norm(np.diff(x, axis=0), axis=1) / STEP, 98)
        reach = np.linalg.norm(np.percentile(x, 98, axis=0) - np.percentile(x, 2, axis=0))
        if best is None or peak < best[0]: best = peak, top, reach, peak * reach / top ** 2
    return best


if __name__ == '__main__':
    scratch, shots = sys.argv[1], sys.argv[2:] or SHOTS
    mark(scratch, shots)
    kept = []
    for shot in shots:
        for name, sides in (('hips', (11, 12)), ('head', (3, 4))):
            got = sharp(f'{scratch}/pose-every/{shot}.npz', shot, sides)
            if not got: continue
            why = CAMERA.get(shot) or ('too slow to tell' if got[1] < SLOW else None)
            if not why: kept.append(got[3])
            print(f'{shot:6} {name}  {got[0]:5.1f} m/s2  {got[1]:5.2f} m/s  {got[2]:5.2f} m   {got[3]:5.1f}' + (f'   left out: {why}' if why else ''))
    print(f'{len(kept)} readings, {min(kept):.1f} to {max(kept):.1f}')
