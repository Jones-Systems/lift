// Loads the anatomy file and takes out the skin, the one surface every look is shaped from.
import type { AnatomyHeader } from '../../../apps/form/src/features/shared/figure3d/body';
export type Part = { n: string; k: 'bone' | 'muscle' | 'skin'; g: string; s: string; v0: number; nv: number; f0: number; nf: number };
export type Header = AnatomyHeader & { schema: string; attribution: string; lo: number[]; hi: number[]; views: Record<string, [number, number, string]>; groups: string[]; parts: Part[]; bytes: number; adler: number };
/** Neighbours of vertex v are `list[start[v]]` up to `list[start[v + 1]]`. */
export type Skin = { count: number; rest: Float32Array; bones: Uint8Array; weights: Uint8Array; ao: Float32Array; /** Nearest muscle, second nearest, and how far toward the nearest (0 to 255). */ muscle: Uint8Array; /** A muscle hidden under that one, or 255. */ deep: Uint8Array; indices: Uint32Array; start: Uint32Array; list: Uint32Array };
export type Asset = { header: Header; skin: Skin };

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
  const part = header.parts.find((p) => p.k === 'skin') as Part, { lo, hi, views } = header;
  const u8 = (k: string, from: number, n: number) => new Uint8Array(bin, views[k][0] + from, n);
  const pos = new Uint16Array(bin, views.pos[0] + part.v0 * 6, part.nv * 3), idx = new Uint16Array(bin, views.idx[0] + part.f0 * 6, part.nf * 3);
  const bones = u8('ji', part.v0 * 4, part.nv * 4), weights = u8('jw', part.v0 * 4, part.nv * 4), ao = u8('ao', part.v0, part.nv), muscle = u8('skinGroup', 0, part.nv * 3);

  // Eyeballs are separate pieces. The friendly forms draw their own eyes, so only the body itself is kept.
  const root = Int32Array.from({ length: part.nv }, (_, i) => i);
  const find = (a: number) => { while (root[a] !== a) { root[a] = root[root[a]]; a = root[a]; } return a; };
  for (let i = 0; i < idx.length; i += 3) { root[find(idx[i + 1])] = find(idx[i]); root[find(idx[i + 2])] = find(idx[i]); }
  const size = new Map<number, number>(); for (let v = 0; v < part.nv; v += 1) size.set(find(v), (size.get(find(v)) ?? 0) + 1);
  const body = [...size].sort((a, b) => b[1] - a[1])[0][0];
  const faces: number[] = []; for (let i = 0; i < idx.length; i += 3) if (find(idx[i]) === body) faces.push(idx[i], idx[i + 1], idx[i + 2]);

  const count = part.nv, rest = new Float32Array(count * 3); for (let i = 0; i < count * 3; i += 1) rest[i] = lo[i % 3] + pos[i] / 65535 * (hi[i % 3] - lo[i % 3]);
  const skin: Skin = { count, rest, bones: bones.slice(), weights: weights.slice(), ao: Float32Array.from(ao, (x) => x / 255), muscle: muscle.slice(), deep: deepMuscles(header, bin, rest), indices: Uint32Array.from(faces), start: new Uint32Array(count + 1), list: new Uint32Array(0) };
  const near: Set<number>[] = Array.from({ length: count }, () => new Set());
  for (let i = 0; i < faces.length; i += 3) { const [a, b, c] = [faces[i], faces[i + 1], faces[i + 2]]; near[a].add(b).add(c); near[b].add(a).add(c); near[c].add(a).add(b); }
  const list: number[] = []; near.forEach((s, v) => { list.push(...s); skin.start[v + 1] = list.length; }); skin.list = Uint32Array.from(list);
  return { header, skin };
}

/** Some muscles lie under others and never reach the skin map. When one is worked, the skin above it takes the colour. */
function deepMuscles(header: Header, bin: ArrayBuffer, rest: Float32Array): Uint8Array {
  const { lo, hi, views } = header, all = new Uint16Array(bin, views.pos[0], views.pos[1]), out = new Uint8Array(rest.length / 3).fill(255), best = new Float32Array(out.length).fill(1);
  for (const [name, depth] of [['erectors', 0.03], ['rhomboids', 0.05]] as const) {
    const g = header.groups.indexOf(name), pts: number[] = [];
    for (const p of header.parts) if (p.k === 'muscle' && p.g === name) for (let v = p.v0; v < p.v0 + p.nv; v += 5) for (let k = 0; k < 3; k += 1) pts.push(lo[k] + all[v * 3 + k] / 65535 * (hi[k] - lo[k]));
    // Both are on the back of the trunk, which rules out most of the skin before any distance is measured.
    for (let v = 0; v < out.length; v += 1) {
      const x = rest[v * 3], y = rest[v * 3 + 1], z = rest[v * 3 + 2]; if (y < 0.95 || y > 1.47 || z > 0.06 || Math.abs(x) > 0.17) continue;
      for (let i = 0; i < pts.length; i += 3) { const d = (pts[i] - x) ** 2 + (pts[i + 1] - y) ** 2 + (pts[i + 2] - z) ** 2; if (d < depth * depth && d < best[v]) { best[v] = d; out[v] = g; } }
    }
  }
  return out;
}
