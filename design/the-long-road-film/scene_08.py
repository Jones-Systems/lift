"""8 Clear morning. At forty, at sixty, at eighty."""
import math, numpy as np, bpy, core, sets as s
LOOP = 4.0
def build():
    s.world('#fbe8c6', '#b4cbd0', .95, .01, .30, sun=((-.8, 1, .2), '#ffdca0', .55, 60)); s.view(10.6, 46, 1.2, focus=10.4, fstop=4); s.ground(None, '#bdab7f', '#ab9f70', 10, 56, .15, 9); s.ridge(70, 9, 3, '#8fa08c', 20, 110, .86); core.sun((.6, .5, -.6), 4.0, '#ffe6bd', 4); core.area((-5, -7, 6), (0, 0, 1), 5, 260, '#e6edef')
    g = s.Grass(52000, (-6.5, 6.5), (-5.0, 12), None, keep=lambda X, Y, r: ~(((X + 2.2) ** 2 + Y ** 2 * 1.6 < 1.1) | ((X - .2) ** 2 + Y ** 2 * 1.4 < 1.4) | ((X - 2.6) ** 2 + Y ** 2 * 1.6 < 1.2)), near=10, far=45, color=('#8f9152', '#d3c181')); st = core.material('barsteel', '#5b615f', .4, Metallic=.7)
    a = core.Person('player', 'mid', outfit='gym', tint={'ochre': '#5f7768'}, ease=.7).place(-2.2, 0, 0, 0); b = core.Person('partner', 'older', outfit='gym', tint={'fog': '#96604a'}, ease=1).place(.2, .1, 0, -20); c = core.Person('hiker', 'older', outfit='gym', tint={'sage': '#545a40'}, ease=1).place(2.6, .05, 0, -16)
    H = 2.42
    for q in (-2.98, -1.42): s.rod((q, .0, 0), (q, .0, H + .05), .032, st)
    s.rod((-2.98, 0, H), (-1.42, 0, H), .017, st); bar = core.link(bpy.data.objects.new('bar', None)); ps = [s.rod((-.80, 0, 0), (.80, 0, 0), .0145, core.material('chrome', '#b9bab6', .3, Metallic=1.))]
    for sd in (-1, 1): ps += [s.rod((sd * .60, 0, 0), (sd * .645, 0, 0), .185, core.material('plate', '#363c3b', .55), sides=56), s.rod((sd * .648, 0, 0), (sd * .68, 0, 0), .14, core.material('plate2', '#444a48', .55), sides=56)]
    for p in ps: p.parent = bar
    k = s.kettlebell((2.6, -.12, 0), .085)
    def pull(u): e = core.smooth(u, 0, 1); return {'hips': (0, -.02, .02 + .50 * e), 'spine': (-6 * e, 0, 0), 'head': (-10, 0, 0), 'legL': (12, 4, 0, 46, 24), 'legR': (6, 4, 0, 60, 24), 'handL': (.30, .0, H - .0), 'handR': (-.30, .0, H), 'palmL': (0, 1, 0), 'palmR': (0, 1, 0), 'pointL': (0, .1, 1), 'pointR': (0, .1, 1), 'elbowL': (.6, .1, -1), 'elbowR': (-.6, .1, -1), 'curlL': 1., 'curlR': 1.}
    def lift(u): e = core.smooth(u, 0, 1); return {'hips': (0, -.33 * (1 - e), -.27 * (1 - e)), 'hipsr': (52 * (1 - e), 0, 0), 'spine': (4, 0, 0), 'head': (-30 * (1 - e), 0, 0), 'footL': (.12, .06, 0, 10, 0), 'footR': (-.12, .06, 0, 10, 0), 'handL': (.24, .19 - .02 * e, .20 + .56 * e), 'handR': (-.24, .19 - .02 * e, .20 + .56 * e), 'palmL': (0, -1, 0), 'palmR': (0, -1, 0), 'pointL': (0, 0, -1), 'pointR': (0, 0, -1), 'elbowL': (.5, -.8, 0), 'elbowR': (-.5, -.8, 0), 'curlL': 1., 'curlR': 1.}
    def bell(u): e = core.smooth(u, 0, 1); return {'hips': (0, -.30 * (1 - e), -.26 * (1 - e)), 'hipsr': (48 * (1 - e), 0, 0), 'spine': (4, 0, 0), 'head': (-28 * (1 - e) - 2, 0, 0), 'footL': (.16, .06, 0, 16, 0), 'footR': (-.16, .06, 0, 16, 0), 'handL': (.042, .16 + .03 * e, .245 + .49 * e), 'handR': (-.042, .16 + .03 * e, .245 + .49 * e), 'palmL': (-.25, -1, 0), 'palmR': (.25, -1, 0), 'pointL': (-.25, 0, -1), 'pointR': (.25, 0, -1), 'elbowL': (.7, -.6, 0), 'elbowR': (-.7, -.6, 0), 'curlL': 1., 'curlR': 1.}
    def tick(t):
        g.sway(t, LOOP); u = lambda ph: .5 - .5 * math.cos(2 * math.pi * (t / LOOP + ph)); a.pose(pull(u(0))); b.pose(lift(u(.30))); c.pose(bell(u(.07))); L, R = b.at('palmL'), b.at('palmR'); bar.location = (L + R) / 2; d = L - R; bar.rotation_euler = (0, 0, math.atan2(d.y, d.x)); L, R = c.at('palmL'), c.at('palmR'); q = (L + R) / 2; k.location = (q.x, q.y, max(q.z - .243, 0)); k.rotation_euler = (0, 0, math.radians(-16))
    return dict(tick=tick, loop=LOOP, fps=8, still=1.4, movers=[bar, k])
