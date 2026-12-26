// The kettle on its ring. It answers every tap: a soft squash and one more puff. Steam comes from one clock that runs
// faster as it heats, so a change of heat never makes a puff jump.
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Reanimated, {
  cancelAnimation, Easing, interpolate, ReduceMotion, useAnimatedStyle, useFrameCallback, useSharedValue, withDelay, withRepeat, withSequence, withSpring, withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { G, Path } from 'react-native-svg';
import { motion } from '../tokens';
import { BODY_FRAME, Burner, BURNER_FRAME, Flames, KettleBody, KettleLid, LID_FRAME, Ring } from './KettleArt';
import { Mug } from './Mug';
import { decorative, Piece, SteamArt, type Frame } from './Piece';
import type { SteamShape } from './steam';
import { BOILED_BOX, china, fire, KETTLE_BOX, pour, steam } from './tokens';

export const KETTLE_RATIO = KETTLE_BOX.height / KETTLE_BOX.width;
export type Heat = 0 | 1 | 2 | 3 | 4;
export type KettleProps = { size: number; heat: Heat; still: boolean; nudge?: number };

const NEVER = { reduceMotion: ReduceMotion.Never } as const;
const FLAME_FRAME: Frame = [44, 262, 150, 30];
const PUFFS: readonly SteamShape[] = ['puffA', 'puffC', 'puffB', 'puffC', 'puffA'];
const HEATS = [0, 1, 2, 3, 4];
const PACE = [...steam.pace];
const CLIMB = [...steam.climb];
const FLAME = [...fire.flame];
const RING = [...fire.ring];

export function Kettle({ size, heat, still, nudge = 0 }: KettleProps) {
  const scale = size / KETTLE_BOX.width;
  const level = useSharedValue<number>(heat);
  const surge = useSharedValue(0);
  const squash = useSharedValue(0);
  const lidY = useSharedValue(0);
  const lidTilt = useSharedValue(0);
  const extra = [useSharedValue(1), useSharedValue(1)];

  // Heat moves smoothly between its five settings; everything below reads it.
  useEffect(() => {
    if (still) { cancelAnimation(level); level.value = heat; return; }
    level.value = withTiming(heat, { duration: motion.warmMs, easing: Easing.out(Easing.quad), ...NEVER });
  }, [heat, still, level]);

  const { rise, clock } = useSteamClock(level, surge, !still && heat > 0);

  // Each answer, and each step up in heat, gets a reaction.
  const seen = useRef({ heat, nudge, turn: 0 });
  useEffect(() => {
    const before = seen.current;
    const warmer = heat > before.heat;
    const told = nudge !== before.nudge;
    seen.current = { heat, nudge, turn: before.turn + (warmer || told ? 1 : 0) };
    if (still || !(warmer || told)) return;
    squash.value = withSequence(
      withTiming(1, { duration: 110, easing: Easing.out(Easing.quad), ...NEVER }),
      withSpring(0, { stiffness: 230, damping: 17, mass: 0.9, ...NEVER }),
    );
    const puff = extra[seen.current.turn % 2];
    puff.value = 0;
    puff.value = withDelay(110, withTiming(1, { duration: 1700, easing: Easing.out(Easing.quad), ...NEVER }));
    if (heat === 4 && warmer) surge.value = withSequence(withTiming(1, { duration: 260, ...NEVER }), withTiming(0, { duration: 1900, easing: Easing.inOut(Easing.quad), ...NEVER }));
    // `extra` is rebuilt each render around the same two shared values.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [heat, nudge, still]);

  // Nearly there: the lid chatters in short bursts. Boiled: it hops once and sits down again.
  useEffect(() => {
    cancelAnimation(lidTilt); cancelAnimation(lidY);
    lidTilt.value = 0; lidY.value = 0;
    if (still) return undefined;
    const tick = (to: number) => withTiming(to, { duration: 62, ...NEVER });
    if (heat === 3) lidTilt.value = withRepeat(withSequence(withDelay(1500, tick(1)), tick(-0.9), tick(1), tick(-0.8), tick(0.7), tick(-0.5), tick(0.3), tick(0)), -1, false);
    if (heat === 4) {
      lidY.value = withDelay(150, withSequence(withTiming(-1, { duration: 210, easing: Easing.out(Easing.quad), ...NEVER }), withTiming(0, { duration: 190, easing: Easing.in(Easing.quad), ...NEVER }), withTiming(-0.24, { duration: 100, ...NEVER }), withTiming(0, { duration: 100, ...NEVER })));
      lidTilt.value = withDelay(150, withSequence(withTiming(-4.5, { duration: 210, ...NEVER }), withTiming(2.4, { duration: 190, ...NEVER }), withTiming(0, { duration: 200, ...NEVER })));
    }
    return () => { cancelAnimation(lidTilt); cancelAnimation(lidY); };
  }, [heat, still, lidTilt, lidY]);

  const [, by, , bh] = BODY_FRAME;
  const reach = (by + bh - KETTLE_BOX.height / 2) * scale;
  const body = useAnimatedStyle(() => {
    // Held to its range, so a slow frame can never stretch the kettle.
    const give = Math.min(Math.max(squash.value, -0.3), 1);
    const sy = 1 - 0.05 * give;
    return { transform: [{ translateY: reach * (1 - sy) }, { scaleX: 1 + 0.03 * give }, { scaleY: sy }] };
  });
  const lid = useAnimatedStyle(() => ({ transform: [{ translateY: (lidY.value * 20 - Math.abs(lidTilt.value) * 0.7 - squash.value * 2) * scale }, { rotate: `${lidTilt.value * 1.7}deg` }] }));
  const ring = useAnimatedStyle(() => ({ opacity: interpolate(level.value, HEATS, RING) }));
  return (
    <View {...decorative} style={{ width: size, height: size * KETTLE_RATIO }}>
      <Piece frame={BURNER_FRAME} scale={scale}><Burner /></Piece>
      <Piece frame={BURNER_FRAME} scale={scale} style={ring}><Ring /></Piece>
      <Reanimated.View style={[StyleSheet.absoluteFill, body]}>
        <Piece frame={BODY_FRAME} scale={scale}><KettleBody /></Piece>
        <Piece frame={LID_FRAME} scale={scale} style={lid}><KettleLid /></Piece>
      </Reanimated.View>
      <Flame set={0} level={level} clock={clock} scale={scale} />
      <Flame set={1} level={level} clock={clock} scale={scale} />
      {PUFFS.map((shape, index) => <Puff key={index} index={index} shape={shape} level={level} rise={rise} surge={surge} still={still} scale={scale} />)}
      <ExtraPuff shape="puffB" progress={extra[0]} level={level} scale={scale} side={-1} />
      <ExtraPuff shape="puffA" progress={extra[1]} level={level} scale={scale} side={1} />
    </View>
  );
}

/** Seconds since the fire was lit, and how far the steam has risen: it runs faster as the water heats. */
function useSteamClock(level: SharedValue<number>, surge: SharedValue<number>, running: boolean) {
  const rise = useSharedValue(0);
  const clock = useSharedValue(0);
  const frame = useFrameCallback(({ timeSincePreviousFrame }) => {
    'worklet';
    const dt = Math.min(timeSincePreviousFrame ?? 16, 64) / 1000;
    clock.value += dt;
    rise.value += dt * (interpolate(level.value, HEATS, PACE) + surge.value * 0.5);
  }, false);
  useEffect(() => {
    frame.setActive(running);
    return () => frame.setActive(false);
  }, [running, frame]);
  return { rise, clock };
}

function Flame({ set, level, clock, scale }: { set: 0 | 1; level: SharedValue<number>; clock: SharedValue<number>; scale: number }) {
  const half = (288 - FLAME_FRAME[1] - FLAME_FRAME[3] / 2) * scale;
  const style = useAnimatedStyle(() => {
    const flick = 1 + 0.13 * Math.sin(clock.value * (7.3 + set * 2.1) + set * 2) + 0.07 * Math.sin(clock.value * 17 + set);
    const tall = interpolate(level.value, HEATS, FLAME) * flick;
    return { opacity: Math.min(1, level.value * 2), transform: [{ translateY: half * (1 - tall) }, { scaleY: Math.max(tall, 0.01) }] };
  });
  return <Piece frame={FLAME_FRAME} scale={scale} style={style}><Flames set={set} /></Piece>;
}

const [MX, MY] = steam.mouth;
const P = steam.puff;
/** A puff's window is centred on the mouth of the spout, so its view transform starts from there. */
const PUFF_FRAME: Frame = [MX - P / 2, MY - P / 2, P, P];
const PuffArt = ({ shape }: { shape: SteamShape }) => <SteamArt shape={shape} x={MX - P / 2} y={MY - P / 2} scale={P / 100} />;

function Puff({ index, shape, level, rise, surge, still, scale }: { index: number; shape: SteamShape; level: SharedValue<number>; rise: SharedValue<number>; surge: SharedValue<number>; still: boolean; scale: number }) {
  const style = useAnimatedStyle(() => {
    const at = still ? steam.stillPhase[index] : (rise.value + index * 0.2) % 1;
    // The heat springs, so it can dip a little under 0 or over 4.
    const low = Math.min(Math.max(Math.floor(level.value), 0), 4);
    const high = Math.min(low + 1, 4);
    const grow = steam.grow[low][index] + (steam.grow[high][index] - steam.grow[low][index]) * (level.value - low);
    const climb = interpolate(level.value, HEATS, CLIMB) * (1 + surge.value * 0.12);
    const lift = 1 - Math.pow(1 - at, 1.55);
    const sway = Math.sin(at * 5.2 + index * 1.7) * 9 * at;
    // Bubbles out of the mouth, swells, then thins away while still growing.
    const size = grow * (0.16 + 0.84 * Math.pow(at, 0.62)) * (1 + surge.value * 0.2);
    const wobble = 1 + 0.05 * Math.sin(at * 19 + index);
    return {
      opacity: grow < 0.02 ? 0 : Math.min(1, at * 9) * Math.min(1, Math.max(0, (1 - at) * 2.7)),
      transform: [
        { translateX: (sway - at * 30) * scale }, { translateY: -lift * climb * scale },
        { rotate: `${(index % 2 ? 1 : -1) * at * 34}deg` }, { scaleX: size * wobble }, { scaleY: size / wobble },
      ],
    };
  });
  return <Piece frame={PUFF_FRAME} scale={scale} style={style}><PuffArt shape={shape} /></Piece>;
}

/** The answer to a tap: one bigger bubble of steam that hurries up past the others. */
function ExtraPuff({ shape, progress, level, scale, side }: { shape: SteamShape; progress: SharedValue<number>; level: SharedValue<number>; scale: number; side: number }) {
  const style = useAnimatedStyle(() => {
    const at = progress.value;
    const size = (0.62 + level.value * 0.1) * (0.1 + 0.9 * Math.pow(at, 0.5)) * (1 + 0.1 * Math.sin(at * 14) * (1 - at));
    return {
      opacity: at <= 0 || at >= 1 ? 0 : Math.min(1, at * 14) * Math.min(1, (1 - at) * 2.6),
      transform: [{ translateX: (Math.sin(at * 6) * 7 * side - at * 18) * scale }, { translateY: -at * 142 * scale }, { rotate: `${side * at * 26}deg` }, { scale: size }],
    };
  });
  return <Piece frame={PUFF_FRAME} scale={scale} style={style}><PuffArt shape={shape} /></Piece>;
}

/* ---------------- the pour ---------------- */

export const BOILED_RATIO = BOILED_BOX.height / BOILED_BOX.width;
const [SX, SY, SW, SH] = pour.stream;

/** The kettle lifts off its ring, fills the mug and comes back to rest. Once: what stays is the picture. */
export function BoiledScene({ width, still }: { width: number; still: boolean }) {
  const scale = width / BOILED_BOX.width;
  const k = scale * pour.kettle.scale;
  const [filled, setFilled] = useState(still);
  const lift = useSharedValue(0);
  const fall = useSharedValue(0);
  const squash = useSharedValue(0);
  const level = useSharedValue<number>(still ? 2 : 1);
  const surge = useSharedValue(0);
  const { rise } = useSteamClock(level, surge, !still);
  useEffect(() => {
    if (still) { setFilled(true); return undefined; }
    lift.value = withDelay(320, withSequence(
      withTiming(1, { duration: 560, easing: Easing.inOut(Easing.cubic), ...NEVER }),
      withDelay(480, withTiming(0, { duration: 620, easing: Easing.inOut(Easing.cubic), ...NEVER })),
    ));
    fall.value = withDelay(800, withSequence(withTiming(1, { duration: 200, easing: Easing.in(Easing.quad), ...NEVER }), withDelay(380, withTiming(2, { duration: 180, easing: Easing.in(Easing.quad), ...NEVER }))));
    squash.value = withDelay(1950, withSequence(withTiming(1, { duration: 90, ...NEVER }), withSpring(0, { stiffness: 230, damping: 18, mass: 0.9, ...NEVER })));
    const timer = setTimeout(() => setFilled(true), 940);
    return () => { clearTimeout(timer); cancelAnimation(lift); cancelAnimation(fall); cancelAnimation(squash); };
  }, [still, lift, fall, squash]);

  const [, by, , bh] = BODY_FRAME;
  const reach = (by + bh - KETTLE_BOX.height / 2) * k;
  const body = useAnimatedStyle(() => {
    const at = lift.value;
    const sy = 1 - 0.06 * squash.value;
    return {
      transform: [
        { translateX: at * pour.move[0] * scale },
        { translateY: (at * pour.move[1] - Math.sin(at * Math.PI) * pour.arc) * scale + reach * (1 - sy) },
        { rotate: `${interpolate(at, [0.3, 1], [0, pour.tip], 'clamp')}deg` }, { scaleX: 1 + 0.04 * squash.value }, { scaleY: sy },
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
          {PUFFS.slice(0, still ? 3 : 1).map((shape, index) => <Puff key={index} index={index} shape={shape} level={level} rise={rise} surge={surge} still={still} scale={k} />)}
        </Reanimated.View>
      </View>
    </View>
  );
}

function Stream() {
  return (
    <G>
      <Path d={`M${SX + 3} ${SY}C${SX + 7} ${SY - 1} ${SX + 11} ${SY + 6} ${SX + 11.5} ${SY + 16}L${SX + 11} ${SY + SH}C${SX + 9} ${SY + SH + 1} ${SX + 6.5} ${SY + SH + 1} ${SX + 5} ${SY + SH}L${SX + 5} ${SY + 18}C${SX + 5} ${SY + 10} ${SX + 4.5} ${SY + 6} ${SX + 1} ${SY + 5}Z`} fill={china.pour} />
      <Path d={`M${SX + 6.5} ${SY + 10}L${SX + 7} ${SY + SH - 4}`} stroke={china.pourLit} strokeWidth={1.8} strokeLinecap="round" />
    </G>
  );
}

const styles = StyleSheet.create({ layer: { position: 'absolute' } });
