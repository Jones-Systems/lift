// Real people: groups, chat, sharing a workout, and a trainer. Coach, the AI, is in Coach.tsx and has no tab.
import { useState } from 'react';
import { View } from 'react-native';
import { longDay, sayDay } from '../../core/dates';
import { countSets, nameOf, plural } from '../../core/facts';
import type { Screens } from '../../core/screen';
import { useForm } from '../../core/store';
import type { Params } from '../../core/types';
import { Button, Buttons, Empty, Field, IconButton, Note, Page, Row, Rows, Section, SetLines, SheetBody, Stack, Txt } from '../../kit';
import { makeStyles, size, space } from '../../look';
import { Crew } from './Crew';
import { groupName, groups, peopleStart, type Message } from './groups';

function People() {
  const { go, mine } = useForm(), [kept] = mine('people', peopleStart), mineToo = groups.filter((g) => !kept.left.includes(g.id));
  return <Page testID="people" title="People">
    {mineToo.length ? mineToo.map((g) => <Section key={g.id} title={g.name} action="Open" onAction={() => go('group', { id: g.id })}><Crew group={g} /><Rows><Row icon="message-circle" testID={`chat-${g.id}`} title="Chat" sub={`${g.messages.at(-1)!.from}: ${g.messages.at(-1)!.text}`} onPress={() => go('group', { id: g.id })} /></Rows></Section>) : <Empty title="No group yet">Ask a friend for their invite link, or start a group of your own.</Empty>}
    <Section title="A professional"><Rows><Row icon="user-round" title="Trainer or therapist" sub={kept.trainer ? 'Can see your workouts' : 'Share only what you choose'} onPress={() => go('trainer')} /></Rows></Section>
  </Page>;
}
function GroupPage({ p }: { p: Params }) {
  const { s, go, home, mine } = useForm(), styles = useStyles(), [kept, keep] = mine('people', peopleStart), [words, setWords] = useState(''), [to, setTo] = useState<Message | null>(null), [safety, setSafety] = useState(false), g = groups.find((x) => x.id === p.id);
  if (!g || kept.left.includes(g.id)) return <Page title="Group"><Empty title="You're not in this group" /></Page>;
  const all = [...g.messages, ...kept.sent].filter((m) => !kept.hushed.includes(m.from)), tops = all.filter((m) => !m.to);
  const send = () => { const text = words.trim(); if (!text) return; keep({ sent: [...kept.sent, { id: `you-${kept.sent.length}`, from: 'You', text, to: to?.id }] }); setWords(''); setTo(null); };
  const line = (m: Message, under: boolean) => { const x = m.session ? s.sessions.find((y) => y.id === m.session) : undefined; return <View key={m.id} style={[styles.message, under && styles.under, m.from === 'You' && styles.own]}><Txt role="meta" tone="soft">{m.from}</Txt>{m.text ? <Txt>{m.text}</Txt> : null}{x ? <View style={styles.shared}><Txt role="bodyStrong">{`${x.name}, ${sayDay(x.date)}`}</Txt>{x.moves.map((y) => <View key={y.id}><Txt role="meta">{nameOf(y.id)}</Txt><SetLines id={y.id} sets={y.sets} /></View>)}</View> : null}{under ? null : <Button small kind="plain" label="Reply" spoken={`Reply to ${m.from}`} onPress={() => setTo(m)} style={styles.reply} />}</View>; };
  return <Page testID="group" title={g.name} trailing={<IconButton icon="shield-check" label="Safety" on={safety} testID="group-safety" onPress={() => setSafety(!safety)} />}
    footer={<Stack gap="s8">{to ? <View style={styles.replying}><Txt role="meta" style={styles.grow}>{`Replying to ${to.from}`}</Txt><IconButton bare icon="x" label="Stop replying" onPress={() => setTo(null)} /></View> : null}<View style={styles.composer}><View style={styles.grow}><Field hideLabel label="Message" placeholder="Message" value={words} onChangeText={setWords} onSubmitEditing={send} /></View><IconButton icon="send" label="Send" testID="group-send" disabled={!words.trim()} onPress={send} /></View></Stack>}>
    {safety ? <Rows>{g.friends.map((f) => <Row key={f.id} title={kept.hushed.includes(f.name) ? `Show ${f.name}'s messages` : `Block ${f.name}`} plain onPress={() => (kept.hushed.includes(f.name) ? keep({ hushed: kept.hushed.filter((x) => x !== f.name) }, `You'll see ${f.name} again.`) : keep({ hushed: [...kept.hushed, f.name] }, `${f.name} is blocked. They aren't told.`))} />)}<Row tone="stop" title="Leave this group" plain onPress={() => { home('people'); keep({ left: [...kept.left, g.id] }, `You left ${g.name}.`); }} /></Rows> : null}
    <Crew group={g} />
    <Button kind="quiet" icon="share" label="Share a workout here" onPress={() => go('share', {})} />
    <Stack gap="s20">{tops.map((m) => <Stack key={m.id} gap="s8">{line(m, false)}{all.filter((x) => x.to === m.id).map((x) => line(x, true))}</Stack>)}</Stack>
  </Page>;
}
function Share({ p }: { p: Params }) {
  const { s, back, mine } = useForm(), [kept, keep] = mine('people', peopleStart), [note, setNote] = useState(''), x = s.sessions.find((y) => y.id === p.id) ?? s.sessions[0]; if (!x) return <SheetBody><Empty title="Nothing to share yet">Your first workout can go here.</Empty></SheetBody>;
  return <SheetBody testID="share-sheet" footer={<Button label={`Send to ${groupName('movers')}`} testID="share-send" onPress={() => { back(); keep({ sent: [...kept.sent, { id: `you-${kept.sent.length}`, from: 'You', text: note.trim(), session: x.id }] }, `Shared with ${groupName('movers')}.`); }} />}>
    <Txt tone="soft">{`${x.name}, ${longDay(x.date)}. ${plural(countSets(x.moves), 'set')}. They see every set, nothing else.`}</Txt><Field label="Say something (optional)" value={note} onChangeText={setNote} /><Stack gap="s16">{x.moves.map((m) => <Stack key={m.id} gap="s4"><Txt role="bodyStrong">{nameOf(m.id)}</Txt><SetLines id={m.id} sets={m.sets} /></Stack>)}</Stack></SheetBody>;
}
function Trainer() {
  const { mine } = useForm(), [kept, keep] = mine('people', peopleStart);
  return <Page testID="trainer" title="Trainer or therapist"><Txt>Send a trainer or physical therapist a private link. They can read your workouts and suggest changes. You approve each one.</Txt><Note icon="lock" title="They never see">Your group chats, health answers, or anything you don't turn on.</Note><Buttons><Button fill kind={kept.trainer ? 'stop' : 'main'} label={kept.trainer ? 'Stop sharing' : 'Make a link'} onPress={() => keep({ trainer: !kept.trainer }, kept.trainer ? 'Sharing is off.' : 'Link made (sample).')} /></Buttons></Page>;
}
export const screens: Screens = {
  people: { title: 'People', Component: People, place: 'tab', states: { none: (f) => ({ ...f, areas: { ...f.areas, people: { left: groups.map((g) => g.id) } } }) } },
  group: { title: 'Group', Component: GroupPage, place: 'page', tab: 'people', lift: 72, sample: { id: 'movers' } }, share: { title: 'Share a workout', Component: Share, place: 'sheet', tab: 'people' }, trainer: { title: 'Trainer', Component: Trainer, place: 'page', tab: 'people' },
};
const useStyles = makeStyles(({ c }) => ({
  grow: { flex: 1 }, composer: { flexDirection: 'row', gap: space.s8, alignItems: 'center' }, replying: { flexDirection: 'row', alignItems: 'center' }, message: { backgroundColor: c.panel, borderRadius: size.card, borderWidth: size.line, borderColor: c.line, padding: space.s16, paddingBottom: space.s12, gap: space.s4 }, under: { marginLeft: space.s32 }, own: { backgroundColor: c.chosen }, reply: { alignSelf: 'flex-start', paddingHorizontal: 0 }, shared: { gap: space.s8, paddingTop: space.s8 },
}));
