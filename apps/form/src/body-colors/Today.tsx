// Today as in “The person leads”, with the week by body part shown in one of the two ways. Everything else on it is the same.
import { useEffect, useMemo, useState, type ComponentType } from 'react';
import { View } from 'react-native';
import { shows } from '../whole/areas/account/Settings';
import { Crew, you } from '../whole/areas/people/Crew';
import { friendsOf, movedToday, myGroups, peopleStart } from '../whole/areas/people/groups';
import { keepOf } from '../whole/areas/snacks/keep';
import { shortFor } from '../whole/areas/snacks/sessions';
import { canGo, loggedOn, modeOf, place, sayShifts, setMode, shiftsFor, SHORT, waiting } from '../whole/areas/today/changes';
import { answerFor } from '../whole/core/care';
import { longDay, monday, shortDate, TODAY } from '../whole/core/dates';
import { countSets, nextWorkout, plural, totalLifted, workoutOn } from '../whole/core/facts';
import { useWorkout } from '../whole/core/live';
import { useForm } from '../whole/core/store';
import type { Facts, Params, Workout } from '../whole/core/types';
import { Arrive, Button, Icon, Note, Tap, Txt } from '../whole/kit';
import { makeStyles, size, space, useLook } from '../whole/look';
import { useShowing } from '../whole/place';
import { useRounds } from '../daylight/shared/person/useRounds';
import { dayTitle, Days } from '../daylight/open/Days';
import { Leads, Part } from '../daylight/open/Leads';
import { Glass } from '../daylight/open/Mat';
import { brief, Lit, Round, useStage } from '../daylight/open/parts';
import { k, SAFE, sizes } from '../daylight/open/tokens';
import { useOpenAt } from './pieces';

const REST = ['hip-hinge', 'calf-raise', 'wall-push-up'];
/** "In your way: with a hand on a chair", or why it is better left out. */
const careFor = (s: Facts, id: string) => { const a = answerFor(s, id); return a.is === 'help' ? a.help : a.why; };

export function Today({ p, Week }: { p: Params; /** The week by body part, in one of the two ways. */ Week: ComponentType }) {
  const { s, go, change } = useForm(), { start } = useWorkout(), styles = useStyles(), { calm, roomy } = useLook(), showing = useShowing(), h = useStage(k.today), [day, setDay] = useState(TODAY), today = day === TODAY, live = today ? s.live : null, hold = s.profile.onHold;
  const w = workoutOn(s, day), log = loggedOn(s, day), next = nextWorkout(s), shown = live ?? log ?? w ?? (today ? next : undefined), moves = useMemo(() => shown?.moves ?? [], [shown]), free = !live && !log && !w, ids = moves.length ? moves.map((m) => m.id) : REST;
  const [still, setStill] = useState(false), rounds = useRounds(ids.length, showing && !calm && !still), { at, pick } = rounds;
  useEffect(() => { pick(live ? Math.min(live.at, live.moves.length - 1) : 0); setStill(false); }, [day, live?.at, pick]); // eslint-disable-line react-hooks/exhaustive-deps
  const missed = today && !live && !log ? waiting(s) : undefined, short = !!w && modeOf(s, w.id) === 'short', lb = log ? totalLifted(log.moves) : 0;
  const bring = (x: Workout) => { const shifts = shiftsFor(s, x.id, TODAY); change(sayShifts(shifts), (f) => place(f, shifts)); setDay(TODAY); };
  const title = live?.name ?? log?.name ?? w?.name ?? (shown && today ? 'Rest day' : today ? 'Nothing planned yet' : 'Nothing planned');
  const above = live ? 'Under way' : log ? `${dayTitle(day)}, done` : today ? longDay(TODAY) : dayTitle(day);
  const facts = live ? `${countSets(Object.values(live.done).map((sets) => ({ sets })))} of ${plural(countSets(live.moves), 'set')} done` : log ? [`${log.minutes} min`, plural(countSets(log.moves), 'set'), lb ? `${lb.toLocaleString('en-US')} lb` : ''].filter(Boolean).join(' · ') : w ? [w.time, `${w.minutes} min`, plural(countSets(w.moves), 'set')].filter(Boolean).join(' · ') : today && next ? `Next is ${next.name}, ${dayTitle(next.date)}` : today ? 'Pick your days, or ask Coach for a plan.' : 'A day to rest, or to add something.';
  const main = live ? <Button testID="start" icon="play" label="Keep going" onPress={() => go('workout')} style={styles.go} /> : log ? <Button testID="see-log" kind="quiet" label="See it all" onPress={() => go('session', { id: log.id })} style={styles.go} /> : hold ? <Button testID="to-hold" kind="quiet" label="What to do" onPress={() => go('safety')} style={styles.go} />
    : w && today ? <Button testID="start" icon="play" label="Start" spoken={`Start ${w.name}, ${w.minutes} minutes`} onPress={() => start(w)} style={styles.go} /> : w && canGo(s, w.id, TODAY) ? <Button testID="bring" label="Do it today" onPress={() => bring(w)} style={styles.go} /> : free && today && next ? <Button testID="bring" kind="quiet" label="Do it today" onPress={() => bring(next)} style={styles.go} /> : free && !today && day > TODAY ? <Button testID="add" kind="quiet" icon="plus" label="Add" spoken="Add a workout" onPress={() => go('add-workout', { date: day })} style={styles.go} /> : free && today ? <Button testID="to-plan" label="Plan it" onPress={() => go('plan')} style={styles.go} /> : null;
  const doing = live ? live.moves.map((m, i) => ({ key: m.key, id: m.id, right: i === live.at ? `Set ${Math.min(live.set + 1, m.sets.length)} of ${m.sets.length}` : brief(m, s.profile.units), done: (live.done[m.key]?.length ?? 0) >= m.sets.length })) : moves.map((m, i) => ({ key: `${m.id}-${i}`, id: m.id, right: brief(m, s.profile.units), done: !!log, care: log ? null : careFor(s, m.id) }));
  /** An address can open right at the week: `see=week`. */
  const { scroller, onLayout } = useOpenAt(p.see === 'week', h);
  return <Leads testID="today" scroller={scroller} mat={{ id: ids[at], h, top: SAFE.top + k.dayHigh + space.s8, tags: !free, head: sizes.glass.height + space.s8, pose: 'plays', beat: rounds.beat, onTap: () => go('movement', { id: ids[at] }) }}
    onMat={<><View style={styles.days}><Days from={monday(TODAY)} at={day} onDay={setDay} /></View>
      <View style={styles.you}><Glass icon="user-round" label="You and your settings" testID="tab-more" onPress={() => go('more')} /></View>
      {today ? null : <Arrive fast rise={0} style={styles.backSpot}><Tap testID="back-today" label="Back to today" onPress={() => setDay(TODAY)} style={styles.back}><Icon name="chevron-left" box={size.iconSmall} /><Txt role="bodyStrong" maxFontSizeMultiplier={1.3}>Today</Txt></Tap></Arrive>}</>}>
    <View style={styles.first}>
      <View style={styles.head}><View style={styles.headWords}><Txt role="meta" tone={live || log ? 'action' : 'soft'}>{above}</Txt><Txt role="pageTitle" accessibilityRole="header">{title}</Txt><Txt role="meta" tone="soft" digits>{facts}</Txt></View>{main}</View>
      {hold && !log ? <Note kind="care" icon="shield-check" title="Check with a doctor first">One of your answers means it’s safest to ask before you start. Your plan waits for you.</Note> : null}
      {doing.length ? <Lit testID="moves" rows={doing} at={Math.min(at, doing.length - 1)} onPick={(i) => { setStill(true); pick(i); }} /> : null}
      {w && !w.done && !live && !hold ? <View style={styles.links}>{w.minutes > SHORT || short ? <Button small kind="quiet" icon="timer" testID="shorter" label={short ? 'Back to full length' : `Only ${SHORT} minutes?`} onPress={() => change(short ? `${w.name} is full length again.` : `${w.name} is now ${SHORT} minutes.`, (f) => setMode(f, w.id, short ? 'plan' : 'short'))} /> : null}<Button small kind="quiet" icon="pencil" testID="change-it" label="Change it" onPress={() => go('day', { id: w.id })} /></View> : null}
      {missed ? <Tap testID="missed" label={`${missed.name} from ${longDay(missed.date)} is still open. Do it today`} onPress={() => bring(missed)} style={styles.missed}><Txt style={styles.grow}><Txt role="bodyStrong">{missed.name}</Txt>{` from ${longDay(missed.date)} is still open.`}</Txt><Txt role="bodyStrong" tone="action">Do it today</Txt></Tap> : null}
    </View>
    {!today ? null : <>{shows(s.prefs, 'body-week') ? <View onLayout={onLayout}><Week /></View> : null}{shows(s.prefs, 'group') ? <Group /> : null}{shows(s.prefs, 'short-session') && !live ? <Short /> : null}{log && next ? <Coming w={next} onOpen={() => setDay(next.date)} /> : null}</>}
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
/** One session for when there are only a few minutes. */
function Short() {
  const { s, go } = useForm(), { start } = useWorkout(), styles = useStyles(), one = useMemo(() => shortFor(s, { ...keepOf(s), minutes: 5 }) ?? shortFor(s, keepOf(s)), [s]); if (!one || s.profile.onHold) return null;
  return <Part testID="short" title={`${one.minutes === 5 ? 'Five' : one.minutes === 3 ? 'Three' : 'Two'} minutes is enough`} end={<Button small kind="plain" label="More" spoken="More short sessions" testID="more-short" onPress={() => go('snacks')} />}>
    <View style={styles.short}><View style={styles.shortWords}><Txt role="bodyStrong">{one.name}</Txt><View style={styles.shortPics}>{one.moves.slice(0, 4).map((m) => <Round key={m.key} id={m.id} small playing={false} />)}</View></View><Button small kind="quiet" testID="short-start" icon="play" label="Start" spoken={`Start ${one.name}`} onPress={() => start(one)} /></View></Part>;
}
function Coming({ w, onOpen }: { w: Workout; onOpen: () => void }) {
  const styles = useStyles();
  return <Part testID="coming" title="Next"><Tap testID="next" label={`${w.name}, ${dayTitle(w.date)}`} onPress={onOpen} style={styles.missed}><View style={styles.grow}><Txt role="bodyStrong">{w.name}</Txt><Txt role="meta" tone="soft">{`${dayTitle(w.date)}, ${shortDate(w.date)}`}</Txt></View><Icon name="chevron-right" tone="soft" box={size.iconSmall} /></Tap></Part>;
}
const useStyles = makeStyles(({ c, roomy }) => ({
  grow: { flex: 1, minWidth: 0 }, start: { alignSelf: 'flex-start' }, days: { position: 'absolute', left: space.s12, right: space.s12, top: SAFE.top - space.s4 }, you: { position: 'absolute', right: space.s12, top: SAFE.top + k.dayHigh + space.s16 }, backSpot: { position: 'absolute', left: space.s12, top: SAFE.top + k.dayHigh + space.s16 }, back: { ...sizes.pill, backgroundColor: c.panel, flexDirection: 'row', alignItems: 'center', gap: space.s4, paddingLeft: space.s8, paddingRight: space.s16 },
  first: { gap: space.s12 }, head: { flexDirection: roomy ? 'column' : 'row', alignItems: roomy ? 'stretch' : 'center', gap: space.s12 }, headWords: roomy ? {} : { flex: 1, minWidth: 0 }, go: { ...sizes.go, paddingHorizontal: space.s24 }, links: { flexDirection: 'row', flexWrap: 'wrap', gap: space.s8 }, missed: { flexDirection: roomy ? 'column' : 'row', alignItems: roomy ? 'flex-start' : 'center', gap: space.s12, minHeight: size.button },
  count: { flexDirection: 'row', alignItems: 'baseline', gap: space.s8 }, short: { flexDirection: roomy ? 'column' : 'row', alignItems: roomy ? 'flex-start' : 'center', gap: space.s12 }, shortPics: { flexDirection: 'row', gap: space.s4, marginLeft: -space.s4 }, shortWords: { flexShrink: 1, flexGrow: 1 },
}));
