// The days of a week in one straight line: the day, its date, and whether its workout is done or still to come.
import { Fragment } from 'react';
import { View } from 'react-native';
import { longDay, shortDate, shortDay, TODAY } from '../../whole/core/dates';
import { workoutOn } from '../../whole/core/facts';
import { useForm } from '../../whole/core/store';
import { Icon, Tap, Txt } from '../../whole/kit';
import { makeStyles, useLook } from '../../whole/look';
import { dayIs } from '../../whole/areas/today/changes';
import { wash } from '../shared/tokens';
import { big, gutter, sizes } from './tokens';
import { Big } from './words';
import { dateNumber } from '../../whole/core/dates';

export function Days({ days, picked, onPick }: { days: readonly string[]; picked: string; onPick: (day: string) => void }) {
  const { s } = useForm(), styles = useStyles(), { scale } = useLook();
  return <View accessibilityRole="tablist" accessibilityLabel="Days" style={styles.row}>{days.map((d) => {
    const is = dayIs(s, d), w = workoutOn(s, d), on = d === picked, now = d === TODAY, said = is === 'done' ? `${w?.name ?? 'Workout'} done` : is === 'planned' ? `${w?.name} planned` : is === 'missed' ? `${w?.name}, not done` : 'Rest day';
    return <Fragment key={d}><Tap role="tab" testID={`day-${d}`} chosen={on} label={`${now ? 'Today' : longDay(d)}, ${shortDate(d)}. ${said}`} onPress={() => onPick(d)} style={styles.day}>
      <Txt role="caption" tone={on ? 'ink' : 'soft'} maxFontSizeMultiplier={1.1} numberOfLines={1}>{now ? (scale > 1.3 ? 'Now' : 'Today') : shortDay(d)}</Txt>
      <Big as={big.tiny} cap={1.2} tone={is === 'free' && !on ? 'soft' : 'ink'}>{dateNumber(d)}</Big>
      <View style={styles.mark}>{is === 'done' ? <Icon name="check" tone="action" box={sizes.dayMark} /> : is === 'planned' || is === 'missed' ? <View style={[styles.dot, is === 'missed' && styles.hollow]} /> : null}</View>
      <View style={[styles.under, on && styles.underOn]} /></Tap></Fragment>; })}</View>;
}
const useStyles = makeStyles(({ c }) => ({
  row: { flexDirection: 'row', paddingHorizontal: gutter / 2 }, day: { flex: 1, minHeight: sizes.day.height, alignItems: 'center', justifyContent: 'flex-end' }, mark: { height: sizes.dayMark, justifyContent: 'center' },
  dot: { ...sizes.dot, backgroundColor: c.action }, hollow: { backgroundColor: wash.glow }, under: { ...sizes.dayBar, alignSelf: 'stretch', marginHorizontal: gutter / 4, ...sizes.clear }, underOn: { backgroundColor: c.ink },
}));
