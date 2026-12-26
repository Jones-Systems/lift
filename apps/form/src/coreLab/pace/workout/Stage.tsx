import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { cancelAnimation, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import Svg, { Circle, Ellipse, G, Path } from 'react-native-svg';
import { Icon } from '../../../features/shared/icons';
import { PaperFigure } from '../../../features/shared/illustration';
import { useAppActive } from '../../../features/training/useAppActive';
import { PlannedGrip } from '../../athlete/PlannedGrip';
import { laneOf, p } from '../kit';
import type { PaceMove } from '../model';
import { Lane, run, Tap, useStill } from '../motion';
import { lying } from './Track';
import { w } from './workout.tokens';

const t = w.stage;
/** The sun's lane: a wide arc from low on the left to low on the right. */
const tilt = 0.12;
const swing = Math.PI - tilt * 2;

function Sun({ cx, cy, arc, rise, size, color }: { cx: number; cy: number; arc: number; rise: number; size: number; color: string }) {
  const still = useStill();
  const up = useSharedValue(still ? rise : 0);
  useEffect(() => { up.value = still ? rise : withTiming(rise, run(1100)); return () => cancelAnimation(up); }, [rise, still, up]);
  const motion = useAnimatedStyle(() => {
    const turn = tilt + swing * up.value;
    return { transform: [{ translateX: cx - Math.cos(turn) * arc - size }, { translateY: cy - Math.sin(turn) * arc - size }] };
  });
  return <Animated.View style={[s.sun, { width: size * 2, height: size * 2, borderRadius: size, backgroundColor: color }, motion]} />;
}

/** One lap seen from above, starting at the front. Squash it to lay it on the ground. */
const lap = (r: number) => `M0 ${r}A${r} ${r} 0 1 0 0 ${-r}A${r} ${r} 0 1 0 0 ${r}`;

/**
 * The athlete on an oval of track. Each lane is one set of this exercise, and a finished lane is filled in. The
 * athlete shows how the movement goes, so nothing here turns, and only the demonstration can be paused.
 */
export function Stage({ move, index, kg, done, min }: { move: PaceMove; index: number; kg: number; done: number; min: number }) {
  const still = useStill();
  const awake = useAppActive();
  const [size, setSize] = useState({ width: 0, height: 0 });
  const [playing, setPlaying] = useState(true);
  const lane = laneOf(index);
  const { width, height } = size;
  const sets = move.targets.length;
  const ring = Math.min(t.lane, 42 / sets);
  const reach = (sets - 1) * (ring + t.gap) + ring;
  // Fit the athlete and the front of the oval above the same bottom edge.
  const part = lying(move) ? 0.56 : move.movement === 'row' ? 0.86 : 0.97;
  const round = lying(move) ? 0.33 : 0.41;
  const above = (athlete: number) => Math.max(athlete * part, athlete * round * 1.86 + t.arc * 1.5 + 7);
  const below = (athlete: number) => (athlete * 0.43 + reach) * t.tilt + 2;
  let athlete = Math.min(width * 0.92, height);
  while (athlete > 40 && above(athlete) + below(athlete) > height) athlete -= 4;
  const ground = height - below(athlete);
  const cx = width / 2;
  const disc = athlete * round;
  const arc = disc + t.arc + 7;
  // The morning sun climbs its own lane as the sets of this exercise go by.
  const rise = (Math.min(done, sets - 1) + 0.5) / sets;
  const sky = (share: number) => {
    const at = (turn: number) => `${cx + athlete * 0.1 - Math.cos(turn) * arc} ${ground - disc * 0.86 - Math.sin(turn) * arc}`;
    return `M${at(tilt)}A${arc} ${arc} 0 0 1 ${at(tilt + swing * share)}`;
  };
  const demo = !still && playing;
  return (
    <View style={[s.stage, { minHeight: min }]} onLayout={({ nativeEvent: { layout } }) => {
      if (layout.width && layout.height && (Math.abs(layout.width - width) > 1 || Math.abs(layout.height - height) > 1)) setSize({ width: layout.width, height: layout.height });
    }}>
      {height > 0 && (
        <>
          <Svg width={width} height={height} style={StyleSheet.absoluteFill} pointerEvents="none">
            <Circle cx={cx + athlete * 0.1} cy={ground - disc * 0.86} r={disc} fill={lane.bed} />
            <Lane d={sky(1)} length={arc * swing} width={t.arc} color={lane.fill} bed={lane.bed} share={rise} duration={1100} />
            <Path d={`M${cx - athlete * 0.1 - disc * 1.25} ${ground - disc * 0.94}h${disc * 0.42}m${-disc * 0.66} ${disc * 0.24}h${disc * 0.42}`} stroke={lane.fill} strokeWidth={5} strokeLinecap="round" fill="none" />
            <Ellipse cx={cx} cy={ground} rx={athlete * 0.43 + reach + 3} ry={(athlete * 0.43 + reach + 3) * t.tilt} fill={p.theme.paper} />
            <G transform={`translate(${cx} ${ground}) scale(1 ${t.tilt})`}>
              {move.targets.map((_, i) => {
                const r = athlete * 0.43 + ring / 2 + i * (ring + t.gap);
                return <Lane key={i} d={lap(r)} length={Math.PI * 2 * r} width={ring} cap="butt" color={lane.fill} bed={lane.bed} share={i < done ? 1 : 0} delay={120 + i * 90} duration={900} />;
              })}
              {done < sets && <Path d={lap(athlete * 0.43 + ring / 2 + done * (ring + t.gap))} fill="none" stroke={lane.fill} strokeOpacity={0.55} strokeWidth={ring} />}
              <Path d={`M0 ${athlete * 0.43}V${athlete * 0.43 + reach}`} stroke={p.theme.card} strokeWidth={5} />
            </G>
          </Svg>
          <Sun cx={cx + athlete * 0.1} cy={ground - disc * 0.86} arc={arc} rise={rise} size={disc * 0.19} color={lane.fill} />
          <View style={[s.athlete, { left: cx - athlete / 2, top: ground - athlete * 0.942 }]}>
            <PlannedGrip move={{ ...move, kg }}>
              <PaperFigure movement={move.movement} size={athlete} state={demo ? 'demo' : 'still'} paused={!awake} label={`${move.name}, shown by the paper athlete`} testID="workout-figure" />
            </PlannedGrip>
          </View>
          {!still && (
            <Tap label={playing ? 'Pause the demonstration' : 'Play the demonstration'} onPress={() => setPlaying(!playing)} style={s.play} testID="workout-demo">
              <View style={[s.face, { backgroundColor: lane.bed }]}><Icon name={playing ? 'pause' : 'play'} size={17} color={lane.deep} /></View>
            </Tap>
          )}
        </>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  stage: { flexGrow: 1, flexShrink: 1, marginHorizontal: -p.space.l, overflow: 'hidden' },
  athlete: { position: 'absolute' },
  sun: { position: 'absolute', left: 0, top: 0 },
  play: { position: 'absolute', right: p.space.s, bottom: 0, width: t.play, height: t.play, borderRadius: t.play, alignItems: 'center', justifyContent: 'center' },
  face: { width: t.face, height: t.face, borderRadius: t.face, alignItems: 'center', justifyContent: 'center' },
});
