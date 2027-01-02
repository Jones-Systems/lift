"""Level-thigh method exactly as fixed before any result. usage: level_thigh.py <work> [nudge_cm]
Needs meta2/seen2 (front stands), meta3/seen3 (natural side photos), meta4/seen4 (grid side photos)."""
import sys, json, os, subprocess, glob
import numpy as np
W, HT = 1512, 2016
B = str(__import__('pathlib').Path(__file__).resolve().parents[1])
sys.path.insert(0, B)
from scans import rotation
D2 = np.pi/180
rd = lambda p: [json.loads(l) for l in open(p)]


def level(pt, f, pitch, roll):
    """Across and down per unit of distance from a level phone, as levelled() in bodyScan.ts."""
    up = np.array([-np.tan(roll*D2), 1, -np.tan(pitch*D2)]); up /= np.linalg.norm(up)
    ah = np.array([up[2]*up[0], up[2]*up[1], up[2]**2 - 1]); ah /= np.linalg.norm(ah)
    rt = np.array([ah[1]*up[2] - ah[2]*up[1], ah[2]*up[0] - ah[0]*up[2], ah[0]*up[1] - ah[1]*up[0]])
    ray = np.array([(pt[0] - W/2)/f, (HT/2 - pt[1])/f, -1]); z = ray @ ah
    return np.array([ray @ rt/z, -(ray @ up)/z])


def points(row):
    r = row.get('crop') if row.get('crop', {}).get('joints') else row.get('whole')
    if not r or 'joints' not in r: return None
    x, y, w, h = r['box']
    return {k: (x + a*w, y + b*h, c) for k, (a, b, c) in r['joints'].items()}


def sensors(cam, rng):
    """Tilt the phone would report (see scans.py), a quarter of a degree off."""
    d = rotation(cam['pitch'], cam['roll'], 0).T @ np.array([0, -1., 0])
    return np.degrees(np.arctan2(d[2], -d[1])) + rng.normal(0, .25), np.degrees(np.arctan2(d[0], -d[1])) + rng.normal(0, .25)


def phone_height(P, f, pr, H):
    """cm above the floor, from one front photo and the typed height only."""
    q = {k: level(P[k], f, *pr) for k in ('nose', 'leftAnkle', 'rightAnkle')}
    a = (q['leftAnkle'][1] + q['rightAnkle'][1])/2; n = q['nose'][1]; s = (a - n)/.87
    n, a = n*(1 - .095*s), a*(1 + .045*s)
    return .045*H + a*.87*H/(a - n)


def seen_leg(P, f, pr, H, near, camh, kneeup):
    n, o = ('left', 'right') if near == 'l' else ('right', 'left')
    foot = (o if kneeup else n) + 'Ankle'
    if any(k not in P for k in (n + 'Hip', n + 'Knee', n + 'Ankle', foot)): return None
    q = {k: level(v, f, *pr) for k, v in P.items()}
    far = (camh - .045*H)/q[foot][1]; s = far - .10*H if kneeup else far
    d = lambda a, b: np.linalg.norm(q[a] - q[b])
    return [s*d(n + 'Hip', n + 'Knee'), s*d(n + 'Knee', n + 'Ankle'), far]


def app(e):
    if 'hipToAnkle' not in e.get('lengths', {}): return dict(raw=np.nan, app=np.nan, lo=np.nan, hi=np.nan)
    u = e['used']['hipToAnkle']
    return dict(raw=e['lengths']['hipToAnkle']['cm'], app=u['cm'], lo=u['low'], hi=u['high'])


def natural_front(tmp='nf'):
    """Today's app on the two front stands from draw_turned.py, through the bench's own estimate.mjs."""
    os.makedirs(tmp, exist_ok=True); rng = np.random.default_rng(11); M = {}; S = {r['id']: r for r in rd('seen2.jsonl')}
    for m in rd('meta2.jsonl'):
        if m['view'] in ('front0', 'front1'): m['pr'] = sensors(m, rng); M.setdefault(m['n'], []).append(m)
    with open(tmp + '/scans-0.jsonl', 'w') as o:
        for n, v in M.items():
            o.write(json.dumps(dict(scan=str(n), heightCm=v[0]['height'], photos=[dict(id=m['id'], view='front', pitch=m['pr'][0], roll=m['pr'][1], f=m['f'], stand=i + 1) for i, m in enumerate(v)])) + '\n')
    with open(tmp + '/seen-0.jsonl', 'w') as o:
        for v in M.values():
            for m in v: o.write(json.dumps(S[m['id']]) + '\n')
    subprocess.run(['node', '--no-warnings', B + '/estimate.mjs', tmp, tmp + '/est.jsonl', '--rescue'], check=True)
    return M, S, {r['scan']: r for r in rd(tmp + '/est.jsonl')}


def gather(work, nudge=0., seed=7):
    rng = np.random.default_rng(seed); out = []; ok = {'nose', 'leftAnkle', 'rightAnkle'}
    M, S, E = natural_front(); S3 = {r['id']: r for r in rd('seen3.jsonl')}; side = {}
    for m in rd('meta3.jsonl'): side.setdefault(m['n'], {})[m['pose']] = m
    for n, v in M.items():
        L = side[n]['sit']; H = v[0]['height']
        row = dict(set='natural', id=n, H=H, sex=L['sex'], bmi=L['bmi'], leg=L['thigh'] + L['shin'], T=L['thigh'], S=L['shin'], **app(E.get(str(n), {})))
        h = [phone_height(P, m['f'], m['pr'], H) for m in v for P in [points(S[m['id']])] if P and P.keys() >= ok]
        row['camh'] = np.mean(h) - 100*L['camh'] if h else np.nan
        for pose, m in side[n].items():
            P = points(S3.get(m['id'], {})); row[pose] = seen_leg(P, m['f'], sensors(m, rng), H, m['near'], np.mean(h) + rng.normal(0, nudge), pose.startswith('up')) if P and h else None
        out.append(row)
    if os.path.exists('seen4.jsonl'):
        G = work + '/work/types-dev/'; base = json.load(open(G + 'baseline-primary.json')); S4 = {r['id']: r for r in rd('seen4.jsonl')}; g = {}
        sc = {s['scan']: s for f in glob.glob(G + 'primary/scans-*.jsonl') for s in rd(f)}; fs = {s['id']: s for f in glob.glob(G + 'primary/seen-*.jsonl') for s in rd(f)}
        for m in rd('meta4.jsonl'): g.setdefault((m['scene'], m['j']), {})[m['pose']] = m
        for k, v in g.items():
            s = f'{k[0]:03d}-{k[1]}-control'; L = v['sit']; H = L['height']
            row = dict(set='grid', id=s, H=H, sex=L['sex'], bmi=L['bmi'], leg=L['thigh'] + L['shin'], T=L['thigh'], S=L['shin'], cell=L['cell'], **app(base[s]))
            h = [phone_height(P, p['f'], (p['pitch'], p['roll']), H) for p in sc[s]['photos'] for P in [points(fs.get(p['id'], {}))] if P and P.keys() >= ok]
            row['camh'] = np.mean(h) - 90
            for pose, m in v.items():
                P = points(S4.get(m['id'], {})); row[pose] = seen_leg(P, m['f'], sensors(m, rng), H, m['near'], np.mean(h) + rng.normal(0, nudge), False) if P else None
            out.append(row)
    return out


rms = lambda e: float(np.sqrt(np.mean(np.square(e))))


def design(rows, pose):
    H = np.array([r['H'] for r in rows]); M = .4705*H + 1.13; X = [np.array([r['raw'] for r in rows]) - M, (H - 172)/10, np.ones(len(rows))]
    if pose: X.insert(1, np.array([sum(r[pose][:2]) for r in rows]) - .47*H)
    return np.stack(X, 1), np.array([r['leg'] for r in rows]) - M, M


def folds(rows, pose, seed=0):
    """Out-of-fold estimates and ranges on the natural mix, and the full fit for everybody else."""
    X, y, M = design(rows, pose); f = np.random.default_rng(seed).permutation(len(rows)) % 5; p = np.zeros(len(rows)); w = np.zeros(len(rows))
    fit = lambda X, y: (lambda b: (b, np.sqrt(np.sum((y - X @ b)**2)/(len(y) - X.shape[1]))))(np.linalg.lstsq(X, y, rcond=None)[0])
    for k in range(5): b, s = fit(X[f != k], y[f != k]); p[f == k], w[f == k] = X[f == k] @ b, 1.28*s
    return p + M, w, fit(X, y)


def compare(a, b, n=5000):
    """RMS change a minus b with a paired 95% interval over people."""
    i = np.random.default_rng(4).integers(len(a), size=(n, len(a))); d = np.sqrt((a[i]**2).mean(1)) - np.sqrt((b[i]**2).mean(1))
    return '%+.2f [%+.2f, %+.2f]' % (rms(a) - rms(b), *np.percentile(d, [2.5, 97.5]))


def main(work, nudge):
    rows = gather(work, nudge); nat = [r for r in rows if r['set'] == 'natural']; grid = [r for r in rows if r['set'] == 'grid']
    print('phone height above floor, error cm: natural %+.1f / %.1f' % (np.nanmean([r['camh'] for r in nat]), np.nanstd([r['camh'] for r in nat])))
    for pose in ('sit', 'sitpoor', 'up', 'uppoor'):
        A = [r for r in nat if r.get(pose) and np.isfinite(r['raw'])]
        if len(A) < 20: continue
        t = np.array([r[pose] for r in A]); T, S, H = (np.array([r[k] for r in A]) for k in 'TSH')
        sl = [np.linalg.lstsq(np.c_[z, H, np.ones(len(A))], q, rcond=None)[0][0] for z, q in ((T, t[:, 0]), (S, t[:, 1]), (T + S, t[:, 0] + t[:, 1]))]
        print(f'\n== {pose}: natural {len(A)}/{len(nat)} usable | seen per true cm at fixed height: thigh %.2f shin %.2f leg %.2f' % tuple(sl), '| seen leg minus true %+.1f / %.1f' % ((t[:, 0] + t[:, 1] - T - S).mean(), (t[:, 0] + t[:, 1] - T - S).std()))
        true = np.array([r['leg'] for r in A]); now = np.array([r['app'] for r in A]) - true; p, w, (b, s) = folds(A, pose); q, v, (c, z) = folds(A, None)
        e, g = p - true, q - true; seeds = [rms(folds(A, pose, k)[0] - true) - rms(folds(A, None, k)[0] - true) for k in range(20)]
        print('natural: today %.2f, front re-tuned %.2f, with photo %.2f | vs today %s | vs re-tuned %s (20 fold splits mean %+.2f) | bias %+.2f p90 %.2f range %.0f%% (today %.0f%%)' % (rms(now), rms(g), rms(e), compare(e, now), compare(e, g), np.mean(seeds), e.mean(), np.percentile(abs(e), 90), 100*np.mean(abs(e) <= w), 100*np.mean([r['lo'] <= r['leg'] <= r['hi'] for r in A])), '| weights', b.round(2))
        dv = true - .4705*H - 1.13; bm = np.array([r['bmi'] for r in A]); man = np.array([r['sex'] == 'male' for r in A])
        groups = dict(women=~man, men=man, H165=H < 165, mid=(H >= 165) & (H < 178), H178=H >= 178, shortleg=dv < -1.5, midleg=abs(dv) <= 1.5, longleg=dv > 1.5, bmi25=bm < 25, bmi25_30=(bm >= 25) & (bm < 30), bmi30=bm >= 30)
        print('   ' + ' | '.join(f'{k} n{m.sum()} {compare(e[m], now[m])}' for k, m in groups.items() if m.sum() >= 5))
        C = [r for r in grid if r.get(pose) and np.isfinite(r['raw'])]
        if not C: continue
        X, y, M = design(C, pose); X0 = design(C, None)[0]; true = y + M; now = np.array([r['app'] for r in C]) - true; e = X @ b - y; g = X0 @ c - y; ce = np.array([r['cell'] for r in C])
        t = np.array([r[pose] for r in C]); sl = np.linalg.lstsq(np.c_[[r['T'] for r in C], [r['H'] for r in C], np.ones(len(C))], t[:, 0], rcond=None)[0][0]
        print('grid (natural fit, never tuned here) n%d: thigh slope %.2f | today %.2f, front re-tuned %.2f, with photo %.2f | vs today %s | vs re-tuned %s | bias %+.2f range %.0f%% (today %.0f%%)' % (len(C), sl, rms(now), rms(g), rms(e), compare(e, now), compare(e, g), e.mean(), 100*np.mean(abs(e) <= 1.28*s), 100*np.mean([r['lo'] <= r['leg'] <= r['hi'] for r in C])))
        names = (('women', 'men'), ('short', 'midheight', 'tall'), ('shortspan', 'midspan', 'longspan'), ('shortleg', 'midleg', 'longleg'), ('bmi18', 'bmi22', 'bmi30', 'bmi45'))
        print('   ' + ' | '.join(f'{n} n{(ce[:, i] == k).sum()} {compare(e[ce[:, i] == k], now[ce[:, i] == k])}' for i, q in enumerate(names) for k, n in enumerate(q)))


if __name__ == '__main__': main(sys.argv[1], float(sys.argv[2]) if len(sys.argv) > 2 else 0.)
