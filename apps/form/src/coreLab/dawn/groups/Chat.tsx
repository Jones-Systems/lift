import { Fragment, useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { useReduceMotion } from '../../../features/shared/motionProvider';
import { PressFeedback } from '../../../features/shared/motionPrimitives';
import { Icon } from '../../../features/shared/icons';
import { Composer, type Writing } from './Composer';
import type { ChatStart } from './index';
import { look } from './look.tokens';
import { Message, type Gone, type MessageActions } from './Message';
import { answer, nameOf, patchMessage, patchReply, say, visibleMessages, type Room, type SharedMove } from './model';
import { Settle } from './motion';
import { styles as p, T, TextLink, toneOf, Undo, useRoomy, type RoomProps } from './parts';

const { s, r, size, color: c } = look;

export function Chat({ theme, room, change, start, safety, log, share, logToo }: RoomProps & {
  start?: ChatStart; safety(messageId: string, replyId?: string): void; log(): void; share(): void; logToo(move: SharedMove): void;
}) {
  const { inset } = useRoomy();
  const reduced = useReduceMotion();
  const tone = toneOf(room);
  const messages = visibleMessages(room);
  const scroll = useRef<ScrollView>(null);
  const places = useRef<Record<string, number>>({});
  const threads = useRef<Record<string, number>>({});
  const view = useRef({ height: 0, content: 0, y: 0 });
  const [open, setOpen] = useState<readonly string[]>(() => [start?.open, start?.arrivedIn].filter(id => id !== undefined));
  const [arrived, setArrived] = useState(start?.arrived);
  const [writing, write] = useState<Writing>(() => {
    const post = messages.find(m => m.id === start?.replyTo);
    return post ? { kind: 'reply', id: post.id, who: nameOf(room, post.author) } : { kind: 'message' };
  });
  const [focus, setFocus] = useState(start?.replyTo || start?.words ? 1 : 0);
  const [speaking, speak] = useState(!!start?.words);
  const [gone, setGone] = useState<Gone & { before: Room; at: number }>();
  const [behind, setBehind] = useState(false);
  const [notice, setNotice] = useState(start?.kept || start?.hid ? { kept: start.kept, hid: start.hid } : undefined);

  // Opens on the message it was asked for, or on the first one since the last visit.
  const target = start?.replyTo ?? start?.see ?? start?.workout ?? start?.open ?? start?.arrived ?? (start?.adding ? undefined : room.newFrom);
  const placed = useRef(false);
  // While the page scrolls itself, nobody is looking for anything.
  const moving = useRef(Date.now() + 900);
  const place = () => {
    if (placed.current || !view.current.height || !view.current.content) return;
    placed.current = true;
    const from = target ? places.current[target] : undefined;
    // Replies are what someone came for, with the end of the message they belong to above them.
    const y = from !== undefined && target === start?.open ? from + Math.max(0, (threads.current[target!] ?? 0) - size.week * 1.6) : from;
    requestAnimationFrame(() => {
      if (start?.arrived || start?.adding || (!target && !start?.kept)) scroll.current?.scrollToEnd({ animated: false });
      else if (y !== undefined) scroll.current?.scrollTo({ y: Math.max(0, y - s.x8), animated: false });
    });
  };
  const [rising, rise] = useState(false);
  const measure = () => setBehind(view.current.content - view.current.y - view.current.height > size.week * 2);
  const toEnd = () => { moving.current = Date.now() + 900; rise(false); requestAnimationFrame(() => requestAnimationFrame(() => scroll.current?.scrollToEnd({ animated: !reduced }))); };
  const reveal = (id: string) => requestAnimationFrame(() => {
    const y = places.current[id];
    if (y !== undefined) scroll.current?.scrollTo({ y: Math.max(0, y - s.x8), animated: !reduced });
  });
  useEffect(() => { if (start?.arrived) AccessibilityInfo.announceForAccessibility('Shared in the chat.'); }, [start]);

  const find = (id: string) => room.messages.find(m => m.id === id);
  const flip = <X extends { cheered?: boolean }>(item: X): X => ({ ...item, cheered: !item.cheered });
  const actions: MessageActions = {
    cheer: (id, replyId) => change(replyId ? patchReply(room, id, replyId, flip) : patchMessage(room, id, flip)),
    reply: id => { const post = find(id); if (post) { write({ kind: 'reply', id, who: post.author === 'me' ? 'your own message' : post.author }); setFocus(focus + 1); reveal(id); } },
    safety,
    logToo,
    edit: (id, replyId) => {
      const post = find(id);
      write({ kind: 'edit', id, replyId, text: (replyId ? post?.replies.find(item => item.id === replyId)?.text : post?.text) ?? '' });
      setFocus(focus + 1);
    },
    takeBack: (id, replyId) => {
      const post = find(id);
      setGone({ id, replyId, before: room, at: messages.findIndex(m => m.id === id), text: replyId ? 'Reply taken back.' : post?.workout ? 'Taken back. It is only yours again.' : 'Message taken back.' });
      change(replyId ? patchMessage(room, id, m => ({ ...m, replies: m.replies.filter(item => item.id !== replyId) })) : { ...room, messages: room.messages.filter(m => m.id !== id) });
      if (writing.kind !== 'message' && writing.id === id) write({ kind: 'message' });
    },
    putBack: () => { if (gone) change(gone.before); setGone(undefined); },
  };
  const send = (text: string) => {
    setGone(undefined);
    if (writing.kind === 'message') {
      const [next, id] = say(room, { text });
      change(next); setArrived(id); toEnd();
      return;
    }
    if (writing.kind === 'reply') {
      const next = answer(room, writing.id, text);
      change(next);
      setOpen([...open, writing.id]);
      setArrived(next.messages.find(m => m.id === writing.id)?.replies.at(-1)?.id);
    } else change(writing.replyId ? patchReply(room, writing.id, writing.replyId, item => ({ ...item, text })) : patchMessage(room, writing.id, m => ({ ...m, text, edited: true })));
    write({ kind: 'message' });
  };
  const undoLine = (index: number) => gone && !gone.replyId && gone.at === index && <Undo theme={theme} text={gone.text} undo={actions.putBack} />;
  const hidden = notice?.hid;
  const hiddenAt = hidden ? visibleMessages(hidden.before).findIndex(m => m.id === hidden.messageId) : -1;
  const hiddenLine = hidden && (
    <Undo theme={theme} testID="chat-hidden" text={hidden.did === 'blocked' ? `${hidden.who} is blocked here.` : `${hidden.reply ? 'Reply' : 'Message'} hidden. Only you will notice.`}
      undo={() => { change(hidden.before); setNotice(undefined); }} close={() => setNotice(undefined)} />
  );
  let day: string | undefined = '';
  return (
    <KeyboardAvoidingView style={p.fill} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View style={p.fill}>
        <ScrollView ref={scroll} style={p.fill} testID="chat" keyboardShouldPersistTaps="handled" scrollEventThrottle={32}
          onLayout={event => { view.current.height = event.nativeEvent.layout.height; place(); measure(); }}
          onContentSizeChange={(_w, h) => { view.current.content = h; place(); measure(); }}
          onScroll={event => {
            // Only someone who went looking further up is offered the way down.
            const y = event.nativeEvent.contentOffset.y;
            if (Date.now() > moving.current && Math.abs(y - view.current.y) > s.x4) rise(y < view.current.y);
            view.current.y = y; measure();
          }}>
          <View style={[styles.list, { paddingHorizontal: inset - s.x4 }]}>
            {messages.length === 0 && !gone && (
              <View style={styles.empty}>
                <T theme={theme} role="title">Nothing here yet</T>
                <T theme={theme} soft>{room.quiet ? 'When someone writes, it will be here.' : 'Say what you are working on, or invite someone from People. There is no rush.'}</T>
              </View>
            )}
            {messages.map((message, i) => {
              const label = message.day ?? 'Today';
              const turn = label !== day;
              day = label;
              const fresh = message.id === room.newFrom;
              return (
                <Fragment key={message.id}>
                  {hiddenAt === i && hiddenLine}
                  {undoLine(i)}
                  <View onLayout={event => { places.current[message.id] = event.nativeEvent.layout.y; }}>
                    {(turn || fresh) && <T theme={theme} role="note" soft style={styles.day}>{label}{fresh ? ' · new since your last visit' : ''}</T>}
                    <Message theme={theme} tone={tone} room={room} message={message} actions={actions} expanded={open.includes(message.id)}
                      expand={yes => setOpen(yes ? [...open, message.id] : open.filter(id => id !== message.id))}
                      warm={arrived === message.id} arrived={arrived} openWorkout={start?.workout === message.id}
                      onThread={y => { threads.current[message.id] = y; }} replying={writing.kind === 'reply' && writing.id === message.id} gone={gone?.replyId && gone.id === message.id ? gone : undefined} />
                  </View>
                </Fragment>
              );
            })}
            {hiddenAt >= messages.length && hiddenLine}
            {undoLine(messages.length)}
          </View>
        </ScrollView>
        {behind && rising && writing.kind === 'message' && (
          <View style={styles.latest}>
            <Settle from={10}>
              <PressFeedback accessibilityLabel="Go to the latest message" onPress={toEnd} style={styles.latestButton}>
                <T theme={theme} role="note" style={{ fontFamily: theme.bold }}>Latest</T><Icon name="chevron-down" size={18} color={theme.ink} />
              </PressFeedback>
            </Settle>
          </View>
        )}
      </View>
      {notice?.kept && <View style={{ paddingHorizontal: inset, paddingBottom: s.x8 }}><Undo theme={theme} text={`${notice.kept} is saved in your history. Nobody here can see it.`} close={() => setNotice(undefined)} /></View>}
      {room.quiet && !speaking ? (
        <View style={[styles.reading, { paddingHorizontal: inset }]}>
          <T theme={theme} soft>You’re just reading.</T>
          <TextLink theme={theme} label="Write something" onPress={() => { speak(true); setFocus(focus + 1); }} />
        </View>
      ) : (
        <Composer theme={theme} tone={tone} group={room.group.title} writing={writing} stop={() => write({ kind: 'message' })} send={send} log={log} share={share} adding={start?.adding} start={start?.words} focus={focus} />
      )}
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  list: { paddingTop: s.x12, paddingBottom: s.x20, gap: s.x16 },
  day: { textAlign: 'center', paddingBottom: s.x10 },
  empty: { gap: s.x6, paddingTop: s.x40, paddingHorizontal: s.x12 },
  latest: { position: 'absolute', bottom: s.x10, left: 0, right: s.x10, alignItems: 'flex-end', pointerEvents: 'box-none' },
  latestButton: { minHeight: size.touch, borderRadius: r.full, backgroundColor: c.card, flexDirection: 'row', alignItems: 'center', gap: s.x4, paddingLeft: s.x18, paddingRight: s.x14, boxShadow: look.shadowUp },
  reading: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center', columnGap: s.x14, paddingTop: s.x6, paddingBottom: s.x10 },
});
