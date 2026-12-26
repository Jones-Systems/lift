// The colour while resting. The movement just done is a liquid that drains with the time; the next one rises from below and
// fills the screen when the rest is over. Two flat bodies with a sliding wave on top: only transforms move.
import { memo, useEffect, useRef } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Reanimated, {
  cancelAnimation, Easing, interpolate, ReduceMotion, useAnimatedStyle, useDerivedValue, useSharedValue, withRepeat, withSequence, withSpring, withTiming, type SharedValue,
} from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import type { Session } from '../core/model';
import { springOf, useCalm } from './kit';
import { sp, type Hue } from './tokens';

export const CREST = sp[36];
const SWELL = 9;
const WAVES = 4;
const never = { reduceMotion: ReduceMotion.Never } as const;
/** Where the surfaces are when the time is up, as shares of the space under the header. */
const LOW = 0.86;
const HIGH = 0.5;
/** Pale space left between the header and a full rest. */
const REST_GAP = sp[20];

/** A repeating wave with its body, `waves` long. */
export function surface(length: number, waves: number): string {
  let d = `M0 ${CREST / 2}q${length / 4} ${-SWELL * 2} ${length / 2} 0`;
  for (let i = 1; i < waves * 2; i += 1) d += `t${length / 2} 0`;
  return `${d}V${CREST + 1}H0Z`;
}

type BodyProps = { hue: Hue; level: SharedValue<number>; swell: SharedValue<number>; length: number; height: number; moving: boolean; slow: number };
function Body({ hue, level, swell, length, height, moving, slow }: BodyProps) {
  const roll = useSharedValue(0);
  useEffect(() => {
    if (!moving) return undefined;
    roll.value = 0;
    roll.value = withRepeat(withTiming(1, { duration: slow, easing: Easing.linear, ...never }), -1, false);
    return () => cancelAnimation(roll);
  }, [moving, roll, slow]);
  const lift = useAnimatedStyle(() => ({ transform: [{ translateY: level.value - CREST / 2 }] }));
  const front = useAnimatedStyle(() => ({ transform: [{ translateX: -roll.value * length }, { scaleY: swell.value }] }));
  const back = useAnimatedStyle(() => ({ transform: [{ translateX: (roll.value - 1) * length }, { translateY: -sp[8] }, { scaleY: 0.6 + swell.value * 0.6 }] }));
  const wide = length * WAVES;
  const wave = surface(length, WAVES);
  return (
    <Reanimated.View style={[s.body, { left: -length, width: wide }, lift]}>
      <Reanimated.View style={[s.crest, back]}><Svg width={wide} height={CREST}><Path d={wave} fill={hue.tint} /></Svg></Reanimated.View>
      <Reanimated.View style={[s.crest, front]}><Svg width={wide} height={CREST}><Path d={wave} fill={hue.base} /></Svg></Reanimated.View>
      <View style={{ marginTop: CREST - 1, height: height + CREST * 2, backgroundColor: hue.base }} />
    </Reanimated.View>
  );
}

/** How full the rest is, and where both surfaces are under `head`, at the moment it is asked. */
export function levels(session: Session, same: boolean, room: number): { old: number; next: number } {
  const left = Math.min(1, Math.max(0, session.restEndsAt - Date.now()) / session.restTotalMs);
  if (left <= 0) return { old: REST_GAP, next: REST_GAP };
  const old = REST_GAP + (1 - left) * room * LOW;
  return { old, next: same ? old : Math.max(old, REST_GAP + room * interpolate(left, [0, 1], [HIGH, 1.06])) };
}

/** Only there while resting. `stir` sloshes it. */
export const Liquid = memo(function Liquid({ session, from, to, head, stir }: { session: Session; from: Hue; to: Hue; head: number; stir: number }) {
  const calm = useCalm();
  const { width, height } = useWindowDimensions();
  const room = height - head;
  const same = from === to;
  const left = useSharedValue(1);
  /** 1 as the rest begins: the old colour drops away from under the header. */
  const drop = useSharedValue(calm ? 0 : 1);
  const ready = useSharedValue(0);
  const swell = useSharedValue(1);
  const tilt = useSharedValue(0);
  const { restEndsAt, restTotalMs } = session;

  useEffect(() => {
    const ms = Math.max(0, restEndsAt - Date.now());
    const share = Math.min(1, ms / restTotalMs);
    if (calm) {
      const settle = () => { const now = Math.max(0, restEndsAt - Date.now()) / restTotalMs; left.value = Math.ceil(now * 6) / 6; ready.value = now > 0 ? 0 : 1; };
      settle();
      const timer = setInterval(settle, 1000);
      return () => clearInterval(timer);
    }
    const settle = Math.min(420, ms);
    left.value = withSequence(withTiming(share * (1 - settle / Math.max(1, ms)), { duration: settle, easing: Easing.out(Easing.quad), ...never }), withTiming(0, { duration: ms - settle, easing: Easing.linear, ...never }));
    const timer = setTimeout(() => { ready.value = withSpring(1, springOf('heavy')); }, ms);
    return () => { clearTimeout(timer); ready.value = withTiming(0, { duration: 300, ...never }); };
  }, [restEndsAt, restTotalMs, calm, left, ready]);

  const slosh = (deep: number, lean: number) => {
    swell.value = withSequence(withTiming(deep, { duration: 150, ...never }), withTiming(1, { duration: 1700, easing: Easing.out(Easing.quad), ...never }));
    tilt.value = withSequence(withTiming(lean, { duration: 170, ...never }), withSpring(0, { stiffness: 40, damping: 4, mass: 1, ...never }));
  };
  useEffect(() => {
    if (calm) return;
    drop.value = withTiming(0, { duration: 420, easing: Easing.out(Easing.cubic), ...never });
    slosh(1.8, -2);
    // Once, as the rest begins.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const stirred = useRef(stir);
  useEffect(() => {
    if (stirred.current === stir) return;
    stirred.current = stir;
    if (!calm) slosh(2.1, stir % 2 ? 4 : -4);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stir, calm]);

  // Both levels follow from the same few numbers, so they can never drift apart.
  const oldLevel = useDerivedValue(() => head + REST_GAP * (1 - Math.min(1, drop.value) * 0.7) + (1 - left.value) * room * LOW);
  // Between two sets of one movement there is no new colour to meet, so it waits out of sight until the end.
  const nextLevel = useDerivedValue(() => interpolate(ready.value, [0, 1], [head + REST_GAP + room * (same ? 1.2 : interpolate(left.value, [0, 1], [HIGH, 1.06])), head + REST_GAP]));
  const lean = useAnimatedStyle(() => ({ transform: [{ rotate: `${tilt.value}deg` }] }));
  const length = Math.min(width, 402) * 0.9;
  return (
    <Reanimated.View pointerEvents="none" aria-hidden style={[s.fill, lean]}>
      <Body hue={from} level={oldLevel} swell={swell} length={length} height={height} moving={!calm} slow={5200} />
      <Body hue={to} level={nextLevel} swell={swell} length={length} height={height} moving={!calm} slow={4100} />
    </Reanimated.View>
  );
});

const s = StyleSheet.create({
  fill: { ...StyleSheet.absoluteFill },
  body: { position: 'absolute', top: 0 },
  crest: { position: 'absolute', top: 0, left: 0, height: CREST },
});
