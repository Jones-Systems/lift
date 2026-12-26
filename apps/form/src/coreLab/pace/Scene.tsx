import { useEffect, useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import { cancelAnimation, useSharedValue, withTiming } from 'react-native-reanimated';
import Svg, { Circle, G, Path } from 'react-native-svg';
import { useAppActive } from '../../features/onboarding/v3/useAppActive';
import { figureCycleMs, figureDemoCycles, PaperFigure, type FigureMovement } from '../../features/shared/illustration';
import { motionEasing, timingConfig } from '../../features/shared/motion';
import { MotionProvider, useReduceMotion } from '../../features/shared/motionProvider';
import type { SceneProps } from '../contract';
import { p } from './pace.tokens';
import { colors, theme, useColumn } from './print';

type Kind = SceneProps['kind'];

const beds: Record<string, string> = {
  [colors.mustard]: p.color.sunBed, [colors.tomato]: p.color.coralBed, [colors.pool]: p.color.skyBed, [colors.peach]: p.color.lilacBed, [colors.mint]: p.color.mintBed,
};

// A bend of track with rounded lanes. Paper shows between them, as it does everywhere in Pace.
function Bend({ y, tilt, radius, weight, cool = false }: {
  y: number; tilt: number; radius: number; weight: number; cool?: boolean;
}) {
  const inks = cool ? [colors.mint, colors.pool, colors.peach] : [colors.mustard, colors.tomato, colors.pool];
  return (
    <G rotation={tilt} origin={`0, ${y}`}>
      {inks.map((ink, i) => {
        const r = radius - i * (weight + 4);
        return (
          <Path key={i} d={`M1400 ${y - r} H-34 A${r} ${r} 0 0 0 -34 ${y + r} H1400`}
            stroke={ink} strokeWidth={weight} strokeLinecap="round" fill="none" />
        );
      })}
    </G>
  );
}

// Two easy lanes that rise and fall across the page.
function Hills({ y, weight, inks }: { y: number; weight: number; inks: string[] }) {
  return (
    <>
      {inks.map((ink, i) => (
        <Path key={ink} d={`M-1400 ${y + i * (weight + 5)}H-300C-170 ${y + i * (weight + 5)} -150 ${y - 46 + i * (weight + 5)} -20 ${y - 46 + i * (weight + 5)}S150 ${y + i * (weight + 5)} 290 ${y + i * (weight + 5)}H1400`}
          stroke={ink} strokeWidth={weight} strokeLinecap="round" fill="none" />
      ))}
    </>
  );
}

const Sun = ({ x, y, r }: { x: number; y: number; r: number }) => <Circle cx={x} cy={y} r={r} fill={colors.mustard} />;

// Little marks thrown up around someone who has just finished.
function Cheer() {
  const marks = [[-128, 74], [-150, 128], [-104, 34], [122, 60], [150, 112], [96, 26]];
  return (
    <>
      <Circle cx={0} cy={146} r={104} fill={beds[colors.mustard]} />
      <Circle cx={0} cy={146} r={84} fill={colors.mustard} />
      {marks.map(([x, y], i) => (
        <Path key={i} d={`M${x} ${y}l${x * 0.14} ${(y - 146) * 0.16}`} strokeWidth={11} strokeLinecap="round" stroke={[colors.tomato, colors.pool, colors.mint][i % 3]} />
      ))}
    </>
  );
}

function Print({ kind }: { kind: Kind }) {
  switch (kind) {
    case 'welcome':
      return (
        <>
          <Bend y={158} tilt={-11} radius={112} weight={19} />
          <Circle cx={6} cy={152} r={84} fill={beds[colors.pool]} />
          <Sun x={82} y={86} r={27} />
        </>
      );
    case 'today':
      return (
        <>
          <Bend y={161} tilt={-11} radius={104} weight={16} />
          <Circle cx={4} cy={150} r={80} fill={beds[colors.pool]} />
          <Sun x={74} y={86} r={24} />
        </>
      );
    case 'practice':
      return (
        <>
          <Hills y={206} weight={14} inks={[colors.mustard, colors.tomato, colors.pool]} />
          <Circle cx={0} cy={158} r={104} fill={beds[colors.pool]} />
          <Sun x={72} y={74} r={24} />
        </>
      );
    case 'workout':
      return <><Circle cx={0} cy={150} r={112} fill={beds[colors.pool]} /><Sun x={84} y={64} r={22} /></>;
    case 'ready':
      return <><Hills y={214} weight={13} inks={[colors.mint, colors.pool]} /><Cheer /></>;
    case 'recap':
      return <><Bend y={153} tilt={-9} radius={112} weight={13} cool /><Cheer /></>;
    case 'community':
      return (
        <>
          <Hills y={214} weight={15} inks={[colors.mint, colors.pool, colors.peach]} />
          <Circle cx={-104} cy={150} r={78} fill={beds[colors.tomato]} />
          <Circle cx={86} cy={130} r={92} fill={beds[colors.mustard]} />
        </>
      );
    case 'progress':
      return (
        <>
          {[colors.mustard, colors.tomato, colors.pool].map((ink, i) => (
            <Path key={ink} d={`M-1400 ${232 + i * 23}H-234C-68 ${232 + i * 23} 42 ${40 + i * 23} 220 ${40 + i * 23}H1400`} stroke={ink} strokeWidth={18} strokeLinecap="round" fill="none" />
          ))}
        </>
      );
    case 'plan':
      return <Bend y={150} tilt={-8} radius={96} weight={14} cool />;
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
  const showMarks = kind === 'workout' || kind === 'progress' || kind === 'plan';
  const marks = showMarks && count !== undefined ? total ?? 0 : 0;
  return (
    <View onLayout={onLayout} style={[s.frame, { height }]} pointerEvents="none"
      accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <View style={StyleSheet.absoluteFill}>
        <Svg width="100%" height="100%" viewBox={`${-span / 2} 0 ${span} 300`} preserveAspectRatio="none">
          <Print kind={kind} />
          {Array.from({ length: marks }, (_, i) => (
            <Path key={i} d={`M${-span * 0.43} ${260 - (i + 0.5) * 220 / marks}h${i < (count ?? 0) ? 42 : 22}`}
              stroke={i < (count ?? 0) ? colors.mint : theme.line} strokeLinecap="round" strokeWidth={Math.min(12, 150 / marks)} />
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
