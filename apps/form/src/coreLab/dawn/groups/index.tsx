// The group screens in Dawn's style. Any edition can mount <Crew /> with its own design: every screen takes its
// reading colors and type from the theme it is given, and look.tokens.ts holds the colors that belong to groups.
import { useState } from 'react';
import { View } from 'react-native';
import { haptic } from '../../../features/shared/motion';
import { MotionProvider } from '../../../features/shared/motionProvider';
import type { GroupsProps, Session } from '../../contract';
import { sampleHistory } from '../../demoStore';
import type { ShareChoice } from './Audience';
import type { Desk } from './Chat';
import { Directory } from './Directory';
import { openingView, useScreenName, type View as Opening } from './entry';
import { Create, Preview } from './Join';
import { Log } from './Log';
import { Manage } from './Manage';
import {
  answer, checkIn, discover, fromSession, invitation, putAway, sampleRoom, say, sessionFrom, summary, trimmed, visibleMessages,
  type Listing, type Message, type Room, type SharedMove, type SharedWorkout,
} from './model';
import { styles, type Shelf } from './parts';
import { RoomPage, type Tab } from './Room';
import { Safety } from './Safety';
import { Share } from './Share';
import { TapShield } from './TapShield';

/** What the chat should do as it opens. Used by review links and by the way back from another page. */
export type ChatStart = {
  /** Opens on this message's replies. */ open?: string; replyTo?: string; workout?: string; adding?: boolean; arrived?: string; /** It was just shared, so the chat says so. */ sent?: boolean;
  /** Opens the way to bring someone in, on People. */ invite?: boolean;
  /** Words already waiting in the message box. */
  words?: string;
  /** Something just saved to the person's own history and shown to nobody, such as "Squat". */
  kept?: string;
  /** Takes that back out of their history. */
  unkeep?(): void;
  /** Opens on the line that says what was just hidden. */
  hid?: string;
};
type Place =
  | { at: 'directory' } | { at: 'create' } | { at: 'preview'; group: Listing }
  | { at: 'room'; id: string; tab: Tab; start?: ChatStart }
  | { at: 'manage'; id: string; tab: Tab } | { at: 'safety'; id: string; messageId: string; replyId?: string }
  | { at: 'log'; id?: string; move?: SharedMove } | { at: 'share'; id?: string; sessionId?: string; done?: Sent; taken?: Sent };
/** One workout in the rooms it went to, kept whole so that taking it back can itself be undone. */
type Sent = { rooms: string[]; receipt: string; messages?: Record<string, Message> };

const names: Record<Place['at'], string> = {
  directory: 'Your groups', create: 'Start a group', preview: 'Look inside a group', room: 'Chat', manage: 'Manage group',
  safety: 'Safety options', log: 'Log an exercise', share: 'Share a workout',
};
const tabNames: Record<Tab, string> = { chat: 'Chat', together: 'Together', people: 'People' };

export function Crew(props: GroupsProps) {
  return (
    <MotionProvider reduceMotion={props.reduced || undefined}>
      <CrewPages key={props.fresh ? 'guest' : 'sample'} {...props} />
    </MotionProvider>
  );
}

/** Exercises from the newest workouts first, each named once. */
const recentNames = (sessions: Session[]) => [...new Set([...sessions].sort((a, b) => (b.savedAt ?? b.startedAt) - (a.savedAt ?? a.startedAt)).slice(0, 5).flatMap(session => fromSession(session, 'lb').moves.map(move => move.name)))];

function opening(view: Opening | undefined, fresh: boolean): { rooms: Room[]; place: Place } {
  if (fresh || view === 'fresh') return { rooms: [], place: { at: 'directory' } };
  const base = sampleRoom();
  const id = base.group.id;
  const today = visibleMessages(base).filter(m => !m.day);
  const [lifted, back] = today;
  const room = (tab: Tab, start?: ChatStart, value = base) => ({ rooms: [value], place: { at: 'room', id, tab, start } as Place });
  const at = (place: Place) => ({ rooms: [base], place });
  switch (view) {
    case 'preview': return at({ at: 'preview', group: discover[1] });
    case 'invite': return at({ at: 'preview', group: invitation });
    case 'create': return at({ at: 'create' });
    case 'chat': return room('chat');
    case 'replies': return room('chat', { open: lifted.id });
    case 'reply': return room('chat', { replyTo: back.id });
    case 'workout': return room('chat', { workout: lifted.id });
    case 'add': return room('chat', { adding: true });
    case 'quiet': return room('chat', undefined, { ...base, quiet: true });
    case 'together': return room('together');
    case 'checked-in': return room('together', undefined, checkIn(base, 'Taking it easy', 'A walk after lunch, nothing heavy.'));
    case 'people': return room('people');
    case 'log': return at({ at: 'log', id });
    case 'share': return at({ at: 'share', id });
    case 'shared': {
      const session = sampleHistory(Date.now())[0];
      const [next, messageId] = say(base, { workout: trimmed(fromSession(session, 'lb'), { weights: false, minutes: true }), text: 'Took it one set at a time.', from: session.id });
      return room('chat', { arrived: messageId }, answer(next, back.id, 'Glad it is behaving.'));
    }
    case 'manage': return at({ at: 'manage', id, tab: 'chat' });
    case 'safety': return at({ at: 'safety', id, messageId: back.id });
    default: return at({ at: 'directory' });
  }
}

function CrewPages({ design, fresh, shareId, back, onSummary, visible = true, history, profile, onLogged }: GroupsProps) {
  const { theme } = design;
  const [initial] = useState(() => opening(openingView(), !!fresh));
  const [rooms, setRooms] = useState(initial.rooms);
  const [place, go] = useState<Place>(initial.place);
  const [handled, setHandled] = useState<string>();
  // A new number for every visit to the share page, so no earlier choice is ever carried into the next one.
  const [visit, setVisit] = useState(0);
  // Counts the taps that posted or joined, so a second tap never reaches the page that follows.
  const [landed, setLanded] = useState(0);
  const [declined, decline] = useState(false);
  const [left, setLeft] = useState<Room>();
  // What a person left on the table in each chat: half-written words, their place and what they had opened.
  const [desks] = useState<Record<string, Desk>>(() => ({}));
  const deskOf = (id: string) => desks[id] ??= { texts: {}, open: [], cards: [], seen: false, lines: [] };
  // The same for forms: what was typed or chosen, but never who gets to see it.
  const [shelf] = useState<Shelf>(() => ({}));
  const unit = profile?.unit ?? 'lb';
  const [sample] = useState(() => sampleHistory(Date.now()));
  const sessions = history ?? sample;

  // A recap opens straight on its own workout. Leaving that page always returns to the recap.
  if (shareId !== handled) {
    setHandled(shareId);
    setVisit(visit + 1);
    go(shareId ? { at: 'share', sessionId: shareId } : { at: 'directory' });
  }

  function save(next: Room[]) {
    const shown = next.find(room => !room.muted);
    setRooms(next);
    onSummary(shown?.group.title ?? 'Groups', shown ? summary(shown) : next.length ? 'Kept off Today' : 'Here if you ever want company');
  }
  const change = (room: Room) => save(rooms.map(old => old.group.id === room.group.id ? room : old));
  const room = 'id' in place && place.id ? rooms.find(item => item.group.id === place.id) : undefined;
  const directory = () => {
    // Whatever was opened has been seen, so it is no longer news.
    setRooms(all => all.map(item => desks[item.group.id]?.seen ? { ...item, newFrom: undefined, answered: undefined } : item));
    go({ at: 'directory' });
  };
  const enter = (id: string, tab: Tab = 'chat', start?: ChatStart) => { setLeft(undefined); go({ at: 'room', id, tab, start }); };

  /** Posts one workout to exactly the chosen rooms. With none chosen, nothing leaves the person's own history. */
  function send(workout: SharedWorkout, choice: ShareChoice, from?: string) {
    const receipt = from ?? 'share-' + Date.now();
    const posted = new Map<string, string>();
    save(rooms.map(item => {
      if (!choice.rooms.includes(item.group.id)) return item;
      const [next, id] = say(item, { text: choice.note?.trim() || undefined, workout: trimmed(workout, choice), from: receipt });
      posted.set(item.group.id, id);
      return next;
    }));
    haptic('success');
    return { receipt, posted };
  }
  const unshare = (receipt: string, only?: string) => save(rooms.map(item => only && only !== item.group.id ? item : { ...item, messages: item.messages.filter(m => m.author !== 'me' || m.from !== receipt) }));

  useScreenName(place.at === 'room' ? tabNames[place.tab] : place.at === 'share' && place.done ? 'Workout shared' : names[place.at], visible);

  const admit = (joined: Room) => {
    setLanded(landed + 1);
    save([joined, ...rooms]);
    if (shareId) go({ at: 'share', sessionId: shareId }); else enter(joined.group.id);
  };

  let page;
  if (place.at === 'room' && room) page = (
    <RoomPage key={room.group.id} theme={theme} room={room} tab={place.tab} start={place.start} desk={deskOf(room.group.id)} change={change}
      select={(tab, start) => go({ ...place, tab, start })}
      backLabel={shareId ? 'Recap' : 'Groups'} back={shareId ? back : directory} manage={() => go({ at: 'manage', id: room.group.id, tab: place.tab })}
      safety={(messageId, replyId) => go({ at: 'safety', id: room.group.id, messageId, replyId })}
      log={() => go({ at: 'log', id: room.group.id })} logToo={move => go({ at: 'log', id: room.group.id, move })}
      share={() => { setVisit(visit + 1); go({ at: 'share', id: room.group.id }); }} />
  );
  else if (place.at === 'manage' && room) page = (
    <Manage theme={theme} room={room} change={change} back={() => enter(room.group.id, place.tab)}
      leave={() => { delete desks[room.group.id]; setLeft(room); save(rooms.filter(item => item !== room)); directory(); }} />
  );
  else if (place.at === 'safety' && room) page = (
    <Safety theme={theme} room={room} messageId={place.messageId} replyId={place.replyId}
      done={(next, did) => {
        const message = room.messages.find(item => item.id === place.messageId);
        const post = message?.replies.find(item => item.id === place.replyId) ?? message;
        const line = putAway(room, place.messageId, place.replyId, did, post?.author ?? '');
        const desk = deskOf(room.group.id);
        desk.lines = [...desk.lines, line];
        change(next);
        setLanded(landed + 1);
        enter(room.group.id, 'chat', { hid: line.key });
      }}
      back={() => enter(room.group.id)} />
  );
  else if (place.at === 'log') page = (
    <Log theme={theme} shelf={shelf} recent={recentNames(sessions)} rooms={rooms} from={place.id} unit={unit} preset={place.move && { move: place.move }}
      back={() => place.id ? enter(place.id) : directory()}
      save={(workout, choice) => {
        const now = Date.now();
        setLanded(landed + 1);
        const unkeep = onLogged?.(sessionFrom(workout, now));
        const { posted } = send(workout, choice, 'logged-' + now);
        const target = place.id && posted.has(place.id) ? place.id : choice.rooms[0] ?? place.id;
        if (target) enter(target, 'chat', posted.has(target) ? { arrived: posted.get(target), sent: true, kept: workout.title, unkeep } : { kept: workout.title, unkeep }); else directory();
      }} />
  );
  else if (place.at === 'share') page = (
    <Share key={`share-${visit}`} theme={theme} rooms={rooms} from={place.id} unit={unit} sessions={sessions}
      sessionId={place.sessionId} first={place.taken?.receipt} recap={!!shareId} done={place.done}
      send={(session, choice) => {
        const { receipt, posted } = send(fromSession(session, unit), choice, session.id);
        setLanded(landed + 1);
        // Shared from a chat, it is simply there in that chat. From a recap, the recap stays one step away.
        const here = place.id && posted.get(place.id);
        if (place.id && here) { enter(place.id, 'chat', { arrived: here, sent: true }); return; }
        go({ ...place, sessionId: session.id, taken: undefined, done: { rooms: [...posted.keys()], receipt } });
      }}
      taken={place.taken?.rooms}
      undo={(receipt, only) => {
        const messages: Record<string, Message> = {};
        for (const item of rooms) for (const m of item.messages) if (m.author === 'me' && m.from === receipt && (!only || only === item.group.id)) messages[item.group.id] = m;
        unshare(receipt, only);
        setVisit(visit + 1);
        go({ ...place, sessionId: shareId, done: undefined, taken: { rooms: Object.keys(messages), receipt, messages } });
      }}
      putBack={() => {
        const { taken } = place;
        if (!taken?.messages) return;
        save(rooms.map(item => {
          const message = taken.messages?.[item.group.id];
          return message ? { ...item, messages: [...item.messages, message] } : item;
        }));
        go({ ...place, taken: undefined, sessionId: shareId ?? taken.receipt, done: { rooms: taken.rooms, receipt: taken.receipt } });
      }}
      see={id => enter(id, 'chat', { arrived: rooms.find(r => r.group.id === id)?.messages.findLast(m => m.author === 'me' && !!m.workout)?.id })}
      discover={directory}
      back={() => { if (shareId) back(); else if (place.id) enter(place.id); else directory(); }} />
  );
  else if (place.at === 'create') page = <Create theme={theme} shelf={shelf} back={directory} start={admit} />;
  else if (place.at === 'preview') page = <Preview theme={theme} shelf={shelf} group={place.group} back={directory} backLabel="Groups" admit={admit} />;
  else page = (
    <Directory theme={theme} rooms={rooms} back={shareId ? () => go({ at: 'share', sessionId: shareId }) : back} backLabel={shareId ? 'Back' : 'Today'}
      declined={declined} decline={decline} left={left && !rooms.some(item => item.group.id === left.group.id) ? left : undefined}
      rejoin={() => { if (left) save([left, ...rooms]); setLeft(undefined); }}
      open={(id, tab) => enter(id, tab)} thread={(id, open) => enter(id, 'chat', { open })} create={() => go({ at: 'create' })} preview={group => go({ at: 'preview', group })} />
  );
  return <View style={styles.fill} testID="crew">{page}{landed > 0 && <TapShield key={`shield-${landed}`} />}</View>;
}
