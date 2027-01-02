// Today. The person on the left does today's movements; the list on the right says which one and what it works. Any day of the week
// opens in the same place, and everything else starts below.
import { useEffect, useMemo, useState } from 'react';
import { useWindowDimensions, View } from 'react-native';
import { muscles } from '../../movements/data/muscles';
import { canGo, canShorten, capital, dayIs, dayWord, leaveOut, loggedOn, modeOf, onDay, place, sayShifts, setMode, SHORT, shiftsFor, unfit, workAround } from '../../whole/areas/today/changes';
import { useCheer, you } from '../../whole/areas/people/Crew';
import { friendsOf, fully, movedToday, myGroups, peopleStart } from '../../whole/areas/people/groups';
import { keepOf } from '../../whole/areas/snacks/keep';
import { sayShort, shortFor } from '../../whole/areas/snacks/sessions';
import { weekParts, type Part as BodyPart } from '../../whole/areas/snacks/week';
import { dateNumber, longDay, monday, addDays, shortDate, shortDay, TODAY } from '../../whole/core/dates';
import { countSets, nameOf, nextWorkout, plural, setsDone, setsPlanned, workoutOn } from '../../whole/core/facts';
import { useWorkout } from '../../whole/core/live';
import { useForm } from '../../whole/core/store';

import { Button, Icon, Tap, Txt } from '../../whole/kit';
import { makeStyles, size, space, useLook } from '../../whole/look';
import { Pic } from '../../whole/person';
import { useSpot } from '../../whole/place';
import { chart } from '../shared/tokens';
import { Beside, type Item } from './Beside';
import { Flow, Line, Part, plannedWeight, sayPounds, SideRow, Steady, Top, Word } from './parts';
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
  const { s, go, change } = useForm(), { start } = useWorkout(), styles = useStyles(), { roomy, short, narrow } = useLook(), { top, bottom } = useSpot(), { height } = useWindowDimensions(), { edge } = useSeam(), [day, setDay] = useState<string>(TODAY), here = s.nav.tab === 'today';
  useEffect(() => { if (!here) setDay(TODAY); }, [here]);
  const w = workoutOn(s, day), log = loggedOn(s, day), is = dayIs(s, day), today = day === TODAY, { live, profile: { units, name, onHold } } = s, going = !!live && today && (!live.workoutId || live.workoutId === w?.id), next = nextWorkout(s), past = day < TODAY, misfit = w && today && !going && is === 'planned' ? unfit(s, w) : [];
  const five = useMemo(() => shortFor(s, { ...keepOf(s), minutes: 5 }), [s]);
  const stage = height - top - k.row - bottom + space.s24 - (short ? space.s12 : k.peek) - space.s8, when = [capital(dayWord(day)), is !== 'done' && w?.time].filter(Boolean).join(', ');
  const moveHere = () => { if (!w) return; const shifts = shiftsFor(s, w.id, TODAY); if (shifts.length) { change(sayShifts(shifts), (f) => place(f, shifts)); setDay(TODAY); } };

  let above = when, title = '', lines: string[] = [], moves: Item[] = [], open = (_: Item) => {};
  if (going && live) { above = 'Under way'; title = live.name; const m = live.moves[live.at]; lines = [m ? `Set ${live.set + 1} of ${m.sets.length}` : 'Every set done', `${setsDone(live)} of ${setsPlanned(live)} sets done`]; moves = live.moves.map((x) => ({ ...x, done: (live.done[x.key]?.length ?? 0) >= x.sets.length })); open = () => start(); }
  else if (is === 'done' && log) { const lb = plannedWeight(log.moves); above = today ? 'Done for today' : `${capital(dayWord(day))}, done`; title = log.name; lines = [`${log.minutes} min, ${plural(countSets(log.moves), 'set')}`, lb ? `${sayPounds(lb, units)} ${units} lifted` : '']; moves = log.moves.map((m, i) => ({ ...m, key: `${m.id}-${i}`, done: true })); open = () => go('session', { id: log.id }); }
  else if (w) { const lb = plannedWeight(w.moves); title = w.name; if (is === 'missed') above = `${capital(dayWord(day))}, still here for you`; else if (!s.sessions.length && today) above = `Your first workout${name ? `, ${name}` : ''}`; lines = narrow ? [`${w.minutes} min, ${plural(countSets(w.moves), 'set')}`, lb ? `${sayPounds(lb, units)} ${units}` : ''] : [`${w.minutes} min, ${plural(w.moves.length, 'movement')}`, `${plural(countSets(w.moves), 'set')}${lb ? `, ${sayPounds(lb, units)} ${units}` : ''}`]; moves = w.moves; open = (x) => go('movement', { id: x.id }); }

  const shorter = w && today && is === 'planned' && !going && !onHold && (modeOf(s, w.id) === 'short' || canShorten(w)) ? modeOf(s, w.id) === 'short' ? { label: 'Full length', to: 'plan' as const, said: `${w.name} is back to full length.` } : { label: `Only ${SHORT} minutes`, to: 'short' as const, said: `${w.name} is ${SHORT} minutes now: 3 movements, 2 sets each.` } : null;
  const head = (words: string) => <View style={styles.head}>{short && today && is === 'planned' && !going ? null : <Txt role="meta" tone="soft" accessibilityLiveRegion="polite" testID="today-when">{roomy ? words.split(',')[0] : words}</Txt>}<Txt role={roomy && short ? 'sectionTitle' : 'exerciseTitle'} accessibilityRole="header">{title}</Txt>{(roomy && short && !going ? [] : roomy ? lines.slice(0, 1).map((x) => x.split(',')[0]) : short ? lines.slice(0, 1) : lines).filter(Boolean).map((x) => <Txt key={x} role={roomy ? 'meta' : 'bodyStrong'} style={roomy ? undefined : styles.fact}>{x}</Txt>)}{shorter && !roomy && !short ? <Word testID="shorter" icon="timer" label={shorter.label} onPress={() => change(shorter.said, (f) => setMode(f, w!.id, shorter.to))} style={styles.shorter} /> : <View style={styles.headGap} />}</View>;
  return <View testID="today" style={styles.page}><Top><Days at={day} onPick={setDay} /></Top><Flow testID="today-scroll">
    {moves.length ? <Beside key={`${day}-${going}-${moves.length}-${is}`} moves={moves} h={stage} head={head(above)} start={going && live ? Math.min(live.at, live.moves.length - 1) : 0} held={going} onOpen={open} />
      : <Resting h={stage} hold={onHold} title={onHold ? 'Check with a doctor first' : !next && !s.sessions.length ? 'Nothing planned yet' : past ? 'No workout' : 'Rest day'} above={when} line={onHold ? 'One of your health answers means it is safest to ask before you start.' : next ? `Next is ${next.name} ${onDay(next.date)}.` : 'Pick a workout and the day you want to do it.'} five={past || onHold ? null : five} first={onHold ? { label: 'What to do', id: 'to-safety', run: () => go('safety') } : past ? null : { label: next ? 'Add a workout' : 'Choose a workout', id: 'plan-one', run: () => go('add-workout', { date: day }) }} />}
    <View style={[styles.rest, { paddingHorizontal: edge }]}>
      {today ? null : <View style={styles.acts}>{w && is !== 'done' && !onHold && canGo(s, w.id, TODAY) ? <Button kind="quiet" testID="do-today" label="Do it today" onPress={moveHere} style={styles.act} /> : null}<Word testID="back-today" icon="chevron-left" label="Back to today" onPress={() => setDay(TODAY)} />{is === 'missed' && w ? <Word testID="leave-out" label="Let it go" onPress={() => { change(`${w.name} is out of this week.`, (f) => leaveOut(f, w.id)); setDay(TODAY); }} /> : null}</View>}
      {shorter && (roomy || short) ? <Word testID="shorter" icon="timer" label={shorter.label} onPress={() => change(shorter.said, (f) => setMode(f, w!.id, shorter.to))} /> : null}
      {onHold && w ? <Line first testID="to-safety" icon="shield-check" title="Check with a doctor first" sub="One of your health answers means it is safest to ask before you start." onPress={() => go('safety')} /> : null}
      {misfit.length && w ? <Line first testID="work-around" icon="shield-check" title={`${misfit.length === 1 ? `${nameOf(misfit[0].id)} doesn’t` : `${misfit.length} movements don’t`} suit you today`} sub="Swap in the closest ones that do" onPress={() => change('Your workout suits you now.', (f) => workAround(f, w.id))} /> : null}
      {today ? <Group /> : null}
      {w && is !== 'done' && !going ? <View style={styles.links}><Line first testID="change-workout" title={`Change ${w.name}`} sub="Swap, add, sets and weight" onPress={() => go('day', { id: w.id })} /><Line testID="move" title="Move it to another day" onPress={() => go('move-day', { id: w.id })} /></View> : null}
      {is === 'done' && log && next ? <View style={styles.links}><Line first testID="open-log" title="Everything you did" onPress={() => go('session', { id: log.id })} /><Line testID="next" title={`Next: ${next.name}`} sub={`${capital(dayWord(next.date))}, ${next.minutes} min`} onPress={() => go('day', { id: next.id })} /></View> : null}
      {today && five && moves.length && !onHold && !live ? <Part testID="short" title="Five minutes" end={<Word testID="start-five" icon="play" label="Start" spoken={`Start ${five.name.toLowerCase()}`} onPress={() => start(five)} />}>
        {five.moves.map((m, i) => <Tap key={m.key} label={`${nameOf(m.id)}, ${sayShort(m)}`} onPress={() => go('movement', { id: m.id })} style={[styles.shortRow, i > 0 && styles.hair]}><Pic id={m.id} box={sizes.pic} plain /><View style={styles.grow}><Txt role="bodyStrong">{nameOf(m.id)}</Txt><Txt role="meta" tone="soft">{sayShort(m)}</Txt></View></Tap>)}
        <Word testID="other-short" label="A different one" onPress={() => go('snacks')} /></Part> : null}
      {today ? <ByBody /> : null}
    </View>
  </Flow></View>;
}

/** A day without a workout: the person stands easy, or shows the five minutes someone could do. */
function Resting({ h, title, above, line, five, first, hold }: { h: number; title: string; above: string; line: string; hold: boolean; five: ReturnType<typeof shortFor>; first: { label: string; id: string; run: () => void } | null }) {
  const styles = useStyles(), { start } = useWorkout(), { width, seam, gap, edge } = useSeam(), { roomy } = useLook(), [low, setLow] = useState(0), words = <View style={styles.head}><Txt role="meta" tone="soft">{above}</Txt><Txt role="exerciseTitle" accessibilityRole="header">{title}</Txt><Txt style={styles.headLine}>{line}</Txt>{first ? <Button kind={hold || !five ? 'main' : 'quiet'} small testID={first.id} label={first.label} onPress={first.run} style={styles.start} /> : null}</View>;
  if (five && !roomy) return <Beside moves={five.moves} h={h} head={<>{words}<View style={styles.fiveHead}><Txt role="bodyStrong">Or five easy minutes</Txt></View></>} onOpen={() => start(five)} />;
  const tall = Math.max(h, low + space.s16); return <View style={{ height: tall }}><Stand id="calf-raise" w={width} h={tall} phase={0} playing={false} warm={false} upright /><View onLayout={(e) => setLow(e.nativeEvent.layout.height)} style={[styles.beside, { left: seam + gap, right: edge }]}>{words}</View></View>;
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
  return <Part testID="body-week" title="Sets by body part" end={<Word testID="open-body" label="See it" onPress={() => go('week-body')} />}>{parts.slice(0, 6).map((p) => <Tap key={p.id} testID={`part-${p.id}`} label={`${muscles[p.id].short}, ${p.done} of ${p.goal} sets this week`} onPress={() => go('week-body', { part: p.id })} style={[styles.part, roomy && styles.partTall]}><View style={[styles.partName, roomy ? null : { width: seam + gap - edge }]}><Txt>{muscles[p.id].short}</Txt><Txt role="bodyStrong" style={roomy ? undefined : styles.partCount}>{`${p.done} of ${p.goal}`}</Txt></View>{bar(p)}</Tap>)}</Part>;
}


const useStyles = makeStyles(({ c, narrow, roomy }) => ({
  page: { flex: 1, backgroundColor: c.page }, grow: { flex: 1, minWidth: 0 }, start: { alignSelf: 'flex-start' },
  days: { flex: 1, flexDirection: 'row', justifyContent: 'space-between', marginLeft: -space.s4 }, day: { alignItems: 'center', flex: 1, minHeight: size.target }, dayMark: { ...(narrow ? sizes.dayMarkNarrow : sizes.dayMark), alignItems: 'center', justifyContent: 'center' }, dayToday: { backgroundColor: tone.control }, dayOn: { backgroundColor: c.ink }, dayFoot: { ...sizes.dayFoot, justifyContent: 'center' }, dot: { ...sizes.dayDot, backgroundColor: c.action }, dotOpen: { backgroundColor: tone.todo },
  head: { paddingTop: space.s4 }, fact: { marginTop: space.s2 }, headGap: { height: space.s8 }, shorter: { marginBottom: space.s2 }, headLine: { marginTop: space.s4, marginBottom: space.s8 }, fiveHead: { paddingTop: space.s12, paddingBottom: space.s4 }, beside: { position: 'absolute', top: 0 },
  rest: { paddingTop: space.s12, gap: space.s16 }, acts: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space.s16 }, act: {}, links: {}, shortRow: { flexDirection: 'row', alignItems: 'center', gap: space.s12, minHeight: size.button, paddingVertical: space.s4 }, hair: { ...sizes.hairline, borderTopColor: tone.hair },
  group: { alignItems: 'center', minHeight: size.button }, groupTall: { flexDirection: 'column', alignItems: 'flex-start', gap: space.s8 }, groupWords: { justifyContent: 'center', minHeight: size.target }, faces: { flex: roomy ? undefined : 1, flexDirection: 'row', gap: narrow || roomy ? space.s8 : 0, justifyContent: roomy ? 'flex-start' : 'space-between' }, face: { minHeight: size.target, alignItems: 'center', justifyContent: 'center', gap: space.s4 }, now: { ...sizes.dayDot, backgroundColor: c.onAction }, round: { ...sizes.face, backgroundColor: tone.control, alignItems: 'center', justifyContent: 'center' }, roundOn: { backgroundColor: c.chosen }, faceMark: { position: 'absolute', ...sizes.faceMark, borderColor: c.page, backgroundColor: c.action, alignItems: 'center', justifyContent: 'center' }, faceHeart: { backgroundColor: c.ink },
  part: { flexDirection: 'row', alignItems: 'center', minHeight: size.buttonSmall }, partTall: { flexDirection: 'column', alignItems: 'stretch', gap: space.s4, paddingVertical: space.s4 }, partName: { flexDirection: 'row', justifyContent: 'space-between', gap: space.s8 }, partCount: { marginRight: space.s16 }, meter: { flexGrow: 1, ...sizes.mark, justifyContent: 'center' }, meterGoal: { position: 'absolute', left: 0, ...sizes.mark, backgroundColor: tone.todo }, meterDone: { position: 'absolute', left: 0, ...sizes.mark, backgroundColor: chart.bar },
}));
