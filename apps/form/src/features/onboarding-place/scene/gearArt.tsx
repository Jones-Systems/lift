// Drawings of the things that arrive. Each is drawn around its own foot: (0, 0) is where it touches the floor, the
// shelf or the hook it hangs from. An adult in this scene stands about 187 units tall, and everything is sized to that:
// thin tube, thin wood, real iron. Materials stay quiet, with one restrained accent on each piece of equipment.
import type { ReactNode } from 'react';
import { Circle, Defs, Ellipse, G, LinearGradient, Path, RadialGradient, Rect, Stop } from 'react-native-svg';
import type { GearId, InjuryArea } from '../model';
import { mix, type Palette } from '../paletteTokens';
import { edge } from './roomsKit';
import type { Box } from './stage';

export type Art = Readonly<{ box: Box; draw: (p: Palette, id: string) => ReactNode }>;
const b = (x: number, y: number, w: number, h: number): Box => ({ x, y, w, h });
const light = (p: Palette, c: string, k = 0.4) => mix(c, p.wallLight, k);
const dark = (p: Palette, c: string, k = 0.25) => mix(c, p.shadow, k);
/** Painted steel tube. It catches a little lamplight in the evening so it never disappears into the room. */
const steel = (p: Palette) => mix(mix(p.metalShade, p.shadow, 0.5), p.metal, 0.6 * p.lamp);
/** Cast iron and rubber. */
const iron = (p: Palette) => mix(mix(p.metalShade, p.shadow, 0.72), p.metal, 0.42 * p.lamp);
/** Undyed cloth. */
const linen = (p: Palette) => mix(p.wallLight, p.path, 0.45);
/** An accent, a shade quieter than the palette's own. */
const calm = (p: Palette, c: string, k = 0.2) => mix(c, p.stoneShade, k);

/* ---------------- equipment ---------------- */

function chair(p: Palette) {
  const e = edge(p, 1.3);
  const back = mix(p.wood, p.woodShade, 0.6);
  const pad = calm(p, p.coral, 0.16);
  return (
    <>
      <Path d="M-9.5 -46 L-11 -8 M22.5 -46 L24 -8" stroke={back} strokeWidth={2.8} strokeLinecap="round" />
      <Path d="M-21.5 -15 L-10.8 -20 M14.8 -15 L23.4 -20" stroke={back} strokeWidth={1.8} />
      <Path d="M0 -88 L1 -50 M6.8 -89 L6.8 -50 M13.6 -88 L12.6 -50" stroke={back} strokeWidth={1.7} strokeLinecap="round" />
      <Path d="M-12.4 -93 L-10 -47 M25.8 -93 L23 -47" stroke={p.wood} strokeWidth={3.2} strokeLinecap="round" />
      <Path d="M-13.6 -95.4 C-4 -97.4 17 -97.4 27 -95.4 L26.2 -87.6 C16 -89.4 -3 -89.4 -12.8 -87.6 Z" fill={p.wood} {...e} />
      <Path d="M-21.4 -43 L-22 -1 M15 -43 L14.4 -1" stroke={p.wood} strokeWidth={3.3} strokeLinecap="round" />
      <Path d="M-24.4 -46.4 L-11 -53 H26 L17.6 -46.4 V-42.8 H-24.4 Z" fill={p.wood} {...e} />
      <Path d="M17.6 -46.4 L26 -53 V-49.6 L17.6 -42.8 Z" fill={back} />
      <Path d="M-23 -47.2 L-11 -53.8 C2 -55.2 15 -55.2 25 -53.8 L17 -47.2 C5 -45.9 -11 -45.9 -23 -47.2 Z" fill={pad} {...edge(p, 1)} />
      <Path d="M-22 -47 C-10 -45.8 5 -45.8 16.6 -47" stroke={dark(p, pad, 0.22)} strokeWidth={1.1} fill="none" />
    </>
  );
}

function chairSide(p: Palette) {
  const e = edge(p, 1.3);
  const back = mix(p.wood, p.woodShade, 0.6);
  const pad = calm(p, p.coral, 0.16);
  return (
    <>
      <Path d="M-15.6 -44 L-19 -1 M-15.6 -46 L-22 -93" stroke={p.wood} strokeWidth={3.3} strokeLinecap="round" />
      <Path d="M16 -44 L16.8 -1" stroke={p.wood} strokeWidth={3.3} strokeLinecap="round" />
      <Path d="M-17.4 -19 L16.4 -15" stroke={back} strokeWidth={1.8} />
      <Path d="M-23.6 -95.4 C-21.6 -96.8 -19.4 -96 -19.2 -94 L-18 -86.6 C-18.4 -85.2 -21.8 -85.2 -22.4 -86.6 Z" fill={p.wood} {...e} />
      <Path d="M-18.6 -46.6 H20.4 V-42.8 H-18.6 Z" fill={p.wood} {...e} />
      <Path d="M-17.4 -46.8 C-18.8 -50.4 -17 -53.4 -14 -53.4 H17.4 C20.4 -53.4 21.6 -50 20 -46.8 Z" fill={pad} {...edge(p, 1)} />
    </>
  );
}
export const CHAIR_SIDE: Art = { box: b(-28, -99, 54, 102), draw: chairSide };

function bench(p: Palette) {
  const leg = steel(p);
  const pad = mix(p.teal, p.shadow, 0.4);
  return (
    <>
      <Path d="M-40 -42 L-44 -2 M40 -42 L44 -2" stroke={leg} strokeWidth={3.4} />
      <Path d="M-43 -11 H43" stroke={leg} strokeWidth={2.6} />
      <Path d="M-52 -1.6 H-36 M36 -1.6 H52" stroke={leg} strokeWidth={3.2} strokeLinecap="round" />
      <Path d="M-50 -42 H50" stroke={leg} strokeWidth={3} />
      <Path d="M-59 -52 H21.4 V-43.6 H-59 a2.4 2.4 0 0 1 -2.4 -2.4 V-49.6 a2.4 2.4 0 0 1 2.4 -2.4 Z M23 -52 H59 a2.4 2.4 0 0 1 2.4 2.4 V-46 a2.4 2.4 0 0 1 -2.4 2.4 H23 Z" fill={pad} {...edge(p, 1.3)} />
      <Path d="M-58.4 -50.7 H20.6 M23.8 -50.7 H58.4" stroke={light(p, pad, 0.3)} strokeWidth={1.2} />
      <Path d="M-59 -45.4 H21 M23.4 -45.4 H59" stroke={calm(p, p.teal, 0.1)} strokeWidth={1} opacity={0.8} />
    </>
  );
}

function bands(p: Palette) {
  const loop = (w: number, h: number, x: number, c: string, thick: number) => {
    const d = `M${x} 2 C${x - w} 14 ${x - w} ${h - 24} ${x - w * 0.8} ${h - 9} C${x - w * 0.5} ${h} ${x + w * 0.5} ${h} ${x + w * 0.8} ${h - 9} C${x + w} ${h - 24} ${x + w} 14 ${x} 2 Z`;
    return <G key={h}><Path d={d} fill="none" stroke={dark(p, c, 0.28)} strokeWidth={thick + 1.2} strokeLinejoin="round" /><Path d={d} fill="none" stroke={c} strokeWidth={thick} strokeLinejoin="round" /></G>;
  };
  return (
    <>
      {loop(9.5, 116, 0, calm(p, p.teal, 0.12), 3)}{loop(7, 100, 0.6, calm(p, p.marigold, 0.24), 2.4)}{loop(4.6, 86, -0.6, calm(p, p.coral, 0.2), 1.9)}
      <Path d="M0 -7 V-2 C0 3.6 6 3.6 6 -0.6" stroke={steel(p)} strokeWidth={2} strokeLinecap="round" fill="none" />
      <Circle cx={0} cy={-6} r={2.2} fill={steel(p)} />
    </>
  );
}

/** One hexagonal dumbbell seen from the side, 42 long. */
function dumbbell(p: Palette, at: string) {
  const c = iron(p);
  const head = (dir: 1 | -1) => (
    <G transform={`scale(${dir} 1)`}>
      <Path d="M8.6 -8.4 H18.4 L21 -5 V5 L18.4 8.4 H8.6 Z" fill={c} {...edge(p, 1)} />
      <Path d="M8.6 -8.4 H18.4 L21 -5 L20.6 -2.8 H8.6 Z" fill={light(p, c, 0.24)} />
      <Path d="M8.6 3.4 H20.8 L18.4 8.4 H8.6 Z" fill={dark(p, c, 0.4)} />
      <Path d="M8.6 -8.4 V8.4" stroke={calm(p, p.teal, 0.05)} strokeWidth={2.2} />
    </G>
  );
  return (
    <G transform={at}>
      <Path d="M-9 0 C-4 -1 4 -1 9 0" stroke={dark(p, p.metal, 0.12)} strokeWidth={4.4} fill="none" />
      <Path d="M-7 -1.2 C-3 -2 3 -2 7 -1.2" stroke={light(p, p.metal, 0.5)} strokeWidth={1.1} fill="none" />
      {head(-1)}{head(1)}
    </G>
  );
}
const dumbbells = (p: Palette) => <>{dumbbell(p, 'translate(11 -21.6)')}{dumbbell(p, 'translate(-6 -9.6) scale(1.12)')}</>;

function kettlebell(p: Palette, id: string) {
  const c = iron(p);
  const grip = 'M-8.4 -22 C-12.4 -30 -11 -37.4 -5.4 -38.2 H5.4 C11 -37.4 12.4 -30 8.4 -22';
  return (
    <>
      <Defs><RadialGradient id={`${id}k`} cx={0.36} cy={0.3} r={0.8}><Stop offset={0} stopColor={light(p, c, 0.34)} /><Stop offset={0.5} stopColor={c} /><Stop offset={1} stopColor={dark(p, c, 0.45)} /></RadialGradient></Defs>
      <Path d={grip} fill="none" stroke={c} strokeWidth={4.6} strokeLinecap="round" />
      <Path d="M-6.4 -38.4 H6" stroke={light(p, p.metal, 0.2)} strokeWidth={1.3} strokeLinecap="round" />
      <Path d="M-8 0 C-13 -3 -14.2 -8.8 -14.2 -13.4 C-14.2 -21 -8 -26.4 0 -26.4 C8 -26.4 14.2 -21 14.2 -13.4 C14.2 -8.8 13 -3 8 0 Z" fill={`url(#${id}k)`} {...edge(p, 1.2)} />
      <Path d="M-13.4 -9.4 C-7 -7 7 -7 13.4 -9.4" stroke={calm(p, p.coral, 0.12)} strokeWidth={2.4} fill="none" />
    </>
  );
}

/** The bar rests on its own plates. */
function barbell(p: Palette, half = 64) {
  const c = iron(p);
  const plate = (x: number, w: number, r: number, line: string | null) => (
    <G key={x}>
      <Rect x={x - w / 2} y={-23.4 - r} width={w} height={r * 2} rx={1.5} fill={c} {...edge(p, 1.1)} />
      <Path d={`M${x - w * 0.2} ${-21.6 - r} V${r - 25}`} stroke={light(p, c, 0.28)} strokeWidth={1.1} />
      {line ? <Path d={`M${x + w * 0.24} ${-21.6 - r} V${r - 25}`} stroke={line} strokeWidth={1.6} /> : null}
    </G>
  );
  const teal = calm(p, p.teal, 0.05);
  return (
    <>
      <Path d={`M${-half} -23.4 H${half}`} stroke={mix(p.metal, p.metalShade, 0.35)} strokeWidth={2.8} strokeLinecap="round" />
      <Path d={`M${-half + 1} -24 H${half - 1}`} stroke={p.wallLight} strokeWidth={0.8} opacity={0.55} />
      {plate(12.5 - half, 4.6, 15.4, null)}{plate(19.5 - half, 6.4, 23.2, teal)}{plate(half - 12.5, 4.6, 15.4, null)}{plate(half - 19.5, 6.4, 23.2, teal)}
      <Rect x={7 - half} y={-26} width={2.8} height={5.2} fill={p.metalShade} /><Rect x={half - 9.8} y={-26} width={2.8} height={5.2} fill={p.metalShade} />
    </>
  );
}

function tower(p: Palette, top: number) {
  const frame = steel(p);
  const c = iron(p);
  return (
    <>
      <Path d="M-32 -1.8 H33" stroke={frame} strokeWidth={3.8} strokeLinecap="round" />
      <Path d={`M-22 -3 V${top + 4} M18 -3 V${top + 4}`} stroke={frame} strokeWidth={4} />
      <Path d={`M-23.6 ${top + 4} V-4 M16.4 ${top + 4} V-4`} stroke={light(p, frame, 0.3)} strokeWidth={1} />
      <Path d={`M-24 ${top + 2} H38`} stroke={frame} strokeWidth={4.4} strokeLinecap="round" />
      <Path d={`M-11 ${top + 6} V-6 M7 ${top + 6} V-6`} stroke={p.metal} strokeWidth={1.4} />
      <Path d={`M-2 ${top + 12} V-66`} stroke={p.shadow} strokeWidth={1} />
      {Array.from({ length: 10 }, (_, i) => <Rect key={i} x={-15.5} y={-65 + i * 6} width={27} height={5} rx={0.9} fill={i % 2 ? light(p, c, 0.1) : light(p, c, 0.04)} {...edge(p, 0.7)} />)}
      <Path d="M-2 -50.4 H15" stroke={calm(p, p.marigold, 0.1)} strokeWidth={2} strokeLinecap="round" />
      {[-2, 32].map((x) => <G key={x}><Circle cx={x} cy={top + 9} r={4.2} fill={mix(p.metal, p.metalShade, 0.3)} {...edge(p, 0.9)} /><Circle cx={x} cy={top + 9} r={1.3} fill={frame} /></G>)}
    </>
  );
}
/** The handle hangs on its own so it can swing. */
export const HANDLE: Art = {
  box: b(-12, -2, 24, 88),
  draw: (p) => (
    <>
      <Path d="M0 0 V60" stroke={p.shadow} strokeWidth={1.1} />
      <Path d="M0 60 L-7 72 M0 60 L7 72" stroke={p.metalShade} strokeWidth={1.5} strokeLinecap="round" />
      <Rect x={-8} y={70.6} width={16} height={3.6} rx={1.6} fill={calm(p, p.coral, 0.12)} {...edge(p, 0.9)} />
      <Circle cx={0} cy={59} r={1.8} fill={p.metalShade} />
    </>
  ),
};

/**
 * GEAR_ART.chair and GEAR_ART.bench are shared with the moving figure, so the seat in use is the same seat. Both are
 * in world units (an adult stands about 187 tall) and drawn around their foot:
 *   chair: (0, 0) is on the floor under the front legs (x -22 and 14); the seat pad's top is 53 above it, the back 96.
 *   bench: (0, 0) is on the floor under the middle; the pad runs x -61..61 and its top is 52 above the floor.
 * CHAIR_SIDE is the same chair seen from the side, facing right: feet at x -19 and 17, back at the left.
 */
export const SEAT = { chair: 53, bench: 52 } as const;
export const GEAR_ART: Readonly<Record<GearId, Art>> = {
  chair: { box: b(-30, -98, 60, 101), draw: chair },
  bench: { box: b(-64, -55, 128, 58), draw: bench },
  bands: { box: b(-13, -9, 26, 128), draw: bands },
  dumbbells: { box: b(-32, -33, 68, 36), draw: dumbbells },
  kettlebell: { box: b(-17, -43, 34, 45), draw: kettlebell },
  barbell: { box: b(-66, -49, 132, 52), draw: (p) => barbell(p) },
  machines: { box: b(-40, -238, 80, 244), draw: (p) => tower(p, -234) },
};

/* ---------------- kind things ---------------- */

/** A folded kneeling pad. */
function cushion(p: Palette) {
  const c = mix(linen(p), p.marigold, 0.28);
  return (
    <>
      <Path d="M-27 -6.4 H28 V-1.6 a1.6 1.6 0 0 1 -1.6 1.6 H-25.4 a1.6 1.6 0 0 1 -1.6 -1.6 Z" fill={dark(p, c, 0.16)} {...edge(p, 1.2)} />
      <Path d="M-27 -12.4 H28 V-6.8 H-27 Z" fill={mix(c, p.clay, 0.12)} {...edge(p, 1.2)} />
      <Path d="M-21.4 -18.4 H23 L28 -12.4 H-27 Z" fill={light(p, c, 0.25)} strokeLinejoin="round" {...edge(p, 1.2)} />
      <Path d="M-26 -6.6 H27" stroke={dark(p, c, 0.36)} strokeWidth={0.9} />
    </>
  );
}

function slipper(p: Palette) {
  const c = mix(p.leafDeep, p.stoneShade, 0.45);
  return (
    <>
      <Path d="M-13 -1.4 C-14 -5.4 -12.6 -8.6 -8.6 -9 C-4 -8.6 -1 -7.4 3 -7.2 C9.6 -7 13.6 -4.4 13 -1.4 Z" fill={c} {...edge(p, 1.1)} />
      <Path d="M-11.6 -6.6 C-11 -9.6 -5 -10.4 -1 -8 C-0.6 -6.8 -2.4 -5.6 -4.4 -5.4 C-7 -5.2 -10.6 -5 -11.6 -6.6 Z" fill={linen(p)} {...edge(p, 0.8)} />
      <Path d="M-13 -0.8 H13" stroke={dark(p, c, 0.4)} strokeWidth={1.5} strokeLinecap="round" />
    </>
  );
}
export const SLIPPER: Art = { box: b(-16, -16, 32, 19), draw: slipper };

function towel(p: Palette) {
  const c = linen(p);
  return (
    <>
      <Path d="M-14 -14 H15 a7 7 0 0 1 0 14 H-14 Z" fill={c} {...edge(p, 1.2)} />
      <Path d="M-14 -3.4 H19.6 C18.6 -1.2 17 0 15 0 H-14 Z" fill={dark(p, c, 0.16)} />
      <Path d="M9 -14 V0" stroke={calm(p, p.teal, 0.2)} strokeWidth={1.4} />
      <Circle cx={-14} cy={-7} r={7} fill={dark(p, c, 0.08)} {...edge(p, 1.2)} />
      <Path d="M-14 -7 a1.6 1.6 0 0 1 2.4 0.8 a3.4 3.4 0 0 1 -5.6 1.2 a4.6 4.6 0 0 1 2.6 -7" stroke={dark(p, c, 0.34)} strokeWidth={1} fill="none" strokeLinecap="round" />
    </>
  );
}

function lumbar(p: Palette) {
  const c = mix(p.leaf, linen(p), 0.55);
  return (
    <>
      <Path d="M-14 -1 C-12.6 -6 -12.8 -12 -14 -16 C-5 -18 7 -18 15 -16 C13.6 -11 13.6 -6 15 -1 C8 1.2 -7 1.2 -14 -1 Z" fill={c} {...edge(p, 1.2)} />
      <Path d="M-13 -3.4 C-6 -1.8 7 -1.8 14 -3.4" stroke={dark(p, c, 0.24)} strokeWidth={1} fill="none" />
    </>
  );
}

function stool(p: Palette) {
  const under = mix(p.wood, p.woodShade, 0.6);
  return (
    <>
      <Path d="M0 -26 V-5" stroke={under} strokeWidth={2.8} strokeLinecap="round" />
      <Path d="M-12.6 -26 L-17 -1 M12.6 -26 L17 -1" stroke={p.wood} strokeWidth={3} strokeLinecap="round" />
      <Path d="M-14.8 -12 H14.8" stroke={under} strokeWidth={1.7} />
      <Path d="M-20 -29 v2.6 C-20 -23.6 20 -23.6 20 -26.4 v-2.6 Z" fill={under} {...edge(p, 1.1)} />
      <Ellipse cx={0} cy={-29} rx={20} ry={3.8} fill={p.wood} {...edge(p, 1.1)} />
      <Path d="M-14 -29.8 C-8 -31.4 6 -31.4 13 -30.2" stroke={light(p, p.wood, 0.4)} strokeWidth={0.9} fill="none" />
    </>
  );
}

/** A contoured neck pillow, seen from its end. */
function pillow(p: Palette) {
  const c = mix(linen(p), p.leaf, 0.14);
  return (
    <>
      <Path d="M-18.6 -1.4 C-20.6 -8 -17.6 -13 -12 -13 C-6.6 -13 -4.4 -8.6 1.6 -8.6 C7 -8.6 8.6 -10.8 12.4 -10.8 C17.6 -10.8 20 -6.6 18.4 -1.4 C18 0 16.8 0 16 0 H-16.6 C-17.4 0 -18.2 0 -18.6 -1.4 Z" fill={c} {...edge(p, 1.2)} />
      <Path d="M-18.4 -3.2 C-8 -1.8 8 -1.8 18.4 -3.2" stroke={dark(p, c, 0.26)} strokeWidth={1} fill="none" />
    </>
  );
}

function shawl(p: Palette) {
  const c = mix(calm(p, p.coral, 0.12), linen(p), 0.36);
  return (
    <>
      <Path d="M-2 2 C-8 14 -10.6 46 -11.4 86 L-1 87.6 L10.6 86 C10 46 7.4 14 2 2 Z" fill={c} {...edge(p, 1.2)} />
      <Path d="M0 4 C-1.6 28 -2.6 56 -2.6 87 M-3 8 C-6 30 -7 56 -7.2 86 M3 8 C4.6 30 5.4 56 5.6 86" stroke={dark(p, c, 0.2)} strokeWidth={1} fill="none" opacity={0.75} />
      <Path d="M-11.2 76 C-4 78 4 78 10.4 76 M-11 72.6 C-4 74.6 4 74.6 10.2 72.6" stroke={light(p, c, 0.6)} strokeWidth={1.1} fill="none" />
      <Path d="M-10.8 86.4 v4.6 M-7.4 87 v4.6 M-4 87.4 v4.6 M-0.6 87.6 v4.6 M2.8 87.4 v4.6 M6.2 87 v4.6 M9.8 86.4 v4.6" stroke={c} strokeWidth={1} strokeLinecap="round" />
      <Path d="M0 -7 V-2 C0 3.6 6 3.6 6 -0.6" stroke={steel(p)} strokeWidth={2} strokeLinecap="round" fill="none" /><Circle cx={0} cy={-6} r={2.2} fill={steel(p)} />
    </>
  );
}

function roller(p: Palette, id: string) {
  const c = mix(p.teal, p.metalShade, 0.5);
  return (
    <>
      <Defs><LinearGradient id={`${id}r`} x1={0} y1={0} x2={1} y2={0}><Stop offset={0} stopColor={dark(p, c, 0.24)} /><Stop offset={0.38} stopColor={light(p, c, 0.18)} /><Stop offset={1} stopColor={dark(p, c, 0.36)} /></LinearGradient></Defs>
      <Path d="M-8 -48 V-2 C-8 1 8 1 8 -2 V-48 Z" fill={`url(#${id}r)`} {...edge(p, 1.2)} />
      <Path d={Array.from({ length: 9 }, (_, i) => `M-8 ${-43 + i * 5} C-8 ${-41 + i * 5} 8 ${-41 + i * 5} 8 ${-43 + i * 5}`).join('')} stroke={dark(p, c, 0.3)} strokeWidth={0.8} fill="none" opacity={0.6} />
      <Ellipse cx={0} cy={-48} rx={8} ry={2.7} fill={light(p, c, 0.3)} {...edge(p, 0.9)} /><Ellipse cx={0} cy={-48} rx={4.4} ry={1.4} fill={dark(p, c, 0.45)} />
    </>
  );
}

function wraps(p: Palette) {
  const cuff = (x: number, c: string) => (
    <G key={x} transform={`translate(${x} 0)`}>
      <Path d="M-6 -0.8 C-6.6 -5 -6.6 -8.6 -5.6 -12.4 H5.6 C6.6 -8.6 6.6 -5 6 -0.8 C3 0.8 -3 0.8 -6 -0.8 Z" fill={c} {...edge(p, 1)} />
      <Path d="M2.6 -12 V0" stroke={dark(p, c, 0.26)} strokeWidth={1} />
      <Ellipse cx={0} cy={-12.4} rx={5.6} ry={1.6} fill={dark(p, c, 0.4)} />
    </G>
  );
  const c = mix(p.teal, linen(p), 0.42);
  return <>{cuff(-7.4, c)}{cuff(7.4, c)}</>;
}

function tea(p: Palette) {
  const c = mix(linen(p), p.teal, 0.1);
  return (
    <>
      <Ellipse cx={0} cy={-0.8} rx={12} ry={1.8} fill={dark(p, c, 0.1)} {...edge(p, 0.9)} />
      <Path d="M7.4 -10.6 c6 -0.6 6 6 0.4 6" stroke={dark(p, c, 0.18)} strokeWidth={1.7} fill="none" />
      <Path d="M-8 -13.4 H8 C8 -6 6.4 -2 3.6 -1.4 H-3.6 C-6.4 -2 -8 -6 -8 -13.4 Z" fill={c} {...edge(p, 1.1)} />
      <Path d="M3.4 -13.4 H8 C8 -6 6.4 -2 3.6 -1.4 H0.6 C3 -3 3.8 -7 3.4 -13.4 Z" fill={dark(p, c, 0.16)} />
      <Ellipse cx={0} cy={-13.4} rx={8} ry={1.7} fill={light(p, c, 0.4)} /><Ellipse cx={0} cy={-13.2} rx={6.4} ry={1.1} fill={mix(p.woodShade, p.shadow, 0.3)} />
    </>
  );
}
export const STEAM: Art = {
  box: b(-10, -44, 20, 28),
  draw: (p) => <Path d="M-2 -20 C-5 -26 1 -30 -2 -39" stroke={p.lakeShine} strokeWidth={1.5} strokeLinecap="round" fill="none" opacity={0.6} />,
};

export const LUMBAR: Art = { box: b(-18, -22, 37, 25), draw: lumbar };
export const AREA_ART: Readonly<Record<InjuryArea, Art>> = {
  neck: { box: b(-21, -16, 42, 18), draw: pillow },
  shoulder: { box: b(-14, -9, 28, 103), draw: shawl },
  'upper-back': { box: b(-11, -53, 22, 56), draw: roller },
  'lower-back': { box: b(-23, -16, 48, 18), draw: towel },
  'elbow-wrist': { box: b(-16, -16, 32, 18), draw: wraps },
  hip: { box: b(-23, -35, 46, 37), draw: stool },
  knee: { box: b(-30, -21, 61, 23), draw: cushion },
  'ankle-foot': { box: b(-30, -22, 60, 25), draw: slipper },
  other: { box: b(-14, -17, 30, 20), draw: tea },
};

/* ---------------- the mat ---------------- */

export const MAT = { from: 122, to: 270 } as const;
const SHEET = 'M133 31 H257 a2.4 2.4 0 0 1 2.4 2 L268.6 87 a2.4 2.4 0 0 1 -2.4 3 H123.8 a2.4 2.4 0 0 1 -2.4 -3 L130.6 33 a2.4 2.4 0 0 1 2.4 -2 Z';
const rubber = (p: Palette) => mix(p.teal, p.metalShade, 0.28);
export const MAT_ART: Art = {
  box: b(116, 26, 158, 70),
  draw: (p) => (
    <>
      <Path d={SHEET} fill={dark(p, rubber(p), 0.4)} transform="translate(0 1.8)" />
      <Path d={SHEET} fill={rubber(p)} {...edge(p, 1.4)} />
      <Path d="M137 35.4 H253 L262 85 H128 Z" fill="none" stroke={light(p, rubber(p), 0.22)} strokeWidth={0.9} strokeLinejoin="round" opacity={0.8} />
    </>
  ),
};
/** The mat rolled up and tied, standing on its end; (0, 0) is the middle of its foot. */
export const BUNDLE = { tall: 62, half: 8 } as const;
export const BUNDLE_ART: Art = {
  box: b(-11, -65, 22, 67),
  draw: (p) => {
    const c = rubber(p);
    return (
      <>
        <Path d="M-8 -60 C-8 -64 8 -64 8 -60 V-2 C8 1 -8 1 -8 -2 Z" fill={c} {...edge(p, 1.3)} />
        <Path d="M3 -62.6 C6 -62.4 8 -61.4 8 -60 V-2 C8 -0.8 6 0 3 0.2 Z" fill={dark(p, c, 0.3)} opacity={0.75} />
        <Ellipse cx={0} cy={-60} rx={8} ry={3} fill={light(p, c, 0.24)} {...edge(p, 0.9)} />
        <Path d="M0 -60 c1.2 -0.9 3.2 -0.2 2.6 0.8 c-1.1 1.4 -5.4 0.9 -5.2 -0.8 c0.3 -1.7 5.6 -2.2 7.4 -0.5" stroke={dark(p, c, 0.45)} strokeWidth={0.9} fill="none" strokeLinecap="round" />
        <Path d="M-8.1 -46 C-5 -44 5 -44 8.1 -46 M-8.1 -16 C-5 -14 5 -14 8.1 -16" stroke={linen(p)} strokeWidth={1.9} fill="none" />
      </>
    );
  },
};
/** A small brass hand bell; (0, 0) is under its rim. */
export const BELL_ART: Art = {
  box: b(-10, -27, 20, 29),
  draw: (p, id) => {
    const brass = mix(p.marigold, p.clay, 0.38);
    return (
      <>
        <Defs><LinearGradient id={`${id}b`} x1={0} y1={0} x2={1} y2={0}><Stop offset={0} stopColor={light(p, brass, 0.36)} /><Stop offset={0.45} stopColor={brass} /><Stop offset={1} stopColor={dark(p, brass, 0.32)} /></LinearGradient></Defs>
        <Path d="M-1 -11 L-1.7 -21.6 a1.7 1.7 0 0 1 3.4 0 L1 -11 Z" fill={p.woodShade} {...edge(p, 1)} />
        <Path d="M-3 -11.4 H3 C4.2 -7 4.6 -4 6.8 -1.4 C7.1 -0.6 6.7 0 6 0 H-6 C-6.7 0 -7.1 -0.6 -6.8 -1.4 C-4.6 -4 -4.2 -7 -3 -11.4 Z" fill={`url(#${id}b)`} {...edge(p, 1)} />
        <Path d="M-5.8 -2 H5.8" stroke={dark(p, brass, 0.4)} strokeWidth={0.7} opacity={0.7} />
      </>
    );
  },
};
export const ROLL_ART: Art = {
  box: b(-14, 20, 28, 76),
  draw: (p) => {
    const c = rubber(p);
    return (
      <>
        <Path d="M-7 28 a5.4 5.4 0 0 1 10.8 -0.8 L9 85 a6.6 6.6 0 0 1 -14 1.6 Z" fill={dark(p, c, 0.18)} {...edge(p, 1.2)} />
        <Ellipse cx={2} cy={86.4} rx={7} ry={6.2} fill={light(p, c, 0.2)} /><Path d="M2 86.4 a1.7 1.7 0 0 1 2.5 0.8 a3.4 3.4 0 0 1 -5.8 0" stroke={dark(p, c, 0.4)} strokeWidth={1.1} fill="none" />
      </>
    );
  },
};

/* ---------------- shelf pictures ---------------- */

/** The same bench, shorter, so it reads at the size of a fingertip. */
function benchIcon(p: Palette) {
  const leg = steel(p);
  const pad = mix(p.teal, p.shadow, 0.35);
  return (
    <>
      <Path d="M-24 -40 L-27 -3 M24 -40 L27 -3" stroke={leg} strokeWidth={3.8} />
      <Path d="M-26 -13 H26" stroke={leg} strokeWidth={3} />
      <Path d="M-34 -2 H-20 M20 -2 H34" stroke={leg} strokeWidth={3.6} strokeLinecap="round" />
      <Path d="M-38 -51 H9 V-41 H-38 a3 3 0 0 1 -3 -3 V-48 a3 3 0 0 1 3 -3 Z M11.4 -51 H38 a3 3 0 0 1 3 3 V-44 a3 3 0 0 1 -3 3 H11.4 Z" fill={pad} {...edge(p, 1.4)} />
      <Path d="M-37 -49 H8 M12.6 -49 H37" stroke={light(p, pad, 0.34)} strokeWidth={1.5} />
    </>
  );
}
const LOOP = 'M-17 -44 C-29 -44 -31 -6 -17 -4 C-9 -3 9 -3 17 -4 C31 -6 29 -44 17 -44 C9 -45 -9 -45 -17 -44 Z';
const INNER = 'M-11 -36 C-20 -36 -21 -13 -11 -12 C-5 -11.4 5 -11.4 11 -12 C21 -13 20 -36 11 -36 C5 -36.6 -5 -36.6 -11 -36 Z';
const bandIcon = (p: Palette) => {
  const c = calm(p, p.teal, 0.08);
  const d = calm(p, p.coral, 0.18);
  return (
    <>
      <Path d={LOOP} fill="none" stroke={dark(p, c, 0.3)} strokeWidth={5.4} /><Path d={LOOP} fill="none" stroke={c} strokeWidth={3.8} />
      <Path d={INNER} fill="none" stroke={dark(p, d, 0.3)} strokeWidth={4.2} /><Path d={INNER} fill="none" stroke={d} strokeWidth={2.8} />
    </>
  );
};

const HEX = (x: number, y: number, k: number, dir: number) => `M${x + 8.6 * k * dir} ${y - 8.4 * k} H${x + 18.4 * k * dir} L${x + 21 * k * dir} ${y - 5 * k} V${y + 5 * k} L${x + 18.4 * k * dir} ${y + 8.4 * k} H${x + 8.6 * k * dir} Z`;
/** `line` is the outline shown while a thing is not here yet. */
export const ICONS: Readonly<Record<GearId, Art & { line: string }>> = {
  chair: { box: b(-49, -99, 102, 102), draw: chair, line: 'M-13.6 -95 C-4 -97 17 -97 27 -95 L23 -47 L24 -8 M-13.6 -95 L-10 -53 M6.8 -96 V-54 M-24.4 -46.4 L-11 -53 H26 L17.6 -46.4 Z M-22 -46 V-1 M15 -46 V-1 M-10 -46 L-11 -8' },
  bench: { box: b(-43, -68, 86, 86), draw: benchIcon, line: 'M-38 -51 H38 a3 3 0 0 1 3 3 V-44 a3 3 0 0 1 -3 3 H-38 a3 3 0 0 1 -3 -3 V-48 a3 3 0 0 1 3 -3 Z M-24 -40 L-27 -3 M24 -40 L27 -3 M-26 -13 H26 M-34 -2 H-20 M20 -2 H34' },
  bands: { box: b(-34, -58, 68, 68), draw: bandIcon, line: `${LOOP}${INNER}` },
  dumbbells: { box: b(-33, -49, 69, 69), draw: dumbbells, line: `${HEX(-6, -9.6, 1.12, -1)}${HEX(-6, -9.6, 1.12, 1)}M-15.6 -9.6 H3.6 M-8 -25.5 V-30 H1.4 V-22 M1.4 -21.6 H18 M19.6 -13.2 V-30 H29.4 L32 -26.6 V-16.6 L29.4 -13.2 H19.6` },
  kettlebell: { box: b(-24, -45, 48, 48), draw: kettlebell, line: 'M-8 0 C-13 -3 -14.2 -8.8 -14.2 -13.4 C-14.2 -21 -8 -26.4 0 -26.4 C8 -26.4 14.2 -21 14.2 -13.4 C14.2 -8.8 13 -3 8 0 Z M-8.4 -24 C-12.4 -31 -11 -38.4 -5.4 -39.4 H5.4 C11 -38.4 12.4 -31 8.4 -24' },
  barbell: { box: b(-46, -69, 92, 92), draw: (p) => barbell(p, 44), line: 'M-44 -23.4 H-35 M-20 -23.4 H20 M35 -23.4 H44 M-28 -46.6 H-21 V-0.4 H-28 Z M21 -46.6 H28 V-0.4 H21 Z M-34 -38.8 H-29 V-8 H-34 Z M29 -38.8 H34 V-8 H29 Z' },
  machines: {
    box: b(-65, -131, 134, 134),
    draw: (p) => <>{tower(p, -126)}<G transform="translate(35 -114)">{HANDLE.draw(p, '')}</G></>,
    line: 'M-22 -3 V-124 H38 M18 -3 V-124 M-32 -2 H33 M-15.5 -65 H11.5 V-6 H-15.5 Z M-15.5 -47 H11.5 M-15.5 -29 H11.5 M35 -112 V-54 L28 -42 H42 L35 -54',
  },
};
