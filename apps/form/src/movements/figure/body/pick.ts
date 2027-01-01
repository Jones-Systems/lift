// Which point of the body is under a finger. Works out where every point is at this moment of the rep, the same way the stage
// does on the graphics chip, and takes the nearest one in front. It runs once per tap.
import type { Figure } from './asset';
import { SCALE } from './pose';
import { sample, STRIDE, type Track } from './track';

/** How far from a point a tap may land, in page pixels. */
const REACH = 9;

export function pickVertex(figure: Figure, track: Track, phase: number, view: Float32Array, x: number, y: number, w: number, h: number): number {
  const row = new Float32Array(track.row), n = track.bones, m = new Float32Array(n * 12);
  sample(track, phase, row);
  for (let b = 0; b < n; b += 1) {
    // The bone's turn now, after undoing its turn in the sculpted pose.
    const o = b * STRIDE, c = figure.bind[b], ax = row[o], ay = row[o + 1], az = row[o + 2], aw = row[o + 3], bx = -c[3], by = -c[4], bz = -c[5], bw = c[6], q = b * 12;
    const i = aw * bx + ax * bw + ay * bz - az * by, j = aw * by - ax * bz + ay * bw + az * bx, k = aw * bz + ax * by - ay * bx + az * bw, r = aw * bw - ax * bx - ay * by - az * bz;
    const turn = [1 - 2 * (j * j + k * k), 2 * (i * j - r * k), 2 * (i * k + r * j), 2 * (i * j + r * k), 1 - 2 * (i * i + k * k), 2 * (j * k - r * i), 2 * (i * k - r * j), 2 * (j * k + r * i), 1 - 2 * (i * i + j * j)];
    for (let line = 0; line < 3; line += 1) {
      const [p, s, t] = turn.slice(line * 3, line * 3 + 3);
      m.set([p, s, t, row[o + 4 + line] - (p * c[0] + s * c[1] + t * c[2])], q + line * 4);
    }
  }
  const { base, bones, weights, count } = figure, near: [vertex: number, depth: number, off: number][] = [];
  for (let v = 0; v < count; v += 1) {
    const px = base[v * 3], py = base[v * 3 + 1], pz = base[v * 3 + 2], at = [0, 0, 0];
    for (let k = 0; k < 4; k += 1) {
      const part = weights[v * 4 + k] / 255; if (!part) continue;
      const q = bones[v * 4 + k] * 12;
      for (let line = 0; line < 3; line += 1) { const l = q + line * 4; at[line] += part * (m[l] * px + m[l + 1] * py + m[l + 2] * pz + m[l + 3]); }
    }
    const c = [at[2] * SCALE, at[1] * SCALE, -at[0] * SCALE], see = (line: number) => view[line] * c[0] + view[4 + line] * c[1] + view[8 + line] * c[2] + view[12 + line];
    const off = Math.hypot((see(0) + 1) / 2 * w - x, (1 - see(1)) / 2 * h - y);
    if (off < REACH) near.push([v, see(2), off]);
  }
  if (!near.length) return -1;
  // Of everything under the finger, only what faces the viewer counts: the nearest few centimetres.
  const front = Math.min(...near.map(([, depth]) => depth));
  return near.filter(([, depth]) => depth < front + 0.02).sort((a, b) => a[2] - b[2])[0][0];
}
