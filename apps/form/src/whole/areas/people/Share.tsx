// Telling a group about a workout: one from the past, or sets logged right there.
import { useState } from 'react';
import { View } from 'react-native';
import { movementById, searchMovements, movements } from '../../../movements/data/movements';
import { mayChoose } from '../../core/care';
import { longDay, TODAY } from '../../core/dates';
import { countSets, lastTime, logDone, nameOf, perSide, plural, plannedFrom, sayLoad } from '../../core/facts';
import { useForm } from '../../core/store';
import type { DoneMove, Params, SetGoal } from '../../core/types';
import { Button, Chip, Chips, Empty, Field, IconButton, Note, Row, Rows, SheetBody, Stack, Stepper, Toggle, Txt } from '../../kit';
import { makeStyles, space } from '../../look';
import { Pic } from '../../person';
import { groupName, myGroups, peopleStart, YOU, type Message, type PeopleKept, type Shared } from './groups';
import { LogCard } from './LogCard';

const told = (kept: PeopleKept, to: readonly string[], log: Shared, text: string): Message[] => [...kept.sent, ...to.map((group, i): Message => ({ id: `you-${kept.sent.length + i}`, group, from: YOU, day: TODAY, time: 'Now', text, log }))];
const sayGroups = (kept: PeopleKept, to: readonly string[]) => (to.length === 1 ? groupName(to[0], kept) : plural(to.length, 'group'));

/** A past workout, to one group or several. */
export function Share({ p }: { p: Params }) {
  const { s, back, go, mine } = useForm(), [kept, keep] = mine('people', peopleStart), inside = myGroups(kept), past = s.sessions.slice(0, 4), [id, setId] = useState(s.sessions.find((x) => x.id === p.id)?.id ?? past[0]?.id), [to, setTo] = useState<string[]>(p.group ? [p.group] : inside.slice(0, 1).map((g) => g.id)), [note, setNote] = useState(''), [weights, setWeights] = useState(true);
  const x = s.sessions.find((y) => y.id === id); if (!x) return <SheetBody testID="share-sheet"><Empty title="Nothing to share yet">After your first workout you can send it to a group from here.</Empty></SheetBody>;
  if (!inside.length) return <SheetBody testID="share-sheet"><Empty title="No group yet" action="Start or join a group" onAction={() => go('find-group')}>A workout can go to a group you are in.</Empty></SheetBody>;
  const log: Shared = { name: x.name, date: x.date, noWeights: weights ? undefined : true, moves: weights ? x.moves : x.moves.map((m) => ({ ...m, sets: m.sets.map((y) => ({ ...y, load: null })) })) };
  return <SheetBody testID="share-sheet" footer={<Button label={to.length ? `Send to ${sayGroups(kept, to)}` : 'Choose a group'} testID="share-send" disabled={!to.length} onPress={() => { back(); keep({ sent: told(kept, to, log, note.trim()) }, `Shared with ${sayGroups(kept, to)}.`); }} />}>
    <Stack gap="s8"><Txt role="bodyStrong">Who gets it?</Txt><Chips label="Groups">{inside.map((g) => <Chip key={g.id} role="checkbox" icon={to.includes(g.id) ? 'check' : undefined} testID={`to-${g.id}`} label={g.name} on={to.includes(g.id)} onPress={() => setTo(to.includes(g.id) ? to.filter((y) => y !== g.id) : [...to, g.id])} />)}</Chips></Stack>
    {p.id ? null : <Stack gap="s8"><Txt role="bodyStrong">Which workout?</Txt><Chips label="Workouts">{past.map((y) => <Chip key={y.id} role="radio" testID={`past-${y.id}`} label={`${longDay(y.date).slice(0, 3)}, ${y.name}`} on={y.id === id} onPress={() => setId(y.id)} />)}</Chips></Stack>}
    <Field label="Say something with it" placeholder="Only if you like" value={note} onChangeText={setNote} testID="share-note" />
    <Rows><Toggle testID="share-weights" title="Show the weights" sub={weights ? undefined : 'They see sets and reps only'} on={weights} onChange={setWeights} /></Rows>
    <LogCard name={log.name} date={log.date} moves={log.moves} first={2} note="This is all they see." />
  </SheetBody>;
}

/** What can go into a chat besides words. */
export function ChatAdd({ p }: { p: Params }) {
  const { go } = useForm(), last = useForm().s.sessions[0];
  return <SheetBody testID="chat-add-sheet"><Rows><Row icon="square-pen" title="Log sets now" sub="Saved to your history, and told to the group" testID="add-log" onPress={() => go('chat-log', { group: p.group })} /><Row icon="share" title="Share a past workout" sub={last ? `Like ${longDay(last.date)}’s ${last.name.toLowerCase()}` : 'After your first workout'} testID="add-share" onPress={() => go('share', { group: p.group })} /></Rows></SheetBody>;
}
/** Sets logged straight into a chat. They start from the last time, so most people only tap Save. */
export function ChatLog({ p }: { p: Params }) {
  const { s, back, mine, change } = useForm(), styles = useStyles(), [kept] = mine('people', peopleStart), [move, setMove] = useState<string | null>(null), [sets, setSets] = useState<SetGoal[]>([]), [query, setQuery] = useState(''), units = s.profile.units, name = groupName(p.group, kept);
  const recent = [...new Set([...s.favorites, ...s.sessions.slice(0, 6).flatMap((x) => x.moves.map((m) => m.id))])].filter((id) => mayChoose(s, id)).slice(0, 5), list = query.trim() ? searchMovements(movements, { query }).map((m) => m.id) : recent.length ? recent : ['sit-to-stand', 'wall-push-up', 'bodyweight-squat'];
  if (s.profile.onHold) return <SheetBody testID="chat-log-sheet"><Note kind="care" icon="shield-check" title="Your workouts are on hold">You can still write to the group. Logging opens again once a doctor says yes.</Note></SheetBody>;
  const choose = (id: string) => { const loaded = plannedFrom(id).find; setSets((lastTime(s, id)?.sets ?? plannedFrom(id).sets).map((x) => ({ ...x, load: x.load ?? (loaded ? 5 : null) }))); setMove(id); };
  if (!move) return <SheetBody testID="chat-log-sheet"><Field hideLabel label="Search movements" placeholder="Search movements" value={query} onChangeText={setQuery} testID="log-search" />{list.length ? <Rows label="Movements">{list.map((id) => <Row key={id} testID={`log-${id}`} left={<Pic id={id} box={48} />} title={nameOf(id)} sub={movementById[id].loadLabel} onPress={() => choose(id)} />)}</Rows> : <Empty title="No movement by that name">Try a part of the body, like legs or back.</Empty>}</SheetBody>;
  const fix = (i: number, next: Partial<SetGoal>) => setSets(sets.map((x, n) => (n === i ? { ...x, ...next } : x)));
  const save = () => { const moves: DoneMove[] = [{ id: move, sets }]; back(); change(`Saved, and told to ${name}.`, (f) => { const logged = logDone(f, nameOf(move), moves, Math.max(2, sets.length * 2)); return { ...logged, areas: { ...logged.areas, people: { ...kept, sent: told(kept, [p.group], { name: nameOf(move), date: TODAY, moves }, '') } } }; }); };
  return <SheetBody testID="chat-log-sheet" footer={<Button label="Save and send" testID="log-save" onPress={save} />}>
    <View style={styles.picked}><Pic id={move} /><View style={styles.pickedName}><Txt role="bodyStrong">{nameOf(move)}</Txt><Txt role="meta" tone="soft">{`${lastTime(s, move) ? 'Starts from your last time' : 'What did you do?'}${perSide(move) ? '. Each side' : ''}`}</Txt></View><Button small kind="plain" label="Change" onPress={() => setMove(null)} /></View>
    <Stack gap="s20">{sets.map((x, i) => <View key={i} style={styles.set}><View style={styles.setHead}><Txt role="bodyStrong">{`Set ${i + 1}`}</Txt>{sets.length > 1 ? <IconButton bare icon="x" tone="soft" label={`Take out set ${i + 1}`} onPress={() => setSets(sets.filter((_, n) => n !== i))} /> : null}</View>
      <View style={styles.steps}>{x.secs !== undefined ? <Stepper testID={`secs-${i}`} label={`seconds, set ${i + 1}`} value={`${x.secs}`} unit="seconds" onDown={() => fix(i, { secs: Math.max(5, x.secs! - 5) })} onUp={() => fix(i, { secs: x.secs! + 5 })} /> : <Stepper testID={`reps-${i}`} label={`reps, set ${i + 1}`} value={`${x.reps ?? 0}`} unit="reps" onDown={() => fix(i, { reps: Math.max(1, (x.reps ?? 1) - 1) })} onUp={() => fix(i, { reps: (x.reps ?? 0) + 1 })} />}
        {x.load ? <Stepper testID={`load-${i}`} label={`weight, set ${i + 1}`} value={sayLoad(x, move, units).split(' ')[0]} unit={sayLoad(x, move, units).split(' ').slice(1).join(' ')} downOff={x.load <= 5} onDown={() => fix(i, { load: Math.max(5, x.load! - 5) })} onUp={() => fix(i, { load: x.load! + 5 })} /> : null}</View></View>)}</Stack>
    <Button small kind="quiet" icon="plus" label="One more set" testID="log-more" disabled={sets.length >= 8} onPress={() => setSets([...sets, { ...sets.at(-1)! }])} style={styles.start} />
    <Txt role="meta" tone="soft">{`${plural(countSets([{ sets }]), 'set')} go in your history too.`}</Txt>
  </SheetBody>;
}
const useStyles = makeStyles(({ roomy }) => ({ grow: { flex: 1, minWidth: 0 }, start: { alignSelf: 'flex-start' }, picked: { flexDirection: 'row', flexWrap: roomy ? 'wrap' : 'nowrap', alignItems: 'center', gap: space.s12 }, pickedName: roomy ? { flexGrow: 1, flexShrink: 1, flexBasis: '60%' } : { flex: 1, minWidth: 0 }, set: { gap: space.s4 }, setHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }, steps: roomy ? { gap: space.s8 } : { flexDirection: 'row', gap: space.s24 } }));
