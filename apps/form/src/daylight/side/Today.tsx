// Today. The person on the left does today's movements; the list on the right says which one and what it works. Any day of the week
// opens in the same place, and everything else starts below.
import { useEffect, useMemo, useState } from 'react';
import { useWindowDimensions, View } from 'react-native';
import { muscles } from '../../movements/data/muscles';
import { canGo, capital, clock, dayIs, dayWord, leaveOut, loggedOn, modeOf, onDay, place, sayShifts, setMode, shiftsFor, unfit, workAround } from '../../whole/areas/today/changes';
import { shows } from '../../whole/areas/account/Settings';
import { useCheer, you } from '../../whole/areas/people/Crew';
import { friendsOf, fully, movedToday, myGroups, peopleStart } from '../../whole/areas/people/groups';
import { keepOf } from '../../whole/areas/snacks/keep';
import { shortFor } from '../../whole/areas/snacks/sessions';
import { lifeOf } from '../shared/training/life';
import { aroundFor, bodyParts, type Pick } from '../shared/training/short';
import { weekParts, type Part as BodyPart } from '../../whole/areas/snacks/week';
import { dateNumber, longDay, monday, addDays, shortDate, shortDay, TODAY } from '../../whole/core/dates';
import { countSets, nameOf, nextWorkout, plural, setsDone, setsPlanned, workoutOn } from '../../whole/core/facts';
import { NOW } from '../../whole/areas/snacks/pings';
import { lengthsFor, setLength, swapNext } from '../../whole/core/tune';
import { useWorkout } from '../../whole/core/live';
import { useForm } from '../../whole/core/store';
import type { Workout } from '../../whole/core/types';
import { Button, Icon, Tap, Txt } from '../../whole/kit';
import { makeStyles, size, space, useLook } from '../../whole/look';
import { useSpot } from '../../whole/place';
import { chart } from '../shared/tokens';
import { Beside, type Item } from './Beside';
import { Flow, Foot, Line, Part, plannedWeight, sayPounds, SideRow, Steady, Top, Word } from './parts';
import { Stand, useSeam } from './Stand';
import { k, sizes, tone } from './tokens';

/** Seven plain days. Under each one: done, planned, or nothing. */
export function Days({ at, onPick }: { at: string; onPick: (date: string) => void }) {
  const { s } = useForm(), styles = useStyles(), { narrow } = useLook(), from = monday(TODAY);
  return <View accessibilityRole="tablist" accessibilityLabel="This week" style={styles.days}>{Array.from({ length: 7 }, (_, i) => addDays(from, i)).map((d) => { const on = d === at, today = d === TODAY, is = dayIs(s, d), w = workoutOn(s, d);
    return <Tap key={d} role="tab" testID={`day-${d}`} chosen={on} label={`${today ? 'Today, ' : ''}${longDay(d)}, ${shortDate(d)}. ${is === 'done' ? `${w?.name ?? 'Workout'}, done` : w?.name ?? 'No workout'}`} onPress={() => onPick(d)} style={styles.day}>
      <Steady to={1.1}><Txt role="caption" tone={on || today ? 'ink' : 'soft'}>{narrow ? shortDay(d).slice(0, 2) : shortDay(d)}</Txt></Steady>
      <View style={[styles.dayMark, today && styles.dayToday, on && styles.dayOn]}><Steady to={1.1}><Txt role="bodyStrong" tone={on ? 'onAction' : w || today ? 'ink' : 'soft'}>{dateNumber(d)}</Txt></Steady></View>
      <View style={styles.dayFoot}>{is === 'done' ? <Icon name="check" tone="action" box={space.s12} /> : w ? <View style={[styles.dot, is === 'missed' && styles.dotOpen]} /> : null}</View></Tap>; })}</View>;
}

export function Today() {
  const { s, go, change, say, set, hush } = useForm(), { start } = useWorkout(), styles = useStyles(), { roomy, short, narrow } = useLook(), { top, bottom } = useSpot(), { height } = useWindowDimensions(), { edge } = useSeam(), [day, setDay] = useState<string>(TODAY), here = s.nav.tab === 'today';
  useEffect(() => { if (!here) setDay(TODAY); }, [here]);
  const w = workoutOn(s, day), log = loggedOn(s, day), is = dayIs(s, day), today = day === TODAY, { live, profile: { units, name, onHold } } = s, going = !!live && today && (!live.workoutId || live.workoutId === w?.id), next = nextWorkout(s), past = day < TODAY, misfit = w && today && !going && is === 'planned' ? unfit(s, w) : [];
  const five = useMemo(() => shortFor(s, { ...keepOf(s), minutes: 5 }), [s]);
  const stage = height - top - k.row - bottom + space.s24 - (short && is === 'done' && !live ? 0 : k.foot) - (short ? 0 : k.peek) - space.s8 - (roomy ? k.footRoomy : 0), all = stage + (short || roomy ? 0 : k.peek), when = capital(dayWord(day));
  // Today's workout can come to a free day with one tap on that day.
  const ours = workoutOn(s, TODAY), comes = !w && !log && day > TODAY && !onHold && !live && ours && !ours.done && canGo(s, ours.id, day) ? ours : null;
  const bringHere = () => { if (!comes) return; const shifts = shiftsFor(s, comes.id, day); change(sayShifts(shifts), (f) => place(f, shifts)); };
  const swap = (x: Item) => { const next = w && swapNext(s, w.id, x.key); if (next) change(`${nameOf(next.to)} instead of ${nameOf(x.id).toLowerCase()}.`, () => next.f); else say('Nothing else here works the same muscles and suits you.'); };
  const moveHere = () => { if (!w) return; const shifts = shiftsFor(s, w.id, TODAY); if (shifts.length) { change(sayShifts(shifts), (f) => place(f, shifts)); setDay(TODAY); } };

  let above = when, title = '', for_ = '', lines: string[] = [], moves: Item[] = [], open = (_: Item) => {};
  if (going && live) { above = 'Under way'; title = live.name; const m = live.moves[live.at]; lines = [m ? `Set ${live.set + 1} of ${m.sets.length}` : 'Every set done', `${setsDone(live)} of ${setsPlanned(live)} sets done`]; moves = live.moves.map((x) => ({ ...x, done: (live.done[x.key]?.length ?? 0) >= x.sets.length })); open = () => start(); }
  else if (is === 'done' && log) { const lb = plannedWeight(log.moves); above = today ? 'Done for today' : `${capital(dayWord(day))}, done`; title = log.name; lines = [`${log.minutes} min, ${plural(countSets(log.moves), 'set')}`, lb ? `${sayPounds(lb, units)} ${units} lifted` : '']; moves = log.moves.map((m, i) => ({ ...m, key: `${m.id}-${i}`, done: true })); open = () => go('session', { id: log.id }); }
  else if (w) { const lb = plannedWeight(w.moves); title = w.name; if (is === 'missed') above = `${capital(dayWord(day))}, still here for you`; else if (!s.sessions.length && today) above = `Your first workout${name ? `, ${name}` : ''}`; lines = [today && !onHold ? `Done by ${clock(NOW + w.minutes)}` : narrow || !lb ? `${w.minutes} min, ${plural(countSets(w.moves), 'set')}` : `${w.minutes} min, ${plural(countSets(w.moves), 'set')}, ${sayPounds(lb, units)} ${units}`]; if (today && !onHold && !roomy && !short) lines.unshift(`${plural(countSets(w.moves), 'set')}${lb ? `, ${sayPounds(lb, units)} ${units}` : ''}`); for_ = lifeOf(s, w)?.title ?? ''; moves = w.moves; open = (x) => go('movement', { id: x.id }); }
  else if (comes) { title = 'Free day'; lines = [`${comes.name} could go here:`]; moves = comes.moves; open = (x) => go('movement', { id: x.id }); }

  const tune = w && today && is === 'planned' && !going && !onHold ? w : null, mode = tune ? modeOf(s, tune.id) : 'plan';
  const length = tune ? <Length w={tune} onPick={(n) => { hush(); set((f) => setLength(mode === 'short' ? setMode(f, tune.id, 'plan') : f, tune.id, n)); }} /> : null;
  // The one thing to do on this day, always in reach.
  const act = live ? <Button testID="start" icon="play" label="Keep going" onPress={() => start()} style={styles.grow} /> : tune ? <>{roomy ? null : length}<Button testID="start" icon="play" label="Start" spoken={`Start ${tune.name}, ${tune.minutes} minutes`} onPress={() => start(tune)} style={styles.grow} /></> : comes ? <Button testID="move-here" label={`Move ${comes.name.toLowerCase()} here`} onPress={bringHere} style={styles.grow} />
    : w && !today && is !== 'done' && !onHold && canGo(s, w.id, TODAY) ? <Button testID="do-today" label="Do it today" onPress={moveHere} style={styles.grow} /> : today && !w && !log && !onHold && five ? <View style={styles.grow}><Steady to={k.words}><Button testID="start-short" kind="quiet" icon="play" label="Start 5 minutes" onPress={() => start(five)} /></Steady></View> : null;
  const head = (words: string) => <View style={styles.head}>{short && today && is === 'planned' && !going ? null : <Txt role="meta" tone="soft" accessibilityLiveRegion="polite" testID="today-when">{roomy ? words.split(',')[0] : words}</Txt>}<Txt role={roomy && short ? 'sectionTitle' : 'exerciseTitle'} accessibilityRole="header">{title}</Txt>{for_ && !short ? <Txt role="bodyStrong" tone="action" testID="today-for">{for_}</Txt> : null}{(roomy && short && !going ? [] : roomy ? lines.slice(0, 1).map((x) => (tune ? x : x.split(',')[0])) : short ? lines.slice(0, 1) : lines).filter(Boolean).map((x) => <Txt key={x} role="meta" style={roomy ? undefined : styles.fact}>{x}</Txt>)}<View style={styles.headGap} /></View>;
  return <View testID="today" style={styles.page}><Top><Days at={day} onPick={setDay} /></Top><Flow testID="today-scroll" foot={!!act}>
    {moves.length ? <Beside key={`${day}-${going}-${moves.length}-${is}`} moves={moves} h={stage} all={all} head={head(above)} start={going && live ? Math.min(live.at, live.moves.length - 1) : 0} held={going} onOpen={open} onSwap={w && is === 'planned' && !going && !onHold ? swap : undefined} />
      : <Resting h={stage} all={all} hold={onHold} title={onHold ? 'Check with a doctor first' : !next && !s.sessions.length ? 'Nothing planned yet' : past ? 'No workout' : 'Rest day'} above={when} line={onHold ? 'One of your health answers means it is safest to ask before you start.' : next ? `Next is ${next.name} ${onDay(next.date)}.` : 'Pick a workout and the day you want to do it.'} five={today && !onHold ? five : null} first={onHold ? { label: 'What to do', id: 'to-safety', run: () => go('safety') } : past ? null : { label: next ? 'Add a workout' : 'Choose a workout', id: 'plan-one', run: () => go('add-workout', { date: day }) }} />}
    <View style={[styles.rest, { paddingHorizontal: edge }]}>
      {today ? null : <View style={styles.acts}><Word testID="back-today" icon="chevron-left" label="Back to today" onPress={() => setDay(TODAY)} />{is === 'missed' && w ? <Word testID="leave-out" label="Let it go" onPress={() => { change(`${w.name} is out of this week.`, (f) => leaveOut(f, w.id)); setDay(TODAY); }} /> : null}</View>}
      {roomy ? length : null}{comes ? <Word testID="add-here" icon="plus" label="Add another workout" onPress={() => go('add-workout', { date: day })} /> : null}
      {onHold && w ? <Line first testID="to-safety" icon="shield-check" title="Check with a doctor first" sub="One of your health answers means it is safest to ask before you start." onPress={() => go('safety')} /> : null}
      {misfit.length && w ? <Line first testID="work-around" icon="shield-check" title={`${misfit.length === 1 ? `${nameOf(misfit[0].id)} doesn’t` : `${misfit.length} movements don’t`} suit you today`} sub="Swap in the closest ones that do" onPress={() => change('Your workout suits you now.', (f) => workAround(f, w.id))} /> : null}
      {today && shows(s.prefs, 'group') ? <Group /> : null}
      {today && shows(s.prefs, 'body-week') ? <ByBody /> : null}
      {today && !onHold && shows(s.prefs, 'short-session') ? <FewMinutes /> : null}
      {w && is !== 'done' && !going ? <View style={styles.links}><Line first testID="change-workout" icon="pencil" title="Change this workout" sub="Swap, add or move it to another day" onPress={() => go('day', { id: w.id })} /></View> : null}
      {is === 'done' && log && next ? <View style={styles.links}><Line first testID="open-log" title="Everything you did" onPress={() => go('session', { id: log.id })} /><Line testID="next" title={`Next: ${next.name}`} sub={`${capital(dayWord(next.date))}, ${next.minutes} min`} onPress={() => go('day', { id: next.id })} /></View> : null}
    </View>
  </Flow>{act ? <Foot>{act}</Foot> : null}</View>;
}

/** How long today is. One tap, and the sets and the time it ends change with it. */
function Length({ w, onPick }: { w: Workout; onPick: (minutes: number) => void }) {
  const { s } = useForm(), styles = useStyles();
  return <View accessibilityRole="radiogroup" accessibilityLabel="How many minutes" testID="length" style={styles.length}>{lengthsFor(s, w).map((n) => { const on = w.minutes === n; return <Tap key={n} role="radio" chosen={on} testID={`length-${n}`} label={`${n} minutes`} onPress={() => { if (!on) onPick(n); }} style={[styles.lengthOne, on && styles.lengthOn]}><Steady to={1.15}><Txt role="bodyStrong" tone={on ? 'onAction' : 'ink'}>{on ? `${n} min` : `${n}`}</Txt></Steady></Tap>; })}</View>;
}
/** A day without a workout: the person stands easy, or shows the five minutes someone could do. */
function Resting({ h, all, title, above, line, five, first, hold }: { h: number; all: number; title: string; above: string; line: string; hold: boolean; five: ReturnType<typeof shortFor>; first: { label: string; id: string; run: () => void } | null }) {
  const styles = useStyles(), { start } = useWorkout(), { width, seam, gap, edge } = useSeam(), { roomy } = useLook(), [low, setLow] = useState(0), words = <View style={styles.head}><Txt role="meta" tone="soft">{above}</Txt><Txt role="exerciseTitle" accessibilityRole="header">{title}</Txt><Txt style={styles.headLine}>{line}</Txt>{first ? <Button kind={hold || !five ? 'main' : 'quiet'} small testID={first.id} label={first.label} onPress={first.run} style={styles.start} /> : null}</View>;
  if (five && !roomy) return <Beside moves={five.moves} h={h} all={all} head={<>{words}<View style={styles.fiveHead}><Txt role="bodyStrong">Or five easy minutes</Txt></View></>} onOpen={() => start(five)} />;
  const tall = Math.max(h, low + space.s16); return <View style={{ height: tall }}><Stand id="calf-raise" w={width} h={h} phase={0} playing={false} warm={false} upright /><View onLayout={(e) => setLow(e.nativeEvent.layout.height)} style={[styles.beside, { left: seam + gap, right: edge }]}>{words}</View></View>;
}

/** Who has moved today: faces with a small check, and one tap to cheer. */
function Group() {
  const { s, go, mine } = useForm(), styles = useStyles(), { narrow, roomy } = useLook(), { seam, gap, edge } = useSeam(), [kept] = mine('people', peopleStart), { sent, cheer } = useCheer(), group = myGroups(kept)[0];
  if (!group || s.prefs.hide.includes('group')) return null;
  const me = you(s), friends = friendsOf(kept, group), moved = [me, ...friends].filter(movedToday).length, shown = friends.slice(0, narrow ? 3 : 4);
  return <SideRow style={[styles.group, roomy && styles.groupTall]}><Tap testID="crew" label={`${group.name}. ${moved} of ${friends.length + 1} active today`} onPress={() => go('group', { id: group.id })} style={[styles.groupWords, { width: roomy ? undefined : seam + gap - edge }]}><Txt role="bodyStrong">{group.name}</Txt><Txt role="meta" tone="soft">{`${moved} of ${friends.length + 1} today`}</Txt></Tap>
    <View style={styles.faces}>{shown.map((f) => { const has = sent(f), on = movedToday(f); return <Tap key={f.id} testID={`cheer-${f.id}`} disabled={has} label={`${f.name}. ${fully(f)}. ${has ? 'Cheer sent' : 'Send a cheer'}`} onPress={() => cheer(f)} style={styles.face}>
      <View style={[styles.round, on && styles.roundOn]}><Steady to={1.1}><Txt role="bodyStrong" tone={on ? 'ink' : 'soft'}>{f.name[0]}</Txt></Steady>{has || on ? <View style={[styles.faceMark, has && styles.faceHeart]}>{has || f.today === 'done' ? <Icon name={has ? 'heart' : 'check'} tone="onAction" box={space.s8 + space.s2} /> : <View style={styles.now} />}</View> : null}</View><Steady to={1.1}><Txt role="caption" tone={on ? 'ink' : 'soft'} numberOfLines={1}>{f.name}</Txt></Steady></Tap>; })}</View></SideRow>;
}
/** The week by body part: names on one side of the seam, sets on the other. */
function ByBody() {
  const { s, go } = useForm(), styles = useStyles(), { seam, gap, edge } = useSeam(), { roomy } = useLook(), parts = useMemo(() => weekParts(s).filter((p) => p.goal > 0).sort((a, b) => b.done / b.goal - a.done / a.goal), [s]), most = Math.max(1, ...parts.map((p) => Math.max(p.goal, p.done)));
  const bar = (p: BodyPart) => <View style={styles.meter}><View style={[styles.meterGoal, { width: `${(p.goal / most) * 100}%` }]} /><View style={[styles.meterDone, { width: `${(p.done / most) * 100}%` }]} /></View>;
  return <Part testID="body-week" title="Your week by body part" end={<Word testID="open-body" label="See it" onPress={() => go('week-body')} />}>{parts.slice(0, 6).map((p) => <Tap key={p.id} testID={`part-${p.id}`} label={`${muscles[p.id].short}, ${p.done} of ${p.goal} sets this week`} onPress={() => go('week-body', { part: p.id })} style={[styles.part, roomy && styles.partTall]}><View style={[styles.partName, roomy ? null : { width: seam + gap - edge }]}><Txt>{muscles[p.id].short}</Txt><Txt role="bodyStrong" style={roomy ? undefined : styles.partCount}>{`${p.done} of ${p.goal}`}</Txt></View>{bar(p)}</Tap>)}</Part>;
}

/** A few minutes: what it is on one side, the part to work on the other. */
function FewMinutes() {
  const { s, go, mine } = useForm(), styles = useStyles(), { seam, edge, gap } = useSeam(), { roomy } = useLook(), [, keep] = mine<Partial<Pick>>('side-short', {}), open = bodyParts.filter((p) => p.id !== 'all' && aroundFor(s, p.id).length), half = Math.ceil(open.length / 2);
  return <View testID="few" style={[styles.few, { marginLeft: -edge }, roomy && styles.stack]}><Tap testID="short" label="A few minutes. Pick a part, how long and what you have" onPress={() => go('snacks')} style={[styles.fewField, { width: seam, paddingLeft: edge }]}><Txt role="sectionTitle">A few minutes</Txt><Txt role="meta">2, 3 or 5, with what you have</Txt></Tap>
    <View style={[styles.fewParts, { paddingLeft: roomy ? edge : gap }]}>{[open.slice(0, half), open.slice(half)].map((list, i) => <View key={i} style={styles.grow}>{list.map((p) => <Word key={p.id} testID={`few-${p.id}`} tone="ink" label={p.label} spoken={`A few minutes for your ${p.label.toLowerCase()}`} onPress={() => { keep({ part: p.id, turn: 0 }); go('snacks'); }} />)}</View>)}</View></View>;
}

const useStyles = makeStyles(({ c, narrow, roomy }) => ({
  page: { flex: 1, backgroundColor: c.page }, grow: { flex: 1, minWidth: 0 }, start: { alignSelf: 'flex-start' },
  days: { flex: 1, flexDirection: 'row', justifyContent: 'space-between', marginLeft: -space.s4 }, day: { alignItems: 'center', flex: 1, minHeight: size.target }, dayMark: { ...(narrow ? sizes.dayMarkNarrow : sizes.dayMark), alignItems: 'center', justifyContent: 'center' }, dayToday: { backgroundColor: tone.control }, dayOn: { backgroundColor: c.ink }, dayFoot: { ...sizes.dayFoot, justifyContent: 'center' }, dot: { ...sizes.dayDot, backgroundColor: c.action }, dotOpen: { backgroundColor: tone.todo },
  head: { paddingTop: space.s4 }, fact: { marginTop: space.s2 }, headGap: { height: space.s8 }, length: { flexDirection: 'row', alignSelf: 'center', backgroundColor: tone.control, ...sizes.lengths }, lengthOne: { ...sizes.lengthOne, alignItems: 'center', justifyContent: 'center' }, lengthOn: { backgroundColor: c.ink, ...sizes.lengthOn }, headLine: { marginTop: space.s4, marginBottom: space.s8 }, fiveHead: { paddingTop: space.s12, paddingBottom: space.s4 }, beside: { position: 'absolute', top: 0 },
  rest: { paddingTop: space.s12, gap: space.s16 }, acts: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space.s16 }, links: {}, shortRow: { flexDirection: 'row', alignItems: 'center', gap: space.s12, minHeight: size.button, paddingVertical: space.s4 }, hair: { ...sizes.hairline, borderTopColor: tone.hair },
  few: { flexDirection: 'row' }, stack: { flexDirection: 'column', gap: space.s8 }, fewField: { backgroundColor: tone.days, ...sizes.fieldEnd, justifyContent: 'center', paddingRight: space.s16, paddingVertical: space.s16, gap: space.s4 }, fewParts: { flex: 1, flexDirection: 'row' },
  group: { alignItems: 'center', minHeight: size.button }, groupTall: { flexDirection: 'column', alignItems: 'flex-start', gap: space.s8 }, groupWords: { justifyContent: 'center', minHeight: size.target }, faces: { flex: roomy ? undefined : 1, flexDirection: 'row', gap: narrow || roomy ? space.s8 : 0, justifyContent: roomy ? 'flex-start' : 'space-between' }, face: { minHeight: size.target, alignItems: 'center', justifyContent: 'center', gap: space.s4 }, now: { ...sizes.dayDot, backgroundColor: c.onAction }, round: { ...sizes.face, backgroundColor: tone.control, alignItems: 'center', justifyContent: 'center' }, roundOn: { backgroundColor: c.chosen }, faceMark: { position: 'absolute', ...sizes.faceMark, borderColor: c.page, backgroundColor: c.action, alignItems: 'center', justifyContent: 'center' }, faceHeart: { backgroundColor: c.ink },
  part: { flexDirection: 'row', alignItems: 'center', minHeight: size.buttonSmall }, partTall: { flexDirection: 'column', alignItems: 'stretch', gap: space.s4, paddingVertical: space.s4 }, partName: { flexDirection: 'row', justifyContent: 'space-between', gap: space.s8 }, partCount: { marginRight: space.s16 }, meter: { flexGrow: 1, ...sizes.mark, justifyContent: 'center' }, meterGoal: { position: 'absolute', left: 0, ...sizes.mark, backgroundColor: tone.todo }, meterDone: { position: 'absolute', left: 0, ...sizes.mark, backgroundColor: chart.bar },
}));
