// Today, one step at a time: what it is, how long it takes, and Start. Two plain ways out sit under it.
import type { ReactNode } from 'react';
import { View } from 'react-native';
import { longDay, shortDate, TODAY } from '../../core/dates';
import { addDays } from '../../core/dates';
import { nameOf, nextWorkout, plural, todays } from '../../core/facts';
import { fits } from '../../core/care';
import { useWorkout } from '../../core/live';
import { useForm } from '../../core/store';
import type { Params } from '../../core/types';
import { Button, Note, Page, Row, Rows, SheetBody, Txt } from '../../kit';
import { makeStyles, size, space, useLook } from '../../look';
import { Person, Pic } from '../../person';
import { useSpot } from '../../place';
import { canGo, canShorten, capital, dayWord, leaveOut, loggedOn, modeOf, onDay, place, sayShifts, setMode, SHORT, shiftsFor, waiting, weekDone } from '../today/changes';
import { Listen } from './parts';
import { amountOf, sayWorkout } from './say';
import { sizes } from './tokens';
import { useState } from 'react';

const EASY = ['standing-march', 'hip-hinge', 'wall-push-up', 'hammer-curl'];

export function Today() {
  const { s, go } = useForm(), { start } = useWorkout(), styles = useStyles(), { top } = useSpot(), { roomy } = useLook();
  const { live, profile: { name, onHold } } = s, w = todays(s), log = loggedOn(s, TODAY), next = nextWorkout(s), week = weekDone(s), late = waiting(s), at = live?.moves[live.at], first = !s.sessions.length, done = !live && !!log && (!w || !!w.done);
  const then = next ? `Next is ${next.name.toLowerCase()}, ${onDay(next.date)}.` : 'Nothing else is planned yet.';
  let id = EASY.find((x) => fits(s, x)) ?? EASY[0], title: string, words: string, main: ReactNode = null, lines: string[];
  if (live) {
    id = at?.id ?? live.moves[0].id; title = live.name; words = at ? `You’re on ${nameOf(at.id).toLowerCase()}, set ${live.set + 1} of ${at.sets.length}.` : 'Every set is done.'; lines = ['Your workout is still open.', words, 'Tap Keep going to go back to it.'];
    main = <Button testID="start" icon="play" label="Keep going" onPress={() => start()} />;
  } else if (done && log) {
    id = log.moves[0]?.id ?? id; title = `Well done${name ? `, ${name}` : ''}`; words = `Today’s workout is done. ${then}`; lines = [`${title}.`, words];
    main = <Button testID="open-log" kind="quiet" style={styles.light} label="See what you did" onPress={() => go('session', { id: log.id })} />;
  } else if (w && !w.done) {
    id = w.moves[0]?.id ?? id; title = w.name; words = `About ${w.minutes} minutes. ${plural(w.moves.length, 'exercise')}.`; lines = sayWorkout(w.name, w.minutes, w.moves.length);
    main = onHold ? null : <Button testID="start" icon="play" label="Start" spoken={`Start ${w.name}, ${w.minutes} minutes`} onPress={() => start(w)} />;
  } else {
    title = next ? 'Rest day' : 'Nothing planned yet'; words = next ? then : 'Pick a workout and the day you’d like to do it.'; lines = [`${title}.`, words];
    main = onHold ? null : next ? <Button testID="easy" kind="quiet" style={styles.light} label="Do something short" onPress={() => go('snacks')} /> : <Button testID="plan-one" icon="plus" label="Choose a workout" onPress={() => go('add-workout', { date: TODAY })} />;
  }
  const open = !!w && !w.done && !live;
  return <Page testID="today" title="Today" top={<View style={[styles.stage, { paddingTop: top }]}>
    <View style={styles.line}><Txt role="bodyStrong" style={styles.grow}>{roomy ? longDay(TODAY) : `${longDay(TODAY)}, ${shortDate(TODAY)}`}</Txt><Listen lines={lines} onStage /></View>
    {roomy ? null : <View style={styles.person}><Person id={id} /></View>}
    <View style={styles.words}>{first && open ? <Txt role="bodyStrong" tone="action">{`Your first workout${name ? `, ${name}` : ''}`}</Txt> : null}<Txt role="pageTitle" accessibilityRole="header">{title}</Txt><Txt role="button">{words}</Txt></View>
    {onHold ? <Note kind="care" icon="shield-check" title="See a doctor first">{`One of your health answers means it’s safest to ask before you start.${w ? ' You can look at your exercises until then.' : ''}`}</Note> : null}
    {main}
  </View>}>
    {open && w ? <Rows>
      <Row icon="list" testID="steps-list" title="See the exercises" onPress={() => go('steps-list')} />
      {onHold ? null : <Row icon="calendar-days" testID="steps-later" title="Not today" onPress={() => go('steps-later')} />}
    </Rows> : null}
    {late && !live && !onHold ? <Rows><Row left={<Pic id={late.moves[0]?.id ?? id} playing={false} />} testID="waiting" title={`${late.name}, from ${dayWord(late.date)}`} sub="Still here if you want it" onPress={() => go('steps-later', { id: late.id })} /></Rows> : null}
    {week.of ? <Txt tone="soft" style={styles.middle}>{week.done === week.of ? 'You’ve done every workout this week.' : `${week.done} of ${plural(week.of, 'workout')} done this week.`}</Txt> : null}
  </Page>;
}

/** Today's exercises, in the order they come. */
export function TodayList() {
  const { s, go } = useForm(), w = todays(s); if (!w) return null;
  return <SheetBody testID="steps-list-sheet"><Rows>{w.moves.map((m) => <Row key={m.key} testID={`list-${m.id}`} left={<Pic id={m.id} />} title={nameOf(m.id)} sub={`${plural(m.sets.length, 'set')}. ${amountOf(m.sets[0], m.id)}`} onPress={() => go('movement', { id: m.id })} />)}</Rows></SheetBody>;
}

/** Not today, or a workout still waiting: shorter, another day, or let it go. Choosing and agreeing are two steps. */
type Way = 'short' | 'today' | 'skip' | `day-${string}`;
export function Later({ p }: { p: Params }) {
  const { s, go, back, change } = useForm(), w = s.workouts.find((x) => x.id === p.id) ?? todays(s), [way, setWay] = useState<Way | null>(null); if (!w) return null;
  const missed = w.date < TODAY, short = !missed && canShorten(w) && modeOf(s, w.id) !== 'short';
  const free = Array.from({ length: 10 }, (_, i) => addDays(TODAY, i + (missed ? 0 : 1))).filter((d) => canGo(s, w.id, d) && !s.workouts.some((x) => x.date === d)).slice(0, 3);
  const act = () => {
    if (!way) return; back();
    if (way === 'short') change(`Today is now ${SHORT} minutes.`, (f) => setMode(f, w.id, 'short')); else if (way === 'skip') change(`${w.name} is out of this week.`, (f) => leaveOut(f, w.id));
    else { const shifts = shiftsFor(s, w.id, way.slice(4)); change(sayShifts(shifts), (f) => place(f, shifts)); }
  };
  const pick = (id: Way, title: string, sub?: string) => <Row key={id} role="radio" testID={`later-${id}`} title={title} sub={sub} chosen={way === id} onPress={() => setWay(id)} />;
  return <SheetBody testID="steps-later-sheet" footer={<Button testID="later-do" label={!way ? 'Pick one' : way === 'short' ? 'Make it shorter' : way === 'skip' ? 'Skip it' : `Move it to ${dayWord(way.slice(4))}`} disabled={!way} onPress={act} />}>
    <Txt role="button">{missed ? `When would you like to do ${w.name.toLowerCase()}?` : 'What would suit you better?'}</Txt>
    <Rows>{[...(short ? [pick('short', 'A shorter one today', `${SHORT} minutes, 3 exercises`)] : []), ...free.map((d) => pick(`day-${d}`, `${capital(dayWord(d))}`, 'This day is free')), pick('skip', 'Skip it this week', 'That’s fine. Nothing to make up')]}</Rows>
    {missed ? null : <Rows><Row icon="heart" testID="later-unwell" title="I don’t feel well" onPress={() => go('unwell')} /></Rows>}
  </SheetBody>;
}
const useStyles = makeStyles(({ c, short }) => ({
  stage: { backgroundColor: c.stage, paddingHorizontal: size.gutter, paddingBottom: space.s20, borderBottomLeftRadius: size.radius, borderBottomRightRadius: size.radius, gap: space.s16 }, line: { flexDirection: 'row', alignItems: 'center', gap: space.s12, minHeight: size.target },
  grow: { flex: 1, minWidth: 0 }, person: { ...(short ? sizes.personShort : sizes.person), marginVertical: -space.s8 }, words: { gap: space.s4 }, light: { backgroundColor: c.panel }, middle: { textAlign: 'center' },
}));
