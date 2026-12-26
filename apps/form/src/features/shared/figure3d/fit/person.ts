// A person's build: how long each part of the body is likely to be, from their height and whatever was measured, with how
// sure that is. A reading is never taken at its word. It pulls the average for that height toward itself as far as its own
// error allows, and pulls the parts that go with it along: a long reach also makes a long leg a little more likely.

/** What a build is made of. `trunk` runs from the hips to the shoulders, `head` from there to the crown. */
export const PARTS = ['thigh', 'shin', 'trunk', 'head', 'upper', 'fore', 'hand', 'foot', 'shoulders', 'hips'] as const;
export type Part = typeof PARTS[number];
/** Whose averages to start from. `everyone` counts men and women alike, for when nothing was said. */
export type Group = 'men' | 'women' | 'everyone';
/** Everything that can be read off a person. The first three are what Body Scan saves. */
export type Measure = 'armSpan' | 'insideLeg' | 'hipToAnkle' | Part;
/**
 * `error` is one standard deviation in centimetres. `usual` is what the same method reads on an average person of this height:
 * a camera and a tape put the hip in different places, and only the distance from the usual says anything about this person.
 * `widen` is how many times wider the range around the result is than `error` alone gives, for a method that misses in one
 * direction. It changes how sure the result is, not the result.
 */
export type Reading = { cm: number; error: number; usual?: number; widen?: number };
export type Person = { heightCm: number; group?: Group; readings?: Partial<Record<Measure, Reading>> };
export type Length = { cm: number; /** One standard deviation. */ sd: number; /** The average at this height. */ usual: number };
export type Build = { heightCm: number; group: Group; parts: Record<Part, Length>; /** What else would change along with these lengths, for asking "what if". */ spread: number[][] };

/**
 * ANSUR II, 4,082 men and 1,986 women: centimetres at a height of nothing, then for each centimetre of height. Legs grow
 * faster than the rest, so a tall person is not a short one enlarged. design/form-figure-engine/bodies/averages.py fits all of this.
 */
const LINES: Record<'men' | 'women', readonly (readonly [number, number])[]> = {
  men: [[-5.08, 0.2753], [-12.412, 0.2958], [4.305, 0.2829], [12.689, 0.1074], [-2.095, 0.2028], [-1.443, 0.1608], [2.174, 0.0977], [3.013, 0.1373], [15.464, 0.1486], [10.834, 0.1352], [2.944, 1.0162], [-17.632, 0.5821]],
  women: [[-2.327, 0.2646], [-10.963, 0.2976], [3.005, 0.2823], [9.685, 0.1207], [-3.401, 0.212], [-2.447, 0.1632], [1.623, 0.1012], [1.85, 0.1399], [10.282, 0.1612], [9.192, 0.1608], [-6.359, 1.0586], [-17.91, 0.5904]],
};
/** Covariance in cm² at one height, in PARTS order, then arm span and inside leg. Keep the original equal mix for existing men's fits. */
const POOLED = [
  [1.44], [0.49, 1.88], [-1.44, -1.69, 4.35], [-0.38, -0.51, -1.31, 2.24], [0.48, 0.47, -0.46, -0.45, 1.11], [0.55, 0.73, -0.99, -0.25, 0.39, 1.19], [0.18, 0.35, -0.42, -0.1, 0.18, 0.33, 0.56],
  [0.17, 0.32, -0.39, -0.09, 0.13, 0.34, 0.41, 0.79], [-0.1, 0.07, -0.25, 0.27, 0.12, 0.25, 0.27, 0.3, 2.46], [-0.69, -0.37, 1.59, -0.65, 0.18, -0.14, 0.1, 0.26, 0.82, 5.51],
  [2.08, 3.0, -4.34, -0.62, 2.88, 3.58, 2.08, 1.81, 2.94, -0.01, 22.88], [2.08, 2.22, -3.41, -0.82, 0.94, 1.3, 0.51, 0.5, -0.16, -1.39, 5.19, 5.63],
];
const WOMEN = [
  [1.44], [0.42, 1.89], [-1.43, -1.58, 3.93], [-0.37, -0.53, -0.96, 1.86], [0.49, 0.54, -0.57, -0.4, 1.09], [0.53, 0.76, -1.05, -0.19, 0.37, 1.23], [0.19, 0.44, -0.52, -0.07, 0.2, 0.37, 0.59],
  [0.19, 0.37, -0.5, -0.05, 0.15, 0.37, 0.42, 0.74], [-0.11, 0.11, -0.4, 0.4, 0.07, 0.3, 0.3, 0.26, 2.28], [-0.32, -0.28, 1.04, -0.45, 0.27, -0.17, 0.1, 0.2, 0.4, 6.05],
  [2.24, 3.12, -4.73, -0.45, 2.79, 3.83, 2.17, 1.87, 2.93, -0.4, 22.66], [1.83, 2.35, -3.28, -0.82, 1.01, 1.32, 0.62, 0.57, -0.05, -1.37, 5.81, 5.56],
];
/** At the same height, how much higher the ankle landmark is than on the reference man (ANSUR II lateral malleolus, cm). */
export const ankleOffset = (height: number, group: Group): number => (0.10236 - 0.0038315 * height) * (group === 'men' ? 0 : group === 'women' ? 1 : 0.5);
const SPAN = PARTS.length, INSIDE = SPAN + 1, COUNT = SPAN + 2;
/** A reading this many standard deviations from the average is taken as that far and no further. */
const FARTHEST = 3;
/** Heights the survey and the figure cover, in centimetres. */
export const HEIGHTS = [140, 210] as const;

const line = (group: Group, i: number, height: number): number => {
  const at = (g: 'men' | 'women') => LINES[g][i][0] + LINES[g][i][1] * height;
  return group === 'everyone' ? (at('men') + at('women')) / 2 : at(group);
};
const indices = (m: Measure): number[] => m === 'armSpan' ? [SPAN] : m === 'insideLeg' ? [INSIDE] : m === 'hipToAnkle' ? [0, 1] : [PARTS.indexOf(m)];
/** The average of a measure at a height, in centimetres. */
export const usualFor = (m: Measure, heightCm: number, group: Group = 'everyone'): number => indices(m).reduce((sum, i) => sum + line(group, i, heightCm), 0);

export function buildOf({ heightCm, group = 'everyone', readings = {} }: Person): Build {
  const table = group === 'women' ? WOMEN : POOLED;
  const height = Math.min(HEIGHTS[1], Math.max(HEIGHTS[0], heightCm)), spread = Array.from({ length: COUNT }, (_, i) => Array.from({ length: COUNT }, (_, k) => table[Math.max(i, k)][Math.min(i, k)])), off = new Array<number>(COUNT).fill(0);
  for (const [name, r] of Object.entries(readings) as [Measure, Reading][]) {
    if (!Number.isFinite(r.cm) || !(r.error > 0)) continue;
    const of = indices(name), toward = spread.map((row) => of.reduce((sum, i) => sum + row[i], 0)), own = of.reduce((sum, i) => sum + toward[i], 0), most = FARTHEST * Math.sqrt(own + r.error ** 2);
    const miss = Math.max(-most, Math.min(most, r.cm - (r.usual ?? usualFor(name, height, group)) - of.reduce((sum, i) => sum + off[i], 0))), pull = toward.map((x) => x / (own + r.error ** 2));
    // What a reading takes away from the doubt. A widened one takes less.
    const taken = Math.max(0, 1 - ((r.widen ?? 1) ** 2 - 1) * r.error ** 2 / own);
    for (let i = 0; i < COUNT; i += 1) { off[i] += pull[i] * miss; for (let k = 0; k < COUNT; k += 1) spread[i][k] -= taken * pull[i] * toward[k]; }
  }
  return { heightCm: height, group, spread, parts: Object.fromEntries(PARTS.map((p, i) => { const usual = line(group, i, height); return [p, { cm: usual + off[i], sd: Math.sqrt(Math.max(0, spread[i][i])), usual }]; })) as Record<Part, Length> };
}

/** The lengths a saved Body Scan holds. Either can be missing. See `SavedLength` in body/scan/bodyScan.ts, which this folder may not import. */
export type ScanLengths = { heightCm: number; hipToAnkle?: { cm: number; errorCm: number }; armSpan?: { cm: number; errorCm: number } };
/** The scan's pose model also pulls a leg toward the average build, which its error cannot see. Its own range is this much wider (`widen` in bodyScan.ts). */
const LEG_WIDER = 1.2;
/**
 * A person as Body Scan read them. Its lengths are true lengths already, so they need no `usual`. Its arm span is left out:
 * on 15 real people it said little more than their height did.
 */
export const personFrom = ({ heightCm, hipToAnkle: leg }: ScanLengths, group?: Group): Person => ({ heightCm, ...(group ? { group } : {}), readings: leg ? { hipToAnkle: { cm: leg.cm, error: leg.errorCm, widen: LEG_WIDER } } : {} });

/** The same person with one part longer by so many of its standard deviations, and everything that goes with it. For asking how much an unsure length matters. */
export function vary(build: Build, part: Part, sds: number): Build {
  const k = PARTS.indexOf(part), own = Math.sqrt(Math.max(1e-9, build.spread[k][k]));
  return { ...build, parts: Object.fromEntries(PARTS.map((p, i) => [p, { ...build.parts[p], cm: build.parts[p].cm + sds * build.spread[i][k] / own }])) as Record<Part, Length> };
}
