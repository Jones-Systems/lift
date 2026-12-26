// Gives the figure a person's build. One stretch per bone moves the joints below that bone and the skin the bone holds, so
// the two cannot come apart. The model file, its skin weights and its muscle map stay as they are.
import { createBody, SEGMENT_MASS, SIDES, type AnatomyHeader, type Body, type SegmentMass } from '../body';
import { add, len, scale, sub, unit, type Vec } from '../math';
import { PARTS, usualFor, type Build, type Part } from './person';

/** Three rows of three, for each bone in the order of `body.names`. A renderer applies it to the skin before the bone's own turn. */
export type Stretch = number[][];
export type Shaped = { body: Body; stretch: Stretch };
/** Times the figure's own, for each part, and `size` for everything else. */
export type Factors = Record<Part | 'size', number>;

/** The figure is 169.8 cm tall with its legs together, and measures like an average man of that height. */
export const FIGURE_HEIGHT = 169.8;
/** Except for its feet: 24.1 cm from heel to toe, where people of its height have 26. */
const FIGURE_FOOT = 24.1;
/** The figure's own lengths in centimetres, so that a person who is a centimetre longer somewhere makes it a centimetre longer there. */
const OWN: Record<Part, number> = { thigh: 41, shin: 38.4, trunk: 47.6, head: 28.7, upper: 27.1, fore: 23.6, hand: 18.3, foot: FIGURE_FOOT, shoulders: 40.6, hips: 33.8 };
/** The top of the head at rest, in metres. */
const CROWN = 1.69;

export function factorsOf({ heightCm, parts }: Build, group: 'men' | 'women' | 'everyone' = 'everyone'): Factors {
  const own = (p: Part): number => p === 'foot' ? FIGURE_FOOT : usualFor(p, FIGURE_HEIGHT, group);
  return { ...Object.fromEntries(PARTS.map((p) => [p, parts[p].usual / own(p) + (parts[p].cm - parts[p].usual) / OWN[p]])), size: heightCm / FIGURE_HEIGHT } as Factors;
}

const SPINE = ['pelvis', 'L5', 'L4', 'L3', 'L2', 'L1', 'thorax', 'neckA', 'neckB', 'head'];
const box = (x: number, y: number, z: number): number[] => [x, 0, 0, 0, y, 0, 0, 0, z];
/** Longer by `far` along `way` and thicker by `wide` across it. */
const along = (way: Vec, far: number, wide: number): number[] => { const u = unit(way); return box(wide, wide, wide).map((one, i) => one + (far - wide) * u[Math.floor(i / 3)] * u[i % 3]); };
const by = (m: readonly number[], v: Vec): Vec => [0, 3, 6].map((r) => m[r] * v[0] + m[r + 1] * v[1] + m[r + 2] * v[2]) as Vec;

export function shapeBody(header: AnatomyHeader, f: Factors): Shaped {
  const names = header.joints.map((j) => j.n), joint = Object.fromEntries(header.joints.map((j) => [j.n, j.c as Vec])), parent = Object.fromEntries(header.joints.map((j) => [j.n, names[j.p]])), mark = header.landmarks as Record<string, Vec>;
  const { size } = f, way = (a: string, b: string): Vec => sub(joint[b], joint[a]);
  // Ankle, shin, thigh, trunk and head have to add up to the person's height, whatever each of them was read as.
  const low = joint.footL[1] * size, parts = [len(way('tibL', 'footL')) * f.shin, len(way('femL', 'tibL')) * f.thigh, (joint.neckA[1] - joint.pelvis[1]) * f.trunk, (CROWN - joint.neckA[1]) * f.head], fits = (FIGURE_HEIGHT / 100 * size - low) / parts.reduce((a, b) => a + b, 0);
  const [thigh, shin, trunk, head] = [f.thigh, f.shin, f.trunk, f.head].map((x) => x * fits), { upper, fore, hand, foot, shoulders, hips } = f;
  const own: Record<string, number[]> = Object.fromEntries(names.map((n) => [n, box(hand, hand, hand)])), half = (a: string, b: string): number[] => own[a].map((x, i) => (x + own[b][i]) / 2);
  own.pelvis = box(hips, trunk, size); own.thorax = box(shoulders, trunk, size); own.neckA = own.neckB = box(size, head, size); own.head = box(head, head, head);
  for (const n of ['L5', 'L4', 'L3', 'L2', 'L1']) own[n] = box((shoulders + hips) / 2, trunk, size);
  for (const S of SIDES) {
    own['clav' + S] = own['scap' + S] = box(shoulders, size, size);
    own['hum' + S] = along(way('hum' + S, 'ulna' + S), upper, size); own['ulna' + S] = own['rad' + S] = along(way('ulna' + S, 'hand' + S), fore, size);
    own['fem' + S] = along(way('fem' + S, 'tib' + S), thigh, size); own['tib' + S] = along(way('tib' + S, 'foot' + S), shin, size);
    // A foot grows along the floor, from heel to second toe, and keeps its height.
    own['foot' + S] = own['toe' + S] = along([mark['mt2' + S][0] - mark['heel' + S][0], 0, mark['mt2' + S][2] - mark['heel' + S][2]], foot, size);
    // The helpers that carry the skin over a joint take half from each side of it.
    for (const [n, a, b] of [['pat', 'fem' + S, 'tib' + S], ['kneeH', 'fem' + S, 'tib' + S], ['hipH', 'pelvis', 'fem' + S], ['shoH', 'scap' + S, 'hum' + S], ['elbH', 'hum' + S, 'ulna' + S]]) own[n + S] = half(a, b);
  }
  const at: Record<string, Vec> = {}, move = (bone: string, p: Vec): Vec => add(at[bone], by(own[bone], sub(p, joint[bone])));
  for (const n of names) at[n] = parent[n] ? move(parent[n], joint[n]) : scale(joint[n], size);
  const isAxis = (n: string): boolean => /Ax[LR]$/.test(n), marks = Object.fromEntries(Object.entries(mark).map(([n, p]) => [n, isAxis(n) ? p : move((n.startsWith('ulna') ? 'rad' : 'foot') + n.slice(-1), p)]));
  // Longer legs lift the whole body, so that the soles are back on the floor.
  const lift = mark.heelL[1] - marks.heelL[1], up = (p: Vec): Vec => [p[0], p[1] + lift, p[2]];
  const skin = (y: number, z: number): [number, number] => { const p = move(SPINE.filter((n) => joint[n][1] <= y).pop() ?? 'pelvis', [0, y, z]); return [p[1] + lift, p[2]]; };
  // A longer part holds more of the body's mass. The shares are a man's for everyone until the female body is made: a woman's
  // thighs and shins hold about half a per cent more of her than his do, and her arms and trunk less (de Leva 1996).
  const longer: SegmentMass = { head, trunk, upperArm: upper, forearm: fore, hand, thigh, shank: shin, foot }, parts2 = Object.entries(SEGMENT_MASS) as [keyof SegmentMass, number][], paired = (n: string): number => n === 'head' || n === 'trunk' ? 1 : 2;
  const all = (k: (n: keyof SegmentMass) => number): number => parts2.reduce((sum, [n, share]) => sum + share * k(n) * paired(n), 0), even = all(() => 1) / all((n) => longer[n]);
  const body = createBody({
    ...header, joints: header.joints.map((j) => ({ ...j, c: up(at[j.n]) })), outline: header.outline.map(([y, front, back]) => [skin(y, 0)[0], skin(y, front)[1], skin(y, back)[1]]),
    landmarks: Object.fromEntries(Object.entries(marks).map(([n, p]) => [n, isAxis(n) ? p : up(p)])),
    grown: { size, trunk, upper, fore, hand, thigh, shin, skin, mass: Object.fromEntries(parts2.map(([n, share]) => [n, share * longer[n] * even])) as SegmentMass },
  });
  return { body, stretch: names.map((n) => own[n]) };
}
