// The kettle on its gas ring. It answers every tap: the flame lifts a touch and a fuller breath of steam goes up. Steam
// comes from one clock that runs faster as it heats, so a change of heat never makes a wisp jump.
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Reanimated, {
  cancelAnimation, Easing, interpolate, ReduceMotion, useAnimatedStyle, useFrameCallback, useSharedValue, withDelay, withRepeat, withSequence, withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { G, Path } from 'react-native-svg';
import { motion } from '../tokens';
import { BODY_FRAME, Burner, BURNER_FRAME, FLAME_FOOT, FLAME_FRAME, Flames, Glow, KettleBody, KettleLid, LID_FRAME } from './KettleArt';
import { Mug } from './Mug';
import { decorative, Piece, WispArt, type Frame } from './Piece';
import type { WispShape } from './steam';
import { BOILED_BOX, china, fire, KETTLE_BOX, pour, steam } from './tokens';

export const KETTLE_RATIO = KETTLE_BOX.height / KETTLE_BOX.width;
export type Heat = 0 | 1 | 2 | 3 | 4;
export type KettleProps = { size: number; heat: Heat; still: boolean; nudge?: number };

const NEVER = { reduceMotion: ReduceMotion.Never } as const;
const WISPS: readonly WispShape[] = [0, 2, 1, 0];
const HEATS = [0, 1, 2, 3, 4];
const PACE = [...steam.pace];
const CLIMB = [...steam.climb];
const FLAME = [...fire.flame];
const GLOW = [...fire.glow];

export function Kettle({ size, heat, still, nudge = 0 }: KettleProps) {
  const scale = size / KETTLE_BOX.width;
  const level = useSharedValue<number>(heat);
  const lick = useSharedValue(0);
  const lidY = useSharedValue(0);
  const lidTilt = useSharedValue(0);
  const breaths = [useSharedValue(1), useSharedValue(1)];

  // Heat moves smoothly between its five settings; everything below reads it.
  useEffect(() => {
    if (still) { cancelAnimation(level); level.value = heat; return; }
    level.value = withTiming(heat, { duration: motion.warmMs, easing: Easing.out(Easing.quad), ...NEVER });
  }, [heat, still, level]);

  const { rise, clock } = useSteamClock(level, !still && heat > 0);

  // Each answer, and each step up in heat, gets a reaction.
  const seen = useRef({ heat, nudge, turn: 0 });
  useEffect(() => {
    const before = seen.current;
    const answered = heat > before.heat || nudge !== before.nudge;
    seen.current = { heat, nudge, turn: before.turn + (answered ? 1 : 0) };
    if (still || !answered) return;
    lick.value = withSequence(
      withTiming(1, { duration: 220, easing: Easing.out(Easing.quad), ...NEVER }),
      withTiming(0, { duration: 1100, easing: Easing.inOut(Easing.quad), ...NEVER }),
    );
    const breath = breaths[seen.current.turn % 2];
    breath.value = 0;
    breath.value = withTiming(1, { duration: steam.breathMs, easing: Easing.out(Easing.quad), ...NEVER });
    // `breaths` is rebuilt each render around the same two shared values.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [heat, nudge, still]);

  // Nearly there: the lid trembles now and then. Boiled: it lifts a hair on the steam and sits down again.
  useEffect(() => {
    cancelAnimation(lidTilt); cancelAnimation(lidY);
    lidTilt.value = 0; lidY.value = 0;
    if (still) return undefined;
    const tick = (to: number) => withTiming(to, { duration: 54, ...NEVER });
    if (heat === 3) lidTilt.value = withRepeat(withSequence(withDelay(2600, tick(0.8)), tick(-0.7), tick(0.8), tick(-0.6), tick(0.5), tick(-0.3), tick(0)), -1, false);
    if (heat === 4) {
      lidY.value = withDelay(150, withSequence(withTiming(-1.6, { duration: 180, easing: Easing.out(Easing.quad), ...NEVER }), withTiming(0, { duration: 220, easing: Easing.in(Easing.quad), ...NEVER })));
      lidTilt.value = withDelay(150, withSequence(tick(0.9), tick(-0.8), tick(0.8), tick(-0.6), tick(0.4), tick(0)));
    }
    return () => { cancelAnimation(lidTilt); cancelAnimation(lidY); };
  }, [heat, still, lidTilt, lidY]);

  const lid = useAnimatedStyle(() => ({ transform: [{ translateY: (lidY.value - Math.abs(lidTilt.value) * 0.5) * scale }, { rotate: `${lidTilt.value}deg` }] }));
  const glow = useAnimatedStyle(() => ({ opacity: interpolate(level.value, HEATS, GLOW) + lick.value * fire.lift }));
  return (
    <View {...decorative} style={{ width: size, height: size * KETTLE_RATIO }}>
      <Piece frame={BURNER_FRAME} scale={scale} style={glow}><Glow /></Piece>
      <Flame set={0} level={level} lick={lick} clock={clock} scale={scale} />
      <Flame set={1} level={level} lick={lick} clock={clock} scale={scale} />
      <Piece frame={BURNER_FRAME} scale={scale}><Burner /></Piece>
      <Piece frame={BODY_FRAME} scale={scale}><KettleBody /></Piece>
      <Piece frame={LID_FRAME} scale={scale} style={lid}><KettleLid /></Piece>
      {WISPS.map((shape, index) => <Wisp key={index} index={index} shape={shape} level={level} rise={rise} still={still} scale={scale} />)}
      <Breath shape={2} progress={breaths[0]} level={level} scale={scale} />
      <Breath shape={0} progress={breaths[1]} level={level} scale={scale} />
    </View>
  );
}

/** Seconds since the fire was lit, and how far the steam has risen: it runs faster as the water heats. */
function useSteamClock(level: SharedValue<number>, running: boolean) {
  const rise = useSharedValue(0);
  const clock = useSharedValue(0);
  const frame = useFrameCallback(({ timeSincePreviousFrame }) => {
    'worklet';
    const dt = Math.min(timeSincePreviousFrame ?? 16, 64) / 1000;
    clock.value += dt;
    rise.value += dt * interpolate(level.value, HEATS, PACE);
  }, false);
  useEffect(() => {
    frame.setActive(running);
    return () => frame.setActive(false);
  }, [running, frame]);
  return { rise, clock };
}

function Flame({ set, level, lick, clock, scale }: { set: 0 | 1; level: SharedValue<number>; lick: SharedValue<number>; clock: SharedValue<number>; scale: number }) {
  const foot = (FLAME_FOOT - FLAME_FRAME[1] - FLAME_FRAME[3] / 2) * scale;
  const style = useAnimatedStyle(() => {
    const flick = 1 + 0.05 * Math.sin(clock.value * (6.1 + set * 1.7) + set * 2) + 0.03 * Math.sin(clock.value * 13 + set);
    const tall = (interpolate(level.value, HEATS, FLAME) + lick.value * fire.lift) * flick;
    return { opacity: Math.min(1, level.value * 2), transform: [{ translateY: foot * (1 - tall) }, { scaleY: Math.max(tall, 0.01) }] };
  });
  return <Piece frame={FLAME_FRAME} scale={scale} style={style}><Flames set={set} /></Piece>;
}

const [MX, MY] = steam.mouth;
/** A wisp's window stands on the mouth of the spout, so it can lengthen from there. */
const WISP_FRAME: Frame = [MX - steam.wide / 2, MY - steam.tall, steam.wide, steam.tall];
const HALF = steam.tall / 2;

function Wisp({ index, shape, level, rise, still, scale }: { index: number; shape: WispShape; level: SharedValue<number>; rise: SharedValue<number>; still: boolean; scale: number }) {
  const style = useAnimatedStyle(() => {
    const at = still ? steam.stillPhase[index] : (rise.value + index * 0.27) % 1;
    const low = Math.min(Math.max(Math.floor(level.value), 0), 4);
    const high = Math.min(low + 1, 4);
    const show = steam.show[low][index] + (steam.show[high][index] - steam.show[low][index]) * (level.value - low);
    // It lengthens out of the spout, lets go, and thins away as it drifts up.
    const tall = 0.32 + 0.68 * (1 - Math.pow(1 - at, 2));
    const lift = Math.pow(at, 1.5) * interpolate(level.value, HEATS, CLIMB);
    return {
      opacity: show * Math.min(1, at * 6) * Math.pow(1 - at, 0.9),
      transform: [
        { translateX: -at * at * 12 * scale }, { translateY: (HALF * (1 - tall) - lift) * scale },
        { rotate: `${Math.sin(at * 3 + index * 1.9) * 5}deg` }, { scaleX: (index === 3 ? -1 : 1) * (0.7 + 0.7 * at) }, { scaleY: tall },
      ],
    };
  });
  return <Piece frame={WISP_FRAME} scale={scale} style={style}><WispArt shape={shape} x={MX} y={MY} /></Piece>;
}

/** The answer to a tap: one fuller breath of steam, over and above what is already rising. */
function Breath({ shape, progress, level, scale }: { shape: WispShape; progress: SharedValue<number>; level: SharedValue<number>; scale: number }) {
  const style = useAnimatedStyle(() => {
    const at = progress.value;
    const tall = 0.3 + 0.75 * Math.sqrt(at);
    return {
      opacity: at <= 0 || at >= 1 ? 0 : (0.8 + level.value * 0.05) * Math.min(1, at * 5) * Math.pow(1 - at, 0.8),
      transform: [{ translateX: -at * 10 * scale }, { translateY: (HALF * (1 - tall) - at * at * 40) * scale }, { scaleX: 1.3 + 1.6 * at }, { scaleY: tall }],
    };
  });
  return <Piece frame={WISP_FRAME} scale={scale} style={style}><WispArt shape={shape} x={MX} y={MY} /></Piece>;
}

/* ---------------- the pour ---------------- */

export const BOILED_RATIO = BOILED_BOX.height / BOILED_BOX.width;
const [SX, SY, , SH] = pour.stream;

/** The kettle lifts off its ring, fills the mug and comes back to rest. Once: what stays is the picture. */
export function BoiledScene({ width, still }: { width: number; still: boolean }) {
  const scale = width / BOILED_BOX.width;
  const k = scale * pour.kettle.scale;
  const [filled, setFilled] = useState(still);
  const lift = useSharedValue(0);
  const fall = useSharedValue(0);
  const level = useSharedValue<number>(still ? 2 : 1);
  const { rise } = useSteamClock(level, !still);
  useEffect(() => {
    if (still) { setFilled(true); return undefined; }
    lift.value = withDelay(320, withSequence(
      withTiming(1, { duration: 560, easing: Easing.inOut(Easing.cubic), ...NEVER }),
      withDelay(480, withTiming(0, { duration: 620, easing: Easing.inOut(Easing.cubic), ...NEVER })),
    ));
    fall.value = withDelay(800, withSequence(withTiming(1, { duration: 200, easing: Easing.in(Easing.quad), ...NEVER }), withDelay(380, withTiming(2, { duration: 180, easing: Easing.in(Easing.quad), ...NEVER }))));
    const timer = setTimeout(() => setFilled(true), 940);
    return () => { clearTimeout(timer); cancelAnimation(lift); cancelAnimation(fall); };
  }, [still, lift, fall]);

  const body = useAnimatedStyle(() => {
    const at = lift.value;
    return {
      transform: [
        { translateX: at * pour.move[0] * scale },
        { translateY: (at * pour.move[1] - Math.sin(at * Math.PI) * pour.arc) * scale },
        { rotate: `${interpolate(at, [0.3, 1], [0, pour.tip], 'clamp')}deg` },
      ],
    };
  });
  const stream = useAnimatedStyle(() => {
    const down = Math.min(fall.value, 1);
    const gone = Math.max(fall.value - 1, 0);
    const size = Math.max(down - gone, 0.001);
    // It grows from the spout, then lets go of it and drops into the mug.
    return { opacity: fall.value > 0 && fall.value < 2 ? 1 : 0, transform: [{ translateY: (gone * SH + (SH * (size - 1)) / 2) * scale }, { scaleY: size }] };
  });
  const steaming = useAnimatedStyle(() => ({ opacity: 1 - Math.min(1, lift.value * 6) }));
  const wide = KETTLE_BOX.width * k;
  const tall = KETTLE_BOX.height * k;
  return (
    <View {...decorative} style={{ width, height: width * BOILED_RATIO }}>
      <View style={[styles.layer, { left: pour.mug.x * scale, top: pour.mug.y * scale }]}><Mug size={pour.mug.width * scale} full={filled} still={still} /></View>
      <Piece frame={pour.stream} scale={scale} style={stream}><Stream /></Piece>
      <View style={[styles.layer, { left: pour.kettle.x * scale, top: pour.kettle.y * scale, width: wide, height: tall }]}>
        <Piece frame={BURNER_FRAME} scale={k}><Burner /></Piece>
        <Reanimated.View style={[StyleSheet.absoluteFill, body]}>
          <Piece frame={BODY_FRAME} scale={k}><KettleBody /></Piece>
          <Piece frame={LID_FRAME} scale={k}><KettleLid /></Piece>
        </Reanimated.View>
        <Reanimated.View style={[StyleSheet.absoluteFill, steaming]}>
          {WISPS.slice(0, 3).map((shape, index) => <Wisp key={index} index={index} shape={shape} level={level} rise={rise} still={still} scale={k} />)}
        </Reanimated.View>
      </View>
    </View>
  );
}

/** A thin, clear stream that narrows as it falls. */
function Stream() {
  return (
    <G>
      <Path d={`M${SX + 2} ${SY + 1}C${SX + 7} ${SY + 1} ${SX + 10.6} ${SY + 7} ${SX + 11} ${SY + 16}L${SX + 10.2} ${SY + SH}H${SX + 7.4}L${SX + 6.6} ${SY + 18}C${SX + 6.4} ${SY + 10} ${SX + 5} ${SY + 6.4} ${SX + 1} ${SY + 5}Z`} fill={china.pour} />
      <Path d={`M${SX + 10.4} ${SY + 12}L${SX + 9.6} ${SY + SH - 1}`} stroke={china.pourEdge} strokeWidth={0.9} strokeLinecap="round" />
      <Path d={`M${SX + 8} ${SY + 12}L${SX + 8.4} ${SY + SH - 3}`} stroke={china.pourLit} strokeWidth={0.9} strokeLinecap="round" />
    </G>
  );
}

const styles = StyleSheet.create({ layer: { position: 'absolute' } });
