"""3 A quiet evening. Life happens: an ice pack, a stopped car and a call, a desk lamp."""
import math, numpy as np, bpy, core, sets as s
LOOP = 4.0
def car(x, y, yaw):
    """A plain hatchback seen softly behind her."""
    e = core.link(bpy.data.objects.new('car', None)); m = core.material('carpaint', '#7f8c8c', .3, Coat_Weight=.6); gl = core.material('glass', '#2b3638', .08); rb = core.material('tyre', '#2c3130', .8); ps = []
    prof = np.array([(-2.05, .38), (-2.08, .62), (-2.02, .82), (-1.2, .93), (-.55, 1.36), (.3, 1.46), (1.15, 1.40), (1.72, 1.05), (1.98, .98), (2.02, .60), (1.98, .36)]); from scipy.interpolate import splprep, splev
    tck, _ = splprep(prof.T, s=.002, k=3); P = np.array(splev(np.linspace(0, 1, 120), tck)).T; rows = []
    for w in np.linspace(-1, 1, 31): k = 1 - .16 * abs(w) ** 5; rows.append(np.c_[P[:, 0] * (1 - .05 * abs(w) ** 4), np.full(120, w * .86) * (1 - .22 * np.clip((P[:, 1] - .85) / .6, 0, 1)), .36 + (P[:, 1] - .36) * k])
    G = np.array(rows); o = s.grid(G[..., 0], G[..., 1], G[..., 2], 'carbody'); o.data.materials.append(m); o.data.materials.append(gl); ps.append(o)
    for sd in (0, -1):
        c = G[sd]; f = s.grid(np.stack([c[:, 0], c[::-1, 0]]) * .5 + np.stack([c[:, 0], c[:, 0]]) * .5, np.full((2, 120), c[0, 1]), np.stack([c[:, 2], np.full(120, .36)]), 'side'); f.data.materials.append(m); ps.append(f)
    win = np.array([(-.95, .98), (-.45, 1.31), (.28, 1.38), (1.02, 1.32), (1.36, 1.02)])
    for sd in (-1, 1): q = s.grid(np.stack([win[:, 0], win[:, 0]]), np.stack([np.full(5, sd * .845), sd * (.86 - .19 * np.clip((win[:, 1] - .85) / .6, 0, 1) + .005)]), np.stack([np.full(5, .97), win[:, 1]]), 'window'); q.data.materials.append(gl); ps.append(q)
    for wx in (-1.3, 1.28):
        for sd in (-1, 1): ps.append(s.rod((wx, sd * .70, .31), (wx, sd * .885, .31), .31, rb, sides=48)); ps.append(s.rod((wx, sd * .80, .31), (wx, sd * .892, .31), .19, core.material('hub', '#a9adaa', .35, Metallic=.8), sides=32))
    lamps = [];
    for px in (-2.0, 1.95):
        for sd in (-1, 1): lm = s.box((.06, .22, .10), (px, sd * .62, .72), core.material('hazard', '#d98a3a', .4), .02); ps.append(lm)
    for p in ps: p.parent = e
    e.location = (x, y, 0); e.rotation_euler = (0, 0, math.radians(yaw)); b = bpy.data.materials['hazard'].node_tree.nodes['Principled BSDF']; b.inputs['Emission Color'].default_value = (*core.rgb('#ffa64d'), 1); return e, b
def desk(x, y):
    w = s.wood('desktop', '#a88660', '#86673f'); s.box((.72, 1.35, .035), (x, y, .73), w, .006); st = core.material('deskleg', '#4c4f4c', .5, Metallic=.5)
    for a in (-1, 1):
        for b in (-1, 1): s.rod((x + a * .30, y + b * .6, 0), (x + a * .30, y + b * .6, .72), .016, st)
    dk = core.material('screen', '#262d2f', .4); s.box((.03, .60, .36), (x + .22, y + .12, 1.03), dk, .008, (0, 0, -8)); s.rod((x + .24, y + .12, .75), (x + .24, y + .12, .95), .016, st); s.box((.18, .22, .012), (x + .22, y + .12, .752), st, .004); s.box((.13, .40, .018), (x - .16, y + .06, .758), core.material('keys', '#cfcabd', .7), .004)
    for k in range(4): s.box((.30, .21, .012), (x + .05, y - .46, .755 + k * .0125), core.material('paper', '#e9e4d6', .9), .001, (0, 0, (-4, 5, -2, 7)[k]))
    lampm = core.material('lampshade', '#3f5a52', .5); s.lathe([(0, 0), (.085, 0), (.085, .014), (0, .016)], core.material('lampbase', '#3c4a48', .5)).location = (x + .22, y - .32, .75); s.tube([(x + .22, y - .32, .76), (x + .24, y - .32, 1.02), (x + .16, y - .30, 1.22), (x + .04, y - .26, 1.24)], .008, lampm)
    sh = s.lathe([(.024, .10), (.034, .09), (.085, 0), (.080, 0), (.030, .085)], lampm); sh.location = (x + .02, y - .25, 1.15); core.area((x + .02, y - .25, 1.15), (x - .02, y - .20, .7), .10, 11, '#ffc27d', spread=140); return
def build():
    s.world('#a4aeb2', '#6a7a84', .72, 0, .5, sun=((.9, 1, .05), '#e2b48c', .30, 50)); s.view(8.7, 46, 1.14, focus=8.4, fstop=2.0)
    s.ground(None, '#8b8a82', '#7b7b75', 9, 48, .15, 9); s.ridge(70, 8, 3, '#5f6d72', 20, 110, .8); core.area((-4, -7, 6), (0, 0, 1), 5, 230, '#b9c8d4'); core.area((6, 5, 4), (1, 0, 1), 3, 240, '#f0c79c')
    x = -2.2; desk(x + .62, .2); s.chair(x - .02, .2, -90); h = core.Person('hiker', 'mid', outfit='office').place(x, .2, 0, 90)
    s.bench(.1, .35, 1.3); p = core.Person('player', 'mid').place(.1, .42, 0, 12)
    c, hz = car(2.75, 2.5, 6); d = core.Person('dancer', 'mid', outfit='day').place(1.85, .25, 0, -28)
    ice = s._mesh('primitive_ico_sphere_add', 'ice', core.material('icepack', '#c3d6dc', .45, Subsurface_Weight=.2), subdivisions=4, radius=1); ice.scale = (.085, .10, .038); ph = s.box((.072, .150, .008), (0, 0, 0), core.material('phone', '#23292b', .3), .003)
    sit = {'hips': (0, 0, -.35), 'hipsr': (6, 0, 0), 'spine': (30, 0, -6), 'head': (14, 0, -6), 'footL': (.16, .46, 0, 10, 0), 'footR': (-.18, .80, 0, 10, -12), 'handR': (-.17, .52, .70), 'palmR': (0, .1, -1), 'pointR': (.35, 1, -.1), 'handL': (.02, .50, .66), 'palmL': (-.7, -.2, -.6), 'pointL': (-.6, .8, -.2), 'elbowL': (.7, -.3, -.5), 'elbowR': (-.8, -.3, -.4), 'curlR': .3, 'curlL': .3}
    call = {'hips': (.03, 0, -.005), 'hipsr': (0, -3, 0), 'spine': (4, 2, -6), 'head': (12, -6, -10), 'footL': (.12, .10, 0, 14, 0), 'footR': (-.11, .02, 0, 12, 0), 'handR': (-.115, .10, 1.50), 'palmR': (1, -.1, 0), 'pointR': (.1, -.25, 1), 'elbowR': (-.55, .35, -.9), 'curlR': .55, 'handL': (-.10, .20, 1.06), 'palmL': (-.3, -1, 0), 'pointL': (-1, .15, .1), 'elbowL': (.7, -.1, -.8)}
    work = {'hips': (0, 0, -.33), 'hipsr': (4, 0, 0), 'spine': (20, 0, 0), 'head': (4, 0, 0), 'footL': (.13, .34, 0, 6, 0), 'footR': (-.13, .26, 0, 6, 0), 'handL': (.12, .46, .80), 'handR': (-.10, .22, 1.24), 'elbowR': (-.4, .7, -.8), 'palmR': (.3, -1, .1), 'pointR': (.5, .2, 1), 'palmL': (0, 0, -1), 'pointL': (-.3, 1, -.05), 'elbowL': (.6, -.3, -.6), 'curlL': .3, 'curlR': .4}
    p.pose(sit); p.stick(ice, 'shinR'); d.attach(ph, 'handR', (0, .02, -.004))
    def tick(t):
        br = s.wave(t, LOOP); slow = s.wave(t, LOOP, 1, .3); p.pose(s.add(sit, spine=(1.6 * br, 0, 0), head=(2 * slow, 0, 0), shrug=.004 * br)); d.pose(s.add(call, spine=(br, 0, 1.5 * slow), head=(1.5 * slow, 0, 4 * slow), shrug=.004 * br, hips=(.012 * slow, 0, 0))); h.pose(s.add(work, spine=(1.2 * br, 0, 0), head=(3 * slow, 0, 0), shrug=.004 * br))
        k = p.at('shinR'); ice.parent = None; ice.location = k + core.Vector((0, -.03, .085)); ice.rotation_euler = (.35, 0, 0); hz.inputs['Emission Strength'].default_value = 1.2 + 7 * core.smooth(math.sin(2 * math.pi * t / (LOOP / 4)), -.1, .5)
    return dict(tick=tick, loop=LOOP, fps=8, still=.35)
