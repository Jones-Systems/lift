import { useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { Icon } from '../../../features/shared/icons';
import { PressFeedback } from '../../../features/shared/motionPrimitives';
import { haptic } from '../../../features/shared/motion';
import type { Theme } from '../../contract';
import { look, type Tone } from './look.tokens';
import { cheerNames, nameOf, together, visibleReplies, type Line, type Message as Post, type Reply, type Room, type SharedMove } from './model';
import { Beat, Settle, Unfold, Warmth } from './motion';
import { Initial, Reach, styles as p, T, TextLink } from './parts';
import { WorkoutCard } from './WorkoutCard';

const { s, r, size, color: c } = look;
/** How many replies show before a person asks for the rest. */
const first = 2;

export type MessageActions = {
  cheer(id: string, replyId?: string): void; reply(id: string): void; safety(id: string, replyId?: string): void;
  takeBack(id: string, replyId?: string): void; edit(id: string, replyId?: string): void; logToo(move: SharedMove): void;
};
type Shared = { theme: Theme; tone: Tone; room: Room; actions: MessageActions };

function Cheer({ theme, item, who, press, compact }: { theme: Theme; item: Post | Reply; who: string; press(): void; compact?: boolean }) {
  const count = item.cheers.length + (item.cheered ? 1 : 0);
  const ink = item.cheered ? c.heart : theme.muted;
  return (
    <PressFeedback accessibilityLabel={`${item.cheered ? 'Take back your cheer for' : 'Cheer'} ${who}${count ? `. ${count} so far` : ''}`} accessibilityState={{ selected: !!item.cheered }}
      onPress={() => { haptic('selection'); press(); }} style={[styles.act, compact && styles.compact]}>
      <Beat beat={item.cheered}><Icon name="heart" size={compact ? 18 : 20} color={ink} /></Beat>
      {!compact && <T theme={theme} role={item.cheered ? 'strong' : 'note'} color={ink} style={styles.actText}>{item.cheered ? 'Cheered' : 'Cheer'}</T>}
      {count > 0 && <T theme={theme} role="note" color={ink}>{count}</T>}
    </PressFeedback>
  );
}

/** Opens under a message: who cheered, and the things a person does rarely. */
function More({ theme, room, item, own, id, replyId, actions, open, close }: Omit<Shared, 'tone'> & { item: Post | Reply; own: boolean; id: string; replyId?: string; open: boolean; close(): void }) {
  const reach = useContext(Reach);
  const names = cheerNames(room, item);
  const who = nameOf(room, item.author);
  const kind = replyId ? 'reply' : 'message';
  const note = 'workout' in item && !!item.workout;
  const edit = note ? item.text ? 'Edit note' : 'Add a note' : 'Edit';
  return (
    <Unfold open={open} after={reach} style={styles.more}>
      {names.length > 0 && <T theme={theme} role="note" soft>Cheered by {together(names)}</T>}
      <View style={styles.moreActs}>
        {own ? <>
          <TextLink theme={theme} icon="pencil" label={note ? edit : `Edit your ${kind}`} text={edit} onPress={() => { close(); actions.edit(id, replyId); }} />
          <TextLink theme={theme} icon="trash-2" label={`Take back your ${kind}`} text="Take back" onPress={() => actions.takeBack(id, replyId)} />
        </> : <TextLink theme={theme} icon="flag" label={`Hide or block ${who}`} text="Hide or block" onPress={() => actions.safety(id, replyId)} />}
      </View>
    </Unfold>
  );
}

/** Every reply has the same shape and the same place, whoever wrote it. Only the color says which one is yours. */
function ReplyRow({ theme, tone, room, message, reply, actions, warm }: Shared & { message: Post; reply: Reply; warm: boolean }) {
  const [more, open] = useState(false);
  const own = reply.author === 'me';
  const who = nameOf(room, reply.author);
  const ink = own ? c.ownInk : theme.ink;
  const reach = useContext(Reach);
  const place = useRef<View>(null);
  // Your own reply is always brought into sight, however long the thread above it is.
  useEffect(() => {
    if (!warm || !own) return;
    const show = () => { if (place.current) reach(place.current); };
    const frame = requestAnimationFrame(show);
    // Once more when the keyboard has gone and the top of the room has its height back.
    const after = setTimeout(show, 320);
    return () => { cancelAnimationFrame(frame); clearTimeout(after); };
  }, [warm, own, reach]);
  return (
    <View ref={place} collapsable={false}><Settle from={s.x32} side={own ? s.x16 : 0} play={warm}>
      <View style={styles.reply}>
        <Initial theme={theme} name={who} me={own} size={size.faceSmall} />
        <View style={[styles.replyBubble, { backgroundColor: own ? c.own : tone.pale }]}>
          <Warmth active={warm && !own} color={c.amber} />
          <View style={styles.replyHead}>
            <T theme={theme} role="note" color={ink} style={[p.fill, { fontFamily: theme.bold }]}>{own ? 'You' : who}</T>
            {!own && <Cheer theme={theme} item={reply} who={who} compact press={() => actions.cheer(message.id, reply.id)} />}
            <PressFeedback accessibilityLabel={own ? 'More for your reply' : `More for ${who}’s reply`} accessibilityState={{ expanded: more }} onPress={() => open(!more)} style={styles.dots}>
              <Icon name="ellipsis" size={19} color={own ? c.ownInk : theme.muted} />
            </PressFeedback>
          </View>
          <T theme={theme} color={ink}>{reply.text}</T>
        </View>
      </View>
      <View style={styles.replyMore}><More theme={theme} room={room} item={reply} own={own} id={message.id} replyId={reply.id} actions={actions} open={more} close={() => open(false)} /></View>
    </Settle></View>
  );
}

export function Message({ theme, tone, room, message, actions, expanded, expand, warm, openWorkout, openedWorkout, replying, lines, line, arrived, onThread }: Shared & {
  message: Post; expanded: boolean; expand(open: boolean): void; warm: boolean; openWorkout?: boolean; openedWorkout?(open: boolean): void; replying: boolean; /** What was taken out of this thread, each with its way back. */ lines: readonly Line[]; line(item: Line): ReactNode; arrived?: string; onThread?(y: number): void;
}) {
  const [more, open] = useState(false);
  const own = message.author === 'me';
  const who = nameOf(room, message.author);
  const replies = visibleReplies(room, message);
  const rest = replies.length - first;
  const row = (reply: Reply) => <ReplyRow key={reply.id} theme={theme} tone={tone} room={room} message={message} reply={reply} actions={actions} warm={arrived === reply.id} />;
  return (
    <Settle from={own ? s.x56 : s.x16} play={warm}>
      <View style={styles.row}>
        {!own && <Initial theme={theme} name={who} />}
        <View style={[p.fill, own && styles.own]}>
          <View style={styles.byline}>
            <T theme={theme} role="strong">{own ? 'You' : who}</T>
            <T theme={theme} role="note" soft>{message.when}{message.edited ? ' · edited' : ''}</T>
          </View>
          {!!message.text && (
            <View style={[styles.bubble, own ? styles.ownBubble : { backgroundColor: c.card, boxShadow: look.shadow }, replying && { borderColor: tone.mid }]}>
              <Warmth active={warm && !own} color={c.amber} />
              <T theme={theme} color={own ? c.ownInk : theme.ink}>{message.text}</T>
            </View>
          )}
          {message.workout && (
            <View style={[styles.workout, own && styles.wide]}>
              <WorkoutCard theme={theme} tone={tone} workout={message.workout} own={own} open={openWorkout} opened={openedWorkout} logToo={own || room.quiet ? undefined : actions.logToo} />
            </View>
          )}
          <View style={[styles.acts, own && styles.ownActs]}>
            {!own ? <Cheer theme={theme} item={message} who={who} press={() => actions.cheer(message.id)} />
              : message.cheers.length > 0 && <View style={styles.act} accessible accessibilityLabel={`${message.cheers.length} cheers from ${together(message.cheers)}`}><Icon name="heart" size={20} color={c.heart} /><T theme={theme} role="note" color={c.heart}>{message.cheers.length}</T></View>}
            {!room.quiet && (
              <PressFeedback accessibilityLabel={own ? 'Reply under your message' : `Reply to ${who}`} onPress={() => actions.reply(message.id)} style={styles.act}>
                <Icon name="message-circle" size={20} color={theme.muted} /><T theme={theme} role="note" soft style={styles.actText}>Reply</T>
              </PressFeedback>
            )}
            <PressFeedback accessibilityLabel={own ? 'More for your message' : `More for ${who}’s message`} accessibilityState={{ expanded: more }} onPress={() => open(!more)} style={styles.dots}>
              <Icon name="ellipsis" size={20} color={theme.muted} />
            </PressFeedback>
          </View>
          <More theme={theme} room={room} item={message} own={own} id={message.id} actions={actions} open={more} close={() => open(false)} />
        </View>
      </View>
      {(replies.length > 0 || lines.length > 0) && (
        <View testID="thread" style={styles.replies} onLayout={event => onThread?.(event.nativeEvent.layout.y)}>
          {replies.slice(0, first).map(row)}
          <Unfold open={expanded && rest > 0} instant={replies.some(item => item.id === arrived)} style={styles.others}>{replies.slice(first).map(row)}</Unfold>
          {lines.map(line)}
          {rest > 0 && <TextLink theme={theme} style={styles.rest} label={expanded ? 'Show fewer replies' : `Show ${rest} more ${rest === 1 ? 'reply' : 'replies'}`} trail={expanded ? 'chevron-up' : 'chevron-down'} onPress={() => expand(!expanded)} />}
        </View>
      )}
    </Settle>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: s.x10 },
  own: { alignItems: 'flex-end' },
  byline: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', columnGap: s.x8, paddingBottom: s.x4 },
  bubble: { alignSelf: 'flex-start', borderRadius: r.bubble, borderTopLeftRadius: r.tail, borderWidth: s.line, borderColor: c.clear, paddingHorizontal: s.x14, paddingVertical: s.x10, maxWidth: '100%' },
  ownBubble: { alignSelf: 'flex-end', backgroundColor: c.own, borderTopLeftRadius: r.bubble, borderTopRightRadius: r.tail, maxWidth: size.bubbleMax },
  workout: { marginTop: s.x8 },
  wide: { alignSelf: 'stretch', marginLeft: size.face + s.x10 },
  acts: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', marginLeft: -s.x4, columnGap: s.x6 },
  ownActs: { justifyContent: 'flex-end', marginLeft: 0, marginRight: -s.x10 },
  act: { minHeight: size.touch, minWidth: size.touch, flexDirection: 'row', alignItems: 'center', gap: s.x6, paddingHorizontal: s.x6 },
  actText: { fontSize: look.type.note.fontSize },
  compact: { justifyContent: 'center', gap: s.x3, paddingHorizontal: s.x2 },
  dots: { width: size.touch, height: size.touch, alignItems: 'center', justifyContent: 'center' },
  more: { gap: s.x2, paddingBottom: s.x8 },
  moreActs: { flexDirection: 'row', flexWrap: 'wrap', columnGap: s.x20 },
  replies: { marginLeft: size.face + s.x10, gap: s.x6 },
  others: { gap: s.x6 },
  reply: { flexDirection: 'row', alignItems: 'flex-start', gap: s.x8 },
  replyBubble: { flex: 1, minWidth: 0, borderRadius: r.bubble, borderTopLeftRadius: r.tail, paddingLeft: s.x14, paddingRight: s.x12, paddingBottom: s.x10 },
  // The full targets reach over the words' padding, so a one-line reply stays low.
  replyHead: { flexDirection: 'row', alignItems: 'center', marginRight: -s.x10, marginBottom: -s.x10, height: size.touch },
  replyMore: { marginLeft: size.faceSmall + s.x8 },
  rest: { alignSelf: 'flex-start', marginLeft: size.faceSmall + s.x8 },
});
