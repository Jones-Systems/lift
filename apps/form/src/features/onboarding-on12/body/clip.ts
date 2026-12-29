// One repetition, solved ahead of time by the shared figure engine: some 40 to 160 poses that playback blends between. Solving on
// the phone would hold up the page for up to a second. make/ writes these files.
import { EXTRA, STRIDE } from '../../shared/figure3d/track';

const MARK = 0x3132, HEAD = 16, /** Metres at full scale. */ REACH = 3;
export type Clip = { seconds: number; samples: number; bones: number; row: number; data: Float32Array; hasBar: boolean; hasFixedBar: boolean; bells: number; bench: { height: number; from: number; to: number } | null };

/** The scale of each number in a row: turns are at most 1, places are in metres. */
const scaleOf = (k: number, bones: number) => (k < bones * STRIDE && k % STRIDE < 4 ? 1 : REACH);
/** Only what is drawn: bar, weights and fixed bar. The rest of a row stays empty. */
const DRAWN = 18;

export function readClip(bin: ArrayBuffer): Clip {
  const h = new Float32Array(bin, 0, HEAD), [mark, samples, bones, seconds] = h, row = bones * STRIDE + EXTRA, kept = bones * STRIDE + DRAWN;
  if (mark !== MARK || bin.byteLength < HEAD * 4 + samples * kept * 2) throw new Error('This movement did not load whole');
  const raw = new Int16Array(bin, HEAD * 4, samples * kept), data = new Float32Array(samples * row), scale = Float32Array.from({ length: kept }, (_, k) => scaleOf(k, bones) / 32767);
  for (let s = 0; s < samples; s += 1) for (let k = 0; k < kept; k += 1) data[s * row + k] = raw[s * kept + k] * scale[k];
  return { seconds, samples, bones, row, data, hasBar: h[4] > 0, hasFixedBar: h[5] > 0, bells: h[6], bench: h[7] > 0 ? { height: h[8], from: h[9], to: h[10] } : null };
}
export function writeClip(c: Clip): ArrayBuffer {
  const kept = c.bones * STRIDE + DRAWN, bin = new ArrayBuffer(HEAD * 4 + Math.ceil(c.samples * kept / 2) * 4), raw = new Int16Array(bin, HEAD * 4);
  new Float32Array(bin, 0, HEAD).set([MARK, c.samples, c.bones, c.seconds, +c.hasBar, +c.hasFixedBar, c.bells, c.bench ? 1 : 0, c.bench?.height ?? 0, c.bench?.from ?? 0, c.bench?.to ?? 0]);
  for (let s = 0; s < c.samples; s += 1) for (let k = 0; k < kept; k += 1) raw[s * kept + k] = Math.round(Math.min(1, Math.max(-1, c.data[s * c.row + k] / scaleOf(k, c.bones))) * 32767);
  return bin;
}
