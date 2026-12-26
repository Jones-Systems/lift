// The person who shows each movement: an adult drawn for this garden, on the app's shared movement rig. The rig still owns
// every joint and angle; only the drawing is ours. Each part is its own small SVG, and a frame only moves the views.
import { Fragment, type ReactNode } from 'react';
import { StyleSheet } from 'react-native';
import Reanimated, { useAnimatedStyle, type SharedValue } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { RIG_BOX, RIG_PARTS } from '../../shared/figure/rig';
import type { scenery } from './plantokens';

export type Tones = Readonly<Record<keyof typeof scenery.standard, string>>;
type Cut = Readonly<{ d: string; fill?: keyof Tones; line?: keyof Tones; weight?: number }>;
type Card = Readonly<{ id: string; part: number; reach: number; cuts: readonly Cut[] }>;

/* Shapes in the rig's rest pose: hip at the origin, y down, facing right. Limbs have round joints, so they bend cleanly. */
const UPPER_ARM = 'M-4.9 -52 C-5.2 -40 -4.9 -28 -4.4 -18 A4.4 4.4 0 0 0 4.4 -18 C4.9 -28 5.2 -40 4.9 -52 Z';
const SLEEVE = 'M-6.7 -52 C-7 -60.4 6.9 -60.6 7 -52 C7.5 -43 7 -35 6.4 -28.6 C2.4 -27.2 -2.8 -27.2 -6.4 -28.8 C-7.2 -36 -7.3 -44 -6.7 -52 Z';
const FOREARM = 'M-4.4 -18.4 C-4.2 -24 4.2 -24 4.4 -18.4 C5 -10 3.9 3 3 13 L-2.9 13 C-3.9 4 -5.3 -8 -4.4 -18.4 Z';
const HAND = 'M-3 10.6 C-4.4 14.4 -4.6 19 -3.2 22.8 C-2 26.2 1.4 26.2 2.4 23 C3 21 3.3 19.4 3.2 17.4 C4.3 18.6 5 19.8 5.6 20.8 C6.8 20.8 7 19.4 6.5 17.8 C5.6 15 4.2 12.6 3 10.6 Z';
const THIGH = 'M-9.8 1 C-10 -9 10 -9 10 1 C11 15 8.8 34 6.8 47.4 A6.7 6.7 0 0 1 -6.6 48.6 C-8.8 36 -10.8 15 -9.8 1 Z';
const SHIN = 'M-6.6 47.6 C-6.4 39.6 6.5 39.8 6.7 47.6 C7 56 6.2 72 5.8 90.4 L-5 90.4 C-6.6 76 -9 61 -6.6 47.6 Z';
const SHOE = 'M-5.8 86.5 L4.6 86.5 C6.4 90.4 11.6 91.6 17.4 92.2 C22 92.8 25 94.2 24.6 96 L-7.4 96 C-8.2 92.6 -7 89 -5.8 86.5 Z';
const SOLE = 'M-7.8 95.2 L25 95.2 C25.4 97 24.8 98 23.4 98 L-6.4 98 C-7.8 98 -8.2 96.6 -7.8 95.2 Z';
const PELVIS = 'M-11 -8 C-12.6 1 -11.4 9 -6.4 11.6 L7.4 11.4 C11 8 11.4 0 10.8 -8 Z';
const TORSO = 'M-10.6 4.6 C-12 -5 -9.9 -14 -11.2 -26 C-13.8 -40 -13.4 -53 -6 -59.4 C-3 -61.4 3.4 -61.4 6 -59.4 C10.6 -55 13.4 -46 12.9 -36 C12.5 -25 10.6 -12 11.6 4.4 C5 6.4 -4.4 6.6 -10.6 4.6 Z';
const NECK = 'M-5.4 -68 L-6.2 -54 C-3 -50.6 3.6 -50.6 5.4 -54.6 L4.4 -66 Z';
const FACE = 'M0 -82.6 C6.6 -83 10.6 -79 10.8 -74.4 C10.8 -73 11.2 -72 11.9 -70.8 L13.6 -67.6 C13.9 -66.8 13.3 -66.4 12.4 -66.2 C12.1 -65.4 12.5 -64.8 12.2 -64.1 C12 -63.6 12 -63 11.9 -62.4 C11.6 -59.8 9.6 -58.6 7 -58.7 C4 -58.8 1.4 -60.4 -0.6 -63 C-5 -64 -9.6 -67 -9.6 -73 C-9.6 -79 -5.4 -82.4 0 -82.6 Z';
const HAIR = 'M10.9 -76.6 C10.4 -83.6 3.4 -87 -3.4 -86 C-11.2 -84.8 -14.4 -77.4 -13 -69.6 C-12.2 -65 -9.6 -61.4 -6.4 -59.4 C-4.6 -61.4 -3.9 -64.4 -3.5 -67.2 C-2.2 -68.4 -1 -69.6 -0.2 -72 C0.6 -74.8 1.6 -76.8 4 -77.6 C6.6 -78.4 9 -77.4 10.9 -76.6 Z';
const STRANDS = 'M5.4 -81.4 C-1.4 -82.6 -7 -79.4 -8.8 -72.4 M-3.4 -76.6 C-5.8 -74.4 -6.6 -71.4 -6.8 -68';
const EAR = 'M-2.6 -71.6 C-0.6 -72.4 0.6 -70.6 0.1 -68.6 C-0.3 -67 -1.7 -66.4 -2.6 -67.4 Z';

const FAR_ARM: readonly Card[] = [
  { id: 'upperArmFar', part: 6, reach: 42, cuts: [{ d: UPPER_ARM, fill: 'skinDeep' }, { d: SLEEVE, fill: 'topDeep' }] },
  { id: 'forearmFar', part: 7, reach: 36, cuts: [{ d: FOREARM, fill: 'skinDeep' }] },
  { id: 'handFar', part: 8, reach: 18, cuts: [{ d: HAND, fill: 'skinDeep' }] },
];
const BODY: readonly Card[] = [
  { id: 'thighFar', part: 12, reach: 58, cuts: [{ d: THIGH, fill: 'trousersDeep' }] },
  { id: 'footFar', part: 14, reach: 30, cuts: [{ d: SHOE, fill: 'shoeDeep' }, { d: SOLE, fill: 'soleDeep' }] },
  { id: 'shinFar', part: 13, reach: 48, cuts: [{ d: SHIN, fill: 'trousersDeep' }] },
  { id: 'neck', part: 2, reach: 34, cuts: [{ d: NECK, fill: 'skinDeep' }] },
  { id: 'pelvis', part: 0, reach: 20, cuts: [{ d: PELVIS, fill: 'trousers' }] },
  { id: 'thighNear', part: 9, reach: 58, cuts: [{ d: THIGH, fill: 'trousers' }] },
  { id: 'footNear', part: 11, reach: 30, cuts: [{ d: SHOE, fill: 'shoe' }, { d: SOLE, fill: 'sole' }] },
  { id: 'shinNear', part: 10, reach: 48, cuts: [{ d: SHIN, fill: 'trousers' }] },
  { id: 'torso', part: 1, reach: 62, cuts: [{ d: TORSO, fill: 'top' }] },
  { id: 'head', part: 2, reach: 34, cuts: [{ d: FACE, fill: 'skin' }, { d: HAIR, fill: 'hair' }, { d: STRANDS, line: 'hairLight', weight: 0.8 }, { d: EAR, fill: 'skinDeep' }] },
];
const NEAR_ARM: readonly Card[] = [
  { id: 'upperArmNear', part: 3, reach: 42, cuts: [{ d: UPPER_ARM, fill: 'skin' }, { d: SLEEVE, fill: 'topLight' }] },
  { id: 'forearmNear', part: 4, reach: 36, cuts: [{ d: FOREARM, fill: 'skin' }] },
];
const NEAR_HAND: Card = { id: 'handNear', part: 5, reach: 18, cuts: [{ d: HAND, fill: 'skin' }] };

/** `behind` is carried by the far hand and `held` sits in the near one, with the fingers over it. */
export function Adult({ solved, size, tones, behind, held }: { solved: SharedValue<number[]>; size: number; tones: Tones; behind?: ReactNode; held?: ReactNode }) {
  const scale = size / RIG_BOX.width;
  const draw = (card: Card) => <Part key={card.id} card={card} solved={solved} scale={scale} tones={tones} />;
  return (
    <Fragment>
      {FAR_ARM.map(draw)}
      {behind}
      {BODY.map(draw)}
      {NEAR_ARM.map(draw)}
      {held}
      {draw(NEAR_HAND)}
    </Fragment>
  );
}

function Part({ card, solved, scale, tones }: { card: Card; solved: SharedValue<number[]>; scale: number; tones: Tones }) {
  const { part, reach } = card;
  const [px, py] = RIG_PARTS[part].pivot;
  const box = reach * 2 * scale;
  const moved = useAnimatedStyle(() => {
    const frame = solved.value;
    return { transform: [{ translateX: (frame[part * 3] - reach) * scale }, { translateY: (frame[part * 3 + 1] - reach) * scale }, { rotate: `${frame[part * 3 + 2]}deg` }] };
  });
  return (
    <Reanimated.View pointerEvents="none" style={[s.part, { width: box, height: box }, moved]}>
      <Svg width={box} height={box} viewBox={`${px - reach} ${py - reach} ${reach * 2} ${reach * 2}`}>
        {card.cuts.map((cut) => (
          <Path key={cut.d} d={cut.d} fill={cut.fill ? tones[cut.fill] : 'none'} stroke={cut.line ? tones[cut.line] : undefined} strokeWidth={cut.weight} strokeLinecap="round" />
        ))}
      </Svg>
    </Reanimated.View>
  );
}

const s = StyleSheet.create({ part: { position: 'absolute', left: 0, top: 0 } });
