// Loads the one anatomy file and builds the one vertex buffer every look and every view draws from.
import type { AnatomyHeader } from '../../../apps/form/src/features/shared/figure3d/body';
export type Part = { n: string; k: 'bone' | 'muscle' | 'skin'; g: string; s: string; v0: number; nv: number; f0: number; nf: number };
export type Header = AnatomyHeader & { schema: string; attribution: string; lo: number[]; hi: number[]; views: Record<string, [number, number, string]>; groups: string[]; parts: Part[]; bytes: number; adler: number };
export type Kind = 'bone' | 'muscle' | 'skin';
export type Asset = { header: Header; vertices: ArrayBuffer; indices: Uint32Array; ranges: Record<Kind, { first: number; count: number }>; count: number };
export const VERTEX_BYTES = 28;

export function adler32(b: Uint8Array): number {
  let x = 1, y = 0;
  for (let i = 0; i < b.length;) { const end = Math.min(i + 3800, b.length); for (; i < end; i += 1) { x += b[i]; y += x; } x %= 65521; y %= 65521; }
  return ((y << 16) | x) >>> 0;
}

export function readAsset(header: Header, bin: ArrayBuffer): Asset {
  if (header.schema !== 'form.anatomy/1') throw new Error('This anatomy file is a newer or unknown format');
  // The index and the mesh are two files. A cached or half-downloaded one paired with the other draws a tangle of
  // triangles rather than failing, so they are checked against each other before anything is built.
  if (bin.byteLength !== header.bytes) throw new Error('The anatomy files do not match: wrong size');
  if (adler32(new Uint8Array(bin)) !== header.adler) throw new Error('The anatomy files do not match: contents differ');
  const u8 = (k: string) => new Uint8Array(bin, header.views[k][0], header.views[k][1]);
  const pos = new Uint16Array(bin, header.views.pos[0], header.views.pos[1]);
  const idx = new Uint16Array(bin, header.views.idx[0], header.views.idx[1]);
  const ji = u8('ji'), jw = u8('jw'), tend = u8('tend'), ao = u8('ao'), skinGroup = u8('skinGroup'), strand = new Int8Array(bin, header.views.strand[0], header.views.strand[1]);
  const count = tend.length;
  const { lo, hi } = header, size = [0, 1, 2].map((k) => (hi[k] - lo[k]) / 65535);
  const order: Kind[] = ['bone', 'muscle', 'skin'];
  const indices = new Uint32Array(idx.length), nor = new Float32Array(count * 3), info = new Uint8Array(count * 4), seed = new Int8Array(count);
  const ranges = {} as Asset['ranges'];
  let at = 0;
  for (const kind of order) {
    const first = at;
    header.parts.forEach((p, pi) => {
      if (p.k !== kind) return;
      for (let i = p.f0 * 3; i < (p.f0 + p.nf) * 3; i += 3) {
        const a = idx[i] + p.v0, b = idx[i + 1] + p.v0, c = idx[i + 2] + p.v0;
        indices[at] = a; indices[at + 1] = b; indices[at + 2] = c; at += 3;
        const ax = pos[a * 3] * size[0], ay = pos[a * 3 + 1] * size[1], az = pos[a * 3 + 2] * size[2];
        const ux = pos[b * 3] * size[0] - ax, uy = pos[b * 3 + 1] * size[1] - ay, uz = pos[b * 3 + 2] * size[2] - az;
        const vx = pos[c * 3] * size[0] - ax, vy = pos[c * 3 + 1] * size[1] - ay, vz = pos[c * 3 + 2] * size[2] - az;
        const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
        for (const q of [a, b, c]) { nor[q * 3] += nx; nor[q * 3 + 1] += ny; nor[q * 3 + 2] += nz; }
      }
      const g = kind === 'muscle' ? header.groups.indexOf(p.g) : 255;
      const s = ((pi * 73) % 251) - 125;
      for (let v = p.v0; v < p.v0 + p.nv; v += 1) {
        info[v * 4] = tend[v]; info[v * 4 + 1] = ao[v]; info[v * 4 + 2] = kind === 'skin' ? skinGroup[(v - p.v0) * 3] : g; info[v * 4 + 3] = kind === 'bone' ? 0 : kind === 'muscle' ? 1 : 2;
        seed[v] = s;
      }
    });
    ranges[kind] = { first, count: at - first };
  }
  const skin = header.parts.find((p) => p.k === 'skin') as Part;
  const vertices = new ArrayBuffer(count * VERTEX_BYTES), d = new DataView(vertices), out = new Uint8Array(vertices);
  for (let v = 0; v < count; v += 1) {
    const o = v * VERTEX_BYTES;
    for (let k = 0; k < 3; k += 1) d.setUint16(o + k * 2, pos[v * 3 + k], true);
    for (let k = 0; k < 4; k += 1) { out[o + 8 + k] = ji[v * 4 + k]; out[o + 12 + k] = jw[v * 4 + k]; out[o + 24 + k] = info[v * 4 + k]; }
    const l = Math.hypot(nor[v * 3], nor[v * 3 + 1], nor[v * 3 + 2]) || 1;
    for (let k = 0; k < 3; k += 1) { d.setInt8(o + 16 + k, Math.round(nor[v * 3 + k] / l * 127)); d.setInt8(o + 20 + k, strand[v * 3 + k]); }
    d.setInt8(o + 23, seed[v]);
    // Skin has no fibres, so those bytes carry its second-nearest muscle and the blend between the two.
    if (v >= skin.v0) { const s = (v - skin.v0) * 3; out[o + 20] = skinGroup[s + 1]; out[o + 21] = skinGroup[s + 2] >> 1; }
  }
  return { header, vertices, indices, ranges, count };
}
