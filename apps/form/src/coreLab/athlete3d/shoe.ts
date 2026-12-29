// A plain training shoe, lofted round the foot of the 3D body: the foot gives length, width and direction, the shoe its own
// smooth shape. It bends where the toes bend.
import { normals, smooth } from './cloth';

export type Loft = { pos: Float32Array; nor: Float32Array; toe: Float32Array; /** The way from heel to toe, 0 to 1, and from side to side, -1 to 1. */ shape: Float32Array; indices: Uint32Array };
const ROWS = 34, RING = 30, WALL = 0.007;

/** `foot` are the points of one bare foot, `ankle` and `ball` its joints. */
export function loftShoe(foot: readonly number[][], ankle: readonly number[], ball: readonly number[]): Loft {
  const long = Math.hypot(ball[0] - ankle[0], ball[2] - ankle[2]), ahead = [(ball[0] - ankle[0]) / long, (ball[2] - ankle[2]) / long], side = [ahead[1], -ahead[0]];
  const flat = foot.filter(p => p[1] < 0.05).map(p => [(p[0] - ankle[0]) * ahead[0] + (p[2] - ankle[2]) * ahead[1], (p[0] - ankle[0]) * side[0] + (p[2] - ankle[2]) * side[1]]);
  const back = Math.min(...flat.map(p => p[0])) - WALL, tip = Math.max(...flat.map(p => p[0])) + 0.013, at = (s: number) => back + (tip - back) * s;
  let edges = Array.from({ length: ROWS }, (_, i) => { const s = at(Math.min(0.86, Math.max(0.09, i / (ROWS - 1)))), near = flat.filter(p => Math.abs(p[0] - s) < 0.014).map(p => p[1]); return [Math.min(...near) - WALL, Math.max(...near) + WALL]; });
  for (let pass = 0; pass < 8; pass += 1) edges = edges.map((e, i) => { const a = edges[Math.max(0, i - 1)], b = edges[Math.min(ROWS - 1, i + 1)]; return [0, 1].map(k => (a[k] + e[k] * 2 + b[k]) / 4); });
  const edge = (s: number) => { const x = Math.min(ROWS - 1.001, s * (ROWS - 1)), i = Math.floor(x), w = x - i; return [0, 1].map(k => edges[i][k] * (1 - w) + edges[i + 1][k] * w); };
  const pos = new Float32Array(ROWS * RING * 3), toe = new Float32Array(ROWS * RING), shape = new Float32Array(ROWS * RING * 2), f: number[] = [], bend = (ball[0] - ankle[0]) * ahead[0] + (ball[2] - ankle[2]) * ahead[1];
  for (let i = 0; i < ROWS; i += 1) {
    const s = 0.5 - 0.5 * Math.cos(i / (ROWS - 1) * Math.PI), along = at(s), [l, r] = edge(s);
    // Round at the heel and at the toe, seen from above.
    const heel = Math.min(1, s / 0.16), nose = Math.min(1, (1 - s) / 0.26), round = Math.max(0.02, Math.min((1 - (1 - heel) ** 2.4) ** 0.5, (1 - (1 - nose) ** 2.1) ** 0.5));
    const mid = (l + r) / 2, half = (r - l) / 2 * round, spring = 0.004 * smooth(0.7, 1, s);
    const high = 0.02 + (0.083 - 0.05 * smooth(0.32, 0.84, s)) * (0.22 + 0.78 * Math.sqrt(1 - (1 - Math.min(1, (1 - s) / 0.2)) ** 2)) * (0.8 + 0.2 * smooth(0, 0.08, s));
    for (let k = 0; k < RING; k += 1) {
      const a = k / RING * Math.PI * 2, c = Math.cos(a), n = Math.sin(a), sole = n < -1e-6, y = sole ? 0.02 * (1 - Math.min(1, -n * 2.6)) : 0.02 + (high - 0.02) * n ** 0.92, o = (i * RING + k) * 3;
      // Upper: a soft arch. Below it: a straight, slightly wider sole.
      const lateral = mid + (sole ? Math.sign(c) * Math.min(1, Math.abs(c) * 1.9) * (half + 0.0025 * round) : Math.sign(c) * Math.abs(c) ** 0.78 * half * (1 - 0.16 * smooth(0.02, 0.1, y)));
      pos[o] = ankle[0] + ahead[0] * along + side[0] * lateral; pos[o + 1] = Math.max(0, y) + spring; pos[o + 2] = ankle[2] + ahead[1] * along + side[1] * lateral;
      toe[i * RING + k] = smooth(bend - 0.022, bend + 0.02, along);
      shape.set([s, c], (i * RING + k) * 2);
      if (i + 1 < ROWS) { const p = i * RING + k, q = i * RING + (k + 1) % RING; f.push(p, p + RING, q, q, p + RING, q + RING); }
    }
  }
  for (const [row, flip] of [[0, false], [ROWS - 1, true]] as const) for (let k = 1; k + 1 < RING; k += 1) { const o = row * RING; f.push(...(flip ? [o, o + k + 1, o + k] : [o, o + k, o + k + 1])); }
  let indices = Uint32Array.from(f), nor = normals(pos, indices);
  // A mirrored foot turns the faces inside out.
  const top = Math.round(ROWS / 2) * RING + Math.round(RING / 4);
  if (nor[top * 3 + 1] < 0) { indices = Uint32Array.from(f, (_, i) => f[i - (i % 3) + [0, 2, 1][i % 3]]); nor = normals(pos, indices); }
  return { pos, nor, toe, shape, indices };
}
