"""Renders scenes: film.py SCENE [--frame N | --loop] [--w 640] [--samples 16] [--out DIR] [--threads 2] [--step 1]"""
import argparse, importlib, os, sys, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import core

def main():
    a = argparse.ArgumentParser(); a.add_argument('scene'); a.add_argument('--frame', type=float); a.add_argument('--loop', action='store_true'); a.add_argument('--w', type=int, default=640); a.add_argument('--samples', type=int, default=16); a.add_argument('--out', default=core.S + '/out'); a.add_argument('--threads', type=int, default=2); a.add_argument('--part', default='0/1'); a = a.parse_args()
    t = time.time(); name = a.scene.zfill(2); core.reset(); scenes = importlib.import_module('scene_' + name); shot = scenes.build(); print('built', round(time.time() - t, 1), flush=True); os.makedirs(a.out, exist_ok=True)
    # a shot gives: tick(seconds), loop (seconds), fps, still (seconds of the poster)
    if a.loop:
        i, n = map(int, a.part.split('/')); total = round(shot['loop'] * shot['fps'])
        for f in range(total):
            if f % n != i: continue
            p = f'{a.out}/{name}-{f:03d}.png'
            if os.path.exists(p): continue
            shot['tick'](f / shot['fps']); core.render(p, a.w, a.w // 2, a.samples, threads=a.threads)
    else:
        s = shot['still'] if a.frame is None else a.frame; shot['tick'](s); core.render(f'{a.out}/{name}.png', a.w, a.w // 2, a.samples, threads=a.threads)
    print('done', round(time.time() - t, 1), flush=True)
main()
