"""Estimate the two error profiles in projected metres. Export aggregate coefficients only."""
from pathlib import Path
import json
import sys

import numpy as np

NAMES = ['Shoulder', 'Elbow', 'Wrist', 'Hip', 'Knee', 'Ankle']


def samples(clip, name):
    near = clip['near']
    sides = [near, 'left' if near == 'right' else 'right']
    points = [s + name for s in sides] if name in NAMES else [name, name]
    units = np.array([(-1 if near == 'left' else 1) * clip['aspectRatio'], 1]) / clip['scale']
    rows = []
    for f in clip['frames']:
        if not f['truth'] or not f['joints'] or points[0] not in f['truth']:
            continue
        true = np.array([f['truth'][p] for p in points])
        if not ((true >= 0) & (true <= 1)).all():
            continue
        got = [f['joints'].get(p, {}) for p in points]
        xy = np.array([[g.get('x', np.nan), g.get('y', np.nan)] for g in got])
        confidence = np.array([g.get('confidence', 0) for g in got])
        # Call a swap only if both landmarks switch and the separation is resolvable.
        swapped = np.linalg.norm((true[0] - true[1]) * units) > .035 and (
            np.linalg.norm((xy - true[::-1]) * units, axis=1) + .01 <
            np.linalg.norm((xy - true) * units, axis=1)).all()
        if swapped:
            xy, confidence = xy[::-1], confidence[::-1]
        error = (xy - true) * units
        rows.append((f['t'], error, confidence, swapped))
    return rows


def profile(clips, name, side):
    bias, shake, conf, runs, pairs, drops, switch, total = [], [], [], [], [], 0, 0, 0
    for clip in clips:
        data = samples(clip, name)
        if not data:
            continue
        t = np.array([d[0] for d in data])
        c = np.array([d[2][side] for d in data])
        bad = c == 0
        swapped = np.array([d[3] for d in data])
        total += len(c)
        drops += bad.sum()
        switch += swapped.sum()
        conf.extend(c[~bad])
        # Durations refer to observed runs, including the last sample interval.
        for event in [bad, swapped]:
            edges = np.flatnonzero(np.diff(np.r_[False, event, False]))
            if len(edges):
                runs.extend((edges[1::2] - edges[::2]) / clip['fps'])
        err = np.array([d[1][side] for d in data])
        if (~bad).sum() < 3:
            continue
        centre = np.nanmedian(err, axis=0)
        bias.append(centre)
        residual = err - centre
        shake.extend(residual[~bad])
        ok = ~bad[1:] & ~bad[:-1] & (np.diff(t) < 1.6 / clip['fps'])
        pairs.extend(zip(residual[:-1][ok], residual[1:][ok], np.diff(t)[ok]))
    # MAD keeps a second person entering a real shot from dominating every simulated clip.
    def sd(values):
        return 1.4826 * np.median(np.abs(values - np.median(values, axis=0)), axis=0)
    a, b, dt = zip(*pairs)
    cap = 3 * sd(np.array(shake))
    a, b = np.clip(a, -cap, cap), np.clip(b, -cap, cap)
    rho = np.sum(a*b) / np.sqrt(np.sum(a*a)*np.sum(b*b))
    tau = -np.median(dt) / np.log(np.clip(rho, .001, .999))
    return dict(n=total, offset=np.median(bias, axis=0), spread=sd(np.array(bias)), shake=sd(np.array(shake)),
                seconds=tau, confidence=np.percentile(conf, [10, 50, 90]), drop=drops/total,
                swap=switch/total, run=np.mean(runs) if runs else 0)


def worse(a, b):
    return {k: np.where(np.abs(a[k]) >= np.abs(b[k]), a[k], b[k]) if k == 'offset'
            else np.minimum(a[k], b[k]) if k == 'confidence' else np.maximum(a[k], b[k])
            for k in a if k != 'n'}


def small(row):
    return {k: np.round(v, 5).tolist() for k, v in row.items()}


def main(folder):
    profiles, outages, durations = {}, {}, {}
    for source, pattern in [('draw', 'draw-*.json'), ('clips', '??-*.json')]:
        clips = []
        for p in sorted(folder.glob(pattern)):
            clip = json.loads(p.read_text())
            kind = clip.get('exercise', p.stem.removeprefix('draw-').replace('-', '_'))
            kind = {'back_squat': 'squat', 'romanian_deadlift': 'rdl'}.get(kind, kind)
            lost = sum(not f['joints'] for f in clip['frames']) / len(clip['frames'])
            outages[kind] = max(outages.get(kind, 0), lost)
            edges = np.flatnonzero(np.diff(np.r_[False, [not f['joints'] for f in clip['frames']], False]))
            run = np.mean(edges[1::2] - edges[::2]) / clip['fps'] if len(edges) else 0
            durations[kind] = max(durations.get(kind, 0), run)
            if source == 'clips':
                with np.load(Path(sys.argv[2]) / 'pose' / (p.stem + '.npz')) as tracks:
                    times = tracks['t'] - tracks['t'][0]
                    nose = (tracks['p'][:, 0] + tracks['q'][:, 0]) / [2*tracks['w'], 2*tracks['h']]
                for f in clip['frames']:
                    truth = f['truth']
                    if not truth:
                        continue
                    for n, base in [('neck', 'Shoulder'), ('root', 'Hip')]:
                        truth[n] = np.mean([truth[s+base] for s in ('left','right')], axis=0)
                    truth['nose'] = nose[np.argmin(abs(times - f['t'] - clip['start']))]
            clips.append(clip)
        print(source, len(clips), sum(len(c['frames']) for c in clips), file=sys.stderr)
        profiles[source] = {s + n: profile(clips, n, i) for n in NAMES for i, s in enumerate(('near', 'far'))}
        profiles[source].update({n: profile(clips, n, 0) for n in ['root', 'neck', 'nose']})
        (folder / ('profile-' + source + '.json')).write_text(json.dumps({k: small(v) for k,v in profiles[source].items()}))
    result = {k: small(worse(v, profiles['clips'][k])) for k, v in profiles['draw'].items()}
    result["outages"] = small(outages)
    result["outageSeconds"] = small(durations)
    print("{\n" + ",\n".join('  "' + k + '": ' + json.dumps(v, allow_nan=False) for k,v in result.items()) + "\n}")


if __name__ == '__main__':
    main(Path(sys.argv[1]))
