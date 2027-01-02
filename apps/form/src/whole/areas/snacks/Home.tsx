// Form outside the app: on the home screen, on the lock screen, and while a workout is under way. Same facts, and every tap lands somewhere real.
import { useEffect, useState, type ReactNode } from 'react';
import { useWindowDimensions, View } from 'react-native';
import { TextScaleOverride } from '../../../variants/a/theme';
import { longDay, shortDate, TODAY, weekOf } from '../../core/dates';
import { allDone, beginWorkout, endRest, logSet, nameOf, nextWorkout, plural, sayMove, saySet, todays } from '../../core/facts';
import { useWorkout } from '../../core/live';
import { useForm } from '../../core/store';
import type { Facts, Live, Workout } from '../../core/types';
import { Button, Icon, Note, Page, Rows, Section, Segments, Tap, Toggle, Txt } from '../../kit';
import { makeStyles, size, space, useLook } from '../../look';
import { Pic } from '../../person';
import { useShowing } from '../../place';
import { Week } from '../today/Week';
import { Banner } from './Banner';
import { first } from './keep';
import { minutesOf, NUMBER, places, shortFor, shortOnes, thisWeek, wheres } from './sessions';
import { sizes } from './tokens';

const shows = [{ id: 'home', label: 'Home' }, { id: 'lock', label: 'Locked' }, { id: 'live', label: 'Workout' }] as const;
export function HomeScreen() {
  const { mine } = useForm(), [k, keep] = mine('snacks', first), { scale } = useLook();
  return <Page testID="home-screen" title="On your phone">
    <Segments label="Where" testID="show" options={shows} value={k.show} onChange={(show) => keep({ show })} />
    <TextScaleOverride fontScale={Math.min(scale, 1.2)}>{k.show === 'home' ? <Widgets /> : k.show === 'lock' ? <Locked /> : <Working />}</TextScaleOverride>
    {k.show === 'home' ? <HowTo steps={['Touch and hold an empty spot on your home screen.', 'Tap Edit, then Add Widget.', 'Pick Form, then the size you like.']} />
      : <><Rows><Toggle testID="open-lock" title="Show names and weights" sub={k.open ? 'Anyone who sees your locked phone can read them' : 'A locked phone only says that a workout is on'} on={k.open} onChange={(open) => keep({ open })} /></Rows>
        <Txt role="meta" tone="soft">Sore spots, health answers and your week by body part never show on a locked phone.</Txt>
        {k.show === 'lock' ? <HowTo steps={['Touch and hold your lock screen, then tap Customize.', 'Tap the space under the time.', 'Pick Form.']} /> : null}</>}
  </Page>;
}
function HowTo({ steps }: { steps: string[] }) {
  const styles = useStyles();
  return <Section title="To add it">{steps.map((text, i) => <View key={text} style={styles.step}><Txt role="bodyStrong" tone="action" digits>{i + 1}</Txt><Txt style={styles.grow}>{text}</Txt></View>)}</Section>;
}
/** True sizes for this phone: two small ones across, or one wide one. */
function useSides() { const { width } = useWindowDimensions(), edge = width < 360 ? space.s14 : space.s16 + space.s2, gap = width < 360 ? space.s12 : space.s24; const small = (width - edge * 2 - gap) / 2; return { edge, gap, small, wide: width - edge * 2 }; }

function Under({ children, width, says }: { children: ReactNode; width: number; says: string }) { const styles = useStyles(); return <View style={[styles.under, { width }]}>{children}<Txt role="caption" tone="soft" style={styles.center}>{says}</Txt></View>; }
function Widgets() {
  const { s, home, go, mine } = useForm(), { start } = useWorkout(), [k] = mine('snacks', first), styles = useStyles(), { edge, gap, small, wide } = useSides(), { narrow } = useLook();
  const w = todays(s), open = w && !w.done ? w : undefined, next = nextWorkout(s), x = shortFor(s, { ...k, where: wheres(s).includes(k.where) ? k.where : 'chair' }), week = weekOf(TODAY), planned = s.workouts.filter((y) => week.includes(y.date)), mins = minutesOf(thisWeek(shortOnes(s)));
  const shown = open ?? next;
  return <View style={[styles.wall, { padding: edge, gap: space.s20 }]}>
    <View style={[styles.pair, { gap }]}>
      <Under width={small} says="Opens Today"><Tap testID="widget-today" label={`${open ? open.name : w?.done ? 'Done for today' : 'No workout today'}. Opens Today`} onPress={() => home('today')} style={[styles.widget, { height: small }]}>
        <Txt role="caption" tone="action">{longDay(TODAY)}</Txt><Txt role="button" numberOfLines={2}>{open ? open.name : w?.done ? 'Done for today' : 'Rest day'}</Txt><Txt role="caption" tone="soft">{open ? `${open.minutes} min` : next ? `Next: ${longDay(next.date)}` : 'Nothing planned'}</Txt>
        {open ? <View style={styles.corner}><Pic id={open.moves[0].id} box={narrow ? 64 : 84} plain playing={false} /></View> : null}</Tap></Under>
      <Under width={small} says={s.live ? 'Opens your workout' : x ? 'Starts right away' : 'Opens Short sessions'}><Tap testID="widget-short" label={s.live ? `${s.live.name}. Opens your workout` : x ? `${x.name}. Starts right away` : 'Nothing to start now. Opens Short sessions'} onPress={() => (x ? start(x) : go('snacks'))} style={[styles.widget, { height: small }]}>
        <Txt role="caption" tone="action">{s.live ? 'Under way' : 'A few minutes'}</Txt><Txt role="button" numberOfLines={2}>{s.live ? s.live.name : x ? `${NUMBER[x.minutes]} ${places[wheres(s).includes(k.where) ? k.where : 'chair'].at}` : s.profile.onHold ? 'On hold for now' : 'Resting'}</Txt>
        {x ? <><View style={styles.corner}><Pic id={x.moves[0].id} box={narrow ? 64 : 84} plain playing={false} /></View><View style={styles.playSpot}><Play /></View></> : null}</Tap></Under>
    </View>
    <Under width={wide} says="Opens your plan"><Tap testID="widget-week" label={`This week, ${planned.filter((y) => y.done).length} of ${plural(planned.length, 'workout')}. Opens your plan`} onPress={() => home('plan')} style={[styles.widget, { height: small }]}>
      <View style={styles.between}><Txt role="button">This week</Txt><Txt role="caption" tone="soft" digits>{`${planned.filter((y) => y.done).length} of ${plural(planned.length, 'workout')}`}</Txt></View>
      <View pointerEvents="none" style={styles.mid}><Week /></View>
      {small > 150 ? <Txt role="caption" tone="soft" digits>{mins ? `${mins} min in short sessions` : next ? `Next: ${(shown ?? next).name}` : 'Nothing else is planned'}</Txt> : null}</Tap></Under>
    {shown ? <Under width={wide} says={`Opens ${shown.date === TODAY ? 'today’s workout' : 'that day'}`}><View style={[styles.widget, styles.tall]}><Tap testID="widget-day" label={`${shown.name}, ${plural(shown.moves.length, 'movement')}. Opens it`} onPress={() => go('day', { id: shown.id })} style={styles.list}><DayList w={shown} few={narrow ? 3 : 4} /></Tap>{shown.date === TODAY && !s.live && !s.profile.onHold ? <Button small icon="play" testID="widget-start" label="Start" spoken={`Start ${shown.name}`} onPress={() => start(shown)} /> : null}</View></Under> : null}
  </View>;
}
const Play = () => <View style={useStyles().play}><Icon name="play" tone="onAction" box={size.iconSmall} /></View>;
function DayList({ w, few }: { w: Workout; few: number }) {
  const { s } = useForm(), styles = useStyles(), more = w.moves.length - few;
  return <><View style={styles.between}><Txt role="button">{w.name}</Txt><Txt role="caption" tone="soft">{`${w.minutes} min`}</Txt></View>{w.moves.slice(0, few).map((m) => <View key={m.key} style={styles.item}><Pic id={m.id} box={44} playing={false} /><View style={styles.grow}><Txt role="bodyStrong" numberOfLines={1}>{nameOf(m.id)}</Txt><Txt role="caption" tone="soft" numberOfLines={1}>{sayMove(m, s.profile.units)}</Txt></View></View>)}{more > 0 ? <Txt role="caption" tone="soft">{`and ${more} more`}</Txt> : null}</>;
}

/** A locked phone. `whole` fills the screen. */
export function LockFace({ children, foot, whole }: { children?: ReactNode; foot: ReactNode; whole?: boolean }) {
  const styles = useStyles();
  return <View style={[styles.lock, whole && styles.whole]}><View style={styles.face}><Txt role="bodyStrong" tone="soft">{`${longDay(TODAY)}, ${shortDate(TODAY)}`}</Txt><Txt role="stat" digits style={styles.lockClock}>9:41</Txt>{children}</View><View style={styles.foot}>{foot}</View></View>;
}
function Locked() {
  const { s, home, mine } = useForm(), [k] = mine('snacks', first), styles = useStyles(), w = todays(s), open = w && !w.done ? w : undefined, next = nextWorkout(s), week = weekOf(TODAY), planned = s.workouts.filter((y) => week.includes(y.date)), done = planned.filter((y) => y.done).length, shown = open ?? next;
  const on = k.snack || !k.workout ? 'snack' as const : 'workout' as const;
  return <LockFace foot={<><Banner kind={on} at={on === 'snack' ? k.snackAt : k.workoutAt} actions /><Txt role="caption" tone="soft" style={styles.center}>{k.workout || k.snack ? 'A reminder you turned on' : 'A reminder, only if you turn one on'}</Txt></>}>
    <View style={styles.tiles}>
      <Tap testID="lock-week" label={`${done} of ${planned.length} workouts this week. Opens your plan`} onPress={() => home('plan')} style={styles.round}><Txt role="bodyStrong" digits>{`${done}/${planned.length}`}</Txt><Txt role="tab" tone="soft">week</Txt></Tap>
      <Tap testID="lock-today" label={`${shown ? shown.name : 'Nothing planned'}. Opens Today`} onPress={() => home('today')} style={styles.tile}><Txt role="caption" tone="soft">{open ? open.time ?? 'Today' : next ? longDay(next.date) : 'Today'}</Txt><Txt role="bodyStrong" numberOfLines={1}>{!shown ? 'Nothing planned' : k.open ? shown.name : 'Workout'}</Txt>{shown ? <Txt role="caption" tone="soft">{`${shown.minutes} min`}</Txt> : null}</Tap>
    </View>
  </LockFace>;
}

const clock = (ms: number) => { const sec = Math.max(0, Math.ceil(ms / 1000)); return `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`; };
/** The workout on a locked phone. With none under way it runs a try-out that saves nothing. */
function Working() {
  const { s, set, go, mine } = useForm(), { start } = useWorkout(), [k] = mine('snacks', first), styles = useStyles(), showing = useShowing(), [now, setNow] = useState(() => Date.now()), plan = todays(s) ?? nextWorkout(s);
  const [trial, setTrial] = useState<Facts | null>(() => (!s.live && plan && !s.profile.onHold ? beginWorkout({ ...s, live: null }, plan, Date.now() - 4 * 60_000) : null)), real = !!s.live, facts = real ? s : trial, live = facts?.live ?? null;
  const act = (make: (f: Facts) => Facts) => (real ? set(make) : setTrial((t) => (t ? make(t) : t)));
  useEffect(() => { if (!showing || !live) return undefined; const timer = setInterval(() => setNow(Date.now()), 500); return () => clearInterval(timer); }, [showing, live]);
  const over = live?.phase === 'rest' && live.restEnds !== null && now >= live.restEnds && live.pausedAt === null;
  useEffect(() => { if (over) act(endRest); });
  if (!live) return <Note icon="info" title="Nothing to show yet">{s.profile.onHold ? 'Your workouts are on hold.' : 'When you start a workout, it shows here.'}</Note>;
  const open = () => (real ? go('workout') : plan ? start(plan) : undefined);
  return <><LockFace foot={<><LiveCard live={live} now={now} units={s.profile.units} names={k.open} onOpen={open} onLog={() => act((f) => logSet(f, Date.now()))} onSkip={() => act(endRest)} />
    <Txt role="caption" tone="soft" style={styles.center}>{real ? 'Your workout, right now' : 'A try-out with your next workout. Nothing is saved.'}</Txt></>} />
    <Section title="While you use something else"><Txt tone="soft">A small line at the top of the phone keeps your place. Tap it to go back.</Txt>
      <Tap testID="pill" label="Back to your workout" onPress={open} style={styles.pill}><Pic id={live.moves[Math.min(live.at, live.moves.length - 1)].id} box={28} playing={false} /><Txt role="caption" tone="onAction" numberOfLines={1} style={styles.grow}>{allDone(live) ? 'Every set is done' : `Set ${live.set + 1} of ${live.moves[live.at].sets.length}`}</Txt><Txt role="caption" tone="onAction" digits>{live.phase === 'rest' && live.restEnds ? clock(live.restEnds - (live.pausedAt ?? now)) : clock((live.pausedAt ?? now) - live.startedAt)}</Txt></Tap></Section></>;
}
/** The workout's card on a locked phone. `children` is for what else is under way, such as live coaching. */
export function LiveCard({ live, now, units, names, onOpen, onLog, onSkip, children }: { children?: ReactNode; live: Live; now: number; units: 'lb' | 'kg'; names: boolean; onOpen: () => void; onLog: () => void; onSkip: () => void }) {
  const styles = useStyles(), done = allDone(live), m = live.moves[Math.min(live.at, live.moves.length - 1)], rest = live.phase === 'rest' && live.restEnds !== null, at = live.pausedAt ?? now, left = rest ? Math.max(0, live.restEnds! - at) : 0;
  return <View testID="live-card" style={styles.live}>
    <Tap testID="live-open" label={`${done ? 'Every set is done' : names ? `${nameOf(m.id)}, set ${live.set + 1} of ${m.sets.length}` : 'A workout is under way'}. Opens your workout`} onPress={onOpen} style={styles.liveTop}>
      {names ? <Pic id={m.id} box={size.thumb} playing={false} /> : null}
      <View style={styles.grow}><Txt role="bodyStrong" numberOfLines={1}>{done ? 'Every set is done' : names ? nameOf(m.id) : 'Workout under way'}</Txt><Txt role="meta" tone="soft" digits>{done ? live.name : [`Set ${live.set + 1} of ${m.sets.length}`, names ? saySet(live.draft, m.id, units) : ''].filter(Boolean).join(': ')}</Txt></View>
      <View style={styles.end}><Txt role="caption" tone="soft">{rest ? 'Rest' : 'Time'}</Txt><Txt role="sectionTitle" digits>{rest ? clock(left) : clock(at - live.startedAt)}</Txt></View>
    </Tap>
    {rest ? <View style={styles.bar}><View style={[styles.fill, { width: `${Math.min(100, (left / (live.restFor * 1000)) * 100)}%` }]} /></View> : null}
    {done ? <Button small testID="live-finish" label="Finish in Form" onPress={onOpen} /> : rest ? <Button small kind="quiet" testID="live-skip" label={`Start set ${live.set + 1}`} onPress={onSkip} /> : <Button small icon="check" testID="live-log" label={`Log set ${live.set + 1}`} onPress={onLog} />}
    {children}
  </View>;
}

const useStyles = makeStyles(({ c }) => ({
  grow: { flex: 1, minWidth: 0 }, mid: { flex: 1, justifyContent: 'center' }, center: { textAlign: 'center' as const }, step: { flexDirection: 'row', gap: space.s12 }, between: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' as const, gap: space.s8 },
  wall: { backgroundColor: c.stage, marginHorizontal: -size.gutter }, pair: { flexDirection: 'row' }, under: { gap: space.s8 }, widget: { backgroundColor: c.panel, ...sizes.widget, padding: space.s14, gap: space.s2, overflow: 'hidden' }, tall: { gap: space.s12 }, list: { gap: space.s12 }, corner: { position: 'absolute', right: space.s4, bottom: space.s4 }, playSpot: { position: 'absolute', left: space.s14, bottom: space.s14 },
  play: { width: sizes.go, height: sizes.go, borderRadius: sizes.go / 2, backgroundColor: c.action, alignItems: 'center', justifyContent: 'center' }, item: { flexDirection: 'row', alignItems: 'center', gap: space.s12 },
  whole: { flex: 1, marginHorizontal: 0 }, lock: { backgroundColor: c.stage, marginHorizontal: -size.gutter, ...sizes.lock, paddingTop: space.s20, paddingBottom: space.s16, paddingHorizontal: space.s12, justifyContent: 'space-between', gap: space.s20 }, face: { alignItems: 'center' }, lockClock: { ...sizes.lockClock }, foot: { gap: space.s8 },
  tiles: { flexDirection: 'row', gap: space.s12, marginTop: space.s8, alignItems: 'center' }, tile: { ...sizes.lockTile, backgroundColor: c.stageDeep, paddingHorizontal: space.s16, paddingVertical: space.s8, minWidth: sizes.pill.width - space.s48 }, round: { ...sizes.lockRound, backgroundColor: c.stageDeep, alignItems: 'center', justifyContent: 'center' },
  live: { backgroundColor: c.panel, ...sizes.widget, padding: space.s14, gap: space.s12 }, liveTop: { flexDirection: 'row', alignItems: 'center', gap: space.s12 }, end: { alignItems: 'flex-end' }, bar: { ...sizes.meter, backgroundColor: c.quiet, overflow: 'hidden' }, fill: { height: '100%', backgroundColor: c.action },
  pill: { ...sizes.pill, alignSelf: 'center', backgroundColor: c.ink, flexDirection: 'row', alignItems: 'center', gap: space.s8, paddingLeft: space.s4, paddingRight: space.s14 },
}));
