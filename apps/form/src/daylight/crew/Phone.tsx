// Form outside the app: reminders, all off until one is turned on, and what can stand on a home screen or a locked phone.
import { useEffect, useState } from 'react';
import { useWindowDimensions, View } from 'react-native';
import { TextScaleOverride } from '../../variants/a/theme';
import { longDay, shortDate, shortDay, TODAY } from '../../whole/core/dates';
import { beginWorkout, countSets, endRest, logSet, nextWorkout, plural, setsDone, todays } from '../../whole/core/facts';
import { useWorkout } from '../../whole/core/live';
import { useForm } from '../../whole/core/store';
import type { Facts } from '../../whole/core/types';
import { Banner } from '../../whole/areas/snacks/Banner';
import { LiveCard, LockFace } from '../../whole/areas/snacks/Home';
import { first } from '../../whole/areas/snacks/keep';
import { comingUp, DAY_MINUTES, dayOf, nextDays, readClock, sayClock, STEP } from '../../whole/areas/snacks/pings';
import { NUMBER, places, shortFor, wheres } from '../../whole/areas/snacks/sessions';
import { Arrive, Icon, Tap, Txt } from '../../whole/kit';
import { makeStyles, size, space, useLook } from '../../whole/look';
import { Pic } from '../../whole/person';
import { useShowing } from '../../whole/place';
import { Face, Still } from './Faces';
import { Lane } from './Lane';
import { Link, Links, Paper, Part, Switch, Words } from './parts';
import { farOf, sayNow, setsOf, useCrew } from './people';
import { Aside, Ruler, Steps, Top } from './pieces';
import { Hearing } from './Say';
import { box, face, round, wash } from './tokens';
import { useStart } from './Suit';

export function Reminders() {
  const { s, go, mine, say } = useForm(), [k, keep] = mine('snacks', first), on = k.workout || k.snack;
  return <Paper testID="reminders" back under={on ? <><WeekAhead /><Links><Link icon="house" testID="to-home" label="See what's next without a reminder" onPress={() => go('home-screen')} /></Links></> : <Links><Link icon="house" testID="to-home" label="See what's next without a reminder" onPress={() => go('home-screen')} /></Links>}>
    <Top title="Reminders" sub={s.profile.onHold ? 'Your workouts are on hold, so nothing is sent. Your choices are kept.' : on ? undefined : 'None are on. Turn on only what would help.'} />
    {k.blocked && on ? <Aside title="Your phone is holding these back"><Txt>{"Reminders from Form are off in your phone's settings. Nothing arrives until you allow them there."}</Txt><Links><Link testID="unblock" label="Open phone settings" onPress={() => { keep({ blocked: false }); say('Allowed in phone settings (sample).'); }} /></Links></Aside> : null}
    <One kind="workout" title="On workout days" sub="One note, with that day's workout" on={k.workout} at={k.workoutAt} set={(workout) => keep({ workout })} move={(workoutAt) => keep({ workoutAt })} />
    <One kind="snack" title="A few minutes" sub="A short session, on other days" on={k.snack} at={k.snackAt} set={(snack) => keep({ snack })} move={(snackAt) => keep({ snackAt })} />
  </Paper>;
}
function One({ kind, title, sub, on, at, set, move }: { kind: 'workout' | 'snack'; title: string; sub: string; on: boolean; at: number; set: (on: boolean) => void; move: (at: number) => void }) {
  const [hear, setHear] = useState(false);
  return <View><Switch testID={`remind-${kind}`} title={title} sub={on ? `At ${sayClock(at)}` : sub} on={on} onChange={set} />
    {on ? <Arrive fast style={{ gap: space.s12 }}>{hear ? <Hearing testID={`${kind}-say`} sample="6:45 pm" send="Use this" onDone={(text) => { const to = text && readClock(text); if (typeof to === 'number') move(to); setHear(false); }} /> : <><Ruler low testID={`${kind}-time`} label={`${title}, time`} value={sayClock(at)} mode="text" onStep={(by) => move((at + by * STEP + DAY_MINUTES) % DAY_MINUTES)} onType={(w) => { const to = readClock(w); if (to === null) return false; move(to); return true; }} /><Links><Link icon="mic" testID={`${kind}-talk`} label="Say the time" onPress={() => setHear(true)} /></Links></>}
      <Banner kind={kind} at={at} actions /></Arrive> : null}</View>;
}
/** The next seven days as they would go. A tap keeps a day quiet, every week. */
function WeekAhead() {
  const { s, mine } = useForm(), [k, keep] = mine('snacks', first), styles = useStyles(), { roomy } = useLook(), list = comingUp(s, k);
  return <Part title="Your next seven days"><Txt tone="soft">{`${list.length ? plural(list.length, 'reminder') : 'No reminders'}. Tap a day to keep it quiet, every week.`}</Txt>
    <View style={roomy ? undefined : styles.week}>{nextDays.map((date) => { const ping = list.find((p) => p.date === date), d = dayOf(date), still = k.quiet.includes(d), what = still ? 'Quiet' : ping ? (ping.kind === 'workout' ? 'Workout' : 'A few minutes') : 'Nothing', dot = <View style={[styles.dayDot, ping && styles.dayPing, still && styles.dayQuiet]}>{still ? <Still><Icon name="moon" tone="soft" box={size.iconSmall} /></Still> : ping ? <Still><Icon name={ping.kind === 'workout' ? 'dumbbell' : 'timer'} tone="action" box={size.iconSmall} /></Still> : null}</View>;
      return <Tap key={date} role="checkbox" chosen={still} testID={`quiet-${d}`} label={`${date === TODAY ? 'Today' : longDay(date)}. ${what}${ping ? `, ${sayClock(ping.at)}` : ''}`} hint={still ? 'Lets reminders in again' : 'Keeps this day quiet'} onPress={() => keep({ quiet: still ? k.quiet.filter((x) => x !== d) : [...k.quiet, d] })} style={roomy ? styles.dayWide : styles.day}>{roomy ? <>{dot}<Txt style={styles.grow}>{`${date === TODAY ? 'Today' : longDay(date)}, ${what.toLowerCase()}`}</Txt></> : <><Txt role="caption" tone={date === TODAY ? 'ink' : 'soft'}>{shortDay(date)}</Txt>{dot}</>}</Tap>; })}</View>
    <Ruler low testID="most" label="Reminders a week, at most" value={`${k.most}`} unit="a week at most" downOff={k.most <= 1} upOff={k.most >= 7} onStep={(by) => keep({ most: Math.min(7, Math.max(1, k.most + by)) })} />
    <Txt tone="soft">Never more than one a day. If three go by without an answer, they stop until you turn them on again.</Txt></Part>;
}

/* ---------------- outside the app ---------------- */

const shows = [{ id: 'home', label: 'Home screen' }, { id: 'lock', label: 'Locked' }, { id: 'live', label: 'In a workout' }] as const;
export function HomeScreen() {
  const { mine } = useForm(), [k, keep] = mine('snacks', first), { scale } = useLook();
  return <Paper testID="home-screen" back under={k.show === 'live' ? undefined : <Part title="To add it"><Steps list={k.show === 'home' ? ['Touch and hold an empty spot on your home screen.', 'Tap Edit, then Add Widget.', 'Pick Form, then the size you like.'] : ['Touch and hold your lock screen, then tap Customize.', 'Tap the space under the time.', 'Pick Form.']} /></Part>}>
    <Top title="On your phone" /><Words label="Where" testID="show" options={shows} value={k.show} onChange={(show) => keep({ show })} />
    <TextScaleOverride fontScale={Math.min(scale, 1.2)}>{k.show === 'home' ? <Widgets /> : k.show === 'lock' ? <Locked /> : <Working />}</TextScaleOverride>
    {k.show === 'home' ? null : <View><Switch testID="open-lock" title="Show names and weights" sub={k.open ? 'Anyone who sees your locked phone can read them' : 'A locked phone only says that a workout is on'} on={k.open} onChange={(open) => keep({ open })} /><Txt role="meta" tone="soft">Sore spots, health answers and your group never show on a locked phone.</Txt></View>}</Paper>;
}
/** Your day, a few minutes, and the people you train with. Each one opens what it shows. */
function Widgets() {
  const { s, home, go, mine } = useForm(), { start } = useWorkout(), { pals, alone } = useCrew(), [k] = mine('snacks', first), styles = useStyles(), { narrow, roomy } = useLook(), { width } = useWindowDimensions(), gap = space.s16, small = Math.min(box.widgetMost, (width - size.gutter * 2 - space.s16 * 2 - gap) / 2), w = todays(s), open = w && !w.done ? w : undefined, next = nextWorkout(s), where = wheres(s).includes(k.where) ? k.where : 'chair', x = shortFor(s, { ...k, where }), near = pals.filter((p) => p.today).slice(0, 2), sets = w ? countSets(w.moves) : 0;
  return <View style={styles.wall}><View style={[styles.pair, { gap }]}>
    <Tap testID="widget-today" label={`${open ? open.name : w?.done ? 'Done for today' : 'Rest day'}. Opens Today`} onPress={() => home('today')} style={[styles.widget, { width: small, height: small }]}><Txt role="caption" tone="action">{longDay(TODAY)}</Txt><Txt role="button" numberOfLines={2} style={styles.grow}>{open ? open.name : w?.done ? 'Done for today' : 'Rest day'}</Txt><Txt role="caption" tone="soft" numberOfLines={1}>{open ? `${open.minutes} min` : next ? `Next: ${longDay(next.date)}` : 'Nothing planned'}</Txt>{w ? <Lane mine groups={w.moves.map((m) => m.sets.length)} done={w.done ? sets : 0} rider={<Face me of={face.lane} />} label="Today" /> : null}</Tap>
    <Tap testID="widget-short" label={s.live ? `${s.live.name}. Opens your workout` : x ? `${x.name}. Starts right away` : 'Opens short sessions'} onPress={() => (x ? start(x) : go('snacks'))} style={[styles.widget, { width: small, height: small }]}><Txt role="caption" tone="action">{s.live ? 'Under way' : 'Tap to start'}</Txt><Txt role="button" numberOfLines={2} style={styles.grow}>{s.live ? s.live.name : x ? `${NUMBER[x.minutes]} minutes ${places[where].at}` : s.profile.onHold ? 'On hold for now' : 'A few minutes'}</Txt>{x && !narrow && !roomy ? <View style={styles.corner}><Pic id={x.moves[0].id} box={box.pic} plain playing={false} /></View> : null}</Tap></View>
    {alone || !near.length ? null : <Tap testID="widget-group" label={`${near.map((p) => `${p.name}, ${sayNow(p)}`).join('. ')}. Opens Today`} onPress={() => home('today')} style={[styles.widget, { gap: space.s12 }]}>{near.map((p) => { const far = p.going ? farOf(p, Date.now()) : null; return <View key={p.id} style={styles.near}><Face pal={p} all={pals} of={face.entry} /><View style={styles.grow}><Txt role="bodyStrong" numberOfLines={1}>{p.name}</Txt>{far ? <Lane groups={setsOf(p)} done={far.done} label={sayNow(p)} /> : <Txt role="caption" tone="soft">{sayNow(p)}</Txt>}</View></View>; })}</Tap>}</View>;
}
function Locked() {
  const { s, home, mine } = useForm(), [k] = mine('snacks', first), styles = useStyles(), w = todays(s), open = w && !w.done ? w : undefined, next = nextWorkout(s), shown = open ?? next, on = k.snack || !k.workout ? 'snack' as const : 'workout' as const;
  return <LockFace foot={k.workout || k.snack ? <Banner kind={on} at={on === 'snack' ? k.snackAt : k.workoutAt} actions /> : <Txt role="caption" tone="soft" style={styles.center}>A reminder shows here only if you turn one on</Txt>}>
    <Tap testID="lock-today" label={`${shown ? shown.name : 'Nothing planned'}. Opens Today`} onPress={() => home('today')} style={styles.lockToday}><Face me of={face.entry} /><View style={styles.shrink}><Txt role="bodyStrong" numberOfLines={1}>{!shown ? 'Nothing planned' : k.open ? shown.name : 'Workout'}</Txt>{shown ? <Txt role="caption" tone="soft">{`${open ? open.time ?? 'Today' : `${longDay(shown.date)}, ${shortDate(shown.date)}`}, ${shown.minutes} min`}</Txt> : null}</View></Tap></LockFace>;
}
/** The workout on a locked phone. With none under way it runs a try-out that saves nothing. */
function Working() {
  const { s, set, go, mine } = useForm(), start = useStart(), [k] = mine('snacks', first), styles = useStyles(), showing = useShowing(), [now, setNow] = useState(() => Date.now()), plan = todays(s) ?? nextWorkout(s), [trial, setTrial] = useState<Facts | null>(() => (!s.live && plan && !s.profile.onHold ? beginWorkout({ ...s, live: null }, plan, Date.now() - 4 * 60_000) : null)), real = !!s.live, live = (real ? s : trial)?.live ?? null, act = (make: (f: Facts) => Facts) => (real ? set(make) : setTrial((t) => (t ? make(t) : t)));
  useEffect(() => { if (!showing || !live) return undefined; const timer = setInterval(() => setNow(Date.now()), 500); return () => clearInterval(timer); }, [showing, live]);
  const over = live?.phase === 'rest' && live.restEnds !== null && now >= live.restEnds && live.pausedAt === null; useEffect(() => { if (over) act(endRest); });
  if (!live) return <Aside kind="calm" title="Nothing to show yet">{s.profile.onHold ? 'Your workouts are on hold.' : 'When you start a workout, it shows here.'}</Aside>;
  return <LockFace foot={<><LiveCard live={live} now={now} units={s.profile.units} names={k.open} onOpen={() => (real ? go('workout') : plan ? start(plan) : undefined)} onLog={() => act((f) => logSet(f, Date.now()))} onSkip={() => act(endRest)}><Lane mine groups={live.moves.map((m) => m.sets.length)} done={setsDone(live)} rider={<Face me of={face.lane} />} label={`${setsDone(live)} sets done`} /></LiveCard><Txt role="caption" tone="soft" style={styles.center}>{real ? 'Your workout, right now' : 'A try-out with your next workout. Nothing is saved.'}</Txt></>} />;
}
const useStyles = makeStyles(({ c }) => ({
  grow: { flex: 1, minWidth: 0 }, shrink: { flexShrink: 1 }, center: { textAlign: 'center' as const }, week: { flexDirection: 'row' }, day: { flex: 1, alignItems: 'center', gap: space.s4, minHeight: size.target }, dayWide: { flexDirection: 'row', alignItems: 'center', gap: space.s16, minHeight: size.target }, dayDot: { width: box.dateCol - space.s8, height: box.dateCol - space.s8, borderRadius: box.dateCol, borderWidth: box.thin, borderColor: c.quietDown, alignItems: 'center', justifyContent: 'center' }, dayPing: { backgroundColor: wash.leaf, borderColor: wash.leaf }, dayQuiet: { backgroundColor: c.panel },
  wall: { backgroundColor: wash.aqua, borderRadius: round.sheet, padding: space.s16, gap: space.s16 }, pair: { flexDirection: 'row', justifyContent: 'center' }, widget: { backgroundColor: c.panel, borderRadius: round.card, padding: space.s14, overflow: 'hidden' }, corner: { position: 'absolute', right: space.s8, bottom: space.s8 }, near: { flexDirection: 'row', alignItems: 'center', gap: space.s12 }, lockToday: { flexDirection: 'row', alignItems: 'center', gap: space.s12, alignSelf: 'center', paddingHorizontal: space.s12, minHeight: size.target },
}));
