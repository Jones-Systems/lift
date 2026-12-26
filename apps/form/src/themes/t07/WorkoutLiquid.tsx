// The colour while resting. The movement just done is a liquid that drains with the time; the next one rises from below and
// fills the screen when the rest is over. Two flat bodies with a sliding wave on top: only transforms move.
import { memo, useEffect, useRef, useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Reanimated, {
  cancelAnimation, Easing, interpolate, ReduceMotion, runOnJS, useAnimatedStyle, useDerivedValue, useSharedValue, withRepeat, withSequence, withSpring, withTiming, type SharedValue,
} from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import type { Session } from '../core/model';
import { springOf, useCalm } from './kit';
import { sp, type Hue } from './tokens';

const CREST = sp[36];
const SWELL = 9;
const WAVES = 4;
const never = { reduceMotion: ReduceMotion.Never } as const;
/** Where the surfaces are when the time is up, as shares of the space under the header. */
const LOW = 0.86;
const HIGH = 0.5;

/** A repeating wave with its body, `waves` long. */
function surface(length: number, waves: number): string {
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

/** `stir` sloshes it. Leaving a rest, the next colour swells over everything and this then takes itself away. */
export const Liquid = memo(function Liquid({ session, from, to, head, stir }: { session: Session; from: Hue; to: Hue; head: number; stir: number }) {
  const calm = useCalm();
  const { width, height } = useWindowDimensions();
  const resting = session.phase === 'rest';
  const [shown, setShown] = useState(resting);
  // The colours of the rest that is showing, kept while it swells away.
  const colours = useRef({ from, to });
  if (resting) colours.current = { from, to };
  const room = height - head;
  const same = colours.current.from === colours.current.to;
  const left = useSharedValue(1);
  /** 1 covers the whole screen: with the old colour coming in, with the new one going out. */
  const cover = useSharedValue(resting && !calm ? 1 : 0);
  const over = useSharedValue(0);
  const ready = useSharedValue(0);
  const swell = useSharedValue(1);
  const tilt = useSharedValue(0);
  const { restEndsAt, restTotalMs } = session;

  useEffect(() => {
    if (!resting) return undefined;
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
  }, [resting, restEndsAt, restTotalMs, calm, left, ready]);

  const was = useRef(false);
  useEffect(() => {
    if (resting === was.current) return;
    was.current = resting;
    cancelAnimation(over);
    if (resting) {
      setShown(true);
      over.value = 0;
      if (calm) return;
      cover.value = 1;
      // Quick, so the header's ink is on the pale side at once.
      cover.value = withTiming(0, { duration: 260, easing: Easing.out(Easing.cubic), ...never });
      swell.value = withSequence(withTiming(2, { duration: 160, ...never }), withTiming(1, { duration: 1600, easing: Easing.out(Easing.quad), ...never }));
      tilt.value = withSequence(withTiming(-3, { duration: 180, ...never }), withSpring(0, { stiffness: 40, damping: 4, mass: 1, ...never }));
    } else if (calm) setShown(false);
    else over.value = withTiming(1, { duration: 360, easing: Easing.out(Easing.quad), ...never }, (end) => { if (end) runOnJS(setShown)(false); });
  }, [resting, calm, cover, over, swell, tilt]);

  const stirred = useRef(stir);
  useEffect(() => {
    if (stirred.current === stir) return;
    stirred.current = stir;
    if (calm) return;
    const side = stir % 2 ? 4 : -4;
    swell.value = withSequence(withTiming(2.1, { duration: 140, ...never }), withTiming(1, { duration: 1700, easing: Easing.out(Easing.quad), ...never }));
    tilt.value = withSequence(withTiming(side, { duration: 160, ...never }), withSpring(0, { stiffness: 40, damping: 3.4, mass: 1, ...never }));
  }, [stir, calm, swell, tilt]);

  // Both levels follow from the same few numbers, so they can never drift apart.
  const oldLevel = useDerivedValue(() => interpolate(cover.value, [0, 1], [head + sp[16] + (1 - left.value) * room * LOW, -CREST]));
  const nextLevel = useDerivedValue(() => {
    // Between two sets of one movement there is no new colour to meet, so it waits out of sight until the end.
    const rising = head + sp[16] + room * (same ? 1.2 : interpolate(left.value, [0, 1], [HIGH, 1.06]));
    return interpolate(over.value, [0, 1], [interpolate(ready.value, [0, 1], [rising, head + sp[16]]), -CREST * 2]);
  });
  const lean = useAnimatedStyle(() => ({ transform: [{ rotate: `${tilt.value}deg` }] }));
  if (!shown && !resting) return null;
  const length = Math.min(width, 402) * 0.9;
  return (
    <Reanimated.View pointerEvents="none" aria-hidden style={[s.fill, lean]}>
      <Body hue={colours.current.from} level={oldLevel} swell={swell} length={length} height={height} moving={!calm} slow={5200} />
      <Body hue={colours.current.to} level={nextLevel} swell={swell} length={length} height={height} moving={!calm} slow={4100} />
    </Reanimated.View>
  );
});

const s = StyleSheet.create({
  fill: { ...StyleSheet.absoluteFill },
  body: { position: 'absolute', top: 0 },
  crest: { position: 'absolute', top: 0, left: 0, height: CREST },
});
