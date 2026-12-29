"""2 Clear midday. Full strength: a summit, a jump shot, a leap."""
import math, numpy as np, bpy, core, sets as s
LOOP = 3.0
def rise(x, y): return 1.22 * core.smooth(-x, 1.3, 3.1) * (1 - .25 * core.smooth(y, 3, 16)) + .7 * core.smooth(y, 10, 45) * core.smooth(-x, -4, 12) + .03 * s._noise(x * .8, y * .8, 4)
PADS = [(-.35, 1.2, 2.3, 1.8), (3.15, -.7, 1.1, .9)]
rise = s.flat(rise, *PADS)
def build():
    s.world('#eef0e2', '#74a9c6', .95, .01, .27); s.view(13.6, 45, .95)
    s.ground(rise, '#a9a678', '#8f9868', 10, 66); s.ridge(70, 10, 3, '#73897f', 20, 120, .82); s.ridge(110, 20, 8, '#8aa0a3', 20, 150, .9)
    core.sun((.55, .55, -.62), 4.6, '#fff0d8', 3); core.area((-5, -8, 7), (0, 0, 1), 5, 260, '#e3edf2')
    s.court(-.35, 1.2, 4.6, 3.6, '#7f938f', arc=[(1.45, 2.3, 2.4, 130, 240)]); s.hoop(1.45, 2.3, -52); s.boards(3.15, -.7, 2.2, 1.8)
    g = s.Grass(100000, (-7, 7), (-8, 14), rise, keep=s.off(*PADS, (-3.3, .5, 1.2, .8)), near=10, far=55, color=('#7f8a50', '#b7b577'))
    k = s.rock((-3.35, .6, .38), (1.38, 1.0, 1.08), 5); s.rock((-4.9, 1.5, .8), (.8, .6, .6), 9)
    a = core.Person('hiker', 'young', pack=True).place(-2.9, .4, s.top(k, -2.9, .4) - .03, 34); b = core.Person('partner', 'young', pack=True).place(-3.65, .6, s.top(k, -3.65, .6) - .03, 30)
    p = core.Person('player', 'young').place(-.75, .9, 0, 82); d = core.Person('dancer', 'young').place(3.15, -.6, .005, 62); ball = s.ball()
    open_ = {'hips': (-.02, 0, 0), 'hipsr': (0, 3, 0), 'spine': (-3, 0, 4), 'head': (-5, 0, -24), 'footL': (.12, .10, 0, 14, 0), 'footR': (-.12, -.04, 0, 14, 0), 'handL': (.15, .14, 1.26), 'elbowL': (.6, -.1, -.8), 'palmL': (-.6, -.7, 0), 'curlL': .9, 'armR': (5, 9, 12, 16, 0, 0), 'curlR': .3}
    look = {'hips': (.03, 0, 0), 'hipsr': (0, -2, 0), 'spine': (-3, 0, 6), 'head': (-4, 0, 16), 'footL': (.13, .12, 0, 14, 0), 'footR': (-.13, -.08, 0, 14, 0), 'handL': (.17, .06, 1.02), 'elbowL': (1, -.4, -.1), 'palmL': (-1, .1, 0), 'armR': (6, 10, 12, 18, 0, 0)}
    load = {'hips': (0, -.10, -.26), 'hipsr': (20, 0, 0), 'spine': (12, 0, 0), 'head': (-24, 0, 0), 'legL': (74, 6, 4, 84, 0), 'legR': (74, 6, 4, 84, 0), 'handL': (.10, .40, 1.16), 'handR': (-.10, .36, 1.16), 'elbowL': (.6, -.2, -.8), 'elbowR': (-.4, -.2, -.9), 'palmL': (-1, .2, .1), 'palmR': (.3, .8, .4), 'curlL': .2, 'curlR': .2}
    rise_ = {'hips': (0, .02, .30), 'hipsr': (0, 0, 0), 'spine': (-2, 0, 0), 'head': (-20, 0, 0), 'legL': (10, 5, 4, 18, 42), 'legR': (6, 4, 4, 26, 42), 'handL': (.12, .30, 2.36), 'handR': (-.08, .22, 2.40), 'elbowL': (.7, .5, -.6), 'elbowR': (-.3, .9, -.4), 'palmL': (-1, .1, .2), 'palmR': (.2, .7, .8)}
    loose = {'hips': (0, .03, .34), 'hipsr': (0, 0, 0), 'spine': (-3, 0, 0), 'head': (-22, 0, 0), 'legL': (6, 5, 4, 12, 46), 'legR': (2, 4, 4, 20, 46), 'handL': (.20, .30, 2.28), 'handR': (-.10, .42, 2.62), 'elbowL': (.7, .5, -.6), 'elbowR': (-.3, .9, -.4), 'palmL': (-1, .1, .2), 'palmR': (0, .7, -.75)}
    land = {'hips': (0, -.04, -.16), 'hipsr': (12, 0, 0), 'spine': (6, 0, 0), 'head': (-24, 0, 0), 'legL': (52, 6, 4, 62, 0), 'legR': (52, 6, 4, 62, 0), 'handL': (.26, .36, 1.50), 'handR': (-.16, .50, 1.95), 'elbowL': (.7, .1, -.6), 'elbowR': (-.4, .6, -.6), 'palmL': (-1, .1, .2), 'palmR': (0, .6, -.8)}
    shot = core.track([(0, load), (.55, rise_), (.85, loose), (1.05, {**loose, 'hips': (0, .03, .27)}), (1.35, land), (2.0, {**land, 'hips': (0, -.02, -.08), 'legL': (30, 6, 4, 36, 0), 'legR': (30, 6, 4, 36, 0), 'handL': (.16, .46, 1.36), 'handR': (-.16, .46, 1.36), 'palmL': (-.7, .5, .3), 'palmR': (.7, .5, .3)}), (2.45, {'handL': (.13, .44, 1.28), 'handR': (-.13, .44, 1.28), 'hips': (0, -.03, -.10), 'legL': (36, 6, 4, 43, 0), 'legR': (36, 6, 4, 43, 0)}), (3.0, load)], loop=LOOP)
    prep = {'hips': (0, 0, -.16), 'hipsr': (0, 0, 0), 'legL': (10, 34, 48, 58, 0), 'legR': (10, 34, 48, 58, 0), 'armL': (30, 14, 40, 34, 0, 0), 'armR': (30, 14, 40, 34, 0, 0), 'spine': (2, 0, 0), 'head': (0, 0, 0), 'curlL': .12, 'curlR': .12}
    leap = {'hips': (0, 0, .44), 'hipsr': (-4, 0, 0), 'legL': (84, 6, 24, 3, 58), 'legR': (-72, 8, 24, 6, 58), 'armL': (118, 34, 8, 14, 0, 0), 'armR': (68, 82, 0, 12, 0, 0), 'spine': (-10, 0, 0), 'head': (-8, 0, -10)}
    fly = core.track([(0, prep), (.5, {'hips': (0, 0, .12), 'legL': (12, 12, 40, 4, 50), 'legR': (-10, 12, 40, 4, 50), 'armL': (70, 22, 20, 24, 0, 0), 'armR': (50, 40, 20, 24, 0, 0)}), (.95, leap), (1.25, s.add(leap, hips=(0, 0, .0))), (1.7, {'hips': (0, 0, .10), 'legL': (22, 14, 40, 6, 48), 'legR': (-18, 14, 40, 6, 48), 'armL': (90, 50, 10, 20, 0, 0), 'armR': (60, 74, 10, 20, 0, 0)}), (2.05, prep), (2.5, s.add(prep, hips=(0, 0, .03))), (3.0, prep)], loop=LOOP)
    def tick(t):
        br = s.wave(t, LOOP); g.sway(t, LOOP, .13); a.pose(s.add(open_, spine=(-br * 1.4, 0, 0), shrug=.006 * br, head=(0, 0, 5 * br))); b.pose(s.add(look, spine=(br * .8, 0, 0), shrug=.004 * br, head=(0, 0, 6 * s.wave(t, LOOP, 1, .3)))); p.pose(shot(t)); d.pose(fly(t))
        bpy.context.view_layer.update(); L, R = p.at('palmL'), p.at('palmR'); hold = (L + R) / 2; tt = t % LOOP; F = p.rig.matrix_basis.to_3x3() @ core.Vector((0, -1, 0))
        if tt < .72: ball.location = hold + core.Vector((0, 0, .06 * core.smooth(tt, .2, .5)))
        elif tt < 2.05: u = tt - .72; ball.location = REL[0] + F * 2.5 * u + core.Vector((0, 0, 3.0 * u - 1.9 * u * u)) if (REL or REL.append(hold.copy() + core.Vector((0, 0, .06)))) is None or REL else hold
        else: u = core.smooth(tt, 2.05, 2.4); ball.location = (hold + F * 2.6 + core.Vector((0, 0, -.5))) * (1 - u) + hold * u; ball.location.z += .5 * math.sin(math.pi * u)
        ball.rotation_euler = (-tt * 5, 0, 0)
    REL = []
    tick(.72); 
    return dict(tick=tick, loop=LOOP, fps=12, still=.92, movers=[ball])
