"""3 A quiet evening. Life happens: an ice pack, a stopped car and a call, a desk lamp."""
import math, numpy as np, bpy, core, sets as s
from props import car, desk_chair
LOOP = 4.0
def desk(x, y):
    w = s.wood('desktop', '#a88660', '#86673f'); s.box((.72, 1.35, .035), (x, y, .73), w, .006); st = core.material('deskleg', '#4c4f4c', .5, Metallic=.5)
    for a in (-1, 1):
        for b in (-1, 1): s.rod((x + a * .30, y + b * .6, 0), (x + a * .30, y + b * .6, .72), .016, st)
    dk = core.material('screen', '#262d2f', .4); s.box((.03, .60, .36), (x + .22, y + .12, 1.03), dk, .008, (0, 0, -8)); s.rod((x + .24, y + .12, .75), (x + .24, y + .12, .95), .016, st); s.box((.18, .22, .012), (x + .22, y + .12, .752), st, .004); s.box((.13, .40, .018), (x - .16, y + .06, .758), core.material('keys', '#cfcabd', .7), .004)
    for k in range(4): s.box((.30, .21, .012), (x + .05, y - .46, .755 + k * .0125), core.material('paper', '#e9e4d6', .9), .001, (0, 0, (-4, 5, -2, 7)[k]))
    lampm = core.material('lampshade', '#3f5a52', .5); s.lathe([(0, 0), (.085, 0), (.085, .014), (0, .016)], core.material('lampbase', '#3c4a48', .5)).location = (x + .22, y - .32, .75); s.tube([(x + .22, y - .32, .76), (x + .24, y - .32, 1.02), (x + .16, y - .30, 1.22), (x + .04, y - .26, 1.24)], .008, lampm)
    sh = s.lathe([(.024, .10), (.034, .09), (.085, 0), (.080, 0), (.030, .085)], lampm); sh.location = (x + .02, y - .25, 1.15); core.area((x + .02, y - .25, 1.15), (x - .02, y - .20, .7), .10, 4.5, '#ffd7a8', spread=140); return
def build():
    s.world('#b9bdbc', '#8795a0', .98, 0, .5, sun=((.9, 1, .05), '#e2b48c', .30, 50)); s.view(8.7, 46, 1.14, focus=8.4, fstop=2.0)
    s.ground(None, '#8b8a82', '#7b7b75', 9, 48, .15, 9); s.ridge(70, 8, 3, '#5f6d72', 20, 110, .8); core.area((-4, -7, 6), (0, 0, 1), 5, 400, '#dcd9d2'); core.area((6, 5, 4), (1, 0, 1), 3, 330, '#f0c79c')
    x = -2.2; desk(x + .62, .2); desk_chair(x - .02, .2, 90); h = core.Person('hiker', 'mid', outfit='office', tint={'sage': '#545a40'}).place(x, .2, 0, 90)
    s.bench(.1, .35, 1.3); p = core.Person('player', 'mid').place(.1, .42, 0, 12)
    c, hz = car(2.75, 2.5, 6); d = core.Person('dancer', 'mid', outfit='day').place(1.85, .25, 0, -16)
    ice = s._mesh('primitive_ico_sphere_add', 'ice', core.material('icepack', '#c3d6dc', .45, Subsurface_Weight=.2), subdivisions=4, radius=1); ice.scale = (.085, .10, .038); ph = s.box((.076, .158, .010), (0, 0, 0), core.material('phone', '#23292b', .3), .003)
    sit = {'hips': (0, 0, -.35), 'hipsr': (6, 0, 0), 'spine': (30, 0, -6), 'head': (14, 0, -6), 'footL': (.16, .46, 0, 10, 0), 'footR': (-.18, .80, 0, 10, -12), 'handR': (-.152, .455, .592), 'palmR': (0, .05, -1), 'pointR': (.25, 1, -.12), 'handL': (.128, .300, .652), 'palmL': (0, -.3, -.95), 'pointL': (-.3, .95, -.3), 'elbowL': (.7, -.3, -.5), 'elbowR': (-.8, -.3, -.4), 'curlR': .3, 'curlL': .3}
    call = {'hips': (.03, 0, -.005), 'hipsr': (0, -3, 0), 'spine': (4, 2, -6), 'head': (12, -6, -10), 'footL': (.12, .10, 0, 14, 0), 'footR': (-.11, .02, 0, 12, 0), 'handR': (-.110, .060, 1.44), 'palmR': (1, -.1, 0), 'pointR': (.12, -.22, 1), 'elbowR': (-.42, 1, -.75), 'curlR': .55, 'handL': (-.10, .20, 1.06), 'palmL': (-.3, -1, 0), 'pointL': (-1, .15, .1), 'elbowL': (.7, -.1, -.8), 'curlL': .35}
    work = {'hips': (0, 0, -.33), 'hipsr': (4, 0, 0), 'spine': (26, 0, 0), 'head': (10, 0, 6), 'footL': (.13, .34, 0, 6, 0), 'footR': (-.13, .26, 0, 6, 0), 'handL': (.12, .46, .80), 'handR': (-.13, .44, .80), 'elbowR': (-.6, -.3, -.6), 'palmR': (0, 0, -1), 'pointR': (.3, 1, -.05), 'palmL': (0, 0, -1), 'pointL': (-.3, 1, -.05), 'elbowL': (.6, -.3, -.6), 'curlL': .35, 'curlR': .35}
    p.pose(sit); p.stick(ice, 'shinR'); d.attach(ph, 'handR', (0, .058, -.004))
    def tick(t):
        br = s.wave(t, LOOP); slow = s.wave(t, LOOP, 1, .3); p.pose(s.add(sit, spine=(1.6 * br, 0, 0), head=(2 * slow, 0, 0), shrug=.004 * br)); d.pose(s.add(call, spine=(br, 0, 1.5 * slow), head=(1.5 * slow, 0, 4 * slow), shrug=.004 * br, hips=(.012 * slow, 0, 0))); h.pose(s.add(work, spine=(1.2 * br, 0, 0), head=(3 * slow, 0, 0), shrug=.004 * br))
        k = p.at('shinR'); ice.parent = None; ice.location = k + core.Vector((0, -.03, .085)); ice.rotation_euler = (.35, 0, 0); hz.inputs['Emission Strength'].default_value = 1.2 + 7 * core.smooth(math.sin(2 * math.pi * t / (LOOP / 4)), -.1, .5)
    return dict(tick=tick, loop=LOOP, fps=6, still=.35)
