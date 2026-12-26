// Gives the figure a person's build. One stretch per bone moves the joints below that bone and the skin the bone holds, so
// the two cannot come apart. The model file, its skin weights and its muscle map stay as they are.
import { createBody, DISTRIBUTION, SIDES, type AnatomyHeader, type Body, type SegmentMass } from '../body';
import { add, len, scale, sub, unit, type Vec } from '../math';
import { ankleOffset, PARTS, usualFor, type Build, type Group, type Part } from './person';

/** Three rows of three, for each bone in the order of `body.names`. A renderer applies it to the skin before the bone's own turn. */
export type Stretch = number[][];
export type Shaped = { body: Body; stretch: Stretch };
/** Multiples of the original figure, independent of the model used to draw this person. */
export type Factors = Record<Part | 'size', number> & { group?: Group };

/** The figure is 169.8 cm tall with its legs together, and measures like an average man of that height. */
export const FIGURE_HEIGHT = 169.8;
const REFERENCE = {
  group: 'men', height: FIGURE_HEIGHT, crown: 1.69,
  ankle: 0.076, pelvis: 0.862, neck: 1.403,
  parts: { thigh: 41, shin: 38.4, trunk: 47.6, head: 28.7, upper: 27.1, fore: 23.6, hand: 18.3, foot: 24.1, shoulders: 40.6, hips: 33.8 },
} as const;

export function factorsOf(build: Build, group: Group = build.group): Factors {
  const { heightCm, parts } = build;
  const factor = (p: Part): number => {
    // Calibrate survey landmarks once on the original man. His feet alone are 24.1 cm where the survey gives 26.
    const own = REFERENCE.parts[p], average = p === 'foot' ? own : usualFor(p, FIGURE_HEIGHT, REFERENCE.group);
    // The ankle above the floor scales with height alone. Transfer the difference in knee height to that same ankle.
    const usual = parts[p].usual + (p === 'shin' ? ankleOffset(heightCm, group) : 0);
    return usual / average + (parts[p].cm - parts[p].usual) / own;
  };
  return { ...Object.fromEntries(PARTS.map((p) => [p, factor(p)])), size: heightCm / FIGURE_HEIGHT, group } as Factors;
}

const SPINE = ['pelvis', 'L5', 'L4', 'L3', 'L2', 'L1', 'thorax', 'neckA', 'neckB', 'head'];
const box = (x: number, y: number, z: number): number[] => [x, 0, 0, 0, y, 0, 0, 0, z];
/** Longer by `far` along `way` and thicker by `wide` across it. */
const along = (way: Vec, far: number, wide: number): number[] => { const u = unit(way); return box(wide, wide, wide).map((one, i) => one + (far - wide) * u[Math.floor(i / 3)] * u[i % 3]); };
const by = (m: readonly number[], v: Vec): Vec => [0, 3, 6].map((r) => m[r] * v[0] + m[r + 1] * v[1] + m[r + 2] * v[2]) as Vec;

export function shapeBody(header: AnatomyHeader, person: Factors): Shaped {
  const figure = header.figure ?? REFERENCE;
  const names = header.joints.map((j) => j.n), joint = Object.fromEntries(header.joints.map((j) => [j.n, j.c as Vec])), parent = Object.fromEntries(header.joints.map((j) => [j.n, names[j.p]])), mark = header.landmarks as Record<string, Vec>;
  if (header.figure && ![figure.height, figure.crown - joint.neckA[1], ...PARTS.map((p) => figure.parts[p])].every((x) => Number.isFinite(x) && x > 0)) throw new Error('Invalid figure measurements');
  const f = header.figure ? Object.fromEntries(PARTS.map((p) => [p, person[p] * REFERENCE.parts[p] / figure.parts[p]])) as Record<Part, number> : person;
  const size = person.size * (FIGURE_HEIGHT / figure.height), way = (a: string, b: string): Vec => sub(joint[b], joint[a]);
  // Ankle, shin, thigh, trunk and head have to add up to the person's height, whatever each of them was read as.
  const low = REFERENCE.ankle * person.size, spine = (REFERENCE.neck - REFERENCE.pelvis) * person.trunk;
  const parts = [len(way('tibL', 'footL')) * f.shin, len(way('femL', 'tibL')) * f.thigh, spine, (figure.crown - joint.neckA[1]) * f.head];
  const fits = (figure.height / 100 * size - low) / parts.reduce((a, b) => a + b, 0);
  const [thigh, shin, trunk, head] = [f.thigh, f.shin, f.trunk, f.head].map((x) => x * fits), { upper, fore, hand, foot, shoulders, hips } = f;
  const own: Record<string, number[]> = Object.fromEntries(names.map((n) => [n, box(hand, hand, hand)])), half = (a: string, b: string): number[] => own[a].map((x, i) => (x + own[b][i]) / 2);
  // The trunk measurement stops at the shoulders. A different gap from there to the neck must not change the legs.
  const neck = header.figure ? head + (spine * fits - (joint.neckA[1] - joint.pelvis[1]) * trunk) / (joint.head[1] - joint.neckA[1]) : head;
  own.pelvis = box(hips, trunk, size); own.thorax = box(shoulders, trunk, size); own.neckA = own.neckB = box(size, neck, size); own.head = box(head, head, head);
  for (const n of ['L5', 'L4', 'L3', 'L2', 'L1']) own[n] = box((shoulders + hips) / 2, trunk, size);
  for (const S of SIDES) {
    own['clav' + S] = own['scap' + S] = box(shoulders, size, size);
    own['hum' + S] = along(way('hum' + S, 'ulna' + S), upper, size); own['ulna' + S] = own['rad' + S] = along(way('ulna' + S, 'hand' + S), fore, size);
    own['fem' + S] = along(way('fem' + S, 'tib' + S), thigh, size); own['tib' + S] = along(way('tib' + S, 'foot' + S), shin, size);
    // A foot grows along the floor, from heel to second toe, and keeps its height.
    own['foot' + S] = own['toe' + S] = along([mark['mt2' + S][0] - mark['heel' + S][0], 0, mark['mt2' + S][2] - mark['heel' + S][2]], foot, size);
    if (header.figure) own['foot' + S][4] = low / joint['foot' + S][1];
    // The helpers that carry the skin over a joint take half from each side of it.
    for (const [n, a, b] of [['pat', 'fem' + S, 'tib' + S], ['kneeH', 'fem' + S, 'tib' + S], ['hipH', 'pelvis', 'fem' + S], ['shoH', 'scap' + S, 'hum' + S], ['elbH', 'hum' + S, 'ulna' + S]]) own[n + S] = half(a, b);
  }
  const at: Record<string, Vec> = {}, move = (bone: string, p: Vec): Vec => add(at[bone], by(own[bone], sub(p, joint[bone])));
  for (const n of names) at[n] = parent[n] ? move(parent[n], joint[n]) : scale(joint[n], size);
  const isAxis = (n: string): boolean => /Ax[LR]$/.test(n), marks = Object.fromEntries(Object.entries(mark).map(([n, p]) => [n, isAxis(n) ? p : move((n.startsWith('ulna') ? 'rad' : 'foot') + n.slice(-1), p)]));
  // Longer legs lift the whole body, so that the soles are back on the floor.
  const lift = mark.heelL[1] - marks.heelL[1], up = (p: Vec): Vec => [p[0], p[1] + lift, p[2]];
  const skin = (y: number, z: number): [number, number] => { const p = move(SPINE.filter((n) => joint[n][1] <= y).pop() ?? 'pelvis', [0, y, z]); return [p[1] + lift, p[2]]; };
  // The outline belongs to this model. The audit and exercise files still name points on the original one.
  const fromReference = (y: number, z: number): [number, number] => {
    const ratio = y < REFERENCE.neck ? (joint.neckA[1] - joint.pelvis[1]) / (REFERENCE.neck - REFERENCE.pelvis) : (figure.crown - joint.neckA[1]) / (REFERENCE.crown - REFERENCE.neck);
    return skin(joint.neckA[1] + (y - REFERENCE.neck) * ratio, z * figure.height / FIGURE_HEIGHT);
  };
  // Exercise offsets and mass follow the person, independent of which model was stretched to draw them.
  const { mass, centres } = DISTRIBUTION[person.group ?? 'everyone'];
  const longer: SegmentMass = { head: person.head * fits, trunk: person.trunk * fits, upperArm: person.upper, forearm: person.fore, hand: person.hand, thigh: person.thigh * fits, shank: person.shin * fits, foot: person.foot };
  const shares = Object.entries(mass) as [keyof SegmentMass, number][];
  const even = 1 / shares.reduce((sum, [n, share]) => sum + share * longer[n] * (n === 'head' || n === 'trunk' ? 1 : 2), 0);
  const body = createBody({
    ...header, joints: header.joints.map((j) => ({ ...j, c: up(at[j.n]) })), outline: header.outline.map(([y, front, back]) => [skin(y, 0)[0], skin(y, front)[1], skin(y, back)[1]]),
    landmarks: Object.fromEntries(Object.entries(marks).map(([n, p]) => [n, isAxis(n) ? p : up(p)])),
    grown: { size: person.size, trunk: longer.trunk, upper: person.upper, fore: person.fore, hand: person.hand, thigh: longer.thigh, shin: longer.shank, skin: header.figure ? fromReference : skin, centres, mass: Object.fromEntries(shares.map(([n, share]) => [n, share * longer[n] * even])) as SegmentMass },
  });
  return { body, stretch: names.map((n) => own[n]) };
}
