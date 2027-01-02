// The people you train with. They stand in a line as letters; the one you tap comes on the stage and does what they told the
// group about. Cheering is one button. What is said stays plain words under each other, with the log it is about.
import { useEffect, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { useCheer, you } from '../../whole/areas/people/Crew';
import { crewLine, findGroup, friendsOf, fully, groups, hidden, isIn, messagesOf, moreGroups, movedToday, myGroups, peopleStart, sayNames, shortly, YOU, type Friend, type Group as GroupType, type Message, type Sees, type Shared } from '../../whole/areas/people/groups';
import { PRO, waiting } from '../../whole/areas/people/Trainer';
import { TODAY } from '../../whole/core/dates';
import { nameOf, plural } from '../../whole/core/facts';
import { useForm } from '../../whole/core/store';
import type { Params } from '../../whole/core/types';
import { Button, Buttons, Icon, IconButton, Tap } from '../../whole/kit';
import { Txt } from './Txt';
import { makeStyles, size, space, useLook } from '../../whole/look';
import { Choice, Choices, Doors, Flip, Say } from './bits';
import { Board, Part } from './Board';
import { SetTable, Words } from './parts';
import { sayOn } from './Past';
import { useWalk } from './Now';
import type { Scene } from './scene';
import { sizes, turnTo } from './tokens';

export const usePeople = () => useForm().mine('people', peopleStart);
const STAND = { id: 'calf-raise', pose: 'stands' as const, face: turnTo.front };
/** The newest workout a friend told this group about. */
const toldBy = (list: readonly Message[], name: string) => list.filter((m) => m.from === name && m.log).at(-1);

/** People in a line, by their first letter. A full circle has moved today. */
export function Faces({ friends, me, at, onPick, mark }: { friends: readonly Friend[]; me: Friend; at: string; onPick: (id: string) => void; mark?: (f: Friend) => boolean }) {
  const styles = useStyles(), { roomy, narrow } = useLook();
  return <ScrollView horizontal showsHorizontalScrollIndicator={false} accessibilityRole="tablist" accessibilityLabel="People" testID="faces" style={styles.faces} contentContainerStyle={styles.faceRow}>{[...friends, me].map((f) => { const on = f.id === at, moved = movedToday(f), name = f.id === 'you' ? YOU : f.name; return <Tap key={f.id} role="tab" chosen={on} testID={`face-${f.id}`} label={`${name}. ${fully(f)}${mark?.(f) ? '. Cheered' : ''}`} onPress={() => onPick(f.id)} style={styles.face}>
    <View style={[styles.letter, moved && styles.letterOn]}><Txt role="button" tone={moved ? 'onAction' : 'action'} maxFontSizeMultiplier={1.2}>{(f.name[0] ?? 'Y').toUpperCase()}</Txt>{mark?.(f) ? <View style={styles.heart}><Icon name="heart" tone="action" box={size.iconSmall} /></View> : null}</View>
    {roomy ? null : <Txt role={narrow ? 'caption' : 'meta'} tone={on ? 'ink' : 'soft'} numberOfLines={1}>{name}</Txt>}{roomy || narrow ? null : <Txt role="caption" tone="soft" numberOfLines={1}>{shortly(f)}</Txt>}<View style={[styles.mark, on && styles.markOn]} /></Tap>; })}</ScrollView>;
}
/** A workout as it was told: the movements, each with every set. Weights that were left out stay out. */
export function ToldLog({ log }: { log: Shared }) {
  const styles = useStyles();
  return <View testID="told-log" style={styles.log}><Txt role="bodyStrong">{`${log.name}, ${sayOn(log.date)}`}</Txt>{log.moves.map((m, i) => <SetTable key={`${m.id}-${i}`} id={m.id} sets={m.sets} title={nameOf(m.id)} />)}{log.noWeights ? <Txt role="meta" tone="soft">Weights left out.</Txt> : null}</View>;
}

export function People(_: { p: Params }) {
  const { s, go } = useForm(), [kept, keep] = usePeople(), mine = myGroups(kept), [at, setAt] = useState<string | null>(null), g = mine.find((x) => x.id === at) ?? mine[0], asked = moreGroups.filter((x) => x.from && !isIn(kept, x.id) && !kept.declined.includes(x.id)), ideas = waiting(s, kept.trainer), on = kept.trainer.stage === 'on';
  const rest = <>{asked.map((x) => <Part key={x.id} testID={`asked-${x.id}`} title={`${x.from} asked you to join ${x.name}`}><Txt tone="soft">{`${x.about} ${x.friends.length} people.`}</Txt><Buttons><Button fill small testID={`look-${x.id}`} label="Have a look" onPress={() => go('join', { id: x.id })} /><Button fill small kind="quiet" testID={`decline-${x.id}`} label="No thanks" onPress={() => keep({ declined: [...kept.declined, x.id] }, 'Invitation removed. Nobody is told.')} /></Buttons></Part>)}
    <Doors list={[{ id: 'people-trainer', title: on ? `${PRO.name}, ${PRO.job.toLowerCase()}` : 'A trainer or therapist', sub: on ? (ideas ? `${plural(ideas, 'suggestion')} for you` : 'Following along') : kept.trainer.stage === 'sent' ? 'Your link is waiting to be opened' : 'A real person suggests. You say yes or no', onPress: () => go('trainer') }, { id: 'group-new', title: 'Start or join a group', sub: 'Friends, family, or an open one', onPress: () => go('find-group') }]} /></>;
  if (!g) return <Board testID="people" title="Work out with people you know" line="See who has started, cheer them on, and share a workout." scene={{ ...STAND, title: 'Just you so far' }} foot={<Button testID="no-crew" label="Start or join a group" onPress={() => go('find-group')} />}>{rest}</Board>;
  return <Circle testID="people" g={g} pick={mine.length > 1 ? <Words label="Your groups" testID="group" options={mine.map((x) => ({ id: x.id, label: x.name }))} value={g.id} onChange={setAt} /> : undefined}>{rest}</Circle>;
}
export function Group({ p }: { p: Params }) {
  const { go } = useForm(), [kept] = usePeople(), g = findGroup(kept, p.id);
  if (!g || !isIn(kept, g.id)) return <Board testID="group-gone" title="You’re not in this group" scene={{ ...STAND, title: 'Groups' }} foot={<Button label="Find a group" onPress={() => go('find-group')} />} />;
  return p.view === 'chat' ? <Chat g={g} first={p.to} /> : <Circle testID="group" g={g} />;
}
/** One group: who is here, who has started, and what they did. */
function Circle({ g, pick, children, testID }: { g: GroupType; pick?: React.ReactNode; children?: React.ReactNode; testID: string }) {
  const { s, go } = useForm(), styles = useStyles(), { roomy, short, narrow } = useLook(), [kept] = usePeople(), { sent, cheer } = useCheer(), me = you(s), friends = friendsOf(kept, g), said = messagesOf(kept, g), [who, setWho] = useState<Record<string, string>>({});
  const f = [...friends, me].find((x) => x.id === who[g.id]) ?? friends.find((x) => toldBy(said, x.name)) ?? friends[0] ?? me, self = f.id === 'you', told = toldBy(said, self ? YOU : f.name), { at, pick: to, walk } = useWalk(told?.log?.moves.length ?? 0), m = told?.log?.moves[at], has = sent(f), cheered = movedToday(me) ? g.cheered : undefined, last = said.slice(-3), fresh = kept.read.includes(g.id) ? 0 : g.fresh ?? 0, sees = kept.sees[g.id] ?? hidden;
  const choose = (id: string) => { to(0); setWho({ ...who, [g.id]: id }); }, chat = () => go('group', { id: g.id, view: 'chat' });
  const scene: Scene = { ...(m ? { id: m.id } : STAND), title: self ? 'You' : f.name, line: m ? `${nameOf(m.id)}, ${sayOn(told!.log!.date)}` : fully(f), warm: f.today === 'doing' ? 0.5 : 0 };
  return <Board testID={testID} title={!pick ? g.name : short || roomy ? 'Your groups' : crewLine(friends).split('. ')[0].replace(/\.$/, '')} line={cheered?.length ? `${sayNames(cheered)} cheered you on.` : !pick || short || roomy ? crewLine(friends) : undefined} scene={scene} acts={{ walk: m && told!.log!.moves.length > 1 ? walk : undefined }} under={<View style={styles.head}>{pick ? <View style={styles.pad}>{pick}</View> : null}<Faces friends={friends} me={me} at={f.id} onPick={choose} mark={(x) => sent(x)} /></View>}
    foot={!friends.length ? <Button testID="crew-invite" label="Ask someone in" onPress={() => go('group-manage', { id: g.id })} /> : self ? <Button testID="share-mine" icon="share" label="Share a workout" onPress={() => go('share', { group: g.id })} /> : <Buttons>{roomy ? null : <Button fill kind="quiet" testID="open-chat" icon={narrow && fresh ? 'message-circle' : undefined} spoken={fresh ? `Chat, ${fresh} new` : 'Chat'} label={!fresh ? 'Chat' : narrow ? `${fresh} new` : `Chat, ${fresh} new`} onPress={chat} />}<Button fill testID={`cheer-${f.id}`} icon={narrow ? undefined : has ? 'check' : 'heart'} disabled={has} label={has ? 'Cheer sent' : `Cheer ${f.name}`} onPress={() => cheer(f)} /></Buttons>}>
    {told ? <Part testID="what-they-did">{told.text ? <Txt role="bodyStrong">{told.text}</Txt> : null}<ToldLog log={told.log!} />{self ? null : <Button small kind="quiet" testID="say-something" label="Say something" onPress={() => go('group', { id: g.id, view: 'chat', to: told.to ?? told.id })} style={styles.start} />}</Part> : null}
    <Part title="Chat" action="Open" actionID={`chat-${g.id}`} onAction={chat}>{last.length ? last.map((x) => <View key={x.id}><Txt role="meta" tone="soft">{`${x.from}, ${x.day === TODAY ? x.time : sayOn(x.day)}`}</Txt><Txt>{x.text || x.log?.name}</Txt></View>) : <Txt tone="soft">Nobody has said anything yet.</Txt>}</Part>
    <Doors list={[{ id: 'to-share', title: 'Share a workout', sub: 'They see it as a log', onPress: () => go('share', { group: g.id }) }, { id: 'group-manage', title: 'This group', sub: sees.started && sees.week ? 'They see your starts and your week' : sees.started ? 'They see when you start' : sees.week ? 'They see your week' : 'They see only your name', onPress: () => go('group-manage', { id: g.id }) }]} />
    {children}
  </Board>;
}

/* ---------------- what people say ---------------- */
function Chat({ g, first }: { g: GroupType; /** The message being answered. */ first?: string }) {
  const { go } = useForm(), styles = useStyles(), [kept, keep] = usePeople(), all = messagesOf(kept, g), [to, setTo] = useState<string | null>(first ?? null), [words, setWords] = useState(''), tops = all.filter((m) => !m.to || !all.some((x) => x.id === m.to)), asked = all.find((m) => m.id === to), log = [...all].reverse().find((m) => m.log), seen = kept.read.includes(g.id);
  useEffect(() => { if (!seen) keep({ read: [...kept.read, g.id] }); }, [seen]); // eslint-disable-line react-hooks/exhaustive-deps
  const send = (text: string) => { keep({ sent: [...kept.sent, { id: `you-${kept.sent.length + 1}`, group: g.id, from: YOU, day: TODAY, time: 'Now', text: text.trim(), to: to ?? undefined }] }); setWords(''); setTo(null); };
  const like = (m: Message) => keep({ liked: kept.liked.includes(m.id) ? kept.liked.filter((x) => x !== m.id) : [...kept.liked, m.id] });
  const one = (m: Message, answer: boolean) => { const mine = kept.liked.includes(m.id), names = [...(mine ? [YOU] : []), ...(m.cheers ?? [])]; return <View key={m.id} testID={`message-${m.id}`} style={[styles.message, answer && styles.answer]}>
    <View style={styles.by}><Txt role="bodyStrong" tone={m.from === YOU ? 'action' : 'ink'}>{m.from}</Txt><Txt role="meta" tone="soft" style={styles.grow}>{m.time}</Txt><IconButton bare icon="ellipsis" tone="soft" testID={`more-${m.id}`} label={`More about this message from ${m.from}`} onPress={() => go('message', { id: m.id, group: g.id })} /></View>
    {m.text ? <Txt>{m.text}</Txt> : null}{m.log ? <ToldLog log={m.log} /> : null}{names.length ? <Txt role="meta" tone="soft">{`${sayNames(names, 3)} cheered.`}</Txt> : null}
    <View style={styles.row}>{m.from === YOU ? null : <Button small kind="plain" icon="heart" testID={`like-${m.id}`} label={mine ? 'Cheered' : 'Cheer'} spoken={`${mine ? 'Take back your cheer for' : 'Cheer'} ${m.from}`} onPress={() => like(m)} style={styles.plain} />}{answer ? null : <Button small kind="plain" testID={`reply-${m.id}`} label="Reply" spoken={`Reply to ${m.from}`} onPress={() => setTo(m.id)} style={styles.plain} />}</View></View>; };
  return <Board testID="chat" start="full" levels={['half', 'full']} title={g.name} line={`${plural(friendsOf(kept, g).length + 1, 'person', 'people')} can read this`} aside={<IconButton icon="plus" label="Add a workout" testID="chat-plus" onPress={() => go('chat-add', { group: g.id })} />} scene={log ? { id: log.log!.moves[0].id, title: log.from, line: nameOf(log.log!.moves[0].id) } : { ...STAND, title: g.name }}
    foot={<>{asked ? <View style={styles.by}><Txt role="meta" tone="soft" numberOfLines={1} style={styles.grow}>{`To ${asked.from}: ${asked.text || asked.log?.name}`}</Txt><Button small kind="plain" testID="reply-off" label="Cancel" onPress={() => setTo(null)} style={styles.plain} /></View> : null}<Say hideLabel label={asked ? `Reply to ${asked.from}` : `Write to ${g.name}`} placeholder={asked ? 'Your reply' : 'Write to everyone'} testID="chat-words" value={words} onChange={setWords} onSend={send} sample="Good morning, starting mine at ten" /></>}>
    {tops.length ? tops.map((m, i) => <View key={m.id} style={styles.thread}>{!i || m.day !== tops[i - 1].day ? <Txt role="sectionTitle" accessibilityRole="header">{sayOn(m.day)}</Txt> : null}{one(m, false)}{all.filter((x) => x.to === m.id).map((x) => one(x, true))}</View>) : <Txt tone="soft">Say hello. Everyone in the group can read it.</Txt>}
  </Board>;
}

/* ---------------- what they see, and the way out ---------------- */
/** The person on the stage is you, with the very words the others read. */
function useSeen(sees: Sees): Scene { const { s } = useForm(), me = you(s), seen = { ...me, week: sees.week ? me.week : null, today: sees.started ? me.today : undefined }; return { ...STAND, title: s.profile.name || 'Your name', line: fully(seen) }; }
const SeesFlips = ({ value, onChange }: { value: Sees; onChange: (next: Partial<Sees>) => void }) => <View><Flip testID="sees-started" title="When you start and finish" on={value.started} onChange={(started) => onChange({ started })} /><Flip testID="sees-week" title="How your week is going" sub="Like 1 of 3. Never a weight." on={value.week} onChange={(week) => onChange({ week })} /></View>;
function Invite({ g }: { g: GroupType }) {
  const { say } = useForm(), code = `${g.name.replace(/[^a-z]/gi, '').slice(0, 5).toUpperCase() || 'FORM'}-2746`;
  return <Part title="Ask someone in" action="Copy" actionID="invite-copy" onAction={() => say('Code copied (sample).')}><Txt role="value" digits selectable testID="invite-code">{code}</Txt><Txt tone="soft">Send a friend this code. They choose what you see of them.</Txt></Part>;
}
export function Manage({ p }: { p: Params }) {
  const { home, go } = useForm(), [kept, keep] = usePeople(), g = findGroup(kept, p.id), sees = kept.sees[p.id] ?? hidden, scene = useSeen(sees); if (!g || !isIn(kept, g.id)) return <Group p={{ id: p.id }} />;
  const quiet = kept.muted.includes(g.id), blocked = g.friends.filter((f) => kept.blocked.includes(f.name)), alone = !friendsOf(kept, g).length, invite = <Invite g={g} />;
  return <Board testID="manage" start="half" title={g.name} line="This is what they read about you." scene={scene}>
    {alone ? invite : null}
    <Part title="What they see of you"><SeesFlips value={sees} onChange={(next) => keep({ sees: { ...kept.sees, [g.id]: { ...sees, ...next } } })} /><Txt role="meta" tone="soft">A workout is shared only when you send it. They never see your body weight, health answers or talks with Coach.</Txt></Part>
    <Flip testID="mute" title="Tell me about new messages" sub={quiet ? 'Quiet. You can still read them here.' : undefined} on={!quiet} onChange={(on) => keep({ muted: on ? kept.muted.filter((x) => x !== g.id) : [...kept.muted, g.id] })} />
    {alone ? null : invite}
    {g.friends.length ? <Part title="Who is here"><Doors list={[...friendsOf(kept, g).map((f) => ({ id: `manage-${f.id}`, title: f.name, sub: 'Block or report', onPress: () => go('person', { id: f.id, group: g.id }) })), ...blocked.map((f) => ({ id: `unblock-${f.id}`, title: `Unblock ${f.name}`, sub: 'You can’t see each other now', onPress: () => keep({ blocked: kept.blocked.filter((x) => x !== f.name) }, `You and ${f.name} can see each other again.`) }))]} /></Part> : null}
    <Button kind="stop" icon="log-out" testID="leave-group" label="Leave this group" spoken={`Leave ${g.name}`} onPress={() => { home('people'); keep({ left: [...kept.left, g.id], joined: kept.joined.filter((x) => x !== g.id) }, `You left ${g.name}.`); }} />
  </Board>;
}

/* ---------------- about one person, or one message ---------------- */
const REASONS = ['Advice that could hurt someone', 'Unkind or rude', 'Selling something', 'Something else'];
function Report({ title, scene, onSend, onBack }: { title: string; scene: Scene; onSend: () => void; onBack: () => void }) {
  const [at, setAt] = useState(-1);
  return <Board testID="report-why" start="half" levels={['half', 'full']} title={title} scene={scene} foot={<Button testID="report-send" label="Send" disabled={at < 0} onPress={onSend} />} also={<Button kind="quiet" testID="report-back" label="Back" onPress={onBack} />}>
    <Choices label="Reason">{REASONS.map((x, i) => <Choice key={x} testID={`reason-${i}`} title={x} on={at === i} onPress={() => setAt(i)} />)}</Choices><Txt role="meta" tone="soft">A person at Form reads it. They aren’t told who sent it. If someone is in danger, call 911 first.</Txt></Board>;
}
const useBlock = () => { const { back } = useForm(), [kept, keep] = usePeople(); return (name: string) => { back(); keep({ blocked: [...kept.blocked, name] }, `${name} is blocked. They aren’t told.`); }; };
export function Person({ p }: { p: Params }) {
  const { back, say, go } = useForm(), [kept] = usePeople(), [report, setReport] = useState(false), block = useBlock(), { sent, cheer } = useCheer(), f = findGroup(kept, p.group)?.friends.find((x) => x.id === p.id); if (!f) return <Board testID="person-sheet" title="This person is not in the group" scene={{ ...STAND, title: 'Groups' }} foot={<Button label="Go back" onPress={back} />} />;
  const scene: Scene = { ...STAND, title: f.name, line: fully(f) };
  if (report) return <Report title={`What is wrong with ${f.name}?`} scene={scene} onBack={() => setReport(false)} onSend={() => { back(); say('Report sent (sample). Thank you.'); }} />;
  return <Board testID="person-sheet" start="half" title={f.name} line={fully(f)} scene={scene} foot={<Button testID={`cheer-${f.id}`} icon={sent(f) ? 'check' : 'heart'} disabled={sent(f)} label={sent(f) ? 'Cheer sent' : `Cheer ${f.name}`} onPress={() => cheer(f)} />}>
    <Doors list={[{ id: 'person-write', title: 'Write to the group', onPress: () => go('group', { id: p.group, view: 'chat' }) }, { id: 'block', title: `Block ${f.name}`, sub: 'You stop seeing each other, in every group', onPress: () => block(f.name) }, { id: 'report', title: `Report ${f.name}`, sub: 'A person at Form reads it', onPress: () => setReport(true) }]} /></Board>;
}
export function MessageSheet({ p }: { p: Params }) {
  const { back } = useForm(), [kept, keep] = usePeople(), [report, setReport] = useState(false), block = useBlock(), g = findGroup(kept, p.group), m = g ? messagesOf(kept, g).find((x) => x.id === p.id) : undefined;
  if (!m) return <Board testID="message-sheet" title="This message is gone" scene={{ ...STAND, title: 'Chat' }} foot={<Button label="Go back" onPress={back} />} />;
  const scene: Scene = { ...(m.log ? { id: m.log.moves[0].id } : STAND), title: m.from, line: `${sayOn(m.day)}, ${m.time === 'Now' ? 'just now' : m.time}` };
  if (report) return <Report title="What is wrong with it?" scene={scene} onBack={() => setReport(false)} onSend={() => { back(); keep({ reported: [...kept.reported, m.id] }, 'Reported and hidden (sample).'); }} />;
  return <Board testID="message-sheet" start="half" title={m.text || m.log?.name || 'A message'} scene={scene} foot={m.from === YOU ? <Button kind="stop" icon="trash-2" testID="delete-message" label="Delete for everyone" onPress={() => { back(); keep({ sent: kept.sent.filter((x) => x.id !== m.id) }, 'Message deleted.'); }} /> : undefined}>
    {m.log ? <ToldLog log={m.log} /> : null}{m.from === YOU ? null : <Doors list={[{ id: 'report', title: 'Report this message', sub: 'You won’t see it again', onPress: () => setReport(true) }, { id: 'block', title: `Block ${m.from}`, sub: 'You stop seeing each other, in every group', onPress: () => block(m.from) }]} />}</Board>;
}

/* ---------------- starting and joining ---------------- */
export function FindGroup(_: { p: Params }) {
  const { go, back } = useForm(), [kept, keep] = usePeople(), [name, setName] = useState(''), [code, setCode] = useState(''), [wrong, setWrong] = useState(false), open = [...groups, ...moreGroups].filter((g) => (g.open || g.from || kept.left.includes(g.id)) && !isIn(kept, g.id));
  const make = () => { const id = `own-${kept.made.length + 1}`, called = name.trim(); if (!called) return; keep({ made: [...kept.made, { id, name: called, friends: [], messages: [] }], sees: { ...kept.sees, [id]: { started: true, week: false } } }); back(); go('group', { id }); };
  const enter = () => { if (open.some((g) => g.id === 'sunday') && /^sunda-?2746$/i.test(code.trim())) go('join', { id: 'sunday' }); else setWrong(true); };
  return <Board testID="find-group" start="half" title="Start or join a group" scene={{ ...STAND, title: name.trim() || 'Your people', line: name.trim() ? 'Only you so far' : 'Friends, family, or people from work' }} foot={code.trim() && !name.trim() ? <Button testID="group-look" label="Look up this code" onPress={enter} /> : <Button testID="group-make" label="Start the group" disabled={!name.trim()} onPress={make} />}>
    <Say label="Name your own group" placeholder="Like Tuesday walkers" testID="group-name" value={name} onChange={setName} sample="Tuesday walkers" />
    <View><Say label="Or a code from a friend" placeholder="Like SUNDA-2746" testID="group-code" value={code} onChange={(x) => { setCode(x); setWrong(false); }} sample="SUNDA-2746" />{wrong ? <Txt tone="care" accessibilityLiveRegion="polite">No group has that code. Check it with your friend. In this preview, try SUNDA-2746.</Txt> : null}</View>
    {open.length ? <Part title="Groups you can join"><Doors list={open.map((g) => ({ id: `open-${g.id}`, title: g.name, sub: `${g.about ?? ''} ${plural(g.friends.length, 'person', 'people')}.`.trim(), onPress: () => go('join', { id: g.id }) }))} /><Txt role="meta" tone="soft">A person at Form looks after the open groups.</Txt></Part> : null}
  </Board>;
}
/** Nothing of someone's shows in a new group until they turn it on here. */
export function Join({ p }: { p: Params }) {
  const { back, go, change } = useForm(), [kept] = usePeople(), [sees, setSees] = useState<Sees>(hidden), scene = useSeen(sees), g = findGroup(kept, p.id);
  if (!g || isIn(kept, g.id)) return <Board testID="join-sheet" title={g ? `You’re in ${g.name}` : 'This group is gone'} scene={{ ...STAND, title: 'Groups' }} foot={<Button label={g ? 'Open it' : 'Go back'} onPress={() => (g ? go('group', { id: g.id }) : back())} />} />;
  const join = () => { back(); change(`You’re in ${g.name}.`, (f) => ({ ...f, areas: { ...f.areas, people: { ...kept, joined: [...kept.joined.filter((x) => x !== g.id), g.id], left: kept.left.filter((x) => x !== g.id), sees: { ...kept.sees, [g.id]: sees } } } })); go('group', { id: g.id }); };
  return <Board testID="join-sheet" start="half" title={g.name} line={[g.from ? `${g.from} asked you in.` : '', g.about].filter(Boolean).join(' ')} scene={{ ...scene, line: `They will read: ${scene.line}` }} foot={<Button testID="join-yes" label="Join" spoken={`Join ${g.name}`} onPress={join} />}>
    <Part title="What may they see of you?"><SeesFlips value={sees} onChange={(next) => setSees({ ...sees, ...next })} /></Part>
    <Txt tone="soft">{`${sayNames(g.friends.map((f) => f.name), 4)} are here.${g.open ? ' This is an open group, so you may not know them. You can block or report anyone.' : ''}`}</Txt>
  </Board>;
}
const useStyles = makeStyles(({ c }) => ({
  grow: { flex: 1, minWidth: 0 }, pad: { paddingHorizontal: size.gutter }, head: { gap: space.s8 }, start: { alignSelf: 'flex-start' }, row: { flexDirection: 'row', gap: space.s20 }, plain: { paddingHorizontal: 0 },
  faces: { flexGrow: 0 }, faceRow: { paddingHorizontal: size.gutter, gap: space.s16 }, face: { alignItems: 'center', gap: space.s2, minWidth: sizes.round.width }, letter: { ...sizes.round, backgroundColor: c.stage, alignItems: 'center', justifyContent: 'center' }, letterOn: { backgroundColor: c.action }, heart: { position: 'absolute', right: -space.s4, bottom: -space.s2, backgroundColor: c.panel, borderRadius: size.iconSmall }, mark: { ...sizes.mark }, markOn: { backgroundColor: c.action },
  log: { gap: space.s12 }, thread: { gap: space.s16 }, message: { gap: space.s4 }, answer: { marginLeft: space.s12, paddingLeft: space.s12, borderLeftWidth: size.line, borderLeftColor: c.line }, by: { flexDirection: 'row', alignItems: 'center', gap: space.s8 },
}));
