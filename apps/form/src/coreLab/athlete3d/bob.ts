// Chin-length hair as a shell of its own. It rises off the hairline, lies over the skull with some lift and hangs from the
// widest part of the head to just above the jaw. How far each point can swing goes with it, so it falls when the head tips.
import { bump, drape, noise, normals, smooth } from './cloth';

const TURNS = 120, OVER = 24, DOWN = 20, MIDDLE = [0, 1.6, 0.036] as const, FRONT = 0.62, SIDE = 1.2;
/** The parting, from the hairline back to the crown, as directions from the middle of the head. */
const unit = (v: readonly number[]) => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return v.map(x => x / l); }, PART = [unit([0.03, 0.062, 0.075]), unit([0.014, 0.095, -0.022])], PART_AT = Math.atan2(0.03, 0.075);
export type Hair = {
  pos: Float32Array; nor: Float32Array; indices: Uint32Array;
  /** Metres of loose length, then the share of the way to the tip. */ swing: Float32Array;
  /** Which strand a point is on, as a place on a circle, with the way along it in the middle. */ strand: Float32Array;
};

/** `skull` are the points of the head, `line` the height of the hairline at an angle from the front. */
export function growBob(skull: readonly number[][], line: (angle: number) => number): Hair {
  // One point of the skin for every few degrees is enough to lay hair over.
  const cells = new Map<number, number[]>();
  for (const p of skull) {
    const x = p[0] - MIDDLE[0], y = p[1] - MIDDLE[1], z = p[2] - MIDDLE[2], l = Math.hypot(x, y, z), cell = Math.round(Math.atan2(x, z) * 16) * 100 + Math.round(Math.asin(y / l) * 16), was = cells.get(cell);
    if (!was || was[3] < l) cells.set(cell, [x, y, z, l, Math.hypot(x, z)]);
  }
  const from = [...cells.values()], wide = (d: readonly number[]) => { let m = 0; for (const p of from) m = Math.max(m, p[0] * d[0] + p[1] * d[1] + p[2] * d[2]); return m; };
  /** How far the skin itself is in one direction, and at one height beside the face. */
  const skin = (d: readonly number[]) => { let sum = 0, n = 1e-6; for (const p of from) { const near = (p[0] * d[0] + p[1] * d[1] + p[2] * d[2]) / p[3] - 0.986; if (near > 0) { sum += near * near * p[3]; n += near * near; } } return sum / n; };
  const cheek = (x: number, z: number, y: number) => { let sum = 0, n = 1e-9; for (const p of from) { const near = (p[0] * x + p[2] * z) / p[4] - 0.98; if (near > 0) { const w = near * near * Math.exp(-(((p[1] + MIDDLE[1] - y) / 0.01) ** 2)); sum += w * p[4]; n += w; } } return sum / n; };
  // Hair does not dip in above the ears, so they count a little higher up as well.
  const fall = drape(skull.filter(p => p[1] > 1.5).flatMap(p => (Math.abs(p[0]) > 0.08 ? [p, [p[0] * 0.985, p[1] + 0.022, p[2]], [p[0] * 0.95, p[1] + 0.045, p[2]]] : [p])), 1.45, 1.66, () => [0, MIDDLE[2]], () => 0, a => 0.12 + 0.24 * smooth(0.2, 1, -Math.sin(a)), 10);
  const pos: number[] = [], swing: number[] = [], strand: number[] = [], f: number[] = [], row = OVER + DOWN + 1;
  for (let i = 0; i < TURNS; i += 1) {
    const a = i / TURNS * Math.PI * 2, side = Math.sin(a), ahead = Math.cos(a), off = Math.abs(a > Math.PI ? a - Math.PI * 2 : a);
    // In front the hair starts at the hairline and is brushed back. From the temple on it hangs, a little shorter at the nape.
    const hangs = smooth(FRONT, SIDE, off), tip = 1.492 + 0.012 * smooth(1.7, 2.7, off) + 0.004 * noise(side * 9, ahead * 9, 4) + 0.0015 * noise(side * 24, ahead * 24, 4);
    const last = Math.asin(Math.min(0.98, Math.max(0, (line(off) + 0.002 - MIDDLE[1]) / 0.1))), stop = last * (1 - smooth(0, 0.6, hangs));
    const lock = noise(side * 8, ahead * 8, 2) * 0.0026 + noise(side * 26, ahead * 26, 7) * 0.0008, turn = Math.abs(((a - PART_AT + Math.PI * 3) % (Math.PI * 2)) - Math.PI), w = smooth(0.1, 1.9, turn), start = unit(PART[0].map((v, n) => v * (1 - w) + PART[1][n] * w));
    const by = Math.min(off, 1.12), near = Array.from({ length: 6 }, (_, k) => cheek(Math.sign(side) * Math.sin(by), Math.cos(by), Math.max(1.53, 1.6 - k * 0.024)) - 0.0035 * Math.max(0, k - 3)), hung = (y: number) => {
      const t = Math.min(4.999, Math.max(0, (1.6 - y) / 0.024)), b = Math.floor(t), face = near[b] * (b + 1 - t) + near[b + 1] * (t - b), under = smooth(1.55, 1.495, y), nape = smooth(1.9, 2.7, off);
      const open = smooth(SIDE - 0.25, 1.45, off); return (face + 0.004) * (1 - open) + (fall.radius(Math.atan2(ahead, side), y) + 0.0095 - (0.005 + 0.012 * nape) * under) * open;
    };
    const to = [side * Math.cos(stop), Math.sin(stop), ahead * Math.cos(stop)], arc = Math.acos(Math.min(1, start[0] * to[0] + start[1] * to[1] + start[2] * to[2])) || 1e-6;
    let x = 0, y = 0, z = 0, loose = 0, r0 = 0, y0 = 0;
    for (let k = 0; k < row; k += 1) {
      if (k <= OVER) {
        // Over the skull: up from the parting, then close to it, and right down on the skin at the hairline.
        const u = k / OVER, d = unit(start.map((v, n) => v * Math.sin((1 - u) * arc) + to[n] * Math.sin(u * arc)));
        const edge = u ** 1.3 * (1 - smooth(0.1, 0.9, hangs)), lift = 0.006 + (0.01 + 0.004 * bump(d[0], -0.35, 0.5) * smooth(-0.2, 0.5, d[2])) * smooth(-0.02, 0.2, u) + lock * smooth(0, 0.35, u);
        const h = (wide(d) + lift) * (1 - edge) + (edge > 0 ? (skin(d) + 0.0008) * edge : 0); x = d[0] * h; y = MIDDLE[1] + d[1] * h; z = d[2] * h; r0 = Math.hypot(x, z) || 1e-6; y0 = y;
        const by = 1 + (hung(y) + lock - r0) / r0 * smooth(0.6, 1, u) * smooth(0, 0.5, hangs) * smooth(1.665, 1.625, y); x *= by; z *= by; r0 *= by;
      } else {
        // And from there down.
        const was = Math.hypot(x, z) || 1e-6; y = y0 + (tip - y0) * (k - OVER) / DOWN * smooth(0.1, 0.95, hangs);
        const r = r0 + (hung(y) + lock - r0) * smooth(0, 0.5, hangs); x *= r / was; z *= r / was; loose = Math.max(0, MIDDLE[1] - y) * smooth(0.3, 1, hangs);
      }
      pos.push(x, y, z + MIDDLE[2]); swing.push(loose, k / (row - 1)); strand.push(side, k / (row - 1), ahead);
      if (k + 1 < row) { const p = i * row + k, q = (i + 1) % TURNS * row + k; f.push(p, p + 1, q, q, p + 1, q + 1); }
    }
  }
  const at = Float32Array.from(pos), indices = Uint32Array.from(f), nor = normals(at, indices);
  // The parting is where the two sides meet, so both face the same way there.
  for (let i = 0; i < TURNS; i += 1) nor.set(unit([pos[i * row * 3], pos[i * row * 3 + 1] - MIDDLE[1], pos[i * row * 3 + 2] - MIDDLE[2]]), i * row * 3);
  return { pos: at, nor, indices, swing: Float32Array.from(swing), strand: Float32Array.from(strand) };
}
