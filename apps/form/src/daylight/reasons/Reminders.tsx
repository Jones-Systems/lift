// Reminders: off until someone turns one on, and each shows the words it would send and the days it would come. Then the same on the phone's own home screen.
import { useState } from 'react';
import { View } from 'react-native';
import { AppIcon, wordsFor } from '../../whole/areas/snacks/Banner';
import { first, type Keep } from '../../whole/areas/snacks/keep';
import { comingUp, dayOf, nextDays, readClock, sayClock, type Kind } from '../../whole/areas/snacks/pings';
import { longDay, shortDay, TODAY } from '../../whole/core/dates';
import { nameOf, nextWorkout, plural, todays } from '../../whole/core/facts';
import { useForm } from '../../whole/core/store';
import { Field, Icon, Slide, Tap, Txt } from '../../whole/kit';
import { makeStyles, size, space, useLook } from '../../whole/look';
import { Pic } from '../../whole/person';
import { lift } from '../shared/tokens';
import { Line, Pill, Pills } from './parts';
import { Band, Mark, OneOf, Pile, Steps } from './Pile';
import { at } from './tokens';
import { chaptersOf, reasonsOf } from './why';

export function Reminders() {
  const { s, go, mine, say } = useForm(), [k, keep] = mine('snacks', first), on = k.workout || k.snack, hold = s.profile.onHold, { roomy } = useLook(), styles = useStyles(), list = comingUp(s, k);
  const quiet = (date: string) => { const d = dayOf(date); keep({ quiet: k.quiet.includes(d) ? k.quiet.filter((x) => x !== d) : [...k.quiet, d] } as Partial<Keep>); };
  return <Pile testID="reminders" title="Reminders" intro={hold ? 'Your workouts are on hold, so nothing is sent. Your choices are kept.' : 'You choose the time, the days and how many.'}>
    {k.blocked && on ? <Band tone="care" title="Your phone is holding these back" sub="Notifications from Form are off in your phone’s settings."><Pills><Pill ground testID="unblock" label="Open phone settings" onPress={() => { keep({ blocked: false }); say('Allowed in phone settings (sample).'); }} /></Pills></Band> : null}
    <One kind="workout" title="On workout days" on={k.workout} value={k.workoutAt} set={(workout) => keep({ workout })} move={(workoutAt) => keep({ workoutAt })} />
    <One kind="snack" title="A few minutes on other days" on={k.snack} value={k.snackAt} set={(snack) => keep({ snack })} move={(snackAt) => keep({ snackAt })} />
    {on ? <Band tone="leaf" title="Your next seven days" sub={`${list.length ? plural(list.length, 'reminder') : 'No reminders'}. Tap a day to keep it quiet, every week.`}>
      <View style={roomy ? undefined : styles.week}>{nextDays.map((date) => { const ping = list.find((x) => x.date === date), still = k.quiet.includes(dayOf(date)), what = still ? 'Quiet' : ping ? (ping.kind === 'workout' ? 'Workout' : 'A few minutes') : 'Nothing'; return <Tap key={date} role="checkbox" chosen={still} testID={`quiet-${dayOf(date)}`} label={`${date === TODAY ? 'Today' : longDay(date)}. ${what}`} onPress={() => quiet(date)} style={roomy ? styles.dayTall : styles.day}><Txt role="meta">{roomy ? longDay(date) : shortDay(date)}</Txt>{roomy ? <Txt role="meta" tone="soft">{what}</Txt> : <View style={[styles.dot, ping && styles.dotOn]}>{still ? <Icon name="moon" tone="soft" box={size.iconSmall} /> : ping ? <Icon name={ping.kind === 'workout' ? 'dumbbell' : 'zap'} tone="onAction" box={size.iconSmall} /> : null}</View>}</Tap>; })}</View>
      <View><Txt role="bodyStrong">{`At most ${k.most} a week`}</Txt><Slide testID="most" label="Reminders a week, at most" value={k.most} min={1} max={7} step={1} say={(n) => `${n} a week`} onChange={(most) => keep({ most })} /></View>
      <Txt role="meta">Never more than one a day. If three go by without an answer, they stop until you turn them on again.</Txt></Band> : null}
    <Band title="Without a reminder"><Line testID="to-home" title="Put it on your home screen" sub="What is next, every time you look at your phone" last onPress={() => go('home-screen')} /></Band>
  </Pile>;
}
function One({ kind, title, on, value, set, move }: { kind: Kind; title: string; on: boolean; value: number; set: (on: boolean) => void; move: (at: number) => void }) {
  const { s } = useForm(), styles = useStyles(), { title: head, text } = wordsFor(s, kind), [typed, setTyped] = useState<string | null>(null), [wrong, setWrong] = useState(false), done = () => { const x = typed?.trim() ? readClock(typed) : value; if (x === null) setWrong(true); else { move(x); setTyped(null); setWrong(false); } };
  return <Band tone={kind === 'workout' ? 'aqua' : 'sun'}><Mark testID={`remind-${kind}`} role="switch" title={title} sub={on ? null : kind === 'workout' ? 'One note on days that have a workout' : 'An offer of a short session'} on={on} last onPress={() => set(!on)} />
    {on ? <>{typed === null ? <Tap testID={`${kind}-time-words`} label={`${sayClock(value)}. Type a time`} onPress={() => setTyped('')} style={styles.clock}><Txt role="stat" digits>{sayClock(value)}</Txt></Tap> : <View style={styles.type}><View style={styles.grow}><Field hideLabel label="Type a time" autoFocus testID={`${kind}-time-type`} placeholder="Like 6:45 pm" value={typed} onChangeText={(x) => { setTyped(x); setWrong(false); }} onSubmitEditing={done} /></View><Pill ground testID={`${kind}-time-done`} label="Done" onPress={done} /></View>}
      {wrong ? <Txt tone="care" accessibilityLiveRegion="polite">Try a time like 6:45 pm.</Txt> : null}
      <Slide testID={`${kind}-time`} label={`${title}, time`} value={value} min={300} max={1320} step={15} say={sayClock} onChange={move} />
      <Txt role="meta">{`It says: “${/[.?!]$/.test(head) ? head : `${head}.`} ${text}”`}</Txt></> : null}</Band>;
}

/* ---------------- on the phone itself ---------------- */

/** Three moments of the phone outside the app. Tapping the picture lands where the real one would. */
export function HomeScreen() {
  const { s, go, home, mine } = useForm(), [k, keep] = mine('snacks', first), styles = useStyles(), w = todays(s), open = w && !w.done ? w : undefined, next = open ?? nextWorkout(s), what = next ? chaptersOf(s, next.moves).flatMap((x) => x.reason ?? []) : [], lead = next?.moves[0]?.id, r = what[0] ?? reasonsOf(s)[0], lock = k.show !== 'home';
  return <Pile testID="home-screen" title="On your phone" intro="See what is next, and what it is for, without opening Form.">
    <Band tone="aqua"><OneOf testID="show" label="Where" options={[{ id: 'home', label: 'Home screen' }, { id: 'lock', label: 'Locked' }, { id: 'live', label: 'In a workout' }]} value={k.show} onChange={(show) => keep({ show })} />
      {lock ? <Txt role="stat" digits style={styles.middle} maxFontSizeMultiplier={1.2}>9:41</Txt> : null}
      <Tap testID={lock ? 'lock-today' : 'widget-today'} label="Open it in Form" onPress={() => (k.show === 'live' && s.live ? go('workout') : home('today'))} style={styles.widget}><View style={styles.grow}>{k.show === 'live' ? <><Txt role="meta" tone="soft" maxFontSizeMultiplier={1.3}>{k.open && r ? `For ${r.about}` : 'Under way'}</Txt><Txt role="button" maxFontSizeMultiplier={1.3}>{k.open && lead ? nameOf(lead) : 'Your workout'}</Txt><Txt role="meta" digits maxFontSizeMultiplier={1.3}>Set 2. Rest 0:48</Txt></>
          : <><View style={styles.iconLine}><View style={styles.icon}><AppIcon /></View><Txt role="meta" tone="soft" maxFontSizeMultiplier={1.3}>{next ? (open ? 'Today' : longDay(next.date)) : 'Today'}</Txt></View><Txt role="button" maxFontSizeMultiplier={1.3}>{!next ? 'Nothing planned' : lock && !k.open ? 'A workout' : what.length ? `For ${what.slice(0, 2).map((x) => x.about).join(' and ')}` : next.name}</Txt>{next ? <Txt role="meta" digits maxFontSizeMultiplier={1.3}>{`${next.minutes} minutes`}</Txt> : null}</>}</View>{lead && (!lock || k.open) ? <Pic id={lead} box={at.bandPicSmall} start plain /> : null}</Tap>
      <Txt role="meta" style={styles.middle}>{k.show === 'live' ? 'A sample of a workout under way. Tap to go back to it.' : 'A sample. Tap it to see where it leads.'}</Txt></Band>
    {lock ? <Band tone="sun"><Mark testID="open-lock" role="switch" title="Show names and weights" sub={k.open ? 'Anyone who sees your locked phone can read them' : 'A locked phone only says that a workout is on'} on={k.open} last onPress={() => keep({ open: !k.open })} /><Txt role="meta">Sore spots and health answers never show here.</Txt></Band> : null}
    {k.show === 'live' ? <Band title="Nothing to set up" sub="It shows by itself when you start a workout, and goes when you finish." /> : <Band title="To add it"><Steps of={lock ? ['Touch and hold your lock screen, then tap Customize.', 'Tap the space under the time.', 'Pick Form.'] : ['Touch and hold an empty spot on your home screen.', 'Tap Edit, then Add Widget.', 'Pick Form, then the size you like.']} /></Band>}</Pile>;
}
const useStyles = makeStyles(({ c }) => ({
  grow: { flex: 1, minWidth: 0 }, middle: { textAlign: 'center' as const }, week: { flexDirection: 'row' }, day: { flex: 1, minHeight: size.button + space.s20, alignItems: 'center', justifyContent: 'center', gap: space.s4 }, dayTall: { minHeight: size.target, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }, dot: { ...at.pingDot, backgroundColor: c.panel, alignItems: 'center', justifyContent: 'center' }, dotOn: { backgroundColor: c.action },
  clock: { minHeight: size.target, alignSelf: 'flex-start' }, type: { flexDirection: 'row', alignItems: 'center', gap: space.s12 }, widget: { flexDirection: 'row', alignItems: 'center', gap: space.s12, backgroundColor: c.panel, ...at.widget, padding: space.s16, ...lift.low }, iconLine: { flexDirection: 'row', alignItems: 'center', gap: space.s8 }, icon: {},
}));
