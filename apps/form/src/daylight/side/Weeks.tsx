// One week at a time: its days down one side, or across with the largest words. A whole month opens only when someone asks for it.
import { View } from 'react-native';
import { dayIs, loggedOn } from '../../whole/areas/today/changes';
import { addDays, dateNumber, longDay, monday, monthName, shortDate, shortDay, TODAY } from '../../whole/core/dates';
import { workoutOn } from '../../whole/core/facts';
import { useForm } from '../../whole/core/store';
import { Icon, IconButton, Tap, Txt } from '../../whole/kit';
import { makeStyles, space, useLook } from '../../whole/look';
import { Steady, Word } from './parts';
import { useSeam } from './Stand';
import { k, sizes, tone } from './tokens';

const seven = [0, 1, 2, 3, 4, 5, 6], firstOf = (d: string) => `${d.slice(0, 7)}-01`;
/** "This week", "Next week", "Jan 18 to 24". */
export function sayWeek(from: string) { const now = monday(TODAY), end = addDays(from, 6); return from === now ? 'This week' : from === addDays(now, 7) ? 'Next week' : from === addDays(now, -7) ? 'Last week' : `${shortDate(from)} to ${from.slice(0, 7) === end.slice(0, 7) ? dateNumber(end) : shortDate(end)}`; }
/** Which week is showing, with the one before and the one after beside it. */
export function WeekHead({ from, least, onWeek, onMonth }: { from: string; /** No week before this one. */ least?: string; onWeek: (from: string) => void; onMonth?: () => void }) {
  const styles = useStyles(), { edge } = useSeam();
  return <Steady><View style={[styles.weekHead, { paddingLeft: edge - space.s12, paddingRight: edge }]}>{least && from <= least ? <View style={styles.noArrow} /> : <IconButton bare icon="chevron-left" testID="week-before" label="The week before" onPress={() => onWeek(addDays(from, -7))} />}<Txt role="bodyStrong" accessibilityLiveRegion="polite" testID="week-name" numberOfLines={1} style={styles.weekName}>{sayWeek(from)}</Txt><IconButton bare icon="chevron-right" testID="week-after" label="The week after" onPress={() => onWeek(addDays(from, 7))} /><View style={styles.grow} />{onMonth ? <Word testID="month" icon="calendar-days" label="Month" spoken="Open the whole month" onPress={onMonth} /> : null}</View></Steady>;
}
type Days = { /** The Monday. */ from: string; at: string | null; onPick: (date: string) => void; off?: (date: string) => boolean };
/** The seven days down the field, together as tall as the room they have. The chosen one is open to the words. */
export function DayList({ at, onPick, from, off, h }: Days & { h: number }) {
  const { s } = useForm(), styles = useStyles(), { edge } = useSeam(), each = Math.max(k.dayRow, h / 7), tall = each >= k.dayTall;
  return <View accessibilityRole="radiogroup" accessibilityLabel={`Days, ${sayWeek(from).toLowerCase()}`}>{seven.map((i) => addDays(from, i)).map((d) => { const w = workoutOn(s, d), is = dayIs(s, d), on = d === at, today = d === TODAY, no = !!off?.(d), name = w?.name ?? loggedOn(s, d)?.name, short = `${shortDay(d)} ${dateNumber(d)}`, mark = is === 'done' ? <Icon name="check" tone="action" box={space.s16} /> : null;
    const day = <Txt role={tall ? 'meta' : 'caption'} tone={today ? 'action' : on ? 'ink' : 'soft'} style={today || on ? sizes.bold : undefined} numberOfLines={1}>{today ? `Today, ${short}` : short}</Txt>, words = <Txt role={name && tall ? 'bodyStrong' : 'meta'} style={name ? sizes.half : undefined} tone={no || !name ? 'soft' : 'ink'} numberOfLines={tall ? 2 : 1}>{name ?? 'Rest'}</Txt>;
    return <Tap key={d} role="radio" chosen={on} disabled={no} testID={`plan-${d}`} label={`${today ? 'Today, ' : ''}${longDay(d)}, ${shortDate(d)}. ${name ? `${name}${is === 'done' ? ', done' : is === 'missed' ? ', not done' : ''}` : 'No workout'}`} onPress={() => onPick(d)} style={[styles.day, { height: each, marginLeft: edge - space.s8 }, on && styles.dayOn]}><Steady to={tall ? k.chrome : 1}>
      <View style={styles.grow}>{day}{words}</View>{mark}</Steady></Tap>; })}</View>;
}
/** With the largest words the same seven days run across. */
export function DayStrip({ from, at, onPick, off }: Days) {
  const { s } = useForm(), styles = useStyles(), { edge } = useSeam();
  return <View accessibilityRole="tablist" style={[styles.strip, { paddingHorizontal: edge - space.s8 }]}>{seven.map((n) => addDays(from, n)).map((d) => { const on = d === at, w = workoutOn(s, d), is = dayIs(s, d);
    return <Tap key={d} role="tab" chosen={on} disabled={off?.(d)} testID={`plan-${d}`} label={`${longDay(d)}, ${shortDate(d)}. ${w?.name ?? 'No workout'}`} onPress={() => onPick(d)} style={styles.stripDay}><Steady to={1.1}><Txt role="caption" tone={on ? 'ink' : 'soft'}>{shortDay(d)}</Txt><View style={[styles.mark, on && styles.markOn]}><Txt role="bodyStrong" tone={on ? 'onAction' : d === TODAY ? 'action' : 'ink'}>{dateNumber(d)}</Txt></View><View style={styles.dotRow}>{is === 'done' ? <Icon name="check" tone="action" box={space.s12} /> : w ? <View style={styles.dot} /> : null}</View></Steady></Tap>; })}</View>;
}
/** The whole month. A day takes you to its week. */
export function Month({ at, onMonth, onPick, onClose }: { at: string; onMonth: (first: string) => void; onPick: (date: string) => void; onClose: () => void }) {
  const { s } = useForm(), styles = useStyles(), { edge, seam, gap } = useSeam(), { roomy } = useLook(), first = firstOf(at), next = firstOf(addDays(first, 32)), days = Math.round((Date.parse(next) - Date.parse(first)) / 864e5), from = monday(first), weeks = Math.ceil((Math.round((Date.parse(first) - Date.parse(from)) / 864e5) + days) / 7);
  const inside = Array.from({ length: days }, (_, i) => addDays(first, i)), did = inside.filter((d) => dayIs(s, d) === 'done').length, ahead = inside.filter((d) => d >= TODAY && dayIs(s, d) !== 'done' && workoutOn(s, d));
  return <View testID="month-view"><Steady><View style={[styles.weekHead, { paddingLeft: edge - space.s12, paddingRight: edge }]}><IconButton bare icon="chevron-left" testID="month-before" label="The month before" onPress={() => onMonth(firstOf(addDays(first, -1)))} /><Txt role="bodyStrong" accessibilityLiveRegion="polite" style={styles.monthName} numberOfLines={1}>{`${monthName(first)} ${first.slice(0, 4)}`}</Txt><IconButton bare icon="chevron-right" testID="month-after" label="The month after" onPress={() => onMonth(next)} /><View style={styles.grow} /><Word testID="month-close" label="Week" spoken="Back to one week" onPress={onClose} /></View></Steady>
    <View style={[styles.month, { paddingHorizontal: edge - space.s4 }]}><Steady to={1.1}><View style={styles.monthRow}>{seven.map((i) => <View key={i} style={styles.cell}><Txt role="caption" tone="soft">{shortDay(addDays(from, i))}</Txt></View>)}</View>
      {Array.from({ length: weeks }, (_, r) => <View key={r} style={styles.monthRow}>{seven.map((i) => addDays(from, r * 7 + i)).map((d) => { if (!d.startsWith(first.slice(0, 7))) return <View key={d} style={styles.cell} />; const is = dayIs(s, d), w = workoutOn(s, d), done = is === 'done', plan = !done && !!w && d >= TODAY;
        return <Tap key={d} testID={`month-${d}`} label={`${longDay(d)}, ${shortDate(d)}. ${w ? `${w.name}${done ? ', done' : ''}` : loggedOn(s, d)?.name ?? 'No workout'}`} onPress={() => onPick(d)} style={styles.cell}><View style={[styles.date, plan && styles.datePlan, done && styles.dateDone, d === TODAY && styles.dateToday]}><Txt role={done || plan || d === TODAY ? 'bodyStrong' : 'body'} tone={done ? 'onAction' : 'ink'}>{dateNumber(d)}</Txt></View></Tap>; })}</View>)}</Steady></View>
    <View style={[styles.sum, { paddingHorizontal: edge }]}>{did ? <View style={styles.key}><View style={[styles.sample, styles.dateDone]} /><Txt role="bodyStrong">{`${did} done`}</Txt></View> : null}{ahead.length ? <View style={styles.key}><View style={[styles.sample, styles.datePlan]} /><Txt role="bodyStrong">{`${ahead.length} planned`}</Txt></View> : null}</View>
    <View style={{ paddingHorizontal: edge }}>{ahead.slice(0, 4).map((d, i) => <Tap key={d} testID={`ahead-${d}`} label={`${longDay(d)}, ${workoutOn(s, d)!.name}`} onPress={() => onPick(d)} style={[styles.ahead, i > 0 && styles.hair]}><View style={roomy ? styles.grow : { width: seam + gap - edge }}><Txt tone={d === TODAY ? 'action' : 'soft'}>{d === TODAY ? 'Today' : `${shortDay(d)} ${dateNumber(d)}`}</Txt></View><Txt role="bodyStrong" style={styles.grow}>{workoutOn(s, d)!.name}</Txt></Tap>)}</View>
  </View>;
}
const useStyles = makeStyles(({ c }) => ({
  grow: { flex: 1, minWidth: 0 }, hair: { ...sizes.hairline, borderTopColor: tone.hair }, weekHead: { flexDirection: 'row', alignItems: 'center', minHeight: k.weekHead }, noArrow: { width: space.s12 }, weekName: { ...sizes.weekName, textAlign: 'center' }, monthName: { ...sizes.monthName, textAlign: 'center' },
  day: { flexDirection: 'row', alignItems: 'center', gap: space.s4, paddingHorizontal: space.s8 }, dayOn: { backgroundColor: c.page, ...sizes.chosenDay },
  strip: { flexDirection: 'row' }, stripDay: { flex: 1, minHeight: sizes.stripDay.minHeight, alignItems: 'center', justifyContent: 'center', gap: space.s2 }, mark: { ...sizes.dayMark, alignItems: 'center', justifyContent: 'center' }, markOn: { backgroundColor: c.ink }, dotRow: { ...sizes.dayFoot, justifyContent: 'center' }, dot: { ...sizes.dayDot, backgroundColor: c.action },
  month: { paddingTop: space.s4 }, monthRow: { flexDirection: 'row' }, cell: { flex: 1, minHeight: k.monthCell, alignItems: 'center', justifyContent: 'center' }, date: { ...sizes.date, alignItems: 'center', justifyContent: 'center' }, datePlan: { backgroundColor: tone.days }, dateDone: { backgroundColor: c.action }, dateToday: { ...sizes.ring, borderColor: c.ink },
  sum: { flexDirection: 'row', flexWrap: 'wrap', columnGap: space.s24, rowGap: space.s4, paddingTop: space.s16, paddingBottom: space.s8 }, key: { flexDirection: 'row', alignItems: 'center', gap: space.s8 }, sample: sizes.sample, ahead: { flexDirection: 'row', alignItems: 'center', minHeight: space.s48, paddingVertical: space.s8 },
}));
