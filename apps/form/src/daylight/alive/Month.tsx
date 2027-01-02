// A whole month, only once someone asks for it: every day with a bar as tall as its workout is long. A tap goes to that day's week.
import { useState } from 'react';
import { View } from 'react-native';
import { dayIs, loggedOn } from '../../whole/areas/today/changes';
import { addDays, dateNumber, longDay, monday, shortDate, TODAY } from '../../whole/core/dates';
import { plural, workoutOn } from '../../whole/core/facts';
import { useForm } from '../../whole/core/store';
import { Tap, Txt } from '../../whole/kit';
import { makeStyles, space } from '../../whole/look';
import { chart, wash } from '../shared/tokens';
import { Rise } from './alive';
import { gutter, sizes } from './tokens';
import { Round } from './words';

const NAMES = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'], LETTERS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
const step = (month: string, by: number) => { const [y, m] = month.split('-').map(Number), n = y * 12 + m - 1 + by; return `${Math.floor(n / 12)}-${`${(n % 12) + 1}`.padStart(2, '0')}`; };
export function Month({ day, onPick }: { day: string; onPick: (d: string) => void }) {
  const { s } = useForm(), styles = useStyles(), [month, setMonth] = useState(day.slice(0, 7)), from = monday(`${month}-01`), days = Array.from({ length: 42 }, (_, i) => addDays(from, i)), weeks = [0, 1, 2, 3, 4, 5].map((n) => days.slice(n * 7, n * 7 + 7)).filter((x) => x.some((d) => d.startsWith(month))), mine = days.filter((d) => d.startsWith(month) && dayIs(s, d) !== 'free'), done = mine.filter((d) => dayIs(s, d) === 'done').length;
  const minutes = (d: string) => loggedOn(s, d)?.minutes ?? workoutOn(s, d)?.minutes ?? 0, most = Math.max(40, ...mine.map(minutes)), name = NAMES[Number(month.slice(5)) - 1];
  return <View testID="month"><View style={styles.top}><Round on="white" icon="chevron-left" testID="month-before" label="The month before" onPress={() => setMonth(step(month, -1))} /><View style={styles.grow}><Txt role="sectionTitle" style={styles.center}>{name}</Txt><Txt role="meta" tone="soft" style={styles.center}>{mine.length ? [plural(mine.length, 'workout'), done ? `${done} done` : ''].filter(Boolean).join(', ') : 'Nothing planned'}</Txt></View><Round on="white" icon="chevron-right" testID="month-after" label="The month after" onPress={() => setMonth(step(month, 1))} /></View>
    <View style={styles.week}>{LETTERS.map((x, i) => <Txt key={i} role="caption" tone="soft" maxFontSizeMultiplier={1.1} style={[styles.slot, styles.center]}>{x}</Txt>)}</View>
    {weeks.map((list, n) => <Rise key={`${month}-${n}`} after={n * 40} from={20} again={month}><View style={styles.week}>{list.map((d) => { const is = dayIs(s, d), v = minutes(d), on = d === day, now = d === TODAY; return !d.startsWith(month) ? <View key={d} style={styles.slot} /> : <Tap key={d} testID={`month-${d}`} chosen={on} label={`${longDay(d)}, ${shortDate(d)}. ${is === 'free' ? 'Rest day' : `${v} minutes${is === 'done' ? ', done' : ''}`}`} onPress={() => onPick(d)} style={[styles.slot, styles.day, now && styles.today]}><Txt role="bodyStrong" digits maxFontSizeMultiplier={1.15} style={styles.center}>{dateNumber(d)}</Txt><View style={styles.bars}>{v ? <View style={[styles.bar, { height: Math.max(8, (v / most) * sizes.monthBar.height), backgroundColor: is === 'done' ? chart.bar : is === 'missed' ? wash.glow : chart.now }]} /> : null}</View></Tap>; })}</View></Rise>)}
  </View>;
}
const useStyles = makeStyles(({ c }) => ({ grow: { flex: 1, minWidth: 0 }, center: { textAlign: 'center' }, top: { flexDirection: 'row', alignItems: 'center', gap: space.s12, paddingHorizontal: gutter, paddingBottom: space.s8 }, week: { flexDirection: 'row', gap: space.s2 }, slot: { flex: 1, minWidth: 0 }, day: { ...sizes.monthDay, justifyContent: 'flex-end', paddingTop: space.s4 }, today: { backgroundColor: c.panel }, bars: { height: sizes.monthBar.height, justifyContent: 'flex-end' }, bar: { ...sizes.column } }));
