// Contact-sheet page for looking at poses: ?look=..&ex=a,b&t=0,.5&yaw=0,90
import header from '../../../apps/form/assets/figure/anatomy.json';
import { createBody } from '../../../apps/form/src/features/shared/figure3d/body'; import { parseExercise } from '../../../apps/form/src/features/shared/figure3d/exercise'; import { compileTrack, sampleTrack } from '../../../apps/form/src/features/shared/figure3d/track';
import { readFigure } from './asset'; import { BUILDS, LOOKS } from './looks'; import { FormRenderer } from './renderer';
import { EXERCISE_FILES } from '../../../apps/form/src/features/shared/figure3d/exercises';
const EXERCISES = EXERCISE_FILES;
const q = new URLSearchParams(location.search), num = (k: string, d: string) => (q.get(k) ?? d).split(',').map(Number);
(async () => {
  try {
    const model = q.get('model'), dir = model && /^[a-z0-9-]+$/.test(model) ? model + '/' : '';
    const index = await (await fetch(dir + 'figure.json')).json(), skeleton = dir ? await (await fetch(dir + 'anatomy.json')).json() : header;
    const shared = index.shared ? await (await fetch('figure.bin?' + index.shared.adler)).arrayBuffer() : undefined;
    const fig = readFigure(index, await (await fetch(dir + 'figure.bin?' + index.adler)).arrayBuffer(), shared), body = createBody(skeleton);
    if (JSON.stringify(skeleton.bind) !== JSON.stringify(fig.bind)) throw new Error('The skeleton and skin do not match');
    const canvas = document.querySelector('canvas')!, looks = (q.get('look') ?? 'chart').split(','), exs = (q.get('ex') ?? 'back-squat').split(','), ds = num('d', '0,1'), yaws = num('yaw', '0,90'), W = +(q.get('w') ?? 300), H = +(q.get('h') ?? 420), zoom = +(q.get('zoom') ?? 1), pitch = +(q.get('pitch') ?? 4);
    const cells: { build: string; look: string; ex: string; d: number; yaw: number }[] = []; for (const look of looks) for (const ex of exs) for (const d of ds) for (const yaw of yaws) for (const build of (q.get('build') ?? (dir ? 'sculpt' : 'athletic')).split(',')) cells.push({ build, look, ex, d, yaw });
    const cols = +(q.get('cols') ?? ds.length * yaws.length), out = document.createElement('canvas'); out.width = cols * W; out.height = Math.ceil(cells.length / cols) * H; const cx = out.getContext('2d')!;
    canvas.style.width = W + 'px'; canvas.style.height = H + 'px';
    const r = new FormRenderer(canvas, fig, body, LOOKS[0], BUILDS[1].shape);
    cells.forEach((c, i) => {
      const p = parseExercise((EXERCISES as any)[c.ex]); if (!p.ok) throw new Error(p.errors.join()); const e = p.exercise, tr = compileTrack(body, e), row = new Float32Array(tr.row);
      sampleTrack(tr, (e.tempo.start + e.tempo.out * c.d * 0.9999) / tr.seconds, row); r.look = LOOKS.find((l) => l.id === c.look)!; r.shape = c.build === 'sculpt' ? { definition: 1, mass: 0 } : BUILDS.find((b) => b.id === c.build)!.shape;
      r.render({ version: 1, row, t: 0, rep: 0, phase: 'start', depth: c.d, track: tr, opacity: +(q.get('opacity') ?? 1) }, [{ x: 0, y: 0, w: W, h: H, yaw: c.yaw * Math.PI / 180, pitch: pitch * Math.PI / 180, zoom, focus: q.get('focus') ? [...row.slice(body.names.indexOf(q.get('focus')!) * 7 + 4, body.names.indexOf(q.get('focus')!) * 7 + 7)] : undefined }]);
      cx.drawImage(canvas, (i % cols) * W, Math.floor(i / cols) * H);
    });
    canvas.remove(); document.body.append(out, fig.attribution); document.title = 'done';
  } catch (e) { document.body.textContent = String((e as Error).stack); document.title = 'error'; }
})();
