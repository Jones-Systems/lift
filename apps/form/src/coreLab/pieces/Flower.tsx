import { tokens as v3 } from '../../features/shared/editions.tokens';
import { memo, useEffect, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { cancelAnimation, useAnimatedStyle, useSharedValue, withDelay, withSpring } from 'react-native-reanimated';
import Svg, { Circle, G, Path } from 'react-native-svg';
import { useReduceMotion } from '../../features/shared/motionProvider';

const art = v3.groveArt;

/** The colours a flower is cut from. Pass another set to use the flower in another design. */
export type FlowerLook = { petal: string; heart: string; stem: string; leaf: string; young: string; line: string };
export const meadow: FlowerLook = {
  petal: art.berry, heart: art.sun, stem: art.canopy, leaf: art.leaf, young: art.sprout, line: art.bark,
};
/** Neighbours differ a little, like a real bed of flowers. */
export const mixed: readonly FlowerLook[] = [
  meadow, { ...meadow, petal: art.sun, heart: art.berry }, { ...meadow, petal: art.blossom, heart: art.berry },
];

// The stem pushes up first, then the head opens. A little overshoot, and it is over in under a second.
const push = { stiffness: 120, damping: 14, mass: 1 };
const open = { stiffness: 210, damping: 16, mass: 1 };
// A tap is answered at once: the head swings round past its place and settles.
const swing = { stiffness: 300, damping: 15, mass: 1 };
const STEP = 85, OPENING = 210;
const PETALS = [0, 60, 120, 180, 240, 300];

/** The delay before flower number `order` starts to grow. Later ones do not keep adding to the wait. */
export const sowing = (order: number) => STEP * Math.min(order, 8);

/** The head of a flower by itself, or a closed bud. */
export const Head = memo(function Head({ size, look, bud }: { size: number; look: FlowerLook; bud: boolean }) {
  return (
    <Svg width={size} height={size} viewBox="-22 -22 44 44">
      {bud ? (
        <G>
          <Path d="M-9 13C-13-2-6-11 0-16C6-11 13-2 9 13Q0 19-9 13Z" fill={look.young} />
          <Path d="M0-16C6-11 13-2 9 13Q4 16 1 15Q5 0 0-16Z" fill={look.leaf} />
        </G>
      ) : (
        <G>
          {PETALS.map(turn => (
            <Path key={turn} d="M-5.5-5C-13-17-7-22 0-21.5C7-22 13-17 5.5-5Z" transform={`rotate(${turn})`} fill={look.petal}
              stroke={look.line} strokeOpacity={0.16} />
          ))}
          {PETALS.map(turn => (
            <Path key={turn} d="M0-8V-15" transform={`rotate(${turn})`} stroke={look.line} strokeOpacity={0.24} strokeWidth={1.6} strokeLinecap="round" />
          ))}
          <Circle r={7.6} fill={look.heart} />
          <Path d="M-5.4 2.2A5.8 5.8 0 0 0 5.4 2.2" fill="none" stroke={look.line} strokeOpacity={0.3} strokeWidth={1.8} strokeLinecap="round" />
        </G>
      )}
    </Svg>
  );
});

const Stem = memo(function Stem({ width, height, look, order }: { width: number; height: number; look: FlowerLook; order: number }) {
  const x = width / 2, lean = order % 2 ? 2.5 : -2.5, reach = Math.min(width * 0.46, 17);
  const leaf = (y: number, side: 1 | -1, fill: string) => (
    <Path key={y} fill={fill} d={`M${x} ${y}Q${x + side * reach * 0.25} ${y - reach} ${x + side * reach} ${y - reach * 1.05}Q${x + side * reach} ${y - reach * 0.1} ${x} ${y}Z`} />
  );
  return (
    <Svg width={width} height={height} viewBox={`0 0 ${width} ${height}`}>
      <Path d={`M${x} ${height}Q${x + lean} ${height * 0.55} ${x} 0`} fill="none" stroke={look.stem} strokeWidth={Math.max(2.5, width * 0.075)} strokeLinecap="round" />
      {height > reach * 1.6 && leaf(height - 3, order % 2 ? -1 : 1, look.leaf)}
      {height > reach * 3.2 && leaf(height - reach * 1.35, order % 2 ? 1 : -1, look.stem)}
      {height > reach * 4.6 && leaf(height - reach * 2.6, order % 2 ? -1 : 1, look.leaf)}
    </Svg>
  );
});

type Props = {
  /** Points from the ground to the foot of the head. */ stem: number;
  /** The width of the open head. */ head: number;
  /** False waits underground. Turning true grows it. With reduced motion it is always in place. */ grown: boolean;
  /** Its place in the bed. Later ones start a moment later. */ order?: number;
  /** Milliseconds to wait before the first one, such as while the ground arrives. */ after?: number;
  look?: FlowerLook;
  /** Not open yet, for something planned and not done. */ bud?: boolean;
  /** The one being looked at stands out and turns its face. */ selected?: boolean;
  /** Rides on top of the flower as it grows, such as a number. It can be read from the first frame. */
  children?: ReactNode;
};

/** A paper flower that grows out of the ground into its place, with whatever sits on top riding up with it. */
export const Flower = memo(function Flower({
  stem, head, grown, order = 0, after = 0, look = meadow, bud = false, selected = false, children,
}: Props) {
  const calm = useReduceMotion();
  const height = useSharedValue(calm ? 1 : 0);
  const face = useSharedValue(calm ? 1 : 0);
  const turn = useSharedValue(selected ? 1 : 0);
  useEffect(() => {
    if (calm) { height.value = 1; face.value = 1; return undefined; }
    if (!grown) return undefined;
    const wait = after + sowing(order);
    height.value = withDelay(wait, withSpring(1, push));
    face.value = withDelay(wait + OPENING, withSpring(1, open));
    return () => { cancelAnimation(height); cancelAnimation(face); };
  }, [after, calm, face, grown, height, order]);
  useEffect(() => { turn.value = calm ? Number(selected) : withSpring(Number(selected), swing); }, [calm, selected, turn]);
  const width = Math.max(head, 24);
  // The middle of the head starts at ground level and stays on the tip of the stem all the way up.
  const reach = stem + head / 2;
  const riding = useAnimatedStyle(() => ({ transform: [{ translateY: reach * (1 - height.value) }] }));
  const opening = useAnimatedStyle(() => {
    // Nothing shows above the ground until the stem has started.
    const out = Math.min(1, 12 * Math.max(0, height.value));
    return { transform: [
      { scale: out * (0.12 + 0.88 * face.value) * (1 + 0.2 * turn.value) },
      { rotate: `${-70 * (1 - face.value) + 90 * turn.value}deg` },
    ] };
  });
  const rising = useAnimatedStyle(() => ({ transform: [{ scaleY: Math.max(0.001, height.value) }] }));
  return (
    <View style={s.plant}>
      <Animated.View style={[s.stem, { width, height: reach, marginLeft: -width / 2 }, rising]}>
        <Stem width={width} height={reach} look={look} order={order} />
      </Animated.View>
      <Animated.View style={[s.top, riding]}>
        {children}
        <Animated.View style={opening}><Head size={head} look={look} bud={bud} /></Animated.View>
      </Animated.View>
      <View style={{ height: stem }} />
    </View>
  );
});

const s = StyleSheet.create({
  plant: { alignItems: 'center' },
  stem: { position: 'absolute', left: `${v3.percent.p50}%` as const, bottom: 0, transformOrigin: 'bottom' },
  top: { alignItems: 'center' },
});
