// The person: a fit, capable adult with short gray hair, seen from the side, about seven and a half heads tall. Every
// shape is original and drawn in the shared rig's rest pose (hip at 0,0, y down, facing right). Limbs end in circles
// centred on their joints, so a knee or an elbow stays closed however far it bends.
import type { ReactNode } from 'react';
import { Defs, Ellipse, G, LinearGradient, Path, Stop } from 'react-native-svg';
import { mix, type Palette } from '../paletteTokens';

type Cloth = { base: string; light: string; shade: string };
export type Tones = Readonly<{ skin: Cloth; top: Cloth; legs: Cloth; hair: Cloth; shoe: Cloth; sole: string; line: string; lip: string; accent: string }>;

const cloth = (base: string, light: string, shade: string, up = 0.14, down = 0.2): Cloth => ({ base, light: mix(base, light, up), shade: mix(base, shade, down) });

/** Colours of the person at this hour: a slate-teal top and charcoal trousers. Skin keeps its warmth after dark. */
export function tonesOf(p: Palette): { near: Tones; far: Tones } {
  const skin = mix(mix(p.rugLine, p.woodShade, 0.34), p.clay, 0.22);
  const top = mix(mix(p.teal, p.metalShade, 0.16), p.metal, 0.04 + 0.22 * p.lamp);
  // The one deep tone that stays the same all day, so the trousers never turn brown at golden hour.
  const deep = p.look === 'clear' && p.lamp <= 0.5 ? p.ink : p.onLit;
  const legs = mix(mix(mix(deep, p.coral, 0.26), p.metalShade, 0.2), p.metal, 0.4 * p.lamp);
  // Natural gray at every hour: cooled a little in the golden light, warmed a little by the lamps.
  const gray = mix(mix(p.metal, p.metalShade, 0.5 - 0.2 * p.lamp), p.shadow, 0.06 * (1 - p.lamp));
  const hair = mix(mix(gray, p.teal, Math.max(0, 0.19 - Math.abs(p.lamp - 0.25) * 0.6)), p.clay, 0.16 * p.lamp);
  const shoe = mix(p.metal, p.wallLight, 0.55 - 0.3 * p.lamp);
  const make = (dim: number): Tones => {
    const d = (c: string) => mix(c, p.shadow, dim);
    return {
      skin: cloth(d(skin), p.sun, p.woodShade, 0.12, 0.3),
      top: cloth(d(top), p.wallLight, p.shadow, 0.13, 0.26),
      legs: cloth(d(legs), p.metal, p.shadow, 0.12, 0.34),
      hair: cloth(d(hair), mix(p.wallLight, p.metal, 0.5 * p.lamp), p.shadow, 0.34, 0.36),
      shoe: cloth(d(shoe), p.wallLight, p.metalShade, 0.3, 0.4),
      sole: d(mix(p.wallLight, p.metal, 0.25 + 0.45 * p.lamp)), line: mix(p.shadow, p.woodShade, 0.3 * (1 - p.lamp)), lip: mix(mix(skin, p.clay, 0.5), p.shadow, 0.32), accent: d(mix(p.clay, p.coral, 0.4)),
    };
  };
  return { near: make(0), far: make(0.24 + 0.06 * p.lamp) };
}

/** Quiet modelling across a limb: a shaded back and a little light along the front. */
function Across({ id, tone, r }: { id: string; tone: Cloth; r: number }) {
  return (
    <Defs>
      <LinearGradient id={id} x1={-r} y1={0} x2={r} y2={0} gradientUnits="userSpaceOnUse">
        <Stop offset="0" stopColor={tone.shade} /><Stop offset="0.36" stopColor={tone.base} /><Stop offset="0.86" stopColor={tone.base} /><Stop offset="1" stopColor={tone.light} />
      </LinearGradient>
    </Defs>
  );
}
/** Fine fold lines in cloth. */
function Folds({ tone, d, w = 0.7 }: { tone: Cloth; d: string; w?: number }) {
  return <Path stroke={mix(tone.shade, tone.base, 0.1)} strokeWidth={w} strokeLinecap="round" fill="none" d={d} />;
}

export type Box = readonly [x: number, y: number, w: number, h: number];
export type Art = {
  box: Box; draw: (t: Tones, id: string) => ReactNode;
  /** The silhouette. The clear look draws it, a little larger and dark, behind each arm, leg and the trunk. */
  shape: string;
};
/** How far the clear look's edge stands out round a shape. */
export const EDGE = 1.1;
export const outlined = (box: Box): Box => [box[0] - EDGE, box[1] - EDGE, box[2] + EDGE * 2, box[3] + EDGE * 2];

export const THIGH: Art = {
  box: [-13, -10, 26, 67],
  shape: 'M-10.6 2 A10.6 10.6 0 0 1 10.6 2 C11.4 15 8.6 33 6.9 47.4 A6.9 6.9 0 0 1 -6.9 48.4 C-7.2 35 -11.2 17 -10.6 2 Z',
  draw: (t, id) => <><Across id={id} tone={t.legs} r={10.6} />
    <Path fill={`url(#${id})`} d="M-10.6 2 A10.6 10.6 0 0 1 10.6 2 C11.4 15 8.6 33 6.9 47.4 A6.9 6.9 0 0 1 -6.9 48.4 C-7.2 35 -11.2 17 -10.6 2 Z" />
    <Folds tone={t.legs} d="M9.4 7 C6.6 9.4 3.6 10.2 0.6 10 M8.6 12.6 C6.8 14 4.8 14.8 2.8 15 M-6 43.4 C-4.2 44.4 -2.2 44.8 -0.6 44.6" />
  </>,
};
export const SHIN: Art = {
  box: [-10, 40, 18, 52],
  shape: 'M-3.5 82 L3.7 82 L4 91 L-3.9 91 Z M-6.9 48 A6.9 6.9 0 0 1 6.9 48 C6.8 58 6 72 4.9 86.6 Q0 88 -4.9 86.6 C-5.4 78 -8.6 68 -8 58.6 C-7.8 54 -7 51 -6.9 48 Z',
  draw: (t, id) => <><Across id={id} tone={t.legs} r={8} />
    <Path fill={mix(t.shoe.shade, t.legs.base, 0.3)} d="M-3.5 82 L3.7 82 L4 91 L-3.9 91 Z" />
    <Path fill={`url(#${id})`} d="M-6.9 48 A6.9 6.9 0 0 1 6.9 48 C6.8 58 6 72 4.9 86.6 Q0 88 -4.9 86.6 C-5.4 78 -8.6 68 -8 58.6 C-7.8 54 -7 51 -6.9 48 Z" />
    <Folds tone={t.legs} d="M-6 50.6 C-4 52 -1.8 52.6 0 52.4 M-4.7 84.6 Q0 86 4.9 84.6 M3.8 78 C2.6 79.4 1 80 -0.4 79.8" />
  </>,
};
export const SHOE: Art = {
  box: [-10, 85, 25, 14],
  shape: 'M-5.4 86.8 C-3 88.2 2 88 4 86.4 C6 88.6 10 91 14 92 A3 3 0 0 1 14 98 L-6 98 C-7.6 97.6 -8.2 96 -7.8 94.4 C-7.9 91.4 -7 88.6 -5.4 86.8 Z',
  draw: (t) => <>
    <Path fill={t.shoe.base} d="M-5.4 86.8 C-3 88.2 2 88 4 86.4 C6 88.6 10 91 14 92 L14 96 L-7.6 96 C-8.2 92.6 -7.4 89 -5.4 86.8 Z" />
    <Path fill={t.shoe.shade} opacity={0.6} d="M-5.4 86.8 C-7.4 89 -8.2 92.6 -7.6 96 L-2.4 95.6 C-4 92.6 -3.8 89.6 -2.6 87.7 C-3.6 87.6 -4.6 87.3 -5.4 86.8 Z" />
    <Path fill={t.accent} d="M-6.9 89 C-7.5 90.4 -7.9 92 -7.8 93.8 L-6.3 93.8 C-6.3 92.2 -5.9 90.8 -5.3 89.6 Z" />
    <Path stroke={t.shoe.shade} strokeWidth={0.75} strokeLinecap="round" fill="none" d="M2.6 89.6 L5 87.9 M4.8 91 L7.2 89.4 M7 92.2 L9.4 90.7 M-1 94.2 C1.6 92.8 3.4 91.8 4.6 90.6" />
    <Path fill={t.sole} d="M-7.8 94.4 C-2 93.8 6 94.6 14 94.8 L14 98 L-6 98 C-7.6 97.6 -8.2 96 -7.8 94.4 Z" />
    <Path stroke={t.legs.base} strokeWidth={0.8} fill="none" d="M-6.4 97.7 L14 97.7" />
  </>,
};
export const TOE: Art = {
  box: [13, 90, 11, 9],
  shape: 'M14 91.9 C18.2 92.4 21.8 93.6 22.5 95.4 Q22.8 97.8 20.4 98 L14 98 A3 3 0 0 1 14 91.9 Z',
  draw: (t) => <>
    <Path fill={t.shoe.base} d="M14 91.9 C18.2 92.4 21.8 93.6 22.4 95.6 L22.2 96.4 L14 96 Z" />
    <Path stroke={t.shoe.shade} strokeWidth={0.7} strokeLinecap="round" fill="none" d="M18.2 93 C17.6 93.8 17.4 94.4 17.4 95" />
    <Path fill={t.sole} d="M14 94.8 C17.4 94.9 20.4 95.2 22.5 95.4 Q22.8 97.8 20.4 98 L14 98 A1.6 1.6 0 0 1 14 94.8 Z" />
    <Path stroke={t.legs.base} strokeWidth={0.8} fill="none" d="M14 97.7 L20.6 97.7" />
  </>,
};

export const PELVIS: Art = {
  box: [-15, -11, 27, 26],
  shape: 'M-9.4 -10 C-12.6 -5 -13.4 2 -11.4 8 C-7.6 13.6 5.4 13.4 9.6 8 C10.8 3 10.4 -4.6 9.4 -10 Z',
  draw: (t, id) => <><Across id={id} tone={t.legs} r={12} />
    <Path fill={`url(#${id})`} d="M-9.4 -10 C-12.6 -5 -13.4 2 -11.4 8 C-7.6 13.6 5.4 13.4 9.6 8 C10.8 3 10.4 -4.6 9.4 -10 Z" /></>,
};
export const TORSO: Art = {
  box: [-13, -60, 26, 66],
  shape: 'M-4.4 -58.8 C-8.6 -57 -11 -50.4 -11.2 -43.4 C-11.3 -34.6 -9.2 -25 -8.8 -16.4 C-8.6 -9.6 -10.8 -3.4 -11.6 2.4 Q-0.6 5 10.2 2.4 C10.6 -3.8 9.2 -10 9.4 -17 C9.6 -24.6 11.8 -30.6 11.4 -38 C11 -46 8 -53.8 4.6 -57.8 Q0.4 -56.2 -4.4 -58.8 Z',
  draw: (t, id) => <><Across id={id} tone={t.top} r={12} />
    <Path fill={`url(#${id})`} d="M-4.4 -58.8 C-8.6 -57 -11 -50.4 -11.2 -43.4 C-11.3 -34.6 -9.2 -25 -8.8 -16.4 C-8.6 -9.6 -10.8 -3.4 -11.6 2.4 Q-0.6 5 10.2 2.4 C10.6 -3.8 9.2 -10 9.4 -17 C9.6 -24.6 11.8 -30.6 11.4 -38 C11 -46 8 -53.8 4.6 -57.8 Q0.4 -56.2 -4.4 -58.8 Z" />
    <Folds tone={t.top} d="M-11.2 0.4 Q-0.6 3 10 0.4 M9 -15 C6.2 -12.6 3 -11.6 0 -11.8 M9 -19.6 C6.8 -18 4.6 -17.2 2.4 -17 M-8.2 -17 C-6 -14.6 -4 -13.4 -2 -13" />
    <Path stroke={t.top.shade} strokeWidth={1} strokeLinecap="round" fill="none" d="M-4 -58.2 Q0.4 -55.4 4.4 -57.2" />
  </>,
};
export const NECK: Art = {
  box: [-8, -68, 15, 15],
  shape: 'M-4.4 -67 L4.2 -63.6 C3.9 -60 4.6 -57.4 5.8 -54.6 L-6.2 -55.4 C-4.8 -58.6 -4.2 -62 -4.4 -67 Z',
  draw: (t) => <>
    <Path fill={t.skin.base} d="M-4.4 -67 L4.2 -63.6 C3.9 -60 4.6 -57.4 5.8 -54.6 L-6.2 -55.4 C-4.8 -58.6 -4.2 -62 -4.4 -67 Z" />
    <Path fill={t.skin.shade} opacity={0.8} d="M-4.4 -64 C-1.6 -60.6 1.6 -59.4 4 -60.2 L4.2 -63.6 L-4.4 -67 Z" />
  </>,
};
export const HEAD: Art = {
  box: [-12, -89, 26, 30],
  shape: 'M1 -84.4 C5.8 -84.6 9.4 -81 9.9 -77.2 C10 -76 9.8 -75.2 9.7 -74.4 C10.2 -72.9 11.8 -71 12.3 -69.7 C12.5 -68.9 11.7 -68.4 10.6 -68.2 C11 -67.4 11 -66.8 10.4 -66 C10.7 -65.4 10.7 -64.8 10 -64 C10.2 -62.6 9.9 -61.2 8.2 -60.7 C5.6 -60.2 2.4 -61.2 -0.6 -63.6 L-5 -67.6 C-9 -74 -6 -84.2 1 -84.4 Z M9 -79.8 C8.8 -84.4 4.4 -87.4 -0.8 -87 C-6.8 -86.6 -10.9 -82 -11 -76 C-11.1 -71.6 -10.6 -68.6 -9.4 -66 C-8.7 -64.4 -8.8 -63.4 -9.6 -62.4 C-7.4 -62 -5.2 -63 -4 -64.8 C-3.3 -66 -3.2 -67.4 -3.2 -68.8 C-3.2 -70.8 -2.7 -72.4 -1.2 -73.4 C0.2 -74.4 1 -75.8 1.7 -77.2 C2.5 -78.6 3.6 -79.2 5.2 -79.2 C6.6 -79.2 7.9 -79.4 9 -79.8 Z',
  draw: (t, id) => <>
    <Defs><LinearGradient id={id} x1={-9} y1={-86} x2={0} y2={-66} gradientUnits="userSpaceOnUse">
      <Stop offset="0" stopColor={t.hair.light} /><Stop offset="0.5" stopColor={t.hair.base} /><Stop offset="1" stopColor={t.hair.shade} />
    </LinearGradient></Defs>
    <Path fill={t.skin.base} d="M1 -84.4 C5.8 -84.6 9.4 -81 9.9 -77.2 C10 -76 9.8 -75.2 9.7 -74.4 C10.2 -72.9 11.8 -71 12.3 -69.7 C12.5 -68.9 11.7 -68.4 10.6 -68.2 C11 -67.4 11 -66.8 10.4 -66 C10.7 -65.4 10.7 -64.8 10 -64 C10.2 -62.6 9.9 -61.2 8.2 -60.7 C5.6 -60.2 2.4 -61.2 -0.6 -63.6 L-5 -67.6 C-9 -74 -6 -84.2 1 -84.4 Z" />
    <Path fill={t.skin.shade} opacity={0.3} d="M-1 -68.4 C1.6 -65.6 4.8 -63.6 8.6 -62.6 C8.8 -61.6 8.6 -60.8 8.2 -60.7 C5.6 -60.2 2.4 -61.2 -0.6 -63.6 L-3.4 -66.2 Z" />
    <Path fill={`url(#${id})`} d="M9 -79.8 C8.8 -84.4 4.4 -87.4 -0.8 -87 C-6.8 -86.6 -10.9 -82 -11 -76 C-11.1 -71.6 -10.6 -68.6 -9.4 -66 C-8.7 -64.4 -8.8 -63.4 -9.6 -62.4 C-7.4 -62 -5.2 -63 -4 -64.8 C-3.3 -66 -3.2 -67.4 -3.2 -68.8 C-3.2 -70.8 -2.7 -72.4 -1.2 -73.4 C0.2 -74.4 1 -75.8 1.7 -77.2 C2.5 -78.6 3.6 -79.2 5.2 -79.2 C6.6 -79.2 7.9 -79.4 9 -79.8 Z" />
    <Path stroke={t.hair.light} strokeWidth={0.55} strokeLinecap="round" fill="none" opacity={0.85} d="M6 -82.6 C2 -85.2 -3.4 -84.8 -6.8 -81.2 M5.2 -81 C1.4 -82.8 -3.2 -82 -6.2 -78.4 C-8 -75.6 -8.4 -71.8 -7.6 -68 M2.6 -79.6 C-0.8 -79.8 -3.6 -77.8 -4.8 -74.4" />
    <Path stroke={t.hair.shade} strokeWidth={0.6} strokeLinecap="round" fill="none" opacity={0.85} d="M7.2 -80.6 C3 -81.8 -2 -80.6 -4.8 -76.8 C-6.2 -74.2 -6.4 -70.4 -5.8 -66.4 M-9.3 -77.8 C-9.9 -73.6 -9 -69.6 -7.6 -66.2 C-7.2 -65 -7.4 -63.8 -8 -63 M0.4 -77.6 C-1.8 -76.4 -3.8 -74 -4.2 -70.4" />
    <Ellipse cx={-1.2} cy={-70.7} rx={1.5} ry={2.5} fill={t.skin.base} />
    <Path stroke={t.skin.shade} strokeWidth={0.6} strokeLinecap="round" fill="none" d="M-0.4 -72.6 C-1.8 -73.2 -2.6 -71.6 -2.2 -70.2 C-2 -69.2 -1.4 -68.6 -0.8 -68.8" />
    <G stroke={t.line} strokeLinecap="round" fill="none">
      <Path stroke={mix(t.hair.shade, t.line, 0.35)} strokeWidth={0.85} d="M5.4 -76.7 Q7.4 -77.7 9.3 -76.9" />
      <Path strokeWidth={0.75} d="M6 -73.9 Q7.4 -74.9 8.7 -74" />
      <Path strokeWidth={0.9} d="M7.8 -74 L7.9 -73.2" />
    </G>
    <Path stroke={t.skin.shade} strokeWidth={0.6} strokeLinecap="round" fill="none" d="M10.2 -68.3 C9.4 -68.3 9.2 -69 9.6 -69.7 M4.8 -73.2 L3.8 -73.5" />
    <Path stroke={t.lip} strokeWidth={0.8} strokeLinecap="round" fill="none" d="M7.6 -66.2 Q9 -65.7 10.3 -66" />
  </>,
};

export const UPPER_ARM: Art = {
  box: [-9, -60, 18, 48],
  shape: 'M-4.8 -44 L4.8 -44 C5.1 -36 4.7 -26 4.2 -18 A4.2 4.2 0 0 1 -4.2 -18 C-4.6 -26 -5.2 -35 -4.8 -44 Z M-6.7 -52 A6.7 6.7 0 0 1 6.7 -52 C7.2 -45 6.8 -38.4 6 -32.4 Q0 -31 -6 -32.8 C-6.6 -38.4 -7.2 -45 -6.7 -52 Z',
  draw: (t, id) => <><Across id={id} tone={t.top} r={7} />
    <Path fill={t.skin.base} d="M-4.8 -44 L4.8 -44 C5.1 -36 4.7 -26 4.2 -18 A4.2 4.2 0 0 1 -4.2 -18 C-4.6 -26 -5.2 -35 -4.8 -44 Z" />
    <Path fill={t.skin.shade} opacity={0.55} d="M-4.9 -34 L4.8 -34 L4.8 -30.6 Q0 -29.4 -4.8 -31 Z" />
    <Path fill={`url(#${id})`} d="M-6.7 -52 A6.7 6.7 0 0 1 6.7 -52 C7.2 -45 6.8 -38.4 6 -32.4 Q0 -31 -6 -32.8 C-6.6 -38.4 -7.2 -45 -6.7 -52 Z" />
    <Folds tone={t.top} d="M-5.8 -34.6 Q0 -32.8 6 -34.2 M-6.4 -46 C-4.6 -43.6 -2.4 -42.6 -0.2 -42.8" />
    <Path stroke={t.top.shade} strokeWidth={0.8} strokeLinecap="round" fill="none" opacity={0.8} d="M-6.6 -51 A6.7 6.7 0 0 1 6.6 -51" />
  </>,
};
export const FOREARM: Art = {
  box: [-6, -24, 13, 40],
  shape: 'M-4.2 -18 A4.2 4.2 0 0 1 4.2 -18 C5.2 -12.4 4 0 2.8 12 A2.8 2.8 0 0 1 -2.8 12 C-3.4 2 -4.9 -8 -4.2 -18 Z',
  draw: (t, id) => <><Across id={id} tone={t.skin} r={4.8} />
    <Path fill={`url(#${id})`} d="M-4.2 -18 A4.2 4.2 0 0 1 4.2 -18 C5.2 -12.4 4 0 2.8 12 A2.8 2.8 0 0 1 -2.8 12 C-3.4 2 -4.9 -8 -4.2 -18 Z" /></>,
};
/** An open hand: fingers together, thumb to the front. */
export const HAND_OPEN: Art = {
  box: [-5, 8, 13, 23],
  shape: 'M-2.8 12 C-3.6 15 -4 18 -3.7 21 C-3.4 24 -2.9 26.4 -1.9 28 C-1.1 29.2 0.9 29.1 1.6 27.8 C2.8 25.6 3.4 23 3.6 20.4 C3.7 17.4 3.4 14.6 2.8 12 A2.8 2.8 0 0 0 -2.8 12 Z M2.6 13.6 C4.8 15 6.4 17.4 6.7 20.6 C6.8 22.4 5.4 22.9 4.7 21.6 C4 20 3.2 18.8 2.4 18 Z',
  draw: (t) => <>
    <Path fill={t.skin.base} d="M-2.8 12 C-3.6 15 -4 18 -3.7 21 C-3.4 24 -2.9 26.4 -1.9 28 C-1.1 29.2 0.9 29.1 1.6 27.8 C2.8 25.6 3.4 23 3.6 20.4 C3.7 17.4 3.4 14.6 2.8 12 A2.8 2.8 0 0 0 -2.8 12 Z" />
    <Path fill={t.skin.base} d="M2.6 13.6 C4.8 15 6.4 17.4 6.7 20.6 C6.8 22.4 5.4 22.9 4.7 21.6 C4 20 3.2 18.8 2.4 18 Z" />
    <Path stroke={t.skin.shade} strokeWidth={0.55} strokeLinecap="round" fill="none" d="M3.2 17.4 C3.8 18.4 4.3 19.6 4.6 21 M-1.7 21.6 L-1.2 27 M0.4 21.4 L0.4 27.6 M2 21 L1.6 26" />
  </>,
};
/** A closed hand, round whatever it holds. */
export const HAND_GRIP: Art = {
  box: [-7, 8, 14, 18],
  shape: 'M-2.8 12 C-4.8 13.8 -5.2 17.4 -4.6 20.6 C-3.8 23.4 -1 24.2 1.6 23.8 C4.4 23.2 5.4 20.6 5 17.6 C4.6 15 3.8 13.2 2.8 12 A2.8 2.8 0 0 0 -2.8 12 Z',
  draw: (t) => <>
    <Path fill={t.skin.base} d="M-2.8 12 C-4.8 13.8 -5.2 17.4 -4.6 20.6 C-3.8 23.4 -1 24.2 1.6 23.8 C4.4 23.2 5.4 20.6 5 17.6 C4.6 15 3.8 13.2 2.8 12 A2.8 2.8 0 0 0 -2.8 12 Z" />
    <Path stroke={t.skin.shade} strokeWidth={0.6} strokeLinecap="round" fill="none" d="M-1.2 17.4 L4.7 16.6 M-1.4 19.6 L5 19.2 M-1.2 21.8 L4.4 21.6" />
    <Path stroke={t.skin.shade} strokeWidth={0.6} strokeLinecap="round" fill="none" d="M1.8 13.6 C-0.2 15 -1.6 17 -1.7 19.4 C-1.7 21 -1.4 22.4 -0.8 23.4" />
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

