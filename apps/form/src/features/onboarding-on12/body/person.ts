// One dressed person, laid out exactly as the graphics chip reads them, so that opening a figure means one download and one
// copy and never holds up the page. make/ writes these files.
import type { Age } from './tokens';

const MARK = 0x31326e6f, HEAD = 64;
/** Bytes for one point: place, light and inside of a hem, place on the bare body, share of arm and head, direction, bones, weights. */
export const POINT = 28;
export type Person = {
  points: number; corners: number; /** The box that every place is counted in. */ lo: number[]; span: number[];
  /** Metres each shoulder sits closer to the middle than the skeleton that moves them. */ narrow: number;
  vertices: Uint8Array; indices: Uint16Array | Uint32Array;
};
const wide = (points: number) => points > 65535;

export function readPerson(bin: ArrayBuffer): Person {
  const n = new Uint32Array(bin, 0, 16), f = new Float32Array(bin, 0, 16), [mark, points, corners] = n;
  // A download that broke off would draw a tangle of triangles rather than fail, so its length is checked first.
  if (mark !== MARK || bin.byteLength < HEAD + points * POINT + corners * (wide(points) ? 4 : 2)) throw new Error('This person did not load whole');
  const at = HEAD + points * POINT;
  return { points, corners, lo: [...f.subarray(3, 6)], span: [...f.subarray(6, 9)], narrow: f[9], vertices: new Uint8Array(bin, HEAD, points * POINT), indices: wide(points) ? new Uint32Array(bin, at, corners) : new Uint16Array(bin, at, corners) };
}

export type Dressed = { pos: Float32Array; nor: Float32Array; base: Float32Array; /** Open to the light, inside of a hem, arm, head. */ extra: Float32Array; bones: Uint8Array; weights: Uint8Array; indices: Uint32Array };
export function writePerson(s: Dressed, narrow: number): ArrayBuffer {
  // Points no triangle uses are left out, and the rest are put in the order they are drawn.
  const to = new Int32Array(s.pos.length / 3).fill(-1), order: number[] = [], indices = s.indices.map((v) => { if (to[v] < 0) { to[v] = order.length; order.push(v); } return to[v]; });
  const lo = [9, 9, 9], hi = [-9, -9, -9]; for (const from of [s.pos, s.base]) for (const v of order) for (let k = 0; k < 3; k += 1) { lo[k] = Math.min(lo[k], from[v * 3 + k]); hi[k] = Math.max(hi[k], from[v * 3 + k]); }
  const span = lo.map((l, k) => hi[k] - l), points = order.length, bin = new ArrayBuffer(Math.ceil((HEAD + points * POINT + indices.length * (wide(points) ? 4 : 2)) / 4) * 4), view = new DataView(bin);
  [MARK, points, indices.length].forEach((x, i) => view.setUint32(i * 4, x, true)); [...lo, ...span, narrow].forEach((x, i) => view.setFloat32(12 + i * 4, x, true));
  order.forEach((v, i) => {
    const o = HEAD + i * POINT, byte = (at: number, x: number) => view.setUint8(o + at, Math.round(Math.min(1, Math.max(0, x)) * 255));
    [s.pos, s.base].forEach((from, which) => { for (let k = 0; k < 3; k += 1) view.setUint16(o + which * 8 + k * 2, Math.round((from[v * 3 + k] - lo[k]) / span[k] * 65535), true); });
    byte(6, s.extra[v * 4]); byte(7, s.extra[v * 4 + 1]); byte(14, s.extra[v * 4 + 2]); byte(15, s.extra[v * 4 + 3]);
    let turn = 0; for (let k = 0; k < 3; k += 1) turn |= (Math.round(s.nor[v * 3 + k] * 511) & 1023) << (k * 10); view.setInt32(o + 16, turn, true);
    for (let k = 0; k < 4; k += 1) { view.setUint8(o + 20 + k, s.bones[v * 4 + k]); view.setUint8(o + 24 + k, s.weights[v * 4 + k]); }
  });
  indices.forEach((x, i) => { const o = HEAD + points * POINT; if (wide(points)) view.setUint32(o + i * 4, x, true); else view.setUint16(o + i * 2, x, true); });
  return bin;
}
export type People = Partial<Record<Age, Person>>;
