import { Fragment, useEffect, useLayoutEffect, useRef, useState } from 'react';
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
import { Reach, styles as p, T, TextLink, toneOf, Undo, useReach, useRoomy, type RoomProps } from './parts';

const { s, r, size, color: c } = look;

/** Everything a person had going in one chat, kept while they look at something else. */
export type Desk = {
  /** Half-written words, by what they were for. The message box itself is ''. */
  texts: Record<string, string>; writing?: Writing;
  /** How far down they were, the threads and workouts they had opened, and whether the columns have already grown once. */
  y?: number; open: readonly string[]; cards: readonly string[]; seen: boolean;
};

export function Chat({ theme, room, change, start, desk, safety, log, share, logToo }: RoomProps & {
  start?: ChatStart; desk: Desk; safety(messageId: string, replyId?: string): void; log(): void; share(): void; logToo(move: SharedMove): void;
}) {
  const { inset } = useRoomy();
  const reduced = useReduceMotion();
  const tone = toneOf(room);
  const messages = visibleMessages(room);
  const scroll = useRef<ScrollView>(null);
  const list = useRef<View>(null);
  const reach = useReach(scroll, list);
  // Nothing asked for something in particular, so this is the same chat as before, at the same place.
  const [again] = useState(() => (!start || start.kept !== undefined) && desk.y !== undefined ? desk.y : undefined);
  const [seen] = useState(desk.seen);
  const places = useRef<Record<string, number>>({});
  const threads = useRef<Record<string, number>>({});
  const view = useRef({ height: 0, content: 0, y: 0 });
  const [open, setOpen] = useState<readonly string[]>(() => [...new Set([...desk.open, start?.open, start?.arrivedIn])].filter(id => id !== undefined));
  const [arrived, setArrived] = useState(start?.arrived);
  const [writing, write] = useState<Writing>(() => {
    const post = messages.find(m => m.id === start?.replyTo);
    if (post) return { kind: 'reply', id: post.id, who: nameOf(room, post.author) };
    if (start?.words) desk.texts[''] = start.words + (desk.texts[''] ?? '');
    const old = desk.writing;
    return !start && old && old.kind !== 'message' && messages.some(m => m.id === old.id) ? old : { kind: 'message' };
  });
  const [focus, setFocus] = useState(start?.replyTo || start?.words ? 1 : 0);
  const [speaking, speak] = useState(!!start?.words);
  const [gone, setGone] = useState<Gone & { before: Room; at: number }>();
  const [behind, setBehind] = useState(false);
  const [notice, setNotice] = useState(start?.kept || start?.hid ? { kept: start.kept, unkeep: start.unkeep, hid: start.hid } : undefined);
  useEffect(() => { desk.open = open; desk.writing = writing; desk.seen = true; });

  // Opens on the message it was asked for, or on the first one since the last visit.
  const target = start?.replyTo ?? (start?.hid && 'hidden') ?? start?.workout ?? start?.open ?? start?.arrived ?? (start?.adding ? undefined : room.newFrom);
  const placed = useRef(false);
  // While the page scrolls itself, nobody is looking for anything.
  const moving = useRef(Date.now() + 900);
  const last = !!start?.arrived || !!start?.adding || !target;
  // On the web the place is found before the first picture is drawn, so nobody sees the chat jump.
  useLayoutEffect(() => {
    if (Platform.OS !== 'web') return;
    const node: unknown = scroll.current?.getScrollableNode();
    if (!(node instanceof HTMLElement)) return;
    const from = (inside: Element | null | undefined) => inside ? inside.getBoundingClientRect().top - node.getBoundingClientRect().top + node.scrollTop : undefined;
    const row = target ? node.querySelector(`[data-testid="row-${target}"]`) : null;
    const thread = target === start?.open ? from(row?.querySelector('[data-testid="thread"]')) : undefined;
    const top = from(row);
    if (again !== undefined) node.scrollTop = again;
    else if (last) node.scrollTop = node.scrollHeight;
    else if (thread !== undefined) node.scrollTop = Math.max(0, thread - size.week * 1.6);
    else if (top !== undefined) node.scrollTop = Math.max(0, top - (target === 'hidden' ? size.week : s.x8));
    else return;
    placed.current = true;
    view.current.y = node.scrollTop;
    // Only once, for the place this chat was opened at.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const place = () => {
    if (placed.current || !view.current.height || !view.current.content) return;
    placed.current = true;
    const from = target ? places.current[target] : undefined;
    // Replies are what someone came for, with the end of the message they belong to above them.
    const y = again ?? (from !== undefined && target === start?.open ? from + Math.max(0, (threads.current[target!] ?? 0) - size.week * 1.6) : from);
    requestAnimationFrame(() => {
      if (again === undefined && last) scroll.current?.scrollToEnd({ animated: false });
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
      reveal(id);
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
    <View testID="row-hidden" onLayout={event => { places.current.hidden = event.nativeEvent.layout.y; }}>
      <Undo theme={theme} testID="chat-hidden" text={hidden.did === 'blocked' ? `${hidden.who} is blocked here.` : `${hidden.reply ? 'Reply' : 'Message'} hidden. Only you will notice.`}
        undo={() => { change(hidden.before); setNotice(undefined); }} close={() => setNotice(undefined)} />
    </View>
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
            view.current.y = y; desk.y = y; measure();
          }}>
          <Reach.Provider value={reach}><View ref={list} collapsable={false} style={[styles.list, { paddingHorizontal: inset - s.x4 }]}>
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
                  <View testID={`row-${message.id}`} onLayout={event => { places.current[message.id] = event.nativeEvent.layout.y; }}>
                    {(turn || fresh) && <T theme={theme} role="note" soft style={styles.day}>{label}{fresh ? ' · new since your last visit' : ''}</T>}
                    <Message theme={theme} tone={tone} room={room} message={message} actions={actions} expanded={open.includes(message.id)}
                      expand={yes => setOpen(yes ? [...open, message.id] : open.filter(id => id !== message.id))}
                      warm={arrived === message.id} arrived={arrived} openWorkout={start?.workout === message.id || desk.cards.includes(message.id)} still={seen}
                      openedWorkout={yes => { desk.cards = yes ? [...desk.cards, message.id] : desk.cards.filter(id => id !== message.id); }}
                      onThread={y => { threads.current[message.id] = y; }} replying={writing.kind === 'reply' && writing.id === message.id} gone={gone?.replyId && gone.id === message.id ? gone : undefined} />
                  </View>
                </Fragment>
              );
            })}
            {hiddenAt >= messages.length && hiddenLine}
            {undoLine(messages.length)}
          </View></Reach.Provider>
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
      {notice?.kept && <View style={{ paddingHorizontal: inset, paddingBottom: s.x8 }}><Undo theme={theme} text={`${notice.kept} is saved in your history. Nobody here can see it.`} undo={notice.unkeep && (() => { notice.unkeep?.(); setNotice(undefined); })} close={() => setNotice(undefined)} /></View>}
      {room.quiet && !speaking ? (
        <View style={[styles.reading, { paddingHorizontal: inset }]}>
          <T theme={theme} soft>You’re just reading.</T>
          <TextLink theme={theme} label="Write something" onPress={() => { speak(true); setFocus(focus + 1); }} />
        </View>
      ) : (
        <Composer theme={theme} tone={tone} group={room.group.title} writing={writing} stop={() => write({ kind: 'message' })} send={send} log={log} share={share} adding={start?.adding} texts={desk.texts} focus={focus} />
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
