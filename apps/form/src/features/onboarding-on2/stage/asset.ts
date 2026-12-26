// Copied from the figure study. Loads the figure: one continuous body with a height, a muscle and a distance to that muscle's edge at every point.
export type Muscle = { name: string; group: string; side: string; /** A muscle hidden wholly beneath this one. */ over?: string };
export type FigureHeader = { schema: string; attribution: string; lo: number[]; hi: number[]; count: number; bones: string[]; /** Where each joint sits in the sculpted pose, then the turn from the engine's rest pose to it (xyzw). */ bind: number[][]; views: Record<string, [number, number, string]>; labels: Muscle[]; bytes: number; adler: number };
export type Figure = { count: number; attribution: string; joints: string[]; bind: number[][]; labels: Muscle[]; base: Float32Array; indices: Uint32Array; bones: Uint8Array; weights: Uint8Array; /** Metres the muscles rise above, or dip below, the base. */ height: Float32Array; label: Uint8Array; /** The muscle on the far side, for points that lie on a border. */ other: Uint8Array; /** 0 on the line between two muscles, 1 at 2 cm from it. */ edge: Float32Array; ao: Float32Array; /** Metres across the fibres of the muscle, for drawing them. */ fibre: Float32Array };

export function adler32(b: Uint8Array): number {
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
    count, attribution: header.attribution, joints: header.bones, bind: header.bind, labels: header.labels, base: Float32Array.from(pos, (p, i) => lo[i % 3] + p / 65535 * (hi[i % 3] - lo[i % 3])),
    indices: views.idx[2] === 'u2' ? Uint32Array.from(new Uint16Array(bin, views.idx[0], views.idx[1])) : new Uint32Array(bin, views.idx[0], views.idx[1]), bones: u8('bone'), weights: u8('weight'), label: u8('label'), other: u8('other'),
    height: Float32Array.from(u8('height'), (x) => (x - 128) * 1e-4), edge: Float32Array.from(u8('edge'), (x) => x / 255), fibre: Float32Array.from(new Uint16Array(bin, views.fibre[0], views.fibre[1]), (x) => (x - 32768) * 1e-5), ao: Float32Array.from(u8('ao'), (x) => x / 255),
  };
}
