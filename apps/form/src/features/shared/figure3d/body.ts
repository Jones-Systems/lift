// The body the solver moves: joint centres measured from the anatomy mesh (femoral and humeral heads are
// sphere fits, knee and elbow are epicondyle midpoints, discs are disc centroids) plus the rest frame of
// every segment. Nothing here knows about meshes, materials or a renderer.
import { add, cross, dot, frame, len, mix, scale, sub, unit, type Quat, type Vec } from './math';
import type { Group, Part } from './fit/person';

export type Side = 'L' | 'R';
export const SIDES: readonly Side[] = ['L', 'R'];
export type AnatomyHeader = {
  /** The model at rest, never the person being fitted. Height and parts in cm, crown above the floor in metres. */
  figure?: { group: 'men' | 'women'; height: number; crown: number; parts: Record<Part, number> };
  joints: readonly { n: string; p: number; c: number[] }[];
  landmarks: Record<string, number[]>;
  /** Skin outline of the trunk at rest: [height, front depth, back depth]. */
  outline: readonly number[][];
  /** Rest measurements for the audit, before fitting. The original figure uses the built-in tables. */
  collision?: { headOutline: readonly number[][]; trunkWidth: readonly number[][] };
  /** Only on a body that was reshaped for a person; see fit/shape.ts. */
  grown?: Grown;
};
/** The share of body mass in each part. */
export type SegmentMass = Record<'head' | 'trunk' | 'upperArm' | 'forearm' | 'hand' | 'thigh' | 'shank' | 'foot', number>;
type Centres = Omit<SegmentMass, 'head' | 'foot'>;
/**
 * How a person's body differs from the figure the engine's own measurements were read from: `size` for the whole and each
 * length, all as a multiple of the figure's. `skin` says where a point on the middle of the figure's trunk, neck or head
 * ends up: height, then forward. A bar, a plate, a bench and a dumbbell never grow.
 */
export type Grown = { size: number; trunk: number; upper: number; fore: number; hand: number; thigh: number; shin: number; skin: (y: number, z: number) => [number, number]; mass: SegmentMass; centres: Centres };
/** How a hand meets what it holds: a bar in the fingers, a bar on the heel of the palm, or a flat hand. */
export type Hold = 'grip' | 'press' | 'palm';
export const FINGERS = ['i', 'm', 'r', 'l'] as const;

export type Arm = { gh: Vec; elbow: Vec; radHead: Vec; wrist: Vec; elbowAxis: Vec; pronAxis: Vec; hand: Quat; /** Where a bar rests in each hold: hanging from the fingers, or pressed on the heel of the hand. */ grip: Vec; press: Vec; palm: Vec; /** How each finger lies at rest: for its first bone and then the rest, how far it strays sideways and how far it is already bent, in degrees. */ fingers: Record<string, [number, number][]>; upper: number; humerus: Quat };
export type Leg = { hip: Vec; knee: Vec; ankle: Vec; toe: Vec; kneeAxis: Vec; thigh: number; shank: number; femur: Quat; tibia: Quat; yaw: number; heel: Vec; mid: Vec };
export type Body = { collision?: AnatomyHeader['collision']; names: string[]; parent: number[]; rest: Record<string, Vec>; arm: Record<Side, Arm>; leg: Record<Side, Leg>; mark: Record<string, Vec>; biacromial: number; hipWidth: number; grown: Grown; /** Depth of the trunk surface at a rest height. */ front: (y: number) => number; back: (y: number) => number };

export const BAR_RADIUS = 0.014;
/**
 * Flesh on the gripping side of a finger, in metres from the middle of the bone: at one, two and three quarters along each
 * of its three bones, and at the joint where the bone ends. Measured on the skin mesh, but thinner at two places that a
 * bar presses flat: the callus at the root of the finger and the crease at its last joint. A test compares the closed
 * hand with the mesh.
 */
export const PAD = [[0.0095, 0.0092, 0.0094, 0.0085], [0.0073, 0.0072, 0.0068, 0.0078], [0.006, 0.0089, 0.006]] as const;
/** The little finger is thinner. */
export const LITTLE = 0.85;
/** Flesh on the back of the index and middle fingers, by bone, and on the pad of the last two bones of the thumb. */
export const BACK = [0.0105, 0.0085, 0.0055] as const, THUMB_PAD = [[0.011, 0.01, 0.0095], [0.01, 0.0095, 0.007]] as const;

export function createBody(header: AnatomyHeader): Body {
  const grown = header.grown ?? { ...ASIS, ...DISTRIBUTION[header.figure?.group ?? 'men'] }, { size, hand } = grown;
  // The scanned person is a few millimetres uneven side to side. Joint centres are averaged across the midline,
  // so both hands reach a bar at the same elbow angle. Renderers must bind to `rest` here, not to the raw file.
  const even = (raw: Record<string, Vec>): Record<string, Vec> => {
    const out: Record<string, Vec> = {};
    for (const [n, c] of Object.entries(raw)) {
      const other = raw[n.slice(0, -1) + (n.endsWith('L') ? 'R' : 'L')];
      // Rotation axes point body-left on both sides, so their mirror flips y and z; points flip x.
      const s = /Ax[LR]$/.test(n) ? -1 : 1;
      out[n] = /[LR]$/.test(n) && other ? [(c[0] - s * other[0]) / 2, (c[1] + s * other[1]) / 2, (c[2] + s * other[2]) / 2] : [0, c[1], c[2]];
      if (s < 0) out[n] = unit(out[n]);
    }
    return out;
  };
  const rest = even(Object.fromEntries(header.joints.map((j) => [j.n, j.c as Vec])));
  const mark = even(header.landmarks as Record<string, Vec>);
  const arm = {} as Record<Side, Arm>;
  const leg = {} as Record<Side, Leg>;
  for (const S of SIDES) {
    const wrist = rest['hand' + S];
    const knuckle = scale(add(add(rest['i1' + S], rest['m1' + S]), add(rest['r1' + S], rest['l1' + S])), 0.25);
    // Hand frame: y runs from the knuckles to the wrist, x to body-left with palms forward, z out of the palm.
    const across = S === 'L' ? sub(rest['i1' + S], rest['l1' + S]) : sub(rest['l1' + S], rest['i1' + S]);
    const y = unit(sub(wrist, knuckle));
    const x = unit(sub(across, scale(y, dot(across, y))));
    const z = cross(x, y);
    const fingers: Arm['fingers'] = {};
    for (const f of FINGERS) {
      const [a, b] = [1, 2].map((i) => { const d = sub(rest[f + (i + 1) + S], rest[f + i + S]); return [dot(d, x), -dot(d, y), dot(d, z)]; }), deg = 180 / Math.PI;
      const bend = (d: number[]) => Math.atan2(d[2], Math.hypot(d[0], d[1])) * deg;
      const aside = (d: number[]) => Math.atan2(d[0], d[1]) * deg;
      fingers[f] = [[aside(a), bend(a)], [aside(b), bend(b)], [aside(b), bend(b)]];
    }
    arm[S] = {
      fingers,
      gh: rest['hum' + S], elbow: rest['ulna' + S], radHead: rest['rad' + S], wrist,
      elbowAxis: mark['elbAx' + S], pronAxis: unit(sub(mark['ulnaHead' + S], rest['rad' + S])),
      hand: frame(y, x),
      // The centre of a held bar, from the wrist toward the knuckles and out of the palm. A hanging bar lies in the crease where
      // the fingers meet the palm, a little to the wrist's side of the knuckles, or the fingers cannot reach round it.
      grip: add(wrist, add(scale(z, BAR_RADIUS + 0.0138 * hand), scale(y, -0.0777 * hand))),
      // A pressed bar lies lower on the palm. With the wrist bent back it is then above the forearm bones.
      press: add(wrist, add(scale(z, BAR_RADIUS + 0.0165 * hand), scale(y, -0.0707 * hand))),
      palm: add(mix(knuckle, wrist, 0.45), scale(z, 0.03 * hand)),
      upper: len(sub(rest['hum' + S], rest['ulna' + S])),
      humerus: frame(sub(rest['hum' + S], rest['ulna' + S]), mark['elbAx' + S]),
    };
    const hip = rest['fem' + S], knee = rest['tib' + S], ankle = rest['foot' + S], toe = rest['toe' + S];
    const heel = mark['heel' + S];
    leg[S] = {
      hip, knee, ankle, toe, kneeAxis: mark['kneeAx' + S], thigh: len(sub(hip, knee)), shank: len(sub(knee, ankle)),
      femur: frame(sub(hip, knee), mark['kneeAx' + S]), tibia: frame(sub(knee, ankle), mark['kneeAx' + S]),
      yaw: Math.atan2(mark['mt2' + S][0] - heel[0], mark['mt2' + S][2] - heel[2]) * 180 / Math.PI,
      heel, mid: mix(heel, mark['mt2' + S], 0.62),
    };
  }
  const surface = (column: 1 | 2) => (y: number): number => {
    const o = header.outline, n = o.length - 1;
    if (y <= o[0][0]) return o[0][column];
    if (y >= o[n][0]) return o[n][column];
    let i = 0;
    while (y > o[i + 1][0]) i += 1;
    return o[i][column] + (o[i + 1][column] - o[i][column]) * (y - o[i][0]) / (o[i + 1][0] - o[i][0]);
  };
  return {
    collision: header.collision, grown, front: surface(1), back: surface(2),
    names: header.joints.map((j) => j.n), parent: header.joints.map((j) => j.p), rest, arm, leg, mark,
    biacromial: Math.abs(rest.humL[0] - rest.humR[0]) + 0.02 * size, hipWidth: Math.abs(rest.femL[0] - rest.femR[0]),
  };
}

/** Original model, one limb per share. Table 4 (1996, doi:10.1016/0021-9290(95)00178-6). */
export const SEGMENT_MASS: SegmentMass = {
  head: 0.0694, trunk: 0.4346, upperArm: 0.0271, forearm: 0.0162, hand: 0.0061, thigh: 0.1416, shank: 0.0433, foot: 0.0137,
};
// The shin ends at the ankle joint, the hand at the middle knuckle.
const men = {
  mass: SEGMENT_MASS,
  centres: { trunk: 0.4486, upperArm: 0.5772, forearm: 0.4574, hand: 0.79, thigh: 0.4095, shank: 0.4395 },
};
const women = {
  mass: { head: 0.0668, trunk: 0.4257, upperArm: 0.0255, forearm: 0.0138, hand: 0.0056, thigh: 0.1478, shank: 0.0481, foot: 0.0129 },
  centres: { trunk: 0.4151, upperArm: 0.5754, forearm: 0.4559, hand: 0.7474, thigh: 0.3612, shank: 0.4352 },
};
const mean = <T extends Record<string, number>>(a: T, b: T): T => Object.fromEntries(Object.keys(a).map((k) => [k, (a[k] + b[k]) / 2])) as T;
export const DISTRIBUTION: Record<Group, { mass: SegmentMass; centres: Centres }> = {
  men, women, everyone: { mass: mean(men.mass, women.mass), centres: mean(men.centres, women.centres) },
};
/** The figure as it was scanned. */
const ASIS: Omit<Grown, 'mass' | 'centres'> = { size: 1, trunk: 1, upper: 1, fore: 1, hand: 1, thigh: 1, shin: 1, skin: (y, z) => [y, z] };
