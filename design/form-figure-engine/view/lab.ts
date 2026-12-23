// Measurement overlay for the Kinematic lab look: joint angles, the bar's path and the balance line. Every number
// is measured from the pose on screen, never read from the exercise file.
import type { Body } from '../../../apps/form/src/features/shared/figure3d/body';
import { measure, type Bones } from '../../../apps/form/src/features/shared/figure3d/solve';
import { STRIDE, type Track } from '../../../apps/form/src/features/shared/figure3d/track';
import type { Line } from './renderer';
export type Label = { at: number[]; text: string };

export function bonesFrom(body: Body, row: Float32Array): Bones {
  const out: Bones = {};
  body.names.forEach((n, i) => { const o = i * STRIDE; out[n] = { r: [row[o], row[o + 1], row[o + 2], row[o + 3]], p: [row[o + 4], row[o + 5], row[o + 6]] }; });
  return out;
}
const sub = (a: readonly number[], b: readonly number[]) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const unit = (a: number[]) => { const l = Math.hypot(...a) || 1; return a.map((x) => x / l); };

export function labMarks(body: Body, track: Track, row: Float32Array, yaw: number, ink: string, accent: string): { lines: Line[]; labels: Label[] } {
  const bones = bonesFrom(body, row), S = Math.sin(yaw) >= -0.001 ? 'L' : 'R', a = measure(body, bones, S), lines: Line[] = [], labels: Label[] = [];
  const p = (n: string) => bones[n + S].p as readonly number[];
  const limb = [['humL', 'ulnaL', 'handL'], ['femL', 'tibL', 'footL', 'toeL']].map((c) => c.map((n) => bones[n.slice(0, -1) + S].p as readonly number[]));
  for (const c of [...limb, [bones.pelvis.p, bones.thorax.p, bones.neckA.p, bones.head.p]]) lines.push({ points: c, color: accent, width: 2, alpha: 0.9 });
  const arc = (at: readonly number[], from: readonly number[], to: readonly number[], text: string) => {
    const u = unit(sub(from, at)), v = unit(sub(to, at)), pts: number[][] = [];
    for (let i = 0; i <= 14; i += 1) { const m = unit([0, 1, 2].map((k) => u[k] * (1 - i / 14) + v[k] * (i / 14))); pts.push([0, 1, 2].map((k) => at[k] + m[k] * 0.085)); }
    lines.push({ points: pts, color: accent, width: 2.5 });
    labels.push({ at: [0, 1, 2].map((k) => at[k] + (pts[7][k] - at[k]) * 2), text });
  };
  const work = track.exercise.root.mode === 'plank' || track.exercise.root.mode === 'hang' || track.exercise.root.mode === 'bench' ? ['elbow', 'shoulder'] : /Press|Arms|Shoulders/.test(track.exercise.group) ? ['elbow', 'shoulder'] : track.exercise.group === 'Pull' ? ['hip', 'elbow'] : ['hip', 'knee'];
  if (work.includes('knee')) arc(p('tib'), p('fem'), p('foot'), `Knee ${Math.round(a.knee)}°`);
  if (work.includes('hip')) arc(p('fem'), bones.thorax.p, p('tib'), `Hip ${Math.round(a.hip)}°`);
  if (work.includes('elbow')) arc(p('ulna'), p('hum'), p('hand'), `Elbow ${Math.round(a.elbow)}°`);
  if (work.includes('shoulder')) arc(p('hum'), p('ulna'), bones.L3.p, `Shoulder ${Math.round(a.shoulder)}°`);
  const x = track.bones * STRIDE;
  if (track.hasBar || track.bells) {
    const o = track.hasBar ? 1 : S === 'L' ? 3 : 6, path: number[][] = [];
    for (let i = 0; i <= track.samples; i += 2) { const q = (i % track.samples) * track.row + x + (track.hasBar ? 0 : o); path.push([track.data[q], track.data[q + 1], track.data[q + 2]]); }
    lines.push({ points: path, color: accent, width: 2, alpha: 0.55 });
  }
  if (track.exercise.root.mode === 'stand') {
    const c = [row[x + 18], row[x + 19], row[x + 20]], dash: number[][] = [];
    for (let i = 0; i <= 28; i += 1) dash.push([c[0], c[1] * (1 - i / 28), c[2]]);
    lines.push({ points: dash, color: ink, width: 1.5, alpha: 0.6, dash: true });
    lines.push({ points: [[c[0], 0, c[2] - 0.05], [c[0], 0, c[2] + 0.05]], color: ink, width: 2.5 });
  }
  return { lines, labels };
}
