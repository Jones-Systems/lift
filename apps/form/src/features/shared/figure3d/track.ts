// A compiled rep. Solving happens once, when an exercise is picked; playback then only blends two rows of
// numbers, with no allocation and no solving, so frame time does not depend on the exercise. The same flat
// buffer can be handed to a native renderer once and played there without crossing the bridge every frame.
import type { Body } from './body';
import type { Exercise } from './exercise';
import type { Vec } from './math';
import { createClip, phaseAt, repSeconds, type Clip, type Phase } from './motion';

/** Floats per bone: rotation quaternion then pivot position. */
export const STRIDE = 7;
/** Extra floats per row: bar, bell L, bell R, bell directions, fixed bar, centre of mass (xyz each), trunk, effort, bar bend. */
export const EXTRA = 24;
/** Radius of a full-size plate: a loaded bar on the floor has its centre this high. */
export const PLATE = 0.225;
/** A lift's load is a share of body mass. Until a file says whose, it is this many kilograms. */
export const BODY_KG = 75;
/** Newton square metres: a solid steel shaft 28 mm thick, as in a men's competition bar. */
const BAR_STIFFNESS = 200e9 * Math.PI * 0.028 ** 4 / 64;
/** The part of the bar that hangs with the plates is all but its shaft, which is about this many kilograms. */
const SHAFT_KG = 6.3;
/** Metres from the middle of the bar to the middle of its plates, and to the edge of the back it lies on in a squat. */
const PLATES_AT = 0.725, BACK_AT = 0.17;
/**
 * How far the plates hang below the hands, in metres, when the load moves with `up` metres per second squared. The bar is a
 * beam held at two places: between them it bows by the same moment all along, outside them it droops like a shelf.
 */
export function barBend(kg: number, heldAt: number, up = 0): number {
  const end = Math.max(0, kg - SHAFT_KG) / 2 * (9.81 + up), arm = Math.max(0, PLATES_AT - heldAt);
  return Math.max(0, end * arm * arm * (heldAt + arm / 3) / BAR_STIFFNESS);
}
export type Track = {
  id: string; exercise: Exercise; seconds: number; samples: number; bones: number; row: number; data: Float32Array;
  hasBar: boolean; hasFixedBar: boolean; bells: number; bench: { height: number; from: number; to: number } | null; midfoot: Vec;
};

export function compileTrack(body: Body, exercise: Exercise, clip: Clip = createClip(body, exercise)): Track {
  const seconds = repSeconds(exercise);
  // About 30 rows a second. Blending between them stays well under a millimetre at that spacing.
  const samples = Math.min(360, Math.max(60, Math.ceil(seconds * 30)));
  const bones = body.names.length, row = bones * STRIDE + EXTRA;
  const data = new Float32Array(samples * row);
  let first = null as ReturnType<Clip['pose']> | null;
  for (let i = 0; i < samples; i += 1) {
    const p = clip.pose(i / samples);
    first ??= p;
    const o = i * row;
    for (let b = 0; b < bones; b += 1) {
      const bone = p.bones[body.names[b]];
      const q = o + b * STRIDE;
      // Keep every quaternion on the same side as the row before, so blending takes the short way round.
      let s = 1;
      if (i) { const w = q - row; s = data[w] * bone.r[0] + data[w + 1] * bone.r[1] + data[w + 2] * bone.r[2] + data[w + 3] * bone.r[3] < 0 ? -1 : 1; }
      for (let k = 0; k < 4; k += 1) data[q + k] = bone.r[k] * s;
      for (let k = 0; k < 3; k += 1) data[q + 4 + k] = bone.p[k];
    }
    const x = o + bones * STRIDE;
    data.set(p.props.bar ?? [0, 0, 0], x);
    p.props.bells.forEach((b, j) => { data.set(b.at, x + 3 + j * 3); data.set(b.dir, x + 9 + j * 3); });
    data.set(p.props.fixedBar ?? [0, 0, 0], x + 15);
    data.set(p.com, x + 18);
    data[x + 21] = p.trunk; data[x + 22] = p.effort;
  }
  // A loaded bar bends, a few millimetres at these loads and a little more while it speeds up. The plates stay on the floor
  // until the bar has taken their weight.
  if (first!.props.bar) for (let i = 0; i < samples; i += 1) {
    const at = (k: number) => ((i + k + samples) % samples) * row, y = (k: number) => data[at(k) + bones * STRIDE + 1], dt = 3 * seconds / samples;
    const h = exercise.hands, held = 'from' in h && h.from === 'back' ? BACK_AT : Math.abs(data[at(0) + body.names.indexOf('handL') * STRIDE + 4]);
    const up = Math.min(9.81, Math.max(-9.81, (y(3) + y(-3) - 2 * y(0)) / (dt * dt)));
    data[at(0) + bones * STRIDE + 23] = Math.max(0, Math.min(barBend(exercise.load.share * BODY_KG, held, up), y(0) - PLATE));
  }
  for (let i = 0; i < data.length; i += 1) if (!Number.isFinite(data[i])) throw new Error(`${exercise.id}: the solver produced an invalid value`);
  const props = first!.props;
  return { id: exercise.id, exercise, seconds, samples, bones, row, data, hasBar: !!props.bar, hasFixedBar: !!props.fixedBar, bells: props.bells.length, bench: props.bench, midfoot: first!.midfoot };
}

/** Writes the row at rep position t into `out` (length `track.row`). Wraps cleanly from the last row to the first. */
export function sampleTrack(track: Track, t: number, out: Float32Array): void {
  const { samples, row, data, bones } = track;
  const f = (((t % 1) + 1) % 1) * samples;
  const i = Math.min(samples - 1, Math.floor(f)), j = (i + 1) % samples, w = f - i;
  blendRows(data, i * row, data, j * row, w, bones, row, out);
}

export function blendRows(a: Float32Array, ao: number, b: Float32Array, bo: number, w: number, bones: number, row: number, out: Float32Array): void {
  for (let k = 0; k < row; k += 1) out[k] = a[ao + k] + (b[bo + k] - a[ao + k]) * w;
  for (let n = 0; n < bones; n += 1) {
    const q = n * STRIDE;
    const s = a[ao + q] * b[bo + q] + a[ao + q + 1] * b[bo + q + 1] + a[ao + q + 2] * b[bo + q + 2] + a[ao + q + 3] * b[bo + q + 3] < 0 ? -1 : 1;
    if (s < 0) for (let k = 0; k < 4; k += 1) out[q + k] = a[ao + q + k] * (1 - w) - b[bo + q + k] * w;
    const l = Math.hypot(out[q], out[q + 1], out[q + 2], out[q + 3]) || 1;
    for (let k = 0; k < 4; k += 1) out[q + k] /= l;
  }
}
export type { Phase };
export { phaseAt };
