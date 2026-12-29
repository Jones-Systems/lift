"""1 Morning. Young, all of them doing what they love."""
import math, numpy as np, bpy, core, sets as s
LOOP = 3.0

def rise(x, y): return 1.15 * core.smooth(-x, .9, 4.6) * (1 - .25 * core.smooth(y, 3, 14)) + .5 * core.smooth(y, 10, 40) * core.smooth(-x, 0, 12) + .03 * s._noise(x * .8, y * .8, 4)

PADS = [(.45, .7, 1.6, 1.7), (3.05, .5, 1.0, 1.2)]
rise = s.flat(rise, *PADS)
def build():
    s.world('#ffe3b4', '#9cc3d6', .9, .01, .30, sun=((-.8, 1, .14), '#ffcf8a', .6, 55)); s.view(11.4, 45, 1.25)
    s.ground(rise, '#a8a266', '#93934f', 10, 62)
    s.ridge(70, 9, 3, '#7f8f86', 20, 120, .86); s.ridge(110, 17, 8, '#93a2a0', 20, 150, .92)
    core.sun((.75, -.35 * -1, -.42), 4.6, '#ffdcae', 3); core.area((-5, -7, 6), (0, 0, 1), 5, 260, '#dfe9ee')
    s.court(.45, .7, 3.2, 3.4, '#8a9a96', arc=[(.45, 2.2, 1.55, 180, 360)]); s.boards(3.05, .5, 2.0, 2.4)
    g = s.Grass(90000, (-6.5, 6.5), (-6.2, 13), rise, keep=s.off(*PADS), near=10, far=50, color=('#8b8c4a', '#d3bd78'))
    a = core.Person('hiker', 'young', pack=True).place(-2.05, .2, rise(-2.05, .2), 62); b = core.Person('partner', 'young', pack=True).place(-2.95, .75, rise(-2.95, .75), 58)
    p = core.Person('player', 'young').place(.45, .5, .002, 28); d = core.Person('dancer', 'young').place(3.0, .5, .005, -25); ball = s.ball()
    walk = {'hips': (0, .05, -.035), 'hipsr': (4, 0, 6), 'spine': (4, 0, -8), 'head': (-4, 0, -4), 'footL': (.09, .34, .09, 6, 0), 'footR': (-.09, -.26, -.05, 8, 32), 'armL': (-20, 10, 8, 22, 20, 0), 'armR': (20, 9, 8, 38, 20, 0), 'curlL': .38, 'curlR': .38}
    stand = {'hips': (.02, 0, -.012), 'hipsr': (0, 0, 10), 'footL': (.11, .16, .03, 14, 0), 'footR': (-.11, -.14, -.05, 14, 6), 'handL': (.16, .14, 1.33), 'elbowL': (.5, -.1, -.8), 'palmL': (-.6, -.7, 0), 'handR': (-.16, .14, 1.33), 'elbowR': (-.5, -.1, -.8), 'palmR': (.6, -.7, 0), 'curlL': .9, 'curlR': .9, 'head': (-2, 0, 14), 'spine': (2, 0, 6)}
    bounce = LOOP / 4
    low = {'hips': (0, -.08, -.20), 'hipsr': (22, 0, 0), 'spine': (14, 0, 6), 'head': (-22, 0, 8), 'footL': (.20, .24, 0, 12, 0), 'footR': (-.20, -.12, 0, 16, 14), 'armL': (28, 34, 30, 72, 0, 0), 'curlL': .15, 'curlR': .12}
    plie = {'hips': (0, 0, -.13), 'footL': (.10, .02, 0, 52, 0), 'footR': (-.10, .02, 0, 52, 0), 'kneeL': 8, 'kneeR': 8, 'armL': (28, 16, 40, 34, 0, 0), 'armR': (28, 16, 40, 34, 0, 0), 'head': (4, 6, 14), 'spine': (0, 0, 0), 'curlL': .12, 'curlR': .12}
    up = {'hips': (0, 0, .085), 'footL': (.07, .02, 0, 48, 50), 'footR': (-.07, .02, 0, 48, 50), 'kneeL': 0, 'kneeR': 0, 'armL': (150, 26, 14, 26, 0, 0), 'armR': (72, 58, 14, 20, 0, 0), 'head': (-8, 8, 20), 'spine': (-3, 0, 6), 'curlL': .12, 'curlR': .12}
    dance = core.track([(0, plie), (1.25, up), (1.85, s.add(up, hips=(0, 0, .004))), (3.0, plie)], loop=LOOP, soft=False)
    def tick(t):
        br = s.wave(t, LOOP); g.sway(t, LOOP); a.pose(s.add(walk, spine=(br * .8, 0, 0), shrug=.004 * br, hips=(0, .012 * s.wave(t, LOOP, 1, .2), .003 * br), head=(0, 0, 9 * s.wave(t, LOOP, 1, .1)))); b.pose(s.add(stand, spine=(br * .8, 0, 0), shrug=.004 * br, head=(0, 0, -8 * s.wave(t, LOOP, 1, .3))))
        u = (t % bounce) / bounce; h = 1 - (2 * u - 1) ** 2 if False else abs(math.cos(math.pi * u)); z = .12 + .80 * (1 - (1 - h) ** 1.6); touch = max(0, (h - .72) / .28)
        q = s.add(low, hips=(0, 0, .02 * s.wave(t, bounce, 1, .25)), head=(0, 0, 10 * s.wave(t, LOOP))); q['handR'] = (-.40, .30, max(z + .115, .86)); q['palmR'] = (0, .15, -1); q['pointR'] = (.1, 1, -.12 - .25 * (1 - touch)); q['elbowR'] = (-.7, -.6, -.2); p.pose(q)
        ball.location = p.rig.matrix_basis @ core.Vector(core.loc((-.40, .32, z))); ball.rotation_euler = (t * 4, 0, 0)
        d.pose(dance(t))
    return dict(tick=tick, loop=LOOP, fps=12, still=1.5, movers=[ball])
