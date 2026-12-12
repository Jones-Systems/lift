import { useEffect, useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import { cancelAnimation, useSharedValue, withTiming } from 'react-native-reanimated';
import Svg, { Circle, G, Path } from 'react-native-svg';
import { useAppActive } from '../../features/onboarding/v3/useAppActive';
import { figureCycleMs, figureDemoCycles, PaperFigure, type FigureMovement } from '../../features/shared/illustration';
import { motionEasing, timingConfig } from '../../features/shared/motion';
import { MotionProvider, useReduceMotion } from '../../features/shared/motionProvider';
import type { SceneProps } from '../contract';
import { colors, theme, useColumn } from './print';

type Kind = SceneProps['kind'];

// An inclined bend, printed in three inks with the paper left visible between lanes.
function Bend({ y, tilt, radius, weight, cool = false }: {
  y: number; tilt: number; radius: number; weight: number; cool?: boolean;
}) {
  const inks = cool ? [colors.denim, colors.pool, colors.pool] : [colors.tomato, colors.tomato, colors.peach];
  return (
    <G rotation={tilt} origin={`0, ${y}`}>
      {inks.map((ink, i) => {
        const r = radius - i * (weight + 3);
        return (
          <Path key={i} d={`M1400 ${y-r} H-34 A${r} ${r} 0 0 0 -34 ${y+r} H1400`}
            stroke={ink} strokeWidth={weight} fill="none" />
        );
      })}
      <Path d={`M124 ${y+radius+weight} l13 ${-3*weight-10} m-2 ${3*weight+10} l13 ${-3*weight-10}`}
        stroke={theme.paper} strokeWidth={4} />
    </G>
  );
}

function Burst() {
  return (
    <>
      <Circle cx={0} cy={146} r={94} fill={colors.mustard} />
      <Path d="M-110 62l-26-28 M-120 95l-50-18 M-130 130l-28-2 M115 77l30-29 M126 117l50-12 M122 155l30 6"
        strokeWidth={10} stroke={colors.tomato} />
    </>
  );
}

function Print({ kind }: { kind: Kind }) {
  switch (kind) {
    case 'welcome':
      return (
        <>
          <Bend y={158} tilt={-15} radius={102} weight={22} />
          <Circle cx={28} cy={147} r={103} fill={colors.pool} />
          <Circle cx={76} cy={100} r={45} fill={colors.mustard} />
          <Path d="M-166 103h-45m38 16h-92m90 16h-28" stroke={theme.ink} strokeWidth={6} />
          <Path d="M98 66l16-31m2 47 38-35m-27 54 24-9" stroke={theme.ink} strokeWidth={7} />
        </>
      );
    case 'today':
      return (
        <>
          <Bend y={161} tilt={-16} radius={96} weight={17} />
          <Circle cx={8} cy={145} r={94} fill={colors.pool} />
          <Path d="M86 128l36-78h16l-36 78zm26 0 36-78h16l-36 78z" fill={colors.mustard} />
        </>
      );
    case 'practice':
      return (
        <>
          <Circle cx={0} cy={164} r={105} fill={colors.pool} />
          <Path d="M-156 202h-124m134 21h-198m500-21h124m-134 21h198" stroke={colors.peach} strokeWidth={10} />
        </>
      );
    case 'workout':
      return (
        <>
          <Path d="M-145 251H-1400M145 251H1400" stroke={colors.pool} strokeWidth={6} />
          <Path d="M-170 246v-20m-19 20v-10m-19 10v-10m-19 10v-20M170 246v-20m19 20v-10m19 10v-10m19 10v-20"
            stroke={colors.denim} strokeWidth={4} />
        </>
      );
    case 'ready':
      return <Burst />;
    case 'recap':
      return <><Bend y={153} tilt={-9} radius={83} weight={12} cool /><Burst /></>;
    case 'community':
      return (
        <>
          <Bend y={176} tilt={0} radius={85} weight={14} cool />
          <Circle cx={-104} cy={145} r={74} fill={colors.peach} />
          <Circle cx={86} cy={120} r={92} fill={colors.mustard} />
        </>
      );
    case 'progress':
      return (
        <>
          <Path d="M-1400 260H-234C-68 260 42 52 220 52H1400" stroke={colors.peach} strokeWidth={22} fill="none" />
          <Path d="M-1400 290H-234C-68 290 42 82 220 82H1400" stroke={colors.tomato} strokeWidth={22} fill="none" />
        </>
      );
    case 'plan':
      return <Bend y={150} tilt={-8} radius={88} weight={13} cool />;
  }
}

function Athlete({ kind, count = 0, movement, size, reduced }: {
  kind: Kind; count?: number; movement: FigureMovement; size: number; reduced: boolean;
}) {
  const active = useAppActive();
  const phase = useSharedValue(0);
  const finish = kind === 'ready' || (kind === 'recap' && count > 0);
  const demo = active && !reduced && movement !== 'stand' &&
    (kind === 'welcome' || kind === 'today' || kind === 'workout' || (kind === 'practice' && count > 0));
  const reps = kind === 'workout' ? figureDemoCycles(movement) ?? 2 : 1;
  const practice = kind === 'practice' ? count : 0;
  const previous = useRef(0);

  // The V3 rig wraps phase at whole numbers. New taps replace an in-flight rep, never queue behind it.
  useEffect(() => {
    phase.value = 0;
    const log = !practice || practice > previous.current;
    previous.current = practice;
    if (!demo || !log) return;
    const duration = figureCycleMs(movement) * reps;
    phase.value = withTiming(reps, timingConfig(practice ? duration / 2 : duration, false, motionEasing.linear));
    return () => cancelAnimation(phase);
  }, [demo, movement, phase, practice, reps]);

  return (
    <PaperFigure decorative movement={finish ? 'stand' : movement} size={size} paused={!active}
      state={finish && active ? 'celebrate' : demo ? 'demo' : 'still'} progress={demo ? phase : undefined} />
  );
}

export function Scene({ kind, height, reduced, count, total, movement }: SceneProps) {
  const { width, onLayout } = useColumn();
  const systemReduced = useReduceMotion();
  const size = Math.min(width, height * (kind === 'welcome' ? 0.92 : 1));
  const span = width * 300 / Math.max(1, height);
  const move = movement ?? (kind === 'welcome' ? 'split' : kind === 'practice' || kind === 'today' ? 'squat' : 'stand');
  const showMarks = kind === 'practice' || kind === 'workout' || kind === 'progress' || kind === 'plan';
  const marks = showMarks && count !== undefined ? total ?? 0 : 0;
  return (
    <View onLayout={onLayout} style={[s.frame, { height }]} pointerEvents="none"
      accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <View style={StyleSheet.absoluteFill}>
        <Svg width="100%" height="100%" viewBox={`${-span / 2} 0 ${span} 300`} preserveAspectRatio="none">
          <Print kind={kind} />
          {Array.from({ length: marks }, (_, i) => (
            <Path key={i} d={`M${-span * 0.43} ${260 - (i + 0.5) * 220 / marks}h${i < (count ?? 0) ? 42 : 22}`}
              stroke={i < (count ?? 0) ? theme.action : theme.line} strokeWidth={Math.min(12, 150 / marks)} />
          ))}
        </Svg>
      </View>
      <MotionProvider reduceMotion={reduced || systemReduced}>
        {kind === 'community' && (
          <View style={[s.buddy, { right: width * 0.48, bottom: height * 0.1 }]}>
            <PaperFigure decorative movement="split" size={size * 0.78} />
          </View>
        )}
        <View style={{ marginLeft: kind === 'community' ? width * 0.28 : 0 }}>
          <Athlete kind={kind} count={count} movement={move} size={size} reduced={reduced || systemReduced} />
        </View>
      </MotionProvider>
    </View>
  );
}

const s = StyleSheet.create({
  frame: { position: 'relative', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  buddy: { position: 'absolute' },
});
