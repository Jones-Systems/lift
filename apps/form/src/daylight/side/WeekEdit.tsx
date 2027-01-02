// The whole week at once, on a panel from the bottom: one column a day. How tall it is says how long, how dark it is says how heavy.
import { useState } from 'react';
import { View } from 'react-native';
import { addDays, monday, shortDay, TODAY } from '../../whole/core/dates';
import { plural, setTime, workoutOn } from '../../whole/core/facts';
import { useForm } from '../../whole/core/store';
import type { DayId, Facts } from '../../whole/core/types';
import { Button, Icon, SheetBody, Tap, Txt } from '../../whole/kit';
import { makeStyles, size, space, useLook } from '../../whole/look';
import { chart } from '../shared/tokens';
import { clockAt, coming, dayName, heavyDays, minutesAt, sayDays, setDays, setHeavy, setUsualMinutes, trainingDays, usualMinutes } from '../words/facts';
import { Dial, Steady, Word } from './parts';
import { k, sizes, tone } from './tokens';

const ids: readonly DayId[] = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'], LEAST = 10, MOST = 90;
/** What one step back needs. */
type Was = Pick<Facts, 'workouts' | 'areas'>;
export function WeekEdit() {
  const { s, set, back, say } = useForm(), styles = useStyles(), { narrow, roomy, short } = useLook(), [was, setWas] = useState<Was[]>([]), on = trainingDays(s), heavy = heavyDays(s), minutes = usualMinutes(s), first = coming(s)[0], time = minutesAt(first?.time), next = addDays(monday(TODAY), 7), high = short ? k.week * 0.72 : k.week;
  const make = (run: (f: Facts) => Facts) => { const { workouts, areas } = s; setWas((list) => [...list, { workouts, areas }]); set((f) => ({ ...f, ...run(f) })); };
  const undo = () => { const last = was.at(-1); if (!last) return; setWas(was.slice(0, -1)); set((f) => ({ ...f, ...last })); };
  const lengths = ids.filter((d) => on.includes(d)).map((d) => workoutOn(s, addDays(next, ids.indexOf(d)))?.minutes ?? minutes), total = lengths.reduce((n, x) => n + x, 0), most = Math.max(60, ...lengths), toggle = (d: DayId) => make((f) => setDays(f, on.includes(d) ? on.filter((x) => x !== d) : ids.filter((x) => x === d || on.includes(x))));
  return <SheetBody testID="week-edit" footer={<View style={styles.foot}><Word testID="undo" icon="undo-2" label="Undo" tone="ink" disabled={!was.length} onPress={undo} /><Button testID="week-done" label="Done" onPress={() => { back(); if (was.length) say(`${plural(on.length, 'workout')} a week: ${sayDays(on)}.`); }} style={styles.grow} /></View>}>
    <View accessibilityLiveRegion="polite"><Txt role="sectionTitle">{on.length ? sayDays(on) : 'No days yet'}</Txt><Txt tone="soft">{`${plural(on.length, 'workout')}, ${total < 60 ? `${total} min` : `${Math.floor(total / 60)} hr${total % 60 ? ` ${total % 60} min` : ''}`} a week`}</Txt></View>
    <View><View style={styles.days}>{ids.map((d, i) => { const has = on.includes(d), hard = heavy.includes(d), w = workoutOn(s, addDays(next, i)), long = w?.minutes ?? minutes; return <Tap key={d} role="checkbox" chosen={has} testID={`week-${d}`} disabled={has && on.length === 1} label={`${dayName(d)}, ${has ? `${long} minutes` : 'no workout'}`} onPress={() => toggle(d)} style={styles.day}>
      <View style={[styles.column, { height: high }]}>{has ? <><Steady to={1.05}><Txt role="caption">{`${long}`}</Txt></Steady><View style={[styles.bar, hard && styles.barHard, { height: Math.max(k.weekLeast, ((high - space.s20) * long) / most) }]} /></> : <View style={styles.none} />}</View>
      <Steady to={1.15}><Txt role="bodyStrong" tone={has ? 'ink' : 'soft'}>{narrow || roomy ? shortDay(addDays(next, i)).slice(0, 2) : shortDay(addDays(next, i))}</Txt></Steady></Tap>; })}</View>
      <Txt role="bodyStrong" style={styles.label}>Heavier days</Txt>
      <View style={styles.days}>{ids.map((d) => { const has = on.includes(d), hard = heavy.includes(d); return has ? <Tap key={d} role="checkbox" chosen={hard} testID={`heavy-${d}`} label={`${dayName(d)}, ${hard ? 'heavier' : 'usual weight'}`} onPress={() => make((f) => setHeavy(f, hard ? heavy.filter((x) => x !== d) : ids.filter((x) => x === d || heavy.includes(x))))} style={styles.day}><View style={[styles.hard, hard && styles.hardOn]}><Icon name="dumbbell" tone={hard ? 'onAction' : 'soft'} box={size.iconSmall} /></View></Tap> : <View key={d} style={styles.day} />; })}</View>
      <Txt role="meta" tone="soft">{heavy.length ? '5 lb more, 2 reps fewer.' : 'The same weights every day.'}</Txt></View>
    <View style={[styles.dials, (roomy || narrow) && styles.stack]}><View style={styles.half}><Txt role="bodyStrong">How long</Txt><Dial small testID="week-minutes" label="Minutes each time" unit="minutes" value={`${minutes}`} lessOff={minutes <= LEAST} less={() => make((f) => setUsualMinutes(f, Math.max(LEAST, minutes - 5)))} more={() => make((f) => setUsualMinutes(f, Math.min(MOST, minutes + 5)))} /></View>
      <View style={styles.half}><Txt role="bodyStrong">What time</Txt><Dial small testID="week-time" label="Time of day" unit={clockAt(time).split(' ')[1]} value={clockAt(time).split(' ')[0]} less={() => make((f) => allAt(f, time - 30))} more={() => make((f) => allAt(f, time + 30))} /></View></View>
  </SheetBody>;
}
const allAt = (f: Facts, at: number) => { const time = clockAt((at + 1440) % 1440); return coming(f).reduce((x, w) => setTime(x, w.id, time), f); };
const useStyles = makeStyles(({ c }) => ({
  grow: { flex: 1, minWidth: 0 }, foot: { flexDirection: 'row', alignItems: 'center', gap: space.s20 }, days: { flexDirection: 'row' }, day: { flex: 1, alignItems: 'center', justifyContent: 'flex-end', gap: space.s4, minHeight: size.target }, column: { alignItems: 'center', justifyContent: 'flex-end', gap: space.s2 }, bar: { ...sizes.weekBar, ...sizes.weekWide, backgroundColor: chart.bar }, barHard: { backgroundColor: chart.now }, none: { ...sizes.weekNone, ...sizes.weekWide, backgroundColor: tone.todo },
  label: { marginTop: space.s16 }, hard: { ...sizes.hard, alignItems: 'center', justifyContent: 'center', backgroundColor: tone.control }, hardOn: { backgroundColor: chart.now }, dials: { flexDirection: 'row', gap: space.s24 }, stack: { flexDirection: 'column', gap: space.s12 }, half: { flex: 1, gap: space.s8 },
}));
