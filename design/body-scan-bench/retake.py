"""Takes a second, brighter photo only when the first is missing a point, and decides whether that helps. See RETAKE.md.

  retake.py first <work> <new folder> <groups>             today's photos, for vision.swift; groups such as main,pale,hidden
  retake.py again <work> <folder read> <new folder>        a second try for each photo with a weak point, in up to four versions
  retake.py score <folder>...                              the tables and the decision, from scans-*.jsonl and seen-*.jsonl
`first` takes --set types-dev to use the stress grid's bodies, or --set types-held --open-held (coordinator only, after the freeze).
Vision's output goes in the folder as seen-0.jsonl.
"""
import argparse, json, warnings
from collections import defaultdict
from pathlib import Path
import numpy as np
from draw_arms import ArmCase
from draw_capture import ASKS, exposure_for, grain, skin_light
from draw_types import jsonl
from people import group, survey
from scans import SETS, SKIN, Wardrobe, scan
from score import rows, truth
from score_capture import estimates, groups, outcome, paired, weak_points
from type_grid import SETS_TYPES, StressFactory, available, grid

warnings.filterwarnings('ignore', 'All-NaN')  # a group with no readings at all
SEED = 270114
# Chance of black, dark brown, light brown, blond and grey hair at each skin tone. An assumption; the bench drew them evenly before.
HAIR = {1: (.05, .25, .35, .20, .15), 3: (.20, .45, .20, .05, .10), 5: (.65, .25, 0, 0, .10), 6: (.80, .10, 0, 0, .10)}
HAIR |= {2: HAIR[1], 4: HAIR[3], 7: HAIR[6]}
GROUPS = dict(main=(0, 200), pale=(200, 240), hidden=(200, 220), lighthair=(240, 265), more=(265, 305))
# The second try: how much of the meter's brightening the phone manages, and how many stops too far it goes.
TRIES = dict(full=(1, 0), half=(.5, 0), over=(1, 1), again=(0, 0))
WANTED = dict(main=TRIES, more=TRIES, pale=TRIES, hidden=('full', 'over'), lighthair=('full', 'half'))


def newcomers(data):
    """Development people no set or report has drawn, one woman to two men. The sealed half of the stress split is left out whole."""
    key = lambda p: (p['sex'], p['id'])
    used = {key(row) for *_, row in grid(data, 'types-dev')}
    rng, pools = np.random.default_rng(SEED), {}
    for sex, people in available(data, 'types-dev').items():
        pools[sex] = sorted((p for p in people if group(p) == 'dev' and key(p) not in used), key=key)
        rng.shuffle(pools[sex])
        pools[sex].sort(key=lambda p: p['stature'] > 155)  # short people first, so that the main group has them
    take = {sex: iter(people) for sex, people in pools.items()}
    return [next(take['male' if i % 3 else 'female']) for i in range(305)]


def cast(data, which, name):
    """Yields index, body, skin tone, hair and scene for one group."""
    low, high = GROUPS[name]
    bodies = [(row, None) for row in newcomers(data)] if which == 'new' else [(row, scene) for scene, _, _, row in grid(data, which)]
    tones = np.repeat([5, 6, 7], [20, 60, 120])
    np.random.default_rng([SEED, 1]).shuffle(tones)
    for i in range(low, min(high, len(bodies))):
        row, scene = bodies[i]
        tone = int(tones[i]) if name == 'main' else i % 4 + 1 if name in ('pale', 'hidden') else 7 if i % 3 else 6
        look = np.random.default_rng([SEED, i, 2])
        hair = int(look.integers(2, 5) if name == 'lighthair' else look.choice(5, p=HAIR[tone]))
        yield i, row, tone, hair, scene


class Screened(ArmCase):
    case = 'hidden'


class Studio:
    def __init__(self, work, out, which):
        self.data, self.out, self.which = work/'data', out, which
        self.factory = (Screened if which == 'new' else StressFactory)(self.data)
        self.wardrobe = Wardrobe(self.factory)
        out.mkdir(parents=True)
        self.factory.model.faces.astype('<u4').tofile(out/'faces.bin')

    def stand(self, name, i, row, tone, hair, scene, k, tries):
        """One stand: today's photo when `tries` is empty, otherwise a later moment of the same stand in each version asked for."""
        person = self.factory.person(row, np.random.default_rng([SEED, i, 3]))
        options = dict(SETS['dev-rounds'], shots=2 if tries else 1, wear=dict(skin=tone - 1, hair=hair))
        made, info = scan(self.factory, self.wardrobe, person, f'{name}{i:03d}s{k + 1}', options, np.random.default_rng([SEED, i, 0]),
                          np.random.default_rng([SEED, i, 1, k]), str(self.out))
        first, (job, photo) = made[0][0], made[-1]
        if name == 'hidden':
            self.factory.side = 'lr'[i % 2]
            self.factory.alter_mesh_or_room(job, photo, job['camera']['pose'][14])
        skin, light = SKIN[tone - 1], job['light']
        meter = exposure_for(skin, job, ASKS['metered']['meter'], i*2 + k)
        noise, blur, ev = grain(ASKS['noisy']['shot'], skin_light(skin, job)), light['blur'], light['ev']
        mesh, jobs, photos = Path(job['mesh']).read_bytes(), [], []
        for old in {first['mesh'], job['mesh']}: Path(old).unlink()
        for attempt in tries or ['today']:
            share, extra = TRIES.get(attempt, (0, 0))
            boost, label = meter*share + extra, f'{name}{i:03d}s{k + 1}-{attempt}'
            (self.out/f'{label}.mesh').write_bytes(mesh)
            seed = 5000 + i*20 + k*10 + (1 + list(TRIES).index(attempt) if tries else 0)
            jobs.append(dict(job, id=label, mesh=f'{label}.mesh', faces='faces.bin', skipMirror=True,
                             light=dict(light, seed=seed, ev=ev + boost, grain=noise*2**boost, blur=float(np.hypot(blur, .26*2**boost)))))
            photos.append(dict(photo, id=label, stand=k + 1, attempt=attempt, extraEV=boost))
        about = {key: info[key] for key in ('sex', 'heightCm', 'spanCm', 'lengths', 'wear')}
        bmi = row.get('bmi') or row['weight']/(row['stature']/100)**2
        return jobs, [dict(about, scan=p['id'], person=f'{name}{i:03d}', group=name, set=self.which, tone=tone, bmi=bmi, scene=scene, photos=[p]) for p in photos]


def draw(studio, todo):
    """`todo` maps a group to its stands: {(i, k): versions}."""
    jobs, scans = [], []
    for name, stands in todo.items():
        for i, *body in cast(studio.data, studio.which, name):
            for k in range(2):
                if (i, k) not in stands: continue
                a, b = studio.stand(name, i, *body, k, stands[i, k])
                jobs += a; scans += b
    jsonl(studio.out/'jobs.jsonl', jobs)
    jsonl(studio.out/'scans-0.jsonl', scans)
    print(len(jobs), 'photos')


def load(folders):
    photos, seen = [], {}
    for folder in folders:
        photos += rows(folder, 'scans-')
        seen.update({r['id']: r for r in rows(folder, 'seen-')})
    missing = [s['scan'] for s in photos if s['scan'] not in seen]
    if missing: raise SystemExit(f'{len(missing)} photos have no reading, such as {missing[0]}')
    return photos, seen


def main_first(args):
    if args.set == 'types-held' and not args.open_held: raise SystemExit('types-held is sealed. Coordinator only, after the freeze: --open-held')
    if args.set != 'new' and {'hidden', 'lighthair', 'more'} & set(args.groups.split(',')): raise SystemExit('The stress sets support main and pale only')
    studio, todo = Studio(args.work, args.out, args.set), {}
    for name in args.groups.split(','):
        low, high = GROUPS[name]
        todo[name] = {(i, k): () for i in range(low, min(high, low + args.people)) for k in range(1 if name == 'hidden' else 2)}
    draw(studio, todo)


def main_again(args):
    photos, seen = load([args.read])
    todo = defaultdict(dict)
    for s in photos:
        if s['photos'][0]['attempt'] == 'today' and weak_points(s['photos'][0], seen):
            if args.groups and s['group'] not in args.groups.split(','): continue
            wanted = args.tries.split(',') if args.tries else WANTED[s['group']]
            todo[s['group']][int(s['person'][-3:]), s['photos'][0]['stand'] - 1] = tuple(wanted)
    draw(Studio(args.work, args.out, photos[0]['set']), todo)


def scored(photos, seen):
    """Each person's visit today and with each kind of second try."""
    first, later = defaultdict(list), {}
    for s in photos:
        p = s['photos'][0]
        if p['attempt'] == 'today': first[s['person']].append(s)
        else: later[s['person'], p['stand'], p['attempt']] = p
    visits, tried = {}, {(s['group'], s['photos'][0]['attempt']) for s in photos}
    for person, stands in first.items():
        stands.sort(key=lambda s: s['photos'][0]['stand'])
        weak = [bool(weak_points(s['photos'][0], seen)) for s in stands]
        for attempt in ('today', *(a for a in WANTED[stands[0]['group']] if (stands[0]['group'], a) in tried)):
            shown = []
            for s, bad in zip(stands, weak):
                p = s['photos'][0]
                # A missing second try is an error, not a success.
                shown.append(later[person, p['stand'], attempt] if bad and attempt != 'today' else p)
            visits[attempt, person] = dict(stands[0], scan=f'{attempt}|{person}', photos=shown, weak=sum(weak))
    results = estimates(visits, seen)
    return visits, {key: outcome(v, results[key]) for key, v in visits.items()}


def members(v):
    yield from (g for g in groups(v) if g != 'tones 5–7')
    yield ('black or dark', 'black or dark', 'light', 'light', 'grey')[v['wear']['hair']] + ' hair'


def ratio(new, saved, rest, draws=4000):
    """RMS of rescued readings over RMS of visits measured both times, with a 95% interval."""
    a, b = new[saved]**2, new[rest]**2
    if len(a) < 2 or len(b) < 2: return None
    rng = np.random.default_rng(183795)
    many = np.sqrt(a[rng.integers(len(a), size=(draws, len(a)))].mean(1)/b[rng.integers(len(b), size=(draws, len(b)))].mean(1))
    return float(np.sqrt(a.mean()/b.mean())), *map(float, np.percentile(many, [2.5, 97.5]))


def interval(text): return [float(x) for x in text[text.index('[') + 1:text.index(']')].split(',')]


def compare(visits, out, people, attempt, stress):
    """Prints one table and returns what the rule needs."""
    old, new = (np.array([out[a, p] for p in people]) for a in ('today', attempt))
    block = np.array([str(visits['today', p]['scene'] if stress else p) for p in people])
    none = np.isnan(old[:, 0]), np.isnan(new[:, 0])
    facts = dict(none=(int(none[0].sum()), int(none[1].sum())), change=interval(paired(new[:, 0], old[:, 0], block)[1]), lost=0, worse=[], ratio={}, cover={}, fall={})
    sets = defaultdict(list)
    for n, p in enumerate(people):
        for g in members(visits['today', p]): sets[g].append(n)
    print(f'\n### {attempt}: {len(people)} people, no arm reading {facts["none"][0]} → {facts["none"][1]}\n')
    print('| Group | People | Length | No result | Change, points | Today: bias / RMS / p90 | After: bias / RMS / p90 | RMS change | In range % |\n|---|---:|---|---|---|---|---|---|---|')
    for key, label in ((0, 'Arm'), (2, 'Leg')):
        a, b = old[:, key], new[:, key]
        saved, rest = np.isnan(a) & np.isfinite(b), np.isfinite(a) & np.isfinite(b)
        facts['lost'] += int((np.isfinite(a) & np.isnan(b)).sum())
        facts['ratio'][label] = int(saved.sum()), ratio(b, saved, rest)
        cover = [float(100*np.nanmean(x[:, key + 1])) if np.isfinite(x[:, key + 1]).any() else np.nan for x in (old, new)]
        facts['cover'][label], facts['fall'][label] = cover[1], cover[0] - cover[1]
        for g in sorted(sets, key=lambda g: (g != 'All', g)):
            i = np.array(sets[g])
            change, refused = paired(b[i], a[i], block[i])
            rms = lambda e: '—' if not np.isfinite(e).any() else f'{np.nanmean(e):+.2f} / {np.sqrt(np.nanmean(e**2)):.2f} / {np.percentile(abs(e[np.isfinite(e)]), 90):.2f}'
            inside = lambda e: f'{100*np.nanmean(e):.0f}' if np.isfinite(e).any() else '—'
            print(f'| {g} | {len(i)} | {label} | {np.isnan(a[i]).sum()} → {np.isnan(b[i]).sum()} | {refused} | {rms(a[i])} | {rms(b[i])} | {change} | {inside(old[i, key+1])} → {inside(new[i, key+1])} |')
            if len(i) >= 8 and (interval(change)[0] > 0 or interval(refused)[0] > 0): facts['worse'].append(f'{g}, {label.lower()}')
        n, r = facts['ratio'][label]
        if n: print(f'\n{label}: rescued {n}, RMS {np.sqrt(np.mean(b[saved]**2)):.2f}, bias {b[saved].mean():+.2f}, in range {100*new[saved, key+1].mean():.0f}%; '
                    f'measured both times {rest.sum()}, RMS {np.sqrt(np.mean(b[rest]**2)):.2f}' + (f'; ratio {r[0]:.2f} [{r[1]:.2f}, {r[2]:.2f}]' if r else '') + '\n')
    return facts


def brightness(photos, seen, visits, out, people):
    """Does the brightness help, or just trying again? Compares each version with a second try that was no brighter."""
    none = {a: np.array([np.isnan(out[a, p][0]) for p in people]) for a in ('today', 'full', 'half', 'again')}
    block = np.array(people)
    single = {(s['person'], s['photos'][0]['stand'], s['photos'][0]['attempt']): s for s in photos if s['person'] in set(people) and s['photos'][0]['attempt'] != 'today'}
    read = estimates(single, seen)
    stands = sorted({key[:2] for key in single})
    print('\n## Brighter, or just again?\n\n| Against a second try that was no brighter | No-result visits | Change, points | Weak photos still unreadable | Change, points |\n|---|---|---|---|---|')
    for a in ('full', 'half'):
        change = lambda new, old, by: paired(np.where(new, np.nan, 0.), np.where(old, np.nan, 0.), by)[1]
        x, y = (np.array([np.isnan(outcome(single[(*k, t)], read[(*k, t)])[0]) for k in stands]) for t in (a, 'again'))
        visit = change(none[a], none['again'], block)
        print(f'| {a} | {none["again"].sum()} → {none[a].sum()} of {len(people)} | {visit} | {y.sum()} → {x.sum()} of {len(stands)} | {change(x, y, np.array([k[0] for k in stands]))} |')
        if a == 'full':
            bright, plain = (int(none['today'].sum() - none[t].sum()) for t in ('full', 'again'))
            verdict = 'neither rescued anyone' if bright <= 0 else 'a plain second try does about as well' if plain >= .75*bright else 'the brightness matters' if interval(visit)[1] < 0 else 'visits alone cannot tell'
    print(f'\nRescued visits: {bright} brighter, {plain} plain. **{verdict[0].upper() + verdict[1:]}.**')


def main_score(args):
    photos, seen = load(args.folders)
    visits, out = scored(photos, seen)
    of = lambda *names: [p for a, p in visits if a == 'today' and visits[a, p]['group'] in names]
    stress = photos[0]['set'] != 'new'
    print(f'{len(photos)} photos. Weak first photos: ' + ', '.join(f'{g} {sum(visits["today", p]["weak"] for p in of(g))}' for g in GROUPS if of(g)))
    main, checks = of('main', 'more'), []
    facts = {a: compare(visits, out, main, a, stress) for a in TRIES if a != 'again' or ('again', main[0]) in visits}
    add = lambda text, good: checks.append((text, bool(good)))
    for a in ('full', 'half'):
        (was, now), f = facts[a]['none'], facts[a]
        add(f'{a}: no result {was} → {now}, a third fewer, interval below zero {f["change"]}', now <= was*2/3 and f['change'][1] < 0)
    for a in ('full', 'half', 'over'):
        add(f'{a}: readings lost {facts[a]["lost"]}', facts[a]['lost'] == 0)
        add(f'{a}: groups clearly worse: {"; ".join(facts[a]["worse"]) or "none"}', not facts[a]['worse'])
    for a in ('full', 'half'):
        for label, (n, r) in facts[a]['ratio'].items():
            add(f'{a}: {n} rescued {label.lower()} readings, RMS ratio ' + ('not measurable' if not r else f'{r[0]:.2f} [{r[1]:.2f}, {r[2]:.2f}]'), r and (r[0] <= 1.25 or r[1] <= 1 <= r[2]))
            cover, fall = facts[a]['cover'][label], facts[a]['fall'][label]
            add(f'{a}: {label.lower()} ranges hold {cover:.0f}%' + (f', {fall:+.1f} points fewer' if stress else ''), fall <= 5 if stress else 75 <= cover <= 88)
    for a in ('full', 'over'):
        people = [p for p in of('pale', 'hidden') if (a, p) in visits]
        if not people: continue
        old, new = (np.array([out[x, p] for p in people]) for x in ('today', a))
        hidden = np.array([visits['today', p]['group'] == 'hidden' for p in people])
        gained = np.isnan(old[:, 0]) & np.isfinite(new[:, 0])
        add(f'{a}, tones 1–4 and hidden hands: readings lost {int((np.isfinite(old) & np.isnan(new))[:, [0, 2]].sum())}; hidden-hand photos that gain an arm reading {(gained & hidden).sum()}'
            + (f', missing by {", ".join(f"{e:+.1f}" for e in new[gained & hidden, 0])} cm' if (gained & hidden).any() else '') + f'; others {(gained & ~hidden).sum()}',
            not (np.isfinite(old) & np.isnan(new))[:, [0, 2]].any() and (gained & hidden).sum() <= 1)
    if 'again' in facts: brightness(photos, seen, visits, out, main)
    for p in of('lighthair')[:1]:
        for a in WANTED['lighthair']: compare(visits, out, of('lighthair'), a, stress)
    print('\n## Decision\n')
    for text, good in checks: print(f'- {"pass" if good else "FAIL"}: {text}')
    saved = min(facts[a]['none'][0] - facts[a]['none'][1] for a in ('full', 'half'))
    failed = [t for t, good in checks if not good]
    could = sum(np.isnan(out['today', p][0]) and visits['today', p]['weak'] > 0 for p in main)
    print(f'\nVisits with no arm reading and a weak point, so the most that could be rescued: {could}. Fewest rescues in full and half: {saved}.')
    # Three rescues in 200 visits cannot clear zero, so a sample that offers few failures can't pass or fail the idea.
    print('\n**' + ('TOO SMALL to judge' if could < 6 and saved < 4 else 'FAIL' if failed or saved < 4 else 'PASS') + '**')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = parser.add_subparsers(required=True)
    p = sub.add_parser('first'); p.set_defaults(run=main_first)
    p.add_argument('work', type=Path); p.add_argument('out', type=Path); p.add_argument('groups'); p.add_argument('--people', type=int, default=999, help='only the first so many of each group')
    p.add_argument('--set', choices=('new', *SETS_TYPES), default='new'); p.add_argument('--open-held', action='store_true')
    p = sub.add_parser('again'); p.set_defaults(run=main_again)
    p.add_argument('work', type=Path); p.add_argument('read', type=Path); p.add_argument('out', type=Path); p.add_argument('--groups')
    p.add_argument('--tries', help='such as full,half,over; all four by default')
    p = sub.add_parser('score'); p.set_defaults(run=main_score); p.add_argument('folders', type=Path, nargs='+')
    args = parser.parse_args(); args.run(args)
