// Reminders: off until someone turns one on. Each shows its time, its words and where it leads, then the week it would bring.
import { useState } from 'react';
import { View } from 'react-native';
import { longDay, shortDay, TODAY } from '../../core/dates';
import { plural } from '../../core/facts';
import { useForm } from '../../core/store';
import { Arrive, Button, Field, Icon, IconButton, Note, Page, Row, Rows, Section, Slide, Stepper, Tap, Toggle, Txt } from '../../kit';
import { makeStyles, size, space, useLook } from '../../look';
import { Banner } from './Banner';
import { first, type Keep } from './keep';
import { comingUp, DAY_MINUTES, dayOf, nextDays, readClock, sayClock, STEP, type Kind } from './pings';
import { sizes } from './tokens';

export function Reminders() {
  const styles = useStyles(), { s, go, mine, say } = useForm(), [k, keep] = mine('snacks', first), on = k.workout || k.snack, hold = s.profile.onHold;
  return <Page testID="reminders" title="Reminders">
    {k.blocked && on ? <Note kind="care" icon="bell-off" title="Your phone is holding these back"><Txt tone="care">Reminders from Form are off in your phone's settings. Nothing will arrive until you allow them there.</Txt><Button small kind="quiet" testID="unblock" label="Open phone settings" style={styles.gap} onPress={() => { keep({ blocked: false }); say('Allowed in phone settings (sample).'); }} /></Note>
      : <Txt tone="soft">{hold ? 'Your workouts are on hold, so nothing will be sent. Your choices are kept.' : on ? 'You choose the time, the days and how many.' : 'Everything is off. Turn on only what would help.'}</Txt>}
    <View style={styles.pair}><One kind="workout" title="On workout days" off="One note on days that have a workout" on={k.workout} at={k.workoutAt} set={(workout) => keep({ workout })} move={(workoutAt) => keep({ workoutAt })} lands="Tapping it opens Today, with that workout ready." />
    <One kind="snack" title="A few minutes" off="An offer of a short session on other days" on={k.snack} at={k.snackAt} set={(snack) => keep({ snack })} move={(snackAt) => keep({ snackAt })} lands="Tapping it opens the short session, ready to go. Start begins it right away." /></View>
    {on ? <WeekAhead /> : null}
    <Rows><Row icon="house" testID="to-home" title="On your home screen" sub="See what's next without a reminder" onPress={() => go('home-screen')} /></Rows>
  </Page>;
}
function One({ kind, title, off, on, at, set, move, lands }: { kind: Kind; title: string; off: string; on: boolean; at: number; set: (on: boolean) => void; move: (at: number) => void; lands: string }) {
  const styles = useStyles();
  return <View style={styles.card}>
    <Toggle testID={`remind-${kind}`} title={title} sub={on ? `On, at ${sayClock(at)}` : off} on={on} onChange={set} />
    {on ? <Arrive fast rise={6} style={styles.open}>
      <TimeSlide label={`${title}, time`} value={at} onChange={move} testID={`${kind}-time`} />
      <View style={styles.phone}><Txt role="caption" tone="soft">On your phone</Txt><Banner kind={kind} at={at} actions /><Txt role="meta" tone="soft">{lands}</Txt></View>
    </Arrive> : null}
  </View>;
}
/** Any time of day: slide to it, step by 15 minutes, or tap the time and type it. */
export function TimeSlide({ label, value, onChange, testID }: { label: string; value: number; onChange: (at: number) => void; testID: string }) {
  const styles = useStyles(), [typed, setTyped] = useState<string | null>(null), [wrong, setWrong] = useState(false), step = (by: number) => onChange((value + by + DAY_MINUTES) % DAY_MINUTES);
  const done = () => { const at = typed === null ? null : typed.trim() ? readClock(typed) : value; if (at === null) { setWrong(true); return; } onChange(at); setTyped(null); setWrong(false); };
  return <View style={styles.time}>
    {typed === null ? <Tap testID={`${testID}-words`} label={`${sayClock(value)}. Type a time`} onPress={() => setTyped('')} style={styles.clock}><Txt role="value" digits>{sayClock(value)}</Txt><Icon name="pencil" tone="soft" box={size.iconSmall} /></Tap>
      : <View style={styles.type}><View style={styles.grow}><Field hideLabel label="Type a time" autoFocus testID={`${testID}-type`} placeholder="Like 6:45 pm" value={typed} onChangeText={(x) => { setTyped(x); setWrong(false); }} onSubmitEditing={done} /></View><Button small testID={`${testID}-done`} label="Done" onPress={done} /></View>}
    {wrong ? <Txt role="meta" tone="care" accessibilityLiveRegion="polite">Try a time like 6:45 pm or 18:45.</Txt> : null}
    <View style={styles.slide}><IconButton icon="minus" label="15 minutes earlier" testID={`${testID}-down`} onPress={() => step(-STEP)} /><View style={styles.grow}><Slide testID={testID} label={label} value={value} min={0} max={DAY_MINUTES - STEP} step={STEP} say={sayClock} onChange={onChange} /></View><IconButton icon="plus" label="15 minutes later" testID={`${testID}-up`} onPress={() => step(STEP)} /></View>
  </View>;
}
/** The next seven days as they would really go, with quiet days and the most someone wants. */
function WeekAhead() {
  const { s, mine } = useForm(), [k, keep] = mine('snacks', first), styles = useStyles(), { roomy } = useLook(), list = comingUp(s, k);
  const quiet = (date: string) => { const d = dayOf(date), was = k.quiet.includes(d); keep({ quiet: was ? k.quiet.filter((x) => x !== d) : [...k.quiet, d] } as Partial<Keep>); };
  return <Section title="Your next seven days">
    <Txt tone="soft">{`${list.length ? plural(list.length, 'reminder') : 'No reminders'}. Tap a day to keep it quiet, every week.`}</Txt>
    <View style={roomy ? styles.weekTall : styles.week}>{nextDays.map((date) => { const ping = list.find((p) => p.date === date), still = k.quiet.includes(dayOf(date)), what = still ? 'Quiet' : ping ? (ping.kind === 'workout' ? 'Workout' : 'A few minutes') : 'Nothing';
      return <Tap key={date} role="checkbox" testID={`quiet-${dayOf(date)}`} chosen={still} label={`${date === TODAY ? 'Today' : longDay(date)}. ${ping ? `${what}, ${sayClock(ping.at)}` : what}`} hint={still ? 'Lets reminders in again' : 'Keeps this day quiet'} onPress={() => quiet(date)} style={roomy ? styles.dayWide : styles.day}>
        <Txt role="caption" tone={date === TODAY ? 'ink' : 'soft'} style={roomy ? styles.grow : undefined}>{roomy ? (date === TODAY ? 'Today' : longDay(date)) : shortDay(date)}</Txt>
        <View style={[styles.mark, still ? styles.still : ping ? styles.ping : styles.none]}>{still ? <Icon name="moon" tone="soft" box={size.iconSmall} /> : ping ? <Icon name={ping.kind === 'workout' ? 'dumbbell' : 'zap'} tone="action" box={size.iconSmall} /> : null}</View>
        {roomy ? <Txt role="meta" tone="soft" style={styles.grow}>{what}</Txt> : null}</Tap>; })}</View>
    {roomy ? null : <View style={styles.keys}>{([['dumbbell', 'Workout'], ['zap', 'A few minutes'], ['moon', 'Quiet day']] as const).map(([icon, word]) => <View key={word} style={styles.key}><Icon name={icon} tone="soft" box={size.iconSmall} /><Txt role="caption" tone="soft">{word}</Txt></View>)}</View>}
    <View style={styles.most}><Txt role="bodyStrong">At most</Txt><Stepper testID="most" label="reminders a week" value={`${k.most}`} unit="a week" onDown={() => keep({ most: k.most - 1 })} onUp={() => keep({ most: k.most + 1 })} downOff={k.most <= 1} upOff={k.most >= 7} /></View>
    <Txt role="meta" tone="soft">Never more than one a day. If three go by without an answer, they stop until you turn them on again.</Txt>
  </Section>;
}
const useStyles = makeStyles(({ c }) => ({
  grow: { flex: 1, minWidth: 0 }, gap: { marginTop: space.s12, alignSelf: 'flex-start' },
  pair: { gap: space.s12 }, card: { backgroundColor: c.panel, borderRadius: size.card, borderWidth: size.line, borderColor: c.line, overflow: 'hidden' }, open: { gap: space.s16 }, phone: { backgroundColor: c.stage, padding: space.s12, gap: space.s8 },
  time: { paddingHorizontal: space.s16, gap: space.s4 }, clock: { flexDirection: 'row', alignItems: 'center', gap: space.s8, minHeight: size.target, alignSelf: 'flex-start' }, type: { flexDirection: 'row', alignItems: 'center', gap: space.s12 }, slide: { flexDirection: 'row', alignItems: 'center', gap: space.s12 },
  week: { flexDirection: 'row', justifyContent: 'space-between' }, weekTall: { gap: space.s4 }, day: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: space.s4, ...sizes.day }, dayWide: { flexDirection: 'row', alignItems: 'center', gap: space.s16, minHeight: size.target, justifyContent: 'space-between' },
  mark: { ...sizes.dayMark, alignItems: 'center', justifyContent: 'center' }, ping: { backgroundColor: c.chosen }, still: { backgroundColor: c.quiet }, none: { borderWidth: size.line, borderColor: c.line },
  keys: { flexDirection: 'row', flexWrap: 'wrap', gap: space.s16 }, key: { flexDirection: 'row', alignItems: 'center', gap: space.s4 }, most: { flexDirection: 'row', alignItems: 'center', gap: space.s24, flexWrap: 'wrap' },
}));
