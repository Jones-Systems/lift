"""7 The turn. The light comes back over the whole place, and she steps out into it."""
import math, numpy as np, bpy, core, sets as s
LOOP = 4.0
def rise(x, y): return .55 * core.smooth(y, 4, 30) * (1 + .3 * np.sin(x * .1)) + .05 * s._noise(x * .5, y * .5, 4)
def build():
    s.world('#fbdcab', '#ecc596', .80, 0, .45, sun=((.15, 1, .08), '#ffe2ac', .55, 38)); s.view(8, 42, 1.12, focus=6.8, fstop=3.2); s.ground(rise, '#b99b5f', '#a78a4f', 7, 46); s.ridge(70, 8, 3, '#c0a077', 16, 95, .86); s.ridge(110, 17, 8, '#d3b48a', 20, 130, .92)
    core.sun((-.10, -.93, -.20), 4.8, '#ffe6be', 3); core.area((0, -7, 4), (0, 0, 1), 6, 210, '#eceeea'); g = s.Grass(90000, (-6.5, 6.5), (-4.2, 16), rise, near=8, far=44, color=('#a3945a', '#e4d29a'), tall=(.16, .42)); h = core.Person('hiker', 'mid').place(1.12, -1.15, rise(1.12, -1.15), 168)
    stand = {'hips': (.015, .03, -.012), 'hipsr': (2, 0, 4), 'spine': (-3, 0, -6), 'head': (-7, 0, -8), 'footL': (.09, .33, 0, 7, -8), 'footR': (-.09, -.27, 0, 9, 34), 'armL': (-12, 9, 6, 20, 0, 0), 'armR': (17, 9, 6, 26, 0, 0), 'curlL': .3, 'curlR': .3}
    def tick(t): v = s.wave(t, LOOP, 1, -.25); g.sway(t, LOOP, .16); h.pose(s.add(stand, spine=(-2.4 * v, 0, 0), head=(-3 * v, 0, 0), shrug=.012 * v, armL=(2.5 * v, 1.5 * v), armR=(-2.5 * v, 1.5 * v)))
    return dict(tick=tick, loop=LOOP, fps=8, still=2., wind=True)
