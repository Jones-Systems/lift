"""Turns rendered frames into the files the page uses: a graded poster (webp) and a silent loop (webm, mp4)."""
import glob, os, subprocess, sys, tempfile
import numpy as np
from PIL import Image
OUT = os.environ.get('FILM_OUT', os.path.join(os.environ.get('FILM_SCRATCH', os.path.join(tempfile.gettempdir(), 'long-road-film')), 'out')); PUB = os.environ.get('FILM_PUB', os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../apps/form-website/public'))

def core_smooth(x): return x * x * (3 - 2 * x)

RICH = {'07': 1.42, '10': 1.27, '11': 1.30}   # colour floods back at the turn and stays

def grade(a, n=''):
    """A little depth, the same for every scene, and how full the colour is."""
    x = a.astype(np.float32) / 255; g = x @ np.array([.2126, .7152, .0722], np.float32); x = g[..., None] + (x - g[..., None]) * RICH.get(n, 1.16); x = np.clip(x, 0, 1); x = x + .16 * (x - .5) * (1 - np.abs(2 * x - 1)) * 1.6; return (np.clip(x, 0, 1) * 255 + .5).astype(np.uint8)

def poster(n):
    a = grade(np.asarray(Image.open(f'{OUT}/{n}.png').convert('RGB')), n); a = Image.fromarray(a).resize((2000, 1000), Image.LANCZOS)
    a = np.asarray(a) + np.random.default_rng(1).normal(0, .9, (1000, 2000, 1))   # a trace of grain keeps the skies from banding
    Image.fromarray(np.clip(a + .5, 0, 255).astype(np.uint8)).save(f'{PUB}/story-the-long-road-{n}.webp', quality=84, method=6)

def loop(n, w=1440, rate=24):
    d = f'{OUT}/loop{n}'; z = np.load(d + '/info.npz'); base = np.asarray(Image.open(d + '/full.png').convert('RGB')).astype(np.float32); H, W = base.shape[:2]; parts = [np.asarray(Image.open(p).convert('RGB')) for p in sorted(glob.glob(d + '/part*.png'))]; P = np.stack(parts).astype(np.float32); h, w0 = P.shape[1:3]
    # where nothing really moves, use the average of all frames: clean, still, and cheap to send
    m = P.mean(0); s = np.abs(P - m).max(0).max(-1); from scipy.ndimage import gaussian_filter, maximum_filter; mov = np.clip((gaussian_filter(maximum_filter(s, 9), 3) - 10) / 14, 0, 1)[..., None]; P = m + (P - m) * mov
    y1 = H - round(float(z['box'][1]) * H); x0 = round(float(z['box'][0]) * W); y0 = max(0, min(H - h, y1 - h)); x0 = max(0, min(W - w0, x0)); f = np.ones((h, w0), np.float32)
    if h < H or w0 < W:
        e = int(.045 * W); r = core_smooth(np.linspace(0, 1, e))
        if y0 > 0: f[:e] *= r[:, None]
        if y0 + h < H: f[-e:] *= r[::-1][:, None]
        if x0 > 0: f[:, :e] *= r
        if x0 + w0 < W: f[:, -e:] *= r[::-1]
    fr = d + '/frames'; os.makedirs(fr, exist_ok=True); [os.remove(x) for x in glob.glob(fr + '/*.png')]; k = len(P)
    for i in range(k + 3): a = base.copy(); a[y0:y0+h, x0:x0+w0] = base[y0:y0+h, x0:x0+w0] * (1 - f[..., None]) + P[i % k] * f[..., None]; Image.fromarray(grade(a, n)).resize((w, w // 2), Image.LANCZOS).save(f'{fr}/{i:03d}.png', compress_level=1)
    fps = float(z['fps']); dur = k / fps; vf = f'minterpolate=fps={rate}:mi_mode=mci:mc_mode=aobmc:me_mode=bidir:vsbmc=1,trim=duration={dur},setpts=PTS-STARTPTS'; src = ['ffmpeg', '-y', '-loglevel', 'error', '-framerate', str(fps), '-i', f'{fr}/%03d.png', '-vf', vf]; o = f'{PUB}/story-the-long-road-{n}'
    subprocess.run(src + ['-c:v', 'libvpx-vp9', '-crf', '36', '-b:v', '0', '-row-mt', '1', '-cpu-used', '3', '-g', '240', '-pix_fmt', 'yuv420p', '-an', o + '.webm'], check=True); subprocess.run(src + ['-c:v', 'libx264', '-crf', '25', '-preset', 'slow', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', '-an', o + '.mp4'], check=True); print(n, os.path.getsize(o + '.webm') // 1024, 'KB webm', os.path.getsize(o + '.mp4') // 1024, 'KB mp4')

if __name__ == '__main__':
    for n in sys.argv[2:]: {'poster': poster, 'loop': loop}[sys.argv[1]](n.zfill(2))
