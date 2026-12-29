"""9 At home. Nothing extreme: a dumbbell, a chair, a mat."""
import math, numpy as np, bpy, core, sets as s
LOOP = 4.0
def build():
    s.world('#f0e2ca', '#e4d6bf', .75, 0, .6); s.view(8.6, 46, 1.14, focus=8.4, fstop=3.2); s.boards(0, 3, 16, 12, .003, '#c4a57d', '#ab8a62', .16, 9, 40); s.ground(None, '#c4a57d', '#ab8a62', 9, 40, .1, 9); core.sun((.72, .45, -.52), 3.0, '#ffe0b0', 3); core.area((-4, -7, 5), (0, 0, 1), 5, 260, '#f3ebdf')
    rug = core.material('rug', '#8fa39b', 1., Sheen_Weight=.4); s.box((1.9, 1.15, .014), (0.05, .1, .014), rug, .006); s.chair(-2.75, .75, 20); s.bench(3.1, .95, 1.1); s.kettlebell((1.22, .45, .008), .085, '#6a7a74'); d0 = s.dumbbell(4); d0.location = (1.32, .10, .06); d0.rotation_euler = (0, 0, .5)
    a = core.Person('player', 'older', outfit='home').place(-1.95, .1, .003, 22); b = core.Person('hiker', 'older', outfit='home').place(.05, .15, .02, 80); c = core.Person('dancer', 'older', outfit='home').place(2.1, .2, .003, -24)
    for p, sd, k in ((a, 'L', 6), (a, 'R', 6), (c, 'L', 3), (c, 'R', 3)): p.attach(s.dumbbell(k), 'hand' + sd, (0, 0, -.012))
    def curl(u): return {'hips': (0, 0, -.01), 'footL': (.14, .06, 0, 12, 0), 'footR': (-.14, .06, 0, 12, 0), 'spine': (-1, 0, 0), 'head': (4, 0, 6), 'armL': (4 + 10 * u, 7, 0, 14 + 104 * u, 86, 0), 'armR': (4 + 10 * u, 7, 0, 14 + 104 * u, 86, 0), 'curlL': 1., 'curlR': 1.}
    def hinge(u): return {'hips': (0, .02 + .10 * u, -.02 - .30 * u), 'hipsr': (3 + 4 * u, 0, 0), 'spine': (2, 0, 0), 'head': (-4, 0, 0), 'footL': (.10, .42, 0, 6, 0), 'footR': (-.10, -.40, 0, 6, 42), 'armL': (8 + 6 * u, 14, 0, 20, 0, 0), 'armR': (8 + 6 * u, 14, 0, 20, 0, 0)}
    def press(u): return {'hips': (0, 0, 0), 'footL': (.12, .05, 0, 12, 0), 'footR': (-.12, .05, 0, 12, 0), 'spine': (-2, 0, 0), 'head': (-2, 0, 0), 'handL': (.25 - .05 * u, .06, 1.42 + .48 * u), 'handR': (-.25 + .05 * u, .06, 1.42 + .48 * u), 'palmL': (-.2, 1, 0), 'palmR': (.2, 1, 0), 'pointL': (0, -.25, 1), 'pointR': (0, -.25, 1), 'elbowL': (.7, .5, -1), 'elbowR': (-.7, .5, -1), 'curlL': 1., 'curlR': 1.}
    def tick(t): u = lambda ph: core.smooth(.5 - .5 * math.cos(2 * math.pi * (t / LOOP + ph)), 0, 1); a.pose(curl(u(0))); b.pose(hinge(u(.33))); c.pose(press(u(.62)))
    return dict(tick=tick, loop=LOOP, fps=10, still=1.35)
