"""What one optional measurement by the person adds to a Body Scan, and how honest the ranges are without one. See ANCHOR.md.

usage: python3 -B anchor.py <work> <natural sets folder> <nhanes folder> [--real <real-work>]
Nothing here draws a photo or changes the app. Scan readings come from the app's own estimator, run once per visit; typed
height only multiplies them, so a wrong height is replayed exactly. Checks by tape are simulated from published errors.
"""
import argparse, json, subprocess, sys
from pathlib import Path
from tempfile import TemporaryDirectory
import numpy as np
from people import NEAR, on_line, survey
from scans import SETS, choose

HERE = Path(__file__).parent
IDS = ('armSpan', 'hipToAnkle')
LINE = np.array([[1.118, -15.55], [.4705, 1.13]])       # app averages: cm per cm of height, plus cm
SPREAD = np.array([4.83, 2.33])                         # SD of each length at one height
SHARE = np.array([[.030, .026, .025], [.012]*3])        # app's error of a reading, as a share of height, by stands
WIDEN = np.array([1, 1.2])
Z80, Z95 = 1.28, 1.96
DRAWS = 200


def average(height): return LINE[:, 0]*np.asarray(height)[..., None] + LINE[:, 1]


def readings(folder, tmp, stand=None):
    """Each visit's two raw readings per cm of typed height, its stands, and the metric height a perfect ruler would give."""
    source = (HERE/'../../apps/form/src/body/scan/bodyScan.ts').read_text()
    plain = source.replace('cm: Math.round(cm * 10) / 10', 'cm').replace('weakest, capture,\n    ratios', 'weakest, capture, seenHeight: straight && straight.noseToAnkle,\n    ratios')
    plain = plain.replace('status: \'estimated\', source, basis', 'seen: fronts.map(s => s.map((r: any) => r.seenHeight)), status: \'estimated\', source, basis')
    assert plain.count('seenHeight') == 2 and 'Math.round(cm' not in plain
    (tmp/'plain.ts').write_text(plain)
    if stand:                                            # the same visits with one stand hidden
        part = tmp/f'stand{stand}'
        part.mkdir()
        for path in Path(folder).glob('*.jsonl'):
            rows = [json.loads(x) for x in path.read_text().splitlines()]
            if path.name.startswith('scans'): rows = [s | dict(photos=[p for p in s['photos'] if p['stand'] == stand]) for s in rows]
            (part/path.name).write_text(''.join(json.dumps(x) + '\n' for x in rows))
        folder = part
    subprocess.run(['node', '--no-warnings', HERE/'estimate.mjs', folder, tmp/'out', '--source', tmp/'plain.ts', '--rescue'], check=True)
    found = {r['scan']: r for r in map(json.loads, (tmp/'out').read_text().splitlines())}
    people = []
    for name in sorted(Path(folder).glob('scans-*.jsonl')):
        for s in map(json.loads, name.read_text().splitlines()):
            r, h = found[s['scan']], s['heightCm']
            got = r.get('lengths', {})
            if 'truth' in s: truth = [s['truth'].get(k, np.nan) for k in IDS]
            else: truth = [s['spanCm'], s['lengths']['thigh'] + s['lengths']['shin']]
            away = [np.mean([p['depth'][k] for k in ('leftHip', 'rightHip')]) for p in s['photos'] if 'depth' in p]
            far = [np.mean([p['truth'][k][2] for k in ('leftHip', 'rightHip')]) for p in s['photos'] if 'truth' in p and len(p['truth']['leftHip']) > 2]
            people.append(dict(scan=s['scan'], person=s.get('person', s['scan']), scene=s.get('scene'), cell=s.get('cell'), sex=s['sex'], h=h,
                bmi=s.get('bmi'), truth=truth, rounds=got.get('rounds', 0), reason=r.get('reason'),
                raw=[got[k]['cm']/h if k in got else np.nan for k in IDS],
                ruler=np.mean([np.median(x) for x in r['seen']])*np.mean(far)*100 if 'seen' in r and far else np.nan))
    return people


def columns(people):
    out = {k: np.array([p[k] for p in people], float) for k in ('h', 'truth', 'raw', 'ruler', 'rounds')}
    return out | dict(sex=np.array([p['sex'] for p in people]), rows=people)


def today(raw, typed, rounds):
    """The app's answer for a typed height: value, half width of its 80% range, and the blend weight. Shapes end in the two lengths."""
    typed = np.asarray(typed)
    err = typed[..., None]*SHARE[:, np.clip(rounds.astype(int), 1, 3) - 1].T
    cm, mean = np.round(raw*typed[..., None], 1), average(typed)
    cm = np.where(np.abs(cm - mean) <= 4*np.hypot(SPREAD, err), cm, np.nan)
    err = np.round(err, 1)
    w = SPREAD**2/(SPREAD**2 + err**2)
    return mean + w*(cm - mean), Z80*err*np.sqrt(w)*WIDEN, w


def fuse(raw, typed, rounds, height_sd, check=None, rho=0., gate=3.):
    """Typed height, both readings, the averages and at most one check, each with its stated error, as one least-squares problem.

    Unknowns: height excess, and how far each length is from the average for the TRUE height. `check` is (value, sd, weights on
    height and the two lengths, constant). With height_sd near zero and no check this is exactly today's blend.
    """
    typed = np.asarray(typed)
    shape = np.broadcast_shapes(typed.shape, raw.shape[:-1])
    typed = np.broadcast_to(typed, shape)
    mean = average(typed)
    prior = np.zeros(shape + (3, 3))
    prior[..., 0, 0] = np.square(height_sd)
    prior[..., 1, 1], prior[..., 2, 2] = SPREAD**2
    prior[..., 1, 2] = prior[..., 2, 1] = rho*SPREAD.prod()
    err = np.round(typed[..., None]*SHARE[:, np.clip(rounds.astype(int), 1, 3) - 1].T, 1)
    G = np.zeros(shape + (2, 3))                         # a length = mean + G x
    G[..., 0, 0], G[..., 1, 0], G[..., 0, 1], G[..., 1, 2] = -LINE[0, 0], -LINE[1, 0], 1, 1
    def update(mu, P, a, sd, off):
        """One scalar observation `off` (observed minus predicted at x = 0) = a x + noise."""
        Pa = np.einsum('...ij,...j->...i', P, a)
        var = np.einsum('...i,...i->...', a, Pa) + np.square(sd)
        gap = off - np.einsum('...i,...i->...', a, mu)
        K = Pa/var[..., None]
        return mu + K*gap[..., None], P - K[..., None]*Pa[..., None, :], np.abs(gap)/np.sqrt(var)
    mu, P = np.zeros(shape + (3,)), prior
    for i in (0, 1):                                     # a taller typed height lengthens the reading too
        a = G[..., i, :].copy()
        a[..., 0] += mean[..., i]/typed
        mu, P, _ = update(mu, P, a, err[..., i], raw[..., i]*typed - mean[..., i])
    surprise = np.zeros(shape)
    if check is not None:
        value, sd, (on_height, on_arm, on_leg), constant = check
        a = on_arm*G[..., 0, :] + on_leg*G[..., 1, :]
        a[..., 0] -= on_height
        mu, P, surprise = update(mu, P, a, sd, value - constant - on_height*typed - on_arm*mean[..., 0] - on_leg*mean[..., 1])
    cm = mean + np.einsum('...ij,...j->...i', G, mu)
    sd = np.sqrt(np.einsum('...ij,...jk,...ik->...i', G, P, G))*WIDEN
    if check is not None:                                # a check this far from the scan is set aside and today's answer stands
        old, half, _ = today(raw, typed, rounds)
        drop = (surprise > gate)[..., None]
        cm, sd = np.where(drop, old, cm), np.where(drop, half/Z80, sd)
    return cm, sd, surprise > gate


def height_errors(folder):
    """Self-reported minus measured height of US adults, NHANES 2017–March 2020 and August 2021–August 2023."""
    import pandas as pd
    parts = []
    for demo, asked, body, weight in (('P_DEMO', 'P_WHQ', 'P_BMX', 'WTMECPRP'), ('DEMO_L', 'WHQ_L', 'BMX_L', 'WTMEC2YR')):
        d = [pd.read_sas(f'{folder}/{n}.xpt') for n in (demo, asked, body)]
        m = d[0].merge(d[1], on='SEQN').merge(d[2], on='SEQN')
        m = m[(m.RIDAGEYR >= 18) & (m.WHD010 < 100) & m.BMXHT.notna() & (m[weight] > 0)]
        parts.append(np.c_[m.BMXHT, m.WHD010*2.54 - m.BMXHT, m[weight]/m[weight].sum()*len(m), m.RIAGENDR == 1, m.RIDAGEYR, m.BMXBMI])
    return np.vstack(parts)


def donors(table, h, sex, rng, ages=(18, 59)):
    """DRAWS real reporting errors per person, from people of the same sex and nearly the same height."""
    use = table[(table[:, 4] >= ages[0]) & (table[:, 4] <= ages[1])]
    out = np.empty((DRAWS, len(h)))
    for i, (x, s) in enumerate(zip(h, sex)):
        pool = use[use[:, 3] == (s == 'male')]
        gap = abs(pool[:, 0] - x)
        pool = pool[gap <= max(4, np.sort(gap)[49])]
        out[:, i] = rng.choice(pool[:, 1], DRAWS, p=pool[:, 2]/pool[:, 2].sum())
    return out


def development(data):
    """People earlier development sets drew. Nobody else's measurements are read for a fit."""
    people = survey(data)
    return {(p['sex'], p['id']): p for n in SETS if n.startswith('dev') for p in choose(people, n)}


def landmarks(data):
    """How a floor-to-landmark tape relates to hip-to-ankle length, fitted on development people.

    The bench's leg length is itself an average of landmarks, so each landmark is left out of the leg it is compared with.
    """
    import csv
    dev, rows = development(data), []
    for sex in ('male', 'female'):
        with open(f'{data}/ansur-{sex}.csv', encoding='cp1252', newline='') as f:
            for row in csv.DictReader(f):
                row = {k.lower(): v for k, v in row.items()}
                if (sex, row['subjectid']) in dev: rows.append(row | dict(sex=sex))
    cm = lambda k: np.array([float(r[k]) for r in rows])/10
    h = cm('stature')
    mark = lambda k: h - cm('sittingheight') if k == 'legsub' else cm(k)
    weight = np.where(np.array([r['sex'] for r in rows]) == 'male', 1., 1.)
    out = {}
    for name, key in (('inseam', 'crotchheight'), ('hip bone', 'iliocristaleheight'), ('trochanter', 'trochanterionheight')):
        rest = [k for k in NEAR['hip'] if k != key]
        hip = on_line(h, mark('trochanterionheight')) + np.mean([mark(k) - on_line(h, mark(k)) for k in rest], 0)
        leg = hip - mark('lateralmalleolusheight') + .3
        X = np.c_[h, leg, np.ones(len(h))]
        c = np.linalg.lstsq(X*weight[:, None], cm(key)*weight, rcond=None)[0]
        out[name] = (*c, float(np.std(cm(key) - X @ c)))
    people = list(dev.values())
    r = np.array([[p['span'], p['thigh'] + p['shin']] for p in people]) - average([p['stature'] for p in people])
    out['span and leg correlation'] = float(np.corrcoef(r.T)[0, 1])
    own = {(r['sex'], r['subjectid']): float(r['heightin'])*2.54 - float(r['stature'])/10 for r in rows if r['heightin']}
    out['own'] = {k: v for k, v in own.items() if abs(v) < 20}
    return out


# Errors people make: centre, spread, share who blunder (then 10 cm more spread). Sources and reasons are in ANCHOR.md.
WALL_HEIGHT = dict(central=(.1, 1.1, 0), pessimistic=(1.4, 2., 0))
SPAN = dict(central=(0, 1.5, 0), pessimistic=(-2, 3., .05), optimist=(2, 3., .05))
HIP_BONE = dict(central=(0, 3., 0), pessimistic=(2, 4., .05))
INSEAM = dict(central=(2.8, 4., 0), pessimistic=(4.8, 6., .05))
PAPER = dict(central=(0, .02, 0), pessimistic=(0, .04, 0))
STATED = dict(typed=3.1, wall=2., span=2.5, hip=3.5, inseam=5., paper=.02)
RULER = (.871, .0111)                                   # metric nose-to-ankle as a share of height: its average and spread


def slips(rng, shape, error):
    centre, sd, share = error
    return centre + rng.normal(0, sd, shape) + (rng.random(shape) < share)*rng.normal(0, 10, shape)


def widened(half, w, typed, height_sd):
    """Today's range with the typed height's own error added. The estimate itself does not move."""
    slope = LINE[:, 0]*(1 - w) + w*average(typed)/typed[..., None]
    return np.hypot(half, Z80*slope*np.asarray(height_sd)[..., None])


def candidates(d, typed, level, marks, bias, seed=270102):
    """Every candidate on the same people and the same typed heights: {name: (cm, half width of the 80% range)}."""
    rng, h, raw, n = np.random.default_rng(seed), d['h'], d['raw'], d['rounds']
    shape, fixed = typed.shape, lambda x: (x[0], Z80*x[1])
    cm, half, w = today(raw, typed, n)
    out = {'today': (cm, half), 'range': (cm, widened(half, w, typed, STATED['typed']))}
    less = typed - bias
    c, b, v = today(raw, less, n)
    out['typed less bias'] = c, widened(b, v, less, 2.9)
    wall = h + slips(rng, shape, WALL_HEIGHT[level if level in WALL_HEIGHT else 'pessimistic'])
    c, b, v = today(raw, wall, n)
    out['wall height'] = c, widened(b, v, wall, STATED['wall'])
    span = d['truth'][:, 0] + slips(rng, shape, SPAN[level])
    one = np.array([0, 1, 0])
    out['span'] = fixed(fuse(raw, typed, n, STATED['typed'], (span, STATED['span'], one, 0)))
    out['span, linked leg'] = fixed(fuse(raw, typed, n, STATED['typed'], (span, STATED['span'], one, 0), rho=marks['span and leg correlation']))
    out['span, wall height'] = fixed(fuse(raw, wall, n, STATED['wall'], (span, STATED['span'], one, 0)))
    for name, key, errors, stated in (('hip bone', 'hip bone', HIP_BONE, STATED['hip']), ('inseam', 'inseam', INSEAM, STATED['inseam'])):
        on_h, on_leg, plus, scatter = marks[key]
        tape = on_h*h + on_leg*d['truth'][:, 1] + plus + rng.normal(0, scatter, shape) + slips(rng, shape, errors[level if level in errors else 'pessimistic'])
        out[name] = fixed(fuse(raw, typed, n, STATED['typed'], (tape, np.hypot(stated, scatter), np.array([on_h, 0, on_leg]), plus)))
    seen = d['ruler']/RULER[0]*(1 + slips(rng, shape, PAPER[level if level in PAPER else 'pessimistic']))
    a, b = STATED['typed']**-2, (np.hypot(STATED['paper'], RULER[1])*typed)**-2
    both, sd = (typed*a + seen*b)/(a + b), (a + b)**-.5
    both = np.where(np.isfinite(both), both, typed)
    c, e, v = today(raw, both, n)
    out['paper'] = c, widened(e, v, both, sd)
    return out


GRID = [('female', 'male'), ('140–155', '156–184', '185–205'), ('short span', 'middle span', 'long span'),
        ('short leg', 'middle leg', 'long leg'), ('BMI 18–21', 'BMI 22–29', 'BMI 30–39', 'BMI 45–49')]


def groups(d):
    """Names and masks. The grid has its own cells; ordinary people are cut at one app SD from the average for their height."""
    n = len(d['h'])
    out = {'All': np.ones(n, bool)}
    if d['rows'][0].get('cell'):
        cells = np.array([p['cell'] for p in d['rows']])
        return out | {name: cells[:, k] == i for k, names in enumerate(GRID) for i, name in enumerate(names)}
    off = (d['truth'] - average(d['h']))/SPREAD
    cut = lambda x, lo, hi, names: dict(zip(names, (x < lo, (x >= lo) & (x <= hi), x > hi)))
    out |= {s: d['sex'] == s for s in ('female', 'male')} | cut(d['h'], 160, 180, ('under 160', '160–180', 'over 180'))
    out |= cut(off[:, 0], -1, 1, GRID[2]) | cut(off[:, 1], -1, 1, GRID[3])
    if all(p.get('bmi') for p in d['rows']):
        out |= cut(np.array([p['bmi'] for p in d['rows']]), 25, 29.999, ('BMI under 25', 'BMI 25–30', 'BMI 30 and over'))
    return out


def resample(d, count=2000, seed=183794):
    """How often each person is drawn, keeping people who share a drawn room together."""
    key = [p['scene'] if p['scene'] is not None else p['person'] for p in d['rows']]
    _, index = np.unique(key, return_inverse=True)
    draws = np.random.default_rng(seed).multinomial(index.max() + 1, np.full(index.max() + 1, 1/(index.max() + 1)), size=count)
    return np.vstack([np.ones(len(key)), draws[:, index]])


def compare(d, answers, counts, base='today'):
    """Rows of numbers per length, candidate and group: bias, RMS, 90th-percentile miss, coverage, width, paired change."""
    masks, rows = groups(d), []
    cm0 = answers[base][0]
    for k, key in enumerate(IDS):
        e0 = cm0[..., k] - d['truth'][:, k]
        for name, (cm, half) in answers.items():
            e = cm[..., k] - d['truth'][:, k]
            ok = np.isfinite(e) & np.isfinite(e0)
            share = ok.mean(0)
            sq = [np.where(ok, x*x, 0).mean(0) for x in (e, e0)]
            hit = np.where(ok, np.abs(e) <= half[..., k], 0).mean(0)
            hit0 = np.where(ok, np.abs(e0) <= answers[base][1][..., k], 0).mean(0)
            for group, mask in masks.items():
                if share[mask].sum() < 1: continue
                W = counts*mask
                n = W @ share
                change = np.sqrt(W @ sq[0]/n) - np.sqrt(W @ sq[1]/n)
                lo, hi = np.nanpercentile(change[1:], [2.5, 97.5])
                x, good = e[:, mask], ok[:, mask]
                rows.append(dict(length=key, name=name, group=group, n=int((share[mask] > 0).sum()), bias=float(x[good].mean()), rms=float(np.sqrt(W[0] @ sq[0]/n[0])),
                    p90=float(np.percentile(np.abs(x[good]), 90)), cover=float(100*(W[0] @ hit)/n[0]), cover0=float(100*(W[0] @ hit0)/n[0]),
                    half=float(half[:, mask][..., k][good].mean()), change=float(change[0]), lo=float(lo), hi=float(hi), none=float(1 - share[mask].mean())))
    return rows
