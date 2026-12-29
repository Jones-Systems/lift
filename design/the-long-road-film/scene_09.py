"""9 At home. Nothing extreme: a dumbbell, a chair, a mat."""
import math, numpy as np, bpy, core, sets as s
LOOP = 4.0
def build():
    s.world('#ebe6da', '#dcdcd4', .8, 0, .6); s.view(8.6, 46, 1.14, focus=8.4, fstop=3.2); s.boards(0, -2, 16, 9, .003, '#c4a57d', '#ab8a62', .16, 9, 40); s.ground(None, '#c4a57d', '#ab8a62', 9, 40, .1, 9); core.area((-4, -7, 5), (0, 0, 1), 5, 265, '#f6eee2'); core.area((5, -5, 4), (0, 0, 1), 4, 90, '#ffe9cc')
    # a plain plaster wall with the morning coming through a window across it
    pl = core.material('plaster', '#ddd2bd', .95); nt = pl.node_tree; n = nt.nodes
    if len(n) < 4: tx = n.new('ShaderNodeTexNoise'); tx.inputs['Scale'].default_value = 3; tx.inputs['Detail'].default_value = 9; bp = n.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = .12; bp.inputs['Distance'].default_value = .02; nt.links.new(tx.outputs['Fac'], bp.inputs['Height']); nt.links.new(bp.outputs[0], n['Principled BSDF'].inputs['Normal'])
    s.box((16, .06, 6), (0, 2.1, 3), pl, 0); s.box((16, .022, .11), (0, 2.06, .07), core.material('skirting', '#efe6d3', .6), .004)
    goal = core.Vector((1.45, 2.05, 1.3)); src = core.Vector((-4.2, -5.5, 4.3)); l = core.area(src, goal, .11, 300, '#ffd9a2', spread=46); d = (goal - src).normalized(); hold = core.link(bpy.data.objects.new('window', None)); hold.location = src + d * 3.0; hold.rotation_euler = l.rotation_euler; bar = core.material('bar', '#333333', .9)
    for w, h, x, y in ((.045, 1.3, 0, 0), (1.1, .045, 0, .12), (3, 3, -1.98, 0), (3, 3, 1.98, 0), (1.0, 2, 0, 1.55), (1.0, 2, 0, -1.55)): o = s.box((w, h, .01), (x, y, 0), bar, 0); o.parent = hold; o.visible_camera = False
    rug = core.material('rug', '#8fa39b', 1., Sheen_Weight=.4); s.box((1.9, 1.15, .014), (0.05, .1, .014), rug, .006); s.chair(-2.75, .75, 20); s.bench(3.1, .95, 1.1); s.kettlebell((1.22, .45, .008), .085, '#6a7a74'); d0 = s.dumbbell(4); d0.location = (1.32, .10, .06); d0.rotation_euler = (0, 0, .5)
    # the window lights the room, not the people: no hard patch of sun on a leg or a face
    room, frame = bpy.data.collections.new('room'), bpy.data.collections.new('frame'); [(frame if o.parent == hold else room).objects.link(o) for o in bpy.context.scene.objects if o.type == 'MESH']; l.light_linking.receiver_collection = room; l.light_linking.blocker_collection = frame
    a = core.Person('player', 'older', outfit='home', tint={'ochre': '#93621f'}, ease=1).place(-2.15, .1, .003, 22); b = core.Person('hiker', 'older', outfit='home', tint={'sage': '#545a40'}, ease=1).place(.05, .15, .02, 80); c = core.Person('dancer', 'older', outfit='home', ease=1).place(2.1, .2, .003, -24)
    for p, sd, k in ((a, 'L', 6), (a, 'R', 6), (c, 'L', 3), (c, 'R', 3)): p.attach(s.dumbbell(k), 'hand' + sd, (0, 0, -.012))
    def curl(u): return {'hips': (0, 0, -.01), 'footL': (.14, .06, 0, 12, 0), 'footR': (-.14, .06, 0, 12, 0), 'spine': (-1, 0, 0), 'head': (4, 0, 6), 'armL': (4 + 10 * u, 7, 0, 14 + 104 * u, 86, 0), 'armR': (4 + 10 * u, 7, 0, 14 + 104 * u, 86, 0), 'curlL': 1., 'curlR': 1.}
    def hinge(u): return {'hips': (0, .02 + .10 * u, -.02 - .30 * u), 'hipsr': (3 + 4 * u, 0, 0), 'spine': (2, 0, 0), 'head': (-4, 0, 0), 'footL': (.10, .42, 0, 6, 0), 'footR': (-.10, -.40, 0, 6, 42), 'armL': (8 + 6 * u, 14, 0, 20, 0, 0), 'armR': (8 + 6 * u, 14, 0, 20, 0, 0)}
    def press(u): return {'hips': (0, 0, 0), 'footL': (.12, .05, 0, 12, 0), 'footR': (-.12, .05, 0, 12, 0), 'spine': (-2, 0, 0), 'head': (-2, 0, 0), 'handL': (.25 - .05 * u, .06, 1.42 + .48 * u), 'handR': (-.25 + .05 * u, .06, 1.42 + .48 * u), 'palmL': (-.2, 1, 0), 'palmR': (.2, 1, 0), 'pointL': (0, -.25, 1), 'pointR': (0, -.25, 1), 'elbowL': (.7, .5, -1), 'elbowR': (-.7, .5, -1), 'curlL': 1., 'curlR': 1.}
    def tick(t): u = lambda ph: core.smooth(.5 - .5 * math.cos(2 * math.pi * (t / LOOP + ph)), 0, 1); a.pose(curl(u(0))); b.pose(hinge(u(.33))); c.pose(press(u(.62)))
    return dict(tick=tick, loop=LOOP, fps=8, still=1.35)
