"""6 What was put away: the ball on a shelf, the shoes on a hook, the boots by the door."""
import math, numpy as np, bpy, core, sets as s, random
from props import boots, slippers
LOOP = 4.0
def build():
    s.world('#c3c8c8', '#b2b8b8', .36, 0, .6); s.view(7.4, 61, .86, horizon=.6, focus=7.8, fstop=2.8); s.ground(None, '#a39a88', '#968c7a', 9, 40, .1, 9)
    wall = s.wood('oldwall', '#a9a498', '#949084', 1.1, .8, 'Z'); n = 0; x = -4.6; r = random.Random(4)
    while x < 4.6:
        w = r.uniform(.17, .23); 
        if not (1.05 < x + w / 2 < 2.02): s.box((w - .006, .03, 3.4), (x + w / 2, .60 + r.uniform(-.003, .003), 1.7), wall, .003)
        x += w
    s.box((1.3, .03, 1.4), (1.535, .607, 2.80), wall, .003)
    door = s.wood('door', '#8fa09a', '#7f918b', 1.0, .6, 'Z'); s.box((.96, .045, 2.175), (1.535, .60, 1.0875), door, .004); fr = s.wood('frame', '#cfc6b2', '#c0b69f', 1.0, .7, 'Z'); s.box((.09, .07, 2.168), (1.03, .585, 1.084), fr); s.box((.09, .07, 2.168), (2.04, .585, 1.084), fr); s.box((1.10, .07, .09), (1.535, .585, 2.215), fr)
    for a, b in ((.55, .80), (1.62, .70)): s.box((.62, .02, b), (1.535, .572, a), door, .012)
    s.tube([(1.16, .57, 1.02), (1.16, .52, 1.02), (1.20, .50, 1.02), (1.27, .50, 1.02)], .009, core.material('brass', '#a88a55', .35, Metallic=.9))
    sh = s.wood('shelfwood', '#a27f58', '#83633f'); s.box((1.15, .30, .032), (-1.22, .43, 1.36), sh, .005)
    for q in (-1.62, -.82): s.box((.03, .24, .16), (q, .46, 1.265), sh, .004)
    b = s.ball((-1.44, .42, 1.376 + .119)); b.rotation_euler = (.5, .3, .9); tin = core.material('tin', '#7f8b86', .45, Metallic=.4)
    for i, (px, h, q) in enumerate(((-1.12, .16, .055), (-.98, .11, .05))): s.rod((px, .44, 1.376), (px, .44, 1.376 + h), q, tin if i else core.material('jar', '#b9b5a6', .5), sides=40)
    s.box((.20, .24, .05), (-.80, .43, 1.401), core.material('book', '#6f5f57', .8), .003, (0, 0, 8)); s.box((.80, .025, .09), (.10, .575, 1.56), sh, .005); peg = core.material('peg', '#7d6a50', .5)
    for q in (-.17, .10, .37): s.tube([(q, .57, 1.56), (q, .52, 1.555), (q, .50, 1.59)], .010, peg)
    e = core.link(bpy.data.objects.new('shoes', None)); e.location = (.10, .515, 1.58); slippers(e, (0, -.012, .010))
    f = core.link(bpy.data.objects.new('boots', None)); f.location = (.62, .36, 0); boots(f); s.box((.62, .42, .012), (.62, .33, .003), core.material('doormat', '#8d7a5c', 1.), .004)
    s.box((.10, .06, 1.12), (-.62, .54, .56), s.wood('racket', '#9b815f', '#7f674a', 1.2, .6, 'Z'), .02, (0, 8, 0)).hide_render = True
    # one soft window of light that drifts across the boards, with the shadow of leaves moving in it
    core.area((-3.5, -6, 4.8), (0, 0, 1), 4, 62, '#d9e2e6'); l = core.area((3.4, -3.6, 3.0), (-.6, .6, 1.05), (.8, 1.2), 40, '#f5dfc2', spread=30); bars = core.material('bar', '#333333', .9); z = l.location.copy(); hold = core.link(bpy.data.objects.new('gobo', None)); hold.rotation_euler = l.rotation_euler; hold.location = z + (core.Vector((-.6, .6, 1.05)) - z).normalized() * 1.5
    o = s.box((.035, 2, .01), (0, 0, 0), bars, 0); o.parent = hold; o2 = s.box((2, .035, .01), (0, 0, 0), bars, 0); o2.parent = hold
    for q in (o, o2): q.visible_camera = False
    def tick(t): v = s.wave(t, LOOP); l.data.energy = 40 * (1 + .10 * v); hold.location.z = z.z + (core.Vector((-.6, .6, 1.05)) - z).normalized().z * 1.5 + .012 * v; e.rotation_euler = (0, math.radians(1.6 * s.wave(t, LOOP, 1, .2)), math.radians(3 * v))
    return dict(tick=tick, loop=LOOP, fps=5, still=1., wind=True, cloth=False)
