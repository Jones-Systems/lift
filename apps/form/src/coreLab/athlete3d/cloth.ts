// Fits a loose tee and full-length trousers over the 3D body. Each garment is its own shell: the skin's triangles, cut
// along clean hems, relaxed until no muscle shows, then hung. A garment hangs from the widest part above it, so the body
// is dressed rather than painted. Everything here runs once per person, before the first frame.
export type Shell = { pos: Float32Array; rest: Float32Array; ao: Float32Array; bones: Uint8Array; weights: Uint8Array; indices: Uint32Array; /** Metres to the nearest open edge. */ hem: Float32Array };
type Source = { rest: Float32Array; indices: Uint32Array; bones: Uint8Array; weights: Uint8Array; ao: Float32Array };

export const smooth = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export const bump = (x: number, at: number, wide: number) => Math.exp(-(((x - at) / wide) ** 2));

export function normals(p: Float32Array, f: Uint32Array): Float32Array {
  const n = new Float32Array(p.length);
  for (let i = 0; i < f.length; i += 3) {
    const a = f[i] * 3, b = f[i + 1] * 3, c = f[i + 2] * 3, ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2], vx = p[c] - p[a], vy = p[c + 1] - p[a + 1], vz = p[c + 2] - p[a + 2];
    const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx;
    for (const o of [a, b, c]) { n[o] += x; n[o + 1] += y; n[o + 2] += z; }
  }
  for (let o = 0; o < n.length; o += 3) { const l = Math.hypot(n[o], n[o + 1], n[o + 2]) || 1; n[o] /= l; n[o + 1] /= l; n[o + 2] /= l; }
  return n;
}

/** Lets every point drift to the middle of its neighbours. `share` says how much of it each point takes. */
export function relax(data: Float32Array, width: number, f: Uint32Array, rounds: number, share?: Float32Array): void {
  const count = data.length / width, sum = new Float32Array(data.length), n = new Float32Array(count);
  for (let i = 0; i < f.length; i += 1) n[f[i]] += 2;
  for (let pass = 0; pass < rounds; pass += 1) {
    sum.fill(0);
    for (let i = 0; i < f.length; i += 3) {
      const a = f[i] * width, b = f[i + 1] * width, c = f[i + 2] * width;
      for (let k = 0; k < width; k += 1) { const x = data[a + k], y = data[b + k], z = data[c + k]; sum[a + k] += y + z; sum[b + k] += x + z; sum[c + k] += x + y; }
    }
    for (let v = 0; v < count; v += 1) { const s = (share ? share[v] : 1) * 0.62; if (n[v] && s > 0.006) for (let k = 0; k < width; k += 1) data[v * width + k] += (sum[v * width + k] / n[v] - data[v * width + k]) * s; }
  }
}

/** Keeps the part of the surface where `inside` is above 0, cut exactly along the line where it is 0. */
export function cutShell(src: Source, pos: Float32Array, inside: Float32Array): Shell {
  const { indices: f } = src, from: [number, number, number][] = [], own = new Map<number, number>(), edges = new Map<string, number>(), out: number[] = [];
  const whole = (v: number) => { let i = own.get(v); if (i === undefined) { i = from.length; from.push([v, v, 0]); own.set(v, i); } return i; };
  const between = (p: number, q: number) => { const a = Math.min(p, q), b = Math.max(p, q), key = `${a}/${b}`; let i = edges.get(key); if (i === undefined) { i = from.length; from.push([a, b, inside[a] / (inside[a] - inside[b])]); edges.set(key, i); } return i; };
  for (let i = 0; i < f.length; i += 3) {
    const t = [f[i], f[i + 1], f[i + 2]], ins = t.filter(v => inside[v] > 0).length;
    if (!ins) continue;
    if (ins === 3) { out.push(...t.map(whole)); continue; }
    const ring: number[] = [];
    for (let k = 0; k < 3; k += 1) { const a = t[k], b = t[(k + 1) % 3]; if (inside[a] > 0) ring.push(whole(a)); if (inside[a] > 0 !== inside[b] > 0) ring.push(between(a, b)); }
    for (let k = 1; k + 1 < ring.length; k += 1) out.push(ring[0], ring[k], ring[k + 1]);
  }
  const n = from.length, shell: Shell = { pos: new Float32Array(n * 3), rest: new Float32Array(n * 3), ao: new Float32Array(n), hem: new Float32Array(n), bones: new Uint8Array(n * 4), weights: new Uint8Array(n * 4), indices: Uint32Array.from(out) };
  from.forEach(([a, b, t], i) => {
    for (let k = 0; k < 3; k += 1) { shell.pos[i * 3 + k] = pos[a * 3 + k] * (1 - t) + pos[b * 3 + k] * t; shell.rest[i * 3 + k] = src.rest[a * 3 + k] * (1 - t) + src.rest[b * 3 + k] * t; }
    shell.ao[i] = src.ao[a] * (1 - t) + src.ao[b] * t; shell.hem[i] = Math.max(0, inside[a] * (1 - t) + inside[b] * t);
    const w = new Map<number, number>();
    for (let k = 0; k < 4; k += 1) { w.set(src.bones[a * 4 + k], (w.get(src.bones[a * 4 + k]) ?? 0) + src.weights[a * 4 + k] * (1 - t)); w.set(src.bones[b * 4 + k], (w.get(src.bones[b * 4 + k]) ?? 0) + src.weights[b * 4 + k] * t); }
    setWeights(shell, i, w);
  });
  return shell;
}

/** Keeps the four strongest of a point's bones, adding up to a whole. */
export function setWeights(s: { bones: Uint8Array; weights: Uint8Array }, v: number, w: Map<number, number>): void {
  const top = [...w].filter(([, x]) => x > 0).sort((a, b) => b[1] - a[1]).slice(0, 4), sum = top.reduce((n, [, x]) => n + x, 0) || 1; let left = 255;
  for (let k = 0; k < 4; k += 1) { const at = top[k], x = at ? Math.min(left, Math.round(at[1] / sum * 255)) : 0; s.bones[v * 4 + k] = at ? at[0] : 0; s.weights[v * 4 + k] = x; left -= x; }
  s.weights[v * 4] += left;
}

/** Straightens every open edge along itself, so a hem is one clean line and not a row of cut triangles. */
export function even(s: Shell, rounds = 26): void {
  const seen = new Map<string, [number, number]>(), { indices: f, pos } = s;
  for (let i = 0; i < f.length; i += 3) for (let k = 0; k < 3; k += 1) { const a = f[i + k], b = f[i + (k + 1) % 3], key = a < b ? `${a}/${b}` : `${b}/${a}`; if (seen.has(key)) seen.delete(key); else seen.set(key, [a, b]); }
  const beside = new Map<number, number[]>(); for (const [a, b] of seen.values()) { beside.set(a, [...(beside.get(a) ?? []), b]); beside.set(b, [...(beside.get(b) ?? []), a]); }
  const edge = [...beside].filter(([, n]) => n.length === 2);
  for (let pass = 0; pass < rounds; pass += 1) {
    const next = edge.map(([v, [a, b]]) => [0, 1, 2].map(k => pos[v * 3 + k] * 0.4 + (pos[a * 3 + k] + pos[b * 3 + k]) * 0.3));
    edge.forEach(([v], i) => pos.set(next[i], v * 3));
  }
}

const spline = (t: number) => [(1 - t) ** 3 / 6, (3 * t ** 3 - 6 * t ** 2 + 4) / 6, (-3 * t ** 3 + 3 * t ** 2 + 3 * t + 1) / 6, t ** 3 / 6];
const TURNS = 72, STEP = 0.008;
/** The outline of a trunk or a leg at every height, with the hollows bridged as cloth bridges them, and what hangs from it. */
export type Drape = { axis: (y: number) => [number, number]; radius: (angle: number, y: number) => number };
export function drape(points: readonly number[][], y0: number, y1: number, axis: (y: number) => [number, number], ease: (y: number) => number, /** How fast cloth may come back in below a wide part, by direction, in metres per metre. */ fall: (angle: number) => number, /** Passes that round the outline, so a bridged hollow leaves no corner. */ rounding = 0): Drape {
  const rows = Math.ceil((y1 - y0) / STEP) + 1, grid = Array.from({ length: rows }, () => new Float32Array(TURNS)), dirs = Array.from({ length: TURNS }, (_, i) => [Math.cos(i / TURNS * Math.PI * 2), Math.sin(i / TURNS * Math.PI * 2)]);
  const bands: number[][][] = Array.from({ length: rows }, () => []);
  for (const p of points) { const r = (p[1] - y0) / STEP; for (let b = Math.max(0, Math.floor(r - 1.5)); b <= Math.min(rows - 1, Math.ceil(r + 1.5)); b += 1) bands[b].push(p); }
  for (let b = 0; b < rows; b += 1) {
    const [ax, az] = axis(y0 + b * STEP), reach = dirs.map(([c, s]) => bands[b].reduce((m, p) => Math.max(m, (p[0] - ax) * c + (p[2] - az) * s), 0.01));
    for (let i = 0; i < TURNS; i += 1) { let r = 9; for (let k = -16; k <= 16; k += 1) r = Math.min(r, reach[(i + k + TURNS) % TURNS] / Math.cos(k / TURNS * Math.PI * 2)); grid[b][i] = r + ease(y0 + b * STEP); }
  }
  for (let b = rows - 2; b >= 0; b -= 1) for (let i = 0; i < TURNS; i += 1) grid[b][i] = Math.max(grid[b][i], grid[b + 1][i] - fall(i / TURNS * Math.PI * 2) * STEP);
  for (let pass = 0; pass < 14; pass += 1) { const was = grid.map(r => r.slice()); for (let b = 0; b < rows; b += 1) for (let i = 0; i < TURNS; i += 1) grid[b][i] = (was[b][i] * 2 + was[Math.max(0, b - 1)][i] + was[Math.min(rows - 1, b + 1)][i] + was[b][(i + 1) % TURNS] + was[b][(i + TURNS - 1) % TURNS]) / 6; }
  for (let pass = 0; pass < rounding; pass += 1) for (let b = 0; b < rows; b += 1) { const was = grid[b].slice(); for (let i = 0; i < TURNS; i += 1) grid[b][i] = was[i] * 0.5 + (was[(i + 1) % TURNS] + was[(i + TURNS - 1) % TURNS]) * 0.25; }
  return {
    axis,
    // Read through soft weights, so the grid itself never shows as facets in the light.
    radius: (angle, y) => {
      const a = ((angle / (Math.PI * 2)) % 1 + 1) % 1 * TURNS, r = Math.min(rows - 1.001, Math.max(0, (y - y0) / STEP)), i = Math.floor(a), b = Math.floor(r), across = spline(a - i), up = spline(r - b); let sum = 0;
      for (let m = 0; m < 4; m += 1) { const row = grid[Math.min(rows - 1, Math.max(0, b + m - 1))]; for (let n = 0; n < 4; n += 1) sum += up[m] * across[n] * row[(i + n - 1 + TURNS) % TURNS]; }
      return sum;
    },
  };
}

const hash = (x: number, y: number, z: number) => { let n = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 1274126177); n = Math.imul(n ^ (n >>> 13), 1103515245); return ((n ^ (n >>> 16)) >>> 0) / 4294967295; };
/** Soft noise between -1 and 1, one bump to a unit. */
export function noise(x: number, y: number, z: number): number {
  const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), f = (t: number) => t * t * (3 - 2 * t), u = f(x - X), v = f(y - Y), w = f(z - Z); let s = 0;
  for (let i = 0; i < 8; i += 1) { const a = i & 1, b = (i >> 1) & 1, c = i >> 2; s += hash(X + a, Y + b, Z + c) * (a ? u : 1 - u) * (b ? v : 1 - v) * (c ? w : 1 - w); }
  return s * 2 - 1;
}
