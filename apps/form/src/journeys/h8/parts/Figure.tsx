import { useEffect } from 'react';
import { View } from 'react-native';
import Reanimated, { Easing, ReduceMotion, cancelAnimation, useAnimatedStyle, useDerivedValue, useSharedValue, withRepeat, withTiming, type SharedValue } from 'react-native-reanimated';
import Svg, { Ellipse, Path } from 'react-native-svg';
import { contactPoint, clampAngles, RIG_BOX, RIG_PAINT_ORDER, RIG_PARTS, solveRig } from '../../../features/shared/figure/rig';
import { sampleClip } from '../../../features/shared/figure/clip';
import { useApp, useTheme } from '../app';
import { moves, type MoveId } from '../data/sample';
import { clipFor, loadFor } from './clips';
import { base, type Palette } from '../theme.tokens';
import { mix } from './paint';

/** Colour of each cut-paper part: the far side sits a shade deeper so the pose reads at a glance. */
function toneOf(index: number, c: Palette, ink: boolean) {
  const part = RIG_PARTS[index], far = part.side === 'far';
  if (ink) return far ? mix(c.ink, c.page, 0.45) : part.tone === 'shirt' ? mix(c.ink, c.page, 0.16) : c.ink;
  if (part.tone === 'skin') return far ? c.skinFar : c.skin;
  if (part.tone === 'shirt') return far ? c.shirtFar : c.shirt;
  if (part.tone === 'trousers') return far ? c.trousersFar : c.trousers;
  return c.shoe;
}
const HEAD = 2, HANDS = [5, 8];
const HAIR = 'M-11.5 -66 C-15.5 -83.5 1 -87.5 8 -80.5 C9.5 -78.5 9 -76.5 7 -76.5 C1 -77.5 -3 -74 -4.5 -68 C-5.5 -64.5 -9.5 -62.5 -11.5 -66 Z';

/**
 * Form's paper figure in this design's colours. It is drawn from the side and cannot be turned.
 * `phase` (0–1) lets a screen step it through the movement; `still` holds its clearest pose.
 */
export function Figure({ move, size, still, label, edge }: { move: MoveId; size: number; still?: boolean; label?: string; edge?: string }) {
  const { state: { settings }, calm, current } = useApp();
  const { c } = useTheme();
  const clip = clipFor(move), load = loadFor(move);
  const scale = size / RIG_BOX.width;
  const phase = useSharedValue(0);
  const looping = !still && settings.figure.moving && !calm && current;
  useEffect(() => {
    if (!looping) { cancelAnimation(phase); phase.value = 0; return undefined; }
    phase.value = 0;
    phase.value = withRepeat(withTiming(1, { duration: clip.cycleMs, easing: Easing.linear, reduceMotion: ReduceMotion.Never }), -1, false);
    return () => cancelAnimation(phase);
  }, [looping, clip, phase]);
  const pose = clip.keys[clip.stillIndex];
  const solved = useDerivedValue(() => solveRig(clampAngles(looping ? sampleClip(clip, phase.value) : pose), clip.anchor, clip.at));
  const ink = settings.figure.shade === 'ink';
  return <View role="img" aria-label={label ?? moves[move].name + ', shown by a figure from the side'} style={{ width: size, height: RIG_BOX.height * scale }}>
    <Svg width={size} height={RIG_BOX.height * scale} viewBox={`0 0 ${RIG_BOX.width} ${RIG_BOX.height}`} style={base.cover}>
      <Ellipse cx={122} cy={228} rx={104} ry={8} fill={c.mat} opacity={0.75} />
    </Svg>
    {RIG_PAINT_ORDER.map(index => <Card key={index} index={index} solved={solved} scale={scale} fill={toneOf(index, c, ink)} edge={edge ?? c.page} hair={ink ? c.ink : c.hair} />)}
    {load && HANDS.slice(0, load === 'one' ? 1 : 2).reverse().map(hand => <Weight key={hand} hand={hand} solved={solved} scale={scale} upright={load === 'one'} color={c.metal} edge={edge ?? c.page} />)}
  </View>;
}

function Card({ index, solved, scale, fill, edge, hair }: { index: number; solved: SharedValue<number[]>; scale: number; fill: string; edge: string; hair: string }) {
  const { path, pivot: [px, py], reach } = RIG_PARTS[index];
  const motion = useAnimatedStyle(() => {
    const f = solved.value;
    return { transform: [{ translateX: (f[index * 3] - px) * scale }, { translateY: (f[index * 3 + 1] - py) * scale }, { rotate: f[index * 3 + 2] + 'deg' }] };
  });
  const box = reach * 2 * scale;
  return <Reanimated.View pointerEvents="none" style={[{ position: 'absolute', left: (px - reach) * scale, top: (py - reach) * scale, width: box, height: box }, motion]}>
    <Svg width={box} height={box} viewBox={`${px - reach} ${py - reach} ${reach * 2} ${reach * 2}`}>
      <Path d={path} fill={fill} stroke={edge} strokeWidth={1.5} strokeLinejoin="round" />
      {index === HEAD && <Path d={HAIR} fill={hair} />}
    </Svg>
  </Reanimated.View>;
}

/** A dumbbell carried in the hand: end-on when hanging, upright when held at the chest. */
function Weight({ hand, solved, scale, upright, color, edge }: { hand: number; solved: SharedValue<number[]>; scale: number; upright: boolean; color: string; edge: string }) {
  const box = 40 * scale;
  const motion = useAnimatedStyle(() => {
    const [x, y] = contactPoint(solved.value, hand, [0, 8]);
    return { transform: [{ translateX: x * scale - box / 2 }, { translateY: y * scale - box / 2 }] };
  });
  return <Reanimated.View pointerEvents="none" style={[{ position: 'absolute', left: 0, top: 0, width: box, height: box }, motion]}>
    <Svg width={box} height={box} viewBox="-20 -20 40 40">
      <Path d={upright ? 'M-2.5 -8h5v16h-5ZM-8 -16h16q2 0 2 2v5q0 2-2 2h-16q-2 0-2-2v-5q0-2 2-2ZM-8 7h16q2 0 2 2v5q0 2-2 2h-16q-2 0-2-2v-5q0-2 2-2Z'
        : 'M-13 -7.5h5q2 0 2 2v3h12v-3q0-2 2-2h5q2 0 2 2v11q0 2-2 2h-5q-2 0-2-2v-3h-12v3q0 2-2 2h-5q-2 0-2-2v-11q0-2 2-2Z'}
        fill={color} stroke={edge} strokeWidth={1.4} strokeLinejoin="round" />
    </Svg>
  </Reanimated.View>;
}
