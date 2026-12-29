"""7 The turn. The light comes back over the whole place, and she steps out into it."""
import math, numpy as np, bpy, core, sets as s
LOOP = 4.0
def rise(x, y): return .55 * core.smooth(y, 4, 30) * (1 + .3 * np.sin(x * .1)) + .05 * s._noise(x * .5, y * .5, 4)
def build():
    s.world('#ffd48c', '#f3b56a', .80, 0, .45, sun=((.15, 1, .08), '#ffe2ac', .55, 38)); s.view(8, 42, 1.12, focus=7.8, fstop=3.2); s.ground(rise, '#b99b5f', '#a78a4f', 7, 46); s.ridge(70, 8, 3, '#c79a63', 16, 95, .86); s.ridge(110, 17, 8, '#d9b07a', 20, 130, .92)
    core.sun((-.10, -.93, -.20), 5.0, '#ffdca4', 3); core.area((0, -7, 4), (0, 0, 1), 6, 150, '#ffe2bd'); g = s.Grass(90000, (-6.5, 6.5), (-4.2, 16), rise, near=8, far=44, color=('#a89350', '#ecd48c'), tall=(.16, .42)); h = core.Person('hiker', 'mid').place(1.3, .2, rise(1.3, .2), 168)
    stand = {'hips': (0, .02, 0), 'hipsr': (0, 0, 0), 'spine': (-4, 0, 0), 'head': (-9, 0, -8), 'footL': (.10, .22, 0, 8, 0), 'footR': (-.10, -.20, 0, 10, 22), 'armL': (6, 24, 0, 16, -30, 0), 'armR': (6, 24, 0, 16, -30, 0), 'curlL': .12, 'curlR': .12}
    def tick(t): v = s.wave(t, LOOP, 1, -.25); g.sway(t, LOOP, .16); h.pose(s.add(stand, spine=(-2.4 * v, 0, 0), head=(-3 * v, 0, 0), shrug=.012 * v, armL=(0, 7 * v), armR=(0, 7 * v)))
    return dict(tick=tick, loop=LOOP, fps=8, still=2., wind=True)
