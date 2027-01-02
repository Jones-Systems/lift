// Form outside the app: reminders someone turns on, and Today as marks on the home screen and the locked phone.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { TextInput, View } from 'react-native';
import { useInputType } from '../../variants/a/theme';
import { AppIcon, wordsFor } from '../../whole/areas/snacks/Banner';
import { first } from '../../whole/areas/snacks/keep';
import { comingUp, DAY_MINUTES, dayOf, nextDays, readClock, sayClock, STEP, type Kind } from '../../whole/areas/snacks/pings';
import { minutesOf, places, shortFor, shortOnes, thisWeek, wheres } from '../../whole/areas/snacks/sessions';
import { longDay, shortDate, shortDay, TODAY, weekOf } from '../../whole/core/dates';
import { allDone, beginWorkout, endRest, logSet, nameOf, nextWorkout, plural, todays } from '../../whole/core/facts';
import { useWorkout } from '../../whole/core/live';
import { useForm } from '../../whole/core/store';
import type { Facts, Params, Workout } from '../../whole/core/types';
import { Button, Icon, Tap, Txt, type IconName } from '../../whole/kit';
import { makeStyles, size, space, useLook } from '../../whole/look';
import { Pic } from '../../whole/person';
import { useShowing } from '../../whole/place';
import { wash } from '../shared/tokens';
import { clock } from '../shared/useTraining';
import { hearsWords, useLiveCoach } from './coaching';
import { useOpen } from './glance';
import { Aside, Main, Numbered, OnOff, Opens, Round, Tape, Title } from './more';
import { Act, Band, Big, Flat, Mark, Num, Part, Sets, Steady, Unfold, Words } from './parts';
import { gutter, sizes } from './tokens';

/* ---------------- reminders ---------------- */

export function Reminders() {
  const { s, mine, say } = useForm(), open = useOpen(), styles = useStyles(), [k, keep] = mine('snacks', first), on = k.workout || k.snack, hold = s.profile.onHold;
  return <Flat testID="reminders"><Main gap="wide"><Title sub={hold ? 'Your workouts are on hold, so nothing is sent. Your choices are kept.' : on ? 'You choose the time, the days and how many.' : 'Everything is off. Turn on only what would help.'}>Reminders</Title>
    {k.blocked && on ? <View style={styles.list}><Aside>Your phone is holding these back. Reminders from Form are off in your phone’s settings.</Aside><Button small kind="quiet" testID="unblock" label="Open phone settings" style={styles.left} onPress={() => { keep({ blocked: false }); say('Allowed in phone settings (sample).'); }} /></View> : null}
    <View style={styles.list}><One kind="workout" title="On workout days" off="One note on days that have a workout" on={k.workout} at={k.workoutAt} set={(workout) => keep({ workout })} move={(workoutAt) => keep({ workoutAt })} lands="Tapping it opens Today, with that workout ready." />
      <One kind="snack" title="A few minutes" off="An offer of a short session on other days" on={k.snack} at={k.snackAt} set={(snack) => keep({ snack })} move={(snackAt) => keep({ snackAt })} lands="Tapping it opens the short session, ready to go." /></View></Main>
    <Band>{on ? <Ahead /> : null}<View><Opens testID="to-home" big title="On your home screen" sub="See what is next without a reminder" onPress={() => open('home-screen')} /></View></Band></Flat>;
}
function One({ kind, title, off, on, at, set, move, lands }: { kind: Kind; title: string; off: string; on: boolean; at: number; set: (on: boolean) => void; move: (at: number) => void; lands: string }) {
  const styles = useStyles();
  return <View><OnOff testID={`remind-${kind}`} title={title} sub={on ? `On, at ${sayClock(at)}` : off} on={on} onChange={set} />
    <Unfold open={on}><View style={styles.one}><When testID={`${kind}-time`} label={`${title}, time`} value={at} onChange={move} /><View style={styles.phone}><Note kind={kind} at={at} /><Txt role="meta" tone="soft">{lands}</Txt></View></View></Unfold></View>;
}
const times = [{ id: '420', label: 'Morning' }, { id: '750', label: 'Midday' }, { id: '1080', label: 'Evening' }] as const;
/** Any time of day: slide to it, tap a word, or tap the time and type it. */
function When({ label, value, onChange, testID }: { label: string; value: number; onChange: (at: number) => void; testID: string }) {
  const styles = useStyles(), { c } = useLook(), type = useInputType('body'), [typed, setTyped] = useState<string | null>(null), [wrong, setWrong] = useState(false);
  const done = () => { const at = typed === null ? null : typed.trim() ? readClock(typed) : value; if (at === null) { setWrong(true); return; } onChange(at); setTyped(null); setWrong(false); };
  return <View style={styles.list}>
    {typed === null ? <Tap testID={`${testID}-words`} label={`${sayClock(value)}. Type a time`} onPress={() => setTyped('')} style={styles.clock}><Big as={sizes.clock} digits>{sayClock(value)}</Big><Icon name="pencil" tone="soft" box={size.iconSmall} /></Tap>
      : <View style={styles.type}><TextInput testID={`${testID}-type`} accessibilityLabel="Type a time" placeholder="Like 6:45 pm" placeholderTextColor={c.soft} autoFocus value={typed} onChangeText={(x) => { setTyped(x); setWrong(false); }} onSubmitEditing={done} {...type.scaling} style={[type.style, styles.input]} /><Button small testID={`${testID}-done`} label="Done" onPress={done} /></View>}
    {wrong ? <Txt role="meta" tone="care" accessibilityLiveRegion="polite">Try a time like 6:45 pm or 18:45.</Txt> : null}
    <Tape testID={testID} label={label} value={value} min={0} max={DAY_MINUTES - STEP} step={STEP} every={8} say={sayClock} name={(v) => sayClock(v).replace(':00', '')} onChange={onChange} />
    <Words label="Time of day" testID={`${testID}-part`} options={times} value={`${value}` as '420'} onChange={(id) => onChange(Number(id))} /></View>;
}
/** A reminder as the phone shows it, in the words it would really use. */
function Note({ kind, at }: { kind: Kind; at: number }) {
  const { s, go, home, say } = useForm(), { start } = useWorkout(), styles = useStyles(), { roomy } = useLook(), [k] = useForm().mine('snacks', first), { title, text } = wordsFor(s, kind), x = kind === 'snack' ? shortFor(s, { ...k, where: wheres(s).includes(k.where) ? k.where : 'chair' }) : null;
  return <View style={styles.list}><Tap testID={`ping-${kind}`} label={`${title} ${text}`} onPress={() => (kind === 'workout' ? home('today') : go('snacks'))} style={styles.note}><AppIcon /><View style={styles.grow}><View style={styles.between}><Txt role="bodyStrong" style={styles.grow}>{title}</Txt>{roomy ? null : <Txt role="caption" tone="soft" digits>{sayClock(at)}</Txt>}</View><Txt role="meta">{text}</Txt></View></Tap>
    <View style={styles.acts}>{kind === 'snack' ? <Act white testID="ping-start" label="Start" onPress={() => (x ? start(x) : go('snacks'))} /> : null}<Act white testID="ping-later" label="In an hour" onPress={() => say(`We’d ask once more at ${sayClock(at + 60)}, and then not again today.`)} /><Act white testID="ping-not" label="Not today" onPress={() => say('All right. Nothing more today.')} /></View></View>;
}
/** The next seven days as they would really go. */
function Ahead() {
  const { s, mine } = useForm(), [k, keep] = mine('snacks', first), styles = useStyles(), { roomy } = useLook(), list = comingUp(s, k);
  return <Part testID="ahead" title="Your next seven days"><Txt tone="soft">{`${list.length ? plural(list.length, 'reminder') : 'No reminders'}. Tap a day to keep it quiet, every week.`}</Txt>
    <View style={roomy ? undefined : styles.week}>{nextDays.map((date) => { const ping = list.find((p) => p.date === date), id = dayOf(date), still = k.quiet.includes(id), what = still ? 'Quiet' : ping ? (ping.kind === 'workout' ? 'Workout' : 'A few minutes') : 'Nothing', day = date === TODAY ? 'Today' : longDay(date);
      return <Tap key={date} role="checkbox" chosen={still} testID={`quiet-${id}`} label={`${day}. ${ping ? `${what}, ${sayClock(ping.at)}` : what}`} hint={still ? 'Lets reminders in again' : 'Keeps this day quiet'} onPress={() => keep({ quiet: still ? k.quiet.filter((x) => x !== id) : [...k.quiet, id] })} style={roomy ? styles.dayLine : styles.day}>
        <View style={[styles.dayMark, ping && !still && styles.dayOn]}>{still ? <Icon name="moon" tone="soft" box={size.iconSmall} /> : ping ? <Icon name={ping.kind === 'workout' ? 'dumbbell' : 'timer'} tone="onAction" box={size.iconSmall} /> : null}</View><Steady to={roomy ? 2 : 1.15}><Txt role={date === TODAY ? 'bodyStrong' : 'meta'}>{roomy ? `${day}: ${what.toLowerCase()}` : shortDay(date).slice(0, 3)}</Txt></Steady></Tap>; })}</View>
    {roomy ? null : <View style={styles.keys}>{([['dumbbell', 'Workout'], ['timer', 'A few minutes'], ['moon', 'Quiet']] as readonly [IconName, string][]).map(([icon, word]) => <View key={word} style={styles.key}><Icon name={icon} tone="soft" box={size.iconSmall} /><Txt role="meta" tone="soft">{word}</Txt></View>)}</View>}
    <View style={[styles.most, roomy && styles.tall]}><Txt role="bodyStrong">At most</Txt><View style={styles.num}><Num testID="most" label="reminders a week" value={`${k.most}`} unit="a week" onStep={(by) => keep({ most: Math.max(1, Math.min(7, k.most + by)) })} /></View></View>
    <Txt role="meta" tone="soft">Never more than one a day. If three go by without an answer, they stop until you turn them on again.</Txt></Part>;
}

/* ---------------- on the phone itself ---------------- */

const shows = [{ id: 'home', label: 'Home screen' }, { id: 'lock', label: 'Locked' }, { id: 'live', label: 'In a workout' }] as const;
export function HomeScreen({ p }: { p?: Params }) {
  const { mine } = useForm(), [kept, keep] = mine('snacks', first), [fixed, free] = useState(p?.show === 'live'), k = fixed ? { ...kept, show: 'live' as const } : kept, styles = useStyles(), steps = k.show === 'home' ? ['Touch and hold an empty spot on your home screen.', 'Tap Edit, then Add Widget.', 'Pick Form, then the size you like.'] : ['Touch and hold your lock screen, then tap Customize.', 'Tap the space under the time.', 'Pick Form.'];
  return <Flat testID="home-screen"><Main><Title sub="Your sets as round marks, outside the app too. Tap one to go there.">On your phone</Title><Words label="Where" testID="show" options={shows} value={k.show} onChange={(show) => { free(false); keep({ show }); }} /></Main>
    <View style={styles.wall}><Steady to={1.2}>{k.show === 'home' ? <Widgets /> : k.show === 'lock' ? <Locked /> : <Working />}</Steady></View>
    <Band>{k.show === 'home' ? null : <View style={styles.list}><OnOff testID="open-lock" title="Show names and weights" sub={k.open ? 'Anyone who sees your locked phone can read them' : 'A locked phone only says that a workout is on'} on={k.open} onChange={(open) => keep({ open })} /><Txt role="meta" tone="soft">Sore spots, health answers and your week by body part never show on a locked phone.</Txt></View>}
      {k.show === 'live' ? null : <Part title="To add it"><Numbered calm of={steps} /></Part>}</Band></Flat>;
}
const Widget = ({ children, says }: { children: ReactNode; says: string }) => { const styles = useStyles(); return <View style={styles.list}><View style={styles.widget}>{children}</View><Txt role="caption" tone="soft" style={styles.center}>{says}</Txt></View>; };
const weekDone = (workouts: readonly Workout[]) => { const week = weekOf(TODAY), planned = workouts.filter((x) => week.includes(x.date)); return { week, planned, done: planned.filter((x) => x.done).length }; };
function Widgets() {
  const { s, home, go, mine } = useForm(), { start } = useWorkout(), open = useOpen(), [k] = mine('snacks', first), styles = useStyles(), { narrow } = useLook(), w = todays(s), now = w && !w.done ? w : undefined, next = nextWorkout(s), shown = now ?? next, where = wheres(s).includes(k.where) ? k.where : 'chair', x = shortFor(s, { ...k, where }), { week, planned, done } = weekDone(s.workouts), mins = minutesOf(thisWeek(shortOnes(s)));
  return <>
    {shown ? <Widget says={now ? 'The large one. Opens Today' : 'The large one. Opens that day'}><Tap testID="widget-day" label={`${shown.name}, ${plural(shown.moves.length, 'movement')}. Opens it`} onPress={() => (now ? home('today') : open('day', { id: shown.id }))} style={styles.list}><View style={styles.between}><Big as={sizes.name}>{shown.name}</Big><Txt role="meta" tone="soft">{now ? `${shown.minutes} min` : longDay(shown.date)}</Txt></View>{shown.moves.slice(0, 5).map((m) => <View key={m.key} style={styles.row}><Pic id={m.id} box={sizes.foldPic} plain playing={false} /><Txt role="meta" numberOfLines={1} style={styles.grow}>{nameOf(m.id)}</Txt>{narrow ? <Txt role="meta" tone="soft">{plural(m.sets.length, 'set')}</Txt> : <Sets id={m.id} sets={m.sets} kinds="plan" box="small" />}</View>)}</Tap>{now && !s.live && !s.profile.onHold ? <Button small icon="play" testID="widget-start" label="Start" onPress={() => start(now)} /> : null}</Widget> : null}
    <Widget says="The wide one. Opens your plan"><Tap testID="widget-week" label={`This week, ${done} of ${plural(planned.length, 'workout')}. Opens your plan`} onPress={() => home('plan')} style={styles.list}><View style={styles.between}><Txt role="bodyStrong">{`This week: ${done} of ${planned.length}`}</Txt>{mins ? <Txt role="meta" tone="soft" digits>{`${mins} min in short ones`}</Txt> : null}</View><Days week={week} workouts={planned} /></Tap></Widget>
    <Widget says={x ? 'The small one. Starts right away' : 'The small one. Opens Short sessions'}><Tap testID="widget-short" label={x ? `${x.name}. Starts right away` : 'Short sessions'} onPress={() => (x ? start(x) : go('snacks'))} style={styles.row}>{x ? <Mark n={x.minutes} kind="plan" label="" /> : null}<View style={styles.grow}><Txt role="bodyStrong">{x ? `minutes, ${places[where].at}` : s.live ? 'Your workout is under way' : s.profile.onHold ? 'On hold for now' : 'Short sessions'}</Txt>{x ? <Txt role="meta" tone="soft" numberOfLines={1}>{x.moves.map((m) => nameOf(m.id)).join(', ')}</Txt> : null}</View>{x ? <Icon name="play" tone="action" /> : null}</Tap></Widget>
  </>;
}
const Days = ({ week, workouts }: { week: readonly string[]; workouts: readonly Workout[] }) => { const styles = useStyles(); return <View style={styles.week}>{week.map((d) => { const w = workouts.find((x) => x.date === d); return <View key={d} style={styles.day}>{w ? <Round small on={!!w.done} /> : <View style={styles.free} />}<Txt role="caption" tone={d === TODAY ? 'ink' : 'soft'}>{shortDay(d).slice(0, 3)}</Txt></View>; })}</View>; };
function Face({ children, foot }: { children?: ReactNode; foot: ReactNode }) { const styles = useStyles(); return <View style={styles.face}><View style={styles.faceTop}><Txt role="bodyStrong" tone="soft">{`${longDay(TODAY)}, ${shortDate(TODAY)}`}</Txt><Big as={sizes.lockClock} digits>9:41</Big>{children}</View><View style={styles.list}>{foot}</View></View>; }
function Locked() {
  const { s, home, mine } = useForm(), [k] = mine('snacks', first), styles = useStyles(), w = todays(s), now = w && !w.done ? w : undefined, next = nextWorkout(s), shown = now ?? next, { planned, done } = weekDone(s.workouts), kind: Kind = k.snack || !k.workout ? 'snack' : 'workout';
  return <Face foot={<><Note kind={kind} at={kind === 'snack' ? k.snackAt : k.workoutAt} /><Txt role="caption" tone="soft" style={styles.center}>{k.workout || k.snack ? 'A reminder you turned on' : 'A reminder, only if you turn one on'}</Txt></>}>
    <View style={styles.tiles}><Tap testID="lock-week" label={`${done} of ${planned.length} workouts this week. Opens your plan`} onPress={() => home('plan')} style={styles.lockRound}><Txt role="bodyStrong" digits>{`${done}/${planned.length}`}</Txt><Txt role="tab" tone="soft">week</Txt></Tap>
      <Tap testID="lock-today" label={`${shown ? shown.name : 'Nothing planned'}. Opens Today`} onPress={() => home('today')} style={styles.lockTile}><Txt role="bodyStrong">{!shown ? 'Nothing planned' : k.open ? shown.name : 'Workout'}</Txt>{shown ? <Txt role="meta" tone="soft">{`${now ? now.time ?? 'Today' : longDay(shown.date)}, ${shown.minutes} min`}</Txt> : null}</Tap></View></Face>;
}
/** The workout on a locked phone. With none under way it runs a try-out that saves nothing. */
function Working() {
  const { s, set, home, mine } = useForm(), { start } = useWorkout(), [k] = mine('snacks', first), styles = useStyles(), showing = useShowing(), [now, setNow] = useState(() => Date.now()), plan = todays(s) ?? nextWorkout(s), [trial, setTrial] = useState<Facts | null>(() => (!s.live && plan && !s.profile.onHold ? beginWorkout({ ...s, live: null }, plan, Date.now() - 4 * 60_000) : null)), real = !!s.live, live = (real ? s : trial)?.live ?? null, act = (make: (f: Facts) => Facts) => (real ? set(make) : setTrial((t) => (t ? make(t) : t)));
  useEffect(() => { if (!showing || !live) return undefined; const timer = setInterval(() => setNow(Date.now()), 500); return () => clearInterval(timer); }, [showing, live]);
  const over = live?.phase === 'rest' && live.restEnds !== null && now >= live.restEnds && live.pausedAt === null;
  useEffect(() => { if (over) act(endRest); });
  if (!live) return <Txt>{s.profile.onHold ? 'Your workouts are on hold, so there is nothing to show.' : 'When you start a workout, it shows here.'}</Txt>;
  const done = allDone(live), m = live.moves[Math.min(live.at, live.moves.length - 1)], rest = live.phase === 'rest' && live.restEnds !== null, at = live.pausedAt ?? now, left = rest ? Math.max(0, live.restEnds! - at) : 0, time = rest ? clock(left) : clock(at - live.startedAt), open = () => (real ? home('today') : plan ? start(plan) : undefined);
  return <><Face foot={<><View testID="live-card" style={styles.widget}><Tap testID="live-open" label={`${done ? 'Every set is done' : k.open ? `${nameOf(m.id)}, set ${live.set + 1} of ${m.sets.length}` : 'A workout is under way'}. Opens your workout`} onPress={open} style={styles.list}><View style={styles.between}><Big as={sizes.name} style={styles.grow}>{done ? 'Every set is done' : k.open ? nameOf(m.id) : 'Workout under way'}</Big><Txt role="bodyStrong" digits>{rest ? `Rest ${time}` : time}</Txt></View>{!done && k.open ? <Sets id={m.id} sets={m.sets} kinds={(i) => (i < live.set ? 'done' : i === live.set ? 'now' : 'plan')} /> : done ? null : <Txt tone="soft" digits>{`Set ${live.set + 1} of ${m.sets.length}`}</Txt>}</Tap>
    {done ? <Button small testID="live-finish" label="Finish in Form" onPress={open} /> : rest ? <Button small kind="quiet" testID="live-skip" label={`Start set ${live.set + 1}`} onPress={() => act(endRest)} /> : <Button small icon="check" testID="live-log" label={`Log set ${live.set + 1}`} onPress={() => act((f) => logSet(f, Date.now()))} />}{real ? <Listening names={k.open} /> : null}</View>
    <Txt role="caption" tone="soft" style={styles.center}>{real ? 'Your workout, right now' : 'A try-out with your next workout. Nothing is saved.'}</Txt></>} />
    <View style={styles.list}><Tap testID="pill" label="Back to your workout" onPress={open} style={styles.pill}><Icon name="play" tone="onAction" box={size.iconSmall} /><Txt role="meta" tone="onAction" digits>{done ? 'Every set is done' : `Set ${live.set + 1} of ${m.sets.length}, ${time}`}</Txt></Tap><Txt role="caption" tone="soft" style={styles.center}>At the top of the phone while you use something else</Txt></View></>;
}

/** Coach on a locked phone: what it is saying, whether it can hear, and Mute. */
function Listening({ names }: { names: boolean }) {
  const coach = useLiveCoach(), { on, solo, mic, muted, hears } = coach, styles = useStyles(), lock = useRef(coach.setLocked), always = mic === 'always' && hears.why !== 'refused';
  useEffect(() => { lock.current = coach.setLocked; }); useEffect(() => { const it = lock; it.current(true); return () => it.current(false); }, []);
  if (!on || solo) return null;
  return <View testID="lock-coach" style={styles.list}>{coach.line && names ? <Txt>{coach.line}</Txt> : null}<View style={styles.row}><Icon name={mic === 'hold' ? 'lock' : hears.is ? 'activity' : hears.why === 'coach-talking' ? 'message-circle' : 'mic-off'} tone={hears.is ? 'action' : 'soft'} /><View style={styles.grow} accessibilityLiveRegion="polite"><Txt role="bodyStrong" testID="lock-hears">{mic === 'hold' ? 'Unlock to talk' : hearsWords[hears.why]}</Txt></View>{always ? <Act testID="lock-mute" icon={muted ? 'mic' : 'mic-off'} label={muted ? 'Unmute' : 'Mute'} onPress={() => coach.setMuted(!muted)} /> : null}</View></View>;
}

const useStyles = makeStyles(({ c, roomy, narrow }) => ({
  grow: { flex: 1, minWidth: 0 }, list: { gap: space.s8 }, left: { alignSelf: 'flex-start' }, center: { textAlign: 'center' as const }, between: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: space.s8 }, row: { flexDirection: 'row', alignItems: 'center', gap: space.s12 }, tall: { flexDirection: 'column', alignItems: 'stretch' },
  one: { paddingBottom: space.s24, gap: space.s16 }, clock: { flexDirection: 'row', alignItems: 'center', gap: space.s12, minHeight: size.target, alignSelf: 'flex-start' }, type: { flexDirection: 'row', alignItems: 'center', gap: space.s12 }, input: { flex: 1, minWidth: 0, color: c.ink, backgroundColor: wash.leafPale, ...sizes.field, paddingHorizontal: space.s20, outlineWidth: 0 },
  phone: { ...sizes.widget, padding: space.s12, gap: space.s12, backgroundColor: c.stage }, note: { flexDirection: 'row', alignItems: 'center', gap: space.s12, backgroundColor: c.panel, ...sizes.widget, padding: space.s12 }, acts: { flexDirection: 'row', flexWrap: 'wrap', gap: space.s8 },
  week: { flexDirection: 'row', justifyContent: 'space-between' }, day: { alignItems: 'center', gap: space.s4, minWidth: sizes.tickMark.width }, dayLine: { flexDirection: 'row', alignItems: 'center', gap: space.s16, minHeight: size.button }, dayMark: { ...(narrow ? sizes.weekMarkNarrow : sizes.weekMark), alignItems: 'center', justifyContent: 'center', backgroundColor: c.quietDown }, dayOn: { backgroundColor: c.action }, free: { ...sizes.tickMark, alignItems: 'center', borderWidth: size.line, borderColor: c.line },
  keys: { flexDirection: 'row', flexWrap: 'wrap', gap: space.s16 }, key: { flexDirection: 'row', alignItems: 'center', gap: space.s4 }, most: { flexDirection: 'row', alignItems: 'center', gap: space.s16 }, num: { ...(roomy ? {} : sizes.pace) },
  wall: { backgroundColor: c.stage, marginTop: space.s12, paddingHorizontal: gutter, paddingVertical: space.s20, gap: space.s20 }, widget: { backgroundColor: c.panel, ...sizes.widget, padding: space.s16, gap: space.s12 }, face: { gap: space.s32, paddingTop: space.s12 }, faceTop: { alignItems: 'center', gap: space.s4 }, tiles: { flexDirection: 'row', alignItems: 'center', gap: space.s12, marginTop: space.s12 }, lockRound: { ...sizes.lockRound, alignItems: 'center', justifyContent: 'center', backgroundColor: c.stageDeep }, lockTile: { minHeight: sizes.lockRound.height, justifyContent: 'center', paddingHorizontal: space.s20, backgroundColor: c.stageDeep, ...sizes.lockRound, width: undefined },
  pill: { flexDirection: 'row', alignItems: 'center', gap: space.s8, alignSelf: 'center', paddingHorizontal: space.s16, backgroundColor: c.ink, ...sizes.pill },
}));
