"""Can moving arms, or a few held positions, beat standing still? Known joints plus measured Vision error. See SEVERAL.md.

Each simulated person is a set of independent standard normal numbers: their build, how they follow the instruction and how
Vision misplaces their points. The `fit` reading gets the same model and the true spreads of all of them, and finds the most
likely person given every frame. No real estimator can know that much, so a movement that fails here fails.
The `envelope` reading takes the longest tenth of the frames for each segment. Its bias from noise is removed on half the people.
With rough=1 people move in ways the fit is not told, and it always assumes `ordinary` people.
usage: python3 several_moves.py <turn cm> [rough 0|1] [people] [seed]
"""
import sys

import numpy as np

SPREAD, DEG = 4.83, np.pi/180                                       # cm, arm span at one height
# plane: how far forward of the sides the arms travel (mean, SD); drift: slow wander toward or away from the camera;
# bend: elbow; lean: overhead arms tip forward (mean, SD); reach: share of the range used; lost: share of frames lost.
FOLLOW = {
    'good': dict(plane=(0, 6), drift=3, bend=5, lean=(0, 5), reach=1.0, lost=0),
    'ordinary': dict(plane=(8, 8), drift=8, bend=10, lean=(8, 8), reach=.85, lost=.1),
    'pessimistic': dict(plane=(20, 10), drift=10, bend=17, lean=(15, 10), reach=.6, lost=.2),
}
# Vision error in cm, outward and up, for shoulder, elbow and wrist: from 635 bodies with two stands each (types-dev).
FIXED = np.array([(1.3, .55), (.8, .4), (.7, .25)])                 # the part a person keeps
STAND = np.array([(.55, .35), (.8, .35), (.75, .45)])               # the part that changes between stands
ROUGH = dict(pace=.25, size=.12, linger=.7, jitter=.7)            # log pace, range, and frame noise that carries over and its SD
KEPT = 1.8   # hands that do not match the arms, and other error that every stand repeats. Brings still stands near the bench's.
JITTER = .5  # cm per point and frame within one stand. An assumption.
MOVES = ('raise', 10), ('sweep', 10), ('hold', 4)
SIGN = np.array([1, -1])
ARMS = .826                                                         # wrist to wrist along the joints, as a share of arm span


class Numbers:
    """Hands out columns of standard normal numbers in a fixed order."""
    def __init__(self, z): self.z, self.at = z, 0
    def __call__(self, *shape):
        k = int(np.prod(shape))
        self.at += k
        return self.z[:, self.at - k:self.at].reshape(len(self.z), *shape) if self.z is not None else np.zeros((1, *shape))


def wander(take, frames, how):
    """A slow smooth drift over the movement for each arm, with SD close to one. Rough people drift in shapes the fit is not told."""
    t, k = np.linspace(0, 1, frames), np.arange(1, 4)[:, None] + (.5 if 'rough' in how else 0)
    wave = np.concatenate([np.sin(np.pi*k*t), np.cos(np.pi*k*t)])*np.array([.75, .5, .35]*2)[:, None]
    return np.einsum('nak,kt->nta', take(2, 6), wave)


def pose(kind, take, frames, how):
    """Angles for each frame and arm: height of the upper arm and forearm in the picture, and their turn toward the camera."""
    if kind == 'still':                                             # today's pose, with the README's home-use spreads
        up, sweep, bend = take(1, 2)*4.5, take(1, 2)*6, abs(take(1, 2)*7)
        return up, up + .3*bend, sweep, sweep + bend
    both = lambda mean, sd: mean + sd*(.8*take(1, 1) + .6*take(1, 2))
    plane, lean = both(*how['plane']), both(*how['lean'])
    toward = lambda up: plane*np.cos(up*DEG) + lean*np.maximum(np.sin(up*DEG), 0)
    if kind == 'hold':                                              # level, 45 degrees up, overhead, level with forearms up
        share, off = how['reach']**.3, take(4, 2)*5
        up = np.array([0, 45, 80, 0])[:, None]*share + off
        fore = np.array([0, 45, 80, 85])[:, None]*share + off
        bend = abs(take(4, 2)*how['bend'])
        straight = np.array([1, 1, 1, 0])[:, None]
        return up, fore + .3*bend*straight, toward(up) + how['drift']*take(4, 2), toward(fore) + how['drift']*take(4, 2) + bend*straight
    pace, size = how.get('rough', (1, 1))                           # uneven timing and range, which the fit is not told
    there = np.sin(np.pi*np.linspace(0, 1, frames)[:, None]**pace)*size
    bend = abs(take(1, 2)*how['bend']) + how['bend']/4*wander(take, frames, how)
    if kind == 'raise':                                             # sides to overhead and back
        up = -75 + there*(75 + 80*how['reach']) + 3*wander(take, frames, how)
        forward = toward(up)
    else:                                                           # sweep: level arms from a little behind to well in front and back
        up = take(1, 2)*4.5 + 3*wander(take, frames, how)
        if kind == 'pass': there = np.linspace(0, 1, frames)[:, None]**pace*size    # forward only
        forward = plane - 12 + there*62*how['reach']
    return up, up + .3*bend, forward + how['drift']*wander(take, frames, how), forward + how['drift']*wander(take, frames, how) + bend


def look(z, height, distance, takes, how, turn, only=None):
    """What Vision reports before frame noise: (person, frame, arm, point, x or y) in cm at the hips' distance; the span; and where
    each take's own numbers end. With `only`, z holds the person's numbers followed by those of that one take."""
    take, ends = Numbers(z), []
    if only is not None: takes, distance = takes[only:only + 1], distance[:, only:only + 1] if distance.ndim == 2 else distance
    extra = SPREAD*take(1)[:, 0]
    chain = (1.118*height - 15.55 + extra + KEPT*take(1)[:, 0])*ARMS    # shoulder width and both arms, to the wrists
    upper, fore = .19*chain*(1 + .03*take(1)[:, 0]), .19*chain*(1 + .03*take(1)[:, 0])
    wide = chain - 2*(upper + fore)
    tall = 2*take(1)[:, 0]                                          # shoulders a little higher or lower than usual
    fixed, waves = take(2, 3, 2)*FIXED, take(4, 2, 3, 2)*turn
    seen, ends = [], [take.at]
    for t, (kind, frames) in enumerate(takes):
        up_u, up_f, to_u, to_f = pose(kind, take, frames, how)
        shape = np.broadcast_shapes(up_u.shape, to_u.shape, up_f.shape, to_f.shape)
        aim = lambda up, to: np.stack([SIGN*np.cos(up*DEG)*np.cos(to*DEG), np.sin(up*DEG)*np.cos(to*DEG), np.sin(to*DEG)], -1)
        shoulder = np.zeros((*shape, 3))
        place = take(2)*[8, 9]                                      # where the person stands against the phone: across, and its height
        shoulder[..., 0] = SIGN*wide[:, None, None]/2 + place[:, 0, None, None]
        shoulder[..., 1] = .29*height[:, None, None] + (tall + place[:, 1])[:, None, None]
        if 'slide' in how and kind != 'still':                      # collar bones carry the shoulders forward with the arms
            turned = (how['slide'][0] + how['slide'][1]*take(1, 1))*np.maximum(to_u, 0)*DEG
            shoulder[..., 2] = .1*height[:, None, None]*np.sin(turned)
        elbow = shoulder + upper[:, None, None, None]*aim(*np.broadcast_arrays(up_u, to_u))
        wrist = elbow + fore[:, None, None, None]*aim(*np.broadcast_arrays(up_f, to_f))
        p = np.stack([shoulder, elbow, wrist], -2)
        yaw = 4*DEG*take(1, 1)[..., None]
        x, depth = p[..., 0]*np.cos(yaw) + p[..., 2]*np.sin(yaw), p[..., 2]*np.cos(yaw) - p[..., 0]*np.sin(yaw)
        d = (distance if distance.ndim == 1 else distance[:, t])[:, None, None, None]    # one for all, or one for each take
        flat = np.stack([x, p[..., 1]], -1)*(d/(d - depth))[..., None]*(1 + .008*take(1, 1)[..., None, None])
        flat = flat + (fixed + take(2, 3, 2)*STAND)[:, None]
        for k, angle in enumerate((up_u, to_u)):                    # Vision's error as the arm goes up, and as it comes forward
            a = (angle*DEG)[..., None, None]
            flat = flat + waves[:, 2*k][:, None]*np.sin(a) + waves[:, 2*k + 1][:, None]*(np.cos(a) - 1)
        seen.append(flat)
        ends.append(take.at)
    return np.concatenate(seen, 1), extra, ends


def fit(seen, kept, height, distance, takes, how, turn, ends, jitter=JITTER, steps=6):
    """Most likely person for everyone at once: Gauss-Newton with a standard normal prior on every number."""
    n, shared, count = len(height), ends[0], ends[-1]
    z = np.full((n, count), .1)
    frames = np.cumsum([0] + [4 if kind == 'hold' else f for kind, f in takes])
    for _ in range(steps):
        curve, grad = np.tile(np.eye(count), (n, 1, 1)), -z
        for t in range(len(takes)):
            mine = np.r_[:shared, ends[t]:ends[t + 1]]
            part, rows = z[:, mine], slice(frames[t], frames[t + 1])
            weight = np.repeat(kept[:, rows], 12, 1)/jitter
            model = lambda v: look(v, height, distance, takes, how, turn, t)[0].reshape(n, -1)
            now = model(part)
            slope = np.empty((n, len(mine), now.shape[1]))
            for k in range(len(mine)):
                nudged = part.copy()
                nudged[:, k] += .02
                slope[:, k] = (model(nudged) - now)/.02*weight
            miss = (seen[:, rows].reshape(n, -1) - now)*weight
            curve[:, mine[:, None], mine] += slope @ slope.transpose(0, 2, 1)
            grad[:, mine] += (slope @ miss[..., None])[..., 0]
        z = z + np.clip(np.linalg.solve(curve, grad[..., None])[..., 0], -1.5, 1.5)
    return z[:, 0]*SPREAD


def chain(seen, kept, top=None):
    """Shoulder width plus both arms: the middle frame value, or the mean of each segment's longest tenth of frames."""
    gap = np.where(kept[:, :, None, None], np.linalg.norm(np.diff(seen, axis=3), axis=-1), np.nan)
    wide = np.nanmedian(np.where(kept, np.linalg.norm(seen[:, :, 0, 0] - seen[:, :, 1, 0], axis=-1), np.nan), 1)
    return wide + (np.nanpercentile(gap, 90, axis=1) if top else np.nanmedian(gap, axis=1)).sum((1, 2))


def learn(height, extra, *lengths):
    """Bias and weights set on half the people, used values scored on the other half."""
    x = np.stack([v/height for v in lengths] + [np.ones(len(height))], 1)
    half = np.arange(len(height)) < len(height)//2
    return (x @ np.linalg.lstsq(x[half], extra[half], rcond=None)[0] - extra)[~half]


def versus(a, b, seed=7):
    """Change in RMS from b to a with a paired 95% interval over people."""
    rms = lambda e: np.sqrt(np.mean(e**2, -1))
    i = np.random.default_rng(seed).integers(len(a), size=(1000, len(a)))
    low, high = np.percentile(rms(a[i]) - rms(b[i]), [2.5, 97.5])
    return f'{rms(a) - rms(b):+.2f} [{low:+.2f}, {high:+.2f}]'


def main(turn, rough=0, n=250, seed=1, many=8000):
    rms = lambda e: np.sqrt(np.mean(e**2))
    people = {}
    for count in (n, many):
        rng = np.random.default_rng([seed, count])
        people[count] = rng.normal(170, 9, count), rng.uniform(160, 320, count), rng.normal(size=(count, 300))

    def draw(takes, how, count):
        """The same people and the same still stands in every row."""
        height, distance, person = people[count]
        ends = look(None, height[:1], distance[:1], takes, how, turn)[2]
        if rough:
            r = np.random.default_rng([seed, 4])
            how = {**how, 'rough': (np.exp(r.normal(0, ROUGH['pace'], (count, 1, 1))), 1 + r.normal(0, ROUGH['size'], (count, 1, 2)))}
        clean, extra, _ = look(person[:, :ends[-1]], height, distance, takes, how, turn)
        noise = np.random.default_rng([seed, 2]).normal(0, ROUGH['jitter'] if rough else JITTER, clean.shape)
        for f in range(1, clean.shape[1] if rough else 0): noise[:, f] = ROUGH['linger']*noise[:, f - 1] + np.sqrt(1 - ROUGH['linger']**2)*noise[:, f]
        seen = clean + noise
        moving = np.concatenate([np.full(4 if k == 'hold' else f, k in ('raise', 'sweep', 'pass')) for k, f in takes])
        kept = np.ones(clean.shape[:2], bool)
        kept[:, moving] = np.random.default_rng([seed, 3]).random((count, int(moving.sum()))) >= how['lost']
        kept[:, -1] |= ~kept[:, moving].any(1) if moving.any() else True  # nobody loses every moving frame
        return height, distance, extra, seen, kept, ends

    def best(takes, how):
        height, distance, extra, seen, kept, ends = draw(takes, how, n)
        return fit(seen, kept, height, distance, takes, FOLLOW['ordinary'] if rough else how, turn, ends, 1. if rough else JITTER) - extra

    def simple(takes, how):
        """Plain chain of the still stands, and the envelope of what follows them."""
        height, _, extra, seen, kept, _ = draw(takes, how, many)
        still = sum(k == 'still' for k, _ in takes)
        stands = np.mean([chain(seen[:, i:i + 1], kept[:, i:i + 1]) for i in range(still)], 0)
        if len(takes) == still: return learn(height, extra, stands)
        top = chain(seen[:, still:], kept[:, still:], True)
        return learn(height, extra, top), learn(height, extra, stands, top)
    stands = {k: [f([('still', 1)]*k, FOLLOW['good']) for f in (simple, best)] for k in (1, 2, 3, 4)}
    print(f'\nError that turns with the arm: {turn} cm per point. Used RMS in cm.{" Rough movement." if rough else ""}')
    print('Still stands, chain / fit: ' + ', '.join(f'{k}: {rms(a):.2f} / {rms(b):.2f}' for k, (a, b) in stands.items()))
    print('| Following | Movement | Frames | Envelope alone | Two stands + envelope | against 3 stands | Two stands + fit | against 2 stands | against 3 stands |\n' + '|---'*9 + '|')
    for follow, how in FOLLOW.items():
        for kind, frames in MOVES:
            takes = [('still', 1)]*2 + [(kind, frames)]
            alone, both = simple(takes, how)
            e = best(takes, how)
            print(f'| {follow} | {kind} | {frames} | {rms(alone):.2f} | {rms(both):.2f} | {versus(both, stands[3][0])} | {rms(e):.2f} | '
                  f'{versus(e, stands[2][1])} | {versus(e, stands[3][1])} |', flush=True)


if __name__ == '__main__': main(float(sys.argv[1]), *(int(v) for v in sys.argv[2:]))
