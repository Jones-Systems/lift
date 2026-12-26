// Two weeks of days, sideways. A done day is an open flower, a planned one a bud, a snack a cutting in a glass, and rest a pair of leaves.
import { useEffect, useMemo, useRef } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import Reanimated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { useDemo, useRoom } from '../t3t4-core/app';
import { DAYS, dateOf, monthOf, plural, type Day } from '../t3t4-core/model';
import { Bud, Leaves, OpenFlower, Sprig } from './HistoryArt';
import { Lay, Paper, Press, Txt } from './kit';
import { dayStory } from './TodayDay';
import { c, motion, size, sp } from './tokens';

export function WeekStrip({ selected, onSelect }: { selected: string; onSelect: (id: string) => void }) {
  const { fontScale } = useRoom();
  const strip = useRef<ScrollView>(null);
  const cell = WIDE * Math.min(fontScale, 1.4) + sp[2];
  const start = useRef(Math.max(0, DAYS.findIndex((day) => day.id === selected) - 4));
  useEffect(() => { strip.current?.scrollTo({ x: start.current * cell, animated: false }); }, [cell]);
  return (
    <ScrollView ref={strip} horizontal showsHorizontalScrollIndicator={false} style={s.strip} contentContainerStyle={s.row} accessibilityRole="tablist" accessibilityLabel="Days">
      {DAYS.map((day, i) => <Lay key={day.id} order={i} from={sp[14]} turn={0}><DayTab day={day} seed={i + 2} on={day.id === selected} width={cell - sp[2]} onPress={() => onSelect(day.id)} /></Lay>)}
    </ScrollView>
  );
}

/** Wide enough for a thumb, narrow enough that a whole week shows at once. */
const WIDE = 49;
function DayTab({ day, seed, on, width, onPress }: { day: Day; seed: number; on: boolean; width: number; onPress: () => void }) {
  const { state, reduceMotion } = useDemo();
  const { open, made: [made], snacks: [snack] } = dayStory(state, day);
  const today = day.kind === 'today';
  const raised = useSharedValue(on ? 1 : 0);
  useEffect(() => { raised.value = reduceMotion ? (on ? 1 : 0) : withSpring(on ? 1 : 0, motion.lay); }, [on, raised, reduceMotion]);
  const lift = useAnimatedStyle(() => ({ transform: [{ translateY: raised.value * -4 }] }));
  const under = useAnimatedStyle(() => ({ transform: [{ translateY: (1 - raised.value) * -sp[10] }, { scale: 0.8 + raised.value * 0.2 }] }));
  const ink = today ? c.onDark : day.past && !made && !snack ? c.soft : c.ink;
  const what = open ? `${open.title}, planned` : made ? `${made.title}, done` : snack ? `Exercise snack: ${snack.title}, ${plural(snack.minutes, 'minute')}` : 'Rest day';
  const mark = useMemo(() => (open ? <Bud size={MARK} color={today ? c.butter : c.coral} stem={today ? c.mint : c.leaf} /> : made ? <OpenFlower index={today ? 2 : 0} size={MARK} /> : snack ? <Sprig entry={snack} size={MARK + 4} /> : <Leaves size={MARK} color={c.scrap} />), [open, made, snack, today]);
  return (
    <Press role="tab" selected={on} label={`${day.weekday}, ${monthOf(day.ms)} ${dateOf(day.ms)}${today ? ', today' : ''}. ${what}`} onPress={onPress} tip={0} style={{ width }}>
      <Reanimated.View style={[StyleSheet.absoluteFill, s.under, under]}><Paper color={c.butter} seed={seed + 5} r={20} lift={false} style={s.fill} /></Reanimated.View>
      <Reanimated.View style={lift}>
        <Paper color={today ? c.terracotta : on ? c.paper : c.cream} seed={seed} r={20} wander={2} lift={today || on} style={s.day}>
          <Txt role="tab" color={ink} numberOfLines={1}>{day.weekday.slice(0, 3)}</Txt>
          <Txt role="heading" color={ink}>{day.date}</Txt>
          <View style={s.mark}>{mark}</View>
        </Paper>
      </Reanimated.View>
    </Press>
  );
}
const MARK = 26;

const s = StyleSheet.create({
  strip: { marginHorizontal: -size.gutter, flexGrow: 0 },
  row: { paddingHorizontal: size.gutter - sp[4], paddingTop: sp[10], paddingBottom: sp[12], gap: sp[2] },
  fill: { flex: 1 },
  /** The butter paper behind the chosen day shows along its foot. */
  under: { marginTop: sp[10], marginBottom: -sp[4] },
  day: { alignItems: 'center', paddingTop: sp[8], paddingBottom: sp[6] },
  mark: { height: sp[28], justifyContent: 'center', marginTop: -sp[2] },
});
