"""Mark the joints of the athlete in every clip listed in clips.json, ten frames a second, with two pose models.

usage: track.py <scratch folder> [shot ...]   (shots already done are skipped)
Reads <scratch>/clips/<clip>.* and <scratch>/models/, writes <scratch>/pose/<shot>.npz: joints and scores of both models.
"""
import glob, json, os, sys
import cv2
import numpy as np
import onnxruntime as ort

THREADS, FPS = 4, 10
opts = ort.SessionOptions()
opts.intra_op_num_threads, opts.inter_op_num_threads = THREADS, 1
session = ort.InferenceSession
ort.InferenceSession = lambda path_or_bytes=None, *a, **k: session(path_or_bytes, sess_options=opts, providers=['CPUExecutionProvider'])
from rtmlib import RTMPose, YOLOX  # noqa: E402  (after the thread limit above)


def poses(models):
    return [RTMPose(f'{models}/{name}.onnx', (288, 384)) for name in ('rtmw-l-384', 'dw-ll_ucoco_384')]


def follow(boxes, last, width):
    """The box that overlaps the last one most; at the start, the largest near the middle."""
    def overlap(a, b):
        x, y = max(0, min(a[2], b[2]) - max(a[0], b[0])), max(0, min(a[3], b[3]) - max(a[1], b[1]))
        return x * y / ((a[2] - a[0]) * (a[3] - a[1]) + (b[2] - b[0]) * (b[3] - b[1]) - x * y + 1e-6)
    if len(boxes) == 0: return last
    if last is None: return max(boxes, key=lambda b: (b[2] - b[0]) * (b[3] - b[1]) * (1 - abs((b[0] + b[2]) / 2 / width - 0.5)))
    best = max(boxes, key=lambda b: overlap(b, last))
    return best if overlap(best, last) > 0.2 else last


def track(path, start, end, strip, find, models):
    clip = cv2.VideoCapture(path, cv2.CAP_FFMPEG, [cv2.CAP_PROP_N_THREADS, 1])
    clip.set(cv2.CAP_PROP_POS_MSEC, start * 1000)
    rows, box, due, n = [], None, start, 0
    while True:
        ok, frame = clip.read()
        t = clip.get(cv2.CAP_PROP_POS_MSEC) / 1000
        if not ok or t > end: break
        if t < due - 1e-3: continue
        due = max(due + 1 / FPS, t)
        h, w = frame.shape[:2]
        if strip:                                          # hide what stands beside the athlete
            frame[:, :int(strip[0] * w)] = 0
            frame[:, int(strip[1] * w):] = 0
        if n % 4 == 0 or box is None: box = follow(find(frame), box, w)
        n += 1
        if box is None: continue
        (p, s), (q, u) = (m(frame, [box]) for m in models)
        rows.append((t, box, p[0], s[0], q[0], u[0]))
    return dict(zip('t box p s q u'.split(), map(np.array, zip(*rows))), w=w, h=h)


if __name__ == '__main__':
    cv2.setNumThreads(1)
    scratch, wanted = sys.argv[1], sys.argv[2:]
    clips = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'clips.json')))
    shots = {}
    for view in (v for groups in clips.values() for g in groups for v in g['views']):
        s = shots.setdefault(view['shot'].split('/')[0], dict(view))
        s['from'], s['to'] = min(s['from'], view['from']), max(s['to'], view['to'])
    find, models = YOLOX(f'{scratch}/models/yolox_l.onnx', (640, 640), score_thr=0.4), poses(f'{scratch}/models')
    os.makedirs(f'{scratch}/pose', exist_ok=True)
    for shot, v in shots.items():
        out = f'{scratch}/pose/{shot}.npz'
        if (wanted and shot not in wanted) or os.path.exists(out): continue
        path = next(p for p in glob.glob(f"{scratch}/clips/{glob.escape(v['clip'])}.*") if p.endswith(('.mp4', '.webm')))
        np.savez_compressed(out, **track(path, v['from'], v['to'], v.get('strip'), find, models))
        print(shot, flush=True)
