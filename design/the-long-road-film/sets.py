"""The place: one open landscape with a level horizon, haze, grass, distant ridges, and the plain things people use."""
import bpy, math
import numpy as np
from mathutils import Matrix, Vector
import core
from core import link, material, rgb, smooth

HAZE = {}

def world(haze, sky, strength=1., low=.0, high=.45, sun=None):
    """Backdrop and fill light. haze is the colour at the horizon, sky the colour above."""
    HAZE.update(color=rgb(haze), strength=strength)
    w = bpy.data.worlds.new('place'); bpy.context.scene.world = w; w.use_nodes = True; nt = w.node_tree; n = nt.nodes; bg = n['Background']
    tc = n.new('ShaderNodeTexCoord'); sep = n.new('ShaderNodeSeparateXYZ'); mr = n.new('ShaderNodeMapRange'); mr.interpolation_type = 'SMOOTHSTEP'; mr.inputs['From Min'].default_value = low; mr.inputs['From Max'].default_value = high
    mix = n.new('ShaderNodeMix'); mix.data_type = 'RGBA'; mix.inputs['A'].default_value = (*rgb(haze), 1); mix.inputs['B'].default_value = (*rgb(sky), 1)
    nt.links.new(tc.outputs['Generated'], sep.inputs[0]); nt.links.new(sep.outputs['Z'], mr.inputs['Value']); nt.links.new(mr.outputs[0], mix.inputs['Factor'])
    out = mix.outputs['Result']
    if sun:   # (direction the light comes from, colour, strength, width): a broad glow low in the sky, never a disc
        d, col, k, wide = sun; dot = n.new('ShaderNodeVectorMath'); dot.operation = 'DOT_PRODUCT'; dot.inputs[1].default_value = Vector(d).normalized(); nt.links.new(tc.outputs['Generated'], dot.inputs[0])
        m2 = n.new('ShaderNodeMapRange'); m2.interpolation_type = 'SMOOTHERSTEP'; m2.inputs['From Min'].default_value = math.cos(math.radians(wide)); m2.inputs['From Max'].default_value = 1.0; m2.inputs['To Max'].default_value = k
        nt.links.new(dot.outputs['Value'], m2.inputs['Value']); add = n.new('ShaderNodeMix'); add.data_type = 'RGBA'; add.blend_type = 'ADD'; add.inputs['B'].default_value = (*rgb(col), 1); nt.links.new(m2.outputs[0], add.inputs['Factor']); nt.links.new(out, add.inputs['A']); out = add.outputs['Result']
    nt.links.new(out, bg.inputs[0]); bg.inputs[1].default_value = strength; HAZE['node'] = out; return w

def hazy(mat, near=12., far=60., most=1.):
    """Fades a material into the horizon colour with distance from the camera."""
    nt = mat.node_tree; n = nt.nodes; out = next(x for x in n if x.type == 'OUTPUT_MATERIAL'); src = out.inputs['Surface'].links[0].from_socket
    cam = n.new('ShaderNodeCameraData'); mr = n.new('ShaderNodeMapRange'); mr.interpolation_type = 'SMOOTHSTEP'; mr.inputs['From Min'].default_value = near; mr.inputs['From Max'].default_value = far; mr.inputs['To Max'].default_value = most
    em = n.new('ShaderNodeEmission'); em.inputs[0].default_value = (*HAZE['color'], 1); em.inputs[1].default_value = HAZE['strength']; mix = n.new('ShaderNodeMixShader')
    nt.links.new(cam.outputs['View Distance'], mr.inputs['Value']); nt.links.new(mr.outputs[0], mix.inputs[0]); nt.links.new(src, mix.inputs[1]); nt.links.new(em.outputs[0], mix.inputs[2]); nt.links.new(mix.outputs[0], out.inputs['Surface']); return mat

def _noise(x, y, seed=0, octaves=4):
    r = np.random.default_rng(seed); z = np.zeros_like(x, float)
    for o in range(octaves):
        for _ in range(3): a, p = r.uniform(0, 2 * math.pi, 2); f = 2 ** o * r.uniform(.8, 1.25); z += np.sin((x * math.cos(a) + y * math.sin(a)) * f + p) / 2 ** o / 3
    return z

def ground_material(name, color, color2, near=14, far=70, bump=.25, scale=6., rough=.95):
    m = material(name, color, rough); nt = m.node_tree; n = nt.nodes; b = n['Principled BSDF']; tc = n.new('ShaderNodeNewGeometry')
    a = n.new('ShaderNodeTexNoise'); a.inputs['Scale'].default_value = .55; a.inputs['Detail'].default_value = 6; c = n.new('ShaderNodeTexNoise'); c.inputs['Scale'].default_value = scale; c.inputs['Detail'].default_value = 8
    mix = n.new('ShaderNodeMix'); mix.data_type = 'RGBA'; mix.inputs['A'].default_value = (*rgb(color), 1); mix.inputs['B'].default_value = (*rgb(color2), 1); r = n.new('ShaderNodeMapRange'); r.inputs['From Min'].default_value = .35; r.inputs['From Max'].default_value = .65
    for t in (a, c): nt.links.new(tc.outputs['Position'], t.inputs['Vector'])
    nt.links.new(a.outputs['Fac'], r.inputs['Value']); nt.links.new(r.outputs[0], mix.inputs['Factor']); nt.links.new(mix.outputs['Result'], b.inputs['Base Color']); bp = n.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = bump; bp.inputs['Distance'].default_value = .03; nt.links.new(c.outputs['Fac'], bp.inputs['Height']); nt.links.new(bp.outputs[0], b.inputs['Normal'])
    b.inputs['Specular IOR Level'].default_value = .2; return hazy(m, near, far)

def ground(height=None, color='#b9ad96', color2='#a89c84', near=14, far=70, bump=.25, scale=6., x=(-40, 40), y=(-12, 90), fine=(220, 160)):
    """A wide ground sheet. height(x, y) -> z shapes it; everything beyond `far` melts into the horizon."""
    u = np.linspace(-1, 1, fine[0]); X = np.sign(u) * np.abs(u) ** 1.6; X = np.where(X < 0, -X * x[0], X * x[1]); v = np.linspace(0, 1, fine[1]); Y = y[0] + (y[1] - y[0]) * v ** 1.7
    XX, YY = np.meshgrid(X, Y); Z = np.zeros_like(XX) if height is None else height(XX, YY)
    o = grid(XX, YY, Z, 'ground'); o.data.materials.append(ground_material('ground', color, color2, near, far, bump, scale)); return o

def grid(X, Y, Z, name):
    h, w = X.shape; v = np.stack([X, Y, Z], -1).reshape(-1, 3); i = np.arange(h * w).reshape(h, w); f = np.stack([i[:-1, :-1], i[:-1, 1:], i[1:, 1:], i[1:, :-1]], -1).reshape(-1, 4)
    me = bpy.data.meshes.new(name); me.from_pydata(v.tolist(), [], f.tolist()); me.shade_smooth(); return link(bpy.data.objects.new(name, me))

def ridge(dist, height, seed, color, near=20, far=160, most=.94, width=None, base=-2., rough=1., slope=0.):
    """A long far hill line."""
    width = width or dist * 1.6; x = np.linspace(-width, width, 260); y = np.linspace(0, 1, 24); X, Y = np.meshgrid(x, y); s = dist / 14
    top = height * (.62 + .38 * _noise(X / s / 3., Y * .6, seed, 3)) + slope * X; Z = base + (top - base) * smooth(Y, 0, 1) + _noise(X / s * 1.4, Y * 5, seed + 7, 3) * height * .05 * rough * Y
    o = grid(X, dist + Y * dist * .35, Z, 'ridge'); m = material(f'ridge{seed}', color, 1.); o.data.materials.append(m)
    if len(m.node_tree.nodes) < 5: hazy(m, near, far, most)
    return o

class Grass:
    """Real blades as hair curves; sways gently and repeats every `loop` seconds."""
    def __init__(self, count, x, y, height, tall=(.10, .28), color=('#8d8a55', '#c9b684'), z=None, seed=1, keep=None, near=14, far=60, width=.0016, clump=.35):
        r = np.random.default_rng(seed); X = r.uniform(*x, count); Y = y[0] + (y[1] - y[0]) * r.random(count) ** 1.35; d = _noise(X * 1.3, Y * 1.3, seed + 3, 3); k = r.random(count) < np.clip(.62 + d * .9, .08, 1)
        if keep is not None: k &= keep(X, Y, r)
        X, Y, d = X[k], Y[k], d[k]; n = len(X); Z = np.zeros(n) if height is None else height(X, Y); h = r.uniform(*tall, n) * (1 + clump * d) * r.choice([1, 1, 1, 1.45], n); a = r.uniform(0, 2 * math.pi, n); lean = r.uniform(.1, .55, n)
        P = 5; t = np.linspace(0, 1, P)[None, :, None]; dirv = np.stack([np.cos(a), np.sin(a), np.zeros(n)], -1)[:, None]; root = np.stack([X, Y, Z - .01], -1)[:, None]
        self.base = root + np.array([0, 0, 1.]) * h[:, None, None] * t * (1 - .22 * (lean[:, None, None] * t) ** 1) + dirv * (h * lean)[:, None, None] * t ** 2; self.bend = (h[:, None] * t[..., 0] ** 2); self.phase = X * .9 + Y * .5 + r.uniform(-.4, .4, n)
        c = bpy.data.hair_curves.new('grass'); c.add_curves([P] * n); self.c = c; o = self.o = link(bpy.data.objects.new('grass', c)); rad = (np.linspace(1, .12, P)[None] * width * r.uniform(.7, 1.4, (n, 1))).ravel()
        c.attributes.new('radius', 'FLOAT', 'POINT') if 'radius' not in c.attributes else None; c.attributes['radius'].data.foreach_set('value', rad.astype(np.float32)); tint = c.attributes.new('tint', 'FLOAT', 'CURVE'); tint.data.foreach_set('value', r.random(n).astype(np.float32))
        m = bpy.data.materials.new('blade'); m.use_nodes = True; nt = m.node_tree; N = nt.nodes; b = N['Principled BSDF']; at = N.new('ShaderNodeAttribute'); at.attribute_name = 'tint'; hi = N.new('ShaderNodeHairInfo'); mix = N.new('ShaderNodeMix'); mix.data_type = 'RGBA'; mix.inputs['A'].default_value = (*rgb(color[0]), 1); mix.inputs['B'].default_value = (*rgb(color[1]), 1)
        nt.links.new(at.outputs['Fac'], mix.inputs['Factor']); nt.links.new(mix.outputs['Result'], b.inputs['Base Color']); b.inputs['Roughness'].default_value = .7; b.inputs['Specular IOR Level'].default_value = .25; tr = N.new('ShaderNodeBsdfTranslucent'); nt.links.new(mix.outputs['Result'], tr.inputs[0]); ms = N.new('ShaderNodeMixShader'); ms.inputs[0].default_value = .4; out = N['Material Output']; nt.links.new(b.outputs[0], ms.inputs[1]); nt.links.new(tr.outputs[0], ms.inputs[2]); nt.links.new(ms.outputs[0], out.inputs[0]); hazy(m, near, far); c.materials.append(m); self.sway(0, 3)
    def sway(self, t, loop, power=.10, heading=(1, .25)):
        w = 2 * math.pi / loop; a = np.sin(t * w - self.phase) * .6 + np.sin(2 * t * w - self.phase * 1.7 + 1) * .3 + .35; p = self.base.copy(); p[..., 0] += self.bend * (a * power * heading[0] * 3)[:, None]; p[..., 1] += self.bend * (a * power * heading[1] * 3)[:, None]
        self.c.position_data.foreach_set('vector', p.astype(np.float32).ravel()); self.c.update_tag()

# ---------------------------------------------------------------- things
def _mesh(op, name, mat, **kw):
    getattr(bpy.ops.mesh, op)(**kw); o = bpy.context.object; o.name = name
    if mat: o.data.materials.append(mat)
    return o
def box(size, at, mat, bevel=.004, turn=(0, 0, 0), name='box'):
    o = _mesh('primitive_cube_add', name, mat, size=1, location=at, rotation=[math.radians(a) for a in turn]); o.scale = size; bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    if bevel: b = o.modifiers.new('b', 'BEVEL'); b.width = bevel; b.segments = 3; o.data.shade_smooth(); b.harden_normals = True
    return o
def rod(a, b, r, mat, name='rod', sides=24):
    a, b = Vector(a), Vector(b); d = b - a; o = _mesh('primitive_cylinder_add', name, mat, radius=r, depth=d.length, vertices=sides, location=(a + b) / 2); o.rotation_euler = d.to_track_quat('Z', 'Y').to_euler(); o.data.shade_smooth_by_angle(math.radians(40)) if hasattr(o.data, 'shade_smooth_by_angle') else o.data.shade_smooth(); return o
def tube(points, r, mat, name='tube', cyclic=False):
    c = bpy.data.curves.new(name, 'CURVE'); c.dimensions = '3D'; c.bevel_depth = r; c.bevel_resolution = 4; c.use_fill_caps = True; s = c.splines.new('NURBS'); s.points.add(len(points) - 1); s.use_endpoint_u = not cyclic; s.use_cyclic_u = cyclic; s.order_u = 4
    for p, q in zip(s.points, points): p.co = (*q, 1)
    o = link(bpy.data.objects.new(name, c)); c.materials.append(mat) if mat else None; return o
def lathe(profile, mat, name='lathe', sides=48):
    a = np.linspace(0, 2 * math.pi, sides + 1); R = np.array([p[0] for p in profile]); Z = np.array([p[1] for p in profile]); o = grid(np.outer(R, np.cos(a)), np.outer(R, np.sin(a)), np.repeat(Z[:, None], sides + 1, 1), name); o.data.materials.append(mat); s = o.modifiers.new('w', 'WELD'); s.merge_threshold = 1e-5; return o

def wood(name='oak', light='#b08a5e', dark='#8a6740', scale=1.6, rough=.5, along='X'):
    m = bpy.data.materials.get(name)
    if m: return m
    m = material(name, light, rough); nt = m.node_tree; n = nt.nodes; b = n['Principled BSDF']; tc = n.new('ShaderNodeTexCoord'); mp = n.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = {'X': (.6, 9, 9), 'Y': (9, .6, 9), 'Z': (9, 9, .6)}[along]
    t = n.new('ShaderNodeTexNoise'); t.inputs['Scale'].default_value = scale; t.inputs['Detail'].default_value = 7; t.inputs['Distortion'].default_value = .8; mix = n.new('ShaderNodeMix'); mix.data_type = 'RGBA'; mix.inputs['A'].default_value = (*rgb(light), 1); mix.inputs['B'].default_value = (*rgb(dark), 1); mr = n.new('ShaderNodeMapRange'); mr.inputs['From Min'].default_value = .38; mr.inputs['From Max'].default_value = .66
    nt.links.new(tc.outputs['Object'], mp.inputs[0]); nt.links.new(mp.outputs[0], t.inputs['Vector']); nt.links.new(t.outputs['Fac'], mr.inputs['Value']); nt.links.new(mr.outputs[0], mix.inputs['Factor']); nt.links.new(mix.outputs['Result'], b.inputs['Base Color']); bp = n.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = .12; bp.inputs['Distance'].default_value = .004; nt.links.new(t.outputs['Fac'], bp.inputs['Height']); nt.links.new(bp.outputs[0], b.inputs['Normal']); return m

def ball(at=(0, 0, .12), worn=0.):
    """A leather basketball with its eight seams, pebbled."""
    m = bpy.data.materials.get('ball') or None
    if not m:
        m = material('ball', '#a5582b', .55); nt = m.node_tree; n = nt.nodes; b = n['Principled BSDF']; tc = n.new('ShaderNodeTexCoord'); v = n.new('ShaderNodeTexVoronoi'); v.inputs['Scale'].default_value = 90; bp = n.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = .35; bp.inputs['Distance'].default_value = .002; nt.links.new(tc.outputs['Object'], v.inputs['Vector']); nt.links.new(v.outputs['Distance'], bp.inputs['Height']); nt.links.new(bp.outputs[0], b.inputs['Normal'])
        t = n.new('ShaderNodeTexNoise'); t.inputs['Scale'].default_value = 7; mix = n.new('ShaderNodeMix'); mix.data_type = 'RGBA'; mix.inputs['A'].default_value = (*rgb('#a5582b'), 1); mix.inputs['B'].default_value = (*rgb('#8a4a28'), 1); nt.links.new(tc.outputs['Object'], t.inputs['Vector']); nt.links.new(t.outputs['Fac'], mix.inputs['Factor']); nt.links.new(mix.outputs['Result'], b.inputs['Base Color'])
    e = bpy.data.objects.new('ball', None); link(e); R = .12; o = _mesh('primitive_uv_sphere_add', 'ballskin', m, radius=R, segments=64, ring_count=32); o.data.shade_smooth(); o.parent = e; k = material('seam', '#2a211c', .7); a = np.linspace(0, 2 * math.pi, 49)[:-1]
    c, s = np.cos(a), np.sin(a); z = 0 * a; wave = np.stack([c * .62 + 0, s, 0 * a], -1)
    lines = [np.stack([c, s, z], -1), np.stack([c, z, s], -1)]
    for sg in (1, -1): p = np.stack([sg * (.42 + .30 * s * s), c, s * .86], -1); lines.append(p / np.linalg.norm(p, axis=1)[:, None])
    for p in lines: q = tube((p * (R + .0002)).tolist(), .0022, k, cyclic=True); q.parent = e
    e.location = at; return e

def hoop(x, y, yaw=0, height=3.05, ground_z=0):
    """A park hoop: steel post, clear board, ring and net."""
    steel = material('steel', '#5b615f', .45, Metallic=.7); e = link(bpy.data.objects.new('hoop', None)); ps = []
    ps.append(rod((0, 1.35, 0), (0, 1.35, height - .1), .055, steel)); ps.append(tube([(0, 1.35, height - .35), (0, 1.1, height - .02), (0, .5, height + .1), (0, .32, height + .1)], .035, steel)); board = material('board', '#e8e6df', .3); ps.append(box((1.8, .03, 1.05), (0, .30, height + .42), board, .008)); ln = material('line', '#8f4b2e', .5)
    for w, h, z in ((.59, .45, height + .38),):
        for a, b in (((-w/2, z - h/2), (w/2, z - h/2)), ((-w/2, z + h/2), (w/2, z + h/2)), ((-w/2, z - h/2), (-w/2, z + h/2)), ((w/2, z - h/2), (w/2, z + h/2))): ps.append(box((abs(b[0] - a[0]) + .04, .004, abs(b[1] - a[1]) + .04), ((a[0] + b[0]) / 2, .283, (a[1] + b[1]) / 2), ln, 0))
    a = np.linspace(0, 2 * math.pi, 33)[:-1]; rim = material('rim', '#b4532f', .4, Metallic=.3); R = .228; ps.append(tube(np.stack([R * np.cos(a), R * np.sin(a) - .12 + .0, 0 * a + height], -1).tolist(), .009, rim, cyclic=True)); ps.append(box((.12, .18, .012), (0, .2, height), rim, .002)); net = material('net', '#efece2', .9); N = 12
    for d in (1, -1):
        for i in range(N): ps.append(tube([(R * (1 - .42 * t ** .7) * math.cos(2 * math.pi * (i + d * t * 1.6) / N), R * (1 - .42 * t ** .7) * math.sin(2 * math.pi * (i + d * t * 1.6) / N) - .12, height - .02 - .42 * t) for t in np.linspace(0, 1, 7)], .0028, net))
    for p in ps: p.parent = e
    e.location = (x, y, ground_z); e.rotation_euler = (0, 0, math.radians(yaw)); return e

def ring(e):
    """The middle of the ring of a hoop."""
    return Vector(e.location) + e.rotation_euler.to_matrix() @ Vector((0, -.12, 3.05))

def shoot(u, start, ring, hold, over=.95, fall=.62, back=.72, g=7.):
    """A shot that goes in, u seconds after it leaves the hands: over to the ring, down through the net, one bounce, back into the hands."""
    top = ring + Vector((0, 0, .12)); low = top.lerp(hold, .28); low.z = .125
    if u < over: p = start.lerp(top, u / over); p.z = start.z + (top.z - start.z + .5 * g * over * over) / over * u - .5 * g * u * u; return p
    u -= over
    if u < fall: p = top.lerp(low, u / fall); v = 1.5; p.z = top.z - v * u - (top.z - low.z - v * fall) * (u / fall) ** 2; return p
    u -= fall
    if u < back: p = low.lerp(hold, u / back); p.z = low.z + (hold.z - low.z + 4.5 * back * back) / back * u - 4.5 * u * u; return p
    return hold.copy()

def court(x, y, w, d, color='#8d9a94', line='#ece8dc', z=.004, yaw=0, arc=None):
    """A smooth hard floor laid on the ground, with one painted line system."""
    m = material('court', color, .55); e = box((w, d, .02), (x, y, z - .008), m, .004, (0, 0, yaw)); 
    if len(m.node_tree.nodes) < 5: hazy(m, 16, 70)
    p = material('paint', line, .6); 
    if len(p.node_tree.nodes) < 5: hazy(p, 16, 70)
    if arc:
        for (cx, cy, R, a0, a1) in arc:
            a = np.radians(np.linspace(a0, a1, 90)); o = grid(np.stack([cx + (R - .025) * np.cos(a), cx + (R + .025) * np.cos(a)]), np.stack([cy + (R - .025) * np.sin(a), cy + (R + .025) * np.sin(a)]), np.full((2, 90), z + .0045), 'arc'); o.data.materials.append(p)
    return e
def stripe(a, b, z=.0085, w=.05):
    a, b = Vector(a), Vector(b); d = b - a; p = material('paint', '#ece8dc', .6); return box((d.length, w, .001), ((a.x + b.x) / 2, (a.y + b.y) / 2, z), p, 0, (0, 0, math.degrees(math.atan2(d.y, d.x))))

def boards(x, y, w, d, z=.0, light='#c2a077', dark='#a07c53', plank=.14, near=16, far=70):
    """A sprung wooden floor."""
    m = wood('floorboards', light, dark, 1.2, .42); nt = m.node_tree; n = nt.nodes
    if not n.get('gap'):
        b = n['Principled BSDF']; tc = n.new('ShaderNodeTexCoord'); tc.name = 'gap'; br = n.new('ShaderNodeTexBrick'); br.inputs['Color1'].default_value = (1, 1, 1, 1); br.inputs['Color2'].default_value = (.8, .8, .8, 1); br.inputs['Mortar'].default_value = (.25, .22, .2, 1); br.inputs['Scale'].default_value = 1; br.inputs['Mortar Size'].default_value = .003; br.inputs['Brick Width'].default_value = 1.9; br.inputs['Row Height'].default_value = plank
        mx = n.new('ShaderNodeMix'); mx.data_type = 'RGBA'; mx.blend_type = 'MULTIPLY'; mx.inputs['Factor'].default_value = .8; src = b.inputs['Base Color'].links[0].from_socket; nt.links.new(tc.outputs['Object'], br.inputs['Vector']); nt.links.new(src, mx.inputs['A']); nt.links.new(br.outputs['Color'], mx.inputs['B']); nt.links.new(mx.outputs['Result'], b.inputs['Base Color']); hazy(m, near, far)
    return box((w, d, .03), (x, y, z - .011), m, .004)

def barre(x0, x1, y, z=1.02, low=.8):
    w = wood('barrewood', '#b98f61', '#9a7147', 1.4, .4); s = material('castiron', '#4c4f4c', .5, Metallic=.6)
    for h in (z, low): rod((x0, y, h), (x1, y, h), .021, w)
    for x in (x0 + .18, x1 - .18): rod((x, y, 0), (x, y, z), .017, s); rod((x, y - .24, .015), (x, y + .24, .015), .017, s)

def chair(x, y, yaw=0, seat=.45, z=0):
    w = wood('chairwood', '#9d7852', '#7d5b3a', 1.6, .5, 'Z'); e = link(bpy.data.objects.new('chair', None)); ps = [box((.44, .42, .025), (0, 0, seat - .012), wood('seatwood', '#a9835a', '#86643f'), .01)]
    for sx in (-1, 1): ps += [rod((sx * .18, -.17, 0), (sx * .19, -.17, seat - .02), .014, w), rod((sx * .19, .24, 0), (sx * .18, .19, seat), .014, w), rod((sx * .18, .19, seat), (sx * .175, .25, seat + .40), .013, w)]
    ps.append(box((.40, .018, .11), (0, .245, seat + .35), wood('seatwood', '#a9835a', '#86643f'), .008, (-9, 0, 0)))
    for p in ps: p.parent = e
    e.location = (x, y, z); e.rotation_euler = (0, 0, math.radians(yaw)); return e

def bench(x, y, w=1.5, yaw=0, seat=.44, z=0, d=.34):
    t = wood('benchtop', '#ab8961', '#8a6a46'); e = link(bpy.data.objects.new('bench', None)); ps = [box((w, d, .045), (0, 0, seat - .022), t, .008)]
    for s in (-1, 1): ps.append(box((.05, d * .86, seat - .045), (s * (w / 2 - .16), 0, (seat - .045) / 2), t, .006))
    for p in ps: p.parent = e
    e.location = (x, y, z); e.rotation_euler = (0, 0, math.radians(yaw)); return e

def dumbbell(kg=5):
    """Small round dumbbell along x, origin at the middle of the grip."""
    k = (kg / 5) ** .33; rub = material('rubber', '#3c4a48', .75); st = material('chrome', '#b9bab6', .3, Metallic=1.); e = link(bpy.data.objects.new('dumbbell', None)); ps = [rod((-.075, 0, 0), (.075, 0, 0), .0145, st)]
    for s in (-1, 1): o = lathe([(0, 0), (.040 * k, 0), (.048 * k, .006), (.050 * k, .014), (.050 * k, .048), (.048 * k, .056), (.040 * k, .062), (0, .062)], rub); o.rotation_euler = (0, math.radians(90 * s), 0); o.location = (s * .066, 0, 0); ps.append(o)
    for p in ps: p.parent = e
    return e
def kettlebell(at, r=.095, color='#4a5654'):
    m = material('iron', color, .6, Metallic=.2); e = link(bpy.data.objects.new('kettlebell', None)); o = lathe([(0, 0), (r * .62, 0), (r * .9, r * .28), (r, r * .85), (r * .86, r * 1.42), (r * .45, r * 1.78), (0, r * 1.86)], m); t = tube([(-r * .42, 0, r * 1.62), (-r * .66, 0, r * 2.2), (-r * .5, 0, r * 2.75), (0, 0, r * 2.86), (r * .5, 0, r * 2.75), (r * .66, 0, r * 2.2), (r * .42, 0, r * 1.62)], r * .155, m)
    for p in (o, t): p.parent = e
    e.location = at; return e
def pole(length=1.15):
    """Walking pole, hanging down from the hand: origin at the grip."""
    m = material('polemetal', '#6c706c', .35, Metallic=.7); g = material('cork', '#a98358', .85); e = link(bpy.data.objects.new('pole', None)); ps = [rod((0, 0, 0), (0, 0, -length), .0075, m), rod((0, 0, -.06), (0, 0, .07), .0155, g), rod((0, 0, -length + .05), (0, 0, -length + .056), .035, material('rubber', '#3c4a48', .75))]
    for p in ps: p.parent = e
    return e

def rock(at, size, seed=0, color='#8b877c'):
    o = _mesh('primitive_ico_sphere_add', 'rock', None, subdivisions=5, radius=1, location=at); me = o.data; n = len(me.vertices); co = np.empty(n * 3); me.vertices.foreach_get('co', co); co = co.reshape(-1, 3); r = np.random.default_rng(seed)
    for _ in range(9): d = core.unit(r.normal(size=3)); k = r.uniform(.62, .9); h = co @ d; co -= np.outer(np.maximum(h - k, 0) * .85, d)
    co *= 1 + .05 * _noise(co[:, 0] * 3 + co[:, 2], co[:, 1] * 3, seed, 4)[:, None]; co *= np.array(size); me.vertices.foreach_set('co', co.ravel()); me.shade_smooth(); me.materials.append(ground_material('stone', color, '#75726a', 18, 80, .5, 14)); return o

def view(dist=11., lens=45., high=1.2, horizon=.6, x=0., focus=None, fstop=5.6, w_h=.5):
    """Level camera; the horizon always lies at the same share of the picture's height, so the ten pictures join up."""
    return core.camera((x, -dist, high), (x, 0, high), lens, focus, fstop, shift=(0, (horizon - .5) * w_h))

def wave(t, loop, k=1, phase=0.): return math.sin(2 * math.pi * (k * t / loop + phase))
def blend(a, b, t):
    """Mixes two poses that use the same keys."""
    return {k: (np.array(a[k], float) * (1 - t) + np.array(b[k], float) * t if np.ndim(a[k]) else a[k] * (1 - t) + b[k] * t) for k in a}
def add(q, **more):
    """A pose plus small offsets, for breathing and shifting weight."""
    q = dict(q)
    for k, v in more.items():
        if k not in q: q[k] = v; continue
        a, b = np.atleast_1d(np.array(q[k], float)), np.atleast_1d(np.array(v, float)); n = max(len(a), len(b)); a = np.r_[a, np.zeros(n - len(a))] + np.r_[b, np.zeros(n - len(b))]; q[k] = a if n > 1 else float(a[0])
    return q

def flat(h, *pads):
    """Levels the ground under each pad (x, y, half width, half depth) so floors sit cleanly in the grass."""
    def f(x, y):
        z = h(x, y)
        for cx, cy, w, d in pads: k = np.maximum(np.maximum(np.abs(np.asarray(x) - cx) - w, np.abs(np.asarray(y) - cy) - d), 0); z = z * core.smooth(k, .05, .9) - .02 * (1 - core.smooth(k, .0, .2))
        return z
    return f
def off(*pads):
    """Keeps grass off the pads, with a few blades leaning over the edge."""
    return lambda X, Y, r: np.logical_and.reduce([~((np.abs(X - cx) < w - .02) & (np.abs(Y - cy) < d - .02)) for cx, cy, w, d in pads])

def top(o, x, y, r=.16):
    """Height of an object's surface under a point, to stand someone on it."""
    P = np.array([(o.matrix_basis @ v.co)[:] for v in o.data.vertices]); k = np.hypot(P[:, 0] - x, P[:, 1] - y) < r; return float(P[k, 2].max())
