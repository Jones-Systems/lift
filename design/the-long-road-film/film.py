"""Renders one scene.

    film.py 7                       quick look at the poster moment (640 wide)
    film.py 7 --at 1.2 --w 1000     another moment, larger
    film.py 7 --poster              the finished picture, 2000 wide
    film.py 7 --loop                the moving version: a full still, then only the part where people move, frame by frame
A scene module's build() returns tick(seconds), loop (seconds), fps, still (seconds of the poster),
and may add movers (objects that move), wind=True (redraw the whole picture, for moving grass), cloth=False.
"""
import argparse, importlib, os, sys, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np, bpy, core
from mathutils import Vector
from bpy_extras.object_utils import world_to_camera_view

T0 = time.time()
def say(*a): print(*a, round(time.time() - T0, 1), flush=True)

class Cloth:
    """Lets clothes fall on each pose; later poses start from the folds of the one before."""
    def __init__(self):
        import wardrobe; self.w = wardrobe; self.all = []
        for p in core.PEOPLE:
            o = [x for x in p.parts if x.name in wardrobe.REG]
            if o: self.all.append(wardrobe.Settler(p.body, o, p.rig))
        self.warm = False
    def fall(self, steps=26, first=110):
        bpy.context.view_layer.update()
        for s in self.all:
            for n, X in s.run(steps if self.warm else first, warm=self.warm).items(): self.w._still(bpy.data.objects[n], X)
        self.warm = True

def region(shot, times):
    """The part of the picture people, their shadows and moving things ever touch, as shares of the frame."""
    sc = bpy.context.scene; cam = sc.camera; pts = []; suns = [o for o in sc.objects if o.type == 'LIGHT' and o.data.type == 'SUN']
    for t in times:
        shot['tick'](t); bpy.context.view_layer.update()
        w = [p.rig.matrix_world @ Vector(h) for p in core.PEOPLE for h in p.H.values()] + [o.matrix_world.translation.copy() for o in shot.get('movers', [])]
        for v in list(w):
            for s in suns:
                d = s.matrix_world.to_3x3() @ Vector((0, 0, -1)); base = min(x.z for x in w)
                if d.z < -.05: w.append(v + d * min((v.z - max(base, 0)) / -d.z, 6))
        pts += [world_to_camera_view(sc, cam, v)[:2] for v in w]
    P = np.array(pts); a, b = P.min(0) - (.07, .10), P.max(0) + (.07, .08); a, b = np.clip(a, 0, 1), np.clip(b, 0, 1); return a, b

def load(path): im = bpy.data.images.load(path); im.colorspace_settings.name = 'Non-Color'; w, h = im.size; a = np.empty(w * h * 4, np.float32); im.pixels.foreach_get(a); bpy.data.images.remove(im); return a.reshape(h, w, 4)[..., :3]

def main():
    a = argparse.ArgumentParser(); a.add_argument('scene'); a.add_argument('--at', type=float); a.add_argument('--poster', action='store_true'); a.add_argument('--loop', action='store_true'); a.add_argument('--w', type=int); a.add_argument('--samples', type=int); a.add_argument('--fps', type=float); a.add_argument('--out', default=core.S + '/out'); a.add_argument('--threads', type=int, default=2); a.add_argument('--nocloth', action='store_true'); a = a.parse_args()
    name = a.scene.zfill(2); core.reset(); shot = importlib.import_module('scene_' + name).build(); say('built'); os.makedirs(a.out, exist_ok=True); sc = bpy.context.scene; cloth = None if a.nocloth or not shot.get('cloth', True) else Cloth()
    start = shot['still'] if a.at is None else a.at
    if not a.loop:
        w = a.w or (2000 if a.poster else 640); shot['tick'](start); cloth and cloth.fall(); say('clothes'); core.render(f'{a.out}/{name}.png', w, w // 2, a.samples or (24 if a.poster else 10), threads=a.threads); say('done'); return
    # the loop starts at the poster's moment, so the film takes over from the picture without a jump
    w = a.w or 1600; h = w // 2; fps = a.fps or shot['fps']; n = round(shot['loop'] * fps); times = [start + i / fps for i in range(n)]; d = f'{a.out}/loop{name}'; os.makedirs(d, exist_ok=True); whole = shot.get('wind')
    if not whole:   # only people move here: the grass keeps the shape it has in the picture, so it stays crisp and light to send
        import sets; shot['tick'](start); sets.Grass.sway = lambda *_: None
    box = (np.zeros(2), np.ones(2)) if whole else region(shot, times); say('moving part', np.round(np.r_[box], 2).tolist()); shot['tick'](start); cloth and cloth.fall(); sc.render.use_persistent_data = True
    full = f'{d}/full.png'; core.render(full, w, h, a.samples or 16, threads=a.threads); say('still'); base = load(full); r = sc.render
    r.use_border = r.use_crop_to_border = not whole; r.border_min_x, r.border_min_y = map(float, box[0]); r.border_max_x, r.border_max_y = map(float, box[1])
    for k in range(3): cloth and (shot['tick'](times[k - 3]), cloth.fall())
    for i, t in enumerate(times):
        shot['tick'](t); cloth and cloth.fall(); p = f'{d}/part{i:03d}.png'; core.render(p, w, h, a.samples or 8, threads=a.threads)
        if i % 8 == 0: say('frame', i, 'of', n)
    np.savez(f'{d}/info.npz', box=np.r_[box], fps=fps, n=n); say('done')
main()
