// A whole month, only when someone opens it. A filled day is done, a ring is planned, and a tap opens the day.
import { View } from 'react-native';
import { dayIs } from '../../whole/areas/today/changes';
import { addDays, dateNumber, longDay, monday, shortDate, TODAY } from '../../whole/core/dates';
import { workoutOn } from '../../whole/core/facts';
import { useForm } from '../../whole/core/store';
import { Icon, IconButton, Tap, Txt } from '../../whole/kit';
import { makeStyles, size, space } from '../../whole/look';
import { k, sizes } from './tokens';

const NAMES = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const first = (d: string) => `${d.slice(0, 7)}-01`, shift = (d: string, by: number) => first(addDays(first(d), by > 0 ? 32 : -1)), said = { done: 'done', planned: 'planned', missed: 'not done', free: 'nothing planned' } as const;
export const monthOf = (d: string) => `${NAMES[Number(d.slice(5, 7)) - 1]}${d.slice(0, 4) === TODAY.slice(0, 4) ? '' : ` ${d.slice(0, 4)}`}`;
export function Month({ month, at, onMonth, onDay }: { /** Any day in it. */ month: string; at: string; onMonth: (to: string) => void; onDay: (day: string) => void }) {
  const { s } = useForm(), styles = useStyles(), from = first(month), start = monday(from), weeks = Math.ceil((Number(addDays(shift(from, 1), -1).slice(8)) + (Date.parse(from) - Date.parse(start)) / 864e5) / 7);
  return <View testID="month" style={styles.month}>
    <View style={styles.head}><Txt role="sectionTitle" accessibilityLiveRegion="polite" style={styles.grow}>{monthOf(from)}</Txt><IconButton icon="chevron-left" label={`Back to ${monthOf(shift(from, -1))}`} testID="month-back" onPress={() => onMonth(shift(from, -1))} /><IconButton icon="chevron-right" label={`On to ${monthOf(shift(from, 1))}`} testID="month-next" onPress={() => onMonth(shift(from, 1))} /></View>
    <View aria-hidden style={styles.week}>{['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((x, i) => <View key={i} style={styles.cell}><Txt role="caption" tone="soft" maxFontSizeMultiplier={1.3}>{x}</Txt></View>)}</View>
    {Array.from({ length: weeks }, (_, n) => <View key={n} style={styles.week}>{Array.from({ length: 7 }, (_x, i) => addDays(start, n * 7 + i)).map((d) => {
      if (d.slice(0, 7) !== from.slice(0, 7)) return <View key={d} style={styles.cell} />; const is = dayIs(s, d), on = d === at, w = workoutOn(s, d);
      return <Tap key={d} testID={`month-${d}`} chosen={on} label={`${longDay(d)}, ${shortDate(d)}${d === TODAY ? ', today' : ''}. ${w ? `${w.name}, ${said[is]}` : said[is]}`} onPress={() => onDay(d)} style={styles.cell}><View style={[styles.mark, is === 'planned' && styles.planned, is === 'done' && styles.done, on && styles.on]}>{is === 'done' && !on ? <Icon name="check" tone="onAction" box={size.iconSmall - 2} /> : <Txt role={on || d === TODAY ? 'bodyStrong' : 'body'} digits tone={on ? 'onAction' : d === TODAY ? 'action' : 'ink'} maxFontSizeMultiplier={1.2}>{dateNumber(d)}</Txt>}</View></Tap>; })}</View>)}
  </View>;
}
const useStyles = makeStyles(({ c }) => ({ grow: { flex: 1, minWidth: 0 }, month: { gap: space.s2 }, head: { flexDirection: 'row', alignItems: 'center', gap: space.s8 }, week: { flexDirection: 'row' }, cell: { flex: 1, height: k.monthCell, alignItems: 'center', justifyContent: 'center' }, mark: { ...sizes.monthDay, ...sizes.ring, ...sizes.clear, alignItems: 'center', justifyContent: 'center' }, planned: { borderColor: c.action }, done: { backgroundColor: c.action, borderColor: c.action }, on: { backgroundColor: c.ink, borderColor: c.ink } }));
