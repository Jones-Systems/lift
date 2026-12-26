import { useEffect, useId, useState, type ReactNode } from 'react';
import { StyleSheet, View, useWindowDimensions, type StyleProp, type ViewStyle } from 'react-native';
import Animated, {
  cancelAnimation, Easing, useAnimatedReaction, useAnimatedStyle, useDerivedValue, useSharedValue, withTiming,
} from 'react-native-reanimated';
import Svg, { Defs, Ellipse, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import { scheduleOnRN } from 'react-native-worklets';
import { figureCycleMs, PaperFigure } from '../../../../features/shared/illustration';
import { useReduceMotion } from '../../../../features/shared/motionProvider';
import { useAppActive } from '../../../../features/training/useAppActive';
import { PlannedGrip } from '../../../athlete/PlannedGrip';
import { FIGURE_FLOOR } from '../../../athlete3d/stage';
import { useAthleteLoaded } from '../../../athlete3d/Turntable';
import type { Entry, Move } from '../../../contract';
import { BodyCredit, canTurn, Turnable } from '../Turnable';
import { theme, useGutter, useLarge } from '../ui';
import { between, glide, useFrom, type Carry } from './carry';
import { SunFan } from './SunFan';
import { d, fan, light, sea } from './tokens';

const lying = ['bridge', 'press', 'deadbug', 'push', 'plank'];

/** Hills and a strip of sea across the full width, cut from paper. `height` is the band they fill, from the bottom up. */
export function Landscape({ width, height }: { width: number; height: number }) {
  const y = (share: number) => height * share;
  const x = (share: number) => width * share;
  return (
    <Svg width={width} height={height} style={s.ground}>
      <Path fill={sea.hillFar} d={`M0 ${y(0.3)}Q${x(0.2)} ${y(-0.02)} ${x(0.44)} ${y(0.24)}T${width} ${y(0.12)}V${height}H0Z`} />
      <Path fill={sea.hill} d={`M0 ${y(0.44)}Q${x(0.16)} ${y(0.24)} ${x(0.36)} ${y(0.4)}Q${x(0.72)} ${y(0.12)} ${width} ${y(0.38)}V${height}H0Z`} />
      <Path fill={light.water} d={`M0 ${y(0.56)}Q${x(0.22)} ${y(0.42)} ${x(0.5)} ${y(0.53)}T${width} ${y(0.48)}V${height}H0Z`} />
      <Path fill={sea.near} d={`M0 ${y(0.74)}Q${x(0.3)} ${y(0.62)} ${x(0.56)} ${y(0.7)}T${width} ${y(0.68)}V${height}H0Z`} />
    </Svg>
  );
}

/** The dawn behind a scene: paper at the top, warm light where the sun stands. */
export function Sky({ width, height }: { width: number; height: number }) {
  const id = `sky${useId().replace(/[^A-Za-z0-9_-]/g, '')}`;
  return (
    <Svg width={width} height={height} style={s.sky}>
      <Defs>
        <LinearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={theme.paper} />
          <Stop offset="0.55" stopColor={light.halo} />
          <Stop offset="1" stopColor={light.butter} />
        </LinearGradient>
      </Defs>
      <Rect width={width} height={height} fill={`url(#${id})`} />
    </Svg>
  );
}

/**
 * Plays a movement once per cue, then stands still until `again` asks for it. `rep` tells which cue it is showing.
 * The turnable figure keeps its own time, so with `turnable` it counts the repeats once it can show.
 */
export function useDemo(move: Move, reps: number, enabled: boolean, turnable = false) {
  const reduced = useReduceMotion();
  const active = useAppActive();
  const loaded = useAthleteLoaded();
  const played = useSharedValue(0);
  const [rep, setRep] = useState(0);
  const [round, setRound] = useState(0);
  const still = reduced || figureCycleMs(move.movement) <= 1000 && move.movement === 'stand';
  const turns = turnable && loaded && canTurn(move);
  const running = enabled && active && !still && rep < reps;
  useEffect(() => {
    if (!running || turns) return;
    const left = reps - played.value;
    played.value = withTiming(reps, { duration: left * figureCycleMs(move.movement), easing: Easing.linear });
    return () => cancelAnimation(played);
  }, [move.movement, played, reps, round, running, turns]);
  useAnimatedReaction(() => Math.floor(played.value), (now, was) => {
    if (was !== null && now !== was) scheduleOnRN(setRep, now);
  });
  const progress = useDerivedValue(() => played.value % 1);
  return {
    progress, still, running, turns, rep: Math.min(rep, reps - 1), over: !still && rep >= reps,
    shown: () => setRep(count => count + 1),
    again: () => { cancelAnimation(played); played.value = 0; setRep(0); setRound(count => count + 1); },
  };
}
type Demo = ReturnType<typeof useDemo>;

/** The moving figure on Dawn's sunrise. The rays behind it are the sets logged so far. */
export function Stage({ move, kg, entries, total, demo, least, overlap = 0, turnable, carry, children, style }: {
  move: Move; kg: number; entries: readonly Entry[]; total: number; demo: Demo; least: number;
  /** How far the ground runs on beneath whatever comes after the stage. */
  overlap?: number;
  /** Lets a finger turn the figure. Only one figure in the app can be turned at a time. */
  turnable?: boolean;
  /** Takes the sun, the water and the figure over from a rest, and hands them on to the next one. */
  carry?: Carry; children?: ReactNode; style?: StyleProp<ViewStyle>;
}) {
  const window = useWindowDimensions();
  const gutter = useGutter();
  const from = useFrom('set', carry);
  const [box, setBox] = useState(carry?.boxes.set ?? { width: window.width, height: least, top: 0 });
  const { width, top } = box;
  const height = Math.max(box.height, least);
  const unit = Math.min(width / 380, height / 296);
  const low = lying.includes(move.movement);
  // Lying figures use the lower two thirds of their square, so they may be drawn larger than the stage is tall.
  const figure = Math.min(width * (low ? 0.94 : 0.98), (height * 0.97) / (low ? 0.72 : 0.97));
  const band = height * 0.42;
  const sun = height * 0.98 - 92 * unit;
  const water = height - band + (band + overlap) * 0.52;
  // The licence line of the turnable figure stands under its feet. Larger words get a line below the stage instead.
  const credited = turnable && !useLarge() && canTurn(move);
  const lift = Math.max(height * 0.02, credited ? d.type.credit.lineHeight + d.gap.xs - (low ? 0 : figure * FIGURE_FLOOR) : 0);
  const centre = height - lift - figure / 2;
  const reach = from ? top : 0;

  const came = useSharedValue(from ? 0 : 1);
  useEffect(() => {
    came.value = withTiming(1, { duration: 820, easing: glide });
    return () => cancelAnimation(came);
  }, [came]);
  useEffect(() => {
    if (!carry) return;
    carry.scene = 'set';
    carry.figure = { moveId: move.id, x: width / 2, y: top + centre, size: figure };
    carry.sky = () => ({ sun: between(from?.sun ?? top + sun, top + sun, came.value), unit, water: top + water, dusk: 0 });
  });
  const walked = from?.figure?.moveId === move.id ? from.figure : undefined;
  const rising = useAnimatedStyle(() => ({
    transform: [{ translateY: from ? between(from.sun - top - sun, 0, came.value) : 0 }, { scale: from ? between(from.unit / unit, 1, came.value) : 1 }],
  }));
  const ebbing = useAnimatedStyle(() => ({ transform: [{ translateY: from ? between(from.water - top - water, 0, came.value) : 0 }] }));
  const dawning = useAnimatedStyle(() => ({ opacity: from ? between(from.dusk, 0, came.value) : 0 }));
  const stepping = useAnimatedStyle(() => ({
    transform: walked ? [
      { translateX: between(walked.x - width / 2, 0, came.value) }, { translateY: between(walked.y - top - centre, 0, came.value) },
      { scale: between(walked.size / figure, 1, came.value) },
    ] : [{ translateY: from ? between(figure * 0.12, 0, came.value) : 0 }],
  }));

  const label = `${move.name} demonstration`;
  const flat = <PaperFigure movement={move.movement} size={figure} state="demo" progress={demo.progress} testID="workout-figure" label={label} />;
  return (
    <View style={[s.stage, { minHeight: least }, style]} onLayout={({ nativeEvent: { layout } }) => {
      if (!layout.width || !layout.height || (layout.width === box.width && layout.height === box.height && layout.y === box.top)) return;
      const now = { width: layout.width, height: layout.height, top: layout.y };
      if (carry) carry.boxes.set = now;
      setBox(now);
    }}>
      {/* A sun that comes down from a rest starts above the stage, so the picture reaches up to the top of the page. */}
      <View pointerEvents="none" style={[s.scene, { top: -reach, bottom: -overlap }]}>
        <View style={[StyleSheet.absoluteFill, { top: reach }]}>
          <Sky width={width} height={height + overlap} />
          {from && <Animated.View style={[StyleSheet.absoluteFill, s.dusk, dawning]} />}
          <Animated.View style={[s.sun, { left: (width - fan.width * unit) / 2, top: sun - fan.y * unit, transformOrigin: `${fan.x * unit}px ${fan.y * unit}px` }, rising]}>
            <SunFan unit={unit} entries={entries} total={total} still />
          </Animated.View>
          <Animated.View style={[s.band, { top: height - band, height: band + overlap }, ebbing]}>
            <Landscape width={width} height={band + overlap} />
            {from && <View style={[s.deep, { top: band + overlap - d.gap.hair, height }]} />}
          </Animated.View>
          <Svg width={width} height={height + overlap} style={s.sky}>
            <Ellipse cx={width / 2} cy={height - lift - figure * FIGURE_FLOOR * 0.6} rx={figure * 0.52} ry={Math.max(7, figure * 0.036)} fill={sea.deep} opacity={0.5} />
          </Svg>
        </View>
      </View>
      <Animated.View pointerEvents={turnable ? 'box-none' : 'none'} style={[s.figure, { left: (width - figure) / 2, bottom: lift, width: figure, height: figure }, stepping]}>
        <PlannedGrip move={{ ...move, kg }}>
          {turnable ? (
            <Turnable move={move} kg={kg} size={figure} playing={demo.running} rounds={demo.rep + 1} onDone={demo.shown} label={label}
              corner={{ right: gutter - (width - figure) / 2, bottom: low ? figure * 0.42 : d.gap.sm }}>{flat}</Turnable>
          ) : flat}
        </PlannedGrip>
      </Animated.View>
      {credited && <View pointerEvents="none" style={s.credit}><BodyCredit /></View>}
      {children}
    </View>
  );
}

const s = StyleSheet.create({
  stage: { flexGrow: 1, flexShrink: 1, alignSelf: 'stretch' },
  scene: { position: 'absolute', left: 0, right: 0, overflow: 'hidden' },
  sky: { position: 'absolute', left: 0, top: 0 },
  dusk: { backgroundColor: sea.duskLow },
  ground: { position: 'absolute', left: 0, bottom: 0 },
  band: { position: 'absolute', left: 0, right: 0 },
  deep: { position: 'absolute', left: 0, right: 0, backgroundColor: sea.near },
  sun: { position: 'absolute' },
  figure: { position: 'absolute' },
  credit: { position: 'absolute', left: 0, right: 0, bottom: 0 },
});
