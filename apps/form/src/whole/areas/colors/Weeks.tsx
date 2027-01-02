// Four weeks side by side on Progress. Every dot is a set, so a taller heap is a fuller week, and its colors show what it was made of.
import { useMemo, useState } from 'react';
import { View } from 'react-native';
import { addDays, monday, shortDate, TODAY } from '../../core/dates';
import { plural } from '../../core/facts';
import { useForm } from '../../core/store';
import { Section, Tap, Txt } from '../../kit';
import { makeStyles, size, space, useLook } from '../../look';
import { sayParts, spread, total, weekOf } from './keep';
import { Mark, PartKey, usePartColors } from './Mark';
import { sizes } from './tokens';

const WEEKS = 4;
/** `from` is the page it is already on. */
export function PartWeeks({ from }: { from?: 'week' }) {
  const { s, go } = useForm(), { on } = usePartColors(), styles = useStyles(), { narrow, scale } = useLook(), start = monday(TODAY), [picked, setPicked] = useState(WEEKS - 1);
  const weeks = useMemo(() => Array.from({ length: WEEKS }, (_, i) => { const day = addDays(start, (i + 1 - WEEKS) * 7); return { from: day, done: weekOf(s, day).done }; }), [s, start]), on4 = weeks[picked], now = picked === WEEKS - 1;
  // The marks here stay one size, so a heap is as wide as its place.
  const dot = (narrow ? sizes.heap.dotNarrow : sizes.heap.dot) / Math.min(sizes.grow, scale);
  if (!on || !s.sessions.length) return null;
  return <Section testID="part-weeks" title={from ? 'Week by week' : 'Sets by body part'} {...(!from && { action: 'Open', onAction: () => go('week-parts') })}>
    <View accessibilityRole="radiogroup" accessibilityLabel="Week" style={styles.weeks}>{weeks.map(({ from: day, done }, i) => { const on1 = i === picked;
      return <Tap key={day} role="radio" testID={`week-heap-${i}`} chosen={on1} label={`${i === WEEKS - 1 ? 'This week' : `Week of ${shortDate(day)}`}, ${plural(total(done), 'set')}. ${sayParts(done)}`} onPress={() => setPicked(i)} style={[styles.week, on1 && styles.picked]}>
        <View style={styles.room}><View style={[styles.heap, narrow && styles.heapNarrow]}>{spread(done).map((p, n) => <Mark key={n} part={p} box={dot} />)}</View></View>
        <Txt role="bodyStrong" digits maxFontSizeMultiplier={sizes.label}>{`${total(done)}`}</Txt><Txt role="caption" tone={on1 ? 'ink' : 'soft'} numberOfLines={1} maxFontSizeMultiplier={sizes.label}>{i === WEEKS - 1 ? 'Now' : shortDate(day)}</Txt>
      </Tap>; })}</View>
    <View accessibilityLiveRegion="polite" style={styles.words}><Txt role="bodyStrong" testID="heap-week">{now ? `This week so far, ${plural(total(on4.done), 'set')}` : `${shortDate(on4.from)} to ${shortDate(addDays(on4.from, 6))}, ${plural(total(on4.done), 'set')}`}</Txt><PartKey counts={on4.done} all /></View>
  </Section>;
}
const wide = (dot: number) => sizes.heap.across * (dot + sizes.heap.gap);
const useStyles = makeStyles(({ c }) => ({
  weeks: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'stretch' }, week: { alignItems: 'center', justifyContent: 'flex-end', paddingVertical: space.s8, flex: 1, borderRadius: size.small }, picked: { backgroundColor: c.quiet }, room: { minHeight: sizes.heap.least, justifyContent: 'flex-end', paddingBottom: space.s4 },
  heap: { width: wide(sizes.heap.dot), flexDirection: 'row', flexWrap: 'wrap-reverse', gap: sizes.heap.gap }, heapNarrow: { width: wide(sizes.heap.dotNarrow) }, words: { gap: space.s8 },
}));
