// Today: how long it takes, what it is for, the person going through it, and Start. Reading on, each wide section wakes up as it is
// reached: the group, a few minutes for now, the week by body part, and what comes next.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useWindowDimensions, View, type LayoutChangeEvent, type ScrollView } from 'react-native';
import { shows } from '../../whole/areas/account/Settings';
import { canGo, capital, dayIs, dayWord, edit, keepAnyway, leaveOut, loggedOn, onDay, place, placeName, placeOf, placesOf, goTo, sayPlace, sayShifts, shiftsFor, swapsFor, waiting, weekDone, workAround } from '../../whole/areas/today/changes';
import { fits, mayChoose } from '../../whole/core/care';
import { daysBetween, longDay, monday, TODAY, weekOf } from '../../whole/core/dates';
import { countSets, heaviest, nameOf, nextWorkout, plural, setsDone, setsPlanned, workoutOn } from '../../whole/core/facts';
import { useWorkout } from '../../whole/core/live';
import { useForm } from '../../whole/core/store';
import type { Params, Workout } from '../../whole/core/types';
import { Tap, Txt } from '../../whole/kit';
import { makeStyles, space, useLook } from '../../whole/look';
import { useShowing, useSpot } from '../../whole/place';
import { Wordmark } from '../shared/Logo';
import { useRounds } from '../shared/person/useRounds';
import { Band, Scroll } from './alive';
import { Days } from './Days';
import { Hero } from './Hero';
import { Moves } from './Moves';
import { comma, forWhat, join, low, weightOf } from './say';
import { GroupBand, NextBand, PartsBand, ShortBand } from './TodayBands';
import { big, gutter, k, sizes } from './tokens';
import { doneBy, Tune } from './Tune';
import { Act, Choose, Pad, Word } from './words';

/** An easy one to look at on a day off. */
const EASY = ['standing-march', 'hip-hinge', 'wall-push-up', 'hammer-curl'];
export function Today(_: { p: Params }) {
  const { s, go, home, change } = useForm(), { start } = useWorkout(), styles = useStyles(), { calm, short, roomy } = useLook(), low1 = short || roomy, { top } = useSpot(), showing = useShowing(), scroller = useRef<ScrollView>(null), { units, onHold: hold, name } = s.profile;
  const [day, setDay] = useState<string>(TODAY), here = s.nav.tab === 'today'; useEffect(() => { if (!here) setDay(TODAY); }, [here]);
  const today = day === TODAY, w = workoutOn(s, day), is = dayIs(s, day), log = loggedOn(s, day), next = nextWorkout(s), late = waiting(s), { live } = s, going = !!live && today, easy = EASY.find((id) => fits(s, id)) ?? EASY[0];
  const moves = going ? live.moves : is === 'done' && log ? log.moves.map((m, i) => ({ ...m, key: `${m.id}-${i}` })) : w?.moves ?? [], logged = is === 'done' && !going;
  // A workout under way stays on the movement someone is doing. Otherwise the person goes through them all.
  const rounds = useRounds(going ? 1 : moves.length, showing && !calm && !s.nav.sheet && !s.nav.coach), at = going ? Math.min(live.at, moves.length - 1) : rounds.at;
  const pick = (d: string) => { setDay(d); rounds.pick(0); scroller.current?.scrollTo({ y: 0, animated: !calm }); };
  const swipe = moves.length > 1 && !going ? (way: 1 | -1) => rounds.pick((at + way + moves.length) % moves.length) : undefined;
  // A free day can take today's workout: one tap, and it is there.
  const now = workoutOn(s, TODAY), mayMove = day > TODAY && !log && !hold && !live && !!now && !now.done && canGo(s, now.id, day), moveHere = mayMove && now ? () => { const shifts = shiftsFor(s, now.id, day); change(sayShifts(shifts), (f) => place(f, shifts)); rounds.pick(0); } : null;
  const move = (to: string) => { if (!w) return; const shifts = shiftsFor(s, w.id, to); change(sayShifts(shifts), (f) => place(f, shifts)); pick(TODAY); };
  const begin = () => (live ? start() : w ? start(w) : undefined), can = today && !logged && !hold && (going || !!w);

  // On a small phone the person takes what the days, Start and the length leave, so all of it is on the first screen.
  const { height: H } = useWindowDimensions(), [high, setHigh] = useState({ head: top + k.line + sizes.day.height, main: 0, tune: 0 }), tall = (what: keyof typeof high) => (e: LayoutChangeEvent) => { const h = Math.round(e.nativeEvent.layout.height); if (h) setHigh((was) => (was[what] === h ? was : { ...was, [what]: h })); };
  let hero: ReactNode, main: ReactNode = null, more: ReactNode = null, tune: ReactNode = null;
  const fit = low1 ? { free: H - high.head - high.main - k.tabs - k.tabsLow, under: w && !going && !logged && !hold ? high.tune : 0 } : undefined, shared = { fit, id: moves[at]?.id ?? easy, beat: rounds.beat, onPerson: moves[at] ? () => go('movement', { id: moves[at].id }) : undefined };
  if (going) {
    const did = setsDone(live), of = setsPlanned(live), m = live.moves[live.at];
    hero = <Hero {...shared} above={live.pausedAt !== null ? 'Paused' : m ? (roomy ? nameOf(m.id) : `${nameOf(m.id)}, set ${live.set + 1} of ${m.sets.length}`) : 'Every set done'} title={live.name} number={did} unit={`of ${of} sets done`} life={low1 ? undefined : forWhat(s, s.workouts.find((x) => x.id === live.workoutId) ?? live)} again="live" rest={-sizes.act.minHeight} />;
    main = <Act testID="start" icon="play" label="Keep going" onPress={begin} />;
  } else if (logged && log) {
    const lbs = weightOf(log.moves, units), sets = countSets(log.moves), reps = log.moves.reduce((n, m) => n + m.sets.reduce((x, y) => x + (y.reps ?? 0), 0), 0);
    hero = <Hero {...shared} above={today ? 'Done today' : `Done ${onDay(day)}`} title={log.name} number={lbs || reps} say={comma} size={big.hero} unit={lbs ? `${units} lifted` : 'reps'} again={day} life={[plural(log.minutes, 'minute'), plural(sets, 'set')].join(', ')} rest={-sizes.act.minHeight} />;
    main = <Act kind="quiet" on="fresh" testID="open-log" label={roomy ? 'See it all' : 'See what you did'} spoken="See what you did" onPress={() => go('session', { id: log.id })} />;
  } else if (w) {
    const lbs = weightOf(w.moves, units), places = placesOf(s, w.id), first = !s.sessions.length && today, when = today ? [first ? 'Your first workout' : hold ? longDay(day) : 'Start now', hold || (first && low1) ? '' : low(roomy ? doneBy(w).replace(/ [AP]M$/, '') : doneBy(w))].filter(Boolean).slice(low1 && !first && !hold ? 1 : 0).map(capital).slice(0, 2).join(', ').replace(', Done', ', done') : [is === 'missed' ? `${longDay(day)}, still here` : capital(dayWord(day)), w.time].filter(Boolean).join(', ');
    hero = <Hero {...shared} above={when} title={w.name} life={first && low1 ? undefined : forWhat(s, w)} number={w.minutes} unit="minutes" again={`${day}-${w.id}`} onSwipe={swipe} />;
    tune = hold ? null : <Tune w={w} at={at} onSwapped={() => rounds.pick(at)} />;
    main = hold ? null : today ? <Act testID="start" icon="play" label="Start" spoken={`Start ${w.name}, ${w.minutes} minutes`} onPress={begin} /> : canGo(s, w.id, TODAY) ? <Act testID="do-today" label="Do it today" onPress={() => move(TODAY)} /> : null;
    more = <>{places.length ? <Choose testID="where" label="Where" options={places.map((id) => ({ id, label: placeName(s, id) }))} value={placeOf(s, w.id)} onChange={(to) => change(sayPlace(s, w.id, to), (f) => goTo(f, w.id, to))} /> : null}
      {hold ? null : <View style={styles.quick}>
        <Word testID="change-plan" icon="pencil" label="Change" spoken={`Change what is in ${w.name}`} onPress={() => go('day', { id: w.id })} />
        <Word testID="move" icon="calendar-days" label="Move" spoken={`Move ${w.name} to another day`} onPress={() => go('move-day', { id: w.id })} />
        {moveHere ? <Word testID="move-here" icon="repeat" label="Trade with today" spoken={`Put today’s ${now!.name} here, and this one today`} onPress={moveHere} /> : null}
        {is === 'missed' ? <Word testID="leave-out" icon="check" label="Let it go" onPress={() => { change(`${w.name} is out of this week.`, (f) => leaveOut(f, w.id)); pick(TODAY); }} /> : null}
      </View>}</>;
  } else {
    const far = next ? daysBetween(TODAY, next.date) : 0, empty = !next && !late;
    hero = empty || !today ? <Hero {...shared} above={today ? longDay(day) : capital(dayWord(day))} title={empty ? 'Nothing planned yet' : 'Rest day'} number={null} unit="" />
      : <Hero {...shared} above={low1 && next ? 'Rest day. Next up' : 'Rest day'} title={next ? (low1 ? next.name : `Next: ${next.name}`) : 'That was the last one'} number={next ? far : null} unit={next ? `${far === 1 ? 'day' : 'days'} to go` : ''} again={day} life={next && !low1 ? `${longDay(next.date)}, ${next.minutes} minutes` : undefined} rest={-sizes.act.minHeight} />;
    main = hold || day < TODAY ? null : moveHere ? <><Act testID="move-here" label={`Move today’s ${now!.name} here`} onPress={moveHere} /><Word testID="plan-one" icon="plus" label="Add a new one" spoken="Add a new workout" onPress={() => go('add-workout', { date: day })} /></> : empty ? <Act testID="plan-one" icon="plus" label="Choose a workout" onPress={() => go('add-workout', { date: day })} /> : <Act kind="quiet" on="fresh" testID="plan-one" icon="plus" label={roomy ? 'Add one' : 'Add a workout'} spoken="Add a workout" onPress={() => go('add-workout', { date: day })} />;
  }
  return <Scroll testID="today" scroller={scroller}>
    <Band id="top" tone="dawn" first person>
      <View onLayout={tall('head')} style={{ paddingTop: top }}><View style={styles.line}><Wordmark />{today ? null : <Word testID="back-today" label="Back to today" onPress={() => pick(TODAY)} />}<Tap testID="menu" label={`${name || 'You'}. Settings and more`} onPress={() => home('more')} style={styles.initial}><Txt role="bodyStrong" maxFontSizeMultiplier={1.2}>{[...(name || 'Y')][0]}</Txt></Tap></View>
      <Days days={weekOf(monday(TODAY))} picked={day} onPick={pick} /></View>
      {hero}{low1 ? null : tune}
      {main || hold ? <View onLayout={tall('main')} style={[styles.main, low1 && styles.mainLow]}>{main}{hold ? <Hold /> : null}</View> : <View onLayout={tall('main')} style={styles.noMain} />}{low1 && tune ? <View onLayout={tall('tune')}>{tune}</View> : null}
    </Band>
    <Band id="list" first>
      {w && !logged && !going ? <Suits w={w} /> : null}
      {moves.length ? <Moves key={`${day}-${w?.id}`} moves={moves} at={at} beat={rounds.beat} onShow={going ? undefined : rounds.pick} onLine={going ? begin : undefined} done={going ? (m) => live.done[m.key]?.length ?? 0 : undefined} onOpen={(m) => go('movement', { id: m.id })} /> : null}
      {more ? <Pad tight>{more}</Pad> : null}
      {today && !going && late && !w ? <Pad tight><Txt>{`${late.name} from ${longDay(late.date)} is still here if you want it.`}</Txt><Act small kind="quiet" testID="see-late" label="Show it" onPress={() => pick(late.date)} /></Pad> : null}
    </Band>
    {today && shows(s.prefs, 'body-week') ? <PartsBand /> : null}
    {today && shows(s.prefs, 'group') ? <GroupBand /> : null}
    {today && !going && !hold && shows(s.prefs, 'short-session') ? <ShortBand /> : null}
    {today && next && !going ? <NextBand w={next} onOpen={() => pick(next.date)} thisWeek={next.date <= weekOf(TODAY)[6]} /> : null}
  </Scroll>;
}
function Hold() { const { go } = useForm(), styles = useStyles(); return <View style={styles.hold}><Txt role="sectionTitle">Check with a doctor first</Txt><Txt>One of your health answers means it’s safest to ask before you start. Your plan waits here.</Txt><Word testID="hold-seen" label="I’ve been seen" onPress={() => go('seen')} /></View>; }
/** Shown only when something in the workout does not suit this person now. */
export function Suits({ w }: { w: Workout }) {
  const { s, change, go } = useForm(), styles = useStyles(), swaps = swapsFor(s, w); if (!swaps.length) return null;
  const stuck = w.moves.length === 1 && !swaps[0].to, own = swaps.filter((x) => mayChoose(s, x.m.id));
  return <View testID="suits" style={styles.suits}><Txt role="bodyStrong" tone="care">{swaps.length === 1 ? '1 movement to change' : `${swaps.length} movements to change`}</Txt>
    {swaps.map(({ m, why, to }) => <Txt key={m.key} tone="care">{`${nameOf(m.id)}: ${low(why)}. ${to ? `${nameOf(to)} could take its place.` : 'You could leave it out for now.'}`}</Txt>)}
    <View style={styles.quick}><Act small kind="quiet" testID="work-around" label={stuck ? 'Choose another' : swaps.some((x) => x.to) ? (swaps.length > 1 ? 'Change them' : 'Change it') : 'Leave it out'} onPress={() => (stuck ? go('add-move', { id: w.id, key: swaps[0].m.key }) : change(`${w.name} now works around that.`, (f) => edit(f, w.id, (x) => workAround(x, w.id))))} />
      {own.length ? <Word testID="keep-them" tone="care" label={own.length > 1 ? 'Keep them' : 'Keep it'} onPress={() => change(`${join(own.map((x) => nameOf(x.m.id)))} ${own.length > 1 ? 'stay' : 'stays'} in your plan.`, (f) => keepAnyway(f, own.map((x) => x.m.id)))} /> : null}</View></View>;
}
const useStyles = makeStyles(({ c, short, roomy }) => ({
  line: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingLeft: gutter, paddingRight: space.s16, height: k.line, ...(short && !roomy ? sizes.lineShort : null) }, initial: { ...sizes.initial, backgroundColor: c.panel, alignItems: 'center', justifyContent: 'center' },
  main: { paddingHorizontal: gutter, paddingBottom: space.s20, gap: space.s12 }, mainLow: { paddingBottom: space.s8 }, noMain: { height: space.s8 }, quick: { flexDirection: 'row', flexWrap: 'wrap', columnGap: space.s24, alignItems: 'center' }, hold: { gap: space.s4, paddingTop: space.s8 },
  suits: { backgroundColor: c.careSoft, paddingHorizontal: gutter, paddingVertical: space.s16, gap: space.s8 },
}));
