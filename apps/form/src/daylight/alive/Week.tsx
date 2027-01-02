// Changing the week, in a panel. Every tap moves the columns above it straight away.
import { View } from 'react-native';
import { clock, minutesAt } from '../../whole/areas/today/changes';
import { addDays, longDay, monday, TODAY } from '../../whole/core/dates';
import { plural } from '../../whole/core/facts';
import { useForm } from '../../whole/core/store';
import { SheetBody, Tap, Txt } from '../../whole/kit';
import { makeStyles, space } from '../../whole/look';
import { wash } from '../shared/tokens';
import { Small } from './Panels';
import { join } from './say';
import { gutter, sizes } from './tokens';
import { LENGTHS, planned, reshape, weekOfPlan, type Hard, type Week as Shape } from './week';
import { Choose, Word } from './words';

const called = (d: number) => longDay(addDays(monday(TODAY), d)), hards = [{ id: 'light', label: 'Lighter' }, { id: 'plan', label: 'As planned' }, { id: 'heavy', label: 'Heavier' }] as const, MORNING = 450, GAP = 15;
export function WeekPanel() {
  const { s, change } = useForm(), styles = useStyles(), week = weekOfPlan(s), at = minutesAt(week.time), put = (patch: Partial<Shape>, words: string) => change(words, (f) => reshape(planned(f), { ...weekOfPlan(f), ...patch }));
  const flip = (d: number) => { const days = week.days.includes(d) ? week.days.filter((x) => x !== d) : [...week.days, d].sort(); if (days.length) put({ days }, days.length === 7 ? 'Every day now.' : `Now ${join(days.map(called))}.`); };
  return <SheetBody testID="week-panel">
    <View><Txt role="bodyStrong">{`${plural(week.days.length, 'day')} a week`}</Txt><View style={styles.days}>{[0, 1, 2, 3, 4, 5, 6].map((d) => { const on = week.days.includes(d); return <Tap key={d} role="checkbox" chosen={on} testID={`on-${d}`} label={called(d)} disabled={on && week.days.length === 1} onPress={() => flip(d)} style={[styles.day, on && styles.dayOn]}><Txt role="bodyStrong" tone={on ? 'onAction' : 'ink'} maxFontSizeMultiplier={1.2}>{called(d).slice(0, called(d).startsWith('T') || called(d).startsWith('S') ? 2 : 1)}</Txt></Tap>; })}</View></View>
    <View style={styles.pair}><Small testID="length" label="minutes each" value={`${week.minutes}`} less={() => week.minutes > LENGTHS.from && put({ minutes: week.minutes - LENGTHS.step }, `About ${week.minutes - LENGTHS.step} minutes each.`)} more={() => week.minutes < LENGTHS.to && put({ minutes: week.minutes + LENGTHS.step }, `About ${week.minutes + LENGTHS.step} minutes each.`)} />
      {at === null ? <Word testID="time-set" icon="clock" label="Set a time" onPress={() => put({ time: clock(MORNING) }, `Workouts start at ${clock(MORNING)}.`)} /> : <Small testID="time" label={`start, ${clock(at).slice(-2)}`} value={clock(at).slice(0, -3)} less={() => at > 240 && put({ time: clock(at - GAP) }, `Workouts start at ${clock(at - GAP)}.`)} more={() => at < 1380 && put({ time: clock(at + GAP) }, `Workouts start at ${clock(at + GAP)}.`)} />}</View>
    {at === null ? null : <Word testID="time-none" tone="soft" label="No set time" onPress={() => put({ time: undefined }, 'No set time.')} />}
    <View>{week.days.map((d) => <View key={d} style={styles.hard}><Txt role="bodyStrong" style={styles.name}>{called(d)}</Txt><Choose testID={`hard-${d}`} label={`How hard ${called(d)} is`} options={hards} value={week.hard[d] ?? 'plan'} onChange={(how: Hard) => put({ hard: { ...week.hard, [d]: how } }, how === 'plan' ? `${called(d)} is as planned.` : `${called(d)} is ${how === 'heavy' ? 'heavier' : 'lighter'}.`)} /></View>)}</View>
  </SheetBody>;
}
const useStyles = makeStyles(({ c, roomy, narrow }) => ({ days: { flexDirection: 'row', justifyContent: 'space-between', paddingTop: space.s8 }, day: { ...sizes.weekDay, ...(narrow && sizes.weekDayNarrow), backgroundColor: wash.leaf, alignItems: 'center', justifyContent: 'center' }, dayOn: { backgroundColor: c.action }, pair: { flexDirection: roomy || narrow ? 'column' : 'row', gap: gutter, alignItems: roomy || narrow ? 'stretch' : 'center' }, hard: { flexDirection: roomy || narrow ? 'column' : 'row', alignItems: roomy || narrow ? 'flex-start' : 'center', borderTopWidth: sizes.hair, borderTopColor: c.line, columnGap: space.s12 }, name: { width: roomy ? undefined : sizes.dayName.width } }));
