"""5 Her back says no; on the trail, the others wait."""
import math, numpy as np, bpy, core, sets as s
LOOP = 3.0
def rise(x, y): return .95 * core.smooth(-x, -.3, 3.2) * core.smooth(y, -1.5, 5) + .9 * core.smooth(y, 6, 30) * core.smooth(-x, -3, 9) + .03 * s._noise(x * .8, y * .8, 4)
PADS = [(2.2, -.4, 1.7, 1.3)]
rise = s.flat(rise, *PADS)
def build():
    s.world('#cfd0ca', '#a6adad', .95, 0, .5); s.view(9.0, 46, 1.08, focus=8.0, fstop=2.4)
    s.ground(rise, '#a19c85', '#8f8c77', 10, 52); s.ridge(70, 9, 3, '#7a8582', 20, 110, .86); core.area((-4, -6, 6), (0, 0, 1), 6, 330, '#e6e9e8'); s.boards(2.2, -.4, 3.4, 2.6); s.barre(.75, 3.55, -.08)
    g = s.Grass(70000, (-6, 6), (-5.2, 12), rise, keep=s.off(*PADS), near=10, far=45, color=('#7e7d5b', '#aba47c'))
    h = core.Person('hiker', 'mid', pack=True).place(-1.75, -.9, rise(-1.75, -.9), 48); b = core.Person('partner', 'mid', pack=True).place(-3.15, 4.4, rise(-3.15, 4.4), 8); c = core.Person('player', 'mid', outfit='day').place(-2.2, 5.2, rise(-2.2, 5.2), -14); d = core.Person('dancer', 'mid').place(2.05, -.6, .004, -58); k = s.pole(1.08); h.attach(k, 'handR', turn=(0, 0, 0)); k.parent = None
    stop = {'hips': (0, -.10, -.07), 'hipsr': (24, 0, 0), 'spine': (14, 0, -4), 'head': (-14, 0, 6), 'footL': (.13, .22, .03, 12, 0), 'footR': (-.13, -.16, -.03, 14, 0), 'handL': (.16, .22, .74), 'palmL': (0, -.4, -1), 'pointL': (-.2, 1, -.6), 'elbowL': (.7, -.6, .1), 'handR': (-.30, .46, 1.04), 'palmR': (1, 0, 0), 'pointR': (0, 1, 0), 'elbowR': (-.7, -.5, -.5), 'curlR': 1.}
    wait = {'hips': (.03, 0, 0), 'hipsr': (0, -2, 0), 'footL': (.13, .08, 0, 14, 0), 'footR': (-.13, .0, 0, 14, 0), 'handL': (.17, .06, 1.03), 'elbowL': (1, -.4, -.1), 'palmL': (-1, .1, 0), 'armR': (4, 8, 12, 14, 0, 0)}; wait2 = {'hips': (-.02, 0, 0), 'footL': (.14, .04, 0, 14, 0), 'footR': (-.14, .08, 0, 14, 0), 'armL': (4, 8, 12, 14, 0, 0), 'armR': (4, 8, 12, 14, 0, 0)}
    sore = {'hips': (0, .03, -.01), 'hipsr': (-3, 0, 0), 'spine': (9, 0, 6), 'head': (18, 4, 6), 'footL': (.09, .06, 0, 28, 0), 'footR': (-.09, -.02, 0, 28, 0), 'handR': (-.42, .34, 1.075), 'palmR': (0, 0, -1), 'pointR': (-.5, 1, 0), 'elbowR': (-.6, -.6, -.6), 'curlR': .55, 'handL': (.075, -.125, 1.05), 'palmL': (-.1, 1, 0), 'pointL': (-.6, .1, -.8), 'elbowL': (.9, -.5, 0), 'curlL': .15}
    def tick(t):
        br = s.wave(t, LOOP, 1); br2 = s.wave(t, LOOP, 2); g.sway(t, LOOP, .12); h.pose(s.add(stop, spine=(2.2 * br2, 0, 0), shrug=.010 * br2)); b.pose(s.add(wait, spine=(br, 0, 0), head=(0, 0, 5 * br))); c.pose(s.add(wait2, spine=(br, 0, 0), head=(0, 0, -4 * br))); d.pose(s.add(sore, spine=(1.5 * br, 0, 0), head=(2 * br, 0, 0), shrug=.004 * br)); q = h.at('palmR'); k.location = q; k.rotation_euler = (.06, 0, 0)
    return dict(tick=tick, loop=LOOP, fps=6, still=.5)
