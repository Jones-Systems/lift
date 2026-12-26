import { useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Ellipse, G, Path } from 'react-native-svg';
import { Icon } from '../../../features/shared/icons';
import { useAppActive } from '../../../features/training/useAppActive';
import type { StageHandle } from '../../athlete3d/stage';
import { laneFor, p, Txt, useLarge } from '../kit';
import type { PaceMove } from '../model';
import { Lane, Tap, useStill } from '../motion';
import { FigureCredit, TurnFigure } from '../TurnFigure';
import { lying } from './Track';
import { w } from './workout.tokens';

const t = w.stage;
/** One lap seen from above, starting at the front. Squash it to lay it on the ground. */
const lap = (r: number) => `M0 ${r}A${r} ${r} 0 1 0 0 ${-r}A${r} ${r} 0 1 0 0 ${r}`;

/** An arrow curving round both ways, as if around the athlete's feet. */
function TurnArrow({ color }: { color: string }) {
  return (
    <Svg width={26} height={20} viewBox="0 0 26 20">
      <Path d="M4 5C4 17 22 17 22 5M1 8.4L4 4.6L7.4 8M18.6 8L22 4.6L25 8.4" fill="none" stroke={color} strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

/**
 * The athlete on one lap of track, which fills as the sets of this exercise go by. Where the athlete can be turned, a
 * finger or the button does it.
 */
export function Stage({ move, kg, done, min }: { move: PaceMove; kg: number; done: number; min: number }) {
  const still = useStill();
  const awake = useAppActive();
  const large = useLarge();
  const [size, setSize] = useState({ width: 0, height: 0 });
  const [playing, setPlaying] = useState(true);
  const [turns, setTurns] = useState(false);
  const turning = useRef<StageHandle | null>(null);
  const lane = laneFor(move);
  const { width } = size;
  // The credit keeps its own line under the lap, there or not, so nothing moves when it arrives.
  const height = size.height - p.credit.lineHeight;
  // Fit the athlete and the front of the lap above the same bottom edge.
  const flat = lying(move);
  const part = flat ? 0.62 : move.movement === 'row' ? 0.9 : 0.97;
  const below = (athlete: number) => (athlete * 0.43 + t.lane) * t.tilt + 2;
  let athlete = Math.min(width * 0.92, height);
  while (athlete > 40 && athlete * part + below(athlete) > height) athlete -= 4;
  const ground = height - below(athlete);
  const cx = width / 2;
  const disc = athlete * (flat ? 0.33 : 0.42);
  const ring = athlete * 0.43 + t.lane / 2;
  return (
    <View style={[s.stage, { minHeight: min }]} onLayout={({ nativeEvent: { layout } }) => {
      if (layout.width && layout.height && (Math.abs(layout.width - width) > 1 || Math.abs(layout.height - size.height) > 1)) setSize({ width: layout.width, height: layout.height });
    }}>
      {size.height > 0 && (
        <>
          <Svg width={width} height={height} style={s.art} pointerEvents="none">
            <Circle cx={cx} cy={ground - disc * 0.94} r={disc} fill={lane.bed} />
            <Ellipse cx={cx} cy={ground} rx={ring + t.lane / 2 + 3} ry={(ring + t.lane / 2 + 3) * t.tilt} fill={p.theme.paper} />
            <G transform={`translate(${cx} ${ground}) scale(1 ${t.tilt})`}>
              <Lane d={lap(ring)} length={Math.PI * 2 * ring} width={t.lane} color={lane.fill} bed={lane.bed} share={Math.min(1, done / move.targets.length)} duration={900} />
            </G>
          </Svg>
          <View style={[s.athlete, { left: cx - athlete / 2, top: ground - athlete * 0.942 }]}>
            <TurnFigure move={{ ...move, kg }} size={athlete} playing={!still && playing} paused={!awake} label={`${move.name}, shown by the athlete`} testID="workout-figure" handle={turning} onTurnable={setTurns} />
          </View>
          <View style={s.credit} pointerEvents="none"><FigureCredit /></View>
          <View style={s.controls} pointerEvents="box-none">
            {turns ? (
              <Tap label="Drag to turn" hint="Tap to turn the athlete a quarter round" onPress={() => turning.current?.turn()} testID="workout-turn" style={s.turn}>
                <TurnArrow color={p.theme.muted} />{!large && <Txt role="small" color={p.theme.muted}>Drag to turn</Txt>}
              </Tap>
            ) : <View />}
            {!still && (
              <Tap label={playing ? 'Pause the demonstration' : 'Play the demonstration'} onPress={() => setPlaying(!playing)} style={s.play} testID="workout-demo">
                <Icon name={playing ? 'pause' : 'play'} size={20} color={p.theme.muted} />
              </Tap>
            )}
          </View>
        </>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  stage: { flexGrow: 1, flexShrink: 1, marginHorizontal: -p.space.l, overflow: 'hidden' },
  art: { position: 'absolute', left: 0, top: 0 },
  athlete: { position: 'absolute' },
  controls: { position: 'absolute', left: p.space.s, right: p.space.s, top: 0, flexDirection: 'row', justifyContent: 'space-between' },
  turn: { minHeight: t.play, minWidth: t.play, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: p.space.xs, paddingHorizontal: p.space.m },
  play: { width: t.play, height: t.play, borderRadius: t.play, alignItems: 'center', justifyContent: 'center' },
  credit: { position: 'absolute', left: p.space.l, bottom: 0 },
});
