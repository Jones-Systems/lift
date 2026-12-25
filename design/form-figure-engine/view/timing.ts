// When each muscle works hardest in a rep: a trial for two lifts, kept in the viewer until a way of showing it is chosen.
// A level says how active a muscle is compared with its own most active moment in the same rep. It is not force, and one
// muscle's level says nothing about another's. The numbers are group averages of electrical activity from lab studies.
import type { Exercise } from '../../../apps/form/src/features/shared/figure3d/exercise';
import { phaseAt } from '../../../apps/form/src/features/shared/figure3d/track';

/** [how high the load is, 0 at the bottom of its travel and 1 at the top; level 0 to 1]. */
type Curve = readonly (readonly [number, number])[];
/** A muscle that is missing from a half has no usable study there. It keeps a middle strength and makes no claim. */
type Half = Record<string, Curve>;
export type Timing = {
  lift: Half; lower: Half;
  /** Where the camera starts, or the muscles that matter are out of sight. */ view: [yaw: number, pitch: number, zoom: number];
  /** Stills worth stopping at, for people who have asked for less motion: name, half, height. */ moments: [string, 'lift' | 'lower', number][];
  sources: { title: string; url: string }[];
};

export const TIMINGS: Record<string, Timing> = {
  // 80% of the one-rep maximum. Going up, the levels are read from the printed trace (Figure 2A) against the bar's height (Figure 2D):
  // the paper's table has only five moments, and a line between them lets chest and triceps go long before they did. Down: the table.
  'bench-press': {
    lift: {
      pecs: [[0, 0.86], [0.05, 0.92], [0.35, 0.98], [0.5, 1], [0.6, 0.95], [0.65, 0.91], [0.72, 0.77], [0.85, 0.67], [0.97, 0.47], [1, 0.47]],
      triceps: [[0, 0.42], [0.05, 0.66], [0.1, 0.83], [0.25, 1], [0.5, 0.97], [0.72, 0.95], [0.77, 0.92], [0.88, 0.85], [0.97, 0.69], [1, 0.69]],
      deltFront: [[0, 0.91], [0.05, 1], [0.18, 0.95], [0.35, 0.88], [0.5, 0.87], [0.6, 0.72], [0.72, 0.58], [0.85, 0.45], [0.97, 0.3], [1, 0.3]],
    },
    lower: {
      pecs: [[0, 0.86], [0.05, 0.76], [0.43, 0.72], [0.7, 0.65], [1, 0.39]],
      triceps: [[0, 0.37], [0.05, 0.37], [0.43, 0.47], [0.7, 0.43], [1, 0.34]],
      deltFront: [[0, 0.91], [0.05, 0.79], [0.43, 0.61], [0.7, 0.42], [1, 0.23]],
    },
    view: [2.55, 0.68, 1.25], moments: [['Lowering', 'lower', 0.5], ['Off the chest', 'lift', 0.08], ['Half way', 'lift', 0.4], ['Near the top', 'lift', 0.9]],
    sources: [{ title: 'Król and Gołaś 2017, bench press at 70 to 100% of maximum', url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC5400411/' }],
  },
  // Glutes and inner thigh going up: 85% of maximum, with the bar passing the knees at the same place as on this figure.
  // Quads, back and all the lowering: thirds of the bar's travel in a two-rep-maximum set. Going up, the differences between thirds
  // for the back are smaller than the study can tell apart, so it is drawn as what it is: busy all the way.
  // Hamstrings going up: that study and a twelve-rep-maximum one, which reads half as much while the knees are bent past 60 degrees.
  // On this figure that is the first fifth of the way up. After it neither study shows a clear change, so they build and then hold.
  'deadlift': {
    lift: {
      gluteMax: [[0, 0.77], [0.09, 0.83], [0.22, 0.92], [0.445, 1], [0.58, 0.95], [0.72, 0.72], [0.86, 0.47], [1, 0.32]],
      hams: [[0, 0.6], [0.1, 0.72], [0.22, 0.92], [0.4, 1], [0.6, 1], [0.83, 0.9], [1, 0.88]],
      erectors: [[0, 1], [1, 1]],
      quads: [[0.17, 1], [0.5, 0.49], [0.83, 0.49]],
      adductors: [[0, 0.91], [0.09, 1], [0.22, 1], [0.445, 0.82], [0.58, 0.55], [0.72, 0.41], [0.86, 0.29], [1, 0.2]],
    },
    lower: {
      gluteMax: [[0.17, 0.42], [0.5, 0.36], [0.83, 0.36]],
      hams: [[0.17, 0.4], [0.5, 0.5], [0.83, 0.5]],
      erectors: [[0.17, 0.8], [0.5, 0.82], [0.83, 0.67]],
      quads: [[0.17, 0.66], [0.5, 0.37], [0.83, 0.46]],
    },
    view: [2.27, 0.1, 1.12], moments: [['Off the floor', 'lift', 0.1], ['Past the knees', 'lift', 0.47], ['Near the top', 'lift', 0.92], ['Lowering', 'lower', 0.5]],
    sources: [{ title: 'Hanen and others 2025, conventional and sumo deadlift', url: 'https://doi.org/10.3389/fbioe.2025.1597209' }, { title: 'Andersen and others 2019, deadlift with constant and variable resistance', url: 'https://doi.org/10.1371/journal.pone.0211021' }, { title: 'Escamilla and others 2002, sumo and conventional deadlift', url: 'https://doi.org/10.1097/00005768-200204000-00019' }],
  },
};

export const STEPS = 240;
/** Seconds over which one level gives way to the next. Slow enough never to flicker, quick enough to stay with the bar. */
const EASE = 0.11;
/** A muscle counts as near its peak from the first level until it falls below the second, so it cannot flutter on the edge. */
const NEAR = 0.85, LEFT = 0.8;
/** A muscle that gets this busy in the first third of a half, and stays so to its end, holds. That is worth saying, and not a peak. */
const BUSY = 0.8;
/** Seconds of the rep at full speed. The viewer opens at half speed, where this is the 0.6 seconds a short label needs. */
const READ = 0.3;
/** The strength of a muscle whose timing is not known. */
const UNKNOWN = 0.5;
export type Levels = {
  muscles: string[]; /** One row per muscle: STEPS levels, evenly spaced over the rep. */ level: Float32Array[]; /** The same, for how clearly it is near its own peak. */ peak: Float32Array[];
  /** Per step and muscle: near its peak, yes or no. */ near: Uint8Array[]; /** Per step and muscle: whether a study covers it. */ known: Uint8Array[];
  /** Per half: the muscles that get busy early and stay busy to its end. */ steady: Record<'lift' | 'lower', string[]>; /** Per step: 1 while the lift is on show, 0 while the lowering is. */ up: Uint8Array;
};

const at = (c: Curve | undefined, h: number): number => {
  if (!c) return UNKNOWN; if (h <= c[0][0]) return c[0][1];
  for (let i = 1; i < c.length; i += 1) if (h <= c[i][0]) { const [a, b] = [c[i - 1], c[i]]; return a[1] + (b[1] - a[1]) * (h - a[0]) / (b[0] - a[0]); }
  return c[c.length - 1][1];
};
const holds = (t: Timing, half: 'lift' | 'lower', m: string): boolean => {
  const c = t[half][m]; if (!c) return false;
  // How far through the half, from its own start: lowering begins at the top.
  const order = c.map(([h, v]) => [half === 'lift' ? h : 1 - h, v]).sort((a, b) => a[0] - b[0]), i = order.findIndex((p) => p[1] >= BUSY);
  return i >= 0 && order[i][0] <= 1 / 3 && order.slice(i).every((p) => p[1] >= BUSY);
};
/** Works the whole rep out once. The rep is a loop, so its end runs on into its start. */
export function levelsOf(e: Exercise, timing: Timing): Levels {
  const { first, start, out, end, back } = e.tempo, seconds = start + out + end + back, muscles = [...e.muscles.primary, ...e.muscles.secondary].filter((m) => m in timing.lift);
  const steps = Array.from({ length: STEPS }, (_, i) => {
    const p = phaseAt(e, i / STEPS), h = first === 'lift' ? p.depth : 1 - p.depth;
    if (p.phase === 'lift' || p.phase === 'lower') return { h, from: p.phase, to: p.phase, x: 0 };
    // A pause runs from the end of one half to the start of the next.
    const from: 'lift' | 'lower' = (p.phase === 'end') === (first === 'lift') ? 'lift' : 'lower'; return { h, from, to: from === 'lift' ? 'lower' as const : 'lift' as const, x: p.x };
  });
  const spread = EASE / seconds * STEPS, reach = Math.ceil(spread * 3);
  const smooth = (f: (i: number) => number) => Float32Array.from({ length: STEPS }, (_, i) => { let s = 0, n = 0; for (let k = -reach; k <= reach; k += 1) { const w = Math.exp(-k * k / (2 * spread * spread)); s += w * f((i + k + STEPS) % STEPS); n += w; } return s / n; });
  const level = muscles.map((m) => { const row = steps.map((s) => at(timing[s.from][m], s.h) * (1 - s.x) + at(timing[s.to][m], s.h) * s.x); return smooth((i) => row[i]); });
  const near = muscles.map((m, k) => {
    const row = new Uint8Array(STEPS); let on = false;
    // Twice round, so the state at the loop's seam is the real one.
    for (let i = 0; i < STEPS * 2; i += 1) { const j = i % STEPS, s = steps[j], half = s.x < 0.5 ? s.from : s.to; on = !holds(timing, half, m) && level[k][j] >= (on ? LEFT : NEAR); row[j] = on ? 1 : 0; }
    return row;
  });
  stages(near, READ / seconds * STEPS);
  const busy = (half: 'lift' | 'lower') => muscles.filter((m) => holds(timing, half, m));
  return { muscles, level, near, peak: near.map((n) => smooth((i) => n[i])), known: muscles.map((m) => Uint8Array.from(steps, (s) => timing[s.x < 0.5 ? s.from : s.to][m] ? 1 : 0)), steady: { lift: busy('lift'), lower: busy('lower') }, up: Uint8Array.from(steps, (s) => (s.x < 0.5 ? s.from : s.to) === 'lift' ? 1 : 0) };
}
/**
 * Muscles reach their peaks one just after another, so the set of them changes many times in half a second. This joins
 * stages that are too short to read to the neighbour that shares most muscles with them, and the longer one's set stands.
 */
function stages(near: Uint8Array[], least: number): void {
  const key = (i: number) => near.map((r) => r[i % STEPS]).join(''), none = key(0).replace(/1/g, '0'), list: { set: string; n: number }[] = [];
  let from = 0; while (from < STEPS && key(from) === key(from + STEPS - 1)) from += 1; if (from === STEPS) return;
  for (let i = 0; i < STEPS; i += 1) { const set = key(from + i); if (i && set === list[list.length - 1].set) list[list.length - 1].n += 1; else list.push({ set, n: 1 }); }
  const shared = (a: string, b: string) => [...a].filter((x, i) => x === '1' && b[i] === '1').length;
  for (;;) {
    const short = list.filter((s) => s.n < least && (s.set !== none || list.length > 2)).sort((a, b) => a.n - b.n)[0]; if (!short || list.length < 2) break;
    const i = list.indexOf(short), n = list.length, [a, b] = [list[(i + n - 1) % n], list[(i + 1) % n]], into = shared(a.set, short.set) > shared(b.set, short.set) || (shared(a.set, short.set) === shared(b.set, short.set) && a.n >= b.n) ? a : b;
    // The list starts at a change, so joining across the seam moves that start.
    if (into === list[n - 1] && i === 0) from += short.n; else if (into === list[0] && i === n - 1) from -= short.n;
    if (into.n < short.n) into.set = short.set; into.n += short.n; list.splice(i, 1);
    for (let k = list.length - 1; k > 0; k -= 1) if (list[k].set === list[k - 1].set) { list[k - 1].n += list[k].n; list.splice(k, 1); }
    if (list.length > 1 && list[0].set === list[list.length - 1].set) { const end = list.pop()!; list[0].n += end.n; from -= end.n; }
  }
  let i = (from + STEPS * 2) % STEPS; for (const s of list) for (let k = 0; k < s.n; k += 1, i += 1) near.forEach((r, m) => { r[i % STEPS] = +s.set[m]; });
}
/** Reads a row at a moment of the rep, between two steps. */
export function readAt(row: Float32Array, t: number): number { const x = ((t % 1) + 1) % 1 * STEPS, i = Math.floor(x), f = x - i; return row[i % STEPS] * (1 - f) + row[(i + 1) % STEPS] * f; }
/** The moment of the rep when the load passes a height in one half. */
export function momentOf(e: Exercise, half: 'lift' | 'lower', height: number): number {
  let best = 0, gap = 9; for (let i = 0; i < STEPS; i += 1) { const p = phaseAt(e, i / STEPS), d = Math.abs((e.tempo.first === 'lift' ? p.depth : 1 - p.depth) - height); if (p.phase === half && d < gap) { gap = d; best = i / STEPS; } } return best;
}
