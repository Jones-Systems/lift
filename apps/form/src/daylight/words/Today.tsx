// Today is one sentence. It states a plan, and any of its marked words can be changed. What follows from it is listed under it, then Start.
import { useMemo, type ReactNode } from 'react';
import { View } from 'react-native';
import { whyNot } from '../../whole/core/care';
import { longDay, shortDate, TODAY } from '../../whole/core/dates';
import { countSets, nameOf, nextWorkout, plural, sayMove, setsDone, todays } from '../../whole/core/facts';
import { useWorkout } from '../../whole/core/live';
import { useForm } from '../../whole/core/store';
import type { DoneMove, PlannedMove } from '../../whole/core/types';
import { Arrive, Button, SetLines, Tap, Txt } from '../../whole/kit';
import { makeStyles, space, useLook } from '../../whole/look';
import { Pic } from '../../whole/person';
import { groups, peopleStart, type Friend } from '../../whole/areas/people/groups';
import { BodyPair } from '../../whole/areas/snacks/Figure';
import { NUMBER, places, shortFor } from '../../whole/areas/snacks/sessions';
import { keepOf } from '../../whole/areas/snacks/keep';
import { lowName, roomFor, weekParts } from '../../whole/areas/snacks/week';
import { wash } from '../shared/tokens';
import { gearOf, misfits, onDay, sayGear, suit } from './facts';
import { Cap, Lines, Page, Part, useReturn } from './page';
import { capital, low, numberWord, sayList, Sentence, type Bit } from './say';
import { k } from './tokens';

export function Today() {
  const { s, go, change } = useForm(), { start } = useWorkout(), toSet = useReturn(), w = todays(s), next = nextWorkout(s), { live } = s, done = w?.done ? s.sessions.find((x) => x.id === w.done) : undefined, title = `${longDay(TODAY)}, ${shortDate(TODAY)}`;
  const word = (id: string, text: string, p: Record<string, string>): Bit => ({ id, text, onPress: () => go('word', { kind: id, ...p }) });
  const coming = next ? <MoveLines moves={next.moves} onPress={(id) => go('movement', { id })} /> : null;
  let bits: Bit[], action: ReactNode = null, list: ReactNode = coming;
  if (live) {
    const m = live.moves[live.at], n = setsDone(live); action = <Button icon="play" testID="live-strip" label={m ? 'Back to your set' : 'Finish'} onPress={toSet} />;
    bits = m ? ['You are on', { id: 'now', text: low(nameOf(m.id)), hint: 'Back to your set', onPress: toSet }, `, set ${live.set + 1} of ${m.sets.length}. ${n ? `${capital(numberWord(n))} ${n === 1 ? 'set' : 'sets'} done.` : ''}`] : ['Every set is done.']; list = <MoveLines moves={live.moves} at={live.at} onPress={(id) => go('movement', { id })} />;
  } else if (s.profile.onHold) { bits = ['Talk to a doctor or physical therapist before you train.']; action = <Button label="When to get help" testID="get-help" onPress={() => go('get-help')} />; list = <Txt tone="soft">You told Form something that needs a closer look first. Your plan is saved and waits for you.</Txt>; }
  else if (done) { bits = [`${w!.name} is done:`, { id: 'session', text: `${plural(countSets(done.moves), 'set')}`, hint: 'Shows what you did', onPress: () => go('session', { id: done.id }) }, `in ${plural(done.minutes, 'minute')}.`]; action = <Button kind="quiet" label="See what you did" testID="see-done" onPress={() => go('session', { id: done.id })} />; list = <DoneLines moves={done.moves} />; }
  else if (w) {
    const off = misfits(s, w).length;
    bits = off ? ['Today is', word('kind', w.name, { id: w.id }), `. ${sayMisfits(off)}`] : ['Today is', word('kind', w.name, { id: w.id }), ',', word('minutes', `${w.minutes} minutes`, { id: w.id }), ',', word('moves', `${numberWord(w.moves.length)} movement${w.moves.length === 1 ? '' : 's'}`, { id: w.id }), ', with', word('gear', sayGear(gearOf(w)), { id: w.id }), '.'];
    action = off ? <Button label={off === 1 ? 'Swap it for me' : 'Swap them for me'} testID="suit" onPress={() => change('Your plan suits you now.', suit)} /> : <Button icon="play" label="Start" testID="start" onPress={() => start(w)} />; list = <MoveLines moves={w.moves} onPress={(id) => go('movement', { id })} />;
  } else if (next) bits = ['Today is', word('kind', 'a rest day', {}), `. ${next.name} is next,`, { id: 'when', text: onDay(next.date, shortDate), onPress: () => go('word', { kind: 'when', id: next.id }) }, '.'];
  else bits = ['Nothing is planned yet. I train', { id: 'days', text: 'on these days', onPress: () => go('word', { kind: 'days' }) }, '.'];
  return <Page testID="today" title={title} action={action}>
    <Sentence bits={bits} testID="today-sentence" />{list}
    {live || s.profile.onHold ? null : done && next ? <Part><Sentence role="sectionTitle" bits={[`Next is ${next.name},`, { id: 'when', text: onDay(next.date, shortDate), onPress: () => go('word', { kind: 'when', id: next.id }) }, '.']} /></Part> : null}
    <Crew />{live || s.profile.onHold ? null : <ShortOne />}<Body />
  </Page>;
}
/** Said before anything starts: some of this does not suit someone who told Form what is hard or sore. */
export const sayMisfits = (n: number) => `${capital(numberWord(n))} of these ${n === 1 ? 'doesn’t' : 'don’t'} suit you right now.`;
/** The workout as lines: the movement itself, its name, and every number that matters. */
function MoveLines({ moves, at, onPress }: { moves: readonly PlannedMove[]; /** Where someone is now. */ at?: number; onPress: (id: string) => void }) {
  const { s } = useForm(), styles = useStyles(), { roomy } = useLook();
  return <Lines label="Movements">{moves.map((m, i) => <Arrive key={m.key} rise={8 + i * 6}><Tap testID={`line-${m.id}`} label={`${nameOf(m.id)}. ${sayMove(m, s.profile.units)}`} hint="Shows how it is done" onPress={() => onPress(m.id)} down={styles.down} style={[styles.line, at !== undefined && i < at && k.dim]}>
    <Pic id={m.id} box={roomy ? k.mini : k.pic} plain /><View style={styles.grow}><Txt role="bodyStrong" tone={i === at ? 'action' : 'ink'}>{nameOf(m.id)}</Txt><Txt role="meta" tone={at === undefined && whyNot(s, m.id) ? 'care' : 'soft'} digits>{(at === undefined && whyNot(s, m.id)) || sayMove(m, s.profile.units)}</Txt></View></Tap></Arrive>)}</Lines>;
}
function DoneLines({ moves }: { moves: readonly DoneMove[] }) {
  const styles = useStyles(); return <Lines label="What you did">{moves.map((m, i) => <View key={i} style={[styles.line, styles.top]}><Pic id={m.id} box={k.pic} plain playing={false} /><View style={styles.grow}><Txt role="bodyStrong">{nameOf(m.id)}</Txt><SetLines tight id={m.id} sets={m.sets} /></View></View>)}</Lines>;
}
/** Who is training, in a sentence. A tap on a name sends a cheer. */
function Crew() {
  const { s, mine, go } = useForm(), styles = useStyles(), [kept, keep] = mine('people', peopleStart), friends = groups.filter((g) => !kept.left.includes(g.id)).flatMap((g) => g.friends), doing = friends.filter((f) => f.today === 'doing'), done = friends.filter((f) => f.today === 'done'), on = [...doing, ...done]; if (!friends.length) return null;
  const name = (f: Friend): Bit => { const sent = kept.cheers.includes(f.id); return { id: `cheer-${f.id}`, text: f.name, icon: sent ? 'check' : 'heart', spoken: sent ? `${f.name}, cheer sent` : f.name, hint: sent ? '' : 'Sends a cheer', onPress: () => { if (!sent) keep({ cheers: [...kept.cheers, f.id] }, `You cheered ${f.name} on.`); } }; };
  const group = (list: Friend[], end: string): Bit[] => list.flatMap((f, i) => [...(i ? [i === list.length - 1 ? 'and' : ','] : []), name(f), ...(i === list.length - 1 ? [`${list.length > 1 ? 'have' : 'has'} ${end}.`] : [])]);
  return <Part testID="crew"><Tap label={`Open ${groups[0].name}`} testID="open-crew" onPress={() => go('group', { id: groups[0].id })} style={styles.faces}>{[...on, ...friends.filter((f) => !on.includes(f))].map((f, i) => <View key={f.id} style={[styles.face, i > 0 && styles.lap, f.today === 'doing' && styles.faceOn, f.today === 'done' && styles.faceDone]}><Cap max={1.2}><Txt role="bodyStrong">{f.name[0]}</Txt></Cap></View>)}</Tap>
    {on.length ? <Sentence role="sectionTitle" bits={[...group(doing, 'started'), ...group(done, 'finished for today')]} /> : <Sentence role="sectionTitle" bits={[`${sayList(friends.slice(0, 2).map((f) => f.name))} haven’t trained yet today. You could be first.`]} />}
    {s.live ? null : <Txt tone="soft">Tap a name to cheer.</Txt>}</Part>;
}
/** Too little time is fine too. */
function ShortOne() {
  const { s, go } = useForm(), { start } = useWorkout(), styles = useStyles(), now = keepOf(s), next = shortFor(s, now), word = (id: string, text: string): Bit => ({ id: `short-${id}`, text, onPress: () => go('word', { kind: 'short', part: id }) });
  return <Part testID="short-one"><Sentence role="sectionTitle" bits={['A little more, or instead:', word('minutes', `${NUMBER[now.minutes].toLowerCase()} minutes`), word('where', places[now.where].at), '.']} />
    {next ? <View style={styles.short}><View style={styles.pics}>{next.moves.map((m) => <View key={m.key} style={styles.pic}><Pic id={m.id} box={k.pic + space.s8} plain /><Txt role="caption" tone="soft" style={styles.center}>{nameOf(m.id)}</Txt></View>)}</View><Button small kind="quiet" icon="play" testID="short-start" label="Start the short one" onPress={() => start(next)} style={styles.left} /></View> : <Txt tone="soft">Nothing here suits you today. Try another place.</Txt>}</Part>;
}
function Body() {
  const { s, go } = useForm(), styles = useStyles(), parts = useMemo(() => weekParts(s), [s]), most = [...parts].sort((a, b) => b.done - a.done)[0], room = roomFor(s, parts)[0], open = () => go('week-body');
  return <Part testID="body-line"><Sentence role="sectionTitle" bits={[most?.done ? `This week your ${lowName(most.id)} got the most work, ${plural(most.done, 'set')}.${room ? ` Your ${lowName(room.id)} ${/s$/.test(lowName(room.id)) ? 'have' : 'has'} room for more.` : ''}` : 'This week is still open for your whole body.']} />
    <BodyPair parts={parts} chosen={null} onPick={open} /><Button small kind="quiet" label="See each part" testID="open-body" onPress={open} style={styles.left} /></Part>;
}
const useStyles = makeStyles(({ c, short, roomy }) => ({
  grow: { flex: 1, minWidth: 0 }, line: { flexDirection: 'row', alignItems: 'center', gap: space.s12, minHeight: short ? k.rowTight : k.row - space.s4, paddingVertical: space.s4, borderBottomWidth: k.hair, borderBottomColor: wash.leaf }, top: { alignItems: 'flex-start', paddingVertical: space.s12 }, down: { backgroundColor: wash.leafPale },
  faces: { flexDirection: 'row', alignSelf: 'flex-start' }, face: { ...k.face, alignItems: 'center', justifyContent: 'center', backgroundColor: wash.sand, borderWidth: k.faceEdge, borderColor: c.page }, lap: { marginLeft: k.faceLap }, faceOn: { backgroundColor: wash.glow }, faceDone: { backgroundColor: c.chosen },
  short: { gap: space.s16 }, pics: { flexDirection: 'row', flexWrap: roomy ? 'wrap' : 'nowrap', gap: space.s16 }, pic: { alignItems: 'center', flexShrink: 1, maxWidth: k.picBig }, center: { textAlign: 'center' as const }, left: { alignSelf: 'flex-start' },
}));
