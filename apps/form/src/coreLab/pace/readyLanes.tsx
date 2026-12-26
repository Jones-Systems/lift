import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withDelay, withSpring, withTiming } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { PaperFigure } from '../../features/shared/illustration';
import { PlannedGrip } from '../athlete/PlannedGrip';
import type { Profile } from '../contract';
import { laneOf, p, Txt, useLarge } from './kit';
import { moveWords, plural, setWords, type PaceMove } from './model';
import { run, stride, Tap, useStill } from './motion';
import { r } from './ready.tokens';

const Runner = Animated.View;

/** How far lane `i` of `n` starts from the edge. The start line bows, as it does on a real bend. */
function bow(i: number, n: number) {
  const middle = (n - 1) / 2;
  const away = middle ? (i - middle) / (middle + 0.6) : 0;
  return r.lane.bow * (1 - away * away);
}

function LaneRow({ move, index, count, done, unit, tight, chosen, choose }: {
  move: PaceMove; index: number; count: number; done: number; unit: Profile['unit']; tight: boolean; chosen: boolean; choose(): void;
}) {
  const still = useStill();
  const large = useLarge();
  const tone = laneOf(index);
  const share = done / Math.max(1, move.targets.length);
  const inset = large ? 0 : bow(index, count);
  const badge = tight || large ? r.lane.small : r.lane.badge;
  const unrolled = useSharedValue(still ? 1 : 0);
  const filled = useSharedValue(still ? share : 0);
  useEffect(() => {
    if (still) { unrolled.value = 1; filled.value = share; return; }
    // Lanes roll out from the line one after another, and the athletes step up to it.
    unrolled.value = withDelay(index * 90, withSpring(1, stride));
    filled.value = withDelay(350 + index * 120, withTiming(share, run(600)));
  }, [filled, index, share, still, unrolled]);
  const bed = useAnimatedStyle(() => ({ transform: [{ scaleX: 0.72 + 0.28 * unrolled.value }] }));
  const fill = useAnimatedStyle(() => ({ transform: [{ scaleX: filled.value }] }));
  const steps = useAnimatedStyle(() => ({ transform: [{ translateX: (1 - unrolled.value) * -46 }, { rotate: `${(1 - unrolled.value) * -9}deg` }] }));
  const words = moveWords(move, unit);
  // Figures that lie down fill only the lower part of their square, so they sit a little higher in the badge.
  const lying = /deadbug|bridge|press$|push$|plank/.test(move.movement) && move.movement !== 'wallpush';
  return (
    <Tap label={`${move.name}, ${words}${done ? `, ${plural(done, 'set')} done` : ''}`} hint={chosen ? 'Hides the details' : 'Shows the movement and every set'}
      state={{ expanded: chosen }} give={0.985} onPress={choose} style={[s.row, { marginLeft: inset, minHeight: tight ? r.lane.tight : r.lane.height }]}>
      <Animated.View style={[s.bed, { left: badge * 0.35, backgroundColor: tone.bed }, bed]}>
        <Animated.View style={[s.fill, { backgroundColor: tone.fill }, fill]} />
      </Animated.View>
      <Runner style={[s.badge, { width: badge, height: badge, borderRadius: badge / 2, backgroundColor: tone.fill }, steps]}>
        <PlannedGrip move={move}>
          <PaperFigure decorative movement={move.movement} size={badge * 0.96} state={chosen ? 'demo' : 'still'} style={{ marginTop: lying ? -badge * 0.22 : badge * 0.02 }} />
        </PlannedGrip>
      </Runner>
      <View style={s.words}>
        <Txt role="lead">{move.name}</Txt>
        <Txt role="detail" color={share > 0 ? p.theme.ink : tone.deep}>{done ? `${done} of ${plural(move.targets.length, 'set')} done` : words}</Txt>
        {chosen && (
          <View style={s.more}>
            <Txt role="detail">{move.cue}</Txt>
            <View style={s.sets}>
              {move.targets.map((set, i) => (
                <View key={i} style={[s.set, { backgroundColor: i < done ? tone.fill : p.color.chalk }]}><Txt role="small">{setWords(set, unit)}</Txt></View>
              ))}
            </View>
          </View>
        )}
      </View>
    </Tap>
  );
}

/** Today's exercises on their marks: one lane each, behind a bowed chalk start line. */
export function StartLine({ moves, unit, done }: { moves: PaceMove[]; unit: Profile['unit']; done(id: string): number }) {
  const [chosen, choose] = useState<string>();
  const [high, setHigh] = useState(0);
  const tight = moves.length > 4;
  const large = useLarge();
  return (
    <View onLayout={event => setHigh(event.nativeEvent.layout.height)} style={s.lanes}>
      {high > 0 && !large && !chosen && (
        <View pointerEvents="none" style={StyleSheet.absoluteFill}>
          <Svg width="100%" height={high}>
            <Path d={`M${(tight ? r.lane.small : r.lane.badge) * 0.5} ${-r.line.reach}Q${(tight ? r.lane.small : r.lane.badge) * 0.5 + r.lane.bow * 2} ${high / 2} ${(tight ? r.lane.small : r.lane.badge) * 0.5} ${high + r.line.reach}`}
              fill="none" stroke={p.color.sun} strokeWidth={r.line.width} strokeLinecap="round" strokeDasharray={[1, 11]} />
          </Svg>
        </View>
      )}
      {moves.map((move, i) => (
        <LaneRow key={move.id} move={move} index={i} count={moves.length} done={done(move.id)} unit={unit} tight={tight}
          chosen={chosen === move.id} choose={() => choose(old => old === move.id ? undefined : move.id)} />
      ))}
    </View>
  );
}

const s = StyleSheet.create({
  lanes: { gap: r.lane.gap, marginRight: -p.space.l },
  row: { flexDirection: 'row', alignItems: 'center', gap: p.space.m, paddingRight: p.space.l },
  bed: {
    position: 'absolute', top: p.space.xs, bottom: p.space.xs, right: 0, borderTopLeftRadius: p.radius.pill, borderBottomLeftRadius: p.radius.pill,
    overflow: 'hidden', transformOrigin: 'left center',
  },
  fill: { flex: 1, borderTopRightRadius: p.radius.pill, borderBottomRightRadius: p.radius.pill, transformOrigin: 'left center' },
  badge: { overflow: 'hidden', alignItems: 'center', justifyContent: 'center', alignSelf: 'flex-start', marginTop: p.space.xs },
  words: { flex: 1, paddingVertical: p.space.sm },
  more: { gap: p.space.s, paddingTop: p.space.xs },
  sets: { flexDirection: 'row', flexWrap: 'wrap', gap: p.space.xs },
  set: { borderRadius: p.radius.pill, paddingHorizontal: p.space.m, paddingVertical: p.space.xs },
});
