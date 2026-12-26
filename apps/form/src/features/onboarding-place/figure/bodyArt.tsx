// The person: a fit, capable adult with silver hair, seen from the side. Every shape is original and drawn in the shared
// rig's rest pose (hip at 0,0, y down, facing right). Limbs end in full circles centred on their joints, so a knee
// or an elbow stays closed and round however far it bends.
import type { ReactNode } from 'react';
import { Circle, Defs, Ellipse, LinearGradient, Path, Stop } from 'react-native-svg';
import { mix, type Palette } from '../paletteTokens';

type Cloth = { base: string; light: string; shade: string };
export type Tones = Readonly<{ skin: Cloth; top: Cloth; legs: Cloth; hair: Cloth; shoe: Cloth; sole: string; face: string; cheek: string; smile: string; edge: string }>;

const cloth = (base: string, light: string, shade: string, up = 0.18, down = 0.2): Cloth => ({ base, light: mix(base, light, up), shade: mix(base, shade, down) });

/** Colours of the person at this hour. Skin keeps a warm lamp-lit tone after dark. */
export function tonesOf(p: Palette): { near: Tones; far: Tones } {
  const skin = mix(mix(mix(p.rugLine, p.woodShade, 0.3), p.clay, 0.24), p.marigold, 0.14 * p.lamp);
  const legs = mix(p.teal, p.shadow, 0.34 - 0.3 * Math.min(1, p.lamp * 2.2));
  // Silver, a touch cooler and deeper than a sunlit wall, so it never melts into one.
  const hair = mix(mix(p.metal, p.sun, 0.16 + 0.32 * p.lamp), p.teal, 0.06 + 0.45 * p.lamp * (1 - p.lamp));
  const shoe = mix(p.metal, p.sun, 0.62 - 0.2 * p.lamp);
  const make = (dim: number): Tones => {
    const d = (c: string) => mix(c, p.shadow, dim);
    const skinTone = d(skin);
    return {
      skin: cloth(skinTone, p.sun, p.clay, 0.16, 0.42),
      top: cloth(d(p.coral), p.marigold, p.shadow, 0.3, 0.16),
      legs: cloth(d(legs), p.lake, p.shadow, 0.2, 0.26),
      hair: cloth(d(hair), p.sun, p.metalShade, 0.4, 0.42),
      shoe: cloth(d(shoe), p.sun, p.metalShade, 0.4, 0.35),
      sole: d(p.marigold), face: mix(p.shadow, p.woodShade, 0.35 * (1 - p.lamp)), cheek: p.coral, smile: mix(mix(p.shadow, p.clay, 0.62), p.coral, 0.3),
      edge: mix(d(p.coral), p.shadow, 0.3),
    };
  };
  return { near: make(0), far: make(0.2 + 0.08 * p.lamp) };
}

/** A gradient across a limb: soft shade at the back, light along the front. */
function Across({ id, tone, r, y = 0 }: { id: string; tone: Cloth; r: number; y?: number }) {
  return (
    <Defs>
      <LinearGradient id={id} x1={-r} y1={y} x2={r} y2={y} gradientUnits="userSpaceOnUse">
        <Stop offset="0" stopColor={tone.shade} /><Stop offset="0.42" stopColor={tone.base} /><Stop offset="0.8" stopColor={tone.base} /><Stop offset="1" stopColor={tone.light} />
      </LinearGradient>
    </Defs>
  );
}

export type Box = readonly [x: number, y: number, w: number, h: number];
export type Art = {
  box: Box; draw: (t: Tones, id: string) => ReactNode;
  /** The silhouette. The clear look draws it, a little larger and dark, behind each arm, leg and the trunk. */
  shape: string;
};
/** How far the clear look's edge stands out round a shape. */
export const EDGE = 1.5;
export const outlined = (box: Box): Box => [box[0] - EDGE, box[1] - EDGE, box[2] + EDGE * 2, box[3] + EDGE * 2];

export const THIGH: Art = {
  box: [-15, -11, 30, 69],
  shape: 'M-12.4 2 A12.4 12.4 0 0 1 12.4 2 C13.6 18 10.6 34 8.3 48 A8.3 8.3 0 0 1 -8.3 48 C-9.2 34 -13 18 -12.4 2 Z',
  draw: (t, id) => <><Across id={id} tone={t.legs} r={12.5} />
    <Path fill={`url(#${id})`} d="M-12.4 2 A12.4 12.4 0 0 1 12.4 2 C13.6 18 10.6 34 8.3 48 A8.3 8.3 0 0 1 -8.3 48 C-9.2 34 -13 18 -12.4 2 Z" />
  </>,
};
export const SHIN: Art = {
  box: [-13, 38, 26, 59],
  shape: 'M-4 82 L4 82 L4.4 94 L-4.6 94 Z M-8.3 48 A8.3 8.3 0 0 1 8.3 48 C8.8 61 7.2 74 6.7 85 Q0.4 88.6 -6.7 85.4 C-8.4 75 -11.2 62 -8.3 48 Z',
  draw: (t, id) => <><Across id={id} tone={t.legs} r={8.4} />
    <Path fill={t.skin.shade} d="M-4 82 L4 82 L4.4 94 L-4.6 94 Z" />
    <Path fill={`url(#${id})`} d="M-8.3 48 A8.3 8.3 0 0 1 8.3 48 C8.8 61 7.2 74 6.7 85 Q0.4 88.6 -6.7 85.4 C-8.4 75 -11.2 62 -8.3 48 Z" />
    <Path stroke={t.legs.shade} strokeWidth={1.1} strokeLinecap="round" fill="none" opacity={0.7} d="M-6.3 82 Q0.2 85 6.4 81.6" />
  </>,
};
export const SHOE: Art = {
  box: [-11, 83, 30, 17],
  shape: 'M-6 86.4 C-3 84.8 3.4 84.8 5.8 86.6 C7.4 89.6 11 91 14.4 91.4 A3.6 3.6 0 0 1 14.4 98 L-7 98 C-9.4 96.6 -9.2 91 -6 86.4 Z',
  draw: (t) => <>
    <Path fill={t.shoe.base} d="M-6 86.4 C-3 84.8 3.4 84.8 5.8 86.6 C7.4 89.6 11 91 14.4 91.4 A3.6 3.6 0 0 1 14.4 98 L-7 98 C-9.4 96.6 -9.2 91 -6 86.4 Z" />
    <Path fill={t.shoe.shade} opacity={0.75} d="M-6 86.4 C-9.2 91 -9.4 96.6 -7 98 L-3 98 C-4.8 94 -4.6 90 -2.8 85.5 Z" />
    <Path stroke={t.shoe.shade} strokeWidth={1.1} strokeLinecap="round" fill="none" d="M4.6 90 L7.4 88.2 M7.8 91.6 L10.2 89.8" />
    <Path fill={t.sole} d="M-8.4 95 L14.4 95 A1.5 1.5 0 0 1 14.4 98 L-7 98 C-8 97.6 -8.5 96.4 -8.4 95 Z" />
  </>,
};
export const TOE: Art = {
  box: [9, 88, 18, 12],
  shape: 'M14 91.2 C19.6 91.2 25 93.2 24.8 96.4 Q24.6 98 22.6 98 L14 98 A3.4 3.4 0 0 1 14 91.2 Z',
  draw: (t) => <>
    <Path fill={t.shoe.base} d="M14 91.2 C19.6 91.2 25 93.2 24.8 96.4 Q24.6 98 22.6 98 L14 98 A3.4 3.4 0 0 1 14 91.2 Z" />
    <Path fill={t.sole} d="M14 95 L24.4 95 Q25.2 98 22.6 98 L14 98 A1.5 1.5 0 0 1 14 95 Z" />
  </>,
};

export const PELVIS: Art = {
  box: [-17, -13, 33, 30],
  shape: 'M-11.4 -10 C-15.6 -4 -15.4 6 -10.6 11.4 C-5 15.4 5.6 15 9.8 10 C13.4 5 13 -4 11.8 -10 Z',
  draw: (t, id) => <><Across id={id} tone={t.legs} r={13.5} />
    <Path fill={`url(#${id})`} d="M-11.4 -10 C-15.6 -4 -15.4 6 -10.6 11.4 C-5 15.4 5.6 15 9.8 10 C13.4 5 13 -4 11.8 -10 Z" /></>,
};
export const TORSO: Art = {
  box: [-17, -65, 34, 75],
  shape: 'M-4.6 -60.6 C-10.4 -58.8 -13 -50 -13 -42 C-13 -31 -10.8 -24 -11.4 -14 C-11.9 -7 -13.8 -2 -13.4 3.4 Q-0.4 9.6 12.8 3.6 C13.6 -4 14.2 -12 13.8 -20 C13.4 -29 14 -37 12 -45.6 C10.4 -53.4 7.2 -58.8 3.8 -60.6 Q-0.4 -58.4 -4.6 -60.6 Z',
  draw: (t, id) => <><Across id={id} tone={t.top} r={14} />
    <Path fill={`url(#${id})`} d="M-4.6 -60.6 C-10.4 -58.8 -13 -50 -13 -42 C-13 -31 -10.8 -24 -11.4 -14 C-11.9 -7 -13.8 -2 -13.4 3.4 Q-0.4 9.6 12.8 3.6 C13.6 -4 14.2 -12 13.8 -20 C13.4 -29 14 -37 12 -45.6 C10.4 -53.4 7.2 -58.8 3.8 -60.6 Q-0.4 -58.4 -4.6 -60.6 Z" />
    <Path stroke={t.edge} strokeWidth={1.1} strokeLinecap="round" fill="none" opacity={0.4} d="M-12 0.4 Q-0.4 5.8 12 0.6" />
    <Path stroke={t.top.light} strokeWidth={1.8} strokeLinecap="round" fill="none" opacity={0.8} d="M-4.4 -59.8 Q-0.4 -57.4 3.8 -59.6" />
  </>,
};
export const NECK: Art = {
  box: [-8, -70, 17, 22],
  shape: 'M-5 -67 L5.4 -65 C5 -60 5.4 -56 6.8 -51 L-7 -51 C-5.2 -56 -4.8 -61 -5 -67 Z',
  draw: (t) => <>
    <Path fill={t.skin.base} d="M-5 -67 L5.4 -65 C5 -60 5.4 -56 6.8 -51 L-7 -51 C-5.2 -56 -4.8 -61 -5 -67 Z" />
    <Path fill={t.skin.shade} opacity={0.75} d="M-4.9 -62 Q1.4 -56.6 5.3 -59.4 L5.4 -66 L-5 -67 Z" />
  </>,
};
export const HEAD: Art = {
  box: [-20, -93, 37, 36],
  shape: 'M-9.6 -75 C-15 -76.4 -18 -72.4 -17.4 -68.4 C-16.8 -64.6 -12.6 -62.8 -9 -65 Z M0.4 -86 C6.8 -86.8 11 -83.2 11.6 -78.6 C11.8 -77.2 11.6 -76.4 12.2 -75.2 C12.9 -73.8 14.7 -72 14.7 -71.2 C14.7 -70.4 13.8 -70 12.8 -69.9 C13.3 -69 13.2 -68.2 12.5 -67.7 C12.9 -66.7 12.7 -65.9 12.2 -65.4 C12.6 -62.6 11 -60.6 7.8 -60.2 C4 -59.8 -0.4 -61 -3.4 -64 L-8 -70 C-9 -78 -5.6 -85.4 0.4 -86 Z M10.9 -81.6 C9.2 -88.2 2.6 -90.6 -3.2 -89.2 C-10 -87.6 -13.6 -82 -12.8 -75.4 C-12.3 -71.4 -10.6 -67.4 -7.8 -65.2 C-5.6 -64.2 -4 -66 -4.2 -68.6 C-4.4 -71.6 -4 -74 -2.2 -75.6 C0.4 -77.6 2.6 -78.2 4 -80.6 C6.4 -80 9.2 -80.2 10.9 -81.6 Z',
  draw: (t, id) => <>
    <Defs><LinearGradient id={id} x1={-12} y1={-90} x2={4} y2={-62} gradientUnits="userSpaceOnUse">
      <Stop offset="0" stopColor={t.hair.light} /><Stop offset="0.5" stopColor={t.hair.base} /><Stop offset="1" stopColor={t.hair.shade} />
    </LinearGradient></Defs>
    {/* Silver hair swept back into a low, neat knot. */}
    <Path fill={t.hair.base} d="M-9.6 -75 C-15 -76.4 -18 -72.4 -17.4 -68.4 C-16.8 -64.6 -12.6 -62.8 -9 -65 Z" />
    <Path stroke={t.hair.shade} strokeWidth={0.9} strokeLinecap="round" fill="none" d="M-15.8 -71.6 Q-12.6 -73.8 -9.8 -71.6 M-16 -68 Q-12.8 -70.4 -9.4 -68.2" />
    <Path fill={t.skin.base} d="M0.4 -86 C6.8 -86.8 11 -83.2 11.6 -78.6 C11.8 -77.2 11.6 -76.4 12.2 -75.2 C12.9 -73.8 14.7 -72 14.7 -71.2 C14.7 -70.4 13.8 -70 12.8 -69.9 C13.3 -69 13.2 -68.2 12.5 -67.7 C12.9 -66.7 12.7 -65.9 12.2 -65.4 C12.6 -62.6 11 -60.6 7.8 -60.2 C4 -59.8 -0.4 -61 -3.4 -64 L-8 -70 C-9 -78 -5.6 -85.4 0.4 -86 Z" />
    <Ellipse cx={5.4} cy={-69.4} rx={3.2} ry={2.5} fill={t.cheek} opacity={0.2} />
    <Path fill={`url(#${id})`} d="M10.9 -81.6 C9.2 -88.2 2.6 -90.6 -3.2 -89.2 C-10 -87.6 -13.6 -82 -12.8 -75.4 C-12.3 -71.4 -10.6 -67.4 -7.8 -65.2 C-5.6 -64.2 -4 -66 -4.2 -68.6 C-4.4 -71.6 -4 -74 -2.2 -75.6 C0.4 -77.6 2.6 -78.2 4 -80.6 C6.4 -80 9.2 -80.2 10.9 -81.6 Z" />
    <Path stroke={t.hair.light} strokeWidth={1} strokeLinecap="round" fill="none" opacity={0.85} d="M6.4 -85 C1.4 -87.6 -5 -86.6 -8.8 -82 M4 -82.6 C-2 -83 -7.6 -79.4 -9.6 -72.6" />
    <Path stroke={t.hair.shade} strokeWidth={0.8} strokeLinecap="round" fill="none" opacity={0.8} d="M1.6 -80.4 C-3.4 -79.4 -7 -75.6 -8 -70" />
    <Ellipse cx={-1.4} cy={-71.4} rx={2.2} ry={3.1} fill={t.skin.base} />
    <Path stroke={t.skin.shade} strokeWidth={0.95} strokeLinecap="round" fill="none" d="M-0.6 -73.4 Q-2.8 -73.2 -2.3 -70.8 Q-1.8 -69.6 -0.9 -69.8" />
    <Circle cx={-1.1} cy={-67.7} r={0.85} fill={t.sole} />
    <Path stroke={t.hair.shade} strokeWidth={1.2} strokeLinecap="round" fill="none" d="M6.2 -78.6 Q8.6 -80 10.9 -78.8" />
    <Ellipse cx={8.8} cy={-74.7} rx={0.95} ry={1.35} fill={t.face} />
    <Path stroke={t.face} strokeWidth={0.8} strokeLinecap="round" fill="none" d="M6.9 -75.4 Q8.6 -76.9 10.6 -75.6" />
    <Path stroke={t.skin.shade} strokeWidth={0.7} strokeLinecap="round" fill="none" opacity={0.9} d="M5.6 -74.4 L4.2 -74.8 M5.6 -73.2 L4.4 -72.8" />
    <Path stroke={t.smile} strokeWidth={1.15} strokeLinecap="round" fill="none" d="M7.4 -66.9 Q9.8 -65.2 12.4 -67.3" />
  </>,
};

export const UPPER_ARM: Art = {
  box: [-11, -64, 22, 54],
  shape: 'M-6 -46 L6 -46 C6.2 -34 6 -26 5.2 -18 A5.2 5.2 0 0 1 -5.2 -18 C-6 -26 -6.4 -34 -6 -46 Z M-7.8 -52 A7.8 7.8 0 0 1 7.8 -52 C8.8 -46 8.4 -40 7.8 -34.6 Q0 -31.6 -7.8 -34.8 C-8.4 -40 -8.8 -46 -7.8 -52 Z',
  draw: (t, id) => <><Across id={id} tone={t.top} r={8.2} />
    <Path fill={t.skin.base} d="M-6 -46 L6 -46 C6.2 -34 6 -26 5.2 -18 A5.2 5.2 0 0 1 -5.2 -18 C-6 -26 -6.4 -34 -6 -46 Z" />
    <Path fill={t.skin.shade} opacity={0.7} d="M-6 -36 L6.1 -36 L6 -31.6 Q0 -29.8 -6 -32 Z" />
    <Path fill={`url(#${id})`} stroke={t.edge} strokeWidth={0.9} strokeOpacity={0.32} d="M-7.8 -52 A7.8 7.8 0 0 1 7.8 -52 C8.8 -46 8.4 -40 7.8 -34.6 Q0 -31.6 -7.8 -34.8 C-8.4 -40 -8.8 -46 -7.8 -52 Z" />
  </>,
};
export const FOREARM: Art = {
  box: [-8, -25, 16, 44],
  shape: 'M-5.2 -18 A5.2 5.2 0 0 1 5.2 -18 C6.2 -10 4.6 2 3.9 12 A3.9 3.9 0 0 1 -3.9 12 C-4.4 2 -5.8 -8 -5.2 -18 Z',
  draw: (t, id) => <><Across id={id} tone={t.skin} r={5.6} />
    <Path fill={`url(#${id})`} d="M-5.2 -18 A5.2 5.2 0 0 1 5.2 -18 C6.2 -10 4.6 2 3.9 12 A3.9 3.9 0 0 1 -3.9 12 C-4.4 2 -5.8 -8 -5.2 -18 Z" /></>,
};
/** An open hand: fingers together, thumb to the front. */
export const HAND_OPEN: Art = {
  box: [-8, 6, 17, 22],
  shape: 'M-3.8 11 C-5.4 15.4 -5 20.6 -3 24.4 C-1.6 26.6 2.2 26.2 3 23.6 C4.2 20.6 4.6 15.4 3.8 11 A3.8 3.8 0 0 0 -3.8 11 Z M3.6 12.9 Q7.6 15.6 7.5 19.2 A1.5 1.5 0 0 1 4.5 19.2 Q4.4 17 2.4 15.8 Z',
  draw: (t) => <>
    <Path fill={t.skin.base} d="M-3.8 11 C-5.4 15.4 -5 20.6 -3 24.4 C-1.6 26.6 2.2 26.2 3 23.6 C4.2 20.6 4.6 15.4 3.8 11 A3.8 3.8 0 0 0 -3.8 11 Z" />
    <Path stroke={t.skin.base} strokeWidth={3.1} strokeLinecap="round" fill="none" d="M3 14.4 Q6 16 6 19.2" />
    <Path stroke={t.skin.shade} strokeWidth={0.9} strokeLinecap="round" fill="none" d="M3.6 16.8 Q4.4 18 4.3 19.6 M-0.4 20.8 L-0.6 24.2" />
  </>,
};
/** A closed hand, round whatever it holds. */
export const HAND_GRIP: Art = {
  box: [-9, 6, 18, 21],
  shape: 'M-3.9 11 C-6.6 14 -7 19.4 -4.6 22.6 C-2 25.4 3 25.4 5 22.4 C7 19.2 6.4 14.4 3.9 11 A3.9 3.9 0 0 0 -3.9 11 Z',
  draw: (t) => <>
    <Path fill={t.skin.base} d="M-3.9 11 C-6.6 14 -7 19.4 -4.6 22.6 C-2 25.4 3 25.4 5 22.4 C7 19.2 6.4 14.4 3.9 11 A3.9 3.9 0 0 0 -3.9 11 Z" />
    <Path stroke={t.skin.shade} strokeWidth={1} strokeLinecap="round" fill="none" d="M-2.6 18 Q0.8 16.4 4.8 18.2 M-3 21 Q0.8 19.8 4.6 21.2" />
    <Path stroke={t.skin.light} strokeWidth={2.4} strokeLinecap="round" fill="none" opacity={0.8} d="M-3 14.8 Q0 13.6 3 15.4" />
  </>,
};

/** Rig card index (or extra row) of every body piece, back to front. */
export type BodyPiece = Readonly<{ key: string; row: number; art: Art; side: 'near' | 'far' }>;
export const FAR_LEG: readonly BodyPiece[] = [
  { key: 'shinF', row: 13, art: SHIN, side: 'far' }, { key: 'toeF', row: 16, art: TOE, side: 'far' }, { key: 'shoeF', row: 14, art: SHOE, side: 'far' }, { key: 'thighF', row: 12, art: THIGH, side: 'far' },
];
export const NEAR_LEG: readonly BodyPiece[] = [
  { key: 'pelvis', row: 0, art: PELVIS, side: 'near' }, { key: 'shinN', row: 10, art: SHIN, side: 'near' }, { key: 'toeN', row: 15, art: TOE, side: 'near' },
  { key: 'shoeN', row: 11, art: SHOE, side: 'near' }, { key: 'thighN', row: 9, art: THIGH, side: 'near' },
];
export const TRUNK: readonly BodyPiece[] = [
  { key: 'neck', row: 2, art: NECK, side: 'near' }, { key: 'torso', row: 1, art: TORSO, side: 'near' }, { key: 'head', row: 2, art: HEAD, side: 'near' },
];
export const farArm = (grip: boolean): readonly BodyPiece[] => [
  { key: 'upperF', row: 6, art: UPPER_ARM, side: 'far' }, { key: 'foreF', row: 7, art: FOREARM, side: 'far' }, { key: `handF${grip}`, row: 8, art: grip ? HAND_GRIP : HAND_OPEN, side: 'far' },
];
export const nearArm: readonly BodyPiece[] = [
  { key: 'foreN', row: 4, art: FOREARM, side: 'near' }, { key: 'upperN', row: 3, art: UPPER_ARM, side: 'near' },
];
export const nearHand = (grip: boolean): BodyPiece => ({ key: `handN${grip}`, row: 5, art: grip ? HAND_GRIP : HAND_OPEN, side: 'near' });

