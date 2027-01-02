// Which point of the body is under a finger. Works out where every point is at this moment of the rep, the same way the stage
// does on the graphics chip, and takes the nearest one in front. It runs once per tap.
import type { Figure } from './asset';
import { SCALE } from './pose';
import { sample, STRIDE, type Track } from './track';

/** How far from a point a tap may land, in page pixels. */
const REACH = 9;

/** Where any point of the body is at this moment of the rep: across and down in page pixels, then how far away. */
function seer(figure: Figure, track: Track, phase: number, view: Float32Array, w: number, h: number): (vertex: number) => [x: number, y: number, depth: number] {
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
  const { base, bones, weights } = figure;
  return (v) => {
    const px = base[v * 3], py = base[v * 3 + 1], pz = base[v * 3 + 2], at = [0, 0, 0];
    for (let k = 0; k < 4; k += 1) {
      const part = weights[v * 4 + k] / 255; if (!part) continue;
      const q = bones[v * 4 + k] * 12;
      for (let line = 0; line < 3; line += 1) { const l = q + line * 4; at[line] += part * (m[l] * px + m[l + 1] * py + m[l + 2] * pz + m[l + 3]); }
    }
    const c = [at[2] * SCALE, at[1] * SCALE, -at[0] * SCALE], see = (line: number) => view[line] * c[0] + view[4 + line] * c[1] + view[8 + line] * c[2] + view[12 + line];
    return [(see(0) + 1) / 2 * w, (1 - see(1)) / 2 * h, see(2)];
  };
}
export function pickVertex(figure: Figure, track: Track, phase: number, view: Float32Array, x: number, y: number, w: number, h: number): number {
  const at = seer(figure, track, phase, view, w, h), near: [vertex: number, depth: number, off: number][] = [];
  for (let v = 0; v < figure.count; v += 1) { const [px, py, depth] = at(v), off = Math.hypot(px - x, py - y); if (off < REACH) near.push([v, depth, off]); }
  if (!near.length) return -1;
  // Of everything under the finger, only what faces the viewer counts: the nearest few centimetres.
  const front = Math.min(...near.map(([, depth]) => depth));
  return near.filter(([, depth]) => depth < front + 0.02).sort((a, b) => a[2] - b[2])[0][0];
}

/** A few points of each muscle, the left side's and the right side's apart, enough to find its middle from any angle. */
const SAMPLES = 14;
const sampled = new WeakMap<Figure, Map<string, [number[], number[]]>>();
function samplesOf(figure: Figure, key: string, has: (group: string) => boolean): [number[], number[]] {
  let kept = sampled.get(figure); if (!kept) sampled.set(figure, kept = new Map());
  const known = kept.get(key); if (known) return known;
  const sides: [number[], number[]] = [[], []];
  for (let v = 0; v < figure.count; v += 1) if (has(figure.labels[figure.label[v]].group)) sides[figure.base[v * 3] > 0 ? 0 : 1].push(v);
  const made = sides.map(list => list.filter((_, i) => i % Math.max(1, Math.floor(list.length / SAMPLES)) === 0)) as [number[], number[]];
  kept.set(key, made); return made;
}
/** The middle of what can be seen of a muscle right now, on whichever side of the body is nearer. */
export function middleOf(figure: Figure, track: Track, phase: number, view: Float32Array, w: number, h: number, muscles: readonly { key: string; has: (group: string) => boolean }[]): ([x: number, y: number] | null)[] {
  const at = seer(figure, track, phase, view, w, h);
  return muscles.map(({ key, has }) => {
    const sides = samplesOf(figure, key, has).filter(list => list.length).map(list => {
      const seen = list.map(at), front = Math.min(...seen.map(s => s[2])); let sum = 0, x = 0, y = 0;
      // The camera's depth runs at a quarter of a metre's scale, so a few hundredths already mean the far side.
      for (const [px, py, depth] of seen) { const k = Math.exp(-(depth - front) / 0.012); sum += k; x += px * k; y += py * k; }
      return { x: x / sum, y: y / sum, front };
    });
    if (!sides.length) return null;
    const near = sides.sort((a, b) => a.front - b.front)[0]; return [near.x, near.y];
  });
}
