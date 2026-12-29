// Reads the body from its file: one continuous mesh with the bones that move each point, the height of the muscle beneath it
// and how much light reaches it.
export type FigureHeader = { schema: string; attribution: string; lo: number[]; hi: number[]; count: number; bones: string[]; /** Where each joint sits in the sculpted pose, then the turn from the engine's rest pose to it (xyzw). */ bind: number[][]; views: Record<string, [number, number, string]>; bytes: number; adler: number };
export type Figure = { count: number; joints: string[]; bind: number[][]; base: Float32Array; indices: Uint32Array; /** Four bones for each point, and how much each one moves it. */ bones: Uint8Array; weights: Uint8Array; /** Metres the muscles rise above, or dip below, the base. */ height: Float32Array; /** 1 in the open, 0 where skin lies against skin. */ ao: Float32Array };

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
    count, joints: header.bones, bind: header.bind, base: Float32Array.from(pos, (p, i) => lo[i % 3] + p / 65535 * (hi[i % 3] - lo[i % 3])),
    indices: views.idx[2] === 'u2' ? Uint32Array.from(new Uint16Array(bin, views.idx[0], views.idx[1])) : new Uint32Array(bin, views.idx[0], views.idx[1]), bones: u8('bone'), weights: u8('weight'),
    height: Float32Array.from(u8('height'), (x) => (x - 128) * 1e-4), ao: Float32Array.from(u8('ao'), (x) => x / 255),
  };
}

/** Cuts every triangle that crosses `level` in two along that line, so an edge drawn there is a clean line and not a row of triangle corners. */
export function cutAlong(fig: Figure, value: (v: number, f: Figure) => number, level: number): Figure {
  const { count, indices } = fig, d = Float32Array.from({ length: count }, (_, v) => { const x = value(v, fig) - level; return Math.abs(x) < 0.0006 ? 0 : x; });
  const made = new Map<number, number>(), add: [number, number, number][] = [], out: number[] = [];
  const between = (a: number, b: number): number => {
    const [p, q] = a < b ? [a, b] : [b, a], key = p * count + q, hit = made.get(key); if (hit !== undefined) return hit;
    const at = count + add.length; add.push([p, q, d[p] / (d[p] - d[q])]); made.set(key, at); return at;
  };
  // Points far apart in value belong to different garments, not to two sides of one hem.
  const split = (a: number, b: number) => d[a] * d[b] < 0 && Math.abs(d[a] - d[b]) < 0.04;
  for (let i = 0; i < indices.length; i += 3) {
    const t = [indices[i], indices[i + 1], indices[i + 2]], cuts = [0, 1, 2].filter((k) => split(t[k], t[(k + 1) % 3]));
    if (cuts.length === 1) { const k = cuts[0], [a, b, c] = [t[k], t[(k + 1) % 3], t[(k + 2) % 3]], m = between(a, b); out.push(a, m, c, m, b, c); }
    else if (cuts.length === 2) { const k = [0, 1, 2].find((n) => !cuts.includes((n + 1) % 3))!, [a, b, c] = [t[k], t[(k + 1) % 3], t[(k + 2) % 3]], m = between(a, b), n = between(c, a); out.push(a, m, n, m, b, c, m, c, n); }
    else out.push(...t);
  }
  const more = count + add.length, grow = <T extends Float32Array | Uint8Array>(from: T, n: number, to: T): T => { to.set(from); add.forEach(([a, b, k], i) => { for (let r = 0; r < n; r += 1) to[(count + i) * n + r] = from[a * n + r] * (1 - k) + from[b * n + r] * k; }); return to; };
  const bones = new Uint8Array(more * 4), weights = new Uint8Array(more * 4); bones.set(fig.bones); weights.set(fig.weights);
  add.forEach(([a, b, k], i) => {
    const sum = new Map<number, number>(); for (const [v, w] of [[a, 1 - k], [b, k]]) for (let r = 0; r < 4; r += 1) { const o = v * 4 + r; if (fig.weights[o]) sum.set(fig.bones[o], (sum.get(fig.bones[o]) ?? 0) + fig.weights[o] * w); }
    const best = [...sum].sort((x, y) => y[1] - x[1]).slice(0, 4), all = best.reduce((n, [, w]) => n + w, 0) || 1; let left = 255;
    best.forEach(([bone, w], r) => { const share = r === best.length - 1 ? left : Math.min(left, Math.round(w / all * 255)); bones[(count + i) * 4 + r] = bone; weights[(count + i) * 4 + r] = share; left -= share; });
  });
  return { ...fig, count: more, indices: Uint32Array.from(out), bones, weights, base: grow(fig.base, 3, new Float32Array(more * 3)), height: grow(fig.height, 1, new Float32Array(more)), ao: grow(fig.ao, 1, new Float32Array(more)) };
}
