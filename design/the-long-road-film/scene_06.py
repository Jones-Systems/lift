"""6 What was put away: the ball on a shelf, the shoes on a hook, the boots by the door."""
import math, numpy as np, bpy, core, sets as s, random
LOOP = 4.0
def slipper(e, m, at, turn):
    """A soft ballet slipper made of a sole curve and an upper."""
    t = np.linspace(0, 1, 26); a = np.linspace(-math.pi / 2, math.pi * 1.5, 41); L = .235; W = .036 * (np.sin(np.pi * np.clip(t * .94 + .04, 0, 1)) ** .45) * (.82 + .3 * t); H = np.where(t < .42, .056 - .028 * core.smooth(t, .05, .42), .028 + .012 * np.sin(np.pi * np.clip((t - .42) / .58, 0, 1))) * np.sin(np.pi * np.clip(t * .97 + .015, 0, 1)) ** .3
    X = np.outer(W, np.cos(a)); Z = np.outer(H, (np.sin(a) + 1) / 2); Y = np.repeat((t * L)[:, None], 41, 1); open_ = (t > .06) & (t < .60); up = (np.sin(a) > .55); Z = np.where(np.outer(open_, up), Z * .30, Z); o = s.grid(X, Y, Z, 'slipper'); o.data.materials.append(m); o.modifiers.new('sub', 'SUBSURF').render_levels = 2; o.parent = e; o.location = at; o.rotation_euler = [math.radians(v) for v in turn]; return o
def boot(e, m, sole, at, turn):
    x = link = core.link(bpy.data.objects.new('boot', None)); t = np.linspace(0, 1, 30); a = np.linspace(0, 2 * math.pi, 41); L = .30; w = .049 * np.sin(np.pi * np.clip(t * .92 + .05, 0, 1)) ** .38 * (.86 + .24 * core.smooth(t, .3, .75)); h = np.where(t < .45, .10, .10 - .038 * core.smooth(t, .45, .95)) * np.sin(np.pi * np.clip(t * .94 + .05, 0, 1)) ** .22
    X = np.outer(w, np.cos(a)); Z = .028 + np.outer(h, np.clip(np.sin(a), 0, 1) ** .8); Y = np.repeat((t * L)[:, None], 41, 1) - .10; f = s.grid(X, Y, Z, 'foot'); f.data.materials.append(m); f.modifiers.new('sub', 'SUBSURF').render_levels = 2; ps = [f]
    z = np.linspace(.05, .20, 14); R = np.outer(.050 + .006 * np.sin((z - .05) * 40) + .006 * core.smooth(z, .17, .2), np.ones(41)); sh = s.grid(R * np.cos(a) * .92, R * np.sin(a) * 1.12 - .045 + np.outer((z - .05) * -.10, np.ones(41)), np.repeat(z[:, None], 41, 1), 'shaft'); sh.data.materials.append(m); so = sh.modifiers.new('s', 'SOLIDIFY'); so.thickness = .008; sh.modifiers.new('sub', 'SUBSURF').render_levels = 2; ps.append(sh)
    for z0, z1, k in ((0, .016, 1.08), (.016, .030, 1.12)): Y2 = np.stack([Y[:, 0]] * 2); ps.append(s.box((.01, .01, .01), (0, 0, -1), sole, 0)); o = s.grid(np.outer(np.r_[w * k, -w[::-1] * k, w[:1] * k], [1, 1]), np.outer(np.r_[(t * L * 1.03 - .105), (t * L * 1.03 - .105)[::-1], [-.105]], [1, 1]), np.outer(np.ones(61), [z0, z1]), 'sole'); o.data.materials.append(sole); ps.append(o)
    lace = core.material('lace', '#c9b893', .9)
    for i in range(6): u = i / 5; y = .075 - .115 * u; zz = .088 + .10 * u ** 1.2; ps.append(s.tube([(-.026, y, zz - .004), (0, y + .010, zz + .010), (.026, y - .006, zz - .002)], .0022, lace))
    for p in ps: p.parent = x
    x.parent = e; x.location = at; x.rotation_euler = [math.radians(v) for v in turn]; return x
def build():
    s.world('#c9c6bc', '#b9b9b2', .42, 0, .6); s.view(7.4, 48, 1.02, horizon=.6, focus=7.8, fstop=2.8); s.ground(None, '#a39a88', '#968c7a', 9, 40, .1, 9)
    wall = s.wood('oldwall', '#b7ab96', '#a29580', 1.1, .8, 'Z'); n = 0; x = -4.6; r = random.Random(4)
    while x < 4.6:
        w = r.uniform(.17, .23); 
        if not (1.05 < x + w / 2 < 2.02): s.box((w - .006, .03, 3.4), (x + w / 2, .60 + r.uniform(-.003, .003), 1.7), wall, .003)
        x += w
    s.box((1.0, .03, 1.12), (1.535, .60, 2.80), wall, .003)
    door = s.wood('door', '#8fa09a', '#7f918b', 1.0, .6, 'Z'); s.box((.93, .045, 2.12), (1.535, .60, 1.06), door, .004); fr = s.wood('frame', '#cfc6b2', '#c0b69f', 1.0, .7, 'Z'); s.box((.09, .07, 2.22), (1.03, .585, 1.11), fr); s.box((.09, .07, 2.22), (2.04, .585, 1.11), fr); s.box((1.10, .07, .09), (1.535, .585, 2.215), fr)
    for a, b in ((.55, .80), (1.62, .70)): s.box((.62, .02, b), (1.535, .572, a), door, .012)
    s.tube([(1.16, .57, 1.02), (1.16, .52, 1.02), (1.20, .50, 1.02), (1.27, .50, 1.02)], .009, core.material('brass', '#a88a55', .35, Metallic=.9))
    sh = s.wood('shelfwood', '#a27f58', '#83633f'); s.box((1.35, .30, .032), (-1.75, .43, 1.36), sh, .005)
    for q in (-2.2, -1.3): s.box((.03, .24, .16), (q, .46, 1.265), sh, .004)
    b = s.ball((-1.98, .42, 1.376 + .119)); b.rotation_euler = (.5, .3, .9); tin = core.material('tin', '#7f8b86', .45, Metallic=.4)
    for i, (px, h, q) in enumerate(((-1.62, .16, .055), (-1.48, .11, .05))): s.rod((px, .44, 1.376), (px, .44, 1.376 + h), q, tin if i else core.material('jar', '#b9b5a6', .5), sides=40)
    s.box((.20, .24, .05), (-1.27, .43, 1.401), core.material('book', '#6f5f57', .8), .003, (0, 0, 8)); s.box((.9, .025, .09), (-.05, .575, 1.62), sh, .005); peg = core.material('peg', '#7d6a50', .5)
    for q in (-.38, -.05, .28): s.tube([(q, .57, 1.62), (q, .52, 1.615), (q, .50, 1.65)], .010, peg)
    e = core.link(bpy.data.objects.new('shoes', None)); e.location = (-.05, .515, 1.64); m = core.material('satin', '#d9c3b0', .55, Sheen_Weight=.3); slipper(e, m, (-.034, -.005, -.30), (84, 6, 176)); slipper(e, m, (.036, .012, -.315), (86, -8, 190))
    for q in (-.034, .036): s.tube([(0, -.008, .012), (q * .6, -.004, -.02), (q, 0, -.052), (q * 1.1, -.01, -.075)], .0035, m).parent = e
    f = core.link(bpy.data.objects.new('boots', None)); f.location = (.62, .36, 0); lm = core.material('bootleather', '#76543a', .6); so = core.material('bootsole', '#33302c', .85); boot(f, lm, so, (-.085, 0, 0), (0, 0, 172)); boot(f, lm, so, (.06, .02, 0), (0, 0, 190)); s.box((.62, .42, .012), (.62, .33, .003), core.material('doormat', '#8d7a5c', 1.), .004)
    s.box((.10, .06, 1.12), (-.62, .54, .56), s.wood('racket', '#9b815f', '#7f674a', 1.2, .6, 'Z'), .02, (0, 8, 0)).hide_render = True
    # one soft window of light that drifts across the boards, with the shadow of leaves moving in it
    core.area((-3.5, -6, 4.8), (0, 0, 1), 4, 70, '#dfe3e2'); l = core.area((3.4, -3.6, 3.0), (-.6, .6, 1.05), (.8, 1.2), 62, '#ffd9a4', spread=34); bars = core.material('bar', '#333333', .9); z = l.location.copy(); hold = core.link(bpy.data.objects.new('gobo', None)); hold.rotation_euler = l.rotation_euler; hold.location = z + (core.Vector((-.6, .6, 1.05)) - z).normalized() * 1.5
    o = s.box((.035, 2, .01), (0, 0, 0), bars, 0); o.parent = hold; o2 = s.box((2, .035, .01), (0, 0, 0), bars, 0); o2.parent = hold
    for q in (o, o2): q.visible_camera = False
    def tick(t): v = s.wave(t, LOOP); l.data.energy = 62 * (1 + .10 * v); hold.location.z = z.z + (core.Vector((-.6, .6, 1.05)) - z).normalized().z * 1.5 + .012 * v; e.rotation_euler = (0, math.radians(1.6 * s.wave(t, LOOP, 1, .2)), math.radians(3 * v))
    return dict(tick=tick, loop=LOOP, fps=5, still=1., wind=True, cloth=False)
