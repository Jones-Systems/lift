// Plain solid shapes for equipment and furniture, with soft edges so light can run along them.
export type Solid = { v: number[]; i: number[] };

/** A shape turned on a lathe along x. `line` lists [along, radius]; corners stay crisp because each strip has its own normals. */
export function turned(line: readonly (readonly [number, number])[], n = 40): Solid {
  const v: number[] = [], i: number[] = [];
  for (let s = 0; s + 1 < line.length; s += 1) {
    const [xa, ra] = line[s], [xb, rb] = line[s + 1], l = Math.hypot(xb - xa, rb - ra) || 1, nx = -(rb - ra) / l, nr = (xb - xa) / l;
    for (let k = 0; k < n; k += 1) {
      const o = v.length / 6; for (const a of [k, k + 1]) { const c = Math.cos(a / n * Math.PI * 2), d = Math.sin(a / n * Math.PI * 2); v.push(xa, ra * c, ra * d, nx, nr * c, nr * d, xb, rb * c, rb * d, nx, nr * c, nr * d); }
      i.push(o, o + 1, o + 2, o + 1, o + 3, o + 2);
    }
  }
  return { v, i };
}
/** A box with rounded edges, `half` its half sizes and `r` the radius of its edges. */
export function rounded(half: readonly [number, number, number], r: number, n = 5): Solid {
  const v: number[] = [], i: number[] = [], inner = half.map((h) => Math.max(0, h - r)), cut = (h: number, inn: number) => [...Array.from({ length: n + 1 }, (_, k) => -h + (h - inn) * k / n), ...Array.from({ length: n + 1 }, (_, k) => inn + (h - inn) * k / n)];
  for (let a = 0; a < 3; a += 1) for (const s of [-1, 1]) {
    const b = (a + 1) % 3, c = (a + 2) % 3, us = cut(half[b], inner[b]), ws = cut(half[c], inner[c]), o = v.length / 6;
    for (const u of us) for (const w of ws) {
      const p = [0, 0, 0]; p[a] = s * half[a]; p[b] = u; p[c] = w; const core = p.map((x, k) => Math.min(inner[k], Math.max(-inner[k], x))), d = p.map((x, k) => x - core[k]), l = Math.hypot(...d) || 1, m = d.map((x) => x / l);
      v.push(...core.map((x, k) => x + m[k] * r), ...m);
    }
    for (let x = 0; x + 1 < us.length; x += 1) for (let y = 0; y + 1 < ws.length; y += 1) { const q = o + x * ws.length + y; i.push(q, q + ws.length, q + 1, q + 1, q + ws.length, q + ws.length + 1); }
  }
  return { v, i };
}
/** Gathered cloth along x, its width from one end to the other, with soft pleats round it. */
export function folded(from: number, to: number, n = 48, rows = 12): Solid {
  const v: number[] = [], i: number[] = [], at = (r: number, k: number): number[] => { const s = r / rows, a = k / n * Math.PI * 2, w = from + (to - from) * s, pleat = 1 + 0.15 * Math.cos(a * 5 + s * 1.8) + 0.05 * Math.cos(a * 9 - s * 2.4); return [s * 2 - 1, Math.cos(a) * w * pleat, Math.sin(a) * (1 + 0.25 * (1 - w)) * pleat]; };
  for (let r = 0; r <= rows; r += 1) for (let k = 0; k <= n; k += 1) { const p = at(r, k), a = at(r, k - 0.5), b = at(r, k + 0.5), d = [0, b[1] - a[1], b[2] - a[2]], l = Math.hypot(d[1], d[2]) || 1; v.push(...p, 0, d[2] / l, -d[1] / l); }
  for (let r = 0; r < rows; r += 1) for (let k = 0; k < n; k += 1) { const o = r * (n + 1) + k; i.push(o, o + n + 1, o + 1, o + 1, o + n + 1, o + n + 2); }
  for (const r of [0, rows]) { const o = v.length / 6, x = r ? 1 : -1; v.push(x, 0, 0, x, 0, 0); for (let k = 0; k <= n; k += 1) v.push(...at(r, k), x, 0, 0); for (let k = 0; k < n; k += 1) i.push(o, o + 1 + k, o + 2 + k); }
  return { v, i };
}
export const plane = (): Solid => ({ v: [-1, 0, -1, 0, 1, 0, 1, 0, -1, 0, 1, 0, 1, 0, 1, 0, 1, 0, -1, 0, 1, 0, 1, 0], i: [0, 1, 2, 0, 2, 3] });
