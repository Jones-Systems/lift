"""4 Grey afternoon. The game goes on without him for a minute."""
import math, numpy as np, bpy, core, sets as s
LOOP = 3.0
def build():
    s.world('#d3d4cf', '#a9b1b1', .95, 0, .5); s.view(9, 46, 1.02, focus=7.2, fstop=1.8)
    s.ground(None, '#9a9a8c', '#8b8b7f', 10, 50, .15, 9); s.ridge(70, 8, 3, '#7c8785', 20, 110, .86); core.area((-4, -6, 6), (0, 0, 1), 6, 330, '#e6e9e8')
    s.court(.5, 2.6, 9, 10.4, '#868f8d', arc=[(3.6, 4.6, 3.4, 110, 250)]); s.hoop(3.9, 4.6, -90); g = s.Grass(26000, (-6, 6), (-2.6, 10), None, keep=s.off((.5, 2.6, 4.5, 5.2)), near=10, far=45, color=('#7f7f60', '#a5a07c'))
    p = core.Person('player', 'mid').place(.75, -1.75, .002, 24); a = core.Person('partner', 'young', outfit='home').place(2.45, 3.9, 0, 62); b = core.Person('player', 'young', outfit='home', tint={'ochre': '#7d8a72', 'ink': '#4a4f52'}).place(3.95, 5.0, 0, -80); ball = s.ball()
    rest = {'hips': (0, -.24, -.17), 'hipsr': (46, 0, 0), 'spine': (20, 0, 0), 'head': (-34, 0, 14), 'footL': (.23, .12, 0, 14, 0), 'footR': (-.23, .04, 0, 14, 0), 'handL': (.195, .115, .622), 'handR': (-.20, .092, .602), 'palmL': (-.1, -.55, -.8), 'palmR': (.1, -.55, -.8), 'pointL': (-.12, .8, -.55), 'pointR': (.12, .8, -.55), 'elbowL': (.8, -.5, 0), 'elbowR': (-.8, -.5, 0), 'curlL': .25, 'curlR': .25}
    drive = {'hips': (0, -.06, -.18), 'hipsr': (26, 0, 0), 'spine': (12, 0, 0), 'head': (-22, 0, 0), 'footL': (.16, .34, 0, 10, 0), 'footR': (-.16, -.30, 0, 10, 28), 'armL': (30, 40, 30, 70, 0, 0)}; guard = {'hips': (0, -.12, -.24), 'hipsr': (24, 0, 0), 'spine': (8, 0, 0), 'head': (-20, 0, 0), 'footL': (.30, .06, 0, 20, 0), 'footR': (-.30, .0, 0, 20, 0), 'armL': (60, 60, 10, 40, 0, 0), 'armR': (80, 50, 10, 50, 0, 0)}
    def tick(t):
        br = s.wave(t, LOOP, 2); g.sway(t, LOOP); p.pose(s.add(rest, spine=(2.6 * br, 0, 0), shrug=.012 * br, head=(-1.5 * br, 0, 7 * s.wave(t, LOOP, 1, .2)))); n = LOOP / 4; h = abs(math.cos(math.pi * (t % n) / n)); z = .12 + .72 * (1 - (1 - h) ** 1.6)
        q = s.add(drive, hips=(.03 * s.wave(t, LOOP), 0, .02 * s.wave(t, n))); q.update(handR=(-.38, .30, max(z + .115, .8)), palmR=(0, .1, -1), pointR=(0, 1, -.2), elbowR=(-.7, -.6, -.2)); a.pose(q); ball.location = a.rig.matrix_basis @ core.Vector(core.loc((-.38, .32, z))); b.pose(s.add(guard, hips=(.06 * s.wave(t, LOOP), 0, .015 * s.wave(t, n)), armL=(8 * s.wave(t, LOOP, 2), 0), armR=(8 * s.wave(t, LOOP, 2, .4), 0)))
    return dict(tick=tick, loop=LOOP, fps=12, still=.4, movers=[ball])
