// Telling a group about a workout: a past one, or sets logged right there. What they will see is the log itself.
import { useState } from 'react';
import { View } from 'react-native';
import { groupName, myGroups, peopleStart, YOU, type Message, type PeopleKept, type Shared } from '../../whole/areas/people/groups';
import { mayChoose } from '../../whole/core/care';
import { shortDate, TODAY } from '../../whole/core/dates';
import { lastTime, logDone, nameOf, perSide, plannedFrom, plural } from '../../whole/core/facts';
import { useForm } from '../../whole/core/store';
import type { DoneMove, Params, SetGoal } from '../../whole/core/types';
import { Button, Buttons, IconButton, Txt } from '../../whole/kit';
import { makeStyles, space } from '../../whole/look';
import { movements, searchMovements } from '../../movements/data/movements';
import { Cast, Choice, Choices, Doors, Flip, Say } from './bits';
import { Board, Part } from './Board';
import { useWalk } from './Now';
import { SetDials } from './parts';
import { sayOn } from './Past';
import { ToldLog, usePeople } from './People';
import { turnTo } from './tokens';

const STAND = { id: 'calf-raise', pose: 'stands' as const, face: turnTo.front };
const told = (kept: PeopleKept, to: readonly string[], log: Shared, text: string): Message[] => [...kept.sent, ...to.map((group, i): Message => ({ id: `you-${kept.sent.length + i + 1}`, group, from: YOU, day: TODAY, time: 'Now', text, log }))];

export function Share({ p }: { p: Params }) {
  const { s, back, go } = useForm(), [kept, keep] = usePeople(), inside = myGroups(kept), past = s.sessions.slice(0, 4), [id, setId] = useState(s.sessions.find((x) => x.id === p.id)?.id ?? past[0]?.id), [to, setTo] = useState<string[]>(p.group ? [p.group] : inside.slice(0, 1).map((g) => g.id)), [note, setNote] = useState(''), [weights, setWeights] = useState(true), x = s.sessions.find((y) => y.id === id), { at, pick, walk } = useWalk(x?.moves.length ?? 0), names = to.length === 1 ? groupName(to[0], kept) : plural(to.length, 'group');
  if (!x || !inside.length) return <Board testID="share-sheet" title={x ? 'No group yet' : 'Nothing to share yet'} line={x ? 'A workout can go to a group you are in.' : 'After your first workout you can send it to a group from here.'} scene={{ ...STAND, title: 'Share a workout' }} foot={<Button label={x ? 'Start or join a group' : 'Go back'} onPress={() => (x ? go('find-group') : back())} />} />;
  const log: Shared = { name: x.name, date: x.date, noWeights: weights ? undefined : true, moves: weights ? x.moves : x.moves.map((m) => ({ ...m, sets: m.sets.map((y) => ({ ...y, load: null })) })) };
  return <Board testID="share-sheet" start="half" title={to.length ? `Share with ${names}` : 'Who gets it?'} scene={{ id: x.moves[at].id, title: nameOf(x.moves[at].id), line: sayOn(x.date) }} acts={{ walk }} foot={<Button testID="share-send" icon="share" label={to.length ? 'Send it' : 'Choose a group'} spoken={to.length ? `Send it to ${names}` : undefined} disabled={!to.length} onPress={() => { back(); keep({ sent: told(kept, to, log, note.trim()) }, `Shared with ${names}.`); }} />}>
    {inside.length > 1 ? <Choices label="Groups">{inside.map((g) => <Choice many key={g.id} testID={`to-${g.id}`} title={g.name} sub={plural(g.friends.length, 'person', 'people')} on={to.includes(g.id)} onPress={() => setTo(to.includes(g.id) ? to.filter((y) => y !== g.id) : [...to, g.id])} />)}</Choices> : null}
    <Part title="This is all they see"><ToldLog log={log} /></Part>
    <Flip testID="share-weights" title="Show the weights" sub={weights ? undefined : 'They see sets and reps only'} on={weights} onChange={setWeights} />
    <Say label="Say something with it, if you like" testID="share-note" value={note} onChange={setNote} multiline sample="Felt good today" />
    {p.id ? null : <Part title="Another workout"><Choices label="Workouts">{past.map((y) => <Choice key={y.id} testID={`past-${y.id}`} title={sayOn(y.date)} sub={y.name} on={y.id === id} onPress={() => { pick(0); setId(y.id); }} />)}</Choices></Part>}
  </Board>;
}
/** What can go into a chat besides words. */
export function ChatAdd({ p }: { p: Params }) {
  const { s, go } = useForm(), last = s.sessions[0];
  return <Board testID="chat-add-sheet" start="half" title="Add a workout" scene={last ? { id: last.moves[0].id, title: nameOf(last.moves[0].id), line: sayOn(last.date) } : { ...STAND, title: 'Your first workout' }}>
    <Doors list={[{ id: 'add-share', title: 'One you did', sub: last ? `Like ${last.name}, ${shortDate(last.date)}` : 'After your first workout', onPress: () => go('share', { group: p.group }) }, { id: 'add-log', title: 'Log sets now', sub: 'Saved to your history, and told to the group', onPress: () => go('chat-log', { group: p.group }) }]} /></Board>;
}
/** Sets logged straight into a chat. They start from the last time, so most people only tap Save. */
export function ChatLog({ p }: { p: Params }) {
  const { s, back, mine, change, go } = useForm(), styles = useStyles(), [kept] = mine('people', peopleStart), name = groupName(p.group, kept), [move, setMove] = useState<string | null>(null), [sets, setSets] = useState<SetGoal[]>([]), [query, setQuery] = useState('');
  const recent = [...new Set([...s.favorites, ...s.sessions.slice(0, 6).flatMap((x) => x.moves.map((m) => m.id))])].filter((id) => mayChoose(s, id)).slice(0, 8), list = query.trim() ? searchMovements(movements, { query }).map((m) => m.id).filter((id) => mayChoose(s, id)).slice(0, 12) : recent.length ? recent : ['sit-to-stand', 'wall-push-up', 'bodyweight-squat'].filter((id) => mayChoose(s, id)), [on, setOn] = useState(list[0]), shown = list.includes(on) ? on : list[0];
  if (s.profile.onHold) return <Board testID="chat-log-sheet" title="See a doctor first" line="You can still write to the group. Logging opens again once a doctor says yes." scene={{ ...STAND, title: 'Your plan is waiting' }} foot={<Button kind="quiet" label="What to do" onPress={() => go('safety')} />} />;
  const choose = (id: string) => { const loaded = plannedFrom(id).find; setSets((lastTime(s, id)?.sets ?? plannedFrom(id).sets).map((x) => ({ ...x, load: x.load ?? (loaded ? 5 : null) }))); setMove(id); };
  if (!move) return <Board testID="chat-log-sheet" start="half" title="What did you do?" scene={shown ? { id: shown, title: nameOf(shown) } : { ...STAND, title: 'Nothing by that name' }} foot={<Button testID="log-this" disabled={!shown} label={shown ? 'This one' : 'Pick one'} spoken={shown ? nameOf(shown) : undefined} onPress={() => shown && choose(shown)} />}>
    <Say hideLabel label="Search movements" placeholder="Search movements" testID="log-search" value={query} onChange={setQuery} sample="row" />{list.length ? <Cast testID="log" label="Movements" ids={list} at={shown} onPick={setOn} /> : <Txt tone="soft">No movement by that name. Try a part of the body, like legs or back.</Txt>}</Board>;
  const then = lastTime(s, move), save = () => { const moves: DoneMove[] = [{ id: move, sets }]; back(); change(`Saved, and told to ${name}.`, (f) => { const logged = logDone(f, nameOf(move), moves, Math.max(2, sets.length * 2)); return { ...logged, areas: { ...logged.areas, people: { ...kept, sent: told(kept, [p.group], { name: nameOf(move), date: TODAY, moves }, '') } } }; }); };
  return <Board testID="chat-log-sheet" start="half" title={nameOf(move)} line={[then ? `Starts from ${sayOn(then.date)}` : '', perSide(move) ? 'Each side' : ''].filter(Boolean).join('. ') || undefined} aside={<Button small kind="plain" testID="log-other" label="Change" onPress={() => setMove(null)} />} scene={{ id: move, title: plural(sets.length, 'set'), line: `For you and ${name}` }} foot={<Button testID="log-save" label="Save and send" onPress={save} />}>
    {sets.map((x, i) => <View key={i} style={styles.set}><View style={styles.head}><Txt role="bodyStrong">{`Set ${i + 1}`}</Txt>{sets.length > 1 ? <IconButton bare icon="x" tone="soft" testID={`log-drop-${i}`} label={`Take out set ${i + 1}`} onPress={() => setSets(sets.filter((_, n) => n !== i))} /> : null}</View><SetDials testID={`log-${i}-`} id={move} set={x} onChange={(next) => setSets(sets.map((y, n) => (n === i ? next : y)))} /></View>)}
    <Buttons><Button fill small kind="quiet" icon="plus" testID="log-more" label="One more set" disabled={sets.length >= 8} onPress={() => setSets([...sets, { ...sets.at(-1)! }])} /></Buttons>
  </Board>;
}
const useStyles = makeStyles(() => ({ set: { gap: space.s4 }, head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' } }));
