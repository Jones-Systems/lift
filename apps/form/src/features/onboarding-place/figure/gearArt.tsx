// What the person holds, in the same light as the room, drawn round (0, 0): the middle of the hand. Iron, steel,
// rubber and plain cloth, in the same shapes and sizes as the equipment standing in the room.
import type { ReactNode } from 'react';
import { Circle, Ellipse, G, Path, Rect } from 'react-native-svg';
import { mix, type Palette } from '../paletteTokens';
import { edge } from '../scene/roomsKit';
import type { Box } from './bodyArt';

export type GearArt = { box: Box; draw: (p: Palette, id: string) => ReactNode };

/** Painted steel, and cast iron or rubber. Both catch a little lamplight in the evening. */
export const steel = (p: Palette) => mix(mix(p.metalShade, p.shadow, 0.5), p.metal, 0.6 * p.lamp);
export const iron = (p: Palette) => mix(mix(p.metalShade, p.shadow, 0.72), p.metal, 0.42 * p.lamp);
export const bandColor = (p: Palette) => mix(p.marigold, p.stoneShade, 0.24);
const dim = (p: Palette, away: boolean) => (c: string) => (away ? mix(c, p.shadow, 0.2) : c);

const dumbbell = (away: boolean): GearArt => ({
  box: [-19, -9, 38, 18],
  draw: (p) => {
    const d = dim(p, away);
    const c = d(iron(p));
    return <G transform="scale(0.86)">
      <Path d="M-9 0 C-4 -1 4 -1 9 0" stroke={d(mix(p.metal, p.shadow, 0.12))} strokeWidth={4.2} fill="none" />
      {[-1, 1].map((side) => <G key={side} transform={`scale(${side} 1)`}>
        <Path d="M8.6 -8.4 H18.4 L21 -5 V5 L18.4 8.4 H8.6 Z" fill={c} {...edge(p, 1)} />
        <Path d="M8.6 -8.4 H18.4 L21 -5 L20.6 -2.8 H8.6 Z" fill={mix(c, p.wallLight, 0.24)} />
        <Path d="M8.6 3.4 H20.8 L18.4 8.4 H8.6 Z" fill={mix(c, p.shadow, 0.4)} />
      </G>)}
    </G>;
  },
});

const kettlebell = (away: boolean): GearArt => ({
  box: [-13, -4, 26, 36],
  draw: (p) => {
    const c = dim(p, away)(iron(p));
    return <G transform="translate(0 30.4) scale(0.82)">
      <Path d="M-8.4 -22 C-12.4 -30 -11 -37.4 -5.4 -38.2 H5.4 C11 -37.4 12.4 -30 8.4 -22" fill="none" stroke={c} strokeWidth={4.4} strokeLinecap="round" />
      <Path d="M-8 0 C-13 -3 -14.2 -8.8 -14.2 -13.4 C-14.2 -21 -8 -26.4 0 -26.4 C8 -26.4 14.2 -21 14.2 -13.4 C14.2 -8.8 13 -3 8 0 Z" fill={c} {...edge(p, 1.2)} />
      <Path d="M-11.6 -14.4 C-11 -20 -6 -24 -0.6 -24.4 C-5 -21.6 -8.4 -18 -9 -12.6 Z" fill={mix(c, p.wallLight, 0.2)} />
      <Path d="M-13.4 -9.4 C-7 -7 7 -7 13.4 -9.4" stroke={mix(p.coral, p.stoneShade, 0.14)} strokeWidth={2} fill="none" />
    </G>;
  },
});

/** A barbell seen from its end: an iron plate, its raised rim and hub, and the end of the sleeve. */
const barbell = (away: boolean): GearArt => ({
  box: [-20, -20, 40, 40],
  draw: (p) => {
    const d = dim(p, away);
    const c = d(iron(p));
    return <>
      <Circle r={18.6} fill={c} {...edge(p, 1.2)} />
      <Circle r={16.4} fill="none" stroke={mix(c, p.wallLight, 0.26)} strokeWidth={0.9} />
      <Circle r={8} fill="none" stroke={mix(c, p.shadow, 0.5)} strokeWidth={0.9} />
      <Path stroke={mix(p.teal, p.stoneShade, 0.1)} strokeWidth={1.2} fill="none" d="M-12.4 0 A12.4 12.4 0 0 1 12.4 0" opacity={0.85} />
      <Circle r={3.8} fill={d(p.metalShade)} /><Circle r={2.4} fill={d(p.metal)} />
    </>;
  },
});

/** A cable handle: a short rubber grip in the hand. */
const handle = (away: boolean): GearArt => ({
  box: [-4, -9, 8, 18],
  draw: (p) => <Rect x={-1.7} y={-8} width={3.4} height={16} rx={1.6} fill={dim(p, away)(iron(p))} {...edge(p, 1)} />,
});

export const HELD: Readonly<Record<'dumbbells' | 'kettlebell' | 'barbell' | 'cable', { near: GearArt; far: GearArt }>> = {
  dumbbells: { near: dumbbell(false), far: dumbbell(true) },
  kettlebell: { near: kettlebell(false), far: kettlebell(true) },
  barbell: { near: barbell(false), far: barbell(true) },
  cable: { near: handle(false), far: handle(true) },
};

/** One hundred units of band or cable, stretched to fit by its view. */
export const LINE = 100;
export const lineArt = (cable: boolean, away: boolean): GearArt => ({
  box: [0, -3, LINE, 6],
  draw: (p) => {
    const d = dim(p, away);
    const half = cable ? 0.65 : 1.4;
    const firm = edge(p).stroke;
    return <>
      {firm ? <Rect x={0} y={-half - 0.9} width={LINE} height={half * 2 + 1.8} fill={firm} /> : null}
      <Rect x={0} y={-half} width={LINE} height={half * 2} fill={d(cable ? p.metalShade : bandColor(p))} />
      {cable ? null : <Rect x={0} y={0.3} width={LINE} height={half - 0.3} fill={mix(bandColor(p), p.shadow, 0.24)} />}
    </>;
  },
});

/** A plain stoneware cup. Its handle faces the person. */
export const CUP: GearArt = {
  box: [-8, -10, 15, 17],
  draw: (p) => {
    const glaze = mix(p.wallLight, p.stone, 0.28);
    const low = mix(glaze, p.shadow, 0.2);
    return <>
      <Path d="M-4.4 -4 C-7.4 -4.2 -7.4 1.8 -4 1.6" stroke={low} strokeWidth={1.3} strokeLinecap="round" fill="none" />
      <Path d="M-4.9 -7 H5.2 L4.7 3 C4.6 4.8 3.4 5.6 1.8 5.6 H-1.6 C-3.2 5.6 -4.3 4.8 -4.4 3 Z" fill={glaze} {...edge(p, 1)} />
      <Path d="M2.6 -7 H5.2 L4.7 3 C4.6 4.8 3.4 5.6 1.8 5.6 C2.4 4.6 2.6 3.4 2.6 2 Z" fill={low} opacity={0.5} />
      <Ellipse cx={0.15} cy={-7} rx={5} ry={1.2} fill={mix(p.woodShade, p.shadow, 0.35)} stroke={low} strokeWidth={0.6} />
    </>;
  },
};
