"""Zero-noise floor for the knee-raise idea: real joints (COMFI 'Lower'), seen from exactly side on, a circle through the knee on each forward leg lift.
Run beside comfi/ (see VIEWS.md)."""
import sys, glob, re
from pathlib import Path
import numpy as np
B = str(Path(__file__).resolve().parents[1])
sys.path.insert(0, B)
from real import mocap
d = Path('comfi')


def lifts(j):
    left = (j['leftHip'] - j['rightHip'])*[1, 1, 0]; left /= np.linalg.norm(left, axis=1, keepdims=True); f = np.cross(left, [0, 0, 1.])
    for s in ('left', 'right'):
        v, w = j[s + 'Knee'] - j[s + 'Hip'], j[s + 'Ankle'] - j[s + 'Knee']; n = np.linalg.norm(v, axis=1)
        fl = np.degrees(np.arctan2((v*f).sum(1), -v[:, 2])); ab = np.degrees(np.arcsin((v*left).sum(1)/n))
        kn = np.degrees(np.arccos(np.clip((v*w).sum(1)/n/np.linalg.norm(w, axis=1), -1, 1)))
        hi = np.where(fl > 35)[0]
        if not len(hi): continue
        for g in np.split(hi, np.where(np.diff(hi) > 5)[0] + 1):
            top = g[np.nanargmax(fl[g])]; a = b = top
            while a > 0 and fl[a] > 5 and top - a < 200: a -= 1
            while b < len(fl) - 1 and fl[b] > 5 and b - top < 300: b += 1
            yield dict(side=s, a=a, top=top, b=b, peak=fl[top], ab=np.nanmax(abs(ab[a:b])), knee=kn[top], fl=fl, f=f)


def circle(x, y):
    c = np.linalg.lstsq(np.c_[2*x, 2*y, np.ones_like(x)], x*x + y*y, rcond=None)[0]
    return c[0], c[1], np.sqrt(c[2] + c[0]**2 + c[1]**2)


if __name__ == '__main__':
    rows = []
    for path in sorted(glob.glob('comfi/mocap*Lower__joint*')):
        p = re.search(r'__(\d{4})__', path).group(1); j = mocap(d, p, 'Lower'); st = {k: np.nanmedian(v[:40], 0) for k, v in j.items()}
        for L in lifts(j):
            s, up = L['side'], np.arange(L['a'], L['top'] + 1)
            if len(up) < 5 or L['peak'] < 45 or L['ab'] > 30: continue
            want = np.linspace(max(5, L['fl'][up].min()), L['peak'], 25); pick = np.array([up[np.nanargmin(abs(L['fl'][up] - w))] for w in want])
            f = np.nanmean(L['f'][pick], 0); f /= np.linalg.norm(f); K, H = j[s + 'Knee'][pick], j[s + 'Hip'][pick]
            T = np.nanmedian(np.linalg.norm(j[s + 'Hip'] - j[s + 'Knee'], axis=1))*100; x, y = K @ f*100, K[:, 2]*100
            _, cy, R = circle(x, y); own = circle(x - H @ f*100, y - H[:, 2]*100)[2]
            rows.append((L['peak'], H[-1, 2]*100 - H[0, 2]*100, R - T, cy - st[s + 'Hip'][2]*100, own - T, int(p)))
    r = np.array(rows); print(len(r), 'lifts of', len(set(r[:, 5])), 'people')
    for lo, hi in ((45, 60), (60, 75), (75, 90), (90, 125)):
        m = (r[:, 0] >= lo) & (r[:, 0] < hi)
        print(f'top of lift {lo}-{hi} deg, n{m.sum()}, cm mean/SD:', ' | '.join('%s %+.1f/%.1f' % (n, r[m, k].mean(), r[m, k].std()) for k, n in ((1, 'hip rose'), (2, 'radius minus thigh'), (3, 'hip height error'), (4, 'radius minus thigh with the marked hip followed'))))
