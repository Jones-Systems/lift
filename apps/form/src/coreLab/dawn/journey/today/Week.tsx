import { useEffect, useRef } from 'react';
import { ScrollView, StyleSheet, View, useWindowDimensions, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { cancelAnimation, useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { tokens as v3 } from '../../../../features/shared/editions.tokens';
import { useReduceMotion } from '../../../../features/shared/motionProvider';
import { useStudioFontScale } from '../../../typeScale';
import type { DayMark } from '../model';
import { hop, Rise, Tap } from '../motion';
import { d, Done, Txt, useGround, useGutter, useLarge } from '../ui';
import { dayWords, longDate, shortDay, useDays } from './days';
import { Part } from './Part';
import { t } from './tokens';

/**
 * Seven full-size targets need a little more than the page's own margins on a small phone. `bleed` moves a row of days
 * out into them. `roomy` is false where the days end up narrower than that, `fits` where they would be too narrow to use.
 */
export function useDayRow() {
  const gutter = useGutter();
  const { width } = useWindowDimensions();
  const spare = (width - 7 * t.week.target) / 2;
  return { bleed: { marginHorizontal: Math.max(0, Math.min(gutter, spare)) - gutter }, roomy: spare >= 0, fits: width >= 7 * t.week.least };
}

/**
 * Seven equal days, each with its weekday, its date and at most one mark: a tick when a workout is done, a part-filled
 * ring when some of it is, an open ring when one is planned (two when a day holds two), a dot for an exercise snack. Every day opens. `waiting` counts days from Monday
 * to today's workout. It stands between the page's own margins.
 */
export function Week({ week, waiting, open, still }: { week: readonly DayMark[]; waiting?: number; open(day: DayMark): void; /** Without the arrival, for a second week. */ still?: boolean }) {
  const scale = Math.min(useStudioFontScale(), 1.7);
  const large = useLarge();
  const { bleed, fits } = useDayRow();
  const { holds } = useDays();
  const scroll = useRef<ScrollView>(null);
  const day = (item: DayMark, i: number, style: StyleProp<ViewStyle>) => (
    <Day key={item.date.getTime()} day={item} waiting={i === waiting} two={holds(item).length > 1} open={open} style={style} />
  );
  if (large || !fits) {
    // Bigger words need wider days, so the week goes sideways and opens on today.
    const wide = Math.max(t.week.target, large ? t.week.large * scale : 0);
    return (
      <ScrollView ref={scroll} horizontal showsHorizontalScrollIndicator={false} style={s.wide}
        onLayout={event => scroll.current?.scrollTo({ x: wide * (Math.max(0, week.findIndex(day => day.today)) + 0.5) - event.nativeEvent.layout.width / 2, animated: false })}>
        {week.map((item, i) => day(item, i, { width: wide }))}
      </ScrollView>
    );
  }
  return (
    <View style={[s.week, bleed]}>
      {week.map((item, i) => still ? day(item, i, s.day) : (
        <Rise key={item.date.getTime()} index={i} distance={d.gap.sm} style={s.day}>{day(item, i, undefined)}</Rise>
      ))}
    </View>
  );
}

function Day({ day, waiting, two, open, style }: { day: DayMark; waiting: boolean; two: boolean; open(day: DayMark): void; style?: StyleProp<ViewStyle> }) {
  const ground = useGround();
  return (
    <Tap accessibilityLabel={`${day.today ? 'Today, ' : ''}${longDate(day.date)}: ${dayWords(day, waiting, two)}`} onPress={() => open(day)} depth={0.95}
      style={[s.press, day.today && { backgroundColor: ground.panelOn }, style]}>
      <Txt role="small" tone={day.today ? 'ink' : 'muted'} center lines={1}>{day.today ? 'Today' : shortDay(day.date)}</Txt>
      <Txt role="strong" tone={day.today || day.done || day.planned ? 'ink' : 'muted'} center figures>{day.date.getDate()}</Txt>
      <DayState day={day} waiting={waiting && !day.today} two={two} />
    </Tap>
  );
}

/** The mark a day carries. */
function DayState({ day, waiting, two }: { day: Pick<DayMark, 'done' | 'planned' | 'snack' | 'share'>; waiting?: boolean; two?: boolean }) {
  const ground = useGround();
  if (day.share && day.share < 1) return <Part share={day.share} size={t.week.mark} />;
  if (day.done) return <Done size={t.week.mark} level={1} />;
  const ring = day.planned || waiting;
  return (
    <View style={s.marks}>
      <View style={s.mark}>
        {ring && <Settle style={[StyleSheet.absoluteFill, s.ring, { borderColor: ground.mark }]} />}
        {day.snack && <Settle style={[ring ? s.inside : s.dot, { backgroundColor: ground.mark }]} />}
      </View>
      {ring && two && <View style={s.mark}><Settle style={[StyleSheet.absoluteFill, s.ring, { borderColor: ground.mark }]} /></View>}
    </View>
  );
}

/** A mark that has just come to a day grows into its place once. */
function Settle({ style }: { style: StyleProp<ViewStyle> }) {
  const reduced = useReduceMotion();
  const up = useSharedValue(reduced ? 1 : 0);
  useEffect(() => {
    up.value = reduced ? 1 : withSpring(1, hop);
    return () => cancelAnimation(up);
  }, [reduced, up]);
  const motion = useAnimatedStyle(() => ({ transform: [{ scale: 0.4 + 0.6 * up.value }] }));
  return <Animated.View style={[style, motion]} />;
}

/** What the marks mean. */
export function WeekKey({ week }: { week: readonly DayMark[] }) {
  const none = { done: false, planned: false, snack: false };
  const part = week.some(day => day.share && day.share < 1), snack = week.some(day => day.snack && !day.done && !day.share);
  const entries = [['Done', { ...none, done: true }], ...(part ? [['Partly done', { ...none, share: 0.5 }]] as const : []), ['Planned', { ...none, planned: true }],
    ...(snack ? [['Exercise snack', { ...none, snack: true }]] as const : [])] as const;
  return (
    <View style={s.keys}>
      {entries.map(([word, day]) => <View key={word} style={s.keyed}><DayState day={day} /><Txt role="small" tone="muted">{word}</Txt></View>)}
    </View>
  );
}

const s = StyleSheet.create({
  week: { flexDirection: 'row' },
  day: { flexGrow: 1, flexShrink: 1, flexBasis: 0 },
  wide: { flexGrow: 0 },
  press: { minHeight: t.week.column, alignItems: 'center', justifyContent: 'center', gap: d.gap.hair, borderRadius: d.round.md, paddingVertical: d.gap.sm },
  marks: { flexDirection: 'row', gap: d.gap.hair },
  mark: { width: t.week.mark, height: t.week.mark, borderRadius: d.round.full, alignItems: 'center', justifyContent: 'center' },
  ring: { borderWidth: v3.stroke.focus, borderRadius: d.round.full },
  dot: { width: t.week.dot, height: t.week.dot, borderRadius: d.round.full },
  inside: { width: t.week.dotInside, height: t.week.dotInside, borderRadius: d.round.full },
  keys: { flexDirection: 'row', flexWrap: 'wrap', columnGap: d.gap.xl, rowGap: d.gap.xs },
  keyed: { flexDirection: 'row', alignItems: 'center', gap: d.gap.sm },
});
