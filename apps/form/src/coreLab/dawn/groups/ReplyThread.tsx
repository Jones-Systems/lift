import { useEffect, useState } from 'react';
import { Platform, StyleSheet, View, type GestureResponderEvent } from 'react-native';
import Animated, { cancelAnimation, Easing, useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import { tokens as v3 } from '../../../features/shared/editions.tokens';
import { Icon } from '../../../features/shared/icons';
import { PressFeedback } from '../../../features/shared/motionPrimitives';
import { useReduceMotion } from '../../../features/shared/motionProvider';
import type { Theme } from '../../contract';
import { Face } from '../../groups/art';
import { useStudioFontScale } from '../../typeScale';
import { chat } from './chat.tokens';
import { crew } from './crew.tokens';
import { Words } from './lettering';
import { Halo } from './MessageBubble';
import { Faces, QuickCheer } from './MessageCheer';
import { nameOf, type Identity, type Reply, type Room } from './model';
import { Rise } from './motion';

const firstFew = 2;

/** Moving a button to another place in the list drops the browser's focus. Hand it back, for anyone using a keyboard. */
function keepFocus(event: GestureResponderEvent) {
  const node: unknown = event.currentTarget;
  if (Platform.OS !== 'web' || !(node instanceof HTMLElement) || document.activeElement !== node) return;
  requestAnimationFrame(() => { if (node.isConnected) node.focus({ preventScroll: true }); });
}

/** One curve of the thread: down from the message, then softly in toward a face. It grows from the top. */
function Branch({ index, grow, through, reach }: { index: number; grow: boolean; through: boolean; reach: number }) {
  const reduced = useReduceMotion();
  const play = grow && !reduced;
  const p = useSharedValue(play ? 0 : 1);
  useEffect(() => {
    if (!play) { p.value = 1; return; }
    // Each stretch starts as the one above it ends, so the line reads as one stroke.
    p.value = withDelay(index * 110, withTiming(1, { duration: 120, easing: Easing.linear }));
    return () => cancelAnimation(p);
  }, [play, index, p]);
  const style = useAnimatedStyle(() => ({ transform: [{ scaleY: p.value }] }));
  return (
    <Animated.View pointerEvents="none" style={[s.branch, style]}>
      <View style={[s.bend, { width: reach }]} />
      {through && <View style={s.through} />}
    </Animated.View>
  );
}

function ReplyRow({ theme, room, reply, narrow, wordy, stacked, minHeight, index, late, last, arrived, register, measure, person, cheer, safety, takeBack }: {
  theme: Theme; room: Room; reply: Reply; narrow: boolean; wordy: boolean; stacked: boolean; minHeight: number; index: number; late: boolean; last: boolean; arrived: boolean;
  register(node: View | null): void; measure(height: number): void; person(who: Identity): void; cheer(): void; safety(): void; takeBack(): void;
}) {
  const own = reply.author === 'me';
  const who = nameOf(room, reply.author);
  const indent = narrow ? chat.thread.indentNarrow : chat.thread.indentWide;
  const ink = own ? crew.color.ownInk : theme.ink;
  return (
    <View ref={register} collapsable={false} style={[s.item, { paddingLeft: indent }]}>
      <Branch index={index} grow={late || arrived} through={!last} reach={indent - chat.thread.axis - 3} />
      <Rise play={late || arrived} index={arrived ? 0 : index} distance={arrived ? 54 : 24}>
        <View style={s.row}>
          <View style={s.face}>
            {own ? <Face who={who} size={crew.size.replyFace} />
              : <PressFeedback accessibilityLabel={`${who}’s page`} onPress={() => person(who)} style={s.touch}><Face who={who} size={crew.size.replyFace} /></PressFeedback>}
          </View>
          <View style={s.shrinkFill}>
            <Halo active={arrived} />
            <View style={[s.bubble, { minHeight, backgroundColor: own ? crew.color.own : crew.color.sand }]}>
              <View style={[s.name, !stacked && s.clear]}><Words theme={theme} role="noteStrong" color={ink} onPress={own ? undefined : () => person(who)}>{own ? 'You' : who}</Words></View>
              <Words theme={theme} color={ink} onLayout={event => measure(event.nativeEvent.layout.height)}>{reply.text}</Words>
              <View style={[s.controls, stacked && s.under]}>
                {own ? (
                  <PressFeedback accessibilityLabel="Take back your reply" onPress={takeBack} style={[s.control, wordy && s.wordy]}>
                    <Icon name="undo-2" size={18} color={ink} />
                    {wordy && <Words theme={theme} role="noteStrong" color={ink}>Take back</Words>}
                  </PressFeedback>
                ) : (
                  <>
                    <QuickCheer theme={theme} room={room} item={reply} author={who} toggle={cheer} />
                    <PressFeedback accessibilityLabel={`Flag or hide ${who}’s reply`} onPress={safety} style={s.control}>
                      <Icon name="ellipsis" size={18} color={theme.muted} />
                    </PressFeedback>
                  </>
                )}
              </View>
            </View>
          </View>
        </View>
      </Rise>
    </View>
  );
}

export function ReplyThread({ theme, room, replies, author, narrow, columnWidth, open, setOpen, arrived, register, person, cheer, safety, takeBack }: {
  theme: Theme; room: Room; replies: Reply[]; author: string; narrow: boolean; columnWidth: number; open: boolean; setOpen(open: boolean): void;
  /** The reader's reply that was just posted. */
  arrived?: string;
  register(id: string, node: View | null): void; person(who: Identity): void; cheer(replyId: string): void; safety(replyId: string): void; takeBack(replyId: string): void;
}) {
  const scale = useStudioFontScale();
  const [measured, setMeasured] = useState<Record<string, number>>({});
  if (!replies.length) return null;
  // The reader's own words are never folded away. Only what is out of sight is counted.
  const folded = replies.filter((reply, i) => i >= firstFew && reply.author !== 'me');
  const shown = open ? replies : replies.filter(reply => !folded.includes(reply));
  const inside = [...new Set(folded.map(reply => nameOf(room, reply.author)))].slice(0, 3);
  const more = `Show ${folded.length} more ${folded.length === 1 ? 'reply' : 'replies'}`;
  // Closed, the control stands where the others are waiting. Open, it comes after them all.
  const at = open || !folded.length ? shown.length : shown.filter(reply => replies.indexOf(reply) < replies.indexOf(folded[0])).length;
  const indent = narrow ? chat.thread.indentNarrow : chat.thread.indentWide;
  const line = columnWidth - indent - crew.size.replyFace - v3.space.s8 - chat.reply.x * 2;
  // The first picture uses a guess at the wrapping, then the real height in whatever lettering is showing.
  const lineHeight = chat.reply.line * scale;
  const tall = shown.map(({ id, text }) => measured[id] ?? Math.ceil(text.length * chat.reply.letter * scale / line) * lineHeight);
  // Replies in a thread are the same size. One with two lines gives the others that room. A longer one grows alone.
  const words = Math.max(lineHeight, ...tall.filter(height => height < lineHeight * 2.5));
  // Large text on a small phone needs the whole line for a name, so the controls move to a line of their own.
  const stacked = line < chat.reply.control * 2 + chat.reply.nameWidth * scale;
  const minHeight = chat.reply.y * 2 + chat.reply.name * scale + words + (stacked ? chat.reply.control - chat.reply.y : 0);
  const wordy = stacked || line > chat.reply.takeBack * scale;
  const control = folded.length > 0 && (
    <View key="more" style={[s.item, { paddingLeft: indent }]}>
      <Branch key={String(open)} index={open ? folded.length : 0} grow={open} through={at < shown.length} reach={indent - chat.thread.axis - 3} />
      <PressFeedback accessibilityLabel={open ? `Show fewer replies to ${author}` : `${more} to ${author}`} accessibilityState={{ expanded: open }}
        onPress={event => { keepFocus(event); setOpen(!open); }} style={s.more}>
        {!open && <Faces who={inside} size={chat.stack.replyFace} overlap={chat.stack.replyOverlap} ring={theme.paper} />}
        <Words theme={theme} role="noteStrong" color={theme.action} style={s.shrink}>{open ? 'Show fewer' : more}</Words>
        <Icon name={open ? 'chevron-up' : 'chevron-down'} size={18} color={theme.action} />
      </PressFeedback>
    </View>
  );
  const rows = shown.map((reply, i) => (
    <ReplyRow key={reply.id} theme={theme} room={room} reply={reply} narrow={narrow} wordy={wordy} stacked={stacked} minHeight={minHeight} index={Math.max(0, folded.indexOf(reply))}
      late={folded.includes(reply)} arrived={reply.id === arrived} last={i === shown.length - 1 && (!folded.length || at < shown.length)}
      measure={height => setMeasured(old => old[reply.id] === height ? old : { ...old, [reply.id]: height })}
      register={node => register(reply.id, node)} person={person} cheer={() => cheer(reply.id)} safety={() => safety(reply.id)} takeBack={() => takeBack(reply.id)} />
  ));
  return (
    <View role="group" accessibilityLabel={`Replies to ${author}`}>
      {[...rows.slice(0, at), control, ...rows.slice(at)]}
    </View>
  );
}

const branchHeight = chat.thread.gap + chat.reply.faceDrop + crew.size.replyFace / 2;
const s = StyleSheet.create({
  item: { paddingTop: chat.thread.gap },
  branch: { ...StyleSheet.absoluteFill as object, transformOrigin: 'top' },
  bend: {
    position: 'absolute', top: 0, left: chat.thread.axis, height: branchHeight,
    borderLeftWidth: chat.thread.width, borderBottomWidth: chat.thread.width, borderColor: chat.thread.line, borderBottomLeftRadius: chat.thread.bend,
  },
  through: { position: 'absolute', top: 0, bottom: 0, left: chat.thread.axis, width: chat.thread.width, backgroundColor: chat.thread.line },
  row: { flexDirection: 'row', gap: v3.space.s8 },
  face: { paddingTop: chat.reply.faceDrop },
  touch: { padding: v3.space.s6, margin: -v3.space.s6 },
  shrink: { flexShrink: 1 },
  shrinkFill: { flex: 1, minWidth: 0 },
  bubble: {
    borderRadius: crew.radius.bubble, paddingHorizontal: chat.reply.x, paddingVertical: chat.reply.y,
  },
  // The name keeps clear of the two controls that share its line.
  name: { minHeight: chat.reply.name, justifyContent: 'center' },
  clear: { paddingRight: chat.reply.control * 2 },
  // Full-size targets hang over the corner of the bubble instead of making it taller.
  controls: { position: 'absolute', top: -v3.stroke.line, right: v3.space.s2, flexDirection: 'row' },
  under: { position: 'relative', top: 0, right: 0, alignSelf: 'flex-end', marginRight: -v3.space.s8, marginBottom: -chat.reply.y },
  control: { width: chat.reply.control, height: chat.reply.control, alignItems: 'center', justifyContent: 'center' },
  wordy: { width: 'auto', flexDirection: 'row', gap: v3.space.s5, paddingHorizontal: v3.space.s8 },
  more: { alignSelf: 'flex-start', minHeight: v3.size.touchMinimum, flexDirection: 'row', alignItems: 'center', gap: v3.space.s8, paddingRight: v3.space.s12 },
});
