// What the person holds or leans on, in the same light as the room. Held things are drawn round (0, 0), the middle
// of the hand; standing things are drawn from the floor (y = 0) up.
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
    const head = d(p.marigold);
    const low = mix(head, p.woodShade, 0.4);
    return <>
      <Rect x={-8} y={-1.7} width={16} height={3.4} rx={1.7} fill={d(p.metalShade)} {...edge(p, 1.1)} />
      {[-1, 1].map((side) => <G key={side}>
        <Rect x={side < 0 ? -14.2 : 10} y={-4.4} width={4.2} height={8.8} rx={2.2} fill={low} {...edge(p, 1.1)} />
        <Rect x={side < 0 ? -11.8 : 6.6} y={-6.6} width={5.2} height={13.2} rx={2.6} fill={head} {...edge(p, 1.1)} />
        <Rect x={side < 0 ? -10.6 : 7.8} y={-5} width={1.7} height={6} rx={0.85} fill={d(p.sun)} opacity={0.6} />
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

/* ---------------- things that stand on the floor ---------------- */

/** A soft patch of shade where something stands. */
function Ground({ p, x = 0, r }: { p: Palette; x?: number; r: number }) {
  return <><Ellipse cx={x} cy={0.5} rx={r} ry={3.6} fill={p.shadow} opacity={0.13} /><Ellipse cx={x} cy={0.2} rx={r * 0.8} ry={2} fill={p.shadow} opacity={0.14} /></>;
}

/** A sturdy wooden chair facing right, its seat top at `up`. */
const chair = (up: number, flip: boolean): GearArt => ({
  box: [-34, -112, 68, 118],
  draw: (p) => {
    const wood = p.wood;
    const back = mix(p.wood, p.woodShade, 0.55);
    const pad = p.coral;
    return <G transform={flip ? 'scale(-1 1)' : undefined}>
      <Ground p={p} r={31} />
      <Path stroke={back} strokeWidth={5} strokeLinecap="round" fill="none" d={`M-17 -2.5 L-16 ${6 - up} M19 -2.5 L17 ${6 - up}`} />
      <Path stroke={back} strokeWidth={3} strokeLinecap="round" d="M-19 -18 L20 -18" />
      <Path stroke={wood} strokeWidth={5.6} strokeLinecap="round" fill="none" d={`M-24 -2.8 C-22.6 -20 -21.6 -34 -21.8 ${2 - up} C-22 -72 -25 -90 -28 -104`} />
      <Path stroke={wood} strokeWidth={5.6} strokeLinecap="round" fill="none" d={`M25 -2.8 L22 ${4 - up}`} />
      <Path stroke={wood} strokeWidth={9} strokeLinecap="round" fill="none" d="M-27.6 -101 Q-25.4 -90 -24.4 -84" />
      <Rect x={-26} y={5 - up} width={54} height={5} rx={2.5} fill={wood} {...edge(p, 1.3)} />
      <Rect x={-24} y={-up} width={51} height={6.4} rx={3.2} fill={pad} {...edge(p, 1.3)} />
      <Path stroke={p.sun} strokeWidth={1.3} strokeLinecap="round" opacity={0.45} d={`M-18 ${1.8 - up} L20 ${1.8 - up}`} />
    </G>;
  },
});
const bench = (up: number): GearArt => ({
  box: [-46, -up - 4, 92, up + 9],
  draw: (p) => {
    const leg = p.metalShade;
    return <>
      <Ground p={p} r={44} />
      <Path stroke={mix(leg, p.shadow, 0.25)} strokeWidth={4.4} strokeLinecap="round" fill="none" d={`M-26 -3 L-24 ${9 - up} M28 -3 L26 ${9 - up}`} />
      <Path stroke={leg} strokeWidth={5} strokeLinecap="round" fill="none" d={`M-36 -2.5 L-20 -2.5 M20 -2.5 L38 -2.5 M-30 -3 L-28 ${9 - up} M32 -3 L30 ${9 - up}`} />
      <Rect x={-44} y={-up} width={88} height={10} rx={5} fill={p.teal} {...edge(p, 1.3)} />
      <Path stroke={mix(p.teal, p.wallLight, 0.45)} strokeWidth={1.6} strokeLinecap="round" opacity={0.7} d={`M-38 ${2.6 - up} L36 ${2.6 - up}`} />
    </>;
  },
});
const step = (up: number): GearArt => ({
  box: [-36, -up - 3, 74, up + 8],
  draw: (p) => <>
    <Ground p={p} r={35} />
    <Path fill={mix(p.wood, p.woodShade, 0.45)} d={`M-26 ${4 - up} L27 ${4 - up} L30 0 L20 0 Q18 -10 0 -10 Q-18 -10 -20 0 L-30 0 Z`} {...edge(p, 1.3)} />
    <Rect x={-32} y={-up} width={65} height={7} rx={3.5} fill={p.wood} {...edge(p, 1.3)} />
    <Path stroke={p.sun} strokeWidth={1.4} strokeLinecap="round" opacity={0.4} d={`M-26 ${2 - up} L26 ${2 - up}`} />
  </>,
});
/** The end of a wall, seen edge-on: plain plaster, a lit edge, a cap and a skirting board. */
const wall: GearArt = {
  box: [-6, -205, 42, 210],
  draw: (p) => <>
    <Ground p={p} x={13} r={19} />
    <Path fill={mix(p.wallShade, p.wood, 0.2 + 0.2 * p.lamp)} d="M0 0 L0 -196 L22 -196 L22 0 Z" {...edge(p, 1.3)} />
    <Rect x={0} y={-196} width={4} height={196} fill={mix(p.wallLight, p.wallShade, 0.25)} />
    <Path fill={mix(p.wood, p.wallLight, 0.32)} d="M-2.5 -196 L-2.5 -200 Q-2.5 -203 0.5 -203 L22 -203 Q24.5 -203 24.5 -200 L24.5 -196 Z" {...edge(p, 1.3)} />
    <Path fill={mix(p.wood, p.wallLight, 0.32)} d="M-2 0 L-2 -11 Q-2 -13.5 0.5 -13.5 L22 -13.5 Q24 -13.5 24 -11 L24 0 Z" {...edge(p, 1.3)} />
    <Rect x={0} y={-196} width={22} height={2.6} fill={p.woodShade} opacity={0.22} />
  </>,
};
const post: GearArt = {
  box: [-17, -168, 34, 173],
  draw: (p) => <>
    <Ground p={p} r={16} />
    <Path fill={mix(p.wood, p.woodShade, 0.5)} d="M-13 0 Q-11 -8 -4 -9 L4 -9 Q11 -8 13 0 Z" />
    <Rect x={-4.4} y={-163} width={8.8} height={158} rx={4.4} fill={p.wood} {...edge(p, 1.3)} />
    <Rect x={-2.6} y={-158} width={2} height={146} rx={1} fill={p.sun} opacity={0.35} />
    <Rect x={-6.4} y={-134} width={12.8} height={12} rx={5} fill={mix(p.marigold, p.clay, 0.12)} />
  </>,
};
const iron = (p: Palette) => mix(mix(p.metalShade, p.shadow, 0.45), p.metal, 0.75 * p.lamp);
/** One plate of the cable machine's stack; the top two are the ones being lifted. */
const plateY = (i: number) => -14 - i * 7.4;
const column: GearArt = {
  box: [-13, -200, 42, 205],
  draw: (p) => <>
    <Ground p={p} x={8} r={20} />
    <Rect x={-9} y={-6} width={34} height={6} rx={3} fill={iron(p)} {...edge(p, 1.3)} />
    <Rect x={-1} y={-190} width={4.6} height={186} fill={iron(p)} /><Rect x={16} y={-190} width={4.6} height={186} fill={iron(p)} />
    <Rect x={9.2} y={-188} width={2} height={184} fill={p.metal} />
    {[0, 1, 2, 3, 4].map((i) => <Rect key={i} x={3.4} y={plateY(i)} width={13} height={6.4} rx={1.6} fill={mix(p.metalShade, p.metal, i % 2 ? 0.35 : 0.1)} />)}
    <Path fill={p.coral} {...edge(p, 1.3)} d="M-7 -187 L-7 -191 Q-7 -197 -1 -197 L21 -197 Q26 -197 26 -191 L26 -187 Z" />
    <Circle cx={0} cy={-128} r={6} fill={p.metal} {...edge(p, 1.2)} /><Circle cx={0} cy={-128} r={2.2} fill={p.metalShade} />
  </>,
};
/** The part of the stack that rises with the pull. */
export const STACK: GearArt = {
  box: [1, -64, 18, 22],
  draw: (p) => <>
    {[5, 6].map((i) => <Rect key={i} x={3.4} y={plateY(i)} width={13} height={6.4} rx={1.6} fill={p.marigold} {...edge(p, 1)} />)}
  </>,
};

export function stationArt(kind: 'chair' | 'bench' | 'step' | 'wall' | 'post' | 'column', up: number, flip = false): GearArt {
  if (kind === 'chair') return chair(up, flip);
  if (kind === 'bench') return bench(up);
  if (kind === 'step') return step(up);
  return kind === 'wall' ? wall : kind === 'post' ? post : column;
}
