// Loads the figure: one continuous body with a skeleton, a muscle relief and a contact shade at every point.
export type FigureHeader = { schema: string; attribution: string; body: string; lo: number[]; hi: number[]; count: number; bones: string[]; /** Where each joint sits in the sculpted pose, then the turn from the engine's rest pose to it (xyzw). */ bind: number[][]; views: Record<string, [number, number, string]>; bytes: number; adler: number };
export type Figure = { count: number; joints: string[]; bind: number[][]; base: Float32Array; indices: Uint32Array; bones: Uint8Array; weights: Uint8Array; /** Metres the muscles rise above, or dip below, the base. */ height: Float32Array; /** How open each point is to the light. */ ao: Float32Array };

function adler32(b: Uint8Array): number {
  let x = 1, y = 0;
  for (let i = 0; i < b.length;) { const end = Math.min(i + 3800, b.length); for (; i < end; i += 1) { x += b[i]; y += x; } x %= 65521; y %= 65521; }
  return ((y << 16) | x) >>> 0;
}

export function readFigure(header: FigureHeader, bin: ArrayBuffer): Figure {
  if (header.schema !== 'form.figure/2') throw new Error('This figure file is a newer or unknown format');
  // The index and the mesh are two files. A cached or half-downloaded one paired with the other draws a tangle of
  // triangles rather than failing, so they are checked against each other before anything is built.
  if (bin.byteLength !== header.bytes) throw new Error('The figure files do not match: wrong size');
  if (adler32(new Uint8Array(bin)) !== header.adler) throw new Error('The figure files do not match: contents differ');
  const { lo, hi, views, count } = header, u8 = (k: string) => new Uint8Array(bin, views[k][0], views[k][1]), pos = new Uint16Array(bin, views.pos[0], views.pos[1]);
  return {
    count, joints: header.bones, bind: header.bind, base: Float32Array.from(pos, (p, i) => lo[i % 3] + p / 65535 * (hi[i % 3] - lo[i % 3])),
    indices: views.idx[2] === 'u2' ? Uint32Array.from(new Uint16Array(bin, views.idx[0], views.idx[1])) : new Uint32Array(bin, views.idx[0], views.idx[1]),
    bones: u8('bone'), weights: u8('weight'), height: Float32Array.from(u8('height'), (x) => (x - 128) * 1e-4), ao: Float32Array.from(u8('ao'), (x) => x / 255),
  };
}
