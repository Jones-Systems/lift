"""10 A wide golden evening. All of them, older, back in what they love."""
import math, numpy as np, bpy, core, sets as s
LOOP = 4.0
def rise(x, y): return 1.05 * core.smooth(-x, .8, 4.6) * (1 - .25 * core.smooth(y, 3, 14)) + .5 * core.smooth(y, 10, 40) * core.smooth(-x, 0, 12) + .03 * s._noise(x * .8, y * .8, 4)
PADS = [(.6, 1.0, 1.8, 1.6), (3.1, -.4, 1.0, .9)]
rise = s.flat(rise, *PADS)
def build():
    s.world('#f9dcae', '#d3ad98', .86, .01, .34, sun=((-.5, 1, .06), '#ffe2ac', .6, 42)); s.view(12, 45, 1.2); s.ground(rise, '#b79a63', '#a48b55', 9, 58); s.ridge(70, 9, 3, '#b5977a', 18, 110, .84); s.ridge(110, 18, 8, '#c9aa8c', 20, 140, .9)
    core.sun((.50, -.80 * .9, -.24), 4.4, '#ffdcae', 3); core.area((3, -8, 5), (0, 0, 1), 6, 330, '#f4ebe0'); s.court(.6, 1.0, 3.6, 3.2, '#9b9384', arc=[(2.0, 1.6, 2.3, 140, 230)]); s.hoop(1.95, 2.4, -50); s.boards(3.1, -.4, 2.0, 1.8)
    g = s.Grass(95000, (-6.8, 6.8), (-6.4, 14), rise, keep=s.off(*PADS), near=9, far=50, color=('#9a8f57', '#dccd96'))
    a = core.Person('hiker', 'older', pack=True).place(-2.15, .1, rise(-2.15, .1), 58); b = core.Person('partner', 'older', pack=True).place(-3.05, .55, rise(-3.05, .55), 62); p = core.Person('player', 'older').place(.0, .4, .002, 84); d = core.Person('dancer', 'older').place(3.0, -.4, .005, -70); ball = s.ball()
    walk = {'hips': (0, .05, -.03), 'hipsr': (3, 0, 6), 'spine': (2, 0, -8), 'head': (-6, 0, -18), 'footL': (.09, .32, .05, 6, 0), 'footR': (-.09, -.24, -.05, 8, 30), 'armL': (-18, 10, 8, 22, 20, 0), 'armR': (19, 9, 8, 36, 20, 0), 'curlL': .38, 'curlR': .38}; stand = {'hips': (.02, 0, -.01), 'hipsr': (0, 0, 8), 'footL': (.11, .16, .03, 14, 0), 'footR': (-.11, -.14, -.04, 14, 6), 'handL': (.16, .15, 1.31), 'elbowL': (.5, -.1, -.8), 'palmL': (-.6, -.7, 0), 'handR': (-.16, .15, 1.31), 'elbowR': (-.5, -.1, -.8), 'palmR': (.6, -.7, 0), 'curlL': .9, 'curlR': .9, 'head': (-6, 0, 4), 'spine': (0, 0, 6)}
    low = {'hips': (0, -.05, -.12), 'hipsr': (12, 0, 0), 'spine': (4, 0, 0), 'head': (-24, 0, 0), 'footL': (.13, .04, 0, 8, 0), 'footR': (-.13, .12, 0, 8, 0), 'handL': (.12, .32, 1.52), 'handR': (-.10, .26, 1.52), 'elbowL': (.6, .1, -.8), 'elbowR': (-.4, .4, -.9), 'palmL': (-1, .2, .1), 'palmR': (.3, .8, .5), 'curlL': .2, 'curlR': .2}
    top = {'hips': (0, .02, .05), 'hipsr': (0, 0, 0), 'spine': (-3, 0, 0), 'head': (-22, 0, 0), 'footL': (.13, .04, 0, 8, 34), 'footR': (-.13, .12, 0, 8, 34), 'handL': (.20, .30, 2.14), 'handR': (-.10, .42, 2.36), 'elbowL': (.7, .5, -.6), 'elbowR': (-.3, .9, -.4), 'palmL': (-1, .1, .2), 'palmR': (0, .7, -.7)}
    shot = core.track([(0, low), (.7, {**top, 'handL': (.13, .30, 1.98), 'handR': (-.08, .24, 2.02), 'palmR': (.2, .7, .7)}), (1.0, top), (1.6, s.add(top, hips=(0, 0, -.05), footL=(0, 0, 0, 0, -34), footR=(0, 0, 0, 0, -34))), (2.4, {**low, 'hips': (0, -.02, -.04), 'handL': (.16, .44, 1.30), 'handR': (-.16, .44, 1.30), 'palmL': (-.7, .5, .3), 'palmR': (.7, .5, .3)}), (4.0, low)], loop=LOOP)
    ar = {'hips': (0, -.02, .0), 'hipsr': (30, 0, 0), 'spine': (-32, 0, 0), 'head': (-6, 0, 0), 'legL': (30, 2, 16, 1, 0), 'legR': (-62, 6, 26, 2, 58), 'armL': (104, 6, 4, 8, 0, 0), 'armR': (50, 88, 0, 10, 0, 0), 'curlL': .12, 'curlR': .12}
    REL = []
    def tick(t):
        br = s.wave(t, LOOP); g.sway(t, LOOP, .13); a.pose(s.add(walk, spine=(br * .8, 0, 0), shrug=.005 * br, hips=(0, .012 * br, 0), head=(0, 0, 8 * s.wave(t, LOOP, 1, .1)))); b.pose(s.add(stand, spine=(br * .8, 0, 0), shrug=.005 * br, head=(0, 0, 6 * s.wave(t, LOOP, 1, .3)))); p.pose(shot(t)); d.pose(s.add(ar, legR=(-5 * br, 0), armL=(4 * br, 0), spine=(-2 * br, 0, 0))); bpy.context.view_layer.update()
        f = d.at('footL'); d.rig.location.z += .005 + .062 - f.z; hold = (p.at('palmL') + p.at('palmR')) / 2 + core.Vector((0, 0, .06)); F = p.rig.matrix_basis.to_3x3() @ core.Vector((0, -1, 0)); tt = t % LOOP
        if tt < .9: ball.location = hold
        elif tt < 2.3: u = tt - .9; ball.location = REL[0] + F * 1.9 * u + core.Vector((0, 0, 2.3 * u - 1.75 * u * u))
        else: u = core.smooth(tt, 2.3, 2.75); ball.location = (hold + F * 2.4 + core.Vector((0, 0, -.6))) * (1 - u) + hold * u
        ball.rotation_euler = (-tt * 4, 0, 0)
        if not REL: REL.append(hold.copy())
    tick(.899); return dict(tick=tick, loop=LOOP, fps=10, still=1.12, movers=[ball])
