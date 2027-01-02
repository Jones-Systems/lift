// What is coming, and the way to change it: the calendar, the day someone picked, and everything after it.
import { useRef, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { addDays, longDay, monday, monthName, dateNumber, TODAY } from '../../core/dates';
import { countSets, nextWorkout, plural, todays, workoutOn } from '../../core/facts';
import { useForm } from '../../core/store';
import { Button, IconButton, Page, Row, Rows, Section, Stack, Tap, Txt, Icon } from '../../kit';
import { makeStyles, size, space } from '../../look';
import { extras } from '../../extras';
import { Pic } from '../../person';
import { Log } from './Log';
import { WorkoutPlan } from './Moves';
import { addWeeks, capital, dayWord, lastPlanned, loggedOn, onDay, openDay, place, sayOver, sayShifts, shiftsFor, todayStart } from './changes';
import { sizeOf } from './Today';
import { Weeks, type Over } from './Weeks';

const MANY = 5;
const range = (from: string, to: string) => `${monthName(from)} ${dateNumber(from)} to ${monthName(from) === monthName(to) ? '' : `${monthName(to)} `}${dateNumber(to)}`;

export function Plan() {
  const { s, go, change, set, mine } = useForm(), styles = useStyles(), [kept] = mine('today', todayStart), [over, setOver] = useState<Over | null>(null), [more, setMore] = useState(false), scroller = useRef<ScrollView>(null);
  const first = monday(TODAY), one = !!extras.oneWeek, few = one ? 1 : 2, rows = more ? MANY : few, until = one && !more ? addDays(first, 6) : null, now = todays(s), start = now && !now.done ? TODAY : nextWorkout(s)?.date ?? TODAY;
  const day = kept.day && kept.day >= first ? kept.day : start, w = workoutOn(s, day), log = loggedOn(s, day), past = day < TODAY;
  const pick = (date: string) => set((f) => openDay(f, date));
  const move = (id: string, to: string) => { const shifts = shiftsFor(s, id, to); if (shifts.length) change(sayShifts(shifts), (f) => openDay(place(f, shifts), to)); };
  const coming = [...s.workouts].filter((x) => x.date >= TODAY && !x.done && x.date !== day && (!until || x.date <= until)).sort((a, b) => a.date.localeCompare(b.date)), end = lastPlanned(s);
  const show = (date: string) => { pick(date); scroller.current?.scrollTo({ y: 0, animated: true }); };
  return <Page testID="plan" title="Plan" scroller={scroller}>
    <View style={styles.calendar}>
      <View style={styles.head}><Txt role="bodyStrong" style={styles.grow} accessibilityLiveRegion={over ? 'polite' : 'none'} testID="plan-line">{over ? sayOver(s, over.id, over.date) : range(first, addDays(first, rows * 7 - 1))}</Txt>
        {over ? null : <Tap testID="more-weeks" label={one ? (more ? 'Show one week' : 'Show the month') : more ? 'Show two weeks' : 'Show more weeks'} open={more} onPress={() => setMore(!more)} style={styles.more}><Txt role="bodyStrong" tone="action">{one ? (more ? 'One week' : 'Full month') : more ? 'Two weeks' : 'More weeks'}</Txt><Icon name={more ? 'chevron-up' : 'chevron-down'} tone="action" box={size.iconSmall} /></Tap>}</View>
      <Weeks testID="plan-day" from={first} rows={rows} picked={day} onPick={pick} onMove={move} onOver={setOver} />
      {coming.length ? <Txt role="meta" tone="soft" style={styles.hint}>Hold a workout, then slide it to another day.</Txt> : null}
    </View>
    {extras.plan ? <extras.plan /> : null}
    <View testID="plan-open" style={styles.open}>
      <View style={styles.title}><View style={styles.grow}><Txt role="bodyStrong" tone="action">{[capital(dayWord(day)), w?.time, w?.done || (!w && log) ? 'done' : ''].filter(Boolean).join(', ')}</Txt>
        <Txt role="exerciseTitle" accessibilityRole="header">{w?.name ?? log?.name ?? (end ? 'Rest day' : 'Nothing planned yet')}</Txt>{w && !w.done ? <Txt role="meta" tone="soft" digits>{sizeOf(w)}</Txt> : log ? <Txt role="meta" tone="soft" digits>{`${log.minutes} min, ${plural(countSets(log.moves), 'set')}`}</Txt> : null}</View></View>
      {w ? <WorkoutPlan key={w.id} w={w} /> : log ? <Log moves={log.moves} /> : <Stack gap="s16"><Txt tone="soft">{past ? 'Nothing was planned.' : end ? 'Nothing planned. Rest is when you get stronger.' : 'Pick a workout for this day, or tap another day.'}</Txt>{past ? null : <Button kind="quiet" icon="plus" testID="plan-add" label="Put a workout here" onPress={() => go('add-workout', { date: day })} />}</Stack>}
    </View>
    {coming.length || (end && !until) ? <Section title={coming.length ? 'Also coming up' : 'After that'}>
      {coming.length ? <Rows>{coming.map((x) => <Row key={x.id} testID={`plan-${x.id}`} left={<Pic id={x.moves[0]?.id ?? ''} playing={false} />} title={x.name} sub={`${[capital(dayWord(x.date)), x.time].filter(Boolean).join(', ')}\n${sizeOf(x)}`} onPress={() => show(x.date)} />)}</Rows> : null}
      {end && !until ? <Stack gap="s8"><Txt tone="soft">{`Your plan runs until ${dayWord(end)}.`}</Txt><Button kind="quiet" icon="calendar-plus" testID="add-weeks" label="Plan two more weeks" onPress={() => change('Two more weeks are in your plan.', addWeeks)} /></Stack> : null}
    </Section> : null}
  </Page>;
}
const useStyles = makeStyles(({ c, roomy }) => ({
  calendar: { backgroundColor: c.stage, borderRadius: size.radius, paddingHorizontal: space.s8, paddingTop: space.s12, paddingBottom: space.s12, gap: space.s8 }, head: { flexDirection: roomy ? 'column' : 'row', alignItems: roomy ? 'flex-start' : 'center', paddingHorizontal: space.s8, minHeight: size.target }, grow: { flex: 1, minWidth: 0 },
  more: { flexDirection: 'row', alignItems: 'center', gap: space.s4, minHeight: size.buttonSmall }, hint: { paddingHorizontal: space.s8 }, open: { gap: space.s16 }, title: { flexDirection: 'row', alignItems: 'flex-start' },
}));
