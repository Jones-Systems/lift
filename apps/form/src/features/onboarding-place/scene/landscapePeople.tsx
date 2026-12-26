// The people in the view, drawn small and in natural proportion: about seven and a half heads tall, seen from the
// side, feet at 0, 0 and facing right. The body is one drawing; only the legs move.
import { memo, type ReactNode } from 'react';
import { useAnimatedStyle, type SharedValue } from 'react-native-reanimated';
import { Ellipse, G, Path } from 'react-native-svg';
import { mix, type Palette } from '../paletteTokens';
import { Sprite } from './landscapeParts';
import type { Box } from './stage';

export type Who = 'walker' | 'elder' | 'parent' | 'child';
/** Units of ground covered by one full stride, left foot to left foot, at full size. */
export const STRIDE = 16;
const BODY: Box = { x: -7, y: -28, w: 15, h: 21 };
const LEG: Box = { x: -4.5, y: -13.4, w: 9, h: 14.4 };
const HIP = [4.5 / 9, 0.9 / 14.4] as const;
const FEET: Box = { x: -6, y: -1.4, w: 13, h: 3 };

const skin = (p: Palette) => mix(p.wood, p.wallLight, 0.4);
const charcoal = (p: Palette) => mix(p.metalShade, p.shadow, 0.72);
const leg = (tone: (p: Palette) => string) => (p: Palette) => (
  <>
    <Path d="M-1.35 -12.7C-1.5 -9.8 -1.05 -7.6 -0.85 -6.2C-0.95 -4 -0.75 -2.2 -0.6 -0.9H0.75C0.9 -2.8 1 -4.6 0.85 -6.2C1.25 -8.2 1.5 -10.4 1.35 -12.7Z" fill={tone(p)} />
    <Path d="M-0.7 -1.1H0.75L2.2 -0.35C2.45 -0.2 2.4 0.05 2.1 0.05H-0.75Z" fill={mix(p.woodShade, p.shadow, 0.55)} />
  </>
);
const nearLeg = { slate: leg((p) => charcoal(p)), brown: leg((p) => mix(p.woodShade, p.shadow, 0.4)) };
const farLeg = { slate: leg((p) => mix(charcoal(p), p.haze, 0.14)), brown: leg((p) => mix(mix(p.woodShade, p.shadow, 0.4), p.haze, 0.12)) };
const feet = (p: Palette) => <Path d="M-4.4 0.15A5 0.8 0 0 1 5.6 0.15A5 0.8 0 0 1 -4.4 0.15Z" fill={p.shadow} opacity={0.22} />;

const Head = ({ p, hair, bob }: { p: Palette; hair: string; bob?: boolean }) => (
  <>
    <Path d="M-0.75 -21.9H0.75L0.9 -20.1H-0.95Z" fill={mix(skin(p), p.woodShade, 0.2)} />
    <Path d="M-1.05 -22.9C-1.05 -24.4 -0.4 -25 0.4 -25C1.25 -25 1.62 -24.4 1.62 -23.6L1.98 -22.95L1.6 -22.75C1.6 -22 1.2 -21.5 0.55 -21.5C-0.4 -21.5 -1.05 -22 -1.05 -22.9Z" fill={skin(p)} />
    <Path d={bob ? 'M-0.95 -21.2C-1.9 -22 -1.8 -25.3 0.35 -25.35C1.4 -25.35 1.75 -24.7 1.65 -24.1C0.9 -24.3 0.4 -23.9 0.25 -23.2C0.1 -22.3 -0.2 -21.2 -0.95 -21.2Z' : 'M-0.85 -22.3C-1.6 -23.2 -1.3 -25.3 0.45 -25.3C1.35 -25.3 1.75 -24.8 1.65 -24.2C1 -24.5 0.35 -24.3 0.1 -23.7C-0.05 -23.1 -0.3 -22.5 -0.85 -22.3Z'} fill={hair} />
  </>
);
const coat = (tone: string, dark: string, long: boolean) => (
  <>
    <Path d={long
      ? 'M-1.5 -20.7C-2.7 -20.2 -3 -17.8 -2.7 -14.6C-2.75 -12.4 -3.05 -10.6 -3.2 -8.7C-1.2 -8.2 1.5 -8.2 3.1 -8.7C2.8 -10.8 2.5 -12.6 2.5 -14.6C2.75 -17.4 2.6 -20.1 1.4 -20.8C0.6 -21.2 -0.7 -21.2 -1.5 -20.7Z'
      : 'M-1.6 -20.7C-2.9 -20.2 -3.2 -17.6 -2.7 -14.6C-2.7 -13.2 -2.75 -12.2 -2.65 -11.2C-1.1 -10.8 1.3 -10.8 2.6 -11.2C2.65 -12.4 2.6 -13.4 2.6 -14.6C2.95 -17.4 2.8 -20.1 1.5 -20.8C0.6 -21.2 -0.8 -21.2 -1.6 -20.7Z'} fill={tone} />
    <Path d={long ? 'M-1.5 -20.7C-2.7 -20.2 -3 -17.8 -2.7 -14.6C-2.75 -12.4 -3.05 -10.6 -3.2 -8.7L-1.4 -8.4C-1.5 -12 -1.7 -16.6 -0.9 -20.9Z' : 'M-1.6 -20.7C-2.9 -20.2 -3.2 -17.6 -2.7 -14.6C-2.7 -13.2 -2.75 -12.2 -2.65 -11.2L-1.3 -10.95C-1.4 -14 -1.7 -17.6 -0.9 -20.9Z'} fill={dark} opacity={0.5} />
  </>
);
const Arm = ({ d, tone, p }: { d: string; tone: string; p: Palette }) => {
  const end = d.trim().split(' ').slice(-2).map(Number);
  return <><Path d={d} stroke={tone} strokeWidth={1.45} strokeLinecap="round" strokeLinejoin="round" fill="none" /><Ellipse cx={end[0] + 0.15} cy={end[1] + 0.7} rx={0.55} ry={0.7} fill={skin(p)} /></>;
};
const BODIES: Record<Who, (p: Palette) => ReactNode> = {
  walker: (p) => {
    const jacket = mix(p.coral, p.clay, 0.45);
    const pack = mix(p.woodShade, p.leafDeep, 0.35);
    return (
      <>
        <Head p={p} hair={mix(p.stoneShade, p.shadow, 0.25)} />
        <Path d="M-2 -20.3C-3 -20.9 -5.4 -20.5 -5.9 -18.6C-6.3 -16.6 -6.2 -14.2 -5.7 -12.8C-4.6 -12.2 -3 -12.4 -2.2 -12.9Z" fill={pack} />
        <Path d="M-5.6 -21.2H-2.4" stroke={mix(pack, p.shadow, 0.3)} strokeWidth={1.5} strokeLinecap="round" /><Path d="M-6 -15.6H-3.4V-13.2H-5.6Z" fill={mix(pack, p.shadow, 0.28)} />
        {coat(jacket, mix(jacket, p.shadow, 0.35), false)}
        <Path d="M-1.6 -20.6C-0.4 -19.6 -0.2 -17.4 -1.7 -15.2" stroke={mix(pack, p.shadow, 0.35)} strokeWidth={0.6} fill="none" />
        <Arm d="M0 -19.4C0 -17.2 0.6 -15.8 2.9 -14.6" tone={mix(jacket, p.shadow, 0.16)} p={p} />
      </>
    );
  },
  elder: (p) => {
    const tone = mix(p.teal, p.shadow, 0.18);
    return (
      <>
        <Head p={p} hair={mix(p.stone, p.cloud, 0.35)} bob />
        {coat(tone, mix(tone, p.shadow, 0.5), true)}
        <Path d="M-1.3 -21.5C-0.3 -21 0.8 -21 1.6 -21.5L1.8 -20.2C0.6 -19.6 -0.6 -19.6 -1.6 -20.2Z" fill={mix(p.path, p.clay, 0.3)} />
        <Arm d="M-0.1 -19.2C-0.3 -17 0.4 -15 2.9 -12.9" tone={mix(tone, p.shadow, 0.22)} p={p} />
      </>
    );
  },
  parent: (p) => {
    const tone = mix(p.leafDeep, p.stoneShade, 0.35);
    return (
      <>
        <Head p={p} hair={mix(p.woodShade, p.shadow, 0.4)} />
        {coat(tone, mix(tone, p.shadow, 0.5), false)}
        <Arm d="M-0.2 -19.2C-0.9 -17 -0.8 -15 0.7 -13.4" tone={mix(tone, p.shadow, 0.25)} p={p} />
      </>
    );
  },
  child: (p) => {
    const tone = mix(p.marigold, p.clay, 0.42);
    return (
      <>
        <G transform="translate(0.1 3.6) scale(1.16)"><Head p={p} hair={mix(p.woodShade, p.shadow, 0.15)} bob /></G>
        {coat(tone, mix(tone, p.shadow, 0.4), false)}
        <Arm d="M-0.4 -19C-1.8 -18.4 -3.4 -18 -4.6 -18.6" tone={mix(tone, p.shadow, 0.18)} p={p} />
      </>
    );
  },
};
const LEGS: Record<Who, 'slate' | 'brown'> = { walker: 'slate', elder: 'slate', parent: 'brown', child: 'slate' };
const SWING = 19;

/** `beat` is how far through its strides the figure is, in radians; `going` is 0 at rest and 1 at a walk. */
export const Person = memo(function Person({ who, beat, going }: { who: Who; beat: SharedValue<number>; going: SharedValue<number> }) {
  const near = useAnimatedStyle(() => ({ transform: [{ rotate: `${Math.sin(beat.value) * SWING * going.value - 2.4 * (1 - going.value)}deg` }] }));
  const far = useAnimatedStyle(() => ({ transform: [{ rotate: `${-Math.sin(beat.value) * SWING * going.value + 3.4 * (1 - going.value)}deg` }] }));
  const kind = LEGS[who];
  return (
    <>
      <Sprite local box={FEET}>{feet}</Sprite>
      <Sprite local box={LEG} pivot={HIP} style={far}>{farLeg[kind]}</Sprite>
      <Sprite local box={LEG} pivot={HIP} style={near}>{nearLeg[kind]}</Sprite>
      <Sprite local box={BODY}>{BODIES[who]}</Sprite>
    </>
  );
});
