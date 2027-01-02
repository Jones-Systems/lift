"""What an iPhone's depth stream might show of a drawn person. The settings and their sources are in DEPTH.md.

Apple blends about 576 laser dots with the colour picture in a learned model whose behaviour is not published. This copies what has
been measured: few dots, dots spread to their neighbours, smooth error across the map, mixed values at edges, gaps and a scale error.
"""
import numpy as np
from scipy.ndimage import gaussian_filter

MAP = (320, 240)                                                     # rows, columns: the largest map Apple streams
SETTINGS = {
    'perfect': dict(dots=None, noise=0, warp=0, kept=0, edge=0, flat=0, gaps=0, arm=0, scale=(0, 0), focal=0),
    'typical': dict(dots=150, noise=.5, warp=.7, kept=0, edge=1, flat=0, gaps=0, arm=0, scale=(0, .005), focal=.003),
    'pessimistic': dict(dots=64, noise=1.5, warp=2, kept=.5, edge=2, flat=.2, gaps=.3, arm=.15, scale=(.01, .015), focal=.01),
}
SETTINGS['poor, short'] = SETTINGS['pessimistic'] | dict(scale=(-.01, .015))   # a phone that no constant was fitted on


def background(pose, wall, f):
    """Distance along the camera axis to the floor or the wall behind, at each map pixel."""
    pose = np.asarray(pose).reshape(4, 4).T
    step = 2016/MAP[0]
    r, c = np.mgrid[:MAP[0], :MAP[1]] + .5
    ray = np.stack([(c*step - 756)/f, (1008 - r*step)/f, -np.ones(MAP)], -1) @ pose[:3, :3].T
    with np.errstate(divide='ignore', invalid='ignore'):
        floor = np.where(ray[..., 1] < 0, -pose[1, 3]/ray[..., 1], np.inf)
        back = np.where(ray[..., 2] < 0, (-wall - pose[2, 3])/ray[..., 2], np.inf)
    return np.minimum(np.minimum(floor, back), 10)*100


def pooled(z):
    """Halve the drawn image: share of each map pixel that is body, and the body's mean distance there in cm."""
    z = z.astype(float).reshape(320, 2, 240, 2).transpose(0, 2, 1, 3).reshape(320, 240, 4)/10
    n = (z > 0).sum(-1)
    return n/4, np.where(n, z.sum(-1)/np.maximum(n, 1), 0)


def smooth(rng, sigma):
    """A random smooth image with SD 1."""
    small = gaussian_filter(rng.normal(size=(80 + 40, 60 + 40)), sigma/4)[20:-20, 20:-20]
    small = small*sigma/4*2*np.sqrt(np.pi)
    return np.repeat(np.repeat(small, 4, 0), 4, 1)


def sense(z, wall, pose, f, how, person, stand):
    """One stand's map in cm, NaN where the phone gives nothing. `person` and `stand` are random generators."""
    s = SETTINGS[how]
    body, dist = pooled(z)
    bias = person.normal(*s['scale'])
    if s['dots'] is None: return np.where(body > .5, dist, np.nan)
    far = background(pose, wall, f)
    fm = f*MAP[0]/2016
    gap = fm/np.sqrt(s['dots'])/2.5                                  # between dots, in map pixels: the density was measured at 2.5 m
    lag = stand.uniform(0, gap, 2)
    r, c = np.meshgrid(np.arange(lag[0], MAP[0], gap), np.arange(lag[1], MAP[1], gap), indexing='ij')
    c = c + gap/2*(np.arange(len(r)) % 2)[:, None]
    spots = []
    for dr, dc in ((0, 0), (-1, 0), (1, 0), (0, -1), (0, 1)):        # a dot covers a few map pixels and returns the nearer thing it mostly hits
        i, j = np.clip((r + dr).astype(int), 0, MAP[0] - 1), np.clip((c + dc).astype(int), 0, MAP[1] - 1)
        spots.append((body[i, j] > .5, dist[i, j]))
    on, at = (np.array(x) for x in zip(*spots))
    hit = on.sum(0) >= 2
    value = (at*on).sum(0)/np.maximum(on.sum(0), 1) + stand.normal(0, s['noise'], r.shape)
    sums, weight = np.zeros(MAP), np.zeros(MAP)
    i, j = r.astype(int)[hit], np.clip(c.astype(int), 0, MAP[1] - 1)[hit]
    np.add.at(sums, (i, j), value[hit]); np.add.at(weight, (i, j), 1)
    spread = .6*gap
    sums, weight = gaussian_filter(sums, spread, truncate=3), gaussian_filter(weight, spread, truncate=3)
    near = np.where(weight > 1e-5, sums/np.maximum(weight, 1e-9), np.nan)
    sigma = 20/(260/fm)                                              # about 40 cm from one bump to the next at 2.6 m
    warp = s['warp']*(np.sqrt(s['kept'])*smooth(person, sigma) + np.sqrt(1 - s['kept'])*smooth(stand, sigma))
    middle = np.nanmedian(near[body > .5])
    near = middle + (1 - s['flat'])*(near - middle) + warp
    share = gaussian_filter(body, s['edge'])
    out = np.where(share > .02, share*near + (1 - share)*(far + warp), far + warp)
    if s['gaps']:
        holes = smooth(stand, 5)
        out[holes < np.quantile(holes, s['gaps'])] = np.nan
    if stand.random() < s['arm']:                                    # one arm not seen at all
        columns = np.where(body.sum(0) > 0)[0]
        third = len(columns)//3
        out[:, columns[:third] if stand.random() < .5 else columns[-third:]] = np.nan
    return out*(1 + bias)


def focal(how, person): return 1 + person.normal(0, SETTINGS[how]['focal'])
