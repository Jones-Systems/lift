import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Ellipse, G, Path } from 'react-native-svg';
import { Icon } from '../../../features/shared/icons';
import { PaperFigure } from '../../../features/shared/illustration';
import { useAppActive } from '../../../features/training/useAppActive';
import { PlannedGrip } from '../../athlete/PlannedGrip';
import { laneOf, p } from '../kit';
import type { PaceMove } from '../model';
import { Lane, Tap, useStill } from '../motion';
import { lying } from './Track';
import { w } from './workout.tokens';

const t = w.stage;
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
  const below = (athlete: number) => (athlete * 0.43 + reach) * t.tilt + 2;
  let athlete = Math.min(width * 0.92, height);
  while (athlete > 40 && athlete * part + below(athlete) - athlete * 0.05 > height) athlete -= 4;
  const ground = height - below(athlete);
  const cx = width / 2;
  const disc = athlete * (lying(move) ? 0.33 : 0.41);
  const demo = !still && playing;
  return (
    <View style={[s.stage, { minHeight: min }]} onLayout={({ nativeEvent: { layout } }) => {
      if (layout.width && layout.height && (Math.abs(layout.width - width) > 1 || Math.abs(layout.height - height) > 1)) setSize({ width: layout.width, height: layout.height });
    }}>
      {height > 0 && (
        <>
          <Svg width={width} height={height} style={StyleSheet.absoluteFill} pointerEvents="none">
            <Circle cx={cx + athlete * 0.1} cy={ground - disc * 0.86} r={disc} fill={lane.bed} />
            <Circle cx={cx + athlete * 0.1 + disc * 0.82} cy={ground - disc * 1.5} r={disc * 0.24} fill={lane.fill} />
            <Path d={`M${cx - athlete * 0.1 - disc * 1.25} ${ground - disc * 0.94}h${disc * 0.42}m${-disc * 0.66} ${disc * 0.24}h${disc * 0.42}`} stroke={lane.fill} strokeWidth={5} strokeLinecap="round" fill="none" />
            <Ellipse cx={cx} cy={ground} rx={athlete * 0.43 + reach + 3} ry={(athlete * 0.43 + reach + 3) * t.tilt} fill={p.theme.paper} />
            <G transform={`translate(${cx} ${ground}) scale(1 ${t.tilt})`}>
              {move.targets.map((_, i) => {
                const r = athlete * 0.43 + ring / 2 + i * (ring + t.gap);
                return <Lane key={i} d={lap(r)} length={Math.PI * 2 * r} width={ring} cap="butt" color={lane.fill} bed={lane.bed} share={i < done ? 1 : 0} delay={120 + i * 90} duration={900} />;
              })}
              <Path d={`M0 ${athlete * 0.43}V${athlete * 0.43 + reach}`} stroke={p.theme.card} strokeWidth={5} />
            </G>
          </Svg>
          <View style={[s.athlete, { left: cx - athlete / 2, top: ground - athlete * 0.942 }]}>
            <PlannedGrip move={{ ...move, kg }}>
              <PaperFigure movement={move.movement} size={athlete} state={demo ? 'demo' : 'still'} paused={!awake} label={`${move.name}, shown by the paper athlete`} testID="workout-figure" />
            </PlannedGrip>
          </View>
          {!still && (
            <Tap label={playing ? 'Pause the demonstration' : 'Play the demonstration'} onPress={() => setPlaying(!playing)} style={s.play} testID="workout-demo">
              <Icon name={playing ? 'pause' : 'play'} size={18} color={lane.deep} />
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
  play: { position: 'absolute', right: p.space.s, bottom: 0, width: t.play, height: t.play, borderRadius: t.play, alignItems: 'center', justifyContent: 'center' },
});
