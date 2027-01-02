import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { tokens as v3 } from '../../../features/shared/editions.tokens';
import { PressFeedback } from '../../../features/shared/motionPrimitives';
import { useStudioFontScale } from '../../typeScale';
import { chat } from './chat.tokens';
import { useChatHeader } from './ChatHeader';
import { hiddenSince, hidNotice, NoticeLine, type Notice } from './ChatNotice';
import { headOf, useChatScroll, useOutOfSight, type Rest } from './ChatScroll';
import { DayStart, EmptyChat, KeptLine, keptText, Melt } from './ChatTop';
import { Composer, type ComposerHandle } from './Composer';
import type { ChatStart } from './index';
import { Words } from './lettering';
import { MessageItem, type MessageActions } from './Message';
import { answer, nameOf, patchMessage, patchReply, say, visibleMessages, type Identity, type Room, type SharedWorkout } from './model';
import type { HeaderMode, RoomProps } from './shared';

export type ChatProps = RoomProps & {
  /** Opens someone's own page. */
  person(who: Identity, near?: string): void;
  /** Makes a picture of one workout for outside Form. */
  outside(workout: SharedWorkout): void;
  start?: ChatStart; safety(messageId: string, replyId?: string): void;
  /** How much of this page's top the full header lies over. It never changes, so shrinking the header moves nothing in here. */
  cover?: number;
  header?(mode: HeaderMode): void;
  log(): void; share(): void; together(): void;
};

// On the web every scroll counts as a drag, even the chat's own, and would close the keyboard mid-word.
const dismiss = Platform.select({ ios: 'interactive', android: 'on-drag', default: 'none' } as const);

/** Below this height a keyboard is up on a small phone, and the message being answered needs the room. */
const { tight, brief } = chat.composer;
const putBack = { label: 'Put it back', done: 'It’s back.' };

function opening(room: Room, start?: ChatStart): Rest | null {
  const messages = visibleMessages(room);
  if (!messages.length) return null;
  if (start?.replyTo) return { id: headOf(start.replyTo), edge: 'near' };
  if (start?.arrived) return { id: start.arrived, edge: 'bottom' };
  // Back from Safety, the chat is still where the hidden message was.
  const gone = start?.hid && hiddenSince(start.hid.before, room)?.id;
  const next = gone && room.messages.slice(room.messages.findIndex(message => message.id === gone) + 1).find(message => messages.includes(message));
  const top = start?.open ?? start?.near ?? start?.workout ?? (next ? next.id : undefined);
  return top ? { id: top, edge: 'top' } : { end: true };
}
const spokenFor = (room: Room) => room.messages.some(message => message.author === 'me' || message.replies.some(reply => reply.author === 'me'));

/** Fills the space under the room's tabs: its own scroll view, then the docked composer. */
export function Chat({ theme, room, change, reduced, start, safety, person, log, share, cover = 0, header }: ChatProps) {
  const { width, height } = useWindowDimensions();
  const scale = useStudioFontScale();
  const large = scale > 1.3;
  const narrow = width < 365 || large;
  const gutter = narrow ? chat.gutter.narrow : chat.gutter.wide;
  const messages = visibleMessages(room);

  const [opened, setOpened] = useState<readonly string[]>(start?.open ? [start.open] : []);
  const [replyTo, setReplyTo] = useState(start?.replyTo);
  const [adding, setAdding] = useState(!!start?.adding);
  const [arrived, setArrived] = useState({ message: start?.arrived, reply: undefined as string | undefined });
  // Someone who is just reading can still speak once, without changing the setting.
  const [speaking, setSpeaking] = useState(false);
  const [notice, setNotice] = useState<Notice>();
  const [kept, setKept] = useState(start?.kept);
  const composer = useRef<ComposerHandle>(null);
  const canWrite = !room.quiet || speaking;
  const target = messages.find(message => message.id === replyTo);

  // Pressing a button takes the field's focus for a moment. Only a real goodbye counts.
  const [focused, setFocused] = useState(false);
  const leaving = useRef<ReturnType<typeof setTimeout>>(undefined);
  const focus = (on: boolean) => {
    clearTimeout(leaving.current);
    if (on) setFocused(true); else leaving.current = setTimeout(() => setFocused(false), 160);
  };
  useEffect(() => () => clearTimeout(leaving.current), []);
  const writing = canWrite && (focused || !!target);

  const { lid, moved } = useChatHeader({ writing, cover, header });
  const [begin] = useState(() => opening(room, start));
  const { scroll, content, rest, register, scrollProps } = useChatScroll({
    first: begin, reduced, answering: target && headOf(target.id), cover, lid, moved,
  });

  const root = useRef<View>(null);
  const out = useOutOfSight(root);
  const [offset, setOffset] = useState(0);
  // What is left above a keyboard.
  // Larger text fills it sooner, so the same height counts for less.
  const [tall, setTall] = useState(height);
  const space = tall / Math.max(1, scale * chat.composer.fill);

  useEffect(() => {
    if (notice && Platform.OS === 'ios') AccessibilityInfo.announceForAccessibility(notice.text);
  }, [notice]);
  // Said a moment after the page is there, because a region that arrives already filled is often not read out.
  const [first] = useState<Notice | undefined>(() => start?.hid ? hidNotice(start.hid, room) : start?.kept ? { text: keptText(start.kept) } : undefined);
  useEffect(() => { if (first) setNotice(first); }, [first]);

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
    if (speaking) { setSpeaking(false); setFocused(false); }
  }

  const actions: MessageActions = {
    register, safety, person,
    cheer: (id, replyId) => change(replyId
      ? patchReply(room, id, replyId, reply => ({ ...reply, cheered: !reply.cheered }))
      : patchMessage(room, id, message => ({ ...message, cheered: !message.cheered }))),
    reply: id => { setAdding(false); setNotice(undefined); setReplyTo(id); rest({ id: headOf(id), edge: 'near' }); },
    setOpen: (id, open) => setOpened(old => open ? [...old, id] : old.filter(other => other !== id)),
    takeBack: (id, replyId) => {
      const at = room.messages.findIndex(message => message.id === id);
      const message = room.messages[at];
      if (!message) return;
      if (replyId) {
        const { replies } = message;
        change(patchMessage(room, id, old => ({ ...old, replies: old.replies.filter(reply => reply.id !== replyId) })));
        setNotice({ text: 'Reply taken back.', undo: { ...putBack, see: { id, replyId }, restore: now => patchMessage(now, id, old => ({ ...old, replies: replies.map(reply => old.replies.find(o => o.id === reply.id) ?? reply) })) } });
      } else {
        change({ ...room, messages: room.messages.filter(old => old !== message) });
        setNotice({
          text: message.workout ? 'Workout taken back.' : 'Message taken back.',
          undo: { ...putBack, see: { id }, restore: now => ({ ...now, messages: [...now.messages.slice(0, at), message, ...now.messages.slice(at)] }) },
        });
      }
    },
  };

  function undo() {
    if (!notice?.undo) return;
    const { restore, done, see } = notice.undo;
    change(restore(room));
    if (see) rest({ id: see.replyId ?? headOf(see.id), edge: 'near' });
    setNotice({ text: done });
  }

  const from = Math.max(0, messages.length - 4);
  return (
    <View ref={root} collapsable={false} style={[s.fill, { paddingTop: out.top, paddingBottom: out.bottom }]} testID="crew-chat"
      onLayout={({ nativeEvent: { layout } }) => {
        // The keyboard is measured against the screen, and this view starts below the room's header.
        if (Platform.OS === 'ios') root.current?.measureInWindow((_x, y) => setOffset(y - layout.y));
      }}>
      <KeyboardAvoidingView style={s.fill} behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={offset}>
        <View style={s.fill} onLayout={({ nativeEvent: { layout } }) => { if (layout.height) setTall(layout.height); }}>
        <ScrollView ref={scroll} style={s.fill} contentContainerStyle={s.scroll} keyboardShouldPersistTaps="handled"
          keyboardDismissMode={dismiss} {...scrollProps}>
          <View ref={content} collapsable={false} style={[s.content, { paddingHorizontal: gutter, paddingTop: cover + v3.space.s8 }]}>
            {messages.length > 0 ? <DayStart theme={theme} room={room} />
              : <EmptyChat theme={theme} hidden={room.messages.length > 0} quiet={!canWrite} short={height < 640 || large} hello={text => composer.current?.fill(text)} />}
            {messages.map((message, i) => (
              <MessageItem key={message.id} theme={theme} room={room} message={message} narrow={narrow} columnWidth={width - gutter * 2} settle={arrived.message ? 0 : Math.max(0, i - from)}
                brief={space < brief} answering={message.id === replyTo} canReply={canWrite} open={opened.includes(message.id)} workoutOpen={start?.workout === message.id}
                arrived={message.id === arrived.message} arrivedReply={arrived.reply} actions={actions} />
            ))}
            {kept && <KeptLine theme={theme} name={kept} />}
          </View>
        </ScrollView>
        <View style={[s.dock, { paddingHorizontal: gutter, backgroundColor: theme.paper }]}>
          <Melt theme={theme} />
          <NoticeLine theme={theme} notice={notice} quiet={writing && space < tight} undo={undo} />
          {canWrite ? (
            <Composer ref={composer} theme={theme} title={room.group.title} draftKey={`${room.group.id}/${target?.id ?? ''}`}
              replyingTo={target && { id: target.id, name: target.author === 'me' ? 'your own thread' : nameOf(room, target.author) }}
              cancelReply={() => setReplyTo(undefined)} helpful={!room.quiet && target?.author !== 'me' && space >= tight} startFocused={speaking} onFocus={focus}
              space={space} readers={writing && !spokenFor(room) ? { group: room.group.title, name: room.alias } : undefined}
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
        </View>
      </KeyboardAvoidingView>
    </View>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1, minHeight: 0 },
  scroll: { flexGrow: 1 },
  // Clipped, so something arriving at the end comes up over the dock's edge instead of making the page longer for a moment.
  content: { flexGrow: 1, overflow: 'hidden', paddingBottom: v3.space.s8, justifyContent: 'flex-end' },
  // If something has to give, it is the top of the dock. The field at its foot always stays whole.
  dock: { flexShrink: 1, minHeight: 0, justifyContent: 'flex-end', maxHeight: '100%', paddingVertical: chat.composer.y },
  reading: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center', columnGap: v3.space.s4 },
  put: { minHeight: v3.size.touchMinimum, justifyContent: 'center', paddingHorizontal: v3.space.s8 },
});
