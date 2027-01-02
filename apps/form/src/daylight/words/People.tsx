// The people someone trains with. Who has started is the sentence, and a name in it is a cheer. What people do is always told as a log.
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { useCheer, you } from '../../whole/areas/people/Crew';
import { Face } from '../../whole/areas/people/Face';
import { crewLine, findGroup, friendsOf, fully, groupName, hidden, isIn, messagesOf, moreGroups, movedToday, myGroups, peopleStart, sayNames, YOU, type Friend, type Group as GroupType, type Message, type PeopleKept, type Sees, type Shared } from '../../whole/areas/people/groups';
import { PRO, waiting } from '../../whole/areas/people/Trainer';
import { mayChoose } from '../../whole/core/care';
import { daysBetween, longDay, sayDay, shortDate, TODAY } from '../../whole/core/dates';
import { lastTime, logDone, nameOf, perSide, plannedFrom, plural, sayAmount, sayLoad } from '../../whole/core/facts';
import { useForm } from '../../whole/core/store';
import type { DoneMove, Facts, Params, SetGoal } from '../../whole/core/types';
import { Arrive, Button, Icon, IconButton, SetLines, Tap, Txt } from '../../whole/kit';
import { makeStyles, size, space } from '../../whole/look';
import { Pic } from '../../whole/person';
import { chart, wash } from '../shared/tokens';
import { Bank, Slider } from './controls';
import { Hear } from './Listen';
import { Line, Page, Part } from './page';
import { capital, low, sayList, Sentence, type Bit } from './say';
import { Shell } from './Shell';
import { Tell } from './Tell';
import { k } from './tokens';

export const usePeople = () => useForm().mine('people', peopleStart);
const put = (f: Facts, people: PeopleKept): Facts => ({ ...f, areas: { ...f.areas, people } });
export const saySees = (x: Sees) => (x.started && x.week ? 'when I start and how my week goes' : x.started ? 'when I start' : x.week ? 'how my week goes' : 'only my name');
/** People as the words of a sentence. Tapping a name cheers them. */
function useStarted(friends: readonly Friend[]): Bit[] {
  const { sent, cheer } = useCheer(), name = (f: Friend): Bit => ({ id: `name-${f.id}`, text: f.name, icon: sent(f) ? 'check' : 'heart', hint: sent(f) ? undefined : 'Sends a cheer', spoken: sent(f) ? `${f.name}, cheer sent` : f.name, onPress: () => { if (!sent(f)) cheer(f); } });
  const join = (all: Friend[]): Bit[] => all.flatMap((f, i) => [...(i ? [i === all.length - 1 ? 'and' : ','] : []), name(f)]), doing = friends.filter((f) => f.today === 'doing').slice(0, 2), done = friends.filter((f) => f.today === 'done').slice(0, 2);
  if (!doing.length && !done.length) return [friends.length ? 'It’s quiet so far today.' : 'Only I am here so far.'];
  return [...(doing.length ? [...join(doing), `${doing.length > 1 ? 'have' : 'has'} started${done.length ? ', and' : ''}`] : []), ...(done.length ? [...join(done), done.length > 1 ? 'are done' : 'is done'] : []), 'today.'];
}
/** One person in a line, with the cheer beside them. */
function PersonLine({ f, group, first }: { f: Friend; group: string; first?: boolean }) {
  const { go } = useForm(), styles = useStyles(), { sent, cheer } = useCheer(), has = sent(f);
  return <View style={[styles.person, !first && styles.hair]}><Tap testID={`person-${f.id}`} label={`${f.name}. ${fully(f)}`} hint="More about them" onPress={() => go('person', { id: f.id, group })} style={styles.who} down={styles.down}><Face box="small" name={f.name} week={f.week} on={movedToday(f)} live={f.today === 'doing'} /><View style={styles.grow}><Txt role="bodyStrong">{f.name}</Txt><Txt role="meta" tone={movedToday(f) ? 'action' : 'soft'}>{fully(f)}</Txt></View></Tap>
    <IconButton icon={has ? 'check' : 'heart'} on={has} tone={has ? 'action' : 'ink'} testID={`cheer-${f.id}`} label={has ? `Cheer sent to ${f.name}` : `Cheer ${f.name}`} onPress={has ? undefined : () => cheer(f)} /></View>;
}
/** What someone did: each movement, each set. It opens under the line that names it. */
function Did({ log, who, open: start, id }: { log: Shared; who: string; open?: boolean; id: string }) {
  const styles = useStyles(), [open, setOpen] = useState(!!start);
  return <View style={styles.did}><Tap testID={`log-${id}`} open={open} label={`${who} did ${low(log.name)}. ${open ? 'Hide' : 'Show'} the sets`} onPress={() => setOpen(!open)} style={styles.didHead} down={styles.down}><View style={styles.pics}>{log.moves.slice(0, 3).map((m, i) => <Pic key={i} id={m.id} box={k.mini} plain />)}</View><Txt role="bodyStrong" style={styles.grow}>{log.name}</Txt><Icon name={open ? 'chevron-up' : 'chevron-down'} tone="soft" box={size.iconSmall} /></Tap>
    {open ? <Arrive fast rise={8} style={styles.sets}>{log.moves.map((m, i) => <View key={`${m.id}-${i}`}>{nameOf(m.id) === log.name ? null : <Txt role="meta">{nameOf(m.id)}</Txt>}<SetLines id={m.id} sets={m.sets} /></View>)}{log.noWeights ? <Txt role="meta" tone="soft">Weights left out.</Txt> : null}</Arrive> : null}</View>;
}

export function People() {
  const { s, go } = useForm(), [kept, keep] = usePeople(), mine = myGroups(kept), [first, ...rest] = mine, friends = first ? friendsOf(kept, first) : [], started = useStarted(friends), asked = moreGroups.filter((g) => g.from && !isIn(kept, g.id) && !kept.declined.includes(g.id)), on = kept.trainer.stage === 'on', ideas = waiting(s, kept.trainer), last = first ? messagesOf(kept, first).at(-1) : undefined, me = you(s), sees = first ? kept.sees[first.id] ?? hidden : hidden;
  return <Page testID="people" title={first ? first.name : 'My people'} action={first ? <Button testID="open-group" label={`Write to ${first.name.length > 18 ? 'the group' : first.name}`} kind="quiet" onPress={() => go('word', { kind: 'write', group: first.id })} /> : <Button testID="crew-start" label="Start or join a group" onPress={() => go('find-group')} />}>
    {first ? <><Sentence testID="people-sentence" bits={started} />{movedToday(me) && first.cheered?.length ? <Txt role="bodyStrong" tone="action">{`${sayNames(first.cheered)} cheered you on.`}</Txt> : friends.some(movedToday) ? <Txt tone="soft">Tap a name to cheer.</Txt> : null}
      <View>{friends.slice(0, 4).map((f, i) => <PersonLine key={f.id} f={f} group={first.id} first={!i} />)}</View>
      {last ? <Part><Sentence role="sectionTitle" bits={[{ id: 'group', text: first.name, hint: 'Opens the group', onPress: () => go('group', { id: first.id }) }, `heard from ${last.from === YOU ? 'you' : last.from} last:`]} /><Tap testID="last-message" label={`${last.from}: ${last.text || last.log?.name}`} onPress={() => go('group', { id: first.id })}><Txt role="sectionTitle" tone="soft">{`“${last.text || last.log?.name}”`}</Txt></Tap></Part>
        : <Part><Sentence role="sectionTitle" bits={['Ask someone into', { id: 'group', text: first.name, onPress: () => go('group', { id: first.id }) }, '.']} /></Part>}
      <Part><Sentence role="sectionTitle" bits={['They see', { id: 'sees', text: saySees(sees), onPress: () => go('group-manage', { id: first.id }) }, '.']} /></Part></>
      : <><Sentence bits={['I train on my own for now.']} /><Txt>With a group you see when a friend starts, and you can cheer them on. You choose what they see of you.</Txt></>}
    {rest.length ? <Part><Sentence role="sectionTitle" bits={['I’m also in', ...rest.flatMap((g, i): Bit[] => [...(i ? [i === rest.length - 1 ? 'and' : ','] : []), { id: `group-${g.id}`, text: g.name, hint: 'Opens the group', onPress: () => go('group', { id: g.id }) }]), '.']} /></Part> : null}
    {asked.map((g) => <Part key={g.id}><Sentence role="sectionTitle" bits={[`${g.from} asked me to join`, { id: `look-${g.id}`, text: g.name, hint: 'Have a look', onPress: () => go('join', { id: g.id }) }, '.']} /><Button small kind="plain" testID={`decline-${g.id}`} label="No thanks" style={{ alignSelf: 'flex-start' }} onPress={() => keep({ declined: [...kept.declined, g.id] }, 'Invitation removed. Nobody is told.')} /></Part>)}
    <Part><Sentence role="sectionTitle" bits={on ? [{ id: 'trainer', text: PRO.name, hint: 'Opens your trainer', onPress: () => go('trainer') }, `, my ${PRO.job.toLowerCase()}, ${ideas ? `has ${ideas === 1 ? 'an idea' : `${ideas === 2 ? 'two' : ideas} ideas`} for me.` : 'follows along.'}`] : [kept.trainer.stage === 'sent' ? 'My link to' : 'I can also share my plan with', { id: 'trainer', text: 'a trainer I know', onPress: () => go('trainer') }, kept.trainer.stage === 'sent' ? 'waits to be opened.' : '.']} />
      {first ? <Sentence role="sectionTitle" bits={['I want', { id: 'more-groups', text: 'another group', onPress: () => go('find-group') }, '.']} /> : null}</Part>
  </Page>;
}

/* ---------------- one group ---------------- */

const Gone = () => { const { go } = useForm(); return <Page testID="group" title="Group" action={<Button label="Find a group" onPress={() => go('find-group')} />}><Sentence bits={['I’m not in this group.']} /></Page>; };
export function Group({ p }: { p: Params }) {
  const { s, go } = useForm(), [kept, keep] = usePeople(), g = findGroup(kept, p.id), inside = !!g && isIn(kept, g.id), friends = g ? friendsOf(kept, g) : [], started = useStarted(friends), [all, setAll] = useState(false), sees = kept.sees[p.id] ?? hidden, unread = inside && !!g?.fresh && !kept.read.includes(p.id);
  // Opening the group is reading it.
  useEffect(() => { if (!unread) return undefined; const timer = setTimeout(() => keep({ read: [...kept.read, p.id] }), 1500); return () => clearTimeout(timer); });
  if (!g || !inside) return <Gone />;
  const talk = messagesOf(kept, g), roots = talk.filter((m) => !m.to || !talk.some((x) => x.id === m.to)).reverse(), shown = all || friends.length < 7 ? friends : friends.slice(0, 5);
  return <Page testID="group" title={g.name} trailing={<IconButton bare icon="settings-2" label="What they see, and who is here" testID="group-manage" onPress={() => go('group-manage', { id: g.id })} />} action={<Button testID="write" label="Write to everyone" onPress={() => go('word', { kind: 'write', group: g.id })} />}>
    <Sentence bits={started} /><Txt tone="soft">{friends.length > 6 ? crewLine(friends) : friends.some(movedToday) ? 'Tap a name to cheer.' : 'Anyone who starts shows up here.'}</Txt>
    {friends.length ? <View>{shown.map((f, i) => <PersonLine key={f.id} f={f} group={g.id} first={!i} />)}{shown.length < friends.length ? <Button small kind="quiet" testID="everyone" label={`Show all ${friends.length}`} onPress={() => setAll(true)} /> : null}</View> : <Invite group={g} />}
    <Part><Sentence role="sectionTitle" bits={['I can share', { id: 'share', text: 'a workout', hint: 'Choose which one', onPress: () => go('share', { group: g.id }) }, 'or', { id: 'chat-log', text: 'what I just did', hint: 'Log sets for the group', onPress: () => go('chat-log', { group: g.id }) }, '.']} /><Sentence role="sectionTitle" bits={['They see', { id: 'sees', text: saySees(sees), onPress: () => go('group-manage', { id: g.id }) }, '.']} /></Part>
    {roots.length ? <Part><Sentence role="sectionTitle" bits={['What we said, newest first']} />{roots.map((m) => <View key={m.id}><Said m={m} group={g.id} me={s.profile.name} />{talk.filter((x) => x.to === m.id).map((x) => <Said key={x.id} m={x} group={g.id} me={s.profile.name} under />)}</View>)}</Part> : null}
  </Page>;
}
/** One thing someone said. Replies sit under it on a thin line. */
function Said({ m, group, me, under }: { m: Message; group: string; me: string; under?: boolean }) {
  const { go } = useForm(), styles = useStyles(), [kept, keep] = usePeople(), liked = kept.liked.includes(m.id), mine = m.from === YOU, cheers = [...(m.cheers ?? []), ...(liked ? ['you'] : [])];
  return <View style={[styles.said, under && styles.under]}><Tap testID={`message-${m.id}`} label={`${m.from}, ${sayDay(m.day)} ${m.time}. ${m.text}`} hint={mine ? 'Delete it' : 'Report or block'} onPress={() => go('message', { id: m.id, group })} style={styles.saidHead} down={styles.down}><Face box="tiny" name={mine ? me || YOU : m.from} on={mine} /><Txt role="bodyStrong">{mine ? YOU : m.from}</Txt><Txt role="meta" tone="soft">{m.time === 'Now' ? 'just now' : `${sayDay(m.day).toLowerCase()}, ${m.time}`}</Txt></Tap>
    {m.text ? <Txt role={under ? 'body' : 'sectionTitle'}>{m.text}</Txt> : null}{m.log ? <Did id={m.id} who={m.from} log={m.log} /> : null}
    <View style={styles.acts}>{mine ? null : <Button small kind="plain" icon={liked ? 'check' : 'heart'} testID={`like-${m.id}`} label={liked ? 'Cheered' : 'Cheer'} spoken={`Cheer what ${m.from} said`} onPress={() => keep({ liked: liked ? kept.liked.filter((x) => x !== m.id) : [...kept.liked, m.id] })} style={styles.act} />}{under ? null : <Button small kind="plain" testID={`reply-${m.id}`} label="Reply" spoken={`Reply to ${m.from}`} onPress={() => go('word', { kind: 'write', group, to: m.id })} style={styles.act} />}{cheers.length ? <Txt role="meta" tone="soft" style={styles.grow}>{`${capital(sayNames(cheers))} cheered`}</Txt> : null}</View></View>;
}
export function Invite({ group }: { group: GroupType }) {
  const { say } = useForm(), code = `${group.name.replace(/[^a-z]/gi, '').slice(0, 5).toUpperCase() || 'FORM'}-2746`;
  return <View style={{ gap: space.s8 }}><Sentence role="sectionTitle" bits={['Anyone with the code', { id: 'code', text: code, hint: 'Copies it', onPress: () => say('Code copied (sample).') }, 'can join.']} /><Txt tone="soft">Tap it to copy, and send it to a friend. They choose what you see of them.</Txt></View>;
}

/** Writing to a group, to one message, or to a trainer. Typed or spoken; ready-made words for when that is enough. */
export function WriteWord({ p }: { p: Params }) {
  const [kept] = usePeople(), [words, setWords] = useState(''), [talking, setTalking] = useState(false), pro = p.group === 'pro', g = pro ? undefined : findGroup(kept, p.group), m = g && p.to ? messagesOf(kept, g).find((x) => x.id === p.to) : undefined, text = words.trim(), name = pro ? PRO.name : g?.name ?? 'the group';
  const ready = pro ? ['The squats felt steady', 'That was too much', 'Can we talk about my back?'] : m?.log ? ['Nice work', 'How did that feel?', 'I’ll try that too'] : m ? ['I’m in', 'Not today, have a good one', 'Nice'] : ['Starting mine now', 'Done for today', 'Who is in tomorrow?'];
  if (talking) return <Hear prompt={`Say it to ${m?.from ?? name}`} sample={ready[0]} onClose={() => setTalking(false)} onType={() => setTalking(false)} onWords={(x) => { setWords(x); setTalking(false); }} />;
  const make = (f: Facts): Facts => pro ? put(f, { ...kept, trainer: { ...kept.trainer, notes: [...kept.trainer.notes, { id: `n-${kept.trainer.notes.length + 2}`, from: YOU, day: TODAY, time: 'Now', text }] } }) : put(f, { ...kept, sent: [...kept.sent, { id: `you-${kept.sent.length}`, group: p.group, from: YOU, day: TODAY, time: 'Now', text, to: m?.id }] });
  return <Shell list done="Send" before={m ? `To ${m.from}, who said “${m.text || m.log?.name}”` : `To ${name}`} word="" write={{ value: words, onChange: setWords, hint: 'Write here', testID: 'write-words' }} trailing={<IconButton icon="mic" label="Say it instead" testID="write-talk" onPress={() => setTalking(true)} />} draft={text ? { make, said: pro ? `Sent to ${name}.` : m ? `${m.from} can read your reply.` : `Sent to ${name}.` } : null}><Bank small one label="Ready-made words" testID="ready" list={ready.map((x, i) => ({ id: `${i}`, text: x, on: words === x }))} onPick={(i) => setWords(ready[Number(i)])} /></Shell>;
}

/* ---------------- sharing what was done ---------------- */

const told = (kept: PeopleKept, to: readonly string[], log: Shared, text: string): Message[] => [...kept.sent, ...to.map((group, i): Message => ({ id: `you-${kept.sent.length + i}`, group, from: YOU, day: TODAY, time: 'Now', text, log }))];
export function Share({ p }: { p: Params }) {
  const { s, back, go } = useForm(), [kept, keep] = usePeople(), inside = myGroups(kept), past = s.sessions.slice(0, 5), [id, setId] = useState(s.sessions.find((x) => x.id === p.id)?.id ?? past[0]?.id), [to, setTo] = useState<string[]>(p.group ? [p.group] : inside.slice(0, 1).map((g) => g.id)), [weights, setWeights] = useState(true), x = s.sessions.find((y) => y.id === id), title = 'Share a workout';
  if (!x) return <Page testID="share" title={title}><Sentence bits={['I have no workout to share yet.']} /><Txt>After your first one you can send it from here.</Txt></Page>;
  if (!inside.length) return <Page testID="share" title={title} action={<Button label="Start or join a group" onPress={() => go('find-group')} />}><Sentence bits={['I need a group to share with.']} /></Page>;
  const say = (y: typeof x) => `${y.date === TODAY ? 'today’s' : `${daysBetween(y.date, TODAY) < 7 ? longDay(y.date) : shortDate(y.date)}’s`} ${low(y.name)}`, log: Shared = { name: x.name, date: x.date, noWeights: weights ? undefined : true, moves: weights ? x.moves : x.moves.map((m) => ({ ...m, sets: m.sets.map((y) => ({ ...y, load: null })) })) };
  return <Page testID="share" title={title} still action={<Button testID="share-send" label={to.length ? 'Send it' : 'Choose who gets it'} disabled={!to.length} onPress={() => { back(); keep({ sent: told(kept, to, log, '') }, `Shared with ${sayList(to.map((g) => groupName(g, kept)))}.`); }} />}>
    <Tell testID="share-sentence" say="I share {which} with {who}, {how}." fills={{
      which: { text: say(x), panel: (close) => <Bank small one label="Which workout" testID="past" list={past.map((y) => ({ id: y.id, text: say(y), on: y.id === id }))} onPick={(y) => { setId(y); close(); }} /> },
      who: { text: to.length ? sayList(to.map((g) => groupName(g, kept))) : 'nobody yet', panel: () => <Bank small label="Who gets it" testID="to" list={inside.map((g) => ({ id: g.id, text: g.name, on: to.includes(g.id) }))} onPick={(g) => setTo(to.includes(g) ? to.filter((y) => y !== g) : [...to, g])} /> },
      how: { text: weights ? 'with the weights' : 'without the weights', hint: 'Turns the weights on or off', onPress: () => setWeights(!weights) },
    }} />
    <Part><Sentence role="sectionTitle" bits={['This is all they see:']} />{log.moves.map((m, i) => <View key={`${m.id}-${i}`}><Line first={!i} pic={m.id} title={nameOf(m.id)} /><SetLines id={m.id} sets={m.sets} /></View>)}</Part>
  </Page>;
}
/** A few sets told to the group and kept in the history: one short sentence for each set. */
export function ChatLog({ p }: { p: Params }) {
  const { s, back, change } = useForm(), styles = useStyles(), [kept] = usePeople(), name = groupName(p.group, kept), recent = [...new Set([...s.favorites, ...s.sessions.slice(0, 6).flatMap((x) => x.moves.map((m) => m.id)), 'sit-to-stand', 'wall-push-up', 'bodyweight-squat'])].filter((id) => mayChoose(s, id)).slice(0, 7), [move, setMove] = useState(recent[0]), start = (id: string): SetGoal[] => (lastTime(s, id)?.sets ?? plannedFrom(id).sets).map((x) => ({ ...x, load: x.load ?? (plannedFrom(id).find ? 5 : null) })), [sets, setSets] = useState<SetGoal[]>(() => start(recent[0])), [open, setOpen] = useState<[number, 'amount' | 'load'] | null>(null), units = s.profile.units;
  if (s.profile.onHold || !move) return <Page testID="chat-log" title={name}><Sentence bits={['My workouts are waiting until someone has seen me.']} /><Txt>You can still write to the group.</Txt></Page>;
  const fix = (i: number, next: Partial<SetGoal>) => setSets(sets.map((x, n) => (n === i ? { ...x, ...next } : x))), save = () => { const moves: DoneMove[] = [{ id: move, sets }]; back(); change(`Saved, and told to ${name}.`, (f) => put(logDone(f, nameOf(move), moves, Math.max(2, sets.length * 2)), { ...kept, sent: told(kept, [p.group], { name: nameOf(move), date: TODAY, moves }, '') })); };
  return <Page testID="chat-log" title={name} still action={<Button testID="log-save" label="Save and tell them" onPress={save} />}>
    <Tell say={`I just did {move}${perSide(move) ? ', on each side' : ''}.`} fills={{ move: { text: low(nameOf(move)), panel: (close) => <Bank small one label="Movements" testID="log" list={recent.map((id) => ({ id, text: low(nameOf(id)), on: id === move }))} onPick={(id) => { setMove(id); setSets(start(id)); setOpen(null); close(); }} /> } }} />
    <View style={styles.sets}>{sets.map((x, i) => { const on = open?.[0] === i ? open[1] : null, at = (what: 'amount' | 'load') => () => setOpen(on === what ? null : [i, what]); return <View key={i} style={styles.group}><View style={styles.setLine}><View style={styles.grow}><Sentence role="sectionTitle" bits={[`${i + 1}.`, { id: `amount-${i}`, text: sayAmount(x), on: on === 'amount', onPress: at('amount') }, ...(x.load ? ['with', { id: `load-${i}`, text: sayLoad(x, move, units), on: on === 'load', onPress: at('load') } as Bit] : [])]} /></View>{sets.length > 1 ? <IconButton bare icon="x" tone="soft" label={`Take out set ${i + 1}`} onPress={() => { setSets(sets.filter((_, n) => n !== i)); setOpen(null); }} /> : null}</View>
      {on === 'amount' ? x.secs !== undefined ? <Slider label={`seconds, set ${i + 1}`} testID="slide" value={x.secs} min={5} max={120} step={5} say={(n) => `${n} seconds`} onChange={(secs) => fix(i, { secs })} /> : <Slider label={`reps, set ${i + 1}`} testID="slide" value={x.reps ?? 0} min={1} max={30} step={1} say={(n) => `${n} reps`} onChange={(reps) => fix(i, { reps })} /> : on === 'load' ? <Slider label={`weight, set ${i + 1}`} testID="slide" value={x.load!} min={5} max={Math.max(100, x.load! + 50)} step={5} say={(n) => sayLoad({ load: n }, move, units)} onChange={(load) => fix(i, { load })} /> : null}</View>; })}
      <Button small kind="quiet" icon="plus" testID="log-more" label="One more set" disabled={sets.length >= 8} onPress={() => setSets([...sets, { ...sets.at(-1)! }])} style={styles.left} /></View>
    <Txt tone="soft">It goes in your own history too.</Txt>
  </Page>;
}
/** Kept for links that still ask what to add. */
export function ChatAdd({ p }: { p: Params }) { const { s, go } = useForm(), last = s.sessions[0]; return <Page testID="chat-add" title={groupName(p.group)}><Sentence bits={['I want to tell them about', { id: 'past', text: 'a past workout', onPress: () => go('share', { group: p.group }) }, 'or', { id: 'now', text: 'what I just did', onPress: () => go('chat-log', { group: p.group }) }, '.']} />{last ? <Txt tone="soft">{`Your last one was ${last.name.toLowerCase()} on ${longDay(last.date)}, ${plural(last.moves.length, 'movement')}.`}</Txt> : null}</Page>; }

const useStyles = makeStyles(({ c }) => ({
  grow: { flex: 1, minWidth: 0 }, left: { alignSelf: 'flex-start' }, hair: { borderTopWidth: k.hair, borderTopColor: c.line }, down: { backgroundColor: wash.leafPale }, person: { flexDirection: 'row', alignItems: 'center', gap: space.s8, paddingVertical: space.s8 }, who: { flex: 1, minWidth: 0, minHeight: size.target, flexDirection: 'row', alignItems: 'center', gap: space.s12 },
  did: { backgroundColor: wash.aqua, borderRadius: k.cornerRadius, overflow: 'hidden' }, didHead: { flexDirection: 'row', alignItems: 'center', gap: space.s8, minHeight: k.row, paddingHorizontal: space.s12, paddingVertical: space.s8 }, pics: { flexDirection: 'row' }, sets: { gap: space.s12, paddingHorizontal: space.s12, paddingBottom: space.s12 },
  said: { gap: space.s8, paddingTop: space.s12 }, under: { marginLeft: space.s12, paddingLeft: space.s16, borderLeftWidth: k.under, borderLeftColor: chart.rail }, saidHead: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: space.s8, minHeight: size.target }, acts: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: space.s20 }, act: { paddingHorizontal: 0 }, group: { gap: space.s8 }, setLine: { flexDirection: 'row', alignItems: 'center', minHeight: size.target },
}));
