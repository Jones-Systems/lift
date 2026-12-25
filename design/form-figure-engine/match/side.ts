// Page behind side.mjs: draws real frames above our figure, through the same camera, and posts one picture per lift.
import header from '../../../apps/form/assets/figure/anatomy.json';
import { createBody } from '../../../apps/form/src/features/shared/figure3d/body'; import { parseExercise } from '../../../apps/form/src/features/shared/figure3d/exercise'; import { compileTrack, sampleTrack } from '../../../apps/form/src/features/shared/figure3d/track';
import { readFigure } from '../view/asset'; import { BUILDS, LOOKS } from '../view/looks'; import { FormRenderer } from '../view/renderer';

type P = [number, number]; type Lines = Record<string, [P, P]>;
type Cell = { frame: string | null; t: number; word: string; real: Lines; ours: Lines; asked: Lines; errors: [string, number][] };
type Row = { id: string; shot: string; title: string; holdout: boolean; camera: { yaw: number; pitch: number; roll: number; distance: number; focal: number; across: number; up: number }; aspect: number; mirror: boolean; cells: Cell[] };
const RAD = Math.PI / 180, TALL = 420, GAP = 6, FOOT = 40, REAL = '#17c964', OURS = '#ff7a1a';
const image = (src: string) => new Promise<HTMLImageElement>((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error(src)); i.src = src; });

(async () => {
  try {
    const jobs = await (await fetch('jobs.json')).json() as { lift: string; bare: boolean; raw: unknown; rows: Row[] }[];
    const fig = readFigure(await (await fetch('figure.json')).json(), await (await fetch('figure.bin')).arrayBuffer()), body = createBody(header as any), gl = document.createElement('canvas');
    document.body.append(gl); (globalThis as any).LENS = 0.27;
    const r = new FormRenderer(gl, fig, body, LOOKS[0], BUILDS[1].shape);
    for (const job of jobs) {
      const parsed = parseExercise(job.raw as any); if (!parsed.ok) throw new Error(parsed.errors.join());
      const track = compileTrack(body, parsed.exercise), row = new Float32Array(track.row);
      const boxes = job.rows.map((v) => {
        const pts = v.cells.flatMap((c) => [...Object.values(c.real), ...Object.values(c.ours)].flat()), xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]), m = 0.09 * (Math.max(...ys) - Math.min(...ys)) + 0.02;
        return { x: Math.min(...xs) - m, y: Math.min(...ys) - m, w: Math.max(...xs) - Math.min(...xs) + 2 * m, h: Math.max(...ys) - Math.min(...ys) + 2 * m };
      });
      const wide = boxes.map((b) => Math.round(b.w / b.h * TALL)), out = document.createElement('canvas'), n = job.rows[0].cells.length;
      out.width = Math.max(...wide.map((w) => (w + GAP) * n)); out.height = job.rows.length * (2 * TALL + GAP + FOOT + 26); const cx = out.getContext('2d')!;
      cx.fillStyle = '#fff'; cx.fillRect(0, 0, out.width, out.height); cx.lineCap = 'round';
      for (const [k, v] of job.rows.entries()) {
        const b = boxes[k], W = wide[k], s = TALL / b.h, top = k * (2 * TALL + GAP + FOOT + 26) + 26, c = v.camera;
        cx.fillStyle = '#111'; cx.font = '600 15px system-ui'; cx.textAlign = 'left';
        cx.fillText(`${job.lift}   ${v.id}, “${v.title}”${v.holdout ? ', held out of tuning' : ''}. Green: the athlete. Orange: our figure's limbs. Camera ${Math.round(c.yaw)}° round, ${Math.round(c.pitch)}° down.`, 4, top - 8, out.width - 8);
        // The whole picture is drawn at this size, then cut to the window that holds both bodies.
        const H = Math.round(s), full = Math.round(H * v.aspect);
        for (const [i, cell] of v.cells.entries()) {
          const x0 = i * (W + GAP), to = (p: P, y0: number): P => [x0 + (p[0] - b.x) * s, y0 + (b.y + b.h - p[1]) * s];
          const lines = (L: Lines, y0: number, colour: string, width: number) => { cx.strokeStyle = colour; cx.lineWidth = width; for (const [a, z] of Object.values(L)) { cx.beginPath(); cx.moveTo(...to(a, y0)); cx.lineTo(...to(z, y0)); cx.stroke(); } };
          const clip = (y0: number, draw: () => void) => { cx.save(); cx.beginPath(); cx.rect(x0, y0, W, TALL); cx.clip(); cx.fillStyle = '#e8eef2'; cx.fillRect(x0, y0, W, TALL); draw(); cx.restore(); };
          const mid = (y0: number) => to([0, 0], y0);
          if (cell.frame) { const im = await image(`frames/${cell.frame}`); clip(top, () => { const [mx, my] = mid(top); cx.save(); cx.translate(mx, my); if (v.mirror) cx.scale(-1, 1); cx.drawImage(im, -full / 2, -H / 2, full, H); cx.restore(); lines(cell.real, top, REAL, 3); lines(cell.asked, top, OURS, 3); }); }
          sampleTrack(track, Math.min(0.99999, cell.t / track.seconds), row);
          const [sy, cy, sp, cp, sr, cr] = [c.yaw, c.pitch, c.roll].flatMap((a) => [Math.sin(a * RAD), Math.cos(a * RAD)]), right = [cy, 0, -sy], up = [-sp * sy, cp, -sp * cy], across = -(c.across * cr + c.up * sr), high = -(c.up * cr - c.across * sr);
          // The body can stand outside the clip's own picture, so ours is drawn on a sheet twice as large.
          gl.style.width = `${full * 2}px`; gl.style.height = `${H * 2}px`; (globalThis as any).LENS = 2 * Math.atan(1 / c.focal);
          r.render({ version: 1, row, t: 0, rep: 0, phase: 'start', depth: 0, track, opacity: 1 } as any, [{ x: 0, y: 0, w: full * 2, h: H * 2, yaw: c.yaw * RAD, pitch: c.pitch * RAD, zoom: 1, distance: c.distance, focus: [0, 1, 2].map((q) => right[q] * across + up[q] * high) }]);
          if (job.bare) {
            const one = document.createElement('canvas'), o = one.getContext('2d')!; one.width = full; one.height = H; o.translate(full / 2, H / 2); o.rotate(-c.roll * RAD); o.drawImage(gl, -full, -H, full * 2, H * 2);
            await fetch(`/${job.lift}_${v.shot.replace('/', '-')}_${i}`, { method: 'POST', body: await new Promise<Blob>((ok) => { one.toBlob((q) => ok(q!), 'image/jpeg', 0.92); }) }); continue;
          }
          const y1 = top + TALL + GAP; clip(y1, () => { const [mx, my] = mid(y1); cx.save(); cx.translate(mx, my); cx.rotate(-c.roll * RAD); cx.drawImage(gl, -full, -H, full * 2, H * 2); cx.restore(); lines(cell.ours, y1, OURS, 2); });
          cx.fillStyle = '#111'; cx.font = '600 14px system-ui'; cx.fillText(cell.word, x0 + 4, y1 + TALL + 16); cx.font = '13px system-ui'; const says = cell.errors.map(([m, e]) => `${m.replace('A', ' a')} ${Math.round(e)}°`); while (says.length > 1 && cx.measureText(says.join('  ')).width > W - 4) says.pop(); cx.fillText(says.join('  '), x0 + 4, y1 + TALL + 33);
        }
      }
      if (!job.bare) await fetch(`/${job.lift}`, { method: 'POST', body: await new Promise<Blob>((ok) => { out.toBlob((q) => ok(q!), 'image/jpeg', 0.88); }) });
    }
  } catch (e) { await fetch('/error', { method: 'POST', body: String((e as Error).stack) }); }
})();
