"""11 After the story: the same field at dusk, the couple far ahead on their way."""
import core, sets as s
LOOP = 4.0
def rise(x, y): return .9 * core.smooth(y, 9, 40) + .5 * core.smooth(-x, 0, 9) * core.smooth(y, 2, 20) + .04 * s._noise(x * .6, y * .6, 4)
def build():
    s.world('#f6dcb6', '#c8a99a', .84, .01, .36, sun=((.55, 1, .07), '#ffe0b0', .6, 40)); s.view(11, 45, 1.25)
    s.ground(rise, '#b39c6b', '#a08b5c', 9, 58); s.ridge(70, 9, 3, '#b3967c', 18, 110, .84); s.ridge(110, 18, 8, '#c4a68c', 20, 140, .9)
    core.sun((-.45, -.86, -.22), 4.0, '#ffd9ac', 3); core.area((0, -7, 5), (0, 0, 1), 6, 260, '#f1e7de'); g = s.Grass(95000, (-8, 8), (-5.6, 18), rise, near=9, far=52, color=('#978c58', '#d8ca95'))
    a = core.Person('hiker', 'older', pack=True).place(3.0, 9.0, rise(3.0, 9.0), 152); b = core.Person('partner', 'older', pack=True).place(4.0, 9.7, rise(4.0, 9.7), 156)
    walk = {'hips': (.015, .03, -.012), 'hipsr': (2, 0, 4), 'spine': (3, 0, -4), 'head': (-4, 0, 6), 'footL': (.09, .30, 0, 7, -8), 'footR': (-.09, -.26, 0, 9, 32), 'armL': (-14, 7, 6, 24, 0, 0), 'armR': (20, 7, 6, 30, 0, 0)}
    side = {**walk, 'footL': (.10, -.24, 0, 9, 30), 'footR': (-.10, .30, 0, 7, -8), 'armL': (18, 7, 6, 28, 0, 0), 'armR': (-14, 7, 6, 22, 0, 0), 'head': (-3, 0, -10), 'hipsr': (2, 0, -4)}
    a.pose(walk); b.pose(side)
    def tick(t): g.sway(t, LOOP, .14)
    return dict(tick=tick, loop=LOOP, fps=8, still=1.)
