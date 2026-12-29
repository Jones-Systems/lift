import { useEffect, useRef } from 'react';
import { ScrollView, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { cancelAnimation, useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { tokens as v3 } from '../../../../features/shared/editions.tokens';
import { useReduceMotion } from '../../../../features/shared/motionProvider';
import { useStudioFontScale } from '../../../typeScale';
import type { DayMark } from '../model';
import { hop, Rise, Tap } from '../motion';
import { d, Done, Txt, useGround, useLarge } from '../ui';
import { dayWords, longDate, shortDay } from './days';
import { t } from './tokens';

/**
 * Seven equal days, each with its weekday, its date and at most one mark: a tick when a workout is done, a ring when one
 * is planned, a dot for an exercise snack. Every day opens. `waiting` counts days from Monday to today's workout.
 */
export function Week({ week, waiting, open, still }: { week: readonly DayMark[]; waiting?: number; open(day: DayMark): void; /** Without the arrival, for a second week. */ still?: boolean }) {
  const scale = Math.min(useStudioFontScale(), 1.7);
  const large = useLarge();
  const scroll = useRef<ScrollView>(null);
  if (large) {
    // Bigger words need wider days, so the week goes sideways and opens on today.
    const wide = t.week.large * scale;
    return (
      <ScrollView ref={scroll} horizontal showsHorizontalScrollIndicator={false} style={s.wide}
        onLayout={event => scroll.current?.scrollTo({ x: wide * (Math.max(0, week.findIndex(day => day.today)) + 0.5) - event.nativeEvent.layout.width / 2, animated: false })}>
        {week.map((day, i) => <Day key={day.date.getTime()} day={day} waiting={i === waiting} open={open} style={{ width: wide }} />)}
      </ScrollView>
    );
  }
  return (
    <View style={s.week}>
      {week.map((day, i) => still ? <Day key={day.date.getTime()} day={day} waiting={i === waiting} open={open} style={s.day} /> : (
        <Rise key={day.date.getTime()} index={i} distance={d.gap.sm} style={s.day}><Day day={day} waiting={i === waiting} open={open} /></Rise>
      ))}
    </View>
  );
}

function Day({ day, waiting, open, style }: { day: DayMark; waiting: boolean; open(day: DayMark): void; style?: StyleProp<ViewStyle> }) {
  const ground = useGround();
  return (
    <Tap accessibilityLabel={`${day.today ? 'Today, ' : ''}${longDate(day.date)}: ${dayWords(day, waiting)}`} onPress={() => open(day)} depth={0.95}
      style={[s.press, day.today && { backgroundColor: ground.panelOn }, style]}>
      <Txt role="small" tone={day.today ? 'ink' : 'muted'} center lines={1}>{day.today ? 'Today' : shortDay(day.date)}</Txt>
      <Txt role="strong" tone={day.today || day.done || day.planned ? 'ink' : 'muted'} center figures>{day.date.getDate()}</Txt>
      <DayState day={day} waiting={waiting && !day.today} />
    </Tap>
  );
}

/** The one mark a day carries. */
export function DayState({ day, waiting }: { day: Pick<DayMark, 'done' | 'planned' | 'snack'>; waiting?: boolean }) {
  const ground = useGround();
  if (day.done) return <Done size={t.week.mark} level={1} />;
  const ring = day.planned || waiting;
  return (
    <View style={s.mark}>
      {ring && <Settle style={[StyleSheet.absoluteFill, s.ring, { borderColor: ground.mark }]} />}
      {day.snack && <Settle style={[ring ? s.inside : s.dot, { backgroundColor: ground.mark }]} />}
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
export function WeekKey({ snack }: { snack: boolean }) {
  const entries = [['Done', { done: true, planned: false, snack: false }], ['Planned', { done: false, planned: true, snack: false }],
    ...(snack ? [['Exercise snack', { done: false, planned: false, snack: true }]] as const : [])] as const;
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
  mark: { width: t.week.mark, height: t.week.mark, borderRadius: d.round.full, alignItems: 'center', justifyContent: 'center' },
  ring: { borderWidth: v3.stroke.focus, borderRadius: d.round.full },
  dot: { width: t.week.dot, height: t.week.dot, borderRadius: d.round.full },
  inside: { width: t.week.dotInside, height: t.week.dotInside, borderRadius: d.round.full },
  keys: { flexDirection: 'row', flexWrap: 'wrap', columnGap: d.gap.xl, rowGap: d.gap.xs },
  keyed: { flexDirection: 'row', alignItems: 'center', gap: d.gap.sm },
});
