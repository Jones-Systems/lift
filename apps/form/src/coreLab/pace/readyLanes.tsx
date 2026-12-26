import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withDelay, withSpring } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { PaperFigure } from '../../features/shared/illustration';
import { PlannedGrip } from '../athlete/PlannedGrip';
import type { Profile } from '../contract';
import { laneOf, p, Txt, useLarge } from './kit';
import { moveWords, plural, setWords, weightWord, type PaceMove } from './model';
import { Lane, Stride, stride, Tap, useStill } from './motion';
import { r } from './ready.tokens';

/** One set as a small step in the lane. Finished ones are filled in. */
function Pip({ index, color }: { index: number; color: string }) {
  const still = useStill();
  const down = useSharedValue(still ? 1 : 0);
  useEffect(() => { down.value = still ? 1 : withDelay(300 + index * 70, withSpring(1, stride)); }, [down, index, still]);
  const motion = useAnimatedStyle(() => ({ transform: [{ translateY: (1 - down.value) * -10 }, { rotate: `${-14 * (1 - down.value)}deg` }] }));
  return <Animated.View style={[s.pip, { backgroundColor: color }, motion]} />;
}

function LaneRow({ move, index, done, started, unit, tight, step, chosen, choose }: {
  move: PaceMove; index: number; done: number; started: boolean; unit: Profile['unit']; tight: boolean; step: number; chosen: boolean; choose(): void;
}) {
  const still = useStill();
  const large = useLarge();
  const [box, setBox] = useState({ width: 0, height: 0 });
  const tone = laneOf(index);
  const badge = tight || large ? r.lane.small : r.lane.badge;
  const inset = large ? 0 : index * step;
  const up = useSharedValue(still ? 1 : 0);
  useEffect(() => { up.value = still ? 1 : withDelay(index * 90, withSpring(1, stride)); }, [index, still, up]);
  const steps = useAnimatedStyle(() => ({ transform: [{ translateX: (1 - up.value) * -54 }, { rotate: `${(1 - up.value) * -10}deg` }] }));
  const words = moveWords(move, unit);
  // Figures that lie down fill only the lower part of their square, so they sit higher in the badge.
  const lying = ['deadbug', 'bridge', 'press', 'push', 'plank'].includes(move.movement);
  // The lane is one thick stroke that bows with the bend. Its ends are round, and the far one is off the page.
  const { width, height } = box;
  const wide = height - r.lane.bend;
  const middle = height / 2;
  const d = `M${Math.max(badge, wide) / 2} ${middle}Q${width * 0.55} ${middle - r.lane.bend} ${width + wide / 2} ${middle}`;
  // Opened, the lane is too tall for a round end, so it becomes the same bowed shape with a softer corner.
  const [high, low, dip] = [middle - wide / 2, middle + wide / 2, middle - r.lane.bend];
  const corner = Math.min(wide / 2, r.lane.corner);
  const opened = `M0 ${high + corner}Q0 ${high} ${corner} ${high}Q${width * 0.55} ${dip - wide / 2} ${width + corner} ${high}V${low}Q${width * 0.55} ${dip + wide / 2} ${corner} ${low}Q0 ${low} 0 ${low - corner}Z`;
  return (
    <Tap label={`${move.name}, ${words}${done ? `, ${plural(done, 'set')} done` : ''}`} hint={chosen ? 'Hides the details' : 'Shows the movement and every set'}
      state={{ expanded: chosen }} give={0.985} onPress={choose} style={{ marginLeft: inset }}>
      <View style={s.lane}
        onLayout={({ nativeEvent: { layout } }) => setBox({ width: layout.width, height: layout.height })}>
        {height > 0 && (
          <View pointerEvents="none" style={StyleSheet.absoluteFill}>
            <Svg width={width} height={height} style={s.spill}>
              <Lane d={d} length={(width + wide) * 1.03} width={wide} color={chosen ? p.color.clear : tone.bed} delay={index * 90} duration={620} />
              {chosen && <Path d={opened} fill={tone.bed} />}
            </Svg>
          </View>
        )}
        <View style={[s.row, { minHeight: tight ? r.lane.tight : r.lane.height }]}>
          <Animated.View style={[s.badge, { width: badge, height: badge, borderRadius: badge / 2, backgroundColor: tone.fill }, steps]}>
            <PlannedGrip move={move}>
              <PaperFigure decorative movement={move.movement} size={badge * (lying ? 0.94 : 1)} state={chosen ? 'demo' : 'still'}
                style={{ marginTop: badge * (lying ? -0.24 : -0.02) }} />
            </PlannedGrip>
          </Animated.View>
          <View style={s.words}>
            <View style={s.name}>
              <Txt role="lead">{move.name}</Txt>
              {!large && <View style={s.pips}>{move.targets.map((_, i) => <Pip key={i} index={index + i} color={started && i >= done ? r.color.pip : tone.fill} />)}</View>}
            </View>
            <Txt role="detail" color={tone.deep}>{done ? done === move.targets.length ? 'All done' : `${done} of ${plural(move.targets.length, 'set')} done` : words}</Txt>
          </View>
        </View>
        {chosen && (
          <View style={s.more}>
            <Txt>{move.cue}</Txt>
            <View style={s.sets}>
              {move.targets.map((set, i) => (
                <Stride key={i} from="below" far={22} index={i}>
                  <View accessible accessibilityLabel={`Set ${i + 1}, ${setWords(set, unit)}`} style={[s.set, i < done && { backgroundColor: tone.fill }]}>
                    <Txt role="strong" center>{plural(set.reps, 'rep')}</Txt>
                    <Txt role="small" center>{weightWord(set.kg, unit)}</Txt>
                  </View>
                </Stride>
              ))}
            </View>
          </View>
        )}
      </View>
    </Tap>
  );
}

/** Today's exercises on a staggered start line, one lane each. Opening one shows it moving, its cue and every set. */
export function StartLine({ moves, unit, started, done }: { moves: PaceMove[]; unit: Profile['unit']; started: boolean; done(id: string): number }) {
  const [chosen, choose] = useState<string>();
  const step = Math.min(r.lane.stagger, r.lane.most / Math.max(1, moves.length - 1));
  return (
    <View style={s.lanes}>
      {moves.map((move, i) => (
        <LaneRow key={move.id} move={move} index={i} done={done(move.id)} started={started} unit={unit} tight={moves.length > 4} step={step}
          chosen={chosen === move.id} choose={() => choose(old => old === move.id ? undefined : move.id)} />
      ))}
    </View>
  );
}

const s = StyleSheet.create({
  lanes: { gap: r.lane.gap, marginRight: -p.space.l },
  spill: { overflow: 'visible' },
  lane: { paddingRight: p.space.l },
  row: { flexDirection: 'row', alignItems: 'center', gap: p.space.sm },
  badge: { overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  words: { flex: 1, paddingVertical: p.space.sm },
  name: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: p.space.s },
  pips: { flexDirection: 'row', gap: p.space.xs },
  pip: { width: r.lane.pip[0], height: r.lane.pip[1], borderRadius: r.lane.pip[1] },
  more: { gap: p.space.sm, paddingLeft: p.space.ml, paddingBottom: p.space.l },
  sets: { flexDirection: 'row', flexWrap: 'wrap', gap: p.space.s },
  set: {
    minWidth: r.lane.set, borderRadius: p.radius.l, paddingHorizontal: p.space.sm, paddingVertical: p.space.s, backgroundColor: r.color.pip,
    alignItems: 'center', justifyContent: 'center',
  },
});
