// One group. Together: who is here, who has started, what was shared. Chat: what people say. Manage: what they see of you, and the way out.
import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { plural } from '../../core/facts';
import { useForm } from '../../core/store';
import type { Params } from '../../core/types';
import { Button, Empty, Field, IconButton, Note, Page, Row, Rows, Section, Segments, SheetBody, Stack, Toggle, Txt } from '../../kit';
import { makeStyles, size, space, useLook } from '../../look';
import { useSpot } from '../../place';
import { Chat } from './Chat';
import { CrewWords, PersonLine, you } from './Crew';
import { Face } from './Face';
import { findGroup, friendsOf, fully, groups, hidden, isIn, messagesOf, moreGroups, movedToday, peopleStart, sayNames, YOU, type Group as GroupType, type Sees } from './groups';
import { LogCard } from './LogCard';

const SOME = 5;
export const usePeople = () => useForm().mine('people', peopleStart);
const Gone = () => { const { go } = useForm(); return <Page title="Group"><Empty title="You’re not in this group" action="Find a group" onAction={() => go('find-group')} /></Page>; };

export function Group({ p }: { p: Params }) {
  const { go, back } = useForm(), styles = useStyles(), { roomy, narrow } = useLook(), { top, canBack } = useSpot(), [kept] = usePeople(), g = findGroup(kept, p.id), [view, setView] = useState<'together' | 'chat'>(p.view === 'chat' ? 'chat' : 'together');
  if (!g || !isIn(kept, g.id)) return <Gone />;
  const fresh = kept.read.includes(g.id) ? 0 : g.fresh ?? 0, pick = <Segments label="Show" testID="group-view" options={[{ id: 'together', label: 'Together' }, { id: 'chat', label: fresh ? `Chat (${fresh} new)` : 'Chat' }]} value={view} onChange={setView} />;
  return <View testID="group" style={styles.page}>
    <View style={[styles.head, { paddingTop: top }]}>
      <View style={styles.bar}>{canBack ? <IconButton icon="chevron-left" label="Back" testID="back" onPress={back} /> : null}<View style={styles.grow}><Txt role="sectionTitle" accessibilityRole="header" numberOfLines={2}>{g.name}</Txt>{roomy ? null : <Txt role="caption" tone="soft">{plural(friendsOf(kept, g).length + 1, 'person', 'people')}</Txt>}</View>
        {roomy || narrow ? <IconButton icon="settings-2" label="Manage this group" testID="group-manage" onPress={() => go('group-manage', { id: g.id })} /> : <Button small kind="quiet" icon="settings-2" label="Manage" testID="group-manage" onPress={() => go('group-manage', { id: g.id })} />}</View>
      {roomy ? null : pick}
    </View>
    {view === 'chat' ? <Chat group={g} head={roomy ? pick : undefined} /> : <Together group={g} head={roomy ? pick : undefined} onChat={() => setView('chat')} />}
  </View>;
}
function Together({ group, head, onChat }: { group: GroupType; head?: React.ReactNode; onChat: () => void }) {
  const { s, go } = useForm(), styles = useStyles(), { bottom } = useSpot(), [kept] = usePeople(), [all, setAll] = useState(false), me = you(s), friends = friendsOf(kept, group), shown = all || friends.length <= SOME + 1 ? friends : friends.slice(0, SOME), sees = kept.sees[group.id] ?? hidden;
  const logs = messagesOf(kept, group).filter((m) => m.log).reverse();
  return <ScrollView testID="together" contentContainerStyle={[styles.room, { paddingBottom: bottom }]}>{head}
    <View style={styles.top}><CrewWords group={group} friends={friends} me={me} />
      <Rows label="People">{shown.map((f) => <PersonLine key={f.id} f={f} onPress={() => go('person', { id: f.id, group: group.id })} />)}<PersonLine f={me} /></Rows>
      {shown.length < friends.length ? <Button small kind="quiet" testID="everyone" label={`Show all ${friends.length + 1}`} onPress={() => setAll(true)} style={styles.start} /> : null}
      <Button small kind="plain" icon={sees.started || sees.week ? 'eye' : 'eye-off'} testID="what-they-see" label={sayes(sees)} onPress={() => go('group-manage', { id: group.id })} style={styles.link} /></View>
    {friends.length ? <Section title="Shared workouts" action={logs.length ? 'Share yours' : undefined} onAction={() => go('share', { group: group.id })}>
      {logs.length ? <Stack gap="s16">{logs.slice(0, 3).map((m) => <LogCard key={m.id} name={`${m.from === YOU ? YOU : m.from}: ${m.log!.name}`} date={m.log!.date} moves={m.log!.moves} first={1} note={m.log!.noWeights ? 'Weights left out' : undefined} />)}</Stack> : <><Txt tone="soft">Nobody has shared one yet.</Txt><Button small kind="quiet" icon="share" label="Share a workout" testID="first-share" onPress={() => go('share', { group: group.id })} style={styles.start} /></>}
    </Section> : <Section title="Ask someone in"><Invite group={group} /></Section>}
    <Button kind="quiet" icon="message-circle" label="Open the chat" onPress={onChat} />
  </ScrollView>;
}
const sayes = (x: Sees) => (x.started && x.week ? 'They see your starts and your week' : x.started ? 'They see when you start' : x.week ? 'They see your week' : 'They see only your name');

/* ---------------- what they see, and the way out ---------------- */

function SeesRows({ value, onChange }: { value: Sees; onChange: (next: Partial<Sees>) => void }) {
  return <Rows><Toggle testID="sees-started" title="When you start and finish" on={value.started} onChange={(started) => onChange({ started })} /><Toggle testID="sees-week" title="How your week is going" sub="Like 1 of 3. Never a weight." on={value.week} onChange={(week) => onChange({ week })} /></Rows>;
}
/** The very line the others read about you, as it changes. */
function AsTheySeeYou({ sees }: { sees: Sees }) {
  const { s } = useForm(), styles = useStyles(), me = you(s), seen = { ...me, name: s.profile.name || 'Your name', week: sees.week ? me.week : null, today: sees.started ? me.today : undefined };
  return <View accessible accessibilityLabel={`They see: ${seen.name}. ${fully(seen)}`} testID="as-they-see" style={styles.seen}><Face box="small" name={seen.name} week={seen.week} on={movedToday(seen)} /><View style={styles.grow}><Txt role="caption" tone="soft">What they see now</Txt><Txt role="bodyStrong">{seen.name}</Txt><Txt role="meta" tone="soft">{fully(seen)}</Txt></View></View>;
}
function Invite({ group }: { group: GroupType }) {
  const { say } = useForm(), styles = useStyles(), code = `${group.name.replace(/[^a-z]/gi, '').slice(0, 5).toUpperCase() || 'FORM'}-2746`;
  return <View style={styles.invite}><Txt>Send a friend this code. They choose what you see of them.</Txt><Txt role="value" digits selectable testID="invite-code">{code}</Txt><Button small kind="quiet" icon="copy" label="Copy the code" testID="invite-copy" onPress={() => say('Code copied (sample).')} style={styles.start} /></View>;
}
export function Manage({ p }: { p: Params }) {
  const { home } = useForm(), [kept, keep] = usePeople(), g = findGroup(kept, p.id); if (!g || !isIn(kept, g.id)) return <Gone />;
  const sees = kept.sees[g.id] ?? hidden, muted = kept.muted.includes(g.id), set = (next: Partial<Sees>) => keep({ sees: { ...kept.sees, [g.id]: { ...sees, ...next } } }), blocked = g.friends.filter((f) => kept.blocked.includes(f.name));
  return <Page testID="manage" kicker={g.name} title="Manage">
    <Section title="What this group sees of you"><AsTheySeeYou sees={sees} /><SeesRows value={sees} onChange={set} /><Txt role="meta" tone="soft">A workout is only shared when you send it. They never see your body weight, health answers or talks with Coach.</Txt></Section>
    <Section title="Messages"><Rows><Toggle testID="mute" title="Tell me about new messages" sub={muted ? 'Quiet. You can still read them here.' : undefined} on={!muted} onChange={(on) => keep({ muted: on ? kept.muted.filter((x) => x !== g.id) : [...kept.muted, g.id] })} /></Rows></Section>
    <Section title="Ask someone in"><Invite group={g} /></Section>
    <Section title="People"><Rows>{friendsOf(kept, g).map((f) => <PersonRow key={f.id} id={f.id} name={f.name} group={g.id} />)}{blocked.map((f) => <Row key={f.id} title={f.name} sub="Blocked" right={<Button small kind="quiet" label="Unblock" testID={`unblock-${f.id}`} onPress={() => keep({ blocked: kept.blocked.filter((x) => x !== f.name) }, `You and ${f.name} can see each other again.`)} />} />)}</Rows>{g.friends.length ? null : <Txt tone="soft">Only you so far.</Txt>}</Section>
    <Button kind="stop" icon="log-out" label={`Leave ${g.name}`} testID="leave-group" onPress={() => { home('people'); keep({ left: [...kept.left, g.id], joined: kept.joined.filter((x) => x !== g.id) }, `You left ${g.name}.`); }} />
  </Page>;
}
const PersonRow = ({ id, name, group }: { id: string; name: string; group: string }) => { const { go } = useForm(); return <Row left={<Face box="tiny" name={name} />} title={name} sub="Block or report" testID={`manage-${id}`} onPress={() => go('person', { id, group })} />; };

/* ---------------- about one person, or one message ---------------- */

const REASONS = ['Advice that could hurt someone', 'Unkind or rude', 'Selling something', 'Something else'];
function Report({ about, onSend }: { about: string; onSend: (reason: string) => void }) {
  const [reason, setReason] = useState('');
  return <Stack gap="s16"><Txt>{`What is wrong with ${about}?`}</Txt><Rows label="Reason">{REASONS.map((x) => <Row key={x} role="radio" title={x} chosen={reason === x} testID={`reason-${REASONS.indexOf(x)}`} onPress={() => setReason(x)} />)}</Rows>
    <Txt role="meta" tone="soft">A person at Form reads it. They aren’t told who sent it. If someone is in danger, call 911 first.</Txt><Button label="Send report" testID="report-send" disabled={!reason} onPress={() => onSend(reason)} /></Stack>;
}
const useBlock = () => { const { back } = useForm(), [kept, keep] = usePeople(); return (name: string) => { back(); keep({ blocked: [...kept.blocked, name] }, `${name} is blocked. They aren’t told.`); }; };
export function Person({ p }: { p: Params }) {
  const { back, say } = useForm(), styles = useStyles(), [kept] = usePeople(), [report, setReport] = useState(false), block = useBlock(), f = findGroup(kept, p.group)?.friends.find((x) => x.id === p.id); if (!f) return <SheetBody><Empty title="This person is not in the group" /></SheetBody>;
  return <SheetBody testID="person-sheet"><View style={styles.who}><Face name={f.name} week={f.week} on={movedToday(f)} /><View style={styles.grow}><Txt role="sectionTitle">{f.name}</Txt><Txt tone="soft">{fully(f)}</Txt></View></View>
    {report ? <Report about={f.name} onSend={() => { back(); say('Report sent (sample). Thank you.'); }} /> : <Rows><Row icon="ban" title={`Block ${f.name}`} sub="You stop seeing each other, in every group" plain testID="block" onPress={() => block(f.name)} /><Row icon="flag" tone="stop" title={`Report ${f.name}`} testID="report" onPress={() => setReport(true)} /></Rows>}
  </SheetBody>;
}
export function MessageSheet({ p }: { p: Params }) {
  const { back } = useForm(), [kept, keep] = usePeople(), [report, setReport] = useState(false), block = useBlock(), g = findGroup(kept, p.group), m = g ? messagesOf(kept, g).find((x) => x.id === p.id) : undefined;
  if (!m) return <SheetBody><Empty title="This message is gone" /></SheetBody>;
  if (m.from === YOU) return <SheetBody testID="message-sheet"><Txt tone="soft">{m.text || 'A shared workout'}</Txt><Button kind="stop" icon="trash-2" label="Delete for everyone" testID="delete-message" onPress={() => { back(); keep({ sent: kept.sent.filter((x) => x.id !== m.id) }, 'Message deleted.'); }} /></SheetBody>;
  return <SheetBody testID="message-sheet"><Txt tone="soft">{`${m.from}: ${m.text}`}</Txt>
    {report ? <Report about="this message" onSend={() => { back(); keep({ reported: [...kept.reported, m.id] }, 'Reported and hidden (sample).'); }} /> : <Rows><Row icon="flag" tone="stop" title="Report this message" sub="You won’t see it again" testID="report" onPress={() => setReport(true)} /><Row icon="ban" title={`Block ${m.from}`} sub="You stop seeing each other, in every group" plain testID="block" onPress={() => block(m.from)} /></Rows>}
  </SheetBody>;
}

/* ---------------- joining and starting ---------------- */

export function FindGroup() {
  const { go, back } = useForm(), styles = useStyles(), [kept, keep] = usePeople(), [name, setName] = useState(''), [code, setCode] = useState(''), [wrong, setWrong] = useState(false), open = [...groups, ...moreGroups].filter((g) => (g.open || g.from || kept.left.includes(g.id)) && !isIn(kept, g.id));
  const make = () => { const id = `own-${kept.made.length + 1}`, called = name.trim(); if (!called) return; keep({ made: [...kept.made, { id, name: called, friends: [], messages: [] }], sees: { ...kept.sees, [id]: { started: true, week: false } } }); back(); go('group', { id }); };
  const enter = () => { const found = open.find((g) => g.id === 'sunday'); if (found && /^sunda-?2746$/i.test(code.trim())) go('join', { id: found.id }); else setWrong(true); };
  return <Page testID="find-group" title="Start or join a group">
    <Section title="Start your own"><Txt tone="soft">Friends, family, or people from work. Only people you ask can come in.</Txt><Field label="Name of the group" value={name} onChangeText={setName} onSubmitEditing={make} maxLength={40} testID="group-name" /><Button label="Start the group" testID="group-make" disabled={!name.trim()} onPress={make} /></Section>
    <Section title="Join with a code"><View style={styles.code}><View style={styles.grow}><Field hideLabel label="Code from a friend" placeholder="Code from a friend" autoCapitalize="characters" value={code} onChangeText={(x) => { setCode(x); setWrong(false); }} onSubmitEditing={enter} testID="group-code" /></View><Button small kind="quiet" label="Look" testID="group-look" disabled={!code.trim()} onPress={enter} /></View>{wrong ? <Txt tone="care" accessibilityLiveRegion="polite">No group has that code. Check it with your friend. In this preview, try SUNDA-2746.</Txt> : null}</Section>
    {open.length ? <Section title="Groups you can join"><Rows>{open.map((g) => <Row key={g.id} testID={`open-${g.id}`} left={<Face box="small" name={g.name} />} title={g.name} sub={`${g.about ?? ''} ${plural(g.friends.length, 'person', 'people')}.`.trim()} onPress={() => go('join', { id: g.id })} />)}</Rows><Txt role="meta" tone="soft">A person at Form looks after the open groups.</Txt></Section> : null}
  </Page>;
}
/** Nothing of someone's shows in a new group until they turn it on here. */
export function Join({ p }: { p: Params }) {
  const { back, go, change } = useForm(), [kept] = usePeople(), [sees, setSees] = useState<Sees>(hidden), g = findGroup(kept, p.id);
  if (!g) return <SheetBody><Empty title="This group is gone" /></SheetBody>;
  if (isIn(kept, g.id)) return <SheetBody><Txt>{`You’re in ${g.name}.`}</Txt><Button label="Open it" onPress={() => go('group', { id: g.id })} /></SheetBody>;
  const join = () => { back(); change(`You’re in ${g.name}.`, (f) => ({ ...f, areas: { ...f.areas, people: { ...kept, joined: [...kept.joined.filter((x) => x !== g.id), g.id], left: kept.left.filter((x) => x !== g.id), sees: { ...kept.sees, [g.id]: sees } } } })); go('group', { id: g.id }); };
  return <SheetBody testID="join-sheet" footer={<Button label={`Join ${g.name}`} testID="join-yes" onPress={join} />}>
    <Stack gap="s4"><Txt role="sectionTitle">{g.name}</Txt><Txt tone="soft">{[g.from ? `${g.from} asked you in.` : '', g.about].filter(Boolean).join(' ')}</Txt><Txt tone="soft">{`${sayNames(g.friends.map((f) => f.name), 4)} are here.`}</Txt></Stack>
    <Stack><Txt role="bodyStrong">What may they see of you?</Txt><SeesRows value={sees} onChange={(next) => setSees({ ...sees, ...next })} /><AsTheySeeYou sees={sees} /></Stack>
    {g.open ? <Note icon="info" title="This is an open group">You may not know the people here. You can block or report anyone.</Note> : null}
  </SheetBody>;
}

const useStyles = makeStyles(({ c, roomy }) => ({
  page: { flex: 1, backgroundColor: c.page }, grow: { flex: 1, minWidth: 0 }, start: { alignSelf: 'flex-start' }, link: { alignSelf: 'flex-start', paddingHorizontal: 0 },
  head: { paddingHorizontal: size.gutter, paddingBottom: space.s12, gap: space.s12, borderBottomWidth: size.line, borderBottomColor: c.line }, bar: { flexDirection: 'row', alignItems: 'center', gap: space.s12, minHeight: size.target },
  room: { paddingHorizontal: size.gutter, paddingTop: space.s20, gap: space.s32 }, top: { gap: space.s12 },
  seen: { flexDirection: 'row', alignItems: 'center', gap: space.s12, backgroundColor: c.stage, borderRadius: size.card, padding: space.s16 }, invite: { gap: space.s8 }, who: { flexDirection: 'row', alignItems: 'center', gap: space.s16 }, code: roomy ? { gap: space.s8 } : { flexDirection: 'row', alignItems: 'center', gap: space.s8 },
}));
