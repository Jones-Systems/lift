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
  /** Where the camera starts, or the muscles that matter are out of sight. */ view: [yaw: number, pitch: number, zoom: number, rise: number];
  /** Stills worth stopping at, for people who have asked for less motion: name, half, height. */ moments: [string, 'lift' | 'lower', number][];
  sources: { title: string; url: string }[];
  /** One sentence for each half. It stays up for the whole half, since a name that comes and goes in half a second cannot be read. */ says: { lift: string; lower: string };
};

export const TIMINGS: Record<string, Timing> = {
  // Up: the printed traces of two studies, at 80% of the one-rep maximum and in a six-rep maximum. The first has the chest easing
  // before the triceps and the second has them easing together, so the chest is held until both agree that it falls. Down: the first only.
  'bench-press': {
    lift: {
      pecs: [[0, 0.86], [0.08, 0.93], [0.45, 1], [0.75, 0.92], [0.88, 0.72], [1, 0.5]],
      triceps: [[0, 0.55], [0.12, 0.84], [0.3, 1], [0.75, 0.95], [0.88, 0.78], [1, 0.65]],
      deltFront: [[0, 0.91], [0.08, 1], [0.35, 0.88], [0.52, 0.85], [0.7, 0.58], [0.88, 0.38], [1, 0.3]],
    },
    lower: {
      pecs: [[0, 0.86], [0.05, 0.76], [0.43, 0.72], [0.7, 0.65], [1, 0.39]],
      triceps: [[0, 0.37], [0.05, 0.37], [0.43, 0.47], [0.7, 0.43], [1, 0.34]],
      deltFront: [[0, 0.91], [0.05, 0.79], [0.43, 0.61], [0.7, 0.42], [1, 0.23]],
    },
    view: [2.55, 0.68, 1.25, 0.06], moments: [['Lowering', 'lower', 0.5], ['Off the chest', 'lift', 0.08], ['Half way', 'lift', 0.4], ['Near the top', 'lift', 0.9]],
    sources: [{ title: 'Król and Gołaś 2017, bench press at 70 to 100% of maximum', url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC5400411/' }, { title: 'Mausehund and others 2022, bench press joint moments and muscle activity', url: 'https://doi.org/10.1519/JSC.0000000000003948' }],
    says: { lift: 'Chest and front delt first, triceps soon after. All ease near the top.', lower: 'Chest and front delt build as the bar comes down.' },
  },
  // Glutes and inner thigh going up: 85% of maximum, with the bar passing the knees at the same place as on this figure.
  // Quads, back and all the lowering: thirds of the bar's travel in a two-rep-maximum set. Going up, the differences between thirds
  // for the back are smaller than the study can tell apart, so it is drawn as what it is: busy all the way.
  // Hamstrings going up: that study and a twelve-rep-maximum one, which reads half as much while the knees are bent past 60 degrees.
  // On this figure that is the first fifth of the way up. After it neither study shows a clear change, so they build and then hold.
  'deadlift': {
    lift: {
      gluteMax: [[0, 0.77], [0.09, 0.83], [0.22, 0.92], [0.425, 1], [0.58, 0.95], [0.72, 0.72], [0.86, 0.47], [1, 0.32]],
      hams: [[0, 0.6], [0.1, 0.72], [0.22, 0.92], [0.4, 1], [0.6, 1], [0.83, 0.88], [1, 0.85]],
      erectors: [[0, 1], [1, 1]],
      quads: [[0.17, 1], [0.5, 0.49], [0.83, 0.49]],
      adductors: [[0, 0.91], [0.09, 1], [0.22, 1], [0.425, 0.82], [0.58, 0.55], [0.72, 0.41], [0.86, 0.29], [1, 0.2]],
    },
    lower: {
      gluteMax: [[0.17, 0.42], [0.5, 0.36], [0.83, 0.36]],
      hams: [[0.17, 0.4], [0.5, 0.5], [0.83, 0.5]],
      erectors: [[0.17, 0.8], [0.5, 0.82], [0.83, 0.67]],
      quads: [[0.17, 0.66], [0.5, 0.37], [0.83, 0.46]],
    },
    view: [2.36, 0.3, 1, 0.09], moments: [['Off the floor', 'lift', 0.1], ['Past the knees', 'lift', 0.47], ['Near the top', 'lift', 0.92], ['Lowering', 'lower', 0.5]],
    sources: [{ title: 'Hanen and others 2025, conventional and sumo deadlift', url: 'https://doi.org/10.3389/fbioe.2025.1597209' }, { title: 'Andersen and others 2019, deadlift with constant and variable resistance', url: 'https://doi.org/10.1371/journal.pone.0211021' }, { title: 'Escamilla and others 2002, sumo and conventional deadlift', url: 'https://doi.org/10.1097/00005768-200204000-00019' }],
    says: { lift: 'Quads and inner thigh off the floor, then glutes around the knees.', lower: 'All work less on the way down. Quads pick up near the floor.' },
  },
};

export const STEPS = 240;
/** Seconds over which one level gives way to the next. Slow enough never to flicker, quick enough to stay with the bar. */
const EASE = 0.08;
/** A muscle's outline comes in between these two levels. It follows the level itself, so it can never outstay the work. The middle
 * is 0.85: at the bottom of a bench press the chest reads 0.86 and the front shoulder 0.91, too close to outline one and not the other. */
const FROM = 0.82, FULL = 0.88;
/** Seconds over which an outline comes and goes. */
const FADE = 0.11;
/** A muscle that gets this busy in the first third of a half, and stays so to its end, holds. That is worth saying, and not a peak. */
const BUSY = 0.8;
/** A curve that changes less than this has no peak to speak of. */
const FLAT = 0.15;
/** The strength of a muscle whose timing is not known. */
const UNKNOWN = 0.5;
export type Levels = {
  muscles: string[]; /** One row per muscle: STEPS levels, evenly spaced over the rep. */ level: Float32Array[]; /** The same, for how clearly it is near its own peak. */ peak: Float32Array[];
  /** Per step and muscle: whether to name it as near its peak. */ near: Uint8Array[]; /** Per step and muscle: whether a study covers it. */ known: Uint8Array[];
  /** Per half: the muscles that get busy early and stay busy to its end. */ steady: Record<'lift' | 'lower', string[]>; /** Per step: 1 for the lift, 0 for the lowering. A pause belongs to the half it leads into. */ up: Uint8Array;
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
  const smooth = (time: number, f: (i: number) => number) => { const spread = time / seconds * STEPS, reach = Math.ceil(spread * 3); return Float32Array.from({ length: STEPS }, (_, i) => { let s = 0, n = 0; for (let k = -reach; k <= reach; k += 1) { const w = Math.exp(-k * k / (2 * spread * spread)); s += w * f((i + k + STEPS) % STEPS); n += w; } return s / n; }); };
  const level = muscles.map((m) => { const row = steps.map((s) => at(timing[s.from][m], s.h) * (1 - s.x) + at(timing[s.to][m], s.h) * s.x); return smooth(EASE, (i) => row[i]); });
  const peaks = (half: 'lift' | 'lower', m: string) => { const v = (timing[half][m] ?? []).map((p) => p[1]); return v.length > 0 && Math.max(...v) - Math.min(...v) >= FLAT && !holds(timing, half, m); };
  const clear = (v: number) => { const x = Math.min(1, Math.max(0, (v - FROM) / (FULL - FROM))); return x * x * (3 - 2 * x); };
  const peak = muscles.map((m, k) => {
    const row = steps.map((s, i) => {
      // A pause can carry an outline from one half into the next, but never start one: a bar resting on the floor is nobody's peak.
      const still = s.from !== s.to, ends = [s.from, s.to].map((half) => peaks(half, m) && at(timing[half][m], s.h) >= FROM);
      return (still ? ends[0] && ends[1] : peaks(s.from, m)) ? clear(level[k][i]) : 0;
    });
    return smooth(FADE, (i) => row[i]);
  });
  const busy = (half: 'lift' | 'lower') => muscles.filter((m) => holds(timing, half, m));
  return { muscles, level, peak, near: peak.map((p) => Uint8Array.from(p, (x) => x >= 0.5 ? 1 : 0)), known: muscles.map((m) => Uint8Array.from(steps, (s) => timing[s.x < 0.5 ? s.from : s.to][m] ? 1 : 0)), steady: { lift: busy('lift'), lower: busy('lower') }, up: Uint8Array.from(steps, (s) => s.to === 'lift' ? 1 : 0) };
}
/** Reads a row at a moment of the rep, between two steps. */
export function readAt(row: Float32Array, t: number): number { const x = ((t % 1) + 1) % 1 * STEPS, i = Math.floor(x), f = x - i; return row[i % STEPS] * (1 - f) + row[(i + 1) % STEPS] * f; }
/** The moment of the rep when the load passes a height in one half. */
export function momentOf(e: Exercise, half: 'lift' | 'lower', height: number): number {
  let best = 0, gap = 9; for (let i = 0; i < STEPS; i += 1) { const p = phaseAt(e, i / STEPS), d = Math.abs((e.tempo.first === 'lift' ? p.depth : 1 - p.depth) - height); if (p.phase === half && d < gap) { gap = d; best = i / STEPS; } } return best;
}
