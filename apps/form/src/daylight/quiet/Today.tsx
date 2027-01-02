// Today: the days on a line, the person going through the movements, and the whole workout on the page. The one being shown is set large,
// and the large type walks down the list as the person does. Slide the days for another day, slide the list for another movement.
import { useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { PanResponder, ScrollView, useWindowDimensions, View } from 'react-native';
import { partName, weekParts } from '../../whole/areas/snacks/week';
import { keepOf } from '../../whole/areas/snacks/keep';
import { NUMBER, places, shortFor } from '../../whole/areas/snacks/sessions';
import { canGo, dayIs, edit, goTo, loggedOn, modeOf, place, placeName, placeOf, placesOf, sayPlace, sayShifts, setMode, shiftsFor, swapsFor, waiting, workAround } from '../../whole/areas/today/changes';
import { useCheer, you } from '../../whole/areas/people/Crew';
import { friendsOf, fully, movedToday, myGroups, peopleStart, shortly, type Friend } from '../../whole/areas/people/groups';
import { shows } from '../../whole/areas/account/Settings';
import { addDays, dateNumber, longDay, monday, shortDate, TODAY, weekday } from '../../whole/core/dates';
import { allDone, countSets, nameOf, nextWorkout, plural, setsDone, totalLifted } from '../../whole/core/facts';
import { useWorkout } from '../../whole/core/live';
import { useForm } from '../../whole/core/store';
import type { Facts, PlannedMove, SetGoal, Workout } from '../../whole/core/types';
import { Icon, Tap, Txt } from '../../whole/kit';
import { makeStyles, space, useLook } from '../../whole/look';
import { useShowing, useSpot } from '../../whole/place';
import { useRounds } from '../shared/person/useRounds';
import { clock } from '../shared/useTraining';
import { lifeFor, lifeOf } from '../shared/training/life';
import { Corner } from './Corner';
import { Few } from './Few';
import { Figure } from './Figure';
import { Act, Along, Ease, Enter, Ground, Link, Links, Part, Row, Rule, Serif, setsShort, Steady, Swipe, useGutter, usePaper, Words, Works, partsOf } from './parts';
import { clear, hair, k, line, shape } from './tokens';
import { Length, useSwap } from './Tune';

const letters = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

/* ---------------- the days ---------------- */

/** One week on a line. Tap a day or slide along them; the heavier piece follows. */
export function Days({ day, onDay }: { day: string; onDay: (iso: string) => void }) {
  const { s } = useForm(), styles = useStyles(), start = monday(day), days = Array.from({ length: 7 }, (_, i) => addDays(start, i)), ahead = start > monday(TODAY), [wide, setWide] = useState(0), { narrow } = useLook();
  const from = useRef(0), now = useRef({ day, wide, onDay }); now.current = { day, wide, onDay };
  const pan = useMemo(() => PanResponder.create({ onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > k.slack && Math.abs(g.dx) > Math.abs(g.dy), onPanResponderTerminationRequest: () => false, onPanResponderGrant: () => { from.current = weekday(now.current.day); },
    onPanResponderMove: (_, g) => { const { day: on, wide: w, onDay: set } = now.current; if (!w) return; const to = addDays(monday(on), Math.max(0, Math.min(6, from.current + Math.round(g.dx / (w / 7))))); if (to !== on) set(to); } }), []);
  const turn = (to: number) => <Tap testID={to > 0 ? 'week-next' : 'week-back'} label={to > 0 ? 'Next week' : 'This week'} onPress={() => onDay(to > 0 ? addDays(start, 7) : TODAY)} style={styles.turn}><Icon name={to > 0 ? 'chevron-right' : 'chevron-left'} box={k.tick} /></Tap>;
  return <View style={styles.week}>{ahead ? turn(-1) : null}<View accessibilityRole="tablist" accessibilityLabel="Days" onLayout={(e) => setWide(e.nativeEvent.layout.width)} {...pan.panHandlers} style={styles.days}><View style={styles.dayRule} />{days.map((d, i) => { const on = d === day, is = dayIs(s, d), today = d === TODAY, what = s.workouts.find((w) => w.date === d)?.name;
    return <Tap key={d} role="tab" testID={`day-${d}`} chosen={on} label={`${today ? 'Today, ' : ''}${longDay(d)}, ${shortDate(d)}. ${is === 'done' ? `${what ?? 'Workout'}, done` : is === 'free' ? 'Nothing planned' : is === 'missed' ? `${what}, not done` : what}`} onPress={() => onDay(d)} style={styles.day}>
      <Steady to={1.25}><Txt role="caption" tone={today ? 'action' : 'soft'}>{letters[i]}</Txt></Steady><Serif as="day" cap={narrow ? 1.1 : 1.25} digits tone={is === 'free' && !on ? 'soft' : 'ink'}>{`${dateNumber(d)}`}</Serif>
      <View style={styles.dayMark}>{is === 'done' ? <Icon name="check" tone="action" box={k.tick - space.s4} /> : is === 'free' ? null : <View style={[styles.ring, is === 'missed' && styles.ringMissed]} />}</View><View style={[styles.dayPiece, on && styles.dayOn]} /></Tap>; })}</View>{ahead ? null : turn(1)}</View>;
}

/* ---------------- the list ---------------- */

/** The whole workout. The movement being shown is large, with what it works under it. */
export function Program({ moves, at, onPick, onSwap, done, under, way }: { moves: readonly { key: string; id: string; sets: readonly SetGoal[] }[]; at: number; onPick: (i: number) => void; /** Another movement in its place. */ onSwap?: (i: number) => void; /** Movements already done. */ done?: number; /** What stands under the large one. */ under?: (i: number) => string; /** The side the large name comes in from. */ way: number }) {
  const { s, go } = useForm(), styles = useStyles(), { narrow, roomy, short } = useLook();
  return <View accessibilityLabel="Movements">{moves.map((m, i) => { const on = i === at, name = nameOf(m.id), works = partsOf(m.id), beside = !narrow && !roomy;
    return <View key={m.key}>{i ? <Rule /> : null}<Ease>{on ? <Enter key={m.id} from={way * k.slide}><Tap testID="how" label={`${name}. How to do it`} onPress={() => go('movement', { id: m.id })} style={styles.big}>
      <Serif as={short ? 'leadShort' : 'lead'} cap={short ? 1.2 : 1.3} testID="shown" style={onSwap ? styles.bySwap : undefined}>{name}</Serif><Steady to={short ? 1.25 : 1.4}><Works id={m.id} most={roomy ? 1 : 2} />
      {short && roomy ? null : <View style={styles.bigEnd}><Txt>{under ? under(i) : setsShort(m.sets, m.id, s.profile.units)}</Txt><Txt role="bodyStrong" tone="action" style={styles.life}>{lifeFor(s, m.id).words}</Txt></View>}</Steady></Tap>{onSwap ? <Link testID="swap-it" label="Swap" spoken={`Swap ${name} for another`} onPress={() => onSwap(i)} style={styles.swap} /> : null}</Enter>
      : <Tap testID={`show-${m.id}`} label={`${name}. Works ${works.toLowerCase()}. Show it`} onPress={() => onPick(i)} style={styles.small}>{done !== undefined && i < done ? <Icon name="check" tone="action" box={k.tick} /> : null}<View style={styles.grow}><Serif as="name">{name}</Serif>{beside ? null : <Txt role="meta" tone="soft">{works}</Txt>}</View>{beside ? <Txt role="meta" tone="soft" style={styles.end}>{works}</Txt> : null}</Tap>}</Ease></View>; })}</View>;
}

/* ---------------- the page ---------------- */

const factsOf = (w: { moves: Parameters<typeof totalLifted>[0] }) => { const sets = countSets(w.moves), lb = totalLifted(w.moves); return [plural(sets, 'set'), lb ? `${lb.toLocaleString('en-US')} lb` : ''].filter(Boolean).join(', '); };
export function Today() {
  const { s, go, change } = useForm(), { start } = useWorkout(), styles = useStyles(), look = useLook(), { short, roomy, narrow, calm } = look, { height } = useWindowDimensions(), spot = useSpot(), showing = useShowing(), edge = useGutter(), ground = usePaper(), [day, setDay] = useState(TODAY), [way, setWay] = useState(1), [timing, setTiming] = useState(false), swap = useSwap(), planned = s.workouts.find((x) => x.date === TODAY && !x.done), mayMove = day > TODAY && !s.live && !s.profile.onHold && !!planned && canGo(s, planned.id, day);
  const today = day === TODAY, w = s.workouts.find((x) => x.date === day), log = w?.done || !w ? loggedOn(s, day) : undefined, live = today && s.live && !s.live.snack ? s.live : null, hold = s.profile.onHold, keep = keepOf(s), little = hold ? null : shortFor(s, keep), coming = nextWorkout(s, day), late = today ? waiting(s) : undefined;
  const life = w ? lifeOf(s, w) : undefined, free = !w && !log, moves: readonly PlannedMove[] = live ? live.moves : log ? log.moves.map((m, i) => ({ ...m, key: `${i}` })) : w ? w.moves : today && little ? little.moves : coming?.moves ?? [];
  const rounds = useRounds(moves.length, showing && !calm && !live), [held, setHeld] = useState<number | null>(null), at = live && !allDone(live) ? held ?? live.at : rounds.at, pick = (i: number) => { const n = moves.length; if (!n) return; const to = (i + n) % n; setWay(i >= at ? 1 : -1); setHeld(to); rounds.pick(to); };
  useEffect(() => { rounds.pick(0); setHeld(null); }, [day]); // eslint-disable-line react-hooks/exhaustive-deps
  const shown = moves[Math.min(at, moves.length - 1)], swaps = w && !log && !live && !hold ? swapsFor(s, w) : [], tall = Math.round(Math.max(k.figureLeast, Math.min(k.figureMost, height - (short ? k.aroundSmall + (free ? k.slide : 0) : (roomy ? k.aroundLarge + k.overLine : k.aroundBig) + k.overLine)))), where = w && !log && !live ? placesOf(s, w.id) : [], mode = w ? modeOf(s, w.id) : 'plan';
  const name = longDay(day), beside = short && !roomy && !!shown, title = <View style={styles.head}><Serif as={short || narrow ? 'titleShort' : 'title'} cap={1.25} accessibilityRole="header">{name}</Serif><View style={styles.grow} />{today ? null : <Link testID="day-today" label="Today" spoken="Back to today" icon="chevron-left" onPress={() => setDay(TODAY)} />}<Corner /></View>, over = free ? { top: today ? 'A free day' : 'Nothing planned', under: coming ? `Next: ${coming.name}, ${daysAway(coming.date)}` : 'No more workouts in your plan' } : w || log ? { top: w?.name ?? log!.name, under: life && !log ? life.title : log ? 'Done' : '' } : null;
  const bring = (x: Workout) => { const shifts = shiftsFor(s, x.id, TODAY); change(sayShifts(shifts), (f: Facts) => place(f, shifts)); setDay(TODAY); }, here = () => { const shifts = shiftsFor(s, planned!.id, day); change(sayShifts(shifts), (f: Facts) => place(f, shifts)); };
  const other = w && !log && !live && !hold ? (i: number) => { swap(w, w.moves[i]); pick(i); } : undefined;
  const dock = hold ? <Dock top="On hold for now" under="See a doctor first"><Act fill testID="hold" label="What to do" onPress={() => go('safety')} /></Dock>
    : live ? <Dock top={allDone(live) ? 'All sets done' : `Set ${live.set + 1} of ${live.moves[live.at].sets.length}`} under={`${setsDone(live)} of ${plural(countSets(live.moves), 'set')} done`}><Act fill testID="start" label="Keep going" onPress={() => start()} /></Dock>
    : log ? <Dock top={today ? 'Done for today' : 'Done'} brief={today ? undefined : `${log.minutes} min`} under={`${log.minutes} min, ${factsOf(log)}`}><Act fill kind="line" testID="see-log" label="See it" onPress={() => go('session', { id: log.id })} /></Dock>
    : w && today ? <Dock top={short ? w.name : `${w.minutes} minutes`} brief={`${w.minutes} min`} under={short ? `${w.minutes} min${life ? `, ${life.title.charAt(0).toLowerCase()}${life.title.slice(1)}` : ''}` : factsOf(w)} open={timing} onOpen={() => setTiming(!timing)} over={timing ? <Length w={w} now /> : null}><Act fill testID="start" label="Start" spoken={`Start ${w.name}`} onPress={() => go('ready', { id: w.id })} /></Dock>
    : w ? <Dock top={short ? w.name : `${w.minutes} minutes`} brief={`${w.minutes} min`} under={short ? `${w.minutes} min, ${plural(countSets(w.moves), 'set')}` : factsOf(w)}>{canGo(s, w.id, TODAY) ? <Act fill testID="do-today" label="Do it today" onPress={() => bring(w)} /> : <Act fill kind="line" testID="see-day" label="Change it" onPress={() => go('day', { id: w.id })} />}</Dock>
    : today && little ? <Dock top={`${NUMBER[little.minutes]} minutes`} under={places[keep.where].at}><Act fill testID="start" label="Start" spoken={`Start a short session`} onPress={() => start(little)} /></Dock>
    : mayMove ? <Dock top={`${name} is free`} brief="Free" under={`Today’s ${planned!.name.toLowerCase()} can go here`}><Act fill testID="move-here" label="Move here" spoken="Move today’s workout here" onPress={here} /></Dock> : null;
  return <View testID="today" style={styles.page}><Ground /><ScrollView testID="today-scroll" contentContainerStyle={{ paddingTop: spot.top, paddingBottom: space.s24 }}><View style={{ paddingHorizontal: edge }}>{title}<Days day={day} onDay={setDay} /></View>
    <Swipe testID="slide-moves" onSwipe={(to) => pick(at + to)}>{beside ? <View style={[styles.beside, { paddingRight: edge }]}><View style={styles.besidePerson}><Tap testID="person" label={`${nameOf(shown.id)}. How to do it`} onPress={() => go('movement', { id: shown.id })} down={styles.still}><Figure key="figure" id={shown.id} h={k.small * (free ? 5 : Math.max(4, moves.length)) - (other ? k.word : 0)} beat={rounds.beat} style={styles.fill} /></Tap>{other ? <Link testID="swap-it" label="Swap" spoken={`Swap ${nameOf(shown.id)} for another`} onPress={() => other(Math.min(at, moves.length - 1))} style={styles.besideSwap} /> : null}</View><View accessibilityLabel="Movements" style={styles.besideList}>{free ? <Serif as="cue" cap={1.15} style={styles.besideFree}>{today ? 'A free day' : 'Nothing planned'}</Serif> : null}{moves.map((m, i) => { const on = i === at; return <Tap key={m.key} testID={on ? 'how' : `show-${m.id}`} label={on ? `How to do ${nameOf(m.id)}` : `${nameOf(m.id)}. Show it`} onPress={() => (on ? go('movement', { id: m.id }) : pick(i))} style={[styles.besideRow, on && styles.besideOn]}><Serif as="step" cap={1.2} tone={on ? 'ink' : 'soft'} testID={on ? 'shown' : undefined}>{nameOf(m.id)}</Serif>{on ? <Txt role="caption" tone="soft">{partsOf(m.id)}</Txt> : null}</Tap>; })}{free && coming ? <Txt role="meta" tone="soft" style={styles.besideNext}>{`Next: ${coming.name}, ${daysAway(coming.date)}`}</Txt> : null}</View></View> : shown ? <>{over && !short ? <View style={[styles.over, { paddingHorizontal: edge }]}><Serif as="cue" cap={1.15}>{over.top}</Serif>{over.under ? <Steady to={1.2}><Txt role="bodyStrong" tone={free ? 'soft' : 'action'} testID="workout-life" style={styles.shrink}>{over.under}</Txt></Steady> : null}</View> : null}<Tap testID="person" label={`${nameOf(shown.id)}. How to do it`} onPress={() => go('movement', { id: shown.id })} down={styles.still} style={[styles.person, { height: tall }]}><Figure key="figure" id={shown.id} h={tall} beat={rounds.beat} style={styles.fill} /></Tap></> : null}
      {beside && (!free || coming) ? null : <View style={{ paddingHorizontal: edge }}>
        {free && (short || !shown) ? <View style={styles.free}>{beside ? null : <Serif as="lead" cap={1.3}>{today ? 'A free day' : 'Nothing planned'}</Serif>}<Txt tone="soft">{coming ? `${coming.name} is next, ${daysAway(coming.date)}.${today && little ? ' Here is something short.' : ''}` : 'Your plan has no more workouts.'}</Txt></View> : null}
        {moves.length && !beside ? <><Rule ink /><Program moves={moves} at={Math.min(at, moves.length - 1)} way={way} onPick={pick} onSwap={other} done={live ? live.at : undefined} under={live ? (i) => (i < live.at ? 'Done' : i === live.at ? `Set ${live.set + 1} is next` : plural(live.moves[i].sets.length, 'set')) : undefined} /><Rule /></> : null}</View>}</Swipe>
    <View style={[styles.more, { paddingHorizontal: edge }]}>
      {swaps.length && w ? <View style={styles.note}><Txt role="bodyStrong" tone="care">{swaps.length > 1 ? `${swaps.length} of these may not suit you now` : `${nameOf(swaps[0].m.id)} may not suit you now`}</Txt><Txt tone="soft">{swaps.map((x) => `${x.why}. ${x.to ? `${nameOf(x.to)} could take the place of ${nameOf(x.m.id).toLowerCase()}.` : ''}`).join(' ')}</Txt><Link testID="work-around" label={swaps.some((x) => x.to) ? 'Swap' : 'Leave out'} spoken="Change the ones that don't suit me" onPress={() => change(`${w.name} suits you again.`, (f) => edit(f, w.id, (x) => workAround(x, w.id)))} /></View> : null}
      {w && !log && !live && !hold ? <View>{where.length > 1 ? <Words label="Where you train" testID="where" options={where.map((x) => ({ id: x, label: placeName(s, x) }))} value={placeOf(s, w.id) ?? where[0]} onChange={(x) => change(sayPlace(s, w.id, x), (f) => goTo(f, w.id, x))} /> : null}<Row testID="change-day" title="Change this workout" sub={mode === 'plan' ? 'Add, take out or move it' : 'It is different from your plan today'} onPress={() => go('day', { id: w.id })} />{mode !== 'plan' || mayMove ? <Links>{mode !== 'plan' ? <Link testID="whole" label="Back to the full workout" onPress={() => change(`${w.name} is back as planned.`, (f) => setMode(f, w.id, 'plan'))} /> : null}{mayMove ? <Link testID="move-here" label={`Move today’s ${planned!.name.toLowerCase()} here`} onPress={here} /> : null}</Links> : null}</View> : null}
      {free ? <Links>{coming && today && canGo(s, coming.id, TODAY) ? <Link testID="bring" label={`Do ${coming.name.toLowerCase()} today`} onPress={() => bring(coming)} /> : null}<Link testID="add-workout" label="Add a workout" onPress={() => go('add-workout', { date: day })} /></Links> : null}
      {late && !live ? <Row title={`${late.name} from ${longDay(late.date)}`} sub="Not done yet" right={<Link testID="late-today" label="Do it today" onPress={() => bring(late)} />} /> : null}
      {today && shows(s.prefs, 'body-week') ? <BodyWeek /> : null}
      {today && !hold && !live && shows(s.prefs, 'short-session') ? <Few /> : null}
      {today && shows(s.prefs, 'group') ? <Crew /> : null}
    </View></ScrollView>
    <View pointerEvents="none" style={[styles.clock, ground, { height: spot.top - space.s4 }]} />
    {dock ? <View style={[styles.dock, { paddingHorizontal: edge, paddingBottom: spot.bottom + space.s8 }]}>{dock}</View> : <View style={{ height: spot.bottom }} />}</View>;
}
const daysAway = (date: string) => { const n = Math.round((Date.parse(date) - Date.parse(TODAY)) / 86_400_000); return n === 1 ? 'tomorrow' : n < 7 && weekday(date) >= 0 ? `on ${longDay(date)}` : `on ${longDay(date)}, ${shortDate(date)}`; };
function Dock({ top, brief, under, children, over, open, onOpen }: { top: string; /** In place of both lines, when the letters are large. */ brief?: string; under: string; children: ReactNode; /** Stands over it while it is open. */ over?: ReactNode; open?: boolean; /** The words open something. */ onOpen?: () => void }) {
  const styles = useStyles(), { roomy } = useLook(), words = <Steady to={1.35}><View style={styles.dockUnder}><Txt role="bodyStrong" digits style={styles.shrink}>{roomy ? brief ?? top : top}</Txt>{onOpen ? <Icon name={open ? 'chevron-down' : 'chevron-up'} tone="action" box={k.tick} /> : null}</View>{roomy ? null : <Txt role="meta" tone="soft" digits>{under}</Txt>}</Steady>;
  return <View>{over}<View style={styles.dockLine}>{onOpen ? <Tap testID="length-open" open={open} label={`${top}, ${under}. Change how long`} onPress={onOpen} style={styles.dockWords}>{words}</Tap> : <View style={styles.grow}>{words}</View>}<View style={styles.dockAct}><View style={styles.actRow}>{children}</View></View></View></View>;
}

/* ---------------- lower down ---------------- */

/** Who moved today. One tap on someone who did sends a cheer. */
function Crew() {
  const { s, go, mine } = useForm(), styles = useStyles(), { roomy } = useLook(), [kept] = mine('people', peopleStart), group = myGroups(kept)[0], { sent, cheer } = useCheer();
  if (!group) return <Part title="Train with others"><Txt tone="soft">See who was active today, and cheer each other on.</Txt><Link testID="find-group" label="Find or make a group" onPress={() => go('find-group')} /></Part>;
  const me = you(s), friends = friendsOf(kept, group).slice(0, 4), all: Friend[] = [me, ...friends], n = all.filter(movedToday).length;
  const face = (f: Friend, self: boolean) => { const on = movedToday(f), has = sent(f), can = on && !self, inside = <><View style={[styles.face, on && styles.faceOn]}><Steady to={1.2}><Serif as="name" cap={1.2}>{(f.name || 'You').slice(0, 1)}</Serif></Steady>{on ? <View style={styles.badge}><Icon name="check" tone="onAction" box={k.tick - space.s8} /></View> : null}</View><View style={roomy ? styles.grow : undefined}><Steady to={1.5}><Txt role="meta" style={roomy ? undefined : styles.center}>{self ? 'You' : f.name}</Txt><Txt role="caption" tone={can ? 'action' : 'soft'} style={roomy ? undefined : styles.center}>{can ? (has ? 'Cheered' : 'Cheer') : self ? (on ? shortly(f) : ' ') : shortly(f)}</Txt></Steady></View></>;
    return can ? <Tap key={f.id} testID={`cheer-${f.id}`} disabled={has} label={`${f.name}. ${fully(f)}. ${has ? 'Cheer sent' : 'Send a cheer'}`} onPress={() => cheer(f)} style={[styles.pal, roomy && styles.palWide]}>{inside}</Tap> : <View key={f.id} accessible accessibilityLabel={`${self ? 'You' : f.name}. ${fully(f)}`} style={[styles.pal, roomy && styles.palWide]}>{inside}</View>; };
  return <Part testID="crew" title={group.name} right={<Link testID="group" label="Open" spoken={`Open ${group.name}`} onPress={() => go('group', { id: group.id })} />}><Txt tone="soft">{`${n} of ${all.length} active today`}</Txt><View style={[styles.pals, roomy && styles.palsTall]}>{all.map((f, i) => face(f, i === 0))}</View></Part>;
}
/** This week by part of the body: done sets heavy on the line of what is meant. */
function BodyWeek() {
  const { s, go } = useForm(), styles = useStyles(), { roomy } = useLook(), list = weekParts(s).filter((p) => p.state !== 'none').sort((a, b) => b.goal - a.goal).slice(0, 5); if (!list.length) return null;
  return <Part title="This week, by body part" right={<Link testID="week-body" label="All" spoken="Every body part this week" onPress={() => go('week-body')} />}>{list.map((p) => <View key={p.id} accessible accessibilityLabel={`${partName(p.id)}, ${p.done} of ${p.goal} sets this week`} style={[styles.bodyRow, roomy && styles.bodyTall]}><Txt style={roomy ? undefined : styles.bodyName}>{partName(p.id)}</Txt><View style={styles.bodyLine}><Along part={p.goal ? p.done / p.goal : 0} tone="action" /><Txt role="meta" tone="soft" digits>{`${p.done} of ${p.goal}`}</Txt></View></View>)}</Part>;
}

const useStyles = makeStyles(({ c, roomy, short, narrow }) => ({
  page: { flex: 1, backgroundColor: c.panel }, grow: { flex: 1, minWidth: 0 }, fill: { width: '100%' }, still: { opacity: 1 }, center: { textAlign: 'center' as const }, clock: { position: 'absolute', top: 0, left: 0, right: 0 },
  head: { flexDirection: 'row', alignItems: 'center', columnGap: space.s4 },
  week: { flexDirection: 'row', alignItems: 'stretch' }, turn: { width: k.slide - space.s8, justifyContent: 'center', alignItems: 'center' }, days: { flex: 1, flexDirection: 'row' }, dayRule: { position: 'absolute', left: 0, right: 0, bottom: 0, height: line.thin, backgroundColor: c.soft }, day: { flex: 1, minHeight: k.dayRow, alignItems: 'center', paddingTop: space.s4, paddingBottom: line.heavy + space.s2 }, dayMark: { height: k.tick - space.s2, justifyContent: 'center', marginTop: -space.s2 }, ring: { width: k.ring, height: k.ring, borderRadius: k.ring, borderWidth: k.strokeThin, borderColor: c.ink }, ringMissed: { borderColor: c.care }, dayPiece: { position: 'absolute', bottom: 0, left: space.s4, right: space.s4, height: line.heavy }, dayOn: { backgroundColor: c.ink },
  person: { alignItems: 'stretch' }, over: { minHeight: k.overLine, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline' as const, justifyContent: 'space-between', columnGap: space.s12, paddingTop: space.s4 }, free: { paddingBottom: space.s12 },
  bigEnd: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', columnGap: space.s12 }, life: { flexShrink: 1 },
  big: { paddingTop: space.s8, paddingBottom: space.s8 }, bySwap: { paddingRight: k.goal }, swap: { position: 'absolute', right: 0, top: space.s4 }, small: { minHeight: k.small, flexDirection: 'row', alignItems: 'center', gap: space.s8, paddingVertical: space.s4 }, end: { flexShrink: 0 },
  beside: { flexDirection: 'row', paddingLeft: space.s8 }, besidePerson: { flex: 1, minWidth: 0 }, besideSwap: { alignSelf: 'center' }, besideList: { width: '52%' as const, paddingTop: space.s4 }, besideRow: { minHeight: k.small, justifyContent: 'center', borderLeftWidth: line.heavy, borderLeftColor: clear, paddingLeft: space.s12 }, besideNext: { paddingTop: space.s4, paddingLeft: space.s12 + line.heavy }, besideFree: { paddingBottom: space.s8, paddingLeft: space.s12 + line.heavy }, besideOn: { borderLeftColor: c.ink },
  more: { paddingTop: space.s8, gap: short ? space.s20 : space.s24 }, note: { borderLeftWidth: line.heavy, borderLeftColor: c.care, paddingLeft: space.s12 },
  dock: { paddingTop: space.s8 }, dockUnder: { flexDirection: 'row', alignItems: 'center', gap: space.s4 }, shrink: { flexShrink: 1 }, dockLine: { flexDirection: 'row', alignItems: 'center', gap: space.s12 }, dockWords: { flex: 1, minWidth: 0, minHeight: k.small, justifyContent: 'center' }, dockAct: { width: roomy ? '50%' as const : narrow ? '45%' as const : '42%' as const }, actRow: { flexDirection: 'row' },
  pals: { flexDirection: 'row', justifyContent: 'space-between', paddingTop: space.s4 }, palsTall: { flexDirection: 'column' }, pal: { alignItems: 'center', gap: space.s4, minWidth: k.face }, palWide: { flexDirection: 'row', gap: space.s16, minHeight: k.face + space.s16 }, face: { width: k.face, height: k.face, ...shape.face, borderWidth: k.strokeThin, borderColor: hair, alignItems: 'center', justifyContent: 'center' }, faceOn: { borderColor: c.action }, badge: { position: 'absolute', right: -space.s2, bottom: -space.s2, ...shape.badge, backgroundColor: c.action, alignItems: 'center', justifyContent: 'center' },
  bodyRow: { flexDirection: 'row', alignItems: 'center', gap: space.s12, minHeight: k.slide }, bodyTall: { flexDirection: 'column', alignItems: 'stretch', gap: 0, paddingBottom: space.s8 }, bodyName: { width: '36%' as const }, bodyLine: { flex: roomy ? undefined : 1, flexDirection: 'row', alignItems: 'center', gap: space.s12 },
}));
