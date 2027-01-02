// Today: the person goes through this workout by themselves, and the line for what they are doing lights up below. A tap on a day
// brings that day's workout here.
import { useEffect, useMemo, useState } from 'react';
import { View } from 'react-native';
import { shows } from '../../whole/areas/account/Settings';
import { Crew, you } from '../../whole/areas/people/Crew';
import { friendsOf, movedToday, myGroups, peopleStart } from '../../whole/areas/people/groups';
import { first } from '../../whole/areas/snacks/keep';
import { partName, sayPart, weekParts } from '../../whole/areas/snacks/week';
import { canGo, clock, loggedOn, minutesAt, modeOf, place, sayShifts, setMode, shiftsFor, waiting } from '../../whole/areas/today/changes';
import { answerFor } from '../../whole/core/care';
import { longDay, monday, shortDate, TODAY } from '../../whole/core/dates';
import { countSets, nameOf, nextWorkout, plural, totalLifted, workoutOn } from '../../whole/core/facts';
import { useWorkout } from '../../whole/core/live';
import { useForm } from '../../whole/core/store';
import { lengthsFor, setLength, swapNext } from '../../whole/core/tune';
import type { Facts, Params, Workout } from '../../whole/core/types';
import { Arrive, Button, Icon, Note, Tap, Txt } from '../../whole/kit';
import { makeStyles, size, space, useLook } from '../../whole/look';
import { useShowing } from '../../whole/place';
import { useRounds } from '../shared/person/useRounds';
import { chart } from '../shared/tokens';
import { bodyParts, type BodyPart } from '../shared/training/short';
import { dayTitle, Days } from './Days';
import { For } from './For';
import { Leads, Part } from './Leads';
import { Glass } from './Mat';
import { brief, Lit, useStage } from './parts';
import { k, SAFE, sizes } from './tokens';

const REST = ['hip-hinge', 'calf-raise', 'wall-push-up'];
/** "In your way: with a hand on a chair", or why it is better left out. */
export const careFor = (s: Facts, id: string) => { const a = answerFor(s, id); return a.is === 'help' ? a.help : a.why; };

export function Today(_: { p: Params }) {
  const { s, go, change, say, set, hush } = useForm(), { start } = useWorkout(), styles = useStyles(), { calm, roomy, narrow } = useLook(), showing = useShowing(), h = useStage(k.today), [day, setDay] = useState(TODAY), today = day === TODAY, live = today ? s.live : null, hold = s.profile.onHold;
  const w = workoutOn(s, day), log = loggedOn(s, day), next = nextWorkout(s), shown = live ?? log ?? w ?? (today ? next : undefined), moves = useMemo(() => shown?.moves ?? [], [shown]), free = !live && !log && !w, ids = moves.length ? moves.map((m) => m.id) : REST;
  const [still, setStill] = useState(false), rounds = useRounds(ids.length, showing && !calm && !still), { at, pick } = rounds;
  useEffect(() => { pick(live ? Math.min(live.at, live.moves.length - 1) : 0); setStill(false); }, [day, live?.at, pick]); // eslint-disable-line react-hooks/exhaustive-deps
  const missed = today && !live && !log ? waiting(s) : undefined, short = !!w && modeOf(s, w.id) === 'short', lb = log ? totalLifted(log.moves) : 0;
  const bring = (x: Workout) => { const shifts = shiftsFor(s, x.id, TODAY); change(sayShifts(shifts), (f) => place(f, shifts)); setDay(TODAY); };
  const now0 = workoutOn(s, TODAY), mayMove = !today && !hold && !s.live && !!now0 && !now0.done && canGo(s, now0.id, day);
  const title = live?.name ?? log?.name ?? w?.name ?? (shown && today ? 'Rest day' : today ? 'Nothing planned yet' : 'Nothing planned');
  const above = live ? 'Under way' : log ? `${dayTitle(day)}, done` : [today ? longDay(TODAY) : dayTitle(day), w?.time].filter(Boolean).join(', ');
  const facts = live ? `${countSets(Object.values(live.done).map((sets) => ({ sets })))} of ${plural(countSets(live.moves), 'set')} done` : log ? [`${log.minutes} min`, plural(countSets(log.moves), 'set'), lb ? `${lb.toLocaleString('en-US')} lb` : ''].filter(Boolean).join(' · ') : w ? [w.time ? `Done by ${clock((minutesAt(w.time) ?? 0) + w.minutes)}` : `${w.minutes} min`, plural(countSets(w.moves), 'set')].join(' · ') : today && next ? `Next is ${next.name}, ${dayTitle(next.date)}` : today ? 'Pick your days, or ask Coach for a plan.' : 'A day to rest, or to add something.';
  const swap = (i: number) => { const m = w?.moves[i], next = w && m ? swapNext(s, w.id, m.key) : null; if (!next || !m) { say(`Nothing else here works the same muscles and fits you.`); return; } setStill(true); change(`${nameOf(next.to)} instead of ${nameOf(m.id).toLowerCase()}.`, () => next.f); };
  const main = live ? <Button testID="start" icon="play" label="Keep going" onPress={() => go('workout')} style={styles.go} /> : log ? <Button testID="see-log" kind="quiet" label="See it all" onPress={() => go('session', { id: log.id })} style={styles.go} /> : hold ? <Button testID="to-hold" kind="quiet" label="What to do" onPress={() => go('safety')} style={styles.go} />
    : w && today ? <Button testID="start" icon="play" label="Start" spoken={`Start ${w.name}, ${w.minutes} minutes`} onPress={() => start(w)} style={styles.go} /> : w && canGo(s, w.id, TODAY) ? <Button testID="bring" label="Do it today" onPress={() => bring(w)} style={styles.go} /> : free && today && next ? <Button testID="bring" kind="quiet" label="Do it today" onPress={() => bring(next)} style={styles.go} /> : free && today ? <Button testID="to-plan" label="Plan it" onPress={() => go('plan')} style={styles.go} /> : null;
  const doing = live ? live.moves.map((m, i) => ({ key: m.key, id: m.id, right: i === live.at ? `Set ${Math.min(live.set + 1, m.sets.length)} of ${m.sets.length}` : brief(m, s.profile.units), done: (live.done[m.key]?.length ?? 0) >= m.sets.length })) : moves.map((m, i) => ({ key: `${m.id}-${i}`, id: m.id, right: brief(m, s.profile.units), done: !!log, care: log ? null : careFor(s, m.id) }));
  return <Leads testID="today" mat={{ id: ids[at], h, top: SAFE.top + k.dayHigh + space.s20, tags: !free, head: sizes.glass.height + space.s8, pose: 'plays', beat: rounds.beat, onSwipe: ids.length > 1 ? (way) => { setStill(true); pick((at + way + ids.length) % ids.length); } : undefined, onTap: () => go('movement', { id: ids[at] }) }}
    onMat={<><View style={styles.days}><Days from={monday(TODAY)} at={day} onDay={setDay} /></View>
      {moves.length > 1 ? <View pointerEvents="none" testID="where-in-it" accessible accessibilityLabel={`Exercise ${at + 1} of ${moves.length}`} style={styles.legs}>{moves.map((m, i) => <View key={`${m.id}-${i}`} style={[styles.leg, i === at && styles.legOn]} />)}</View> : null}
      <View style={styles.you}><Glass icon="user-round" label="You and your settings" testID="tab-more" onPress={() => go('more')} /></View>
      {today ? null : <Arrive fast rise={0} style={styles.backSpot}><Tap testID="back-today" label="Back to today" onPress={() => setDay(TODAY)} style={styles.back}><Icon name="chevron-left" box={size.iconSmall} /><Txt role="bodyStrong" maxFontSizeMultiplier={1.3}>Today</Txt></Tap></Arrive>}</>}>
    <View style={styles.first}>
      <View style={styles.head}><View style={styles.headWords}><Txt role="meta" tone={live || log ? 'action' : 'soft'}>{above}</Txt><Txt role="pageTitle" accessibilityRole="header">{title}</Txt><Txt role="meta" tone="soft" digits>{facts}</Txt></View>{main}</View>
      {shown && !free ? <For w={{ id: w?.id, date: day, moves: shown.moves }} most={narrow || roomy ? 0 : 1} /> : null}
      {hold && !log ? <Note kind="care" icon="shield-check" title="Check with a doctor first">One of your answers means it’s safest to ask before you start. Your plan waits for you.</Note> : null}
      {w && !w.done && !live && !hold ? <View style={styles.links}><View accessibilityRole="radiogroup" accessibilityLabel="How long" style={styles.lengths}>{lengthsFor(s, w).map((n) => <Tap key={n} role="radio" testID={`length-${n}`} chosen={w.minutes === n} label={`${n} minutes`} onPress={() => { if (w.minutes === n) return; hush(); set((f) => setLength(short ? setMode(f, w.id, 'plan') : f, w.id, n)); }} style={[styles.length, w.minutes === n && styles.lengthOn]}><Txt role="bodyStrong" digits tone={w.minutes === n ? 'onAction' : 'ink'} maxFontSizeMultiplier={1.5}>{w.minutes === n ? `${n} min` : n}</Txt></Tap>)}</View><Button small kind="quiet" icon="pencil" testID="change-it" label="Edit" spoken="Change what’s in it" onPress={() => go('day', { id: w.id })} /></View> : null}
      {doing.length ? <Lit testID="moves" onSwap={w && !w.done && !live && !log && !hold ? swap : undefined} rows={doing} at={Math.min(at, doing.length - 1)} onPick={(i) => { setStill(true); pick(i); }} /> : null}
      {!today && day > TODAY && !log && (free || mayMove) ? <View style={styles.links}>{mayMove ? <Button kind={free ? 'main' : 'quiet'} small={!free} testID="move-here" label={`Move today’s ${now0!.name} here`} onPress={() => { const shifts = shiftsFor(s, now0!.id, day); change(sayShifts(shifts), (f) => place(f, shifts)); }} /> : null}{free ? <Button kind="quiet" icon="plus" testID="add" label="Add a workout" onPress={() => go('add-workout', { date: day })} /> : null}</View> : null}
      {missed ? <Tap testID="missed" label={`${missed.name} from ${longDay(missed.date)} is still open. Do it today`} onPress={() => bring(missed)} style={styles.missed}><Txt style={styles.grow}><Txt role="bodyStrong">{missed.name}</Txt>{` from ${longDay(missed.date)} is still open.`}</Txt><Txt role="bodyStrong" tone="action">Do it today</Txt></Tap> : null}
    </View>
    {!today ? null : <>{shows(s.prefs, 'group') ? <Group /> : null}{shows(s.prefs, 'short-session') && !live ? <Few /> : null}{shows(s.prefs, 'body-week') ? <Body /> : null}{log && next ? <Coming w={next} onOpen={() => setDay(next.date)} /> : null}</>}
    {roomy ? <View /> : null}
  </Leads>;
}

/* ---------------- below the workout ---------------- */

/** Who has been active today, with everyone's face and one tap to cheer. */
function Group() {
  const { s, go, home, mine } = useForm(), styles = useStyles(), [kept] = mine('people', peopleStart), group = myGroups(kept)[0];
  if (!group) return <Part title="Train with people you know" testID="group"><Txt tone="soft">See who was active today, and cheer them on.</Txt><Button kind="quiet" label="Start or join a group" testID="find-group" onPress={() => home('people')} style={styles.start} /></Part>;
  const all = [you(s), ...friendsOf(kept, group)], active = all.filter(movedToday).length;
  return <Part testID="group" title={group.name} end={<Button small kind="plain" label="Open" spoken={`Open ${group.name}`} testID="open-group" onPress={() => go('group', { id: group.id })} />}>
    <View accessible accessibilityLabel={`${active} of ${all.length} active today`} style={styles.count}><Txt role="value" digits tone="action">{`${active} of ${all.length}`}</Txt><Txt tone="soft">active today</Txt></View><Crew group={group} /></Part>;
}
/** Only a few minutes: a tap on a part of the body opens a short session for it. */
function Few() {
  const { s, go, mine } = useForm(), styles = useStyles(), [, keep] = mine('snacks', { ...first, part: 'all' as BodyPart }); if (s.profile.onHold) return null;
  return <Part testID="short" title="Only five minutes?"><View style={styles.few}>{bodyParts.map((x) => <Button key={x.id} small kind="quiet" testID={`few-${x.id}`} label={x.label} spoken={x.id === 'all' ? 'Five minutes for all of you' : `Five minutes for your ${x.label.toLowerCase()}`} onPress={() => { keep({ part: x.id, minutes: 5, turn: 0 }); go('snacks'); }} />)}</View></Part>;
}
/** The week by body part, kept small: the parts with the most still to do. */
function Body() {
  const { s, go } = useForm(), styles = useStyles(), { roomy } = useLook(), list = useMemo(() => weekParts(s).filter((p) => p.state !== 'none').sort((a, b) => b.done / b.goal - a.done / a.goal || b.planned - a.planned).slice(0, 4), [s]), part = (n: number, of: number) => `${Math.max(0, Math.min(100, (n / Math.max(1, of)) * 100))}%` as const;
  if (!list.length) return null;
  return <Part testID="body-week" title="Your week by body part" end={<Button small kind="plain" label="See all" testID="open-body" onPress={() => go('week-body')} />}>
    <View style={styles.parts}>{list.map((p) => <Tap key={p.id} label={sayPart(p)} onPress={() => go('week-body', { part: p.id })} style={[styles.part, roomy && styles.partTall]}><Txt style={roomy ? undefined : styles.partName}>{partName(p.id)}</Txt><View style={[styles.meter, roomy && styles.meterTall]}><View style={[styles.meterOn, { width: part(p.done, p.goal) }]} /></View><Txt role="meta" tone="soft" digits>{`${p.done} of ${p.goal}`}</Txt></Tap>)}</View></Part>;
}
function Coming({ w, onOpen }: { w: Workout; onOpen: () => void }) {
  const styles = useStyles();
  return <Part testID="coming" title="Next"><Tap testID="next" label={`${w.name}, ${dayTitle(w.date)}`} onPress={onOpen} style={styles.missed}><View style={styles.grow}><Txt role="bodyStrong">{w.name}</Txt><Txt role="meta" tone="soft">{`${dayTitle(w.date)}, ${shortDate(w.date)}`}</Txt></View><Icon name="chevron-right" tone="soft" box={size.iconSmall} /></Tap></Part>;
}
const useStyles = makeStyles(({ c, roomy, narrow }) => ({
  grow: { flex: 1, minWidth: 0 }, start: { alignSelf: 'flex-start' }, days: { position: 'absolute', left: space.s12, right: space.s12, top: SAFE.top - space.s4 }, you: { position: 'absolute', right: space.s12, top: SAFE.top + k.dayHigh + space.s24 }, backSpot: { position: 'absolute', left: space.s12, top: SAFE.top + k.dayHigh + space.s24 }, back: { ...sizes.pill, backgroundColor: c.panel, flexDirection: 'row', alignItems: 'center', gap: space.s4, paddingLeft: space.s8, paddingRight: space.s16 },
  legs: { position: 'absolute', alignSelf: 'center', ...sizes.legs, top: SAFE.top + k.dayHigh + space.s16, flexDirection: 'row', gap: space.s4 }, leg: { flex: 1, ...sizes.leg, backgroundColor: c.panel }, legOn: { backgroundColor: c.action },
  first: { gap: space.s12 }, head: { flexDirection: roomy ? 'column' : 'row', alignItems: roomy ? 'stretch' : 'center', gap: space.s12 }, headWords: roomy ? {} : { flex: 1, minWidth: 0 }, go: { ...sizes.go, paddingHorizontal: space.s24 }, links: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: space.s8 }, lengths: { flexDirection: 'row', ...sizes.lengths, backgroundColor: c.quiet }, length: { ...sizes.length, paddingHorizontal: narrow ? space.s12 : space.s16, alignItems: 'center', justifyContent: 'center' }, lengthOn: { backgroundColor: c.action }, missed: { flexDirection: roomy ? 'column' : 'row', alignItems: roomy ? 'flex-start' : 'center', gap: space.s12, minHeight: size.button },
  count: { flexDirection: 'row', alignItems: 'baseline', gap: space.s8 }, few: { flexDirection: 'row', flexWrap: 'wrap', gap: space.s8 },
  parts: { gap: space.s4 }, part: { flexDirection: 'row', alignItems: 'center', gap: space.s12, minHeight: size.buttonSmall }, partTall: { flexDirection: 'column', alignItems: 'stretch', gap: space.s4, paddingVertical: space.s8 }, partName: { ...sizes.meterName }, meter: { flex: 1, ...sizes.meter, backgroundColor: c.quietDown, overflow: 'hidden' }, meterTall: { flexGrow: 0, flexBasis: 'auto' }, meterOn: { height: '100%', backgroundColor: chart.bar, borderRadius: sizes.meter.borderRadius },
}));
