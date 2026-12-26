import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { tokens as v3 } from '../../../features/shared/editions.tokens';
import { PressFeedback } from '../../../features/shared/motionPrimitives';
import { useStudioFontScale } from '../../typeScale';
import { chat } from './chat.tokens';
import { useChatScroll, type Rest } from './ChatScroll';
import { DayStart, EmptyChat, KeptLine, keptText, Melt, TodayLine } from './ChatTop';
import { Composer, type ComposerHandle } from './Composer';
import type { ChatStart } from './index';
import { Words } from './lettering';
import { MessageItem, type MessageActions } from './Message';
import { answer, nameOf, patchMessage, patchReply, say, visibleMessages, type Room } from './model';
import { Rise } from './motion';
import type { RoomProps } from './shared';

export type ChatProps = RoomProps & {
  start?: ChatStart; safety(messageId: string, replyId?: string): void;
  log(): void; share(): void; together(): void;
};

// On the web every scroll counts as a drag, even the chat's own, and would close the keyboard mid-word.
const dismiss = Platform.select({ ios: 'interactive', android: 'on-drag', default: 'none' } as const);

function opening(empty: boolean, start?: ChatStart): Rest | null {
  if (empty) return null;
  const top = start?.open ?? start?.workout ?? start?.arrived;
  return start?.replyTo ? { id: start.replyTo, edge: 'bottom' } : top ? { id: top, edge: start?.arrived ? 'bottom' : 'top' } : { end: true };
}

/** Fills the space under the room's tabs: its own scroll view, then the docked composer. */
export function Chat({ theme, room, change, reduced, start, safety, log, share, together }: ChatProps) {
  const { width, height } = useWindowDimensions();
  const large = useStudioFontScale() > 1.3;
  const narrow = width < 365 || large;
  const gutter = narrow ? chat.gutter.narrow : chat.gutter.wide;
  const pinned = height >= 640 && !large;
  const messages = visibleMessages(room);

  const [opened, setOpened] = useState<readonly string[]>(start?.open ? [start.open] : []);
  const [replyTo, setReplyTo] = useState(start?.replyTo);
  const [adding, setAdding] = useState(!!start?.adding);
  const [arrived, setArrived] = useState({ message: start?.arrived, reply: undefined as string | undefined });
  // Someone who is just reading can still speak once, without changing the setting.
  const [speaking, setSpeaking] = useState(false);
  const [notice, setNotice] = useState<{ text: string; restore?(room: Room): Room }>();
  const [kept, setKept] = useState(start?.kept);
  const composer = useRef<ComposerHandle>(null);
  const { scroll, content, rest, register, scrollProps } = useChatScroll(opening(!messages.length, start), reduced, replyTo);

  const root = useRef<View>(null);
  const [offset, setOffset] = useState(0);
  const writing = !room.quiet || speaking;
  const target = messages.find(message => message.id === replyTo);

  useEffect(() => {
    if (notice && Platform.OS === 'ios') AccessibilityInfo.announceForAccessibility(notice.text);
  }, [notice]);

  // Spoken a moment after the page is there, because a region that arrives already filled is often not read out.
  useEffect(() => { if (start?.kept) setNotice({ text: keptText(start.kept) }); }, [start?.kept]);

  function post(text: string) {
    setKept(undefined);
    if (target) {
      const next = answer(room, target.id, text);
      const mine = next.messages.find(message => message.id === target.id)?.replies.at(-1)?.id;
      setOpened(old => [...old, target.id]);
      setArrived({ message: undefined, reply: mine });
      setReplyTo(undefined);
      setNotice({ text: `Your reply to ${target.author === 'me' ? 'your thread' : target.author} is in ${room.group.title}.` });
      if (mine) rest({ id: mine, edge: 'bottom' });
      change(next);
    } else {
      const [next, id] = say(room, { text });
      setArrived({ message: id, reply: undefined });
      setNotice({ text: `Your message is in ${room.group.title}.` });
      rest({ end: true });
      change(next);
    }
    setSpeaking(false);
  }

  const actions: MessageActions = {
    register, safety,
    cheer: (id, replyId) => change(replyId
      ? patchReply(room, id, replyId, reply => ({ ...reply, cheered: !reply.cheered }))
      : patchMessage(room, id, message => ({ ...message, cheered: !message.cheered }))),
    reply: id => { setAdding(false); setNotice(undefined); setReplyTo(id); rest({ id, edge: 'bottom' }); },
    setOpen: (id, open) => setOpened(old => open ? [...old, id] : old.filter(other => other !== id)),
    takeBack: (id, replyId) => {
      const at = room.messages.findIndex(message => message.id === id);
      const message = room.messages[at];
      if (!message) return;
      if (replyId) {
        const { replies } = message;
        change(patchMessage(room, id, old => ({ ...old, replies: old.replies.filter(reply => reply.id !== replyId) })));
        setNotice({ text: 'Reply taken back.', restore: now => patchMessage(now, id, old => ({ ...old, replies: replies.map(reply => old.replies.find(o => o.id === reply.id) ?? reply) })) });
      } else {
        change({ ...room, messages: room.messages.filter(old => old !== message) });
        setNotice({
          text: message.workout ? 'Workout taken back.' : 'Message taken back.',
          restore: now => ({ ...now, messages: [...now.messages.slice(0, at), message, ...now.messages.slice(at)] }),
        });
      }
    },
  };

  const today = <TodayLine theme={theme} room={room} onPress={together} />;
  const from = Math.max(0, messages.length - 4);
  return (
    <View ref={root} collapsable={false} style={s.fill} testID="crew-chat"
      onLayout={({ nativeEvent: { layout } }) => {
        // The keyboard is measured against the screen, and this view starts below the room's header.
        if (Platform.OS === 'ios') root.current?.measureInWindow((_x, y) => setOffset(y - layout.y));
      }}>
      <KeyboardAvoidingView style={s.fill} behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={offset}>
        {pinned && <View style={s.pinned}>{today}<Melt theme={theme} edge="top" /></View>}
        <ScrollView ref={scroll} style={s.fill} contentContainerStyle={s.scroll} keyboardShouldPersistTaps="handled"
          keyboardDismissMode={dismiss} {...scrollProps}>
          <View ref={content} collapsable={false} style={[s.content, { paddingHorizontal: gutter }]}>
            {!pinned && today}
            {messages.length > 0 ? <DayStart theme={theme} room={room} />
              : <EmptyChat theme={theme} hidden={room.messages.length > 0} quiet={!writing} short={!pinned} hello={text => composer.current?.fill(text)} />}
            {messages.map((message, i) => (
              <MessageItem key={message.id} theme={theme} room={room} message={message} narrow={narrow} columnWidth={width - gutter * 2} settle={arrived.message ? 0 : Math.max(0, i - from)}
                answering={message.id === replyTo} canReply={writing} open={opened.includes(message.id)} workoutOpen={start?.workout === message.id}
                arrived={message.id === arrived.message} arrivedReply={arrived.reply} actions={actions} />
            ))}
            {kept && <KeptLine theme={theme} name={kept} />}
          </View>
        </ScrollView>
        <View style={[s.dock, { paddingHorizontal: gutter, backgroundColor: theme.paper }]}>
          <Melt theme={theme} edge="bottom" />
          <View accessibilityLiveRegion="polite" aria-live="polite">
            {notice?.restore ? (
              <Rise key={notice.text} distance={30}>
                <View style={s.notice}>
                  <Words theme={theme} role="note" color={theme.muted} style={s.shrink}>{notice.text}</Words>
                  <PressFeedback accessibilityLabel="Put it back" style={s.put} onPress={() => { change(notice.restore?.(room) ?? room); setNotice({ text: 'It’s back.' }); }}>
                    <Words theme={theme} role="noteStrong" color={theme.action}>Put it back</Words>
                  </PressFeedback>
                </View>
              </Rise>
            ) : notice && <Words theme={theme} role="note" style={s.spoken}>{notice.text}</Words>}
          </View>
          {writing ? (
            <Composer ref={composer} theme={theme} title={room.group.title} draftKey={`${room.group.id}/${target?.id ?? ''}`}
              replyingTo={target && { id: target.id, name: target.author === 'me' ? 'your own thread' : nameOf(room, target.author) }}
              cancelReply={() => setReplyTo(undefined)} helpful={!room.quiet} startFocused={speaking}
              adding={adding} setAdding={setAdding} log={log} share={share} send={post} />
          ) : (
            <View style={s.reading}>
              <Words theme={theme} role="note" color={theme.muted}>Just reading.</Words>
              <PressFeedback accessibilityLabel="Say something, just this once" style={s.put} onPress={() => setSpeaking(true)}>
                <Words theme={theme} role="noteStrong" color={theme.action}>Say something</Words>
              </PressFeedback>
            </View>
          )}
        </View>
      </KeyboardAvoidingView>
    </View>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1, minHeight: 0 },
  pinned: { zIndex: 1 },
  scroll: { flexGrow: 1 },
  content: { flexGrow: 1, paddingTop: v3.space.s8, paddingBottom: v3.space.s8, justifyContent: 'flex-end' },
  dock: { flexShrink: 1, minHeight: 0, maxHeight: '100%', paddingVertical: chat.composer.y },
  notice: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center', columnGap: v3.space.s8 },
  reading: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center', columnGap: v3.space.s4 },
  put: { minHeight: v3.size.touchMinimum, justifyContent: 'center', paddingHorizontal: v3.space.s8 },
  shrink: { flexShrink: 1 },
  spoken: { position: 'absolute', width: chat.offscreen, height: chat.offscreen, overflow: 'hidden', opacity: 0 },
});
