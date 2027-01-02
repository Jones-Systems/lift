// Your people. A group is its people down one side and what they say on the other, so both are in sight at once. The page before it has
// one such pair for your own group, and the others as lines under it.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ScrollView, View } from 'react-native';
import { Composer, Talking } from '../../whole/areas/people/Composer';
import { useCheer, you } from '../../whole/areas/people/Crew';
import { Face } from '../../whole/areas/people/Face';
import { usePeople } from '../../whole/areas/people/Group';
import { crewLine, findGroup, friendsOf, fully, hidden, isIn, messagesOf, moreGroups, movedToday, myGroups, sayNames, shortly, YOU, type Friend, type Group as GroupOf, type Message } from '../../whole/areas/people/groups';
import { PRO, waiting } from '../../whole/areas/people/Trainer';
import { sayDay, TODAY } from '../../whole/core/dates';
import { nameOf, plural } from '../../whole/core/facts';
import { useForm } from '../../whole/core/store';
import type { Params } from '../../whole/core/types';
import { Arrive, Button, Icon, IconButton, Tap, Txt } from '../../whole/kit';
import { makeStyles, size, space, useLook } from '../../whole/look';
import { useSpot } from '../../whole/place';
import { Facing } from './Facing';
import { Flow, Line, Part, sayLast, Steady, Top, Word, Words } from './parts';
import { Writer } from './Press';
import { useSeam } from './Stand';
import { k, sizes, tone } from './tokens';

const lastWords = (m?: Message) => (m ? `${m.from}: ${m.text || m.log?.name}` : 'Say hello');
export function People() {
  const { s, go } = useForm(), styles = useStyles(), { edge } = useSeam(), { roomy } = useLook(), [kept, keep] = usePeople(), [first, ...rest] = myGroups(kept), asked = moreGroups.filter((g) => g.from && !isIn(kept, g.id) && !kept.declined.includes(g.id)), ideas = waiting(s, kept.trainer), { stage } = kept.trainer, friends = first ? friendsOf(kept, first) : [], fresh = first && !kept.read.includes(first.id) ? first.fresh ?? 0 : 0, open = () => first && go('group', { id: first.id });
  return <View testID="people" style={styles.page}><Top title="Your people" /><Flow testID="people-scroll" inside={styles.flow}>
    {first ? <Facing tint={tone.more} share={k.groupSide} left={<View style={styles.about}><Tap testID="crew" label={`${first.name}. Open`} onPress={open} style={styles.name}><Txt role={roomy ? 'sectionTitle' : 'exerciseTitle'} accessibilityRole="header">{first.name}</Txt></Tap><Txt>{crewLine(friends)}</Txt>
      <Word testID={`chat-${first.id}`} icon="message-circle" label={fresh ? `${fresh} new` : 'Messages'} spoken={`Messages. ${fresh ? `${fresh} new. ` : ''}${lastWords(messagesOf(kept, first).at(-1))}`} onPress={open} /></View>}>
      <Faces group={first} friends={friends} most={5} /></Facing>
      : <Facing tint={tone.more} left={<Txt role="exerciseTitle">Work out with people you know</Txt>}><Txt>See when a friend starts, and cheer them on. You choose what they see of you.</Txt><Button testID="crew-start" label="Start or join a group" onPress={() => go('find-group')} style={styles.under} /></Facing>}
    {asked.map((g) => <Facing key={g.id} testID={`asked-${g.id}`} tint={tone.today} share={k.groupSide} left={<View><Txt role="meta">{`${g.from} asked you in`}</Txt><Txt role="sectionTitle">{g.name}</Txt></View>}><Txt>{`${g.about} ${g.friends.length} people.`}</Txt><View style={styles.acts}><Word testID={`look-${g.id}`} label="Have a look" onPress={() => go('join', { id: g.id })} /><Word testID={`decline-${g.id}`} tone="soft" label="No thanks" onPress={() => keep({ declined: [...kept.declined, g.id] }, 'Invitation removed. Nobody is told.')} /></View></Facing>)}
    <View style={{ paddingHorizontal: edge }}>{rest.map((g, i) => { const moved = friendsOf(kept, g).filter(movedToday).length; return <Line key={g.id} first={!i} testID={`group-${g.id}`} title={g.name} sub={moved ? `${plural(moved, 'person has', 'people have')} moved today` : g.friends.length ? lastWords(messagesOf(kept, g).at(-1)) : 'Only you so far'} onPress={() => go('group', { id: g.id })} />; })}
      {first ? <Line first={!rest.length} testID="group-new" icon="plus" title="Start or join a group" onPress={() => go('find-group')} /> : null}
      <Line testID="people-trainer" icon="user-round" title={stage === 'on' ? PRO.name : 'A trainer or therapist you know'} sub={stage === 'on' ? (ideas ? `${plural(ideas, 'suggestion')} for you` : PRO.job) : stage === 'sent' ? 'Your link is waiting to be opened' : 'They see what you choose, and suggest changes'} onPress={() => go('trainer')} /></View>
  </Flow></View>;
}
/** Names and how their day is going, with a heart to cheer each one. */
function Faces({ group, friends, most, tight }: { group: GroupOf; friends: Friend[]; most?: number; /** In the narrow field of a group. */ tight?: boolean }) {
  const { s, go } = useForm(), styles = useStyles(), { sent, cheer } = useCheer(), me = you(s), list = most ? friends.slice(0, most) : friends;
  const line = (f: Friend, own?: boolean) => { const has = sent(f), on = movedToday(f), said = own && !f.week && !f.today ? 'Nothing planned' : has ? 'Cheered' : shortly(f); return <View key={f.id} style={styles.person}>
    <Tap testID={`person-${f.id}`} disabled={own} label={`${own ? YOU : f.name}. ${fully(f)}`} hint={own ? undefined : 'Block or report'} onPress={() => go('person', { id: f.id, group: group.id })} style={styles.who}>{tight ? null : <Face box="small" name={f.name} week={f.week} on={on} live={f.today === 'doing'} />}<View style={styles.grow}><Steady to={k.words}><Txt role="bodyStrong" numberOfLines={1}>{own ? YOU : f.name}</Txt><Txt role="meta" tone={on || has ? 'action' : 'soft'}>{said}</Txt></Steady></View></Tap>
    {own ? null : <IconButton bare icon={has ? 'check' : 'heart'} testID={`cheer-${f.id}`} tone="action" label={has ? `Cheer sent to ${f.name}` : `Cheer ${f.name}`} onPress={has ? undefined : () => cheer(f)} />}</View>; };
  return <View>{line(me, true)}{list.map((f) => line(f))}{list.length < friends.length ? <Word testID="everyone" label={`All ${friends.length + 1}`} onPress={() => go('group', { id: group.id })} /> : null}</View>;
}

/** One group: who is in it on the left, what they say on the right. */
export function Group({ p }: { p: Params }) {
  const { go } = useForm(), styles = useStyles(), { roomy } = useLook(), { bottom } = useSpot(), { edge, gap, width } = useSeam(), [kept] = usePeople(), g = findGroup(kept, p.id), [view, setView] = useState<'chat' | 'people'>('chat');
  if (!g || !isIn(kept, g.id)) return <View testID="group" style={styles.page}><Top /><View style={{ paddingHorizontal: edge }}><Txt role="exerciseTitle">You’re not in this group</Txt><Word testID="find" label="Find a group" onPress={() => go('find-group')} /></View></View>;
  const friends = friendsOf(kept, g), sees = kept.sees[g.id] ?? hidden, side = Math.round(width * k.groupSide), manage = <Word testID="group-manage" icon={sees.started || sees.week ? 'eye' : 'eye-off'} label={roomy ? 'What they see of you' : 'Manage'} spoken="What they see of you, and everything else about this group" onPress={() => go('group-manage', { id: g.id })} />;
  const faces = <><Faces tight={!roomy} group={g} friends={friends} />{manage}<Word testID="share-yours" icon="share" label={roomy ? 'Share a workout' : 'Share'} spoken="Share a workout" onPress={() => go('share', { group: g.id })} />{friends.length ? null : <Word testID="first-invite" icon="plus" label="Invite" spoken="Ask someone in" onPress={() => go('group-manage', { id: g.id })} />}</>;
  return <View testID="group" style={styles.page}><Top /><View style={{ paddingHorizontal: edge, paddingBottom: space.s12 }}><Steady to={k.words}><Txt role="pageTitle" accessibilityRole="header" numberOfLines={2}>{g.name}</Txt></Steady></View>
    {roomy ? <><View style={{ paddingHorizontal: edge }}><Words label="Show" testID="group-view" options={[{ id: 'chat', label: 'Messages' }, { id: 'people', label: 'People' }]} value={view} onChange={setView} /></View>{view === 'people' ? <Flow inside={{ paddingHorizontal: edge }}>{faces}</Flow> : <Chat group={g} side={0} pad={edge} />}</>
      : <Chat group={g} side={side} pad={gap}><ScrollView testID="together" showsVerticalScrollIndicator={false} style={[styles.side, { width: side }]} contentContainerStyle={{ paddingLeft: edge, paddingVertical: space.s8, paddingBottom: bottom }}>{faces}</ScrollView></Chat>}</View>;
}
/** What people say. Replies are set in under the words they answer. */
function Chat({ group, side, pad, children }: { group: GroupOf; /** How far in the words begin. */ side: number; pad: number; children?: ReactNode }) {
  const { s, go } = useForm(), styles = useStyles(), { calm } = useLook(), { bottom } = useSpot(), { edge } = useSeam(), [kept, keep] = usePeople(), [words, setWords] = useState(''), [answer, setAnswer] = useState<{ to: string; words: string } | null>(null), [talking, setTalking] = useState(false), [all, setAll] = useState<string[]>([]), scroll = useRef<ScrollView>(null), seen = useRef(0);
  const list = messagesOf(kept, group), tops = list.filter((m) => !m.to), to = list.find((m) => m.id === answer?.to), { units } = s.profile;
  useEffect(() => { if (!kept.read.includes(group.id)) keep({ read: [...kept.read, group.id] }); });
  const send = (text: string, at?: string) => { keep({ sent: [...kept.sent, { id: `you-${kept.sent.length}`, group: group.id, from: YOU, day: TODAY, time: 'Now', text, to: at }] }); if (at) setAnswer(null); else { setWords(''); setTalking(false); } };
  const one = (m: Message, under: boolean) => { const own = m.from === YOU, liked = kept.liked.includes(m.id), cheers = [...(m.cheers ?? []), ...(liked ? [YOU] : [])]; return <Arrive key={m.id} fast rise={m.time === 'Now' ? 8 : 0}><View style={[under && styles.reply, to?.id === m.id && styles.answering]}>
    <View style={styles.line}><Txt role="bodyStrong" tone={own ? 'action' : 'ink'}>{m.from}</Txt><Txt role="caption" tone="soft">{m.time}</Txt></View>{m.text ? <Txt>{m.text}</Txt> : null}
    {m.log ? <View style={styles.log}><Txt role="bodyStrong">{m.log.name}</Txt>{m.log.moves.map((x, i) => <View key={`${x.id}-${i}`}><Txt role="meta">{nameOf(x.id)}</Txt><Txt role="meta" tone="soft">{sayLast(x.sets, x.id, units)}</Txt></View>)}{m.log.noWeights ? <Txt role="meta" tone="soft">Weights left out</Txt> : null}</View> : null}
    <View style={styles.acts}>{own ? null : <Tap testID={`like-${m.id}`} label={`${liked ? 'Take back your cheer for' : 'Cheer'} ${m.from}’s message`} chosen={liked} onPress={() => keep({ liked: liked ? kept.liked.filter((x) => x !== m.id) : [...kept.liked, m.id] })} style={styles.act}><Icon name="heart" tone={liked ? 'action' : 'soft'} box={size.iconSmall} />{cheers.length ? <Txt role="meta" tone={liked ? 'action' : 'soft'}>{side ? `${cheers.length}` : sayNames(cheers)}</Txt> : null}</Tap>}
      {under ? null : <Tap testID={`reply-${m.id}`} label={`Reply to ${m.from}`} onPress={() => setAnswer({ to: m.id, words: '' })} style={styles.act}><Txt role="meta" tone="action">Reply</Txt></Tap>}<Tap testID={`more-${m.id}`} label={own ? 'Delete your message' : `Report or block ${m.from}`} onPress={() => go('message', { id: m.id, group: group.id })} style={styles.act}><Icon name="ellipsis" tone="soft" box={size.iconSmall} /></Tap></View></View></Arrive>; };
  return <View style={styles.grow}><View style={styles.grow}>{children}
    <ScrollView ref={scroll} testID="chat" keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} style={[styles.grow, { marginLeft: side }]} contentContainerStyle={[styles.room, { paddingLeft: pad, paddingRight: edge }]} onContentSizeChange={() => { if (tops.length !== seen.current) scroll.current?.scrollToEnd({ animated: seen.current > 0 && !calm }); seen.current = tops.length; }}>
      {tops.length ? tops.map((m, i) => { const replies = list.filter((x) => x.to === m.id), open = all.includes(m.id) || replies.length <= 2 || replies.some((x) => x.time === 'Now'); return <View key={m.id}>{i && tops[i - 1].day === m.day ? null : <Txt role="caption" tone="soft" style={styles.day}>{sayDay(m.day)}</Txt>}{one(m, false)}{(open ? replies : replies.slice(0, 1)).map((x) => one(x, true))}{open ? null : <Word testID="more-replies" label={plural(replies.length - 1, 'more reply', 'more replies')} onPress={() => setAll([...all, m.id])} style={styles.reply} />}</View>; })
        : <View style={styles.none}><Txt role="sectionTitle">Say hello</Txt><Txt>Nobody has written yet.</Txt></View>}</ScrollView></View>
    <View style={[styles.foot, { paddingHorizontal: edge, paddingBottom: bottom - space.s12 }]}>{to ? <Writer key={to.id} testID="reply" focus label={`Reply to ${to.from}`} value={answer!.words} onChange={(text) => setAnswer({ to: to.id, words: text })} onSend={(text) => send(text, to.id)} leading={<IconButton bare icon="x" label="Stop replying" testID="reply-stop" onPress={() => setAnswer(null)} />} />
      : talking ? <Talking testID="group" sample="Nice work, see you Friday" onSend={(text) => send(text)} onClose={() => setTalking(false)} />
      : <Composer testID="group" label={`Message ${group.name}`} placeholder="Message" value={words} onChange={setWords} onSend={(text) => send(text)} onTalk={() => setTalking(true)} />}</View></View>;
}
const useStyles = makeStyles(({ c }) => ({
  page: { flex: 1, backgroundColor: c.page }, grow: { flex: 1, minWidth: 0 }, flow: { gap: space.s20 }, under: { marginTop: space.s12 }, about: { gap: space.s4 }, name: { justifyContent: 'center', minHeight: size.target }, acts: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: space.s16 }, act: { minHeight: size.target, flexDirection: 'row', alignItems: 'center', gap: space.s4 },
  person: { flexDirection: 'row', alignItems: 'center', minHeight: k.faceRow }, who: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: space.s12, minHeight: size.target }, side: { position: 'absolute', left: 0, top: 0, bottom: 0, backgroundColor: tone.more, ...sizes.fieldEnd, borderBottomRightRadius: 0 },
  room: { paddingBottom: space.s16 }, day: { paddingTop: space.s4, paddingBottom: space.s8 }, line: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline' as const, columnGap: space.s8 }, log: { marginTop: space.s4, gap: space.s4 }, reply: { marginLeft: space.s12, paddingLeft: space.s12, ...sizes.hairLeft, borderLeftColor: tone.hair }, answering: { backgroundColor: tone.control, ...sizes.setRow }, none: { gap: space.s8, paddingTop: space.s20 }, foot: { paddingTop: space.s8, backgroundColor: c.page, ...sizes.hairline, borderTopColor: tone.hair },
}));
