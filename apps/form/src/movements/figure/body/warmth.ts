// Which points of the body belong to the muscles at work, and a lighter mesh for small pictures.
import type { Muscle } from '../../contract';
import type { Figure } from './asset';

const groups: Record<Muscle, string[]> = {
  shoulders: ['deltFront', 'deltSide', 'deltRear'], chest: ['pecs'], 'upper-back': ['lats', 'trapMid', 'trapLower', 'trapUpper', 'cuff'],
  'front-arms': ['biceps'], 'back-arms': ['triceps'], middle: ['abs', 'obliques'], glutes: ['gluteMax', 'gluteMed'],
  'front-thighs': ['quads'], 'back-thighs': ['hams'], calves: ['calves'],
  'lower-back': ['erectors'], forearms: ['forearm'],
};
/** Whether a muscle this library names covers a group of the body map. */
export const covers = (muscle: Muscle, group: string) => groups[muscle].includes(group);
const kept = new Map<string, Float32Array>();
/** The muscle a point of the body belongs to, if this library names it. */
export const muscleOf = (group: string) => (Object.keys(groups) as Muscle[]).find(m => groups[m].includes(group)) ?? null;
/** One warmth for every point: 1 where the main work happens, less for helpers, a hint for those that hold steady, faded softly at every border.
 *  `apart` gives helpers their own side of zero, for a design that paints them in a second color. */
export function warmth(figure: Figure, main: Muscle[], also: Muscle[], steady: Muscle[] = [], apart = false): Float32Array {
  const key = [main, also, steady].map(list => [...list].sort().join()).join('/') + (apart ? '/apart' : ''), known = kept.get(key);
  if (known) return known;
  const amount = (group: string) => main.some(m => groups[m].includes(group)) ? 1 : also.some(m => groups[m].includes(group)) ? (apart ? -1 : 0.42) : !apart && steady.some(m => groups[m].includes(group)) ? 0.2 : 0;
  const per = figure.labels.map(l => amount(l.group)), f = figure.indices, near = new Float32Array(figure.count);
  let now: Float32Array = Float32Array.from(figure.label, (l, v) => (per[l] + per[figure.other[v]]) / 2), next: Float32Array = new Float32Array(figure.count);
  for (let i = 0; i < f.length; i += 1) near[f[i]] += 2;
  for (let round = 0; round < 16; round += 1) {
    next.fill(0);
    for (let i = 0; i < f.length; i += 3) { const a = f[i], b = f[i + 1], c = f[i + 2]; next[a] += now[b] + now[c]; next[b] += now[a] + now[c]; next[c] += now[a] + now[b]; }
    for (let v = 0; v < next.length; v += 1) next[v] = 0.35 * now[v] + 0.65 * next[v] / (near[v] || 1);
    [now, next] = [next, now];
  }
  kept.set(key, now); return now;
}

/** The same body in far fewer triangles: neighbouring points share one, finer round the head and hands. Faces and hems stay whole. */
export function coarse(figure: Figure, zone: Uint8Array): Uint32Array {
  const { base, bones, weights, count, indices } = figure, cell = new Map<string, number>(), to = new Uint32Array(count);
  for (let v = 0; v < count; v += 1) {
    let own = 0; for (let k = 1; k < 4; k += 1) if (weights[v * 4 + k] > weights[v * 4 + own]) own = k;
    const x = base[v * 3], y = base[v * 3 + 1], z = base[v * 3 + 2], size = y > 1.42 ? 0.0065 : Math.abs(x) > 0.35 && y < 0.9 && y > 0.6 ? 0.007 : 0.0125;
    // A face keeps every point it has.
    if (z > 0.045 && y > 1.486 && y < 1.612) { to[v] = v; continue; }
    const key = `${Math.floor(x / size)},${Math.floor(y / size)},${Math.floor(z / size)},${size < 0.01 ? bones[v * 4 + own] : 0},${zone[v]}`, known = cell.get(key);
    if (known === undefined) { cell.set(key, v); to[v] = v; } else to[v] = known;
  }
  const out: number[] = [];
  for (let i = 0; i < indices.length; i += 3) { const a = to[indices[i]], b = to[indices[i + 1]], c = to[indices[i + 2]]; if (a !== b && b !== c && c !== a) out.push(a, b, c); }
  return new Uint32Array(out);
}
