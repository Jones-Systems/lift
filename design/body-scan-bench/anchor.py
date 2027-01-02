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
    """Typed height, both readings, the averages and any checks, each with its stated error, as one least-squares problem.

    Unknowns: height excess, and how far each length is from the average for the TRUE height. `check` is (value, sd, weights on
    height and the two lengths, constant), or a list of those. With height_sd near zero and no check this is exactly today's blend.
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
    checks = [] if check is None else check if isinstance(check, list) else [check]
    drop = np.ones(shape, bool)                          # no check used
    for value, sd, (on_height, on_arm, on_leg), constant in checks:
        a = on_arm*G[..., 0, :] + on_leg*G[..., 1, :]
        a[..., 0] -= on_height
        new, Q, surprise = update(mu, P, a, sd, value - constant - on_height*typed - on_arm*mean[..., 0] - on_leg*mean[..., 1])
        odd = surprise > gate                            # a check this far from the scan is set aside
        mu, P, drop = np.where(odd[..., None], mu, new), np.where(odd[..., None, None], P, Q), drop & odd
    cm = mean + np.einsum('...ij,...j->...i', G, mu)
    sd = np.sqrt(np.einsum('...ij,...jk,...ik->...i', G, P, G))*WIDEN
    if checks:                                           # with every check set aside, today's answer stands
        old, half, _ = today(raw, typed, rounds)
        cm, sd = np.where(drop[..., None], old, cm), np.where(drop[..., None], half/Z80, sd)
    return cm, sd, drop & bool(checks)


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
    for name, key in (('inseam', 'crotchheight'), ('hip bone', 'iliocristaleheight'), ('trochanter', 'trochanterionheight'), ('sitting height', 'legsub')):
        rest = [k for k in NEAR['hip'] if k != key]
        hip = on_line(h, mark('trochanterionheight')) + np.mean([mark(k) - on_line(h, mark(k)) for k in rest], 0)
        leg = hip - mark('lateralmalleolusheight') + .3
        X = np.c_[h, leg, np.ones(len(h))]
        tape = cm('sittingheight') if key == 'legsub' else cm(key)
        c = np.linalg.lstsq(X*weight[:, None], tape*weight, rcond=None)[0]
        out[name] = (*c, float(np.std(tape - X @ c)))
    # Each person's own sitting height, and how far the leg moves when sitting height is taken out of the marks that set it.
    male = np.array([r['sex'] == 'male' for r in rows])
    off = np.array([np.where(male, *(np.polyval(np.polyfit(h[m], mark(k)[m], 1), h) for m in (male, ~male))) for k in NEAR['hip']])
    off = np.array([mark(k) for k in NEAR['hip']]) - off
    moved = np.delete(off, NEAR['hip'].index('legsub'), 0).mean(0) - off.mean(0)
    out['sat'] = {(r['sex'], r['subjectid']): (float(s), float(m)) for r, s, m in zip(rows, cm('sittingheight'), moved)}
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


def louder(d, factor, seed=4409):
    """The same readings with extra error the app does not know about, so that their total SD grows by this factor.

    The drawings carry no image noise, so real photos may read worse. The extra error is new in every draw.
    """
    sd = np.nanstd(d['raw']*d['h'][:, None] - d['truth'], 0)*np.sqrt(factor**2 - 1)
    return d | dict(raw=d['raw'] + np.random.default_rng(seed).normal(0, 1, (DRAWS, len(d['h']), 2))*sd/d['h'][:, None])


def own_reports(d, marks):
    """Each ANSUR person's own self-reported height, where they gave one: the one real pairing of report and proportions."""
    who = {k[0][0] + k[1]: v for k, v in marks['own'].items()}
    return np.array([who.get(p['person'], np.nan) for p in d['rows']])


def sweep(d, typed, counts, sds=(0, 1, 2, 3, 4, 5, 6, 8), shifts=(0, -2, -4)):
    """How badly can someone mark their own arm span before it stops helping? RMS change against today."""
    old = today(d['raw'], typed, d['rounds'])
    rows = []
    for shift in shifts:
        for sd in sds:
            mark = d['truth'][:, 0] + slips(np.random.default_rng(77), typed.shape, (shift, sd, 0))
            new = fuse(d['raw'], typed, d['rounds'], STATED['typed'], (mark, STATED['span'], np.array([0, 1, 0]), 0))
            row = next(r for r in compare(d, {'today': old[:2], 'mark': (new[0], Z80*new[1])}, counts) if (r['length'], r['name'], r['group']) == ('armSpan', 'mark', 'All'))
            rows.append((shift, sd, row['rms'], row['change'], row['lo'], row['hi'], row['cover'], 100*new[2].mean()))
    return rows


def hip_sweep(d, typed, counts, marks, sds=(.5, 1, 2, 3, 4)):
    """The most a floor-to-hip-bone tape could give, if its error were known. Half a centimetre is a trained measurer."""
    old, rows = today(d['raw'], typed, d['rounds']), []
    on_h, on_leg, plus, scatter = marks['hip bone']
    for sd in sds:
        rng = np.random.default_rng(78)
        tape = on_h*d['h'] + on_leg*d['truth'][:, 1] + plus + rng.normal(0, scatter, typed.shape) + rng.normal(0, sd, typed.shape)
        new = fuse(d['raw'], typed, d['rounds'], STATED['typed'], (tape, np.hypot(sd, scatter), np.array([on_h, 0, on_leg]), plus))
        found = {r['group']: r for r in compare(d, {'today': old[:2], 'tape': (new[0], Z80*new[1])}, counts) if (r['length'], r['name']) == ('hipToAnkle', 'tape')}
        rows.append((sd, found['All'], found['short leg'], found['long leg']))
    return rows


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
    c, e, v = today(raw, np.where(np.isfinite(both), both, 170), n)
    out['paper'] = np.where(np.isfinite(both)[..., None], c, np.nan), widened(e, v, both, sd)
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
    np.seterr(invalid='ignore', divide='ignore')         # a resample can miss a small group entirely
    cm0 = answers[base][0]
    for k, key in enumerate(IDS):
        e0 = cm0[..., k] - d['truth'][:, k]
        for name, (cm, half) in answers.items():
            e = cm[..., k] - d['truth'][:, k]
            ok = np.isfinite(e) & np.isfinite(e0)
            share = ok.mean(0)
            sq = [np.where(ok, x*x, 0).mean(0) for x in (e, e0)]
            hit = np.where(ok, np.abs(e) <= half[..., k], 0).mean(0)
            hit95 = np.where(ok, np.abs(e) <= half[..., k]*Z95/Z80, 0).mean(0)
            hit0 = np.where(ok, np.abs(e0) <= answers[base][1][..., k], 0).mean(0)
            for group, mask in masks.items():
                if share[mask].sum() < 1: continue
                W = counts*mask
                n = W @ share
                change = np.sqrt(W @ sq[0]/n) - np.sqrt(W @ sq[1]/n)
                lo, hi = np.nanpercentile(change[1:], [2.5, 97.5])
                x, good = e[:, mask], ok[:, mask]
                rows.append(dict(length=key, name=name, group=group, n=int((share[mask] > 0).sum()), bias=float(x[good].mean()), rms=float(np.sqrt(W[0] @ sq[0]/n[0])),
                    p90=float(np.percentile(np.abs(x[good]), 90)), cover=float(100*(W[0] @ hit)/n[0]), cover0=float(100*(W[0] @ hit0)/n[0]), cover95=float(100*(W[0] @ hit95)/n[0]),
                    half=float(half[:, mask][..., k][good].mean()), change=float(change[0]), lo=float(lo), hi=float(hi), none=float(1 - share[mask].mean())))
    return rows


def real_people(work, tmp):
    """COMFI adults with lengths from motion capture. Their arm reference is rescaled to the average, as in real.py."""
    import re, real
    data, folder = work/'data/comfi', work/'real'
    who = real.people(data)
    about = {p: (data/f'metadata__{p}.yaml').read_text() for p in who}
    height = {p: 100*float(re.search(r'height: (\S+)', about[p]).group(1)) for p in who}
    male = {p: re.search(r'gender: (\S+)', about[p]).group(1).lower().startswith('m') for p in who}
    leg = {p: real.chain({n: np.nanmedian(v, 0)*100 for n, v in real.mocap(data, p, 'Static').items()})['leg'] for p in who}
    arms = {}
    for job in map(json.loads, (folder/'jobs-0.jsonl').open()):
        if job['kind'] == 'arms': arms.setdefault(job['person'], []).append(real.chain(job['joints'])['arm']*100)
    arms = {p: np.median(v) for p, v in arms.items()}
    scale = np.mean([average(height[p])[0]/a for p, a in arms.items()])
    out = {}
    for kind in ('real-still', 'real-arms-out'):
        part = tmp/kind
        part.mkdir()
        (part/'seen-0.jsonl').write_bytes((work/kind/'seen-0.jsonl').read_bytes())
        rows = []
        for s in map(json.loads, (work/kind/'scans-0.jsonl').open()):
            p = s['scan']
            true = dict(hipToAnkle=leg[p]) | (dict(armSpan=arms[p]*scale) if kind == 'real-arms-out' else {})
            rows.append(s | dict(sex='male' if male[p] else 'female', truth=true))
        (part/'scans-0.jsonl').write_text(''.join(json.dumps(r) + '\n' for r in rows))
        out[kind] = columns(readings(part, tmp))
    return out


def table(title, head, body):
    print(f'\n### {title}\n\n| ' + ' | '.join(head) + ' |\n|' + '---|'*len(head))
    for line in body: print('| ' + ' | '.join(str(c) for c in line) + ' |')


def interval(r): return '—' if r is None else f"{r['change']:+.2f} [{r['lo']:+.2f}, {r['hi']:+.2f}]"


def report_heights(t):
    def line(name, m):
        e, w = t[m, 1], t[m, 2]/t[m, 2].sum()
        bias = w @ e
        return name, int(m.sum()), f'{bias:+.2f}', f'{np.sqrt(w @ (e - bias)**2):.2f}', f'{100*(w @ (abs(e) > 3)):.0f}%'
    h, _, _, man, age, bmi = t.T
    body = [line('All adults', age > 0), line('18–59', age < 60), line('60 and over', age >= 60)]
    for name, sex in (('Men', man == 1), ('Women', man == 0)):
        body += [line(f'{name}, 18–39', sex & (age < 40)), line(f'{name}, 40–59', sex & (age >= 40) & (age < 60)), line(f'{name}, 60 and over', sex & (age >= 60))]
    body += [line(f'BMI {a}', (bmi >= b) & (bmi < c)) for a, b, c in (('under 25', 0, 25), ('25–30', 25, 30), ('30–40', 30, 40), ('40 and over', 40, 999))]
    body += [line(f'Measured {a}', (h >= b) & (h < c)) for a, b, c in (('under 155 cm', 0, 155), ('155–165 cm', 155, 165), ('165–175 cm', 165, 175), ('175–185 cm', 175, 185), ('185 cm and over', 185, 999))]
    table('Self-reported minus measured height, NHANES', ['Adults', 'n', 'Bias', 'SD', 'Off by over 3 cm'], body)


def calibrate(cm, half, truth, person, share):
    """The multiple of a range that holds `share` of ordinary people, and what it holds on people left out of the fit."""
    miss = np.abs(cm - truth)
    ratio, ok = miss/half, np.isfinite(cm)
    fold = np.unique(person, return_inverse=True)[1] % 5
    held = np.full(ratio.shape, False)
    for f in range(5): held[:, fold == f] = ratio[:, fold == f] <= np.quantile(ratio[:, fold != f][ok[:, fold != f]], share)
    return np.quantile(ratio[ok], share), np.quantile(miss[ok], share), 100*held[ok].mean()


NAMES = {'range': 'Today, range widened for height error', 'typed less bias': 'Typed height less the usual overstatement', 'wall height': 'Height on a wall',
         'span': 'Arm span on a wall', 'span, linked leg': 'Arm span, also nudging the leg', 'span, wall height': 'Height and arm span on a wall',
         'hip bone': 'Floor to hip bone', 'inseam': 'Inseam', 'paper': 'Sheet of paper in the photo'}


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    for name in ('work', 'natural', 'nhanes'): parser.add_argument(name, type=Path)
    parser.add_argument('--real', type=Path)
    args = parser.parse_args()
    marks, t = landmarks(args.work/'data'), height_errors(args.nhanes)
    young = t[t[:, 4] < 60]
    bias = float(np.average(young[:, 1], weights=young[:, 2]))
    report_heights(t)
    print('\nTape against leg, development people (per cm of height, per cm of leg, plus, scatter):', {k: np.round(v, 3).tolist() for k, v in marks.items() if k not in ('own', 'sat')})
    sets, extra = {}, {}
    grid = args.work/'types-dev/primary'
    with TemporaryDirectory() as scratch:
        for name, folder in (('Ordinary', args.natural), ('Stress grid', grid)):
            one = []
            for stand in (None, 1, 2):
                tmp = Path(scratch)/f'{name}{stand}'
                tmp.mkdir()
                one.append(columns(readings(folder, tmp, stand)))
            sets[name] = one[0]
            # Noise that differs between stands is all that more stands can remove. What is left is the same every time.
            use = (one[0]['rounds'] == 2) & np.isfinite(one[0]['raw'] + one[1]['raw'] + one[2]['raw']).all(1)
            extra[name] = np.sqrt((((one[1]['raw'] - one[2]['raw'])*one[0]['h'][:, None])[use]**2).mean(0)/2)
        if args.real: sets |= {k: v for k, v in real_people(args.real, Path(scratch)).items()}
    bmi = {p['sex'][0] + p['id']: p['weight']/(p['stature']/100)**2 for p in survey(args.work/'data')}
    for p in sets['Ordinary']['rows']: p['bmi'] = bmi[p['person']]
    # The replay must be the app: compare with the estimates the bench saved, and the fusion without a check with today's blend.
    saved, g = json.loads((args.work/'types-dev/baseline-primary.json').read_text()), sets['Stress grid']
    cm, half, w = today(g['raw'], g['h'], g['rounds'])
    app = np.array([[saved[p['scan']]['used'].get(k, {}).get('cm', np.nan) for k in IDS] for p in g['rows']])
    assert np.nanmax(np.abs(cm - app)) < 1e-9 and (np.isfinite(cm) == np.isfinite(app)).all()
    assert np.nanmax(np.abs(fuse(g['raw'], g['h'], g['rounds'], 1e-6)[0] - cm)) < .05

    runs, body, more = {}, [], []
    for name, d in sets.items():
        counts = resample(d)
        err = donors(t, d['h'], d['sex'], np.random.default_rng(5))
        old = donors(t, d['h'], d['sex'], np.random.default_rng(5), (60, 99))
        exact = np.broadcast_to(d['h'], err.shape)
        cases = [('exact', exact), ('US adults 18–59', d['h'] + err), ('US adults 60 and over', d['h'] + old)]
        for case, typed in cases:
            answers = candidates(d, typed, 'central', marks, bias)
            runs[name, case, 'central'] = d, answers, compare(d, answers, counts)
        if name == 'Ordinary':
            own = own_reports(d, marks)
            k = np.isfinite(own)
            part = {c: v[k] for c, v in d.items() if c != 'rows'} | dict(rows=[p for p, q in zip(d['rows'], k) if q])
            answers = candidates(part, np.broadcast_to(part['h'] + own[k], (DRAWS, k.sum())), 'central', marks, bias)
            runs[name, 'their own report', 'central'] = part, answers, compare(part, answers, resample(part))
        for level in ('pessimistic', 'optimist'):
            answers = candidates(d, d['h'] + err, level, marks, bias)
            runs[name, 'US adults 18–59', level] = d, answers, compare(d, answers, counts)
        if name in extra:
            cm, _, w = today(d['raw'], d['h'] + err, d['rounds'])
            base = np.nanmean((cm - d['truth'])**2, (0, 1))
            more.append((name, *(f'{np.sqrt(b):.2f} → {np.sqrt(b - (np.nanmean(w, (0, 1))[i]**2)*extra[name][i]**2/2):.2f}' for i, b in enumerate(base))))
    pick = lambda key, length, name, group='All': next((r for r in runs[key][2] if (r['length'], r['name'], r['group']) == (length, name, group)), None)
    label = dict(armSpan='Arm span', hipToAnkle='Hip to ankle')

    for key in runs:
        if key[2] != 'central': continue
        for length in IDS:
            r, wide = pick(key, length, 'today'), pick(key, length, 'range')
            if r: body.append((key[0], label[length], key[1], r['n'], f"{r['bias']:+.2f}", f"{r['rms']:.2f}", f"{r['p90']:.2f}", f"{r['cover']:.0f}%", f"{wide['cover']:.0f}% / {wide['cover95']:.0f}%", f"±{r['half']:.1f} → ±{wide['half']:.1f}"))
    table('What the typed height does to today’s answer', ['People', 'Length', 'Typed height', 'n', 'Bias', 'RMS', '90th percentile', 'In range', 'In range, widened (80% / 95%)', 'Half width of the 80% range'], body)
    table('RMS with two stands, and with unlimited stands', ['People', 'Arm span', 'Hip to ankle'], more)

    for length in IDS:
        for name in sets:
            if not pick((name, 'exact', 'central'), length, 'today'): continue
            body = []
            for n, words in NAMES.items():
                if not pick((name, 'exact', 'central'), length, n): continue       # this check cannot be replayed on these people
                a, b, c, z = (pick((name, *k), length, n) for k in (('US adults 18–59', 'central'), ('US adults 18–59', 'pessimistic'), ('US adults 18–59', 'optimist'), ('exact', 'central')))
                worse = {lab: [r['group'] for r in runs[(name, *k)][2] if r['length'] == length and r['name'] == n and r['lo'] > 0]
                         for lab, k in (('', ('US adults 18–59', 'central')), ('pessimistic: ', ('US adults 18–59', 'pessimistic')))}
                body.append((words, interval(a), interval(b), interval(c) if n.startswith('span') else '', interval(z), f"{a['cover']:.0f} / {b['cover']:.0f}%", '; '.join(k + ', '.join(v) for k, v in worse.items() if v) or 'none'))
            table(f'{label[length]}, {name}: RMS change against today', ['Check', 'Done as published', 'Done badly', 'Done badly, long', 'If typed height was exact', 'In range', 'Groups clearly worse'], body)

    for length, groups_, which in (('armSpan', GRID[2], ('today', 'wall height', 'span', 'span, wall height')), ('hipToAnkle', GRID[3], ('today', 'wall height', 'span', 'hip bone', 'span, wall height'))):
        body = []
        for name in ('Ordinary', 'Stress grid'):
            for group in groups_:
                for n in which:
                    a, b = (pick((name, 'US adults 18–59', k), length, n, group) for k in ('central', 'pessimistic'))
                    body.append((name, group, a['n'], NAMES.get(n, 'Today'), f"{a['bias']:+.2f}", f"{a['rms']:.2f} / {b['rms']:.2f}", f"{a['p90']:.1f} / {b['p90']:.1f}", f"{a['cover']:.0f} / {b['cover']:.0f}%", interval(a) if n != 'today' else ''))
        table(f'{label[length]} by build (as published / done badly)', ['People', 'Build', 'n', 'With', 'Bias', 'RMS', '90th percentile', 'In range', 'RMS change'], body)

    body = []
    for length, i in (('armSpan', 0), ('hipToAnkle', 1)):
        for case, level in (('exact', 'central'), ('US adults 18–59', 'central'), ('US adults 18–59', 'pessimistic')):
            d, answers, _ = runs['Ordinary', case, level]
            g, stress, _ = runs['Stress grid', case, level]
            person = np.array([p['person'] for p in d['rows']])
            for n in ('today', 'range', 'wall height', 'span', 'hip bone'):
                if (n == 'hip bone') == (i == 0) and n in ('hip bone', 'span'): continue
                if level != 'central' and n in ('today', 'range'): continue
                cm, half = (x[..., i] for x in answers[n])
                fit = {s: calibrate(cm, half, d['truth'][:, i], person, s) for s in (.8, .95)}
                line = [label[length], case + (', check done badly' if level != 'central' else ''), NAMES.get(n, 'Today'), *(f'±{fit[s][1]:.1f} ({fit[s][2]:.0f}%)' for s in fit)]
                for dd, aa in ((d, answers), (g, stress)):
                    for group in (GRID[2] if i == 0 else GRID[3])[::2]:
                        m = groups(dd)[group]
                        ratio = (np.abs(aa[n][0][..., i] - dd['truth'][:, i])/aa[n][1][..., i])[:, m]
                        line.append(' / '.join(f'{100*(ratio[np.isfinite(ratio)] <= fit[s][0]).mean():.0f}' for s in fit))
                body.append(line)
    table('Ranges set on ordinary people, and what they hold on unusual builds (80% / 95%)', ['Length', 'Typed height', 'With', '80% range', '95% range', 'Ordinary, short', 'Ordinary, long', 'Grid, short', 'Grid, long'], body)

    body = []
    for case in ('exact', 'US adults 18–59'):
        d, answers, _ = runs['Ordinary', case, 'central']
        typed = d['h'] if case == 'exact' else d['h'] + donors(t, d['h'], d['sex'], np.random.default_rng(5))
        for i, length in enumerate(IDS):
            true = (d['truth'] - average(d['h']))[:, i]
            for n in ('today', 'range', 'wall height', 'span') if i == 0 else ('today', 'range', 'wall height', 'hip bone'):
                base = average(typed if n != 'wall height' else d['h'])[..., i]
                away, half = answers[n][0][..., i] - base, answers[n][1][..., i]
                ok = np.isfinite(away)
                right, speaks = np.sign(away) == np.sign(true), np.abs(away) > half
                body.append((label[length], case, NAMES.get(n, 'Today'), f'±{half[ok].mean():.1f}', f'±{Z80*SPREAD[i]:.1f}', f'{100*right[ok].mean():.0f}%', f'{100*speaks[ok].mean():.0f}%', f'{100*right[ok & speaks].mean():.0f}%'))
    table('Can the range say more than “about average for your height”?', ['Length', 'Typed height', 'With', 'Half width', 'Average alone', 'Right side of average', 'Range leaves the average out', 'Right when it does'], body)

    for length in IDS:
        body = []
        for name in ('Ordinary', 'Stress grid'):
            d = sets[name]
            typed = d['h'] + donors(t, d['h'], d['sex'], np.random.default_rng(5))
            for factor in (1, 1.25, 1.5):
                a, b, z = ({(r['name'], r['group']): r for r in compare(d, candidates(louder(d, factor), h, level, marks, bias), resample(d)) if r['length'] == length}
                           for h, level in ((typed, 'central'), (typed, 'pessimistic'), (np.broadcast_to(d['h'], typed.shape), 'central')))
                r, e, wide = a['today', 'All'], z['today', 'All'], a['range', 'All']
                line = [name, f'×{factor}', f"{e['rms']:.2f}, {e['cover']:.0f}%", f"{r['rms']:.2f}, {r['cover']:.0f}%", f"{wide['cover']:.0f}% / {wide['cover95']:.0f}%"]
                for n in ('wall height', 'span', 'span, wall height', 'hip bone'):
                    bad = [g for (m, g), q in (*a.items(), *b.items()) if m == n and q['lo'] > 0]
                    line.append(f"{interval(a[n, 'All'])} / {interval(b[n, 'All'])}" + (f"; worse: {', '.join(dict.fromkeys(bad))}" if bad else ''))
                body.append(line)
        table(f'{label[length]}: if real photos read worse than drawn ones', ['People', 'Reading error', 'Today, exact height: RMS, in range', 'Today, typed height: RMS, in range', 'Widened: 80% / 95%', *(NAMES[n] for n in ('wall height', 'span', 'span, wall height', 'hip bone'))], body)

    body = []
    for name in ('Ordinary', 'Stress grid'):
        d = sets[name]
        typed = d['h'] + donors(t, d['h'], d['sex'], np.random.default_rng(5))
        body += [(name, shift, sd, f'{rms:.2f}', f'{change:+.2f} [{lo:+.2f}, {hi:+.2f}]', f'{cover:.0f}%', f'{drop:.1f}%') for shift, sd, rms, change, lo, hi, cover, drop in sweep(d, typed, resample(d))]
    table('How badly can someone mark their arm span?', ['People', 'Bias of the mark', 'SD of the mark', 'RMS', 'Change against today', 'In range', 'Set aside'], body)

    body = []
    for name in ('Ordinary', 'Stress grid'):
        d = sets[name]
        for sd, *found in hip_sweep(d, d['h'] + donors(t, d['h'], d['sex'], np.random.default_rng(5)), resample(d), marks):
            body.append((name, sd, *(f"{r['rms']:.2f} ({interval(r)}), {r['cover']:.0f}%" for r in found)))
    table('The most a hip-bone tape could do for legs: RMS (change), in range', ['People', 'SD of the tape', 'All', 'Short leg', 'Long leg'], body)


if __name__ == '__main__': main()
