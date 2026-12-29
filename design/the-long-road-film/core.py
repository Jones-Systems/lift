"""Film kit for The long road: bodies, skeleton, posing, camera and light (Blender 5.3 as a module, Cycles).

    import core
    core.reset(); p = core.Person('hiker', 'young')      # builds body, skeleton, clothes, hair
    p.place(x, y, z, yaw)                                 # yaw 0 faces the camera (-Y), 90 faces screen right (+X)
    p.pose({...})                                         # one still pose, or
    p.animate(core.track([(0, {...}), (1, {...})], loop=2.0), frames=range(0, 48), fps=24)
    core.render('/path/out.png', w=640, h=320, samples=16)

Pose values are in metres and degrees, in the person's own frame: (side, fwd, up); side + is the PERSON'S LEFT.
Rotations are (pitch, lean, twist): + pitch bends forward, + lean tips to the person's left, + twist turns to their left.
  hips:  (side, fwd, up) offset of the pelvis from standing     hipsr: rotation of the pelvis
  spine, neck, head: rotations, spread over the bones, on top of what they grow from (head + pitch looks down)
  legL / legR  (forward kinematics): (lift_forward, lift_out, turn_out, knee_bend, point) degrees; point 0 = foot at 90
  footL / footR (inverse): (side, fwd, up, toe_out, heel_up) where the ball of the foot stands; toes stay flat if up<0.03
  kneeL / kneeR: extra degrees the knee points outward (inverse only)
  armL / armR  (forward): (lift_forward, lift_out, turn_in, elbow_bend, palm_turn, wrist) degrees; 0s = arm hanging,
        lift_forward 180 = overhead; elbow bends forward, turn_in brings the forearm across the body
  handL / handR (inverse): (side, fwd, up) where the middle of the palm goes, in the person's frame
        elbowL/R: (side, fwd, up) direction the elbow points; palmL/R: direction the palm faces; pointL/R: finger direction
  curlL / curlR: 0 flat hand, 0.25 relaxed, 1 closed round a bar      shrug: metres both shoulders rise
A limb must use the same kind (foot or leg, hand or arm) in every key of one track.
Attach things: p.attach(obj, 'handR') puts obj's origin in the palm, x toward the thumb (a bar runs along x),
y toward the fingers, z out of the palm. p.at('handR') is a joint's world position in the current pose.
"""
import bpy, json, math, os, sys, tempfile
import numpy as np
from mathutils import Matrix, Vector

HERE = os.path.dirname(os.path.abspath(__file__))
S = os.environ.get('FILM_SCRATCH', os.path.join(tempfile.gettempdir(), 'long-road-film'))
BUNDLE = S + '/hbm/x/human-base-meshes-bundle-v1.4.1/human_base_meshes_bundle.blend'
sys.path.insert(0, HERE)
D2R = math.pi / 180

# ---------------------------------------------------------------- small maths
def unit(v): v = np.asarray(v, float); return v / (np.linalg.norm(v) + 1e-12)
def rx(a): c, s = math.cos(a * D2R), math.sin(a * D2R); return np.array([[1, 0, 0], [0, c, -s], [0, s, c]])
def ry(a): c, s = math.cos(a * D2R), math.sin(a * D2R); return np.array([[c, 0, s], [0, 1, 0], [-s, 0, c]])
def rz(a): c, s = math.cos(a * D2R), math.sin(a * D2R); return np.array([[c, -s, 0], [s, c, 0], [0, 0, 1]])
def euler(r): return rz(r[2]) @ ry(r[1]) @ rx(r[0])
def about(axis, a):
    x, y, z = unit(axis); c, s = math.cos(a * D2R), math.sin(a * D2R); C = 1 - c
    return np.array([[c + x*x*C, x*y*C - z*s, x*z*C + y*s], [y*x*C + z*s, c + y*y*C, y*z*C - x*s], [z*x*C - y*s, z*y*C + x*s, c + z*z*C]])
def frame(a, b): a = unit(a); b = unit(np.asarray(b) - np.dot(a, b) * a); return np.stack([a, b, np.cross(a, b)], 1)
def loc(v): return np.array([v[0], -v[1], v[2]], float)     # (side, fwd, up) -> armature space

# ---------------------------------------------------------------- the cast
CAST = {  # sex, metres, share of the other body, leg length, limb girth, trunk width
    'hiker':   dict(sex='F', tall=1.68, mix=.10, legs=1.00, girth=1.02, wide=1.00),
    'partner': dict(sex='M', tall=1.82, mix=.30, legs=1.03, girth=.93, wide=.95),
    'player':  dict(sex='M', tall=1.93, mix=.00, legs=1.05, girth=1.00, wide=1.00),
    'dancer':  dict(sex='F', tall=1.66, mix=.00, legs=1.03, girth=.92, wide=.95),
}
AGE = {'young': dict(belly=0., girth=1., stoop=0.), 'mid': dict(belly=.55, girth=.99, stoop=2.), 'older': dict(belly=.75, girth=.94, stoop=5.)}

def _load():
    names = ['GEO-body_female_realistic', 'GEO-body_male_realistic']
    want = [n + e for n in names for e in ('', '.eye.L', '.eye.R')]
    with bpy.data.libraries.load(BUNDLE) as (src, dst): dst.objects = list(want)
    return {o.name.split('.0')[0]: o for o in dst.objects}

_rest = {}
def rest_shapes():
    """Vertices of both bodies and the male joints (Blender axes)."""
    if _rest: return _rest
    path = S + '/rest.npz'
    if not os.path.exists(path):
        obs = _load(); out = {}
        for k, n in (('F', 'GEO-body_female_realistic'), ('M', 'GEO-body_male_realistic')):
            me = obs[n].data; co = np.empty(len(me.vertices) * 3); me.vertices.foreach_get('co', co); out[k] = co.reshape(-1, 3)
            for e in 'LR': out[k + 'eye' + e] = np.array(obs[n + '.eye.' + e].location - obs[n].location)
        np.savez(path, **out)
    z = np.load(path); _rest.update({k: z[k] for k in z.files})
    fig = json.load(open(HERE + '/joints.json'))
    _rest['joints'] = {k: np.array(v) for k, v in fig.items()}
    return _rest

def carry(points, a, b, k=60):
    """Moves points from shape a to shape b by the best local affine fit of nearby vertices."""
    out = {}
    for n, p in points.items():
        d = np.linalg.norm(a - p, axis=1); i = np.argsort(d)[:k]; w = np.exp(-(d[i] / (d[i].mean() * 1.2)) ** 2)[:, None]
        A = np.c_[a[i] - p, np.ones(k)]; reg = np.diag([1e-4, 1e-4, 1e-4, 0])
        X = np.linalg.solve((A * w).T @ A + reg, (A * w).T @ (b[i] - a[i])); out[n] = p + X[3]
    return out

def smooth(x, a, b): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)

def body_shape(who, age):
    r = rest_shapes(); c = CAST[who]; g = AGE[age]
    A = r[c['sex']].copy(); B = r['M' if c['sex'] == 'F' else 'F']; J = r['joints']
    J0 = J if c['sex'] == 'M' else carry(J, r['M'], r['F'])
    co = A.copy()
    head = smooth(co[:, 2], J0['neck'][2], J0['head'][2])[:, None]
    co += (B - A) * c['mix'] * (1 - head)
    try:
        import heads; co = np.asarray(heads.shape_face(co.copy(), who, age), float)
    except Exception as e: print('face shape skipped:', repr(e))
    J1 = carry(J0, A, co)
    # girth: limbs and trunk grow or shrink about their bones
    def girth(co, a, b, k, lo=.0, hi=1.):
        ax = J1[b] - J1[a]; L = np.linalg.norm(ax); ax /= L; t = (co - J1[a]) @ ax / L; q = co - J1[a] - np.outer(t * L, ax); near = np.linalg.norm(q, axis=1)
        return smooth(t, lo - .15, lo + .1) * (1 - smooth(t, hi - .1, hi + .15)) * (near < .16), q, k
    limbs = c['girth'] * g['girth']
    move = np.zeros_like(co)
    for s in 'LR':
        side = (co[:, 0] > 0) == (s == 'L'); arm = smooth(np.abs(co[:, 0]), abs(J1['uarm' + s][0]) * .92, abs(J1['uarm' + s][0]) * 1.12)
        for a, b, mask in (('uarm', 'farm1', arm), ('farm1', 'hand', arm), ('thigh', 'shin', 1 - arm), ('shin', 'foot', 1 - arm)):
            w, q, k = girth(co, a + s, b + s, limbs); move += q * (w * mask * side)[:, None] * (limbs - 1)
    co += move
    torso = smooth(co[:, 2], J1['pelvis'][2] - .06, J1['spine1'][2]) * (1 - smooth(co[:, 2], J1['neck'][2] - .06, J1['neck'][2])) * (1 - smooth(np.abs(co[:, 0]), .15, .24))
    co[:, 0] *= 1 + (c['wide'] - 1) * torso
    # a fuller middle: pushed out all round the waist, most in front
    mid = np.exp(-((co[:, 2] - (J1['spine1'][2] + .05)) / .115) ** 2) * (1 - smooth(np.abs(co[:, 0]), .17, .21))
    centre = np.array([0, J1['spine1'][1] + .01]); d = co[:, :2] - centre; rad = np.linalg.norm(d, axis=1) + 1e-6; front = .55 + .45 * np.clip(-d[:, 1] / rad, -1, 1)
    co[:, :2] += d / rad[:, None] * (mid * front * .042 * g['belly'])[:, None]
    # leg length, then overall height
    hip = J1['thighL'][2]; z = co[:, 2]
    arm = smooth(np.abs(co[:, 0]), abs(J1['uarmL'][0]) * .95, abs(J1['uarmL'][0]) * 1.2) * (z > .7)
    k = c['legs']; co[:, 2] = np.where(z < hip, z * k, z + hip * (k - 1)) * (1 - arm) + (z + hip * (k - 1)) * arm
    f = c['tall'] / (co[:, 2].max() - co[:, 2].min()); co *= f; co[:, 2] -= co[:, 2].min()
    # the head does not grow with height
    J2 = carry(J0, A, co)
    h = smooth(co[:, 2], J2['neck'][2] - .01, J2['head'][2])[:, None]; hs = (1.0 / f) ** .35
    co = co + (J2['neck'] + (co - J2['neck']) * hs - co) * h
    J3 = carry(J0, A, co)
    eyes = {}
    for e in 'LR':
        i = np.argsort(np.linalg.norm(A - r[c['sex'] + 'eye' + e], axis=1))[:50]; eyes[e] = r[c['sex'] + 'eye' + e] - A[i].mean(0); eyes[e] = co[i].mean(0) + eyes[e] * f * hs
    return co, J3, eyes, f * hs

BONES = [('pelvis', None, 'pelvis', 'spine1'), ('spine1', 'pelvis', 'spine1', 'spine2'), ('spine2', 'spine1', 'spine2', 'chest'), ('chest', 'spine2', 'chest', 'neck'),
         ('neck', 'chest', 'neck', 'head'), ('head', 'neck', 'head', 'top')]
for s in 'LR':
    BONES += [('clav'+s, 'chest', 'clav'+s, 'uarm'+s), ('uarm'+s, 'clav'+s, 'uarm'+s, 'farm1'+s), ('farm1'+s, 'uarm'+s, 'farm1'+s, 'farm2'+s), ('farm2'+s, 'farm1'+s, 'farm2'+s, 'hand'+s), ('hand'+s, 'farm2'+s, 'hand'+s, 'm1'+s)]
    for f in 'imrl': BONES += [(f+'1'+s, 'hand'+s, f+'1'+s, f+'2'+s), (f+'2'+s, f+'1'+s, f+'2'+s, f+'3'+s), (f+'3'+s, f+'2'+s, f+'3'+s, f+'4'+s)]
    BONES += [('t1'+s, 'hand'+s, 't1'+s, 't2'+s), ('t2'+s, 't1'+s, 't2'+s, 't3'+s), ('t3'+s, 't2'+s, 't3'+s, 't4'+s)]
    BONES += [('thigh'+s, 'pelvis', 'thigh'+s, 'shin'+s), ('shin'+s, 'thigh'+s, 'shin'+s, 'foot'+s), ('foot'+s, 'shin'+s, 'foot'+s, 'toe'+s), ('toe'+s, 'foot'+s, 'toe'+s, 'tip'+s)]

def link(o):
    if o.name not in bpy.context.scene.collection.objects: bpy.context.scene.collection.objects.link(o)
    return o

PEOPLE = []   # everyone in the current scene, so the film can let their clothes settle and find where they move
class Person:
    def __init__(self, who, age, outfit=None, dress=True, head=True, pack=False, detail=1, tint=None, ease=0):
        self.who, self.age = who, age; PEOPLE.append(self)
        co, J, eyes, eye_scale = body_shape(who, age); self.J = J
        obs = _load(); sex = CAST[who]['sex']; n = 'GEO-body_%s_realistic' % ('female' if sex == 'F' else 'male')
        for k, o in obs.items():
            if not k.startswith(n): bpy.data.objects.remove(o)
        body = self.body = link(obs[n]); body.name = f'{who}_{age}'; body.location = (0, 0, 0)
        body.data.vertices.foreach_set('co', co.ravel()); body.data.update()
        if body.data.has_custom_normals: 
            for a in [a.name for a in body.data.attributes if a.name == 'custom_normal']: body.data.attributes.remove(body.data.attributes[a])
        body.data.shade_smooth()
        for m in body.modifiers:
            if m.type == 'MULTIRES': m.levels = m.render_levels = detail
        self.eyes = []
        for e in 'LR':
            o = link(obs[n + '.eye.' + e]); o.parent = None; o.matrix_world = Matrix.Translation(eyes[e]) @ o.matrix_basis.to_3x3().to_4x4() @ Matrix.Scale(eye_scale, 4); o.data.shade_smooth(); self.eyes.append(o)
        self._skeleton(); self.parts = [body]
        self.rest_co = co
        if dress:
            try:
                import wardrobe; made = self._tinted(wardrobe, body, who, age, outfit, tint)
                if pack: made += list(wardrobe.pack(body, who, age))
                for o in made: link(o); self._skin(o); self.parts.append(o)
                if 'covered' in body.vertex_groups:
                    if outfit in ('home', 'gym'):   # everything under these tops, up to just below the neckline, stays out of the picture
                        names = [b[0] for b in BONES]; trunk = np.isin(self.W.argmax(1), [names.index(k) for k in ('spine1', 'spine2', 'chest', 'clavL', 'clavR')]); low = np.where(trunk & (co[:, 2] < .805 * co[:, 2].max()) & (co[:, 2] > .62 * co[:, 2].max()))[0]
                        body.vertex_groups['covered'].add([int(i) for i in low], 1., 'REPLACE')
                    m = body.modifiers.new('hide', 'MASK'); m.vertex_group = 'covered'; m.invert_vertex_group = True
            except Exception: import traceback; traceback.print_exc()
        on = list(self.eyes)
        if head:
            try: import heads; on += list(heads.finish(body, self.eyes, who, age, **({'ease': ease} if ease else {})))
            except Exception: import traceback; traceback.print_exc()
        self._skin(body)
        for o in on: link(o); self.stick(o, 'head'); self.parts.append(o)
        self.pose({})

    def _tinted(self, w, body, who, age, outfit, tint):
        """tint={'ochre': '#6f7f72'} gives this one person another cloth colour."""
        if not tint: return w.dress(body, who, age, outfit)
        M = bpy.data.materials; was = dict(w.COL); held = [m for m in M if m.name.startswith('wr_')]
        for m in held: m.name = 'held_' + m.name
        w.COL.update(tint)
        try: made = w.dress(body, who, age, outfit)
        finally:
            w.COL.clear(); w.COL.update(was)
            for m in [m for m in M if m.name.startswith('wr_')]: m.name = 'own_' + body.name + m.name
            for m in held: m.name = m.name[5:]
        return made

    def _skeleton(self):
        J = self.J; arm = bpy.data.armatures.new(self.body.name + '_rig'); rig = self.rig = link(bpy.data.objects.new(self.body.name + '_rig', arm)); rig.hide_render = True
        bpy.context.view_layer.objects.active = rig; bpy.ops.object.mode_set(mode='EDIT')
        for name, parent, a, b in BONES:
            e = arm.edit_bones.new(name); e.head = J[a]; e.tail = J[b]
            if (e.tail - e.head).length < .012: e.tail = e.head + Vector(unit(np.array(e.tail - e.head) + 1e-6) * .012)
            if parent: e.parent = arm.edit_bones[parent]
        bpy.ops.object.mode_set(mode='OBJECT')
        self.R = {b.name: np.array(b.matrix_local) for b in arm.bones}; self.parent = {b.name: b.parent.name if b.parent else None for b in arm.bones}; self.order = [b[0] for b in BONES]
        for pb in rig.pose.bones: pb.rotation_mode = 'QUATERNION'
        cache = f'{S}/weights_{self.who}_{self.age}.npz'; n = len(self.body.data.vertices); names = [b[0] for b in BONES]
        W = None
        if os.path.exists(cache):
            z = np.load(cache)
            if z['key'] == round(float(self.body.data.vertices[100].co[0]) * 1e5) and z['w'].shape == (n, len(names)): W = z['w']
        if W is None:
            for m in self.body.modifiers: m.show_viewport = False
            for o in bpy.context.selected_objects: o.select_set(False)
            self.body.select_set(True); rig.select_set(True); bpy.context.view_layer.objects.active = rig
            bpy.ops.object.parent_set(type='ARMATURE_AUTO')
            W = np.zeros((n, len(names)))
            idx = {g.index: names.index(g.name) for g in self.body.vertex_groups if g.name in names}
            for v in self.body.data.vertices:
                for g in v.groups:
                    if g.group in idx: W[v.index, idx[g.group]] = g.weight
            print('heat weights: empty vertices', int((W.sum(1) < 1e-4).sum()))
            self.body.parent = None; self.body.matrix_world = Matrix.Identity(4)
            for m in list(self.body.modifiers):
                if m.type == 'ARMATURE': self.body.modifiers.remove(m)
                else: m.show_viewport = True
            self.body.vertex_groups.clear(); W = self._mend(W, names); np.savez(cache, w=W, key=round(float(self.body.data.vertices[100].co[0]) * 1e5))
        for k, name in enumerate(names):
            g = self.body.vertex_groups.new(name=name); w = W[:, k]
            for i in np.nonzero(w > 1e-3)[0]: g.add([int(i)], float(w[i]), 'REPLACE')
        self.W = W

    def _mend(self, W, names):
        """Head parts follow the head only, stray weights go, empty vertices copy their neighbours."""
        co = np.empty(len(W) * 3); self.body.data.vertices.foreach_get('co', co); co = co.reshape(-1, 3); J = self.J
        ih = names.index('head'); up = smooth(co[:, 2], J['head'][2] + .005, J['head'][2] + .05)
        jaw = (co[:, 1] < J['head'][1] - .035) * smooth(co[:, 2], J['neck'][2] + .045, J['neck'][2] + .075); up = np.maximum(up, jaw)
        W *= (1 - up)[:, None]; W[:, ih] += up
        e = np.empty(len(self.body.data.edges) * 2, int); self.body.data.edges.foreach_get('vertices', e); e = e.reshape(-1, 2)
        for _ in range(60):
            bad = W.sum(1) < 1e-4
            if not bad.any(): break
            acc = np.zeros_like(W); np.add.at(acc, e[:, 0], W[e[:, 1]]); np.add.at(acc, e[:, 1], W[e[:, 0]]); W[bad] = acc[bad]
            s = W.sum(1); W[bad & (s > 0)] /= s[bad & (s > 0)][:, None]
        # one light smoothing round makes shoulders and hips fold more softly
        for _ in range(2):
            acc = np.zeros_like(W); cnt = np.zeros(len(W)); np.add.at(acc, e[:, 0], W[e[:, 1]]); np.add.at(acc, e[:, 1], W[e[:, 0]]); np.add.at(cnt, e.ravel(), 1)
            trunk = 1 - smooth(np.abs(co[:, 0]), J['farm2L'][0], J['handL'][0]); W = W + (acc / np.maximum(cnt, 1)[:, None] - W) * (.5 * trunk)[:, None]
        return W / np.maximum(W.sum(1), 1e-6)[:, None]

    def _skin(self, o):
        o.parent = self.rig; m = o.modifiers.new('rig', 'ARMATURE'); m.object = self.rig; m.use_deform_preserve_volume = True
        # after Multires so its fine shape follows, before thickness and masks
        i = max([k for k, x in enumerate(o.modifiers) if x.type == 'MULTIRES'] + [-1]) + 1
        o.modifiers.move(len(o.modifiers) - 1, i); return o

    def stick(self, o, bone, rest=None):
        """Rigidly ties an object, placed in rest space, to a bone."""
        M = o.matrix_world.copy() if rest is None else rest; L = self.rig.data.bones[bone].length
        o.parent = self.rig; o.parent_type = 'BONE'; o.parent_bone = bone
        o.matrix_parent_inverse = (self.rig.data.bones[bone].matrix_local @ Matrix.Translation((0, L, 0))).inverted(); o.matrix_basis = M; return o

    def attach(self, o, bone='handR', move=(0, 0, 0), turn=(0, 0, 0)):
        """Holds an object in the hand: x toward the thumb, y to the fingers, z out of the palm."""
        s = bone[-1]; P, F = self._palm(s); F4 = np.eye(4); F4[:3, :3] = F; F4[:3, 3] = P; e = np.eye(4); e[:3, :3] = euler(turn); e[:3, 3] = move
        return self.stick(link(o), 'hand' + s, Matrix(F4 @ e))

    def _palm(self, s):
        J = self.J; k = sum(J[f + '1' + s] for f in 'imrl') / 4; y = unit(k - J['hand' + s]); x = J['i1' + s] - J['l1' + s]; x = unit(x - (x @ y) * y)
        z = np.cross(x, y); z = z if s == 'R' else -z   # out of the palm on both sides
        return J['hand' + s] * .42 + k * .58 + z * .028, np.stack([x, y, z], 1) if s == 'R' else np.stack([x, y, z], 1)

    def place(self, x=0, y=0, z=0, yaw=0, frame=None):
        self.rig.location = (x, y, z); self.rig.rotation_euler = (0, 0, yaw * D2R)
        if frame is not None: self.rig.keyframe_insert('location', frame=frame); self.rig.keyframe_insert('rotation_euler', frame=frame)
        return self

    # ------------------------------------------------------------ posing
    def solve(self, q):
        J = self.J; D, H = {}, {}; get = lambda k, d: np.array(q.get(k, d), float); stoop = AGE[self.age]['stoop']
        D['pelvis'] = euler(get('hipsr', (0, 0, 0))); H['pelvis'] = J['pelvis'] + loc(get('hips', (0, 0, 0)))
        grow = lambda b, p: H[p] + D[p] @ (J[b] - J[p])
        sp = get('spine', (0, 0, 0)) + (stoop * .8, 0, 0)
        for b, p, k in (('spine1', 'pelvis', .33), ('spine2', 'spine1', .35), ('chest', 'spine2', .32)): H[b] = grow(b, p); D[b] = D[p] @ euler(sp * k)
        H['neck'] = grow('neck', 'chest'); D['neck'] = D['chest'] @ euler(get('neck', (0, 0, 0)) + (stoop * .5, 0, 0))
        H['head'] = grow('head', 'neck'); D['head'] = D['neck'] @ euler(get('head', (0, 0, 0)) - (stoop * 1.2, 0, 0))
        shrug = float(q.get('shrug', 0))
        for s, sd in (('L', 1), ('R', -1)):
            C = D['chest']; H['clav'+s] = grow('clav'+s, 'chest'); sh0 = J['uarm'+s] - J['clav'+s]; L = np.linalg.norm(sh0)
            # where the arm wants to go decides how far the shoulder rises
            if 'hand'+s in q: want = loc(get('hand'+s, 0)) - (H['clav'+s] + C @ sh0); up = unit(C.T @ want)
            else:
                f, a = get('arm'+s, (0, 0, 0, 0, 0, 0))[:2] * D2R; up = np.array([sd * math.sin(a), -math.sin(f) * math.cos(a), -math.cos(f) * math.cos(a)])
            rise = 24 * float(smooth(up[2], -.25, 1.)) + math.degrees(shrug / L); ahead = 12 * float(np.clip(-up[1], -.6, 1)) * (1 - max(0, up[2]))
            D['clav'+s] = C @ ry(-sd * rise) @ rz(-sd * ahead)
            H['uarm'+s] = H['clav'+s] + D['clav'+s] @ sh0
            u0 = unit(J['farm1'+s] - J['uarm'+s]); w0 = unit(J['hand'+s] - J['farm1'+s]); v0 = unit(w0 - (w0 @ u0) * u0); n0 = np.cross(u0, v0)
            l1, l2 = np.linalg.norm(J['farm1'+s] - J['uarm'+s]), np.linalg.norm(J['hand'+s] - J['farm1'+s]); Pp, Pf = self._palm(s)
            palm = q.get('palm'+s); point = q.get('point'+s); turn = wrist = 0.
            if 'hand'+s in q:
                T = loc(get('hand'+s, 0)); pole = unit(loc(get('elbow'+s, (.5 * sd, -.35, -.8)))); W = T.copy(); Dh = None
                for _ in range(4):
                    d = W - H['uarm'+s]; r = min(np.linalg.norm(d), (l1 + l2) * .999); r = max(r, abs(l1 - l2) * 1.05); d = unit(d); x = (l1*l1 - l2*l2 + r*r) / (2*r); h = math.sqrt(max(l1*l1 - x*x, 0))
                    pp = unit(pole - (pole @ d) * d); K = H['uarm'+s] + d * x + pp * h; u = unit(K - H['uarm'+s]); w = unit(H['uarm'+s] + d * r - K); v = w - (w @ u) * u
                    v = unit(v) if np.linalg.norm(v) > 1e-3 else -pp; n = np.cross(u, v); Df = np.stack([w, np.cross(n, w), n], 1) @ np.stack([w0, np.cross(n0, w0), n0], 1).T
                    if palm is not None or point is not None:
                        y = unit(loc(point)) if point is not None else w; z = loc(palm) if palm is not None else Df @ Pf[:, 2]; z = unit(z - (z @ y) * y); x_ = np.cross(y, z) if s == 'R' else np.cross(z, y); Dh = np.stack([x_, y, z], 1) @ Pf.T
                    else: Dh = Df
                    W = T - Dh @ (Pp - J['hand'+s])
            else:
                a = get('arm'+s, (0, 0, 0, 0, 0, 0)); a = np.r_[a, np.zeros(6 - len(a))]; f, o, r, e = a[:4]; turn, wrist = a[4], a[5]; F, O = f * D2R, o * D2R
                B = C @ rz(0); u = B @ np.array([sd * math.sin(O), -math.sin(F) * math.cos(O), -math.cos(F) * math.cos(O)]); v = B @ np.array([0, -math.cos(F), math.sin(F)]); v = unit(v - (v @ u) * u)
                v = about(u, sd * r) @ v; e = max(e, 1.); w = math.cos(e * D2R) * u + math.sin(e * D2R) * v; n = np.cross(u, v); Df = np.stack([w, np.cross(n, w), n], 1) @ np.stack([w0, np.cross(n0, w0), n0], 1).T; Dh = None
            D['uarm'+s] = np.stack([u, v, n], 1) @ np.stack([u0, v0, n0], 1).T; H['farm1'+s] = grow('farm1'+s, 'uarm'+s); D['farm1'+s] = Df; H['farm2'+s] = grow('farm2'+s, 'farm1'+s)
            if Dh is None: Dh = about(w, -sd * turn) @ Df; Dh = Dh @ about(Pf[:, 0] * sd, -wrist if s == 'L' else wrist)
            # the forearm takes up most of the hand's turn, so the wrist does not wring
            a0 = Df @ Pf[:, 0]; b0 = Dh @ Pf[:, 0]; a0 = unit(a0 - (a0 @ w) * w); b0 = unit(b0 - (b0 @ w) * w); tw = math.degrees(math.atan2(np.cross(a0, b0) @ w, a0 @ b0))
            D['farm2'+s] = about(w, tw * .6) @ Df; H['hand'+s] = grow('hand'+s, 'farm2'+s); D['hand'+s] = Dh
            c = float(q.get('curl'+s, .25)); ax = np.cross(Pf[:, 1], Pf[:, 2])
            # the base body spreads its fingers; a real hand lets them lie together, more so when it closes
            flat = lambda f: (lambda e: math.atan2(e @ Pf[:, 0], e @ Pf[:, 1]))(J[f+'2'+s] - J[f+'1'+s]); mid = flat('m'); near = .45 + .5 * smooth(c, .1, .8)
            for f, m in (('i', .9), ('m', 1.), ('r', 1.06), ('l', 1.1)):
                p = 'hand'+s; side = about(np.cross(Pf[:, 0], Pf[:, 1]), math.degrees(flat(f) - mid) * near)
                for k, deg in ((1, 62), (2, 78), (3, 42)):
                    b = f + str(k) + s; H[b] = grow(b, p); D[b] = D[p] @ about(ax, deg * (c - .12) * m) @ (side if k == 1 else np.eye(3)); p = b
            p = 'hand'+s; tx = Pf[:, 1]
            for k, deg in ((1, 26), (2, 24), (3, 40)):
                b = 't' + str(k) + s; H[b] = grow(b, p); D[b] = D[p] @ about(tx if k == 1 else ax, (sd * -1 if k == 1 else .6) * deg * (c - .12)); p = b
        for s, sd in (('L', 1), ('R', -1)):
            H['thigh'+s] = grow('thigh'+s, 'pelvis'); u0 = unit(J['shin'+s] - J['thigh'+s]); w0 = unit(J['foot'+s] - J['shin'+s]); back = rz(sd * 10) @ np.array([0, 1., 0]); v0 = unit(back - (back @ u0) * u0); n0 = np.cross(u0, v0)
            l1, l2 = np.linalg.norm(J['shin'+s] - J['thigh'+s]), np.linalg.norm(J['foot'+s] - J['shin'+s]); fx = J['toe'+s] - J['foot'+s]; yaw0 = math.degrees(math.atan2(fx[0], -fx[1])); bones0 = np.stack([w0, np.cross(n0, w0), n0], 1).T; toeflat = None
            if 'foot'+s in q or 'leg'+s not in q:
                t = get('foot'+s, (sd * .1, .06, 0, 8, 0)); t = np.r_[t, np.zeros(max(0, 5 - len(t)))]; yaw, pitch = sd * t[3] , t[4]
                Rf = rz(yaw) @ rx(pitch) @ rz(-yaw0); ball = loc(t[:3]) + (0, 0, J['toe'+s][2]); A = ball + Rf @ (J['foot'+s] - J['toe'+s])
                d = A - H['thigh'+s]; r = min(np.linalg.norm(d), (l1 + l2) * .9985); d = unit(d); x = (l1*l1 - l2*l2 + r*r) / (2*r); h = math.sqrt(max(l1*l1 - x*x, 0))
                pole = rz(yaw * .75 + sd * float(q.get('knee'+s, 0))) @ np.array([0, -1., 0]); pole = pole if abs(d @ pole) < .97 else np.array([0, 0, 1.]); pp = unit(pole - (pole @ d) * d)
                K = H['thigh'+s] + d * x + pp * h; u = unit(K - H['thigh'+s]); w = unit(H['thigh'+s] + d * r - K); n = np.cross(pp, d); n = unit(n - (n @ u) * u); v = np.cross(n, u)
                if t[2] < .03: toeflat = rz(yaw) @ rz(-yaw0)
            else:
                a = get('leg'+s, 0); a = np.r_[a, np.zeros(5 - len(a))]; F, O = a[0] * D2R, a[1] * D2R; B = D['pelvis']; u = B @ np.array([sd * math.sin(O), -math.sin(F) * math.cos(O), -math.cos(F) * math.cos(O)]); v = B @ np.array([0, math.cos(F), -math.sin(F)]); v = unit(v - (v @ u) * u)
                v = about(u, -sd * a[2]) @ v; k = max(a[3], .5) * D2R; w = math.cos(k) * u + math.sin(k) * v; n = np.cross(u, v); Rf = None
            D['thigh'+s] = np.stack([u, v, n], 1) @ np.stack([u0, v0, n0], 1).T; H['shin'+s] = grow('shin'+s, 'thigh'+s); D['shin'+s] = np.stack([w, np.cross(n, w), n], 1) @ bones0
            H['foot'+s] = grow('foot'+s, 'shin'+s); D['foot'+s] = Rf if Rf is not None else D['shin'+s] @ about(n0, a[4]); H['toe'+s] = grow('toe'+s, 'foot'+s)
            D['toe'+s] = toeflat if toeflat is not None else D['foot'+s] @ about(rz(yaw0) @ np.array([1., 0, 0]), float(q.get('toe'+s, 0)))
        return D, H

    def pose(self, q, frame=None):
        D, H = self.solve(q); P = {}; self.H = H; self.Dn = D
        for b in self.order:
            R = self.R[b]; M = np.eye(4); M[:3, :3] = D[b] @ R[:3, :3]; M[:3, 3] = H[b]; P[b] = M; p = self.parent[b]
            base = R if p is None else P[p] @ np.linalg.inv(self.R[p]) @ R; pb = self.rig.pose.bones[b]; pb.matrix_basis = Matrix(np.linalg.inv(base) @ M)
            if frame is not None:
                pb.keyframe_insert('rotation_quaternion', frame=frame, group=b)
                pb.keyframe_insert('location', frame=frame, group=b)
        return self

    def animate(self, fn, frames, fps=24., offset=0.):
        """fn(seconds) -> pose dict. Keys every frame, so motion blur and playback agree."""
        last = {}
        for f in frames:
            self.pose(fn(f / fps + offset), f)
            for pb in self.rig.pose.bones:   # keep quaternions on one side so frames never spin the long way
                q = pb.rotation_quaternion
                if pb.name in last and q.dot(last[pb.name]) < 0: pb.rotation_quaternion = -q; pb.keyframe_insert('rotation_quaternion', frame=f, group=pb.name)
                last[pb.name] = pb.rotation_quaternion.copy()
        return self

    def at(self, joint):
        bpy.context.view_layer.update(); v = Vector(self.H[joint]) if joint in self.H else None
        if joint in ('palmL', 'palmR'): s = joint[-1]; P, _ = self._palm(s); v = Vector(self.H['hand'+s] + self.Dn['hand'+s] @ (P - self.J['hand'+s]))
        return self.rig.matrix_basis @ v

def track(keys, loop=None, soft=False):
    """Keys [(seconds, pose)], missing values carry on from the key before. loop = seconds after which it repeats."""
    from scipy.interpolate import PchipInterpolator, CubicSpline
    full, cur = [], {}
    for t, q in keys: cur = {**cur, **q}; full.append((t, dict(cur)))
    names = sorted({k for _, q in full for k in q}); ts = np.array([t for t, _ in full], float); fns = {}
    for k in names:
        first = next(q[k] for _, q in full if k in q); vs = [np.atleast_1d(np.array(q.get(k, first), float)) for _, q in full]; n = max(map(len, vs)); vs = np.array([np.r_[v, np.zeros(n - len(v))] for v in vs])
        if loop: T = np.r_[ts[-3:] - loop, ts, ts[:3] + loop] if len(ts) > 2 else np.r_[ts - loop, ts, ts + loop]; V = np.r_[vs[-3:], vs, vs[:3]] if len(ts) > 2 else np.r_[vs, vs, vs]
        else: T, V = ts, vs
        i = np.r_[True, np.diff(T) > 1e-6]; T, V = T[i], V[i]
        fns[k] = (lambda V0: (lambda t: V0))(V[0]) if len(T) == 1 else (CubicSpline(T, V) if soft else PchipInterpolator(T, V))
    lo, hi = ts[0], ts[-1]
    def at(t):
        t = lo + (t - lo) % loop if loop else min(max(t, lo), hi)
        return {k: (float(f(t)[0]) if len(f(t)) == 1 else f(t)) for k, f in fns.items()}
    return at

# ---------------------------------------------------------------- stage
def reset():
    PEOPLE.clear(); bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene; r = sc.render; r.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.use_denoising = True; sc.cycles.denoiser = 'OPENIMAGEDENOISE'
    sc.cycles.max_bounces = 5; sc.cycles.diffuse_bounces = 3; sc.cycles.glossy_bounces = 2; sc.cycles.transmission_bounces = 3; sc.cycles.transparent_max_bounces = 6; sc.cycles.caustics_reflective = sc.cycles.caustics_refractive = False
    sc.cycles.use_adaptive_sampling = True; sc.cycles.adaptive_threshold = .03; sc.cycles.adaptive_min_samples = 4; sc.cycles.seed = 7
    sc.view_settings.view_transform = 'AgX'; sc.view_settings.look = 'AgX - Medium High Contrast'; sc.view_settings.exposure = .55; return sc

def rgb(h):
    h = h.lstrip('#'); v = [int(h[i:i+2], 16) / 255 for i in (0, 2, 4)]; return tuple(x / 12.92 if x <= .04045 else ((x + .055) / 1.055) ** 2.4 for x in v)

def material(name, color, rough=.6, **kw):
    m = bpy.data.materials.get(name)
    if m: return m
    m = bpy.data.materials.new(name); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = (*(rgb(color) if isinstance(color, str) else color), 1); b.inputs['Roughness'].default_value = rough
    for k, v in kw.items():
        k = k.replace('_', ' ')
        if k in b.inputs: b.inputs[k].default_value = v
    return m

def camera(at=(0, -9, 1.25), look=(0, 0, 1.1), lens=60, focus=None, fstop=4., shift=(0, 0)):
    sc = bpy.context.scene; c = bpy.data.cameras.new('cam'); o = link(bpy.data.objects.new('cam', c)); o.location = at; o.rotation_euler = (Vector(look) - Vector(at)).to_track_quat('-Z', 'Y').to_euler(); c.lens = lens; c.shift_x, c.shift_y = shift; sc.camera = o
    if focus is not None: c.dof.use_dof = True; c.dof.focus_distance = focus; c.dof.aperture_fstop = fstop
    return o

def area(at, look, size, power, color=(1, 1, 1), shape=None, spread=180):
    l = bpy.data.lights.new('area', 'AREA'); l.energy = power; l.color = color if not isinstance(color, str) else rgb(color)
    if isinstance(size, tuple): l.shape = 'RECTANGLE'; l.size, l.size_y = size
    else: l.size = size
    l.spread = spread * D2R; o = link(bpy.data.objects.new('area', l)); o.location = at; o.rotation_euler = (Vector(look) - Vector(at)).to_track_quat('-Z', 'Y').to_euler(); return o

def sun(direction, power, color='#fff1dc', soft=6):
    l = bpy.data.lights.new('sun', 'SUN'); l.energy = power; l.angle = soft * D2R; l.color = rgb(color) if isinstance(color, str) else color; o = link(bpy.data.objects.new('sun', l)); o.rotation_euler = Vector(direction).to_track_quat('-Z', 'Y').to_euler(); return o

def render(path, w=640, h=320, samples=16, frame=None, threads=2, blur=False):
    sc = bpy.context.scene; r = sc.render; r.resolution_x, r.resolution_y, r.resolution_percentage = w, h, 100; sc.cycles.samples = samples; r.use_motion_blur = blur; r.motion_blur_shutter = .5
    if threads: r.threads_mode = 'FIXED'; r.threads = threads
    else: r.threads_mode = 'AUTO'
    r.image_settings.file_format = 'PNG'; r.filepath = path
    if frame is not None: sc.frame_set(frame)
    bpy.ops.render.render(write_still=True); return path
