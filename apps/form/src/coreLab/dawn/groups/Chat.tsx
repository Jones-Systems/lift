import { Fragment, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { AccessibilityInfo, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { useReduceMotion } from '../../../features/shared/motionProvider';
import { PressFeedback } from '../../../features/shared/motionPrimitives';
import { Icon } from '../../../features/shared/icons';
import { Composer, type Writing } from './Composer';
import type { ChatStart } from './index';
import { look } from './look.tokens';
import { Message, type MessageActions } from './Message';
import { anchorOf, answer, nameOf, patchMessage, patchReply, say, takenBack, visibleMessages, type CheckIn, type Line, type SharedMove } from './model';
import { Settle } from './motion';
import { Button, Reach, styles as p, T, TextLink, toneOf, Undo, useReach, useRoomy, type RoomProps } from './parts';

const { s, r, size, color: c } = look;

/** Everything a person had going in one chat, kept while they look at something else. */
export type Desk = {
  /** Half-written words, by what they were for. The message box itself is ''. */
  texts: Record<string, string>; writing?: Writing;
  /** How far down they were, the threads and workouts they had opened, and whether they have been here at all. */
  y?: number; open: readonly string[]; cards: readonly string[]; seen: boolean;
  /** What was taken out of the chat and can still be put back. */
  lines: readonly Line[];
  /** A check-in that was chosen but not sent. */
  check?: Pick<CheckIn, 'feeling' | 'note'>;
};
/** Said once above the message box, about something that just happened here. */
type Notice = { kind: 'kept'; title: string; undo?(): void } | { kind: 'still'; title: string } | { kind: 'sent'; id: string; title?: string } | { kind: 'writing' };

export function Chat({ theme, room, change, start, desk, safety, log, share, logToo, invite, slim, onTyping }: RoomProps & {
  start?: ChatStart; desk: Desk; invite(): void; slim: boolean; onTyping(yes: boolean): void; safety(messageId: string, replyId?: string): void; log(): void; share(): void; logToo(move: SharedMove): void;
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
  const places = useRef<Record<string, number>>({});
  const threads = useRef<Record<string, number>>({});
  const view = useRef({ height: 0, content: 0, y: 0 });
  const [open, setOpen] = useState<readonly string[]>(() => [...new Set([...desk.open, start?.open])].filter(id => id !== undefined));
  const [arrived, setArrived] = useState(start?.arrived);
  const [writing, write] = useState<Writing>(() => {
    const post = messages.find(m => m.id === start?.replyTo);
    if (post) return { kind: 'reply', id: post.id, who: nameOf(room, post.author), quote: post.text ?? post.workout?.title ?? '' };
    if (start?.words) desk.texts[''] = start.words + (desk.texts[''] ?? '');
    const old = desk.writing;
    return !start && old && old.kind !== 'message' && messages.some(m => m.id === old.id) ? old : { kind: 'message' };
  });
  const [focus, setFocus] = useState(start?.replyTo || start?.words ? 1 : 0);
  const [speaking, speak] = useState(!!start?.words);
  const [lines, setLines] = useState<readonly Line[]>(desk.lines);
  const [behind, setBehind] = useState(false);
  const [notice, setNotice] = useState<Notice | undefined>(() => start?.sent && start.arrived ? { kind: 'sent', id: start.arrived, title: start.kept }
    : start?.kept ? { kind: 'kept', title: start.kept, undo: start.unkeep } : undefined);
  useEffect(() => { desk.open = open; desk.writing = writing; desk.lines = lines; desk.seen = true; });

  // Opens on the message it was asked for, or on the first one since the last visit.
  const target = start?.replyTo ?? start?.hid ?? start?.workout ?? start?.open ?? start?.arrived ?? (start?.adding ? undefined : room.newFrom);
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
    else if (top !== undefined) node.scrollTop = Math.max(0, top - (target === start?.hid ? size.week : s.x8));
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
    reply: id => { const post = find(id); if (post) { write({ kind: 'reply', id, who: post.author === 'me' ? 'your own message' : post.author, quote: post.text ?? post.workout?.title ?? '' }); setFocus(focus + 1); reveal(id); } },
    safety,
    logToo,
    edit: (id, replyId) => {
      const post = find(id);
      write({ kind: 'edit', id, replyId, text: (replyId ? post?.replies.find(item => item.id === replyId)?.text : post?.text) ?? '', note: replyId ? undefined : post?.workout?.title });
      setFocus(focus + 1);
      reveal(id);
    },
    takeBack: (id, replyId) => {
      const line = takenBack(room, id, replyId);
      if (line) setLines([...lines, line]);
      change(replyId ? patchMessage(room, id, m => ({ ...m, replies: m.replies.filter(item => item.id !== replyId) })) : { ...room, messages: room.messages.filter(m => m.id !== id) });
      if (writing.kind !== 'message' && writing.id === id) write({ kind: 'message' });
    },
  };
  const send = (text: string) => {
    if (writing.kind === 'message') {
      const [next, id] = say(room, { text });
      // Someone who writes is no longer only reading, and the room says so with the way back beside it.
      change(room.quiet ? { ...next, quiet: false } : next);
      setNotice(room.quiet ? { kind: 'writing' } : undefined);
      setArrived(id); toEnd();
      return;
    }
    if (writing.kind === 'reply') {
      const next = answer(room, writing.id, text);
      change(next);
      moving.current = Date.now() + 900;
      rise(false);
      setOpen([...new Set([...open, writing.id])]);
      setArrived(next.messages.find(m => m.id === writing.id)?.replies.at(-1)?.id);
    } else change(writing.replyId ? patchReply(room, writing.id, writing.replyId, item => ({ ...item, text })) : patchMessage(room, writing.id, m => ({ ...m, text: text || undefined, edited: true })));
    write({ kind: 'message' });
  };
  const close = (line: Line) => setLines(lines.filter(item => item !== line));
  const lineRow = (line: Line) => (
    <View key={line.key} testID={`row-${line.key}`} onLayout={event => { places.current[line.key] = event.nativeEvent.layout.y; }}>
      <Undo theme={theme} text={line.text} undo={() => { change(line.restore(room, anchorOf(room, lines, line))); close(line); }} close={() => close(line)} />
    </View>
  );
  const loose = lines.filter(line => !line.replyId).map(line => ({ line, after: anchorOf(room, lines, line) }));
  const under = (id?: string) => loose.filter(item => item.after === id).map(item => lineRow(item.line));
  const noticeLine = notice && (notice.kind === 'writing'
    ? <Undo theme={theme} text="You can write and check in here now." label="Just read" undo={() => { change({ ...room, quiet: true }); speak(false); setNotice(undefined); }} close={() => setNotice(undefined)} />
    : notice.kind === 'still' ? <Undo theme={theme} text={`${notice.title} is still in your history.`} close={() => setNotice(undefined)} />
    : notice.kind === 'kept' ? <Undo theme={theme} text={`${notice.title} is saved in your history. Nobody here can see it.`} undo={notice.undo && (() => { notice.undo?.(); setNotice(undefined); })} close={() => setNotice(undefined)} />
      : <Undo theme={theme} text={notice.title ? 'Shared, and in your history.' : 'Shared here.'} label="Take it back"
        undo={() => { actions.takeBack(notice.id); setNotice(notice.title ? { kind: 'still', title: notice.title } : undefined); }} close={() => setNotice(undefined)} />);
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
            {messages.length === 0 && !lines.length && (
              <View style={styles.empty}>
                <T theme={theme} role="title">Nothing here yet</T>
                <T theme={theme} soft>{room.quiet ? 'When someone writes, it will be here.' : 'Say what you are working on, or bring someone in. There is no rush.'}</T>
                {!room.quiet && <View style={styles.bring}><Button theme={theme} kind="soft" icon="user-round" label="Invite someone" onPress={invite} /></View>}
              </View>
            )}
            {under(undefined)}
            {room.messages.map(message => {
              if (!messages.includes(message)) return <Fragment key={message.id}>{under(message.id)}</Fragment>;
              const label = message.day ?? 'Today';
              const turn = label !== day;
              day = label;
              const fresh = message.id === room.newFrom;
              return (
                <Fragment key={message.id}>
                  <View testID={`row-${message.id}`} onLayout={event => { places.current[message.id] = event.nativeEvent.layout.y; }}>
                    {(turn || fresh) && <T theme={theme} role="note" soft style={styles.day}>{label}{fresh ? ' · new since your last visit' : ''}</T>}
                    <Message theme={theme} tone={tone} room={room} message={message} actions={actions} expanded={open.includes(message.id)}
                      expand={yes => setOpen(yes ? [...open, message.id] : open.filter(id => id !== message.id))}
                      warm={arrived === message.id} arrived={arrived} openWorkout={start?.workout === message.id || desk.cards.includes(message.id)}
                      openedWorkout={yes => { desk.cards = yes ? [...desk.cards, message.id] : desk.cards.filter(id => id !== message.id); }}
                      onThread={y => { threads.current[message.id] = y; }} replying={writing.kind === 'reply' && writing.id === message.id}
                      lines={lines.filter(line => line.replyId && line.id === message.id)} line={lineRow} />
                  </View>
                  {under(message.id)}
                </Fragment>
              );
            })}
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
      {noticeLine && writing.kind === 'message' && <View style={{ paddingHorizontal: inset, paddingBottom: s.x8 }}>{noticeLine}</View>}
      {room.quiet && !speaking ? (
        <View style={[styles.reading, { paddingHorizontal: inset }]}>
          <T theme={theme} soft>You’re just reading.</T>
          <TextLink theme={theme} label="Write something" onPress={() => { speak(true); setFocus(focus + 1); }} />
        </View>
      ) : (
        <Composer theme={theme} tone={tone} group={room.group.title} writing={writing} stop={() => write({ kind: 'message' })} send={send} log={log} share={share} adding={start?.adding} texts={desk.texts} focus={focus} slim={slim} onTyping={onTyping} />
      )}
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  list: { paddingTop: s.x12, paddingBottom: s.x20, gap: s.x16 },
  day: { textAlign: 'center', paddingBottom: s.x10 },
  bring: { flexDirection: 'row', paddingTop: s.x12 },
  empty: { gap: s.x6, paddingTop: s.x40, paddingHorizontal: s.x12 },
  latest: { position: 'absolute', bottom: s.x10, left: 0, right: s.x10, alignItems: 'flex-end', pointerEvents: 'box-none' },
  latestButton: { minHeight: size.touch, borderRadius: r.full, backgroundColor: c.card, flexDirection: 'row', alignItems: 'center', gap: s.x4, paddingLeft: s.x18, paddingRight: s.x14, boxShadow: look.shadowUp },
  reading: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center', columnGap: s.x14, paddingTop: s.x6, paddingBottom: s.x10 },
});
