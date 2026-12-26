"""Convert one locally held optical squat trial to side-on coordinates, without writing frames.

Local input from https://zenodo.org/records/18377667 (CC BY 4.0).
Keep dataset attribution with the local copy. Only aggregate scores leave the evaluator.
"""
from pathlib import Path
import json
import sys

import numpy as np


def unit(x):
    return x / np.maximum(1e-9, np.linalg.norm(x, axis=-1, keepdims=True))


def segments(path):
    with open(path, errors='replace') as f:
        head = [next(f) for _ in range(5)]
        rows = [line.rstrip('\r\n').split('\t') for line in f if line.strip()]
    names = [v.strip() for v in head[3].split('\t')[2:] if v.strip()]
    rate, _, _, _, units = head[2].split('\t')[:5]
    assert int(float(rate)) == 120 and units in ('m', 'mm')
    raw = np.full((len(rows), 3 * len(names)), np.nan)
    for i, row in enumerate(rows):
        for j, val in enumerate(row[2:2 + raw.shape[1]]):
            if val.strip():
                raw[i, j] = float(val)
    raw *= .001 if units == 'mm' else 1
    idx = np.arange(len(rows))
    missing = np.zeros(len(rows), bool)
    for name in 'LASI RASI LPSI RPSI LFHD RFHD LSHO RSHO LELB RELB LWRA LWRB RWRA RWRB LKNE RKNE LANK RANK LTOE RTOE LHEE RHEE'.split():
        for a in range(3):
            col = raw[:, 3 * names.index(name) + a]
            ok = np.flatnonzero(np.isfinite(col))
            if not len(ok):
                raise ValueError('missing marker ' + name)
            edges = np.flatnonzero(np.diff(np.r_[False, ~np.isfinite(col), False]))
            for left, right in zip(edges[::2], edges[1::2]):
                if right-left > 12:
                    missing[left:right] = True
            col[:] = np.interp(idx, ok, col[ok])
    m = dict(zip(names, raw.reshape(len(rows), -1, 3).transpose(1, 0, 2)))
    mid = lambda key: (m['L'+key] + m['R'+key]) / 2
    # Freeze the camera in the room. Recentring at each frame would erase sway.
    foot = mid('HEE')
    head = mid('FHD')
    delta = np.median(head-foot, axis=0)
    up = np.zeros(3)
    axis = np.argmax(abs(delta))
    up[axis] = np.sign(delta[axis])
    left = unit(np.median(m['LASI'] - m['RASI'], axis=0))
    left = unit(left - (left @ up) * up)
    forward = np.cross(left, up)
    if np.median((mid('TOE') - foot) @ forward) < 0:
        forward = -forward
    matrix = np.array([left, up, forward]).T
    origin = np.median(foot, axis=0)
    pelvis = mid('ASI') - mid('PSI')
    side = unit(m['LASI'] - m['RASI'])
    vertical = unit(np.cross(side, pelvis))
    vertical *= np.sign(np.median(vertical @ up))
    width = np.median(np.linalg.norm(m['LASI'] - m['RASI'], axis=1))
    length = np.median(np.linalg.norm(pelvis, axis=1))
    # Same pelvis centre convention as the body-fit marker study.
    hip = mid('ASI') - (.24*length+.0099)*unit(pelvis) - (.30*width+.0109)*vertical
    points = dict(root=hip, nose=head, neck=mid('SHO'))
    for key, s, sign in [('left','L',1), ('right','R',-1)]:
        points[key+'Hip'] = hip + sign * .37 * width * side
        points[key+'Wrist'] = (m[s+'WRA'] + m[s+'WRB']) / 2
        for k, tag in [('Shoulder','SHO'),('Elbow','ELB'),('Knee','KNE'),('Ankle','ANK')]:
            points[key+k] = m[s+tag]
    points = {k: (p-origin) @ matrix for k,p in points.items()}
    h = hip @ up
    smooth = np.convolve(np.pad(h,(12,11), mode='edge'), np.ones(24)/24, 'valid')
    high, low = np.percentile(smooth, [95,3])
    level = (high+low)/2
    edges = np.flatnonzero(np.diff(np.r_[False, smooth<level, False]))
    bottoms = [a + int(np.argmin(smooth[a:b])) for a,b in zip(edges[::2],edges[1::2]) if b-a>36]
    bounds = [0] + [a + int(np.argmax(smooth[a:b])) for a,b in zip(bottoms, bottoms[1:])] + [len(h)-1]
    shin = (mid('KNE')-mid('ANK')) @ matrix
    ankle = np.degrees(np.arctan2(shin[:,2],shin[:,1]))
    heel = (foot-origin) @ up
    flat = heel <= np.median(heel[smooth > high-.015]) + .01
    height = float(np.percentile((head-foot) @ up, 95)+.09)
    for a, b, _ in zip(bounds, bounds[1:], bottoms):
        if missing[a:b+1].any() or not flat[a:b+1].any() or min(smooth[a],smooth[b]) < level:
            yield {'excluded': True}
            continue
        yield dict(height=height, ankle=float(ankle[a:b+1][flat[a:b+1]].max()),
                   points={k:v[a:b+1:2].round(6).tolist() for k,v in points.items()})


if __name__ == '__main__':
    for rep in segments(Path(sys.argv[1])):
        print(json.dumps(rep, allow_nan=False, separators=(',',':')))
