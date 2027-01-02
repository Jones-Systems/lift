// The week as dots, two ways: part by part, which shows how much each got, or day by day, which shows what was trained when.
import { useMemo, useState } from 'react';
import { View } from 'react-native';
import { longDay, shortDay, TODAY } from '../../core/dates';
import { plural } from '../../core/facts';
import { useForm } from '../../core/store';
import type { Params } from '../../core/types';
import { Page, Row, Rows, Section, Segments, Tap, Txt } from '../../kit';
import { makeStyles, size, space, useLook } from '../../look';
import { partName, parts, sayParts, spread, total, weekOf, type Counts, type Day } from './keep';
import { Dots, Mark, PartKey, usePartColors } from './Mark';
import { sizes } from './tokens';
import { PartWeeks } from './Weeks';

const marks = (done: readonly (typeof parts)[number][], plan: readonly (typeof parts)[number][]) => [...done.map((part) => ({ part })), ...plan.map((part) => ({ part, plan: true }))];
/** Each part: its name, one mark for every set, and the count. */
export function PartRows({ done, plan }: { done: Counts; plan: Counts }) {
  const styles = useStyles(), { roomy } = useLook();
  return <View>{parts.map((p) => { const of = done[p] + plan[p];
    return <View key={p} testID={`part-row-${p}`} accessible accessibilityLabel={`${partName[p]}, ${of ? plan[p] ? `${done[p]} of ${plural(of, 'set')} done` : `${plural(done[p], 'set')} done` : 'nothing this week'}`} style={[styles.part, roomy && styles.tall]}>
      <View style={roomy ? styles.line : styles.name}><Txt role="bodyStrong">{partName[p]}</Txt>{roomy ? <Count done={done[p]} of={of} /> : null}</View>
      <View style={roomy ? undefined : styles.grow}>{of ? <Dots list={marks(Array(done[p]).fill(p), Array(plan[p]).fill(p))} /> : <Txt role="meta" tone="soft">Nothing this week</Txt>}</View>
      {roomy || !of ? null : <View style={styles.count}><Count done={done[p]} of={of} /></View>}
    </View>; })}</View>;
}
const Count = ({ done, of }: { done: number; of: number }) => <Txt role="meta" digits>{done === of ? `${done}` : `${done} of ${of}`}</Txt>;
function DayRow({ day }: { day: Day }) {
  const { go } = useForm(), styles = useStyles(), { roomy } = useLook(), done = total(day.done), plan = total(day.plan), { session } = day, said = `${longDay(day.date)}, ${done ? `${plural(done, 'set')} done. ${sayParts(day.done)}` : ''}${done && plan ? '. ' : ''}${plan ? `${plural(plan, 'set')} planned. ${sayParts(day.plan)}` : ''}${done || plan ? '' : 'nothing planned'}`;
  const inside = <><Txt role={day.date === TODAY ? 'bodyStrong' : 'body'} style={roomy ? undefined : styles.day}>{shortDay(day.date)}</Txt>
    <View style={roomy ? undefined : styles.grow}>{done || plan ? <Dots list={marks(spread(day.done), spread(day.plan))} /> : <Txt role="meta" tone="soft">{day.date < TODAY ? 'Nothing logged' : 'Free'}</Txt>}</View>
    {done || plan ? <Txt role="meta" digits>{done && plan ? `${done} of ${done + plan}` : `${done || plan}`}</Txt> : null}</>;
  return session ? <Tap testID={`day-row-${shortDay(day.date)}`} label={`${said}. Open it`} onPress={() => go('session', { id: session })} style={[styles.part, styles.dayRow, roomy && styles.tall]}>{inside}</Tap> : <View testID={`day-row-${shortDay(day.date)}`} accessible accessibilityLabel={said} style={[styles.part, styles.dayRow, roomy && styles.tall]}>{inside}</View>;
}
const ways = [{ id: 'part', label: 'By body part' }, { id: 'day', label: 'By day' }] as const;
/** Low on Today: how much each part got, and how much is still to come. */
export function WeekDots() {
  const { s, go } = useForm(), { on } = usePartColors(), styles = useStyles(), week = useMemo(() => weekOf(s), [s]);
  return on ? <Section testID="week-dots" title="Sets this week" action="Open" onAction={() => go('week-parts')}><View style={styles.card}><PartRows {...week} /><Said {...week} /></View></Section> : null;
}
/** A full mark is a set done, an empty one a set still planned. */
function Said({ done, plan }: { done: Counts; plan: Counts }) {
  const styles = useStyles(), left = total(plan);
  return <View style={styles.key}><View style={styles.one}><Mark part="hips" /><Txt role="meta" tone="soft">{`${total(done)} done`}</Txt></View>{left ? <View style={styles.one}><Mark part="hips" plan /><Txt role="meta" tone="soft">{`${left} still planned`}</Txt></View> : null}</View>;
}
/** A page of its own: the week both ways, the weeks before it, and how it all works. */
export function WeekParts({ p }: { p: Params }) {
  const { s, go } = useForm(), { on } = usePartColors(), styles = useStyles(), [way, setWay] = useState<'part' | 'day'>(p.by === 'day' ? 'day' : 'part'), week = useMemo(() => weekOf(s), [s]);
  return <Page testID="week-parts" title="Sets this week">
    {on ? <><View style={styles.card}>{way === 'part' ? <PartRows {...week} /> : <><View>{week.days.map((d) => <DayRow key={d.date} day={d} />)}</View><PartKey counts={week.done} all /></>}<Said {...week} />
      <Segments label="Sets this week" testID="week-by" options={ways} value={way} onChange={setWay} /></View><PartWeeks from="week" /></> : <Txt tone="soft">Your sets are plain now. Turn their colors on to see each body part.</Txt>}
    <Rows><Row testID="open-colors" title="Colors" sub="Choose one for each part" onPress={() => go('part-colors')} /><Row testID="how-counted" title="How sets count" onPress={() => go('sets-count')} /><Row testID="on-the-body" title="See every muscle" sub="The same week, on the body" onPress={() => go('week-body')} /></Rows>
  </Page>;
}
const useStyles = makeStyles(({ c }) => ({
  card: { backgroundColor: c.panel, borderRadius: size.card, borderWidth: size.line, borderColor: c.line, padding: space.s16, gap: space.s12 }, grow: { flex: 1, minWidth: 0 },
  part: { flexDirection: 'row', alignItems: 'center', gap: space.s8, ...sizes.partRow }, tall: { flexDirection: 'column', alignItems: 'stretch', gap: space.s4, paddingVertical: space.s8 }, name: sizes.name, line: { flexDirection: 'row', justifyContent: 'space-between', gap: space.s8 }, count: { ...sizes.count, alignItems: 'flex-end' },
  dayRow: sizes.dayRow, day: sizes.day, key: { flexDirection: 'row', flexWrap: 'wrap', ...sizes.key }, one: { flexDirection: 'row', alignItems: 'center', gap: space.s8 },
}));
