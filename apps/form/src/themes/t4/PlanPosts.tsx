// Two weeks as wooden mile posts in the grass: tall for a workout, low for rest. The chosen one stands up.
import { useEffect, useRef } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import Reanimated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useDemo, useRoom } from '../t3t4-core/app';
import { smooth, type P } from '../t3t4-core/draw';
import { DAYS, monthOf, type Day } from '../t3t4-core/model';
import { logOf } from './HistoryDay';
import { breeze, Press, Txt } from './kit';
import { Leaf, Tick } from './TodayMarks';
import { c, motion, size, sp } from './tokens';

const LIFT = 16;

function Post({ day, chosen, width, grow, onPress }: { day: Day; chosen: boolean; width: number; grow: number; onPress: () => void }) {
  const { state, reduceMotion } = useDemo();
  const { workout, entry, snack } = logOf(state, day);
  const done = !!entry;
  const up = useSharedValue(chosen ? 1 : 0);
  useEffect(() => { up.value = reduceMotion ? (chosen ? 1 : 0) : withTiming(chosen ? 1 : 0, { duration: motion.step * 1.6, easing: breeze }); }, [chosen, up, reduceMotion]);
  const stand = useAnimatedStyle(() => ({ transform: [{ translateY: (1 - up.value) * LIFT }] }));
  const [wood, ink] = day.kind === 'today' ? [c.ochre, c.ink] : done ? [c.forest, c.onForest] : workout ? [c.bark, c.onForest] : [c.sage, c.ink];
  const what = day.kind === 'today' ? `today, ${done ? 'workout done' : workout?.title ?? 'rest day'}` : done ? 'workout done' : snack ? `${snack.title}, exercise snack done` : workout?.title ?? 'rest day';
  return (
    <Press role="tab" selected={chosen} label={`${day.weekday}, ${monthOf(day.ms)} ${day.date}, ${what}`} onPress={onPress} style={{ width, height: 118 * grow }}>
      <View style={[s.slot, { height: 118 * grow }]}>
        <Reanimated.View style={[s.post, { width: width - 8, height: (workout ? 102 : 88) * grow, backgroundColor: wood }, stand]}>
          {done || snack ? <View style={s.mark}>{done ? <Tick size={22} /> : <Leaf size={22} />}</View> : null}
          <Txt role={chosen ? 'noteStrong' : 'note'} color={ink} center>{day.weekday.slice(0, 3)}</Txt>
          <Txt role="strong" color={ink} center>{day.date}</Txt>
          {chosen ? <View style={[s.blaze, { backgroundColor: day.kind === 'today' ? c.clay : c.sun }]} /> : null}
        </Reanimated.View>
      </View>
    </Press>
  );
}

export function PlanPosts() {
  const { state, act, reduceMotion } = useDemo();
  const { width, fontScale } = useRoom();
  const grow = Math.min(fontScale, 1.75);
  const cell = 54 * grow;
  const total = cell * DAYS.length + size.gutter * 2;
  const at = Math.max(0, DAYS.findIndex((day) => day.id === state.dayId));
  const grass: P[] = Array.from({ length: 15 }, (_, i) => [(total / 14) * i, i % 2 ? 7 : 2]);
  const aim = Math.max(0, Math.min(total - width, cell * (at - 2.4)));
  const strip = useRef<ScrollView | null>(null);
  const placed = useRef(false);
  // Put there when the plan opens, and scrolled there after that, so a day chosen further down the page is in view.
  useEffect(() => { if (placed.current) strip.current?.scrollTo({ x: aim, animated: !reduceMotion }); }, [aim, reduceMotion]);
  const place = () => { if (!placed.current) strip.current?.scrollTo({ x: aim, animated: false }); placed.current = true; };
  return (
    <ScrollView ref={strip} horizontal showsHorizontalScrollIndicator={false} accessibilityRole="tablist" onContentSizeChange={place} style={s.strip}>
      <View style={{ width: total }}>
        <View style={s.row}>{DAYS.map((day) => <Post key={day.id} day={day} chosen={day.id === state.dayId} width={cell} grow={grow} onPress={() => act({ type: 'day', id: day.id })} />)}</View>
        <Svg pointerEvents="none" width={total} height={18} style={s.grass}><Path d={`${smooth(grass, false)} L${total} 18 L0 18 Z`} fill={c.moss} /></Svg>
      </View>
    </ScrollView>
  );
}

const s = StyleSheet.create({
  strip: { flexGrow: 0 }, row: { flexDirection: 'row', paddingHorizontal: size.gutter, paddingBottom: sp[8] },
  slot: { justifyContent: 'flex-end', alignItems: 'center', overflow: 'hidden' },
  post: { borderTopLeftRadius: sp[20], borderTopRightRadius: sp[20], alignItems: 'center', paddingTop: sp[8] },
  mark: { position: 'absolute', left: 0, right: 0, top: -sp[14], alignItems: 'center' }, blaze: { width: sp[20], height: sp[4], borderRadius: size.round },
  grass: { position: 'absolute', left: 0, bottom: 0 },
});
