"""Read local clips with video-only OpenCV decoding. Pipe pixels directly to the app's detector.
The resulting landmark files belong in private scratch, never under source control.
"""
import json
from pathlib import Path
import struct
import subprocess
import sys

import cv2
import numpy as np

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent / 'match/build'))
from solve import J, project
from reference import driver, halves, load

LIFTS = {'back-squat': 'squat', 'bench-press': 'bench_press', 'deadlift': 'deadlift',
         'romanian-deadlift': 'rdl', 'overhead-press': 'overhead_press'}
NAMES = ['Shoulder', 'Elbow', 'Wrist', 'Hip', 'Knee', 'Ankle']
cv2.setNumThreads(1)


def detect(proc, frame, index):
    h, w = frame.shape[:2]
    proc.stdin.write(struct.pack('<III', w, h, index))
    proc.stdin.write(cv2.cvtColor(frame, cv2.COLOR_BGR2BGRA).tobytes())
    proc.stdin.flush()
    return json.loads(proc.stdout.readline())


def records(folder):
    manifest = json.loads((HERE.parent / 'match/build/clips.json').read_text())
    for lift in LIFTS:
        for group in manifest[lift]:
            fit = folder / 'fit' / (group['id'] + '.npz')
            if not fit.exists():
                print('No local solution', group['id'], file=sys.stderr)
                continue
            with np.load(fit) as a:
                for i, view in enumerate(group['views']):
                    yield lift, view, a['cams'][i], a['both']


def real(proc, folder, record):
    lift, view, camera, both = record
    path = next(p for p in (folder / 'clips').glob(view['clip'] + '.*') if p.suffix in ('.mp4', '.webm'))
    source = folder / 'pose' / (view['shot'].split('/')[0] + '.npz')
    t, xy, weights, aspect = load(source, view)
    with np.load(source) as tracks:
        start = float(t[0] - tracks["t"][0])
    parts, _ = halves(t, driver(xy, weights, lift, view), view)
    # Align the solved rep to each half-rep, including changes of tempo.
    phase = np.full(len(t), np.nan)
    for direction, idx, p in parts:
        phase[idx] = 10 * p if direction == 'out' else 21 - 10 * p
    uv = project(camera, both)[0]
    near = 'left' if np.sin(camera[0]) > 0 else 'right'
    if view.get('mirror'):
        uv = uv[:, :, ::-1] * [-1, 1]
        near = 'right' if near == 'left' else 'left'
    scale = np.exp(camera[3] - camera[4])
    shin = (both[:, J['knee']] - both[:, J['ankle']]).mean(1)
    reference = float(np.degrees(np.arctan2(shin[:, 2], shin[:, 1])).max())
    video = cv2.VideoCapture(str(path), cv2.CAP_FFMPEG, [cv2.CAP_PROP_N_THREADS, 1])
    video.set(cv2.CAP_PROP_POS_MSEC, 1000 * max(0, t[0] - .3))
    rows = []
    try:
        while len(rows) < len(t):
            ok, image = video.read()
            if not ok:
                break
            now = video.get(cv2.CAP_PROP_POS_MSEC) / 1000
            i = len(rows)
            if now < t[i] - .001:
                continue
            if abs(now - t[i]) > .01:
                raise ValueError('lost sync', view['shot'], i, now - t[i])
            r = detect(proc, image, i)
            truth = {}
            if np.isfinite(phase[i]):
                pos = np.clip(phase[i], 0, 21)
                left, right = int(pos), min(21, int(pos) + 1)
                at = uv[left] + (uv[right] - uv[left]) * (pos - left)
                for name in NAMES:
                    for side, point in zip(('left', 'right'), at[J[name.lower()]]):
                        truth[side + name] = [.5 + point[0] / aspect, .5 - point[1]]
            rows.append(dict(t=now-t[0], truth=truth, **r))
    finally:
        video.release()
    if len(rows) != len(t):
        raise ValueError('short read', view['shot'], len(rows), len(t))
    return dict(near=near, start=start, scale=scale, aspectRatio=aspect, frames=rows, exercise=LIFTS[lift],
                yaw=float(np.degrees(camera[0])), reference=reference, fps=10)


def main():
    folder, out = map(Path, sys.argv[1:3])
    out = out.resolve()
    if out.is_relative_to(HERE.parents[2]):
        raise ValueError('Choose private storage outside the checkout')
    with subprocess.Popen([out / 'vision'], stdin=subprocess.PIPE, stdout=subprocess.PIPE) as proc:
        for rec in records(folder):
            lift, view, *_ = rec
            if LIFTS[lift] not in sys.argv[3:]:
                continue
            row = real(proc, folder, rec)
            (out / (view['shot'] + '.json')).write_text(json.dumps(row, allow_nan=False))
            print(view['shot'], len(row['frames']), sum(bool(f['joints']) for f in row['frames']), flush=True)
    if proc.returncode:
        raise RuntimeError('Detector failed')


if __name__ == '__main__':
    main()
