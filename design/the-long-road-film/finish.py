"""Turns rendered frames into the files the page uses: a graded poster (webp) and a silent loop (webm, mp4)."""
import glob, os, shutil, subprocess, sys, tempfile
import numpy as np
from PIL import Image, ImageFilter
OUT = os.environ.get('FILM_OUT', os.path.join(os.environ.get('FILM_SCRATCH', os.path.join(tempfile.gettempdir(), 'long-road-film')), 'out')); PUB = os.environ.get('FILM_PUB', os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../apps/form-website/public'))

def core_smooth(x): return x * x * (3 - 2 * x)

RICH = {'07': 1.42, '10': 1.27, '11': 1.30}   # colour floods back at the turn and stays

def grade(a, n=''):
    """A little depth, the same for every scene, and how full the colour is."""
    x = a.astype(np.float32) / 255; g = x @ np.array([.2126, .7152, .0722], np.float32); k = RICH.get(n, 1.16)
    if k > 1.2:   # in the golden scenes the field gets the fuller colour, skin stays natural
        hue = (x[..., 1] - x[..., 2]) / np.maximum(x[..., 0] - x[..., 2], .02); warm = np.clip((hue - .40) / .14, 0, 1); k = np.where((x[..., 0] > x[..., 1]) & (x[..., 0] - x[..., 2] > .12), 1.10 + (k - 1.10) * warm, k)[..., None]
    x = g[..., None] + (x - g[..., None]) * k; x = np.clip(x, 0, 1); x = x + .16 * (x - .5) * (1 - np.abs(2 * x - 1)) * 1.6; return np.clip(x, 0, 1) * 255

# small retouches, as shares of the picture: a hard light on a thumbnail held down, a thumb tip that came through the cloth covered again, skin a little warmer in the morning light
RETOUCH = {'01': [('skin', .262, .42, .325, .56), ('hand', .262, .56, .325, .66), ('hand', .725, .40, .875, .47), ('hand', .725, .47, .79, .72), ('skin', .79, .47, .86, .62)],
           '02': [('skin', .212, .20, .275, .30), ('hand', .212, .30, .275, .52), ('spot', .824, .355, .850, .392), ('skin', .76, .34, .805, .42), ('hand', .805, .33, .905, .62), ('hand', .70, .42, .805, .62)],
           '04': [('cloth', .6515, .722, .6675, .772)]}

def clean(x, n):
    """x: the whole picture as an array, before colour."""
    from scipy.ndimage import gaussian_filter, grey_closing, maximum_filter, median_filter
    h, w = x.shape[:2]; x = x.astype(np.float32)
    for kind, *s in RETOUCH.get(n, ()):
        a, b, c, d = [round(v * z) for v, z in zip(s, (w, h, w, h))]; q = x[b:d, a:c]; wide = q[..., 0] - q[..., 2]
        if kind == 'spot': near = median_filter(q, (9, 9, 1)); m = gaussian_filter((q[..., 0] < near[..., 0] - 45).astype(np.float32), .7) * (wide < 30); level = near; m = np.clip(m * 2, 0, 1)
        elif kind == 'cloth': skin = wide > -4; level = np.median(q[~skin], axis=0); m = gaussian_filter(maximum_filter(skin.astype(np.float32), 5), 1.0)
        else: level = q * (.965, .875, .79); m = np.clip((.57 - (q[..., 1] - q[..., 2]) / np.maximum(wide, 1)) / .08, 0, 1) * np.clip((wide - 22) / 14, 0, 1) * np.clip((q[..., 0] - 90) / 60, 0, 1); m = gaussian_filter(grey_closing(m, 11 if kind == 'skin' else 3), .8)
        x[b:d, a:c] = q * (1 - m[..., None]) + level * m[..., None]
    return x

def skies(x):
    """Wide soft tones get their in-between values back, so they do not show steps."""
    from scipy.ndimage import gaussian_filter, maximum_filter, minimum_filter
    x = x.astype(np.float32); g = x.mean(-1); s = gaussian_filter(g, 1.5); flat = gaussian_filter((maximum_filter(s, 41) - minimum_filter(s, 41) < 5).astype(np.float32), 6)
    flat = np.clip(flat * 2 - 1, 0, 1)[..., None]; return x * (1 - flat) + np.stack([gaussian_filter(x[..., i], 14) for i in range(3)], -1) * flat

def poster(n):
    a = grade(skies(clean(np.asarray(Image.open(f'{OUT}/{n}.png').convert('RGB').resize((2000, 1000), Image.LANCZOS)), n)), n)
    a = a + np.random.default_rng(1).normal(0, 1.2, (1000, 2000, 1))   # a trace of grain keeps the skies from banding
    Image.fromarray(np.clip(a + .5, 0, 255).astype(np.uint8)).save(f'{PUB}/story-the-long-road-{n}.webp', quality=84, method=6)

def loop(n, w=1600, rate=24):
    """The silent film. Whatever does not move is the full-size picture itself, so the page stays just as crisp when the film takes over."""
    from scipy.ndimage import gaussian_filter, maximum_filter
    d = f'{OUT}/loop{n}'; z = np.load(d + '/info.npz'); W, H = Image.open(d + '/full.png').size; k0 = w / W; hh = w // 2
    parts = [Image.open(p).convert('RGB') for p in sorted(glob.glob(d + '/part*.png'))]; w0, h = parts[0].size; k = len(parts)
    P = np.stack([np.asarray(p) for p in parts]); m = P.mean(0, dtype=np.float32); s = np.zeros((h, w0), np.float32)
    for q in P: s = np.maximum(s, np.abs(q - m).max(-1))
    moves = lambda s: np.clip((gaussian_filter(maximum_filter(s, 9), 3) - 10) / 14, 0, 1)
    mov = moves(s)
    y1 = H - round(float(z['box'][1]) * H); x0 = round(float(z['box'][0]) * W); y0 = max(0, min(H - h, y1 - h)); x0 = max(0, min(W - w0, x0)); f = np.ones((h, w0), np.float32)
    still = f'{OUT}/{n}.png'; base = np.asarray(Image.open(still if os.path.exists(still) else d + '/full.png').convert('RGB').resize((w, hh), Image.LANCZOS)).astype(np.float32)
    # beside something that moves, the picture must not show through where its cloth fell a little differently
    under = np.asarray(Image.fromarray(base.clip(0, 255).astype(np.uint8)).resize((W, H), Image.LANCZOS))[y0:y0+h, x0:x0+w0]; other = np.abs(under - P[0].astype(np.float32)).max(-1); mov = moves(np.maximum(s, other * maximum_filter(mov > .5, 31)))
    if h < H or w0 < W:   # the rendered part ends in a soft edge
        e = int(.009 * W); r = core_smooth(np.linspace(0, 1, e))
        if y0 > 0: f[:e] *= r[:, None]
        if y0 + h < H: f[-e:] *= r[::-1][:, None]
        if x0 > 0: f[:, :e] *= r
        if x0 + w0 < W: f[:, -e:] *= r[::-1]
    X0, Y0, X1, Y1 = round(x0 * k0), round(y0 * k0), min(w, round((x0 + w0) * k0)), min(hh, round((y0 + h) * k0)); size = (X1 - X0, Y1 - Y0)
    alpha = np.asarray(Image.fromarray(f * mov).resize(size, Image.BILINEAR))[..., None]
    base = skies(base); rng = np.random.default_rng(1); fr = d + '/frames'; os.makedirs(fr, exist_ok=True); [os.remove(x) for x in glob.glob(fr + '/*.png')]
    def part(i): q = parts[i % k].resize(size, Image.LANCZOS); return np.asarray(q.filter(ImageFilter.UnsharpMask(1.1, 45, 1)) if k0 > 1.05 else q).astype(np.float32)
    here = base[Y0:Y1, X0:X1].copy(); first = part(0); fine = here - first; fine *= np.clip(1 - (gaussian_filter(np.abs(fine).max(-1), 1.5) - 14) / 12, 0, 1)[..., None]   # detail only: not a hem that hangs elsewhere
    for i in range(k + 3):   # the finer detail of the picture (hair, weave) stays on wherever a frame is still close to the first one, so the film starts as the very same picture
        q = part(i); near = np.clip(1 - (gaussian_filter(np.abs(q - first).max(-1), 4) - 4) / 10, 0, 1)[..., None]
        a = base.copy(); a[Y0:Y1, X0:X1] = here * (1 - alpha) + np.clip(q + fine * near, 0, 255) * alpha; b = grade(clean(a, n), n); Image.fromarray((b + rng.random((hh, w, 1))).clip(0, 255).astype(np.uint8)).save(f'{fr}/{i:03d}.png', compress_level=1)
    fps = float(z['fps']); dur = k / fps; o = f'{PUB}/story-the-long-road-{n}'
    vf = f'minterpolate=fps={rate}:mi_mode=mci:mc_mode=aobmc:me_mode=bidir:me=epzs:search_param=64:vsbmc=1,trim=duration={dur},setpts=PTS-STARTPTS'; src = ['ffmpeg', '-y', '-loglevel', 'error', '-framerate', str(fps), '-i', f'{fr}/%03d.png', '-vf', vf]
    # both files from one pass over the frames; written under another name first, so the page never meets half a film
    subprocess.run(src + ['-c:v', 'libx264', '-crf', '8', '-preset', 'ultrafast', '-pix_fmt', 'yuv420p', d + '/smooth.mkv'], check=True); src = ['ffmpeg', '-y', '-loglevel', 'error', '-i', d + '/smooth.mkv']
    jobs = [subprocess.Popen(src + ['-c:v', 'libvpx-vp9', '-crf', '35', '-b:v', '0', '-row-mt', '1', '-cpu-used', '3', '-g', '240', '-pix_fmt', 'yuv420p', '-an', d + '/film.webm']), subprocess.Popen(src + ['-c:v', 'libx264', '-crf', '24', '-preset', 'slow', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', '-an', d + '/film.mp4'])]
    assert not any([j.wait() for j in jobs]); [shutil.copyfile(f'{d}/film.{x}', f'{o}.{x}') for x in ('webm', 'mp4')]
    print(n, 'moving', round(float((alpha > .02).mean() * size[0] * size[1] / (w * hh)), 2), 'of the picture', os.path.getsize(o + '.webm') // 1024, 'KB webm', os.path.getsize(o + '.mp4') // 1024, 'KB mp4')

if __name__ == '__main__':
    for n in sys.argv[2:]: {'poster': poster, 'loop': loop}[sys.argv[1]](n.zfill(2))
