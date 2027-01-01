// A group's chat: what people say and log, replies set in under the message they answer, and only your own words in color.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ScrollView, View } from 'react-native';
import { sayDay, TODAY } from '../../core/dates';
import { plural } from '../../core/facts';
import { useForm } from '../../core/store';
import { Arrive, Button, Icon, IconButton, Tap, Txt } from '../../kit';
import { makeStyles, size, space, useLook } from '../../look';
import { useSpot } from '../../place';
import { Composer, Talking } from './Composer';
import { Face } from './Face';
import { messagesOf, peopleStart, sayNames, YOU, type Group, type Message } from './groups';
import { LogCard } from './LogCard';
import { sizes } from './tokens';

const SHOWN = 2;
export function Chat({ group, head }: { group: Group; head?: ReactNode }) {
  const { s, go, mine } = useForm(), styles = useStyles(), { calm } = useLook(), { bottom, pin } = useSpot(), [kept, keep] = mine('people', peopleStart), [words, setWords] = useState(''), [answer, setAnswer] = useState<{ to: string; words: string } | null>(null), [talking, setTalking] = useState(false), scroll = useRef<ScrollView>(null), seen = useRef(0);
  const all = messagesOf(kept, group), tops = all.filter((m) => !m.to), me = s.profile.name || YOU, to = all.find((m) => m.id === answer?.to);
  useEffect(() => () => pin?.(0), []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (!kept.read.includes(group.id)) keep({ read: [...kept.read, group.id] }); });
  const send = (text: string, to?: string) => { keep({ sent: [...kept.sent, { id: `you-${kept.sent.length}`, group: group.id, from: YOU, day: TODAY, time: 'Now', text, to }] }); if (to) setAnswer(null); else { setWords(''); setTalking(false); } };
  const one = (m: Message, under: boolean) => <Arrive key={m.id} fast rise={m.time === 'Now' ? 8 : 0}><Said m={m} me={me} answering={to?.id === m.id} liked={kept.liked.includes(m.id)} onLike={() => keep({ liked: kept.liked.includes(m.id) ? kept.liked.filter((x) => x !== m.id) : [...kept.liked, m.id] })} onReply={under ? undefined : () => setAnswer({ to: m.id, words: '' })} onMore={() => go('message', { id: m.id, group: group.id })} /></Arrive>;
  return <View style={styles.fill}>
    <ScrollView ref={scroll} testID="chat" keyboardShouldPersistTaps="handled" style={styles.fill} contentContainerStyle={styles.room} onContentSizeChange={() => { const n = tops.length; if (n !== seen.current) scroll.current?.scrollToEnd({ animated: seen.current > 0 && !calm }); seen.current = n; }}>
      {head}
      {tops.length ? tops.map((m, i) => { const replies = all.filter((x) => x.to === m.id); return <View key={m.id} style={styles.thread}>{i && tops[i - 1].day === m.day ? null : <Txt role="caption" tone="soft" style={styles.day}>{sayDay(m.day)}</Txt>}{one(m, false)}
        {replies.length ? <Replies replies={replies} each={(x) => one(x, true)} /> : null}</View>; })
        : <View style={styles.none}><Txt role="sectionTitle">Say hello</Txt><Txt tone="soft">Nobody has written yet. A short hello is enough.</Txt></View>}
    </ScrollView>
    <View onLayout={(e) => pin?.(Math.round(e.nativeEvent.layout.height))} style={[styles.foot, { paddingBottom: bottom - size.coach - space.s12 }]}>{to ? <Composer key={to.id} testID="reply" focus label={`Reply to ${to.from}`} value={answer!.words} onChange={(text) => setAnswer({ to: to.id, words: text })} onSend={(text) => send(text, to.id)} leading={<IconButton icon="x" label="Stop replying" testID="reply-stop" onPress={() => setAnswer(null)} />} />
      : talking ? <Talking testID="group" sample="Nice work, see you Friday" onSend={send} onClose={() => setTalking(false)} />
      : <Composer testID="group" label={`Message ${group.name}`} placeholder="Message" value={words} onChange={setWords} onSend={send} onTalk={() => setTalking(true)} leading={<IconButton icon="plus" label="Add a workout" testID="chat-add" onPress={() => go('chat-add', { group: group.id })} />} />}</View>
  </View>;
}
/** The first two replies show. The rest open with one tap. */
function Replies({ replies, each }: { replies: Message[]; each: (m: Message) => ReactNode }) {
  const styles = useStyles(), [all, setAll] = useState(false), yours = replies.some((x) => x.time === 'Now'), open = all || yours || replies.length <= SHOWN, more = replies.length - SHOWN;
  return <View style={[styles.in, styles.replies]}>{(open ? replies : replies.slice(0, SHOWN)).map(each)}{more > 0 && !yours ? <Button small kind="plain" testID="more-replies" label={all ? 'Show fewer' : `Show ${plural(more, 'more reply', 'more replies')}`} onPress={() => setAll(!all)} style={styles.more} /> : null}</View>;
}
function Said({ m, me, answering, liked, onLike, onReply, onMore }: { m: Message; me: string; /** Marked while someone writes a reply to it. */ answering: boolean; liked: boolean; onLike: () => void; onReply?: () => void; onMore: () => void }) {
  const styles = useStyles(), { roomy, narrow } = useLook(), own = m.from === YOU, cheers = [...(m.cheers ?? []), ...(liked ? [YOU] : [])], faces = !roomy && !narrow;
  return <View style={styles.said}>{faces ? <Face box="tiny" name={own ? me : m.from} /> : null}
    <View style={styles.fill}>
      <View style={[styles.bubble, own && styles.own, answering && styles.answering]}>
        <View style={styles.who}><Txt role="meta" style={styles.name}>{m.from}</Txt><Txt role="caption" tone="soft">{m.time}</Txt></View>
        {m.text ? <Txt>{m.text}</Txt> : null}
        {m.log ? <View style={styles.log}><LogCard plain first={1} name={m.log.name} date={m.log.date} moves={m.log.moves} note={m.log.noWeights ? 'Weights left out' : undefined} /></View> : null}
      </View>
      <View style={styles.acts}>
        {own ? null : <Tap testID={`like-${m.id}`} label={`${liked ? 'Take back your cheer for' : 'Cheer'} ${m.from}’s message`} chosen={liked} onPress={onLike} style={styles.act}><Icon name="heart" tone={liked ? 'action' : 'soft'} box={size.iconSmall} /><Txt role="meta" tone={liked ? 'action' : 'soft'}>{cheers.length ? sayNames(cheers) : 'Cheer'}</Txt></Tap>}
        {own && cheers.length ? <Txt role="meta" tone="soft">{`${sayNames(cheers)} cheered`}</Txt> : null}
        {onReply ? <Tap testID={`reply-${m.id}`} label={`Reply to ${m.from}`} onPress={onReply} style={styles.act}><Txt role="meta" tone="action">Reply</Txt></Tap> : null}
        <Tap testID={`more-${m.id}`} label={own ? 'Delete your message' : `Report or block ${m.from}`} onPress={onMore} style={styles.act}><Icon name="ellipsis" tone="soft" box={size.iconSmall} /></Tap>
      </View>
    </View>
  </View>;
}
const useStyles = makeStyles(({ c, roomy, narrow }) => ({
  fill: { flex: 1, minWidth: 0 }, room: { paddingHorizontal: size.gutter, paddingTop: space.s12, paddingBottom: size.coach + space.s24, gap: space.s12 }, thread: { gap: space.s4 }, day: { textAlign: 'center' as const, paddingVertical: space.s8 },
  said: { flexDirection: 'row', gap: space.s8 }, bubble: { backgroundColor: c.panel, borderWidth: size.line, borderColor: c.line, borderRadius: size.card, paddingHorizontal: space.s16, paddingVertical: space.s12, gap: space.s4 }, own: { backgroundColor: c.chosen, borderColor: c.chosen },
  who: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline' as const, columnGap: space.s8 }, name: { color: c.ink, ...sizes.nameIn }, log: { borderTopWidth: size.line, borderTopColor: c.line, marginTop: space.s8, paddingTop: space.s12 },
  acts: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: space.s16, paddingHorizontal: space.s8 }, act: { minHeight: size.buttonSmall, flexDirection: 'row', alignItems: 'center', gap: space.s4, paddingHorizontal: space.s4 },
  in: roomy || narrow ? sizes.replyInNarrow : sizes.replyIn, replies: { gap: space.s4 }, more: { alignSelf: 'flex-start', paddingHorizontal: space.s8 }, answering: { borderColor: c.action },
  none: { gap: space.s8, paddingVertical: space.s32 }, foot: { paddingHorizontal: size.gutter, paddingTop: space.s12, backgroundColor: c.page, borderTopWidth: size.line, borderTopColor: c.line },
}));
