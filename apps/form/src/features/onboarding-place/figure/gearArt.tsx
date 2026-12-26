// What the person holds, in the same light as the room, drawn round (0, 0): the middle of the hand.
import type { ReactNode } from 'react';
import { Circle, Ellipse, G, Path, Rect } from 'react-native-svg';
import { mix, type Palette } from '../paletteTokens';
import { edge } from '../scene/roomsKit';
import type { Box } from './bodyArt';

export type GearArt = { box: Box; draw: (p: Palette, id: string) => ReactNode };

const dim = (p: Palette, away: boolean) => (c: string) => (away ? mix(c, p.shadow, 0.2) : c);

const dumbbell = (away: boolean): GearArt => ({
  box: [-17, -8, 34, 16],
  draw: (p) => {
    const d = dim(p, away);
    // One of each colour, like the pair on the floor.
    const head = away ? d(p.teal) : p.marigold;
    const low = mix(head, p.woodShade, 0.4);
    return <>
      <Rect x={-8} y={-1.7} width={16} height={3.4} rx={1.7} fill={d(p.metalShade)} {...edge(p, 1.1)} />
      {[-1, 1].map((side) => <G key={side}>
        <Rect x={side < 0 ? -14.2 : 10} y={-4.4} width={4.2} height={8.8} rx={2.2} fill={low} {...edge(p, 1.1)} />
        <Rect x={side < 0 ? -11.8 : 6.6} y={-6.6} width={5.2} height={13.2} rx={2.6} fill={head} {...edge(p, 1.1)} />
        <Rect x={side < 0 ? -10.6 : 7.8} y={-5} width={1.7} height={6} rx={0.85} fill={mix(head, p.sun, 0.55)} />
      </G>)}
    </>;
  },
});

const kettlebell = (away: boolean): GearArt => ({
  box: [-14, -6, 28, 34],
  draw: (p) => {
    const d = dim(p, away);
    const body = d(p.coral);
    return <>
      <Path stroke={mix(body, p.shadow, 0.5)} strokeWidth={4.6} strokeLinecap="round" fill="none" d="M-6.6 9.6 C-9.4 2 -6.8 -1.4 0 -1.4 C6.8 -1.4 9.4 2 6.6 9.6" />
      <Path stroke={d(p.metalShade)} strokeWidth={2.4} strokeLinecap="round" fill="none" d="M-6.6 9.6 C-9.4 2 -6.8 -1.4 0 -1.4 C6.8 -1.4 9.4 2 6.6 9.6" />
      <Path fill={mix(body, p.shadow, 0.16)} {...edge(p, 1.3)} d="M0 6 C8 6 12 11 12 16.4 C12 21 9.4 24 6.4 26 L-6.4 26 C-9.4 24 -12 21 -12 16.4 C-12 11 -8 6 0 6 Z" />
      <Path fill={body} d="M0 6.6 C7.6 6.6 11.4 11.2 11.4 16 C11.4 20 9.4 22.6 7 24 C-1 24 -8.6 18.6 -9.6 10.6 C-7.6 8 -4.2 6.6 0 6.6 Z" />
      <Circle cx={1} cy={16.4} r={4.6} fill={mix(body, p.wallLight, 0.75)} />
      <Path stroke={body} strokeWidth={1.4} strokeLinecap="round" strokeLinejoin="round" fill="none" d="M-0.9 16.4 l1.5 1.6 l2.6 -3" />
    </>;
  },
});

/** A barbell seen from its end: the big plate, the small plate, the hub and the tip of the bar. */
const barbell = (away: boolean): GearArt => ({
  box: [-17, -17, 34, 34],
  draw: (p) => {
    const d = dim(p, away);
    const plate = d(p.teal);
    return <>
      <Circle r={14.4} fill={mix(plate, p.wallLight, 0.42)} {...edge(p, 1.3)} />
      <Circle r={13} fill={plate} />
      <Circle r={8.6} fill={d(p.marigold)} /><Circle r={8.6} fill="none" stroke={mix(plate, p.shadow, 0.35)} strokeWidth={1} opacity={0.6} />
      <Circle r={4.2} fill={d(p.metal)} /><Circle r={2} fill={d(p.metalShade)} />
      <Path stroke={mix(plate, p.wallLight, 0.6)} strokeWidth={1.6} strokeLinecap="round" fill="none" opacity={0.85} d="M2.8 -10.6 Q8.6 -8.8 10.4 -3.8" />
    </>;
  },
});

/** Cable handles: a small bar in the hand. */
const handle = (away: boolean): GearArt => ({
  box: [-5, -9, 10, 18],
  draw: (p) => <Rect x={-2} y={-8} width={4} height={16} rx={2} fill={dim(p, away)(p.coral)} {...edge(p, 1.1)} />,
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
  box: [0, -3.5, LINE, 7],
  draw: (p) => {
    const d = dim(p, away);
    const half = cable ? 0.9 : 2.1;
    const firm = edge(p).stroke;
    return <>
      {firm ? <Rect x={0} y={-half - 1.1} width={LINE} height={half * 2 + 2.2} fill={firm} /> : null}
      <Rect x={0} y={-half} width={LINE} height={half * 2} fill={cable ? d(p.metalShade) : d(mix(p.marigold, p.clay, 0.12))} />
      {cable ? null : <Rect x={0} y={-1.5} width={LINE} height={1} fill={p.sun} opacity={away ? 0.12 : 0.35} />}
    </>;
  },
});

/** A warm drink. Its handle faces the person. */
export const CUP: GearArt = {
  box: [-12, -15, 24, 25],
  draw: (p) => {
    const glaze = mix(p.wallLight, p.teal, 0.12 + 0.1 * p.lamp);
    const low = mix(glaze, p.shadow, 0.22);
    return <>
      <Path d="M-7 -6 C-11.6 -6.6 -11.6 3 -6.4 2.6" stroke={low} strokeWidth={2.4} strokeLinecap="round" fill="none" />
      <Path d="M-8 -10 H8.4 V2.6 C8.4 7 5 9 0.2 9 C-4.6 9 -8 7 -8 2.6 Z" fill={glaze} {...edge(p, 1.3)} />
      <Path d="M4.6 -10 H8.4 V2.6 C8.4 7 5 9 0.2 9 C3.4 7.6 4.6 5 4.6 1.6 Z" fill={low} opacity={0.55} />
      <Ellipse cx={0.2} cy={-10} rx={8.2} ry={2} fill={mix(p.woodShade, p.shadow, 0.3)} stroke={low} strokeWidth={0.9} />
      <Path d="M-8 -5.4 H8.4" stroke={p.teal} strokeWidth={2} />
    </>;
  },
};
