"""How far wrong can the measuring itself be? Pretend our own figure was filmed, by the same cameras with the same hidden
joints and a little tracker noise, run it through the whole method, and score the figure against itself. A perfect method
gives 0. The solver starts from the real athlete's body, not from ours, so it gets no help.

usage: check.py <scratch folder> <output folder> [lift ...]; then score with score.mjs --against <output folder>
The figure is the one in guess.json, so run guess.mjs first if an exercise file has changed since.
"""
import json, os, sys
import numpy as np
from reference import limbs, observe, solid, solve
from solve import J, project

scratch, target, wanted = sys.argv[1], sys.argv[2], sys.argv[3:]
here = os.path.dirname(os.path.abspath(__file__))
clips, figure = json.load(open(f'{here}/clips.json')), json.load(open(f'{here}/guess.json'))
os.makedirs(target, exist_ok=True)
rng = np.random.default_rng(7)
for lift, groups in clips.items():
    if wanted and lift not in wanted: continue
    res = []
    for g in groups:
        if g.get('skip'): continue
        obs, ws, info = observe(scratch, lift, g)
        done = np.load(f"{scratch}/fit/{g['id']}.npz")
        P = np.array(figure[lift], float)
        n = 10
        right = P[:, :n] * [-1, 1, 1]
        start = done['both'][:, :, 0] * [1, 1, 1]
        if lift == 'reverse-lunge':
            right[:, J['hip'] + 1:J['toe'] + 1] = P[:, n:n + 4]
            start = np.concatenate([start, done['both'][:, J['hip'] + 1:J['toe'] + 1, 1]], 1)
        both = np.stack([P[:, :n], right], 2)
        fake = [project(cam, both)[0] + rng.normal(0, 0.006 * np.exp(cam[3] - cam[4]), both.shape[:3] + (2,)) for cam in done['cams']]
        fit = solve(lift, g, fake, ws, info, start)
        cams, L, solved, V = limbs(fit)
        turn = np.degrees(cams[:, :2] - done['cams'][:, :2])
        print(f"{lift:18s} {g['id']}  camera off by yaw {' '.join('%5.1f' % t for t in turn[:, 0])}  pitch {' '.join('%5.1f' % t for t in turn[:, 1])}", flush=True)
        res.append(dict(id=g['id'], holdout=False, solid=solid(fit, solved), views=[dict(shot=v['shot'], camera=dict(yaw=float(np.degrees(c[0])), pitch=float(np.degrees(c[1])), roll=float(np.degrees(c[2]))),
                        limbs={k: dict(at=x.tolist(), seen=np.where(s < .15, 0, s).tolist()) for k, (x, s) in d.items()}) for v, c, d in zip(g['views'], cams, V)]))
    json.dump(dict(lift=lift, levels=11, athletes=res), open(f'{target}/{lift}.json', 'w'))
