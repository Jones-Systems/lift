import { View } from 'react-native';
import { dateNumber, longDay, shortDate, shortDay, TODAY, weekOf } from '../../core/dates';
import { workoutOn } from '../../core/facts';
import { useForm } from '../../core/store';
import { Icon, Tap, Txt } from '../../kit';
import { makeStyles, size, space, useLook } from '../../look';
import { sizes } from './tokens';

/** One week in a row: done, still to come, or free. */
export function Week({ of = TODAY, onDay, onStage }: { of?: string; onDay?: (date: string) => void; onStage?: boolean }) {
  const { s } = useForm(), styles = useStyles(), { roomy } = useLook();
  return <View style={styles.week}>{weekOf(of).map((date) => {
    const w = workoutOn(s, date), done = !!w?.done || s.sessions.some((x) => x.date === date && !x.snack), today = date === TODAY;
    const words = `${longDay(date)}, ${shortDate(date)}${today ? ', today' : ''}. ${done ? 'Workout done' : w ? w.name : 'No workout'}`;
    return <Tap key={date} testID={`day-${date}`} label={words} onPress={onDay && (() => onDay(date))} style={styles.day}>
      <Txt role="caption" tone={today ? 'ink' : 'soft'}>{roomy ? shortDay(date)[0] : shortDay(date)}</Txt>
      <View style={[styles.dot, onStage && styles.onStage, w && !done && styles.planned, done && styles.done, today && !done && styles.today]}>{done ? <Icon name="check" tone="onAction" box={size.iconSmall} /> : <Txt role="meta" digits tone={w || today ? 'ink' : 'soft'} maxFontSizeMultiplier={1.3}>{dateNumber(date)}</Txt>}</View>
    </Tap>;
  })}</View>;
}
const useStyles = makeStyles(({ c }) => ({
  week: { flexDirection: 'row', justifyContent: 'space-between' }, day: { flex: 1, alignItems: 'center', gap: space.s4, ...sizes.day, justifyContent: 'center' },
  dot: { ...sizes.dot, alignItems: 'center', justifyContent: 'center' }, onStage: {}, planned: { backgroundColor: c.panel }, done: { backgroundColor: c.action }, today: { ...sizes.ring, borderColor: c.action, backgroundColor: c.panel },
}));
