// Drawings of the things that arrive. Each is drawn around its own foot: (0, 0) is where it touches the floor, the
// shelf or the hook it hangs from.
import type { ReactNode } from 'react';
import { Circle, Defs, Ellipse, G, LinearGradient, Path, RadialGradient, Rect, Stop } from 'react-native-svg';
import type { GearId, InjuryArea } from '../model';
import { mix, type Palette } from '../paletteTokens';
import { edge, soft } from './roomsKit';
import type { Box } from './stage';

export type Art = Readonly<{ box: Box; draw: (p: Palette, id: string) => ReactNode }>;
const b = (x: number, y: number, w: number, h: number): Box => ({ x, y, w, h });
const light = (p: Palette, c: string, k = 0.4) => mix(c, p.wallLight, k);
const dark = (p: Palette, c: string, k = 0.25) => mix(c, p.shadow, k);
const iron = (p: Palette) => mix(mix(p.metalShade, p.shadow, 0.45), p.metal, 0.75 * p.lamp);

/* ---------------- equipment ---------------- */

function chair(p: Palette) {
  const e = edge(p, 1.6);
  const back = mix(p.wood, p.woodShade, 0.55);
  return (
    <>
      <Path d="M-9 -46 L-11 -8 M22 -46 L24 -8" stroke={back} strokeWidth={4.6} strokeLinecap="round" />
      <Path d="M-14 -90 C-4 -96 16 -96 27 -90 L25 -76 C16 -81 -3 -81 -12 -76 Z" fill={p.wood} {...e} />
      <Path d="M-11 -92 L-9 -46 M24 -92 L22 -46" stroke={p.wood} strokeWidth={5} strokeLinecap="round" />
      <Path d="M0 -78 L1 -50 M12.5 -78 L12 -50" stroke={back} strokeWidth={3.6} strokeLinecap="round" />
      <Path d="M-22 -40 V-1 M14 -40 V-1" stroke={p.wood} strokeWidth={5.4} strokeLinecap="round" />
      <Path d="M-21 -20 H13" stroke={back} strokeWidth={3} />
      <Path d="M-25 -43 L-12 -53 H24 a3 3 0 0 1 2.5 4 L18 -38 a4 4 0 0 1 -3 2 H-23 a3.5 3.5 0 0 1 -2 -7 Z" fill={p.wood} {...e} />
      <Path d="M-23 -46 L-11 -56 C2 -59 16 -58 24 -55 C27 -53 26 -51 24 -49 L16 -43 C4 -40 -12 -40 -22 -42 C-25 -43 -25 -45 -23 -46 Z" fill={p.coral} {...e} />
      <Path d="M-14 -50 C-6 -54 6 -55 16 -54" stroke={light(p, p.coral)} strokeWidth={2.2} strokeLinecap="round" fill="none" />
    </>
  );
}

function chairSide(p: Palette) {
  const e = edge(p, 1.6);
  const back = mix(p.wood, p.woodShade, 0.55);
  return (
    <>
      <Path d="M-15 -44 L-18 -1" stroke={p.wood} strokeWidth={5.4} strokeLinecap="round" />
      <Path d="M-16 -46 L-22 -92" stroke={p.wood} strokeWidth={5.4} strokeLinecap="round" />
      <Path d="M16 -44 L17 -1" stroke={p.wood} strokeWidth={5.4} strokeLinecap="round" />
      <Path d="M-17 -20 H16" stroke={back} strokeWidth={3} />
      <Path d="M-25 -95 C-22 -97 -18 -96 -18 -93 L-16 -77 C-17 -75 -21 -75 -22 -77 Z" fill={p.wood} {...e} />
      <Rect x={-20} y={-46} width={42} height={7} rx={3} fill={p.wood} {...e} />
      <Path d="M-18 -46 C-20 -50 -17 -53 -13 -53 H16 C21 -53 23 -49 21 -46 Z" fill={p.coral} {...e} />
      <Path d="M-11 -50.5 H10" stroke={light(p, p.coral)} strokeWidth={2} strokeLinecap="round" />
    </>
  );
}
export const CHAIR_SIDE: Art = { box: b(-28, -99, 54, 102), draw: chairSide };

function bench(p: Palette) {
  const e = edge(p, 1.6);
  const leg = iron(p);
  return (
    <>
      <Path d="M-38 -36 L-46 -1 M-38 -36 L-28 -1 M40 -36 L32 -1 M40 -36 L50 -1" stroke={leg} strokeWidth={5} strokeLinecap="round" />
      <Path d="M-42 -16 H44" stroke={leg} strokeWidth={4} />
      <Path d="M-52 -1 H-24 M28 -1 H56" stroke={leg} strokeWidth={4} strokeLinecap="round" />
      <Rect x={-61} y={-47} width={122} height={14} rx={7} fill={dark(p, p.teal)} {...e} />
      <Path d="M-55 -52 H56 a6 6 0 0 1 4 10.5 C40 -39 -38 -39 -59 -41.5 A6 6 0 0 1 -55 -52 Z" fill={p.teal} {...e} />
      <Path d="M-50 -48.5 H18" stroke={light(p, p.teal, 0.45)} strokeWidth={2.4} strokeLinecap="round" />
      <Path d="M22 -51.5 V-40.5" stroke={dark(p, p.teal, 0.3)} strokeWidth={1.4} />
    </>
  );
}

function bands(p: Palette) {
  const loop = (w: number, h: number, x: number, c: string) => {
    const d = `M${x} 3 C${x - w} 14 ${x - w} ${h - 26} ${x - w * 0.8} ${h - 10} C${x - w * 0.5} ${h} ${x + w * 0.5} ${h} ${x + w * 0.8} ${h - 10} C${x + w} ${h - 26} ${x + w} 14 ${x} 3 Z`;
    return <G key={c}><Path d={d} fill="none" stroke={dark(p, c, 0.22)} strokeWidth={6.4} strokeLinejoin="round" /><Path d={d} fill="none" stroke={c} strokeWidth={4.4} strokeLinejoin="round" /></G>;
  };
  return (
    <>
      {loop(10.5, 116, 0, p.teal)}{loop(8.5, 98, 1, p.marigold)}{loop(6, 80, -1, p.coral)}
      <Path d="M-5 -6 h10 a2 2 0 0 1 2 2 v5 a7 7 0 0 1 -14 0 v-5 a2 2 0 0 1 2 -2 Z" fill={p.trim} {...edge(p, 1.3)} />
      <Circle cx={0} cy={0} r={2.2} fill={light(p, p.trim, 0.6)} />
    </>
  );
}

function dumbbell(p: Palette, c: string, at: string) {
  const e = edge(p, 1.4);
  const head = (x: number, right: boolean) => (
    <>
      <Rect x={right ? x + 9 : x - 17} y={-9.5} width={8} height={19} rx={3.4} fill={dark(p, c, 0.3)} {...e} />
      <Rect x={right ? x : x - 11} y={-13.5} width={11} height={27} rx={4.4} fill={c} {...e} />
      <Path d={`M${right ? x + 3.4 : x - 7.6} -8.5 v8`} stroke={light(p, c, 0.55)} strokeWidth={2.6} strokeLinecap="round" />
    </>
  );
  return (
    <G transform={at}>
      <Rect x={-14} y={-3.8} width={28} height={7.6} rx={3} fill={mix(p.metalShade, p.shadow, 0.3)} {...e} />
      <Path d="M-8 -1.6 H8" stroke={p.metal} strokeWidth={1.8} strokeLinecap="round" />
      {head(-11, false)}{head(11, true)}
    </G>
  );
}
const dumbbells = (p: Palette) => <>{dumbbell(p, p.marigold, 'translate(8 -26) rotate(-14)')}{dumbbell(p, p.teal, 'translate(-6 -13.5)')}</>;

function kettlebell(p: Palette, id: string) {
  const e = edge(p, 1.6);
  const c = p.coral;
  const grip = 'M-10 -28 C-15 -36 -13 -45 -5 -46.5 H5 C13 -45 15 -36 10 -28';
  return (
    <>
      <Defs><RadialGradient id={`${id}k`} cx={0.34} cy={0.3} r={0.85}><Stop offset={0} stopColor={light(p, c, 0.45)} /><Stop offset={0.42} stopColor={c} /><Stop offset={1} stopColor={dark(p, c, 0.38)} /></RadialGradient></Defs>
      <Path d={grip} fill="none" stroke={dark(p, c, 0.5)} strokeWidth={7.6} strokeLinecap="round" />
      <Path d={grip} fill="none" stroke={mix(p.metalShade, p.shadow, 0.2)} strokeWidth={4.4} strokeLinecap="round" />
      <Path d="M0 -34 C13 -34 20 -25 19 -15 C18 -7 14 -2 11 0 H-11 C-14 -2 -18 -7 -19 -15 C-20 -25 -13 -34 0 -34 Z" fill={`url(#${id}k)`} {...e} />
      <Path d="M-18.5 -11 C-10 -7.5 10 -7.5 18.5 -11" stroke={light(p, c, 0.55)} strokeWidth={2.6} fill="none" opacity={0.8} />
    </>
  );
}

function barbell(p: Palette, half = 64) {
  const e = edge(p, 1.5);
  const plate = (x: number, w: number, h: number, c: string) => (
    <G key={x}>
      <Rect x={x - w / 2} y={-29 - h / 2} width={w} height={h} rx={w * 0.45} fill={c} {...e} />
      <Path d={`M${x - w * 0.18} ${-23 - h / 2} v${h * 0.34}`} stroke={light(p, c, 0.5)} strokeWidth={2} strokeLinecap="round" />
    </G>
  );
  return (
    <>
      {[24 - half * 0.75, half * 0.75 - 24].map((x) => <Path key={x} d={`M${x - 9} 0 L${x - 4} -20 V-31 h3.5 v5 h1 v-5 h3.5 V-20 L${x + 9} 0 Z`} fill={p.wood} {...e} />)}
      <Path d={`M${24 - half * 0.75} -9 H${half * 0.75 - 24}`} stroke={p.woodShade} strokeWidth={4} />
      <Rect x={-half} y={-31} width={half * 2} height={4.6} rx={2.3} fill={p.metal} {...edge(p, 1.2)} />
      <Path d={`M${4 - half} -30 H${half - 4}`} stroke={p.wallLight} strokeWidth={1.2} opacity={0.6} />
      {plate(12 - half, 7, 30, p.marigold)}{plate(21 - half, 10, 50, p.teal)}{plate(half - 12, 7, 30, p.marigold)}{plate(half - 21, 10, 50, p.teal)}
      <Rect x={27.5 - half} y={-33} width={4} height={8.6} rx={1.6} fill={p.metalShade} /><Rect x={half - 31.5} y={-33} width={4} height={8.6} rx={1.6} fill={p.metalShade} />
    </>
  );
}

function tower(p: Palette, top: number) {
  const e = edge(p, 1.6);
  const frame = iron(p);
  return (
    <>
      <Path d="M-34 0 H34" stroke={frame} strokeWidth={8} strokeLinecap="round" />
      <Path d={`M-24 -3 V${top + 8} M20 -3 V${top + 8}`} stroke={frame} strokeWidth={7} />
      <Path d={`M-26 ${top + 14} V-6`} stroke={light(p, frame, 0.3)} strokeWidth={1.8} />
      <Path d={`M-12 ${top + 16} V-8 M8 ${top + 16} V-8`} stroke={p.metal} strokeWidth={2.2} />
      <Path d={`M-2 ${top + 12} V-74`} stroke={p.shadow} strokeWidth={1.6} />
      {[0, 1, 2, 3, 4, 5, 6].map((i) => <Rect key={i} x={-17} y={-72 + i * 9.5} width={30} height={8.4} rx={2} fill={i < 2 ? p.marigold : mix(p.metalShade, p.metal, i % 2 ? 0.35 : 0.1)} {...edge(p, 1)} />)}
      <Path d={`M-32 ${top + 14} V${top + 6} a6 6 0 0 1 6 -6 H30 a8 8 0 0 1 8 8 v6 Z`} fill={p.coral} {...e} />
      <Circle cx={-2} cy={top + 14} r={6} fill={p.metal} {...edge(p, 1.2)} /><Circle cx={-2} cy={top + 14} r={2} fill={p.metalShade} />
      <Circle cx={31} cy={top + 16} r={6} fill={p.metal} {...edge(p, 1.2)} /><Circle cx={31} cy={top + 16} r={2} fill={p.metalShade} />
    </>
  );
}
/** The handle hangs on its own so it can swing. */
export const HANDLE: Art = {
  box: b(-12, -2, 24, 88),
  draw: (p) => (
    <>
      <Path d="M0 0 V58" stroke={p.shadow} strokeWidth={1.8} />
      <Path d="M0 58 L-8 72 M0 58 L8 72" stroke={p.metalShade} strokeWidth={2.6} strokeLinecap="round" />
      <Rect x={-10} y={70} width={20} height={6.5} rx={3.2} fill={p.coral} {...edge(p, 1.2)} />
      <Circle cx={0} cy={56} r={3} fill={p.metal} />
    </>
  ),
};

/**
 * GEAR_ART.chair and GEAR_ART.bench are shared with the moving figure, so the seat in use is the same seat. Both are
 * in world units (an adult stands about 187 tall) and drawn around their foot:
 *   chair: (0, 0) is on the floor under the front legs (x -22 and 14); the cushion's top is 52 above it, the back 95.
 *   bench: (0, 0) is on the floor under the middle; the pad runs x -61..61 and its top is 52 above the floor.
 * CHAIR_SIDE is the same chair seen from the side, facing right: feet at x -17 and 17, back at the left.
 */
export const SEAT = { chair: 52, bench: 52 } as const;
export const GEAR_ART: Readonly<Record<GearId, Art>> = {
  chair: { box: b(-30, -98, 60, 101), draw: chair },
  bench: { box: b(-64, -55, 128, 58), draw: bench },
  bands: { box: b(-16, -8, 32, 128), draw: bands },
  dumbbells: { box: b(-38, -50, 78, 52), draw: dumbbells },
  kettlebell: { box: b(-23, -53, 46, 55), draw: kettlebell },
  barbell: { box: b(-66, -57, 132, 60), draw: (p) => barbell(p) },
  machines: { box: b(-40, -238, 80, 244), draw: (p) => tower(p, -234) },
};

/* ---------------- kind things ---------------- */

function cushion(p: Palette, id: string) {
  const c = p.marigold;
  return (
    <>
      <Defs><LinearGradient id={`${id}c`} x1={0} y1={0} x2={0} y2={1}><Stop offset={0} stopColor={light(p, c, 0.35)} /><Stop offset={0.5} stopColor={c} /><Stop offset={1} stopColor={mix(c, p.clay, 0.5)} /></LinearGradient></Defs>
      <Path d="M-27 -3 C-23 -9 -24 -17 -27 -22 C-14 -28 14 -28 27 -22 C24 -17 23 -9 27 -3 C14 2 -14 2 -27 -3 Z" fill={`url(#${id}c)`} {...edge(p, 1.6)} />
      <Path d="M-15 -24.5 C-13.5 -16 -13.5 -8 -15 -0.8 M-10 -25 C-8.8 -16 -8.8 -8 -10 -0.5 M15 -24.5 C13.5 -16 13.5 -8 15 -0.8 M10 -25 C8.8 -16 8.8 -8 10 -0.5" stroke={mix(c, p.wallLight, 0.6)} strokeWidth={1.7} fill="none" />
      <Path d="M-24.5 -13 C-10 -10.5 10 -10.5 24.5 -13" stroke={mix(c, p.clay, 0.5)} strokeWidth={1.2} fill="none" opacity={0.6} />
    </>
  );
}

function slipper(p: Palette) {
  const c = mix(p.leafDeep, p.teal, 0.3);
  return (
    <>
      <Path d="M-13 -1 C-15 -6 -13 -11 -8 -11 C-3 -11 -1 -9 3 -9 C10 -9 14 -5 13 -1 C12 1 -12 1 -13 -1 Z" fill={c} {...edge(p, 1.3)} />
      <Path d="M-12 -7 C-12 -12 -5 -14 0 -10 C1 -8 -1 -6 -3 -6 C-6 -6 -10 -5 -12 -7 Z" fill={light(p, p.path, 0.7)} {...edge(p, 1)} />
      <Path d="M-13 -0.5 C-6 1.5 8 1.5 13 -0.5" stroke={dark(p, c, 0.35)} strokeWidth={2.2} strokeLinecap="round" fill="none" />
    </>
  );
}
export const SLIPPER: Art = { box: b(-16, -16, 32, 19), draw: slipper };

function towel(p: Palette) {
  const c = mix(p.teal, p.wallLight, 0.45);
  return (
    <>
      <Path d="M-14 -17 H13 a8.5 8.5 0 0 1 0 17 H-14 Z" fill={c} {...edge(p, 1.4)} />
      <Path d="M-1 -17 V0 M5 -17 V0" stroke={p.wallLight} strokeWidth={2.6} />
      <Circle cx={-13} cy={-8.5} r={8.5} fill={mix(c, p.teal, 0.35)} {...edge(p, 1.4)} />
      <Path d="M-13 -8.5 a2 2 0 0 1 3 1 a4.2 4.2 0 0 1 -7 1.5 a5.6 5.6 0 0 1 3 -8.5" stroke={p.wallLight} strokeWidth={1.5} fill="none" strokeLinecap="round" />
    </>
  );
}

function lumbar(p: Palette) {
  const c = mix(p.leaf, p.wallLight, 0.15);
  return (
    <>
      <Path d="M-15 -1 C-12 -6 -13 -13 -15 -17 C-6 -20 8 -20 16 -17 C14 -12 14 -6 16 -1 C8 2 -7 2 -15 -1 Z" fill={c} {...edge(p, 1.5)} />
      <Path d="M-8 -18.5 C-7 -12 -7 -6 -8 0 M9 -18.5 C8 -12 8 -6 9 0" stroke={p.wallLight} strokeWidth={2} opacity={0.75} fill="none" />
    </>
  );
}

function stool(p: Palette) {
  const e = edge(p, 1.5);
  return (
    <>
      <Path d="M-1 -24 V-5" stroke={p.woodShade} strokeWidth={4.6} strokeLinecap="round" />
      <Path d="M-13 -24 L-17 -1 M12 -24 L16 -1" stroke={p.wood} strokeWidth={5} strokeLinecap="round" />
      <Path d="M-21 -29 v4 C-21 -20 21 -20 21 -25 v-4 Z" fill={p.woodShade} {...e} />
      <Ellipse cx={0} cy={-29} rx={21} ry={5.6} fill={p.wood} {...e} />
      <Ellipse cx={0} cy={-31} rx={17} ry={4.6} fill={p.leaf} {...edge(p, 1.2)} />
      <Path d="M-11 -32.5 C-6 -34.5 4 -34.5 9 -33.5" stroke={light(p, p.leaf, 0.5)} strokeWidth={1.7} strokeLinecap="round" fill="none" />
    </>
  );
}

function pillow(p: Palette) {
  const c = mix(p.leaf, p.teal, 0.25);
  return (
    <>
      <Path d="M-16 -3 C-20 -14 -12 -26 0 -26 C12 -26 20 -14 16 -3 C14 1 6 1 6 -4 C7 -9 4 -14 0 -14 C-4 -14 -7 -9 -6 -4 C-6 1 -14 1 -16 -3 Z" fill={c} {...edge(p, 1.5)} />
      <Path d="M-12 -12 C-10 -18 -5 -21.5 1 -21.5" stroke={light(p, c, 0.5)} strokeWidth={2.4} strokeLinecap="round" fill="none" />
      <Path d="M-15.5 -5 q4 -2 9 0 M15.5 -5 q-4 -2 -9 0" stroke={dark(p, c, 0.3)} strokeWidth={1.3} fill="none" />
    </>
  );
}

function shawl(p: Palette) {
  const c = mix(p.coral, p.wallLight, 0.18);
  return (
    <>
      <Path d="M-3 0 C-11 12 -15 46 -16 84 C-10 88 -5 83 0 87 C5 83 11 88 16 84 C15 46 11 12 3 0 Z" fill={c} {...edge(p, 1.5)} />
      <Path d="M-14.8 58 C-6 62 6 62 14.8 58 M-15.6 72 C-6 76 6 76 15.6 72" stroke={p.marigold} strokeWidth={3.4} fill="none" />
      <Path d="M-14.2 50 C-6 54 6 54 14.2 50" stroke={p.wallLight} strokeWidth={2} fill="none" />
      <Path d="M-2 4 C-6 24 -7 50 -7 82 M2 4 C5 24 6 50 6 82" stroke={dark(p, c, 0.22)} strokeWidth={1.5} fill="none" opacity={0.7} />
      <Path d="M-15 86 v8 M-10 87 v9 M-5 86 v8 M0 87 v9 M5 86 v8 M10 87 v9 M15 86 v8" stroke={p.marigold} strokeWidth={1.8} strokeLinecap="round" />
      <Path d="M-5 -6 h10 a2 2 0 0 1 2 2 v4 a7 6 0 0 1 -14 0 v-4 a2 2 0 0 1 2 -2 Z" fill={p.trim} {...edge(p, 1.2)} />
    </>
  );
}

function roller(p: Palette, id: string) {
  const c = p.teal;
  return (
    <>
      <Defs><LinearGradient id={`${id}r`} x1={0} y1={0} x2={1} y2={0}><Stop offset={0} stopColor={dark(p, c, 0.2)} /><Stop offset={0.4} stopColor={light(p, c, 0.25)} /><Stop offset={1} stopColor={dark(p, c, 0.32)} /></LinearGradient></Defs>
      <Path d="M-9.5 -48 V-2 C-9.5 2 9.5 2 9.5 -2 V-48 Z" fill={`url(#${id}r)`} {...edge(p, 1.5)} />
      <Path d="M-9.5 -36 C-9.5 -33 9.5 -33 9.5 -36 M-9.5 -25 C-9.5 -22 9.5 -22 9.5 -25 M-9.5 -14 C-9.5 -11 9.5 -11 9.5 -14" stroke={light(p, c, 0.45)} strokeWidth={2.4} fill="none" opacity={0.8} />
      <Ellipse cx={0} cy={-48} rx={9.5} ry={3.6} fill={light(p, c, 0.4)} {...edge(p, 1.2)} /><Ellipse cx={0} cy={-48} rx={5} ry={1.8} fill={dark(p, c, 0.35)} />
    </>
  );
}

function wraps(p: Palette) {
  const cuff = (x: number, c: string) => (
    <G key={x} transform={`translate(${x} 0)`}>
      <Path d="M-7 -1 C-8 -6 -8 -10 -6.5 -14 C-3 -16 3 -16 6.5 -14 C8 -10 8 -6 7 -1 C3 1 -3 1 -7 -1 Z" fill={c} {...edge(p, 1.3)} />
      <Path d="M-7.3 -5 C-3 -3 3 -3 7.3 -5 M-7.5 -9 C-3 -7 3 -7 7.5 -9" stroke={light(p, c, 0.55)} strokeWidth={1.6} fill="none" />
      <Ellipse cx={0} cy={-14} rx={6.4} ry={2} fill={dark(p, c, 0.32)} />
    </G>
  );
  return <>{cuff(-8, p.marigold)}{cuff(8, mix(p.marigold, p.coral, 0.45))}</>;
}

function tea(p: Palette) {
  return (
    <>
      <Ellipse cx={0} cy={-1} rx={13} ry={2.6} fill={light(p, p.coral, 0.65)} {...edge(p, 1.1)} />
      <Path d="M8 -13 c8 -1 8 8 0 8" stroke={p.coral} strokeWidth={2.8} fill="none" />
      <Path d="M-9 -16 H9 C9 -7 7 -2 4 -1.5 H-4 C-7 -2 -9 -7 -9 -16 Z" fill={p.coral} {...edge(p, 1.4)} />
      <Ellipse cx={0} cy={-16} rx={9} ry={2.2} fill={light(p, p.coral, 0.5)} /><Ellipse cx={0} cy={-15.7} rx={7} ry={1.5} fill={p.woodShade} />
      <Path d="M-5.5 -12 C-5.5 -8 -4.5 -5 -3 -4" stroke={light(p, p.coral, 0.6)} strokeWidth={1.8} strokeLinecap="round" fill="none" />
    </>
  );
}
export const STEAM: Art = {
  box: b(-10, -44, 20, 28),
  draw: (p) => <Path d="M-4 -20 C-8 -26 0 -30 -4 -38 M3 -19 C-1 -26 7 -31 3 -41" stroke={p.lakeShine} strokeWidth={2.4} strokeLinecap="round" fill="none" opacity={0.75} />,
};

export const LUMBAR: Art = { box: b(-18, -22, 37, 25), draw: lumbar };
export const AREA_ART: Readonly<Record<InjuryArea, Art>> = {
  neck: { box: b(-21, -28, 42, 30), draw: pillow },
  shoulder: { box: b(-19, -8, 38, 106), draw: shawl },
  'upper-back': { box: b(-12, -54, 24, 57), draw: roller },
  'lower-back': { box: b(-24, -19, 48, 21), draw: towel },
  'elbow-wrist': { box: b(-18, -18, 36, 20), draw: wraps },
  hip: { box: b(-24, -38, 48, 40), draw: stool },
  knee: { box: b(-30, -30, 60, 33), draw: cushion },
  'ankle-foot': { box: b(-30, -22, 60, 25), draw: slipper },
  other: { box: b(-16, -20, 34, 23), draw: tea },
};

/* ---------------- the mat ---------------- */

export const MAT = { from: 122, to: 270 } as const;
const SHEET = 'M134 31 H256 a5 5 0 0 1 4.5 3 L269 84 a5 5 0 0 1 -5 6 H126 a5 5 0 0 1 -5 -6 L129.5 34 a5 5 0 0 1 4.5 -3 Z';
export const MAT_ART: Art = {
  box: b(116, 24, 158, 74),
  draw: (p) => (
    <>
      <Path d={SHEET} fill={dark(p, p.teal, 0.4)} transform="translate(0 3.5)" />
      <Path d={SHEET} fill={p.teal} {...edge(p)} />
      <Path d="M138 37 H252 L260 83 H130 Z" fill="none" stroke={light(p, p.teal)} strokeWidth={1.8} strokeLinejoin="round" opacity={0.8} />
      {soft(p) ? <Path d="M164 60 C174 52 184 52 194 60 C204 68 214 68 224 60" stroke={light(p, p.teal)} strokeWidth={2.2} strokeLinecap="round" fill="none" opacity={0.7} /> : null}
    </>
  ),
};
/** The mat rolled up and tied, standing on its end; (0, 0) is the middle of its foot. */
export const BUNDLE = { tall: 62, half: 10 } as const;
export const BUNDLE_ART: Art = {
  box: b(-13, -65, 26, 68),
  draw: (p) => (
    <>
      <Path d="M-10 -58 C-10 -64 10 -64 10 -58 V-3 C10 2 -10 2 -10 -3 Z" fill={p.teal} {...edge(p, 1.6)} />
      <Path d="M3 -61 C7 -61 10 -60 10 -58 V-3 C10 -1 7 0.5 3 0.8 Z" fill={dark(p, p.teal, 0.32)} opacity={0.75} />
      <Path d="M-6 -56 V-3" stroke={light(p, p.teal)} strokeWidth={1.8} strokeLinecap="round" opacity={0.6} />
      <Ellipse cx={0} cy={-58} rx={10} ry={4.2} fill={light(p, p.teal, 0.3)} {...edge(p, 1.2)} />
      <Path d="M0 -58 c1.5 -1.2 4 -0.2 3.2 1 c-1.4 1.8 -6.8 1.2 -6.6 -1 c0.4 -2.2 7 -2.8 9.4 -0.6" stroke={dark(p, p.teal, 0.42)} strokeWidth={1.2} fill="none" strokeLinecap="round" />
      <Path d="M-10.2 -45 C-6 -42.4 6 -42.4 10.2 -45 M-10.2 -17 C-6 -14.4 6 -14.4 10.2 -17" stroke={p.marigold} strokeWidth={3.2} fill="none" />
    </>
  ),
};
/** A small brass hand bell; (0, 0) is under its rim. */
export const BELL_ART: Art = {
  box: b(-10, -27, 20, 29),
  draw: (p, id) => {
    const brass = mix(p.marigold, p.clay, 0.22);
    return (
      <>
        <Defs><LinearGradient id={`${id}b`} x1={0} y1={0} x2={1} y2={0}><Stop offset={0} stopColor={light(p, brass, 0.4)} /><Stop offset={0.45} stopColor={brass} /><Stop offset={1} stopColor={dark(p, brass, 0.3)} /></LinearGradient></Defs>
        <Path d="M-1.8 -13 L-2.6 -23 a2.6 2.6 0 0 1 5.2 0 L1.8 -13 Z" fill={p.woodShade} {...edge(p, 1.2)} />
        <Path d="M-4 -13 H4 C5.4 -8 5.8 -4.5 8.4 -1.8 C8.8 -0.8 8.2 0 7.4 0 H-7.4 C-8.2 0 -8.8 -0.8 -8.4 -1.8 C-5.8 -4.5 -5.4 -8 -4 -13 Z" fill={`url(#${id}b)`} {...edge(p, 1.2)} />
        <Path d="M-7 -2.4 H7" stroke={dark(p, brass, 0.4)} strokeWidth={0.9} opacity={0.6} />
      </>
    );
  },
};
export const ROLL_ART: Art = {
  box: b(-14, 20, 28, 76),
  draw: (p) => (
    <>
      <Path d="M-9 28 a7 7 0 0 1 14 -1 L10 84 a8 8 0 0 1 -17 2 Z" fill={dark(p, p.teal, 0.18)} {...edge(p, 1.5)} />
      <Ellipse cx={1.5} cy={86} rx={8.5} ry={7.5} fill={light(p, p.teal, 0.25)} /><Path d="M1.5 86 a2 2 0 0 1 3 1 a4 4 0 0 1 -7 0" stroke={dark(p, p.teal, 0.4)} strokeWidth={1.5} fill="none" />
    </>
  ),
};

/* ---------------- shelf pictures ---------------- */

const LOOP = 'M-16 -30 C-34 -46 -36 -12 -16 -10 C2 -8 0 -40 20 -40 C40 -40 38 -8 18 -10 C0 -12 -2 -44 -20 -34 Z';
/** The same bench, shorter and stouter, so it reads at the size of a fingertip. */
function benchIcon(p: Palette) {
  const e = edge(p, 1.6);
  const leg = iron(p);
  return (
    <>
      <Path d="M-22 -34 L-30 -2 M-22 -34 L-13 -2 M22 -34 L13 -2 M22 -34 L30 -2" stroke={leg} strokeWidth={5} strokeLinecap="round" />
      <Path d="M-25 -14 H25" stroke={leg} strokeWidth={4} />
      <Rect x={-41} y={-47} width={82} height={16} rx={8} fill={dark(p, p.teal)} {...e} />
      <Path d="M-35 -54 H35 a7 7 0 0 1 4 12 C24 -39 -24 -39 -39 -42 A7 7 0 0 1 -35 -54 Z" fill={p.teal} {...e} />
      <Path d="M-30 -49.5 H10" stroke={light(p, p.teal, 0.45)} strokeWidth={2.8} strokeLinecap="round" />
    </>
  );
}
const bandIcon = (p: Palette) => (
  <>
    <Path d={LOOP} transform="translate(0 6)" fill="none" stroke={p.marigold} strokeWidth={7} strokeLinejoin="round" />
    <Path d={LOOP} fill="none" stroke={dark(p, p.teal)} strokeWidth={9} strokeLinejoin="round" />
    <Path d={LOOP} fill="none" stroke={p.teal} strokeWidth={6.5} strokeLinejoin="round" />
    <Path d="M-26 -32 C-31 -26 -29 -17 -22 -14 M14 -37 C20 -39 27 -36 29 -31" stroke={light(p, p.teal, 0.55)} strokeWidth={2} strokeLinecap="round" fill="none" />
  </>
);

/** `line` is the outline shown while a thing is not here yet. */
export const ICONS: Readonly<Record<GearId, Art & { line: string }>> = {
  chair: { box: b(-52, -100, 104, 104), draw: chair, line: 'M-14 -90 C-4 -96 16 -96 27 -90 L24 -56 L26 -50 L24 -2 M14 -38 V-1 M-22 -38 V-1 M-14 -90 L-10 -56 L-25 -44 C-26 -38 -24 -36 -20 -36 H16 L26 -50 M-10 -56 H24' },
  bench: { box: b(-43, -70, 86, 86), draw: benchIcon, line: 'M-33 -54 H33 a10 10 0 0 1 0 22 H-33 a10 10 0 0 1 0 -22 Z M-22 -31 L-30 -2 M-22 -31 L-13 -2 M22 -31 L13 -2 M22 -31 L30 -2 M-25 -14 H25' },
  bands: { box: b(-40, -64, 80, 80), draw: bandIcon, line: LOOP },
  dumbbells: { box: b(-38, -64, 78, 78), draw: dumbbells, line: 'M-21 -27 H-30 a4 4 0 0 0 -4 4 V-4 a4 4 0 0 0 4 4 h9 a4 4 0 0 0 4 -4 V-10 H5 V-4 a4 4 0 0 0 4 4 h9 a4 4 0 0 0 4 -4 V-23 a4 4 0 0 0 -4 -4 h-9 a4 4 0 0 0 -4 4 V-17 H-17 V-23 a4 4 0 0 0 -4 -4 Z M-11 -31 l-1.5 -6 a4 4 0 0 1 3 -5 l8 -2 a4 4 0 0 1 5 3 l1.4 5.5 l14 -3.5 l-1.4 -5.5 a4 4 0 0 1 3 -5 l8 -2 a4 4 0 0 1 5 3 l4.5 18 a4 4 0 0 1 -3 5 l-6 1.5' },
  kettlebell: { box: b(-29, -54, 58, 58), draw: kettlebell, line: 'M0 -34 C13 -34 20 -25 19 -15 C18 -7 14 -2 11 0 H-11 C-14 -2 -18 -7 -19 -15 C-20 -25 -13 -34 0 -34 Z M-11 -31 C-16 -40 -13 -48 -5 -49 H5 C13 -48 16 -40 11 -31' },
  barbell: { box: b(-46, -74, 92, 92), draw: (p) => barbell(p, 44), line: 'M-44 -29 H-29 M-17 -29 H17 M29 -29 H44 M-29 -50 a5 5 0 0 1 10 0 V-8 a5 5 0 0 1 -10 0 Z M19 -50 a5 5 0 0 1 10 0 V-8 a5 5 0 0 1 -10 0 Z M-9 -26 L-15 0 M9 -26 L15 0 M-12 -10 H12' },
  machines: {
    box: b(-68, -132, 136, 136),
    draw: (p) => <>{tower(p, -126)}<G transform="translate(37 -110)">{HANDLE.draw(p, '')}</G></>,
    line: 'M-24 -4 V-112 M20 -4 V-112 M-34 0 H34 M-32 -112 V-120 a6 6 0 0 1 6 -6 H30 a8 8 0 0 1 8 8 v6 Z M-17 -72 H13 V-6 H-17 Z M37 -110 V-52 L27 -38 H47 L37 -52',
  },
};
