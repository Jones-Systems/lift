import { memo, useMemo } from 'react';
import { View } from 'react-native';
import Reanimated, { useAnimatedStyle } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { useApp, useTheme } from '../app';
import { dayNumber, monthName, number, weekday, weekdayShort, type Entry } from '../data/sample';
import { useGrow, useSeen } from '../parts/motion';
import { Ornament } from '../parts/Ornament';
import { shadow } from '../parts/paint';
import { Button, Page, T, Tap } from '../parts/ui';
import { entryOrnament } from './progressMarks';
import { Choice, useKept } from './progressParts';
import { hours, monthYear, plural } from './progressWords';
import { s, size } from './history.tokens';

const kinds = [undefined, 'workout', 'snack'] as const;
type Month = { key: string; entries: Entry[] };

/** Every entry, newest first and a month at a time. Workouts lead; short snacks sit quietly between them. */
export function History() {
  const { state, route, back, canBack, go } = useApp();
  const { composed } = useTheme();
  const [kind, setKind] = useKept('kind');
  const all = useMemo(() => {
    const months: Month[] = [];
    state.history.forEach(e => { const key = e.date.slice(0, 7), last = months[months.length - 1]; if (last?.key === key) last.entries.push(e); else months.push({ key, entries: [e] }); });
    return months;
  }, [state.history]);
  // Asked for a month, the page opens there; newer months are one touch above.
  const asked = Math.max(0, all.findIndex(m => m.key === route.params?.date?.slice(0, 7)));
  const [from, setFrom] = useKept('from', asked), [count, setCount] = useKept('count', 3);
  const shown = all.map(m => ({ ...m, entries: m.entries.filter(e => !kinds[kind] || e.kind === kinds[kind]) })).slice(from, from + count);
  const next = all[from + count];
  const workouts = state.history.filter(e => e.kind === 'workout').length, snacks = state.history.length - workouts;
  const first = state.history[state.history.length - 1];
  return <Page back={canBack ? back : () => go('progress', undefined, 'back')} title={composed ? undefined : 'History'}>
    <View style={s.head}>
      <T role={composed ? 'hero' : 'title'} accessibilityRole="header">{composed ? 'History' : 'Everything you have done'}</T>
      {first && <T role="lead" tone="soft">{plural(workouts, 'workout')} and {plural(snacks, 'short snack')} since {monthYear(first.date)}.</T>}
    </View>
    <Choice options={['All', 'Workouts', 'Snacks']} value={kind} onChange={setKind} label="Show" style={s.choice} />
    {from > 0 && <Button kind="quiet" icon="up" label={'Newer: ' + monthName(all[from - 1].key + '-01')} onPress={() => { setFrom(from - 1); setCount(count + 1); }} style={s.later} />}
    {shown.map((m, i) => <MonthPage key={m.key} month={m} index={i} />)}
    {next && <Button kind="soft" icon="down" label={'Show ' + monthYear(next.key + '-01')} onPress={() => setCount(count + 2)} style={s.more} testID="more-months" />}
  </Page>;
}

const MonthPage = memo(function MonthPage({ month }: { month: Month; index: number }) {
  const { composed, c, shape } = useTheme();
  const done = month.entries.filter(e => e.kind === 'workout'), snacks = month.entries.length - done.length, weight = done.reduce((n, e) => n + e.weight, 0);
  const minutes = month.entries.reduce((n, e) => n + e.minutes, 0);
  const sum = [done.length && plural(done.length, 'workout'), snacks && plural(snacks, 'snack'), weight && number(weight) + ' lb', minutes && hours(minutes)].filter(Boolean).join(', ');
  return <View style={composed ? s.month : [s.card, shape.panel, { backgroundColor: c.raised }, shadow('0 0 0 1px #193D380D, 0 8px 24px #193D3812')]}>
    <View style={s.monthTop}>
      <T role={composed ? 'title' : 'heading'} accessibilityRole="header">{monthYear(month.key + '-01')}</T>
      <T role="note" tone="soft">{sum || 'A quiet month.'}</T>
    </View>
    {month.entries.map((e, i) => e.kind === 'workout' ? <Workout key={e.id} entry={e} index={i} last={i === month.entries.length - 1} /> : <Snack key={e.id} entry={e} index={i} last={i === month.entries.length - 1} />)}
  </View>;
});

const sway = (index: number) => 41 + (index % 2 ? 7 : -7);
/** One length of the stem the month grows along. Lengths meet at the middle, so they join whatever the text size. */
function Stem({ index, last, on }: { index: number; last: boolean; on: boolean }) {
  const { c } = useTheme(), x = sway(index), grow = useGrow(on);
  const down = useAnimatedStyle(() => ({ transform: [{ scaleY: grow.value }] }));
  return <Reanimated.View style={[s.stem, down]}>
    <Svg width="100%" height="100%" viewBox="0 0 82 100" preserveAspectRatio="none">
      <Path d={`M41 ${index ? 0 : 50}C41 18 ${x} 28 ${x} 50` + (last ? '' : `C${x} 72 41 82 41 100`)} stroke={c.edge} strokeWidth={1.8} fill="none" vectorEffect="non-scaling-stroke" strokeLinecap="round" />
    </Svg>
  </Reanimated.View>;
}
const Workout = memo(function Workout({ entry, index, last }: { entry: Entry; index: number; last: boolean }) {
  const { c, composed } = useTheme(), { go } = useApp();
  const [ref, seen] = useSeen();
  const grow = useGrow(seen, 90);
  const open = useAnimatedStyle(() => ({ transform: [{ rotate: -50 * (1 - grow.value) + 'deg' }, { scale: 0.45 + 0.55 * grow.value }] }));
  const day = weekday(entry.date) + ' ' + dayNumber(entry.date);
  const mark = <Reanimated.View style={[composed && s.mark, composed && { left: sway(index) - size.mark / 2 }, open]}>
    <Ornament of={entryOrnament(entry)} size={composed ? size.mark : size.coin} tones={{ ink: c.chart, vein: composed ? c.page : c.deep, outline: c.edge, accent: composed ? c.accent : c.chart2 }} />
  </Reanimated.View>;
  return <View ref={ref}><Tap label={entry.name + ', ' + day + ' ' + monthName(entry.date) + ', ' + number(entry.weight) + ' pounds, ' + plural(entry.minutes, 'minute')} hint="Opens this page"
    onPress={() => go('entry', { entry: entry.id })} style={composed ? s.row : s.rowFriendly} testID={'entry-' + entry.id}>
    {composed ? <View style={s.garland}><Stem index={index} last={last} on={seen} />{mark}</View> : <View style={[s.coin, { backgroundColor: c.deep }]}>{mark}</View>}
    <View style={composed ? s.words : s.wordsFriendly}>
      <T role="note" tone="soft">{day}</T>
      <T role="subheading">{entry.name}</T>
      <T>{number(entry.weight)} lb in {plural(entry.minutes, 'minute')}</T>
    </View>
  </Tap></View>;
});
const Snack = memo(function Snack({ entry, index, last }: { entry: Entry; index: number; last: boolean }) {
  const { c, composed } = useTheme();
  const [ref, seen] = useSeen();
  const right = index % 2 === 1;
  return <View ref={ref} style={composed ? s.snack : s.snackFriendly} accessible aria-label={entry.name + ', ' + weekday(entry.date) + ' ' + dayNumber(entry.date) + ', ' + plural(entry.minutes, 'minute')}>
    {composed ? <View style={s.garland}><Stem index={index} last={last} on={seen} />
      <View style={[s.bud, { left: sway(index) + (right ? -24 : 0) }]}><Svg width={24} height={24} viewBox="0 0 24 24"><Path d={right ? 'M24 20C16 22 6 18 2 6C14 6 22 10 24 20Z' : 'M0 20C8 22 18 18 22 6C10 6 2 10 0 20Z'} fill={c.chart2} /></Svg></View>
    </View> : <View style={s.snackCoin}><View style={[s.sun, { backgroundColor: c.accent }]} /></View>}
    <T role="note" tone="soft" style={s.snackWords}>{weekdayShort(entry.date)} {dayNumber(entry.date)}. {entry.name}, {entry.minutes} min</T>
  </View>;
});
