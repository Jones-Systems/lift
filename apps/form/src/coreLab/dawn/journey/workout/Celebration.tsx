import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';
import Animated, {
  cancelAnimation, Easing, useAnimatedStyle, useSharedValue, withDelay, withSequence, withSpring, withTiming, type SharedValue,
} from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { haptic } from '../../../../features/shared/motion';
import { useReduceMotion } from '../../../../features/shared/motionProvider';
import type { Session } from '../../../contract';
import { Athlete } from '../../Athlete';
import { Mat } from '../../Studio';
import { hop, lift } from '../motion';
import { Bird, Petals, useClock } from './paper';
import { Landscape, Sky } from './Stage';
import { SunFan } from './SunFan';
import { fan, sea, w } from './tokens';

// The order of the moment, in milliseconds: the sun comes up, she rises out of her stretch, the rays open
// one by one, then petals and birds take off.
const stand = 620;
const raysFrom = 760;
const petalsAt = 1350;

/** A bird that leaves from behind the sun and glides to its place in the sky. */
function Leaving({ clock, out, index, from, to, size }: {
  clock: SharedValue<number>; out: SharedValue<number>; index: number; from: { x: number; y: number }; to: { x: number; y: number }; size: number;
}) {
  const motion = useAnimatedStyle(() => {
    const p = Math.min(1, Math.max(0, out.value * 1.3 - index * 0.13));
    const far = 1 - (1 - p) ** 2;
    return {
      transform: [
        { translateX: from.x + (to.x - from.x) * far }, { translateY: from.y + (to.y - from.y) * far - Math.sin(p * Math.PI) * 26 },
        { scale: p > 0 ? 0.3 + 0.7 * far : 0 },
      ],
    };
  });
  return <Animated.View style={[s.at, motion]}><Bird clock={clock} size={size} phase={index * 0.8} /></Animated.View>;
}

/** The finish: a full sunrise, one ray for each set, and the athlete with her arms open. A tap on the sun throws more petals. */
export function Celebration({ session, height }: { session: Session; height: number }) {
  const window = useWindowDimensions();
  const [width, setWidth] = useState(window.width);
  const reduced = useReduceMotion();
  const { entries, plan } = session;
  const unit = Math.min(width / 400, (height - w.finish.overlap) / 322);
  const left = (width - fan.width * unit) / 2;
  const top = height - w.finish.overlap - 312 * unit;
  const sun = { x: width / 2, y: top + fan.y * unit };

  const up = useSharedValue(reduced ? 1 : 0);
  const leap = useSharedValue(0);
  const bump = useSharedValue(1);
  const out = useSharedValue(reduced ? 1 : 0);
  const [finished, finish] = useState(reduced);
  const [flying, fly] = useState(!reduced);
  const clock = useClock(flying);
  useEffect(() => {
    if (reduced) { up.value = 1; out.value = 1; finish(true); fly(false); return; }
    up.value = withTiming(1, { duration: 1150, easing: lift });
    leap.value = withDelay(stand - 90, withSequence(withTiming(1, { duration: 190, easing: Easing.out(Easing.quad) }), withSpring(0, hop)));
    out.value = withDelay(petalsAt, withTiming(1, { duration: 2900, easing: Easing.linear }));
    const rise = setTimeout(() => finish(true), stand);
    const land = setTimeout(() => fly(false), petalsAt + 3100);
    return () => { clearTimeout(rise); clearTimeout(land); [up, leap, out].forEach(value => cancelAnimation(value)); };
  }, [leap, out, reduced, up]);

  const [bursts, setBursts] = useState<number[]>([]);
  const thrown = useRef(1);
  const more = () => {
    haptic('light');
    if (reduced) return;
    const seed = thrown.current++;
    setBursts(old => [...old.slice(-3), seed]);
    bump.value = withSequence(withTiming(1.06, { duration: 110 }), withSpring(1, hop));
  };
  const rising = useAnimatedStyle(() => ({ transform: [{ translateY: (1 - up.value) * height * 0.62 }, { scale: bump.value }] }));
  const leaping = useAnimatedStyle(() => ({ transform: [{ translateY: -24 * unit * leap.value }] }));
  const band = 106 * unit + w.finish.overlap;
  return (
    <View style={{ height }} onLayout={({ nativeEvent }) => { if (nativeEvent.layout.width) setWidth(nativeEvent.layout.width); }}
      accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <View style={[StyleSheet.absoluteFill, s.clip]}>
        <Sky width={width} height={height} />
        <Animated.View style={[s.at, { left, top, transformOrigin: `${fan.x * unit}px ${fan.y * unit}px` }, rising]}>
          <SunFan unit={unit} entries={entries} total={plan.total} inTurn still={reduced} delay={raysFrom} />
        </Animated.View>
        <View style={[s.low, { height: band }]}><Landscape width={width} height={band} /></View>
        <Svg width={width} height={band * 0.62} style={s.low}>
          <Path fill={sea.sand} d={`M0 ${band * 0.16}Q${width * 0.3} ${-band * 0.03} ${width * 0.6} ${band * 0.07}T${width} ${band * 0.05}V${band}H0Z`} />
        </Svg>
        {([[0.1, 0.27, 32], [0.77, 0.06, 23], [0.89, 0.17, 29]] as const).map(([x, y, size], i) => (
          <Leaving key={i} index={i} clock={clock} out={out} from={{ x: sun.x + (i ? 46 : -46) * unit, y: sun.y - 60 * unit }} to={{ x: width * x - size / 2, y: height * y }} size={size} />
        ))}
      </View>
      <View pointerEvents="none" style={[s.at, { left, top, width: fan.width * unit, height: 312 * unit }]}>
        <Svg width="100%" height="100%" viewBox="0 0 400 312" style={StyleSheet.absoluteFill}><Mat /></Svg>
        <Animated.View style={[StyleSheet.absoluteFill, leaping]}><Athlete width={fan.width * unit} finish={finished} reduced={reduced} /></Animated.View>
      </View>
      {!reduced && <Petals x={sun.x} y={sun.y - 30 * unit} count={22} reach={Math.min(width * 0.56, height * 0.62)} spread={210} delay={petalsAt} duration={2500} size={17} />}
      {bursts.map(seed => <Petals key={seed} x={sun.x} y={sun.y - 60 * unit} count={11} reach={height * 0.5} spread={170} seed={seed} size={16} />)}
      <Pressable accessible={false} importantForAccessibility="no" onPress={more} style={StyleSheet.absoluteFill} />
    </View>
  );
}

const s = StyleSheet.create({
  clip: { overflow: 'hidden' },
  at: { position: 'absolute', left: 0, top: 0 },
  low: { position: 'absolute', left: 0, right: 0, bottom: 0 },
});
