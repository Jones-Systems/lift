import { useEffect, useId, useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, View, useWindowDimensions, type StyleProp, type ViewStyle } from 'react-native';
import { cancelAnimation, Easing, useAnimatedReaction, useDerivedValue, useSharedValue, withTiming } from 'react-native-reanimated';
import Svg, { Defs, Ellipse, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import { scheduleOnRN } from 'react-native-worklets';
import { figureCycleMs, PaperFigure } from '../../../../features/shared/illustration';
import { useReduceMotion } from '../../../../features/shared/motionProvider';
import { useAppActive } from '../../../../features/training/useAppActive';
import { PlannedGrip } from '../../../athlete/PlannedGrip';
import type { Entry, Move } from '../../../contract';
import { theme } from '../ui';
import { SunFan } from './SunFan';
import { fan, light, sea } from './tokens';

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

/** Plays a movement once per cue, then stands still until `again` asks for it. `rep` tells which cue it is showing. */
export function useDemo(move: Move, reps: number, enabled: boolean) {
  const reduced = useReduceMotion();
  const active = useAppActive();
  const played = useSharedValue(0);
  const [rep, setRep] = useState(0);
  const [round, setRound] = useState(0);
  const still = reduced || figureCycleMs(move.movement) <= 1000 && move.movement === 'stand';
  const running = enabled && active && !still && rep < reps;
  useEffect(() => {
    if (!running) return;
    const left = reps - played.value;
    played.value = withTiming(reps, { duration: left * figureCycleMs(move.movement), easing: Easing.linear });
    return () => cancelAnimation(played);
  }, [move.movement, played, reps, round, running]);
  useAnimatedReaction(() => Math.floor(played.value), (now, was) => {
    if (was !== null && now !== was) scheduleOnRN(setRep, now);
  });
  const progress = useDerivedValue(() => played.value % 1);
  return {
    progress, still, rep: Math.min(rep, reps - 1), over: !still && rep >= reps,
    again: () => { cancelAnimation(played); played.value = 0; setRep(0); setRound(count => count + 1); },
  };
}
export type Demo = ReturnType<typeof useDemo>;

/** The moving figure on Dawn's sunrise. The rays behind it are the sets logged so far. */
export function Stage({ move, kg, entries, total, demo, least, overlap = 0, children, style }: {
  move: Move; kg: number; entries: readonly Entry[]; total: number; demo: Demo; least: number;
  /** How far the ground runs on beneath whatever comes after the stage. */
  overlap?: number; children?: ReactNode; style?: StyleProp<ViewStyle>;
}) {
  const window = useWindowDimensions();
  const [box, setBox] = useState({ width: window.width, height: least });
  const { width } = box;
  const height = Math.max(box.height, least);
  const unit = Math.min(width / 380, height / 296);
  const low = lying.includes(move.movement);
  // Lying figures use the lower two thirds of their square, so they may be drawn larger than the stage is tall.
  const figure = Math.min(width * (low ? 0.94 : 0.98), (height * 0.97) / (low ? 0.72 : 0.97));
  const band = height * 0.42;
  return (
    <View style={[s.stage, { minHeight: least }, style]} onLayout={({ nativeEvent: { layout } }) => {
      if (layout.width && layout.height && (layout.width !== box.width || layout.height !== box.height)) setBox({ width: layout.width, height: layout.height });
    }}>
      <View pointerEvents="none" style={[s.scene, { bottom: -overlap }]}>
        <Sky width={width} height={height + overlap} />
        <View style={[s.sun, { left: (width - fan.width * unit) / 2, top: height * 0.98 - (fan.y + 92) * unit }]}>
          <SunFan unit={unit} entries={entries} total={total} still />
        </View>
        <View style={[s.band, { top: height - band, height: band + overlap }]}><Landscape width={width} height={band + overlap} /></View>
        <Svg width={width} height={height + overlap} style={s.sky}>
          <Ellipse cx={width / 2} cy={height * 0.955} rx={figure * 0.52} ry={Math.max(7, figure * 0.036)} fill={sea.deep} opacity={0.5} />
        </Svg>
      </View>
      <View pointerEvents="none" style={[s.figure, { left: (width - figure) / 2, bottom: height * 0.02, width: figure, height: figure }]}>
        <PlannedGrip move={{ ...move, kg }}>
          <PaperFigure movement={move.movement} size={figure} state="demo" progress={demo.progress} testID="workout-figure"
            label={`${move.name} demonstration`} />
        </PlannedGrip>
      </View>
      {!demo.still && <Pressable accessible={false} importantForAccessibility="no" onPress={demo.again} style={StyleSheet.absoluteFill} />}
      {children}
    </View>
  );
}

const s = StyleSheet.create({
  stage: { flexGrow: 1, flexShrink: 1, alignSelf: 'stretch' },
  scene: { position: 'absolute', left: 0, right: 0, top: 0, overflow: 'hidden' },
  sky: { position: 'absolute', left: 0, top: 0 },
  ground: { position: 'absolute', left: 0, bottom: 0 },
  band: { position: 'absolute', left: 0, right: 0 },
  sun: { position: 'absolute' },
  figure: { position: 'absolute' },
});
