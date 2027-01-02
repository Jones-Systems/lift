// The days of a week in one straight row. A filled day is done, a ring is planned, and a tap opens the day where you are.
import { View } from 'react-native';
import { dayIs, dayWord, type DayIs } from '../../whole/areas/today/changes';
import { addDays, dateNumber, longDay, shortDate, TODAY } from '../../whole/core/dates';
import { workoutOn } from '../../whole/core/facts';
import { useForm } from '../../whole/core/store';
import { Icon, Tap, Txt } from '../../whole/kit';
import { makeStyles, size, space, useLook } from '../../whole/look';
import { k, sizes } from './tokens';

const said: Record<DayIs, string> = { done: 'done', planned: 'planned', missed: 'not done', free: 'nothing planned' };
export function Days({ from, at, onDay, letters = true, onPage, testID = 'day' }: { /** A Monday. */ from: string; at: string; onDay: (date: string) => void; letters?: boolean; /** On white instead of the stage. */ onPage?: boolean; testID?: string }) {
  const { s } = useForm(), styles = useStyles(), { narrow } = useLook();
  return <View accessibilityRole="tablist" accessibilityLabel="Days" style={styles.days}>{Array.from({ length: 7 }, (_, i) => addDays(from, i)).map((d) => {
    const is = dayIs(s, d), on = d === at, today = d === TODAY, w = workoutOn(s, d), done = is === 'done';
    return <Tap key={d} role="tab" testID={`${testID}-${d}`} chosen={on} label={`${longDay(d)}, ${shortDate(d)}${today ? ', today' : ''}. ${w ? `${w.name}, ${said[is]}` : said[is]}`} onPress={() => onDay(d)} style={styles.day}>
      {letters ? <Txt role="caption" tone={on ? 'ink' : 'soft'} maxFontSizeMultiplier={1.3}>{longDay(d)[0]}</Txt> : null}
      <View style={[styles.mark, narrow && sizes.dayNarrow, is === 'planned' && styles.planned, done && styles.done, done && onPage && styles.doneOnPage, on && styles.on]}>{done && !on ? <Icon name="check" tone="action" box={size.iconSmall} /> : <Txt role="bodyStrong" digits tone={on ? 'onAction' : 'ink'} maxFontSizeMultiplier={1.2}>{dateNumber(d)}</Txt>}</View>
      <View style={[styles.dot, today && styles.dotOn]} />
    </Tap>; })}</View>;
}
/** "Today", "Friday", "Monday, Jan 11" */
export const dayTitle = (d: string) => { const words = dayWord(d); return words[0].toUpperCase() + words.slice(1); };

const useStyles = makeStyles(({ c }) => ({
  days: { flexDirection: 'row', minHeight: k.dayHigh }, day: { flex: 1, alignItems: 'center', gap: space.s2 }, mark: { ...sizes.day, ...sizes.ring, ...sizes.clear, alignItems: 'center', justifyContent: 'center' }, planned: { borderColor: c.action }, done: { backgroundColor: c.panel, borderColor: c.panel }, doneOnPage: { backgroundColor: c.chosen, borderColor: c.chosen }, on: { backgroundColor: c.ink, borderColor: c.ink },
  dot: { ...sizes.tickDot }, dotOn: { backgroundColor: c.action },
}));
