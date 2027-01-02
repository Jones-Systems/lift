// People you know, and what each of them is working toward. Who has started, one-tap cheers, a chat with replies, and the way out.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ScrollView, View } from 'react-native';
import { Composer, Talking } from '../../whole/areas/people/Composer';
import { you } from '../../whole/areas/people/Crew';
import { usePeople } from '../../whole/areas/people/Group';
import { crewLine, findGroup, friendsOf, fully, groups, hidden, isIn, messagesOf, moreGroups, myGroups, sayNames, YOU, type Friend, type Group as GroupType, type Message, type Sees, type Shared } from '../../whole/areas/people/groups';
import { PRO, waiting } from '../../whole/areas/people/Trainer';
import { sayDay, TODAY } from '../../whole/core/dates';
import { nameOf, plural } from '../../whole/core/facts';
import { useForm } from '../../whole/core/store';
import type { Params } from '../../whole/core/types';
import { Button, Field, Icon, IconButton, Tap, Txt } from '../../whole/kit';
import { makeStyles, size, space, useLook } from '../../whole/look';
import { useSpot } from '../../whole/place';
import { Inside, Line, MenuButton, Pill, Pills, Sets } from './parts';
import { Band, Mark, OneOf, Pile, turn, useWash } from './Pile';
import { at, gutter } from './tokens';
import { andList, keep as keepMine, keptBy, kinds, reasonsOf } from './why';
import { onDay } from './times';

/** What each made-up person in the sample groups is working toward, for those who tell their group. */
const wants: Record<string, string> = { jo: 'tennis', robin: 'carry', reed: 'pushup', mina: 'kids', alexandrina: 'garden', 'nina-0': 'hike', 'luis-1': 'stairs', 'ines-4': 'reach', 'omar-5': 'floor', 'ruth-6': 'steady', 'marin-0': 'stairs', 'lee-1': 'hike', 'nadia-0': 'carry', 'theo-0': 'pushup' };
const wantOf = (f: Friend) => (wants[f.id] ? kinds[wants[f.id]] : null);
export { usePeople };

/** One tap, once. It can be taken back the same way. */
function Cheer({ f, quiet }: { f: Friend; quiet?: boolean }) {
  const [kept, keep] = usePeople(), sent = kept.cheers.includes(f.id);
  return <Pill ground={!quiet} testID={`cheer-${f.id}`} icon={sent ? 'check' : 'heart'} label={sent ? 'Cheered' : 'Cheer'} spoken={sent ? `Cheer sent to ${f.name}. Take it back` : `Cheer ${f.name} on`} onPress={() => (sent ? keep({ cheers: kept.cheers.filter((x) => x !== f.id) }) : keep({ cheers: [...kept.cheers, f.id] }, `Cheer sent to ${f.name}.`))} />;
}
function PersonLine({ f, group, last }: { f: Friend; group: string; last: boolean }) {
  const { go } = useForm(), styles = useStyles(), want = wantOf(f);
  return <View style={[styles.person, !last && styles.under]}><Tap testID={`person-${f.id}`} label={`${f.name}. ${want ? `${want.title}. ` : ''}${fully(f)}`} onPress={() => go('person', { id: f.id, group, title: f.name })} style={styles.personIn}><Txt role="button">{f.name}</Txt>{want ? <Txt>{want.title}</Txt> : null}<Txt role="meta" tone="soft">{fully(f)}</Txt></Tap>{f.today === 'resting' ? null : <Cheer f={f} />}</View>;
}
const lastSaid = (m?: Message) => (m ? `${m.from}: ${m.text || m.log?.name}` : 'Say hello');
/** Someone moving right now, doing something for what they want. Only people who tell the group are ever shown. */
const mover = (list: readonly Friend[]) => { const f = list.find((x) => x.today === 'doing' && wantOf(x)) ?? list.find((x) => x.today === 'done' && wantOf(x)); return f ? { f, id: wantOf(f)!.leads[0] } : null; };

export function People() {
  const { s, go } = useForm(), [kept, keep] = usePeople(), mine = myGroups(kept), asked = moreGroups.filter((g) => g.from && !isIn(kept, g.id) && !kept.declined.includes(g.id)), ideas = waiting(s, kept.trainer), on = kept.trainer.stage === 'on';
  return <Pile testID="people" title="People" intro={mine.length ? undefined : 'Training is easier to keep up with someone beside you, even from far away.'}>
    {mine.map((g, i) => { const list = friendsOf(kept, g), who = mover(list), fresh = kept.read.includes(g.id) ? 0 : g.fresh ?? 0, moved = list.filter((f) => f.today === 'doing' || f.today === 'done').slice(0, 3); return <Band key={g.id} tone={turn[i % 3]} title={g.name} sub={crewLine(list)} big={!i} move={who?.id} live={!i} testID={`group-${g.id}`}>
      {moved.length ? <View>{moved.map((f, n) => <PersonLine key={f.id} f={f} group={g.id} last={n === moved.length - 1} />)}</View> : null}
      {list.length ? <Line testID={`chat-${g.id}`} title={fresh ? `Chat, ${fresh} new` : 'Chat'} sub={lastSaid(messagesOf(kept, g).at(-1))} last onPress={() => go('group', { id: g.id, view: 'chat' })} /> : null}
      <Pills><Pill ground testID={`open-${g.id}`} label={list.length ? 'Everyone' : 'Ask someone in'} spoken={`Open ${g.name}`} onPress={() => go('group', { id: g.id })} />{list.length ? <Pill ground testID={`share-${g.id}`} icon="share" label="Share a workout" onPress={() => go('share', { group: g.id })} /> : null}</Pills></Band>; })}
    {asked.map((g, i) => <Band key={g.id} tone={turn[(mine.length + i) % 3]} testID={`asked-${g.id}`} title={`${g.from} asked you to join ${g.name}`} sub={`${g.about} ${g.friends.length} people.`}><Pills><Pill ground testID={`look-${g.id}`} label="Have a look" onPress={() => go('join', { id: g.id })} /><Pill ground testID={`decline-${g.id}`} label="No thanks" onPress={() => keep({ declined: [...kept.declined, g.id] }, 'Invitation removed. Nobody is told.')} /></Pills></Band>)}
    <Band tone={mine.length ? 'white' : 'aqua'} title={mine.length ? 'Another group' : 'Start with one or two people'} sub="Start your own, or come in with a code from a friend."><Pills><Pill ground={!mine.length} testID="group-new" icon="plus" label="Start or join" onPress={() => go('find-group')} /></Pills></Band>
    <Band tone={mine.length ? 'paper' : 'sun'} title={on ? PRO.name : 'A trainer or therapist'} sub={on ? (ideas ? `${plural(ideas, 'suggestion')} for you. Nothing changes until you say yes.` : `${PRO.job}. Nothing waits for you.`) : kept.trainer.stage === 'sent' ? 'Your link is waiting to be opened.' : 'Someone you already work with can follow along and suggest changes. Nothing changes until you say yes.'}><Pills><Pill ground testID="people-trainer" label={on ? 'Open' : kept.trainer.stage === 'sent' ? 'See the link' : 'Let someone in'} onPress={() => go('trainer')} /></Pills></Band>
  </Pile>;
}

/* ---------------- one group ---------------- */

const Gone = () => { const { go } = useForm(); return <Pile title="You’re not in this group"><Band tone="aqua"><Pills><Pill ground label="Find a group" onPress={() => go('find-group')} /></Pills></Band></Pile>; };
type View2 = 'together' | 'chat';
function Which({ now, fresh, onNow }: { now: View2; fresh: number; onNow: (x: View2) => void }) { const { roomy } = useLook(); return <OneOf quiet label="Show" testID="group-view" value={now} options={[{ id: 'together' as const, label: roomy ? 'All' : 'Everyone' }, { id: 'chat' as const, label: fresh && now !== 'chat' ? `Chat, ${fresh} new` : 'Chat' }]} onChange={onNow} />; }
export function Group({ p }: { p: Params }) {
  const [kept] = usePeople(), g = findGroup(kept, p.id), [view, setView] = useState<View2>(p.view === 'chat' ? 'chat' : 'together'); if (!g || !isIn(kept, g.id)) return <Gone />;
  const which = <Which now={view} fresh={kept.read.includes(g.id) ? 0 : g.fresh ?? 0} onNow={setView} />;
  return view === 'chat' ? <Chat group={g} which={which} /> : <Together group={g} which={which} />;
}
const SOME = 5;
function Together({ group, which }: { group: GroupType; which: ReactNode }) {
  const { s, go } = useForm(), styles = useStyles(), [kept] = usePeople(), [all, setAll] = useState(false), list = friendsOf(kept, group), shown = all || list.length <= SOME + 1 ? list : list.slice(0, SOME), who = mover(list), logs = messagesOf(kept, group).filter((m) => m.log).reverse().slice(0, 3);
  return <Pile testID="group" title={group.name} intro={group.about}>
    <Band>{which}</Band>
    {list.length ? <Band tone="aqua" title={crewLine(list)} move={who?.id} live testID="together"><View>{shown.map((f, i) => <PersonLine key={f.id} f={f} group={group.id} last={i === shown.length - 1} />)}</View>{shown.length < list.length ? <Pills><Pill ground testID="everyone" label={`All ${list.length}`} onPress={() => setAll(true)} /></Pills> : null}</Band> : <Band tone="aqua" title="Ask someone in"><Invite group={group} /></Band>}
    <Band tone="sun" title="You, as they see you"><AsTheySeeYou group={group.id} sees={kept.sees[group.id] ?? hidden} /><Pills><Pill ground testID="what-they-see" label="Change what they see" onPress={() => go('group-manage', { id: group.id })} /></Pills></Band>
    {list.length ? <Band tone="leaf" title={logs.length ? 'Shared workouts' : 'Nobody has shared a workout yet'}>{logs.map((m) => <View key={m.id} style={styles.log}><Txt role="bodyStrong">{`${m.from === YOU ? s.profile.name || YOU : m.from}, ${onDay(m.log!.date)}`}</Txt><Log log={m.log!} /></View>)}<Pills><Pill ground testID="first-share" icon="share" label="Share yours" onPress={() => go('share', { group: group.id })} /></Pills></Band> : null}
    <Band><Pills><Pill testID="group-manage" icon="settings-2" label="Manage this group" onPress={() => go('group-manage', { id: group.id })} /></Pills></Band>
  </Pile>;
}
/** A workout as it was: every movement, every set. */
export function Log({ log, first = 2, bare }: { log: Shared; first?: number; /** Its name already stands above it. */ bare?: boolean }) {
  const styles = useStyles(), [all, setAll] = useState(false), more = log.moves.length - first, shown = all || more <= 0 ? log.moves : log.moves.slice(0, first);
  return <View style={styles.logIn}>{bare || (log.moves.length === 1 && nameOf(log.moves[0].id) === log.name) ? null : <Txt role="meta" tone="soft">{log.name}</Txt>}{shown.map((m, i) => <View key={`${m.id}-${i}`}><Txt>{nameOf(m.id)}</Txt><Sets small id={m.id} sets={m.sets} /></View>)}{log.noWeights ? <Txt role="meta" tone="soft">Weights left out.</Txt> : null}{more > 0 ? <Tap label={all ? 'Show less' : `Show ${plural(more, 'more movement')}`} onPress={() => setAll(!all)} style={styles.more}><Txt role="bodyStrong" tone="action">{all ? 'Show less' : `${plural(more, 'more movement')}`}</Txt></Tap> : null}</View>;
}

/* ---------------- the chat ---------------- */

const REPLIES = 2;
/** What people say, each with its replies on one soft sheet. Your own are in color. */
function Chat({ group, which }: { group: GroupType; which: ReactNode }) {
  const { go, back } = useForm(), styles = useStyles(), { calm, roomy } = useLook(), spot = useSpot(), [kept, keep] = usePeople(), [words, setWords] = useState(''), [answer, setAnswer] = useState<{ to: string; words: string } | null>(null), [talking, setTalking] = useState(false), [high, setHigh] = useState<number>(size.button), scroll = useRef<ScrollView>(null), seen = useRef(0);
  const all = messagesOf(kept, group), tops = all.filter((m) => !m.to), to = all.find((m) => m.id === answer?.to);
  useEffect(() => { if (!kept.read.includes(group.id)) keep({ read: [...kept.read, group.id] }); });
  const send = (text: string, under?: string) => { keep({ sent: [...kept.sent, { id: `you-${kept.sent.length}`, group: group.id, from: YOU, day: TODAY, time: 'Now', text, to: under }] }); if (under) setAnswer(null); else { setWords(''); setTalking(false); } };
  return <View testID="group" style={styles.page}>
    <View style={[styles.top, { paddingTop: spot.top }]}><View style={styles.bar}><IconButton bare icon="chevron-left" label="Back" testID="back" onPress={back} />{roomy ? <View style={styles.grow}>{which}</View> : <Txt role="sectionTitle" accessibilityRole="header" numberOfLines={1} style={styles.grow}>{group.name}</Txt>}<MenuButton /></View>{roomy ? null : <View style={styles.which}>{which}</View>}</View>
    <ScrollView ref={scroll} testID="chat" keyboardShouldPersistTaps="handled" style={styles.grow} contentContainerStyle={[styles.threads, { paddingBottom: high + space.s16 }]} onContentSizeChange={() => { if (tops.length !== seen.current) scroll.current?.scrollToEnd({ animated: seen.current > 0 && !calm }); seen.current = tops.length; }}>
      {tops.length ? tops.map((m, i) => <View key={m.id} style={styles.thread}>{i && tops[i - 1].day === m.day ? null : <Txt role="caption" tone="soft" style={styles.day}>{sayDay(m.day)}</Txt>}<Thread m={m} replies={all.filter((x) => x.to === m.id)} group={group.id} answering={to?.id === m.id} onReply={() => setAnswer({ to: m.id, words: '' })} /></View>)
        : <View style={styles.hello}><Txt role="sectionTitle">Say hello</Txt><Txt>Nobody has written yet. A short hello is enough.</Txt></View>}
    </ScrollView>
    <View onLayout={(e) => setHigh(e.nativeEvent.layout.height)} style={[styles.write, { paddingBottom: spot.bottom - space.s12 }]}>
      {to ? <><Txt role="meta" tone="soft" numberOfLines={1}>{`To ${to.from}: ${to.text || to.log?.name}`}</Txt><Composer key={to.id} testID="reply" focus label={`Reply to ${to.from}`} value={answer!.words} onChange={(text) => setAnswer({ to: to.id, words: text })} onSend={(text) => send(text, to.id)} leading={<IconButton icon="x" label="Stop replying" testID="reply-stop" onPress={() => setAnswer(null)} />} /></>
        : talking ? <Talking testID="group" sample="Nice work, see you Friday" onSend={send} onClose={() => setTalking(false)} /> : <Composer testID="group" label={`Message ${group.name}`} placeholder="Message" value={words} onChange={setWords} onSend={send} onTalk={() => setTalking(true)} leading={<IconButton icon="plus" label="Add a workout" testID="chat-add" onPress={() => go('chat-add', { group: group.id })} />} />}</View>
  </View>;
}
function Thread({ m, replies, group, answering, onReply }: { m: Message; replies: Message[]; group: string; answering: boolean; onReply: () => void }) {
  const styles = useStyles(), [all, setAll] = useState(false), own = m.from === YOU, tone = useWash(own ? 'aqua' : 'white'), yours = replies.some((x) => x.time === 'Now'), open = all || yours || replies.length <= REPLIES, shown = open ? replies : replies.slice(0, REPLIES);
  return <View style={[styles.slab, { backgroundColor: tone }, answering && styles.answering]}><Said m={m} group={group} onReply={onReply} />
    {shown.map((x) => <View key={x.id} style={styles.reply}><Said m={x} group={group} /></View>)}
    {open ? null : <Tap testID="more-replies" label={`Show ${plural(replies.length - REPLIES, 'more reply', 'more replies')}`} onPress={() => setAll(true)} style={styles.more}><Txt role="bodyStrong" tone="action">{plural(replies.length - REPLIES, 'more reply', 'more replies')}</Txt></Tap>}</View>;
}
function Said({ m, group, onReply }: { m: Message; group: string; onReply?: () => void }) {
  const { s, go } = useForm(), styles = useStyles(), [kept, keep] = usePeople(), own = m.from === YOU, liked = kept.liked.includes(m.id), cheers = [...(m.cheers ?? []), ...(liked ? [YOU] : [])];
  return <View style={styles.said}><View style={styles.who}><Txt role="bodyStrong">{own ? s.profile.name || YOU : m.from}</Txt><Txt role="caption" tone="soft">{m.time}</Txt></View>
    {m.text ? <Txt>{m.text}</Txt> : null}{m.log ? <Log log={m.log} first={1} /> : null}
    <View style={styles.acts}>{own ? cheers.length ? <Txt role="meta" tone="soft">{`${sayNames(cheers)} cheered`}</Txt> : null : <Tap testID={`like-${m.id}`} label={`${liked ? 'Take back your cheer for' : 'Cheer'} ${m.from}’s message`} chosen={liked} onPress={() => keep({ liked: liked ? kept.liked.filter((x) => x !== m.id) : [...kept.liked, m.id] })} style={styles.act}><Icon name="heart" tone={liked ? 'action' : 'soft'} box={size.iconSmall} /><Txt role="meta" tone={liked ? 'action' : 'soft'}>{cheers.length ? sayNames(cheers) : 'Cheer'}</Txt></Tap>}
      {onReply ? <Tap testID={`reply-${m.id}`} label={`Reply to ${m.from}`} onPress={onReply} style={styles.act}><Txt role="meta" tone="action">Reply</Txt></Tap> : null}
      <Tap testID={`more-${m.id}`} label={own ? 'Delete your message' : `Report or block ${m.from}`} onPress={() => go('message', { id: m.id, group })} style={styles.act}><Icon name="ellipsis" tone="soft" box={size.iconSmall} /></Tap></View></View>;
}

/* ---------------- what they see, and the way out ---------------- */

const useTells = (group: string) => { const { s, set } = useForm(), on = (keptBy(s).tells ?? ['movers']).includes(group); return [on, (next: boolean) => set((f) => { const now = (keptBy(f).tells ?? ['movers']).filter((x) => x !== group); return keepMine(f, { tells: next ? [...now, group] : now }); })] as const; };
/** The very lines the others read about you, as they change. */
function AsTheySeeYou({ group, sees, tells }: { group: string; sees: Sees; tells?: boolean }) {
  const { s } = useForm(), [told] = useTells(group), me = you(s), why = (tells ?? told) ? reasonsOf(s).map((r) => r.about) : [], seen = { ...me, week: sees.week ? me.week : null, today: sees.started ? me.today : undefined };
  return <View accessible testID="as-they-see"><Txt role="button">{s.profile.name || 'Your name'}</Txt>{why.length ? <Txt>{`Training for ${andList(why)}`}</Txt> : null}<Txt role="meta" tone="soft">{fully(seen)}</Txt></View>;
}
function SeesMarks({ value, onChange, tells, onTells }: { value: Sees; onChange: (next: Partial<Sees>) => void; tells: boolean; onTells: (on: boolean) => void }) {
  return <View><Mark role="switch" testID="sees-started" title="When you start and finish" on={value.started} onPress={() => onChange({ started: !value.started })} /><Mark role="switch" testID="sees-week" title="How your week is going" sub="Like 1 of 3. Never a weight." on={value.week} onPress={() => onChange({ week: !value.week })} /><Mark role="switch" testID="sees-why" title="What you’re working toward" sub="Your reasons, never your check-ins" on={tells} last onPress={() => onTells(!tells)} /></View>;
}
function Invite({ group }: { group: GroupType }) {
  const { say } = useForm(), code = `${group.name.replace(/[^a-z]/gi, '').slice(0, 5).toUpperCase() || 'FORM'}-2746`;
  return <><Txt>Send a friend this code. They choose what you see of them.</Txt><Txt role="value" digits selectable testID="invite-code">{code}</Txt><Pills><Pill ground testID="invite-copy" icon="copy" label="Copy the code" onPress={() => say('Code copied (sample).')} /></Pills></>;
}
export function Manage({ p }: { p: Params }) {
  const { home, go } = useForm(), [kept, keep] = usePeople(), [tells, setTells] = useTells(p.id), g = findGroup(kept, p.id); if (!g || !isIn(kept, g.id)) return <Gone />;
  const sees = kept.sees[g.id] ?? hidden, muted = kept.muted.includes(g.id), blocked = g.friends.filter((f) => kept.blocked.includes(f.name)), list = friendsOf(kept, g);
  return <Pile testID="manage" over={g.name} title="What they see, and who is in">
    <Band tone="aqua" title="They see"><AsTheySeeYou group={g.id} sees={sees} /><SeesMarks value={sees} onChange={(next) => keep({ sees: { ...kept.sees, [g.id]: { ...sees, ...next } } })} tells={tells} onTells={setTells} /><Txt role="meta">A workout is only shared when you send it. They never see your body weight, health answers or talks with Coach.</Txt></Band>
    <Band tone="sun" title="Ask someone in"><Invite group={g} /></Band>
    <Band tone="leaf" title={list.length ? 'People' : 'Only you so far'}><View>{list.map((f, i) => <Line key={f.id} testID={`manage-${f.id}`} title={f.name} sub="Block or report" last={i === list.length - 1 && !blocked.length} onPress={() => go('person', { id: f.id, group: g.id, title: f.name })} />)}{blocked.map((f, i) => <Line key={f.id} title={f.name} sub="Blocked" last={i === blocked.length - 1} right={<Pill ground testID={`unblock-${f.id}`} label="Unblock" spoken={`Unblock ${f.name}`} onPress={() => keep({ blocked: kept.blocked.filter((x) => x !== f.name) }, `You and ${f.name} can see each other again.`)} />} />)}</View></Band>
    <Band><Mark role="switch" testID="mute" title="Tell me about new messages" sub={muted ? 'Quiet. You can still read them here.' : null} on={!muted} last onPress={() => keep({ muted: muted ? kept.muted.filter((x) => x !== g.id) : [...kept.muted, g.id] })} /><Button kind="stop" icon="log-out" label={`Leave ${g.name}`} testID="leave-group" onPress={() => { home('people'); keep({ left: [...kept.left, g.id], joined: kept.joined.filter((x) => x !== g.id) }, `You left ${g.name}.`); }} /></Band>
  </Pile>;
}

/* ---------------- one person, one message ---------------- */

const REASONS = ['Advice that could hurt someone', 'Unkind or rude', 'Selling something', 'Something else'];
function Report({ about, onSend }: { about: string; onSend: () => void }) {
  const [why, setWhy] = useState('');
  return <><Txt role="bodyStrong">{`What is wrong with ${about}?`}</Txt><View>{REASONS.map((x, i) => <Mark key={x} testID={`reason-${i}`} title={x} on={why === x} last={i === REASONS.length - 1} onPress={() => setWhy(x)} />)}</View><Txt role="meta" tone="soft">A person at Form reads it. They aren’t told who sent it. If someone is in danger, call 911 first.</Txt><Button label="Send report" testID="report-send" disabled={!why} onPress={onSend} /></>;
}
const useBlock = () => { const { back } = useForm(), [kept, keep] = usePeople(); return (name: string) => { back(); keep({ blocked: [...kept.blocked, name] }, `${name} is blocked. They aren’t told.`); }; };
export function Person({ p }: { p: Params }) {
  const { back, say } = useForm(), [kept] = usePeople(), [report, setReport] = useState(false), block = useBlock(), f = findGroup(kept, p.group)?.friends.find((x) => x.id === p.id), logs = f ? messagesOf(kept, findGroup(kept, p.group)!).filter((m) => m.from === f.name && m.log) : []; if (!f) return <Inside><Txt>This person is not in the group.</Txt></Inside>;
  const want = wantOf(f);
  return <Inside testID="person-sheet">{report ? <Report about={f.name} onSend={() => { back(); say('Report sent (sample). Thank you.'); }} /> : <>
    <View>{p.title ? null : <Txt role="exerciseTitle">{f.name}</Txt>}{want ? <Txt>{want.title}</Txt> : null}<Txt tone="soft">{fully(f)}</Txt></View>
    {f.today === 'resting' ? null : <Pills><Cheer quiet f={f} /></Pills>}
    {logs[0] ? <View><Txt role="bodyStrong">{`Shared ${onDay(logs[0].log!.date)}`}</Txt><Log log={logs[0].log!} first={1} /></View> : null}
    <View><Line testID="block" title={`Block ${f.name}`} sub="You stop seeing each other, in every group" plain onPress={() => block(f.name)} /><Line testID="report" tone="stop" title={`Report ${f.name}`} plain last onPress={() => setReport(true)} /></View></>}</Inside>;
}
export function MessageSheet({ p }: { p: Params }) {
  const { back } = useForm(), [kept, keep] = usePeople(), [report, setReport] = useState(false), block = useBlock(), g = findGroup(kept, p.group), m = g ? messagesOf(kept, g).find((x) => x.id === p.id) : undefined;
  if (!m) return <Inside><Txt>This message is gone.</Txt></Inside>;
  if (m.from === YOU) return <Inside testID="message-sheet"><Txt tone="soft">{m.text || 'A shared workout'}</Txt><Button kind="stop" icon="trash-2" label="Delete for everyone" testID="delete-message" onPress={() => { back(); keep({ sent: kept.sent.filter((x) => x.id !== m.id) }, 'Message deleted.'); }} /></Inside>;
  return <Inside testID="message-sheet"><Txt tone="soft">{`${m.from}: ${m.text}`}</Txt>{report ? <Report about="this message" onSend={() => { back(); keep({ reported: [...kept.reported, m.id] }, 'Reported and hidden (sample).'); }} /> : <View><Line testID="report" tone="stop" title="Report this message" sub="You won’t see it again" plain onPress={() => setReport(true)} /><Line testID="block" title={`Block ${m.from}`} sub="You stop seeing each other, in every group" plain last onPress={() => block(m.from)} /></View>}</Inside>;
}

/* ---------------- joining and starting ---------------- */

export function FindGroup() {
  const { go, back } = useForm(), [kept, keep] = usePeople(), [name, setName] = useState(''), [code, setCode] = useState(''), [wrong, setWrong] = useState(false), open = [...groups, ...moreGroups].filter((g) => (g.open || g.from || kept.left.includes(g.id)) && !isIn(kept, g.id));
  const make = () => { const id = `own-${kept.made.length + 1}`, called = name.trim(); if (!called) return; keep({ made: [...kept.made, { id, name: called, friends: [], messages: [] }], sees: { ...kept.sees, [id]: { started: true, week: false } } }); back(); go('group', { id }); };
  const enter = () => { const found = open.find((g) => g.id === 'sunday'); if (found && /^sunda-?2746$/i.test(code.trim())) go('join', { id: found.id }); else setWrong(true); };
  return <Pile testID="find-group" title="Start or join a group">
    <Band tone="aqua" title="Start your own" sub="Friends, family, or people from work. Only people you ask can come in."><Field hideLabel label="Name of the group" placeholder="Name of the group" value={name} onChangeText={setName} onSubmitEditing={make} maxLength={40} testID="group-name" /><Button label="Start the group" testID="group-make" disabled={!name.trim()} onPress={make} /></Band>
    <Band tone="sun" title="Come in with a code"><Field hideLabel label="Code from a friend" placeholder="Code from a friend" autoCapitalize="characters" value={code} onChangeText={(x) => { setCode(x); setWrong(false); }} onSubmitEditing={enter} testID="group-code" />{wrong ? <Txt accessibilityLiveRegion="polite">No group has that code. Check it with your friend. In this preview, try SUNDA-2746.</Txt> : null}{code.trim() ? <Pills><Pill ground testID="group-look" label="Find the group" onPress={enter} /></Pills> : null}</Band>
    {open.length ? <Band tone="leaf" title="Groups you can join"><View>{open.map((g, i) => <Line key={g.id} testID={`open-${g.id}`} title={g.name} sub={`${g.about ?? ''} ${plural(g.friends.length, 'person', 'people')}.`.trim()} last={i === open.length - 1} onPress={() => go('join', { id: g.id })} />)}</View><Txt role="meta">A person at Form looks after the open groups.</Txt></Band> : null}
  </Pile>;
}
/** Nothing of someone's shows in a new group until they turn it on here. */
export function Join({ p }: { p: Params }) {
  const { back, go, change } = useForm(), [kept] = usePeople(), [sees, setSees] = useState<Sees>(hidden), [tells, setTells] = useState(false), g = findGroup(kept, p.id);
  if (!g) return <Inside><Txt>This group is gone.</Txt></Inside>;
  if (isIn(kept, g.id)) return <Inside><Txt>{`You’re in ${g.name}.`}</Txt><Button label="Open it" onPress={() => go('group', { id: g.id })} /></Inside>;
  const join = () => { back(); change(`You’re in ${g.name}.`, (f) => keepMine({ ...f, areas: { ...f.areas, people: { ...kept, joined: [...kept.joined.filter((x) => x !== g.id), g.id], left: kept.left.filter((x) => x !== g.id), sees: { ...kept.sees, [g.id]: sees } } } }, { tells: [...(keptBy(f).tells ?? ['movers']).filter((x) => x !== g.id), ...(tells ? [g.id] : [])] })); go('group', { id: g.id }); };
  return <Inside testID="join-sheet" foot={<Button label={`Join ${g.name}`} testID="join-yes" onPress={join} />}>
    <View><Txt role="exerciseTitle">{g.name}</Txt><Txt>{[g.from ? `${g.from} asked you in.` : '', g.about].filter(Boolean).join(' ')}</Txt><Txt tone="soft">{`${sayNames(g.friends.map((f) => f.name), 4)} are here.${g.open ? ' It’s an open group, so you may not know them. You can block or report anyone.' : ''}`}</Txt></View>
    <View><Txt role="bodyStrong">What may they see of you?</Txt><SeesMarks value={sees} onChange={(next) => setSees({ ...sees, ...next })} tells={tells} onTells={setTells} /></View>
    <View><Txt role="meta" tone="soft">They would see</Txt><AsTheySeeYou group={g.id} sees={sees} tells={tells} /></View>
  </Inside>;
}
const useStyles = makeStyles(({ c }) => ({
  grow: { flex: 1, minWidth: 0 }, page: { flex: 1, backgroundColor: c.page }, person: { flexDirection: 'row', alignItems: 'center', gap: space.s12 }, personIn: { flex: 1, minWidth: 0, ...at.rowPad, minHeight: size.target }, under: { borderBottomWidth: at.line, borderBottomColor: c.stageDeep },
  log: { gap: space.s4, paddingBottom: space.s8 }, logIn: { gap: space.s8 }, more: { minHeight: size.target, justifyContent: 'center', alignSelf: 'flex-start' },
  top: { paddingBottom: space.s12, backgroundColor: c.page }, bar: { flexDirection: 'row', alignItems: 'center', gap: space.s4, paddingHorizontal: gutter - space.s12 }, which: { paddingHorizontal: gutter, paddingTop: space.s4 },
  threads: { paddingHorizontal: space.s8, gap: space.s8 }, thread: { gap: space.s8 }, day: { textAlign: 'center' as const, paddingTop: space.s8 }, slab: { borderRadius: at.sheetRound, paddingHorizontal: gutter - space.s8, paddingTop: space.s16, paddingBottom: space.s4, borderWidth: at.line, borderColor: c.panel }, answering: { borderColor: c.action }, reply: { marginLeft: space.s20, borderTopWidth: at.line, borderTopColor: c.stageDeep, paddingTop: space.s12 },
  said: { gap: space.s4 }, who: { flexDirection: 'row', alignItems: 'baseline', gap: space.s8 }, acts: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: space.s16 }, act: { minHeight: size.target, flexDirection: 'row', alignItems: 'center', gap: space.s4, minWidth: size.target - space.s8 }, hello: { padding: gutter, gap: space.s8 },
  write: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: gutter, paddingTop: space.s12, gap: space.s4, backgroundColor: c.page },
}));
