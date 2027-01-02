// The group screens in Dawn's style. Any edition can mount <Crew /> with its own design: every screen takes its
// colors and type from the theme it is given, and only crew.tokens.ts holds colors of its own.
import { useState } from 'react';
import { View } from 'react-native';
import { MotionProvider } from '../../../features/shared/motionProvider';
import { haptic } from '../../../features/shared/motion';
import type { GroupsProps } from '../../contract';
import { sampleHistory } from '../../demoStore';
import { s } from '../../groups/ui';
import { Create, Directory, Preview } from './Directory';
import { Find, type FindStart } from './Find';
import { openingView, useScreenName, type View as Opening } from './entry';
import { LogExercise } from './LogExercise';
import { Manage } from './Manage';
import {
  answer, checkIn, discover, feelings, fromSession, invitation, join, sampleRoom, say, sessionFrom, summary, trimmed, visibleMessages,
  type Answer, type Identity, type Listing, type Message, type Room, type SharedWorkout,
} from './model';
import { OutsideShare, type OutsideStart } from './OutsideShare';
import { PersonPage, type PersonStart } from './PersonPage';
import { RoomPage, type Tab } from './Room';
import { Safety } from './Safety';
import { TapShield } from './TapShield';
import { ShareWorkout, type ShareChoice, type ShareDraft } from './ShareWorkout';

/** What the chat should do as it opens. Used by review links and by the way back from a share. */
export type ChatStart = { open?: string; replyTo?: string; workout?: string; adding?: boolean; arrived?: string;
  /** A check-in being prepared in Together. Nobody sees it before it is sent. */
  checking?: Answer & { note?: string; own?: boolean };
  /** Something just saved to the person's own history and shown to nobody, such as "Squat". */
  kept?: string;
  /** What Safety just hid, said once with a way to undo it. `before` is the room as it was. */
  hid?: { did: 'flagged' | 'blocked'; who: string; reply: boolean; before: Room };
};
type Place =
  | { at: 'directory' } | { at: 'create' } | { at: 'find'; start?: FindStart }
  /** One person's own page, opened by tapping them anywhere. `from` is where Back goes. */
  | { at: 'person'; id: string; who: Identity; start?: PersonStart; from: Place }
  /** A picture of one workout for outside Form. It is given the whole workout, and decides nothing for the person. */
  | { at: 'outside'; workout: SharedWorkout; start?: OutsideStart; from: Place }
  | { at: 'preview'; group: Listing; creating?: boolean; from?: 'find' }
  | { at: 'room'; id: string; tab: Tab; start?: ChatStart; justShared?: { rooms: string[]; receipt: string } }
  | { at: 'manage'; id: string } | { at: 'safety'; id: string; messageId: string; replyId?: string }
  | { at: 'log'; id?: string; posting?: boolean } | { at: 'share'; id?: string; sessionId?: string; draft?: ShareDraft; done?: Sent; taken?: Sent };
/** One workout in the rooms it went to, kept whole so that taking it back can itself be undone. */
type Sent = { rooms: string[]; receipt: string; messages?: Record<string, Message> };

const names: Record<Place['at'], string> = {
  directory: 'Your groups', create: 'Start a group', preview: 'Look inside a group', room: 'Chat', manage: 'Manage group',
  safety: 'Flag or hide a message', log: 'Log an exercise', share: 'Share a workout',
  find: 'Find a group', person: 'A person’s page', outside: 'Share outside Form',
};
const tabNames: Record<Tab, string> = { chat: 'Chat', together: 'Together', people: 'People' };

export function Crew(props: GroupsProps) {
  return (
    <MotionProvider reduceMotion={props.reduced || undefined}>
      <CrewPages key={props.fresh ? 'guest' : 'sample'} {...props} />
    </MotionProvider>
  );
}

function opening(view: Opening | undefined, fresh: boolean): { rooms: Room[]; place: Place } {
  if (fresh || view === 'fresh') return { rooms: [], place: { at: 'directory' } };
  const base = sampleRoom();
  const id = base.group.id;
  const [first, , third] = visibleMessages(base);
  // A second crew, so the front page and every choice of where to share have more than one to show.
  const second = join(discover[2], 'Bluebird');
  const room = (tab: Tab, start?: ChatStart, value = base) => ({ rooms: [value, second], place: { at: 'room', id, tab, start } as Place });
  const at = (place: Place) => ({ rooms: [base, second], place });
  const workout = () => ({ ...fromSession(sampleHistory(Date.now())[0], 'lb'), weights: true });
  const outside = (start?: OutsideStart) => at({ at: 'outside', workout: workout(), start, from: { at: 'share', id } });
  const person = (start?: PersonStart) => at({ at: 'person', id, who: 'Acorn', start, from: { at: 'room', id, tab: 'people' } });
  switch (view) {
    case 'preview': return at({ at: 'preview', group: discover[1] });
    case 'invite': return at({ at: 'preview', group: invitation });
    case 'create': return at({ at: 'create' });
    case 'find': return at({ at: 'find' });
    case 'find-filtered': return at({ at: 'find', start: 'filtered' });
    case 'find-none': return at({ at: 'find', start: 'none' });
    case 'person': return person();
    case 'block': return person('block');
    case 'outside': return outside();
    case 'outside-photo': return outside('photo');
    case 'outside-list': return outside('list');
    case 'outside-more': return outside('more');
    case 'outside-send': return outside('send');
    case 'chat': return room('chat');
    case 'replies': return room('chat', { open: first.id });
    case 'reply': return room('chat', { replyTo: first.id });
    case 'workout': return room('chat', { workout: third.id });
    case 'add': return room('chat', { adding: true });
    case 'quiet': return room('chat', undefined, { ...base, quiet: true });
    case 'together': return room('together');
    case 'checked-in': return room('together', undefined, checkIn(base, feelings[1], 'Tea first, then a stretch.'));
    case 'checking-in': return room('together', { checking: { ...feelings[1], note: 'Tea first, then a stretch.' } });
    case 'checking-in-own': return room('together', { checking: { mark: 'rain', feeling: 'Gray out, but I’m glad I got up', own: true } });
    case 'checked-in-own': return room('together', undefined, checkIn(base, { mark: 'rain', feeling: 'Gray out, but I’m glad I got up' }));
    case 'people': return room('people');
    case 'log': return at({ at: 'log', id });
    case 'log-post': return at({ at: 'log', id, posting: true });
    case 'share': return at({ at: 'share', id });
    case 'share-words': return at({ at: 'share', id, draft: { note: 'Big workout today. Legs are still talking to me.' } });
    case 'share-weights': return at({ at: 'share', id, draft: { weights: true, minutes: true } });
    case 'share-pick': return at({ at: 'share' });
    case 'share-sent': {
      const session = sampleHistory(Date.now())[0];
      const [next] = say(base, { workout: trimmed(fromSession(session, 'lb'), { weights: false, minutes: false }), text: 'Big workout today. Legs are still talking to me.', from: session.id });
      return { rooms: [next, second], place: { at: 'share', id, sessionId: session.id, done: { rooms: [id], receipt: session.id } } };
    }
    case 'shared': {
      const session = sampleHistory(Date.now())[0];
      const [next, messageId] = say(base, { workout: trimmed(fromSession(session, 'lb'), { weights: false, minutes: false }), text: 'Took it one set at a time.', from: session.id });
      return room('chat', { arrived: messageId }, answer(next, first.id, 'On my way.'));
    }
    case 'manage': return at({ at: 'manage', id });
    case 'safety': return at({ at: 'safety', id, messageId: first.id });
    default: return at({ at: 'directory' });
  }
}

function CrewPages({ design, reduced, fresh, shareId, back, onSummary, visible = true, history, profile, onLogged }: GroupsProps) {
  const { theme } = design;
  const [initial] = useState(() => opening(openingView(), !!fresh));
  const [rooms, setRooms] = useState(initial.rooms);
  const [place, go] = useState<Place>(initial.place);
  const [handled, setHandled] = useState<string>();
  // A new number for every visit to the share page, so no earlier choice is ever carried into the next one.
  const [visit, setVisit] = useState(0);
  // Counts the taps that posted or joined, so a second tap never reaches the page that follows.
  const [landed, setLanded] = useState(0);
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
  const directory = () => go({ at: 'directory' });
  const enter = (id: string, tab: Tab = 'chat', start?: ChatStart) => go({ at: 'room', id, tab, start });

  /** Posts one workout to exactly the chosen rooms. With none, it only stays in the person's own history. */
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
  const unshare = (receipt: string) => save(rooms.map(item => ({ ...item, messages: item.messages.filter(m => m.author !== 'me' || m.from !== receipt) })));

  useScreenName(place.at === 'room' ? tabNames[place.tab] : place.at === 'share' && place.done ? 'Workout shared' : names[place.at], visible);

  const common = { theme, design, reduced };
  let page;
  if (place.at === 'room' && room) page = (
    <RoomPage key={room.group.id} {...common} room={room} tab={place.tab} start={place.start} change={change}
      select={tab => go({ ...place, tab, start: undefined })}
      backLabel={shareId ? 'Recap' : 'Groups'} back={shareId ? back : directory} manage={() => go({ at: 'manage', id: room.group.id })}
      safety={(messageId, replyId) => go({ at: 'safety', id: room.group.id, messageId, replyId })}
      person={who => go({ at: 'person', id: room.group.id, who, from: { at: 'room', id: room.group.id, tab: place.tab } })}
      outside={workout => go({ at: 'outside', workout, from: { at: 'room', id: room.group.id, tab: place.tab } })}
      log={() => go({ at: 'log', id: room.group.id })} share={() => { setVisit(visit + 1); go({ at: 'share', id: room.group.id }); }} />
  );
  else if (place.at === 'manage' && room) page = (
    <Manage {...common} room={room} change={change} back={() => enter(room.group.id)}
      leave={() => { save(rooms.filter(item => item !== room)); directory(); }} />
  );
  else if (place.at === 'safety' && room) page = (
    <Safety {...common} room={room} messageId={place.messageId} replyId={place.replyId}
      done={(next, did) => {
        const message = room.messages.find(item => item.id === place.messageId);
        const post = message?.replies.find(item => item.id === place.replyId) ?? message;
        change(next);
        setLanded(landed + 1);
        enter(room.group.id, 'chat', { ...(place.replyId && did === 'flagged' && { open: place.messageId }), hid: { did, who: post?.author ?? '', reply: !!place.replyId, before: room } });
      }}
      back={() => enter(room.group.id, 'chat', visibleMessages(room).some(item => item.id === place.messageId) ? { open: place.messageId } : undefined)} />
  );
  else if (place.at === 'person' && room) page = (
    <PersonPage key={place.who} {...common} room={room} rooms={rooms} who={place.who} start={place.start} change={change} back={() => go(place.from)} />
  );
  else if (place.at === 'outside') page = (
    <OutsideShare {...common} workout={place.workout} name={rooms[0]?.alias} start={place.start} back={() => go(place.from)} />
  );
  else if (place.at === 'find') page = (
    <Find {...common} rooms={rooms} start={place.start} back={directory} open={group => go({ at: 'preview', group, from: 'find' })} />
  );
  else if (place.at === 'log') page = (
    <LogExercise {...common} rooms={rooms} from={place.id} unit={unit} posting={place.posting}
      back={() => place.id ? enter(place.id) : directory()}
      save={(workout, choice) => {
        const now = Date.now();
        setLanded(landed + 1);
        onLogged?.(sessionFrom(workout, now));
        const { posted } = send(workout, choice, 'logged-' + now);
        const target = place.id && posted.has(place.id) ? place.id : choice.rooms[0] ?? place.id;
        if (target) enter(target, 'chat', posted.has(target) ? { arrived: posted.get(target) } : { kept: workout.title }); else directory();
      }} />
  );
  else if (place.at === 'share') page = (
    <ShareWorkout key={visit} {...common} rooms={rooms} from={place.id} unit={unit} sessions={sessions}
      sessionId={place.sessionId} recap={!!shareId} draft={place.draft} done={place.done}
      send={(session, choice) => {
        const { receipt, posted } = send(fromSession(session, unit), choice, session.id);
        go({ ...place, sessionId: session.id, taken: undefined, done: { rooms: [...posted.keys()], receipt } });
      }}
      taken={place.taken?.rooms}
      undo={receipt => {
        const messages: Record<string, Message> = {};
        for (const item of rooms) for (const m of item.messages) if (m.author === 'me' && m.from === receipt) messages[item.group.id] = m;
        unshare(receipt);
        setVisit(visit + 1);
        go({ ...place, sessionId: shareId, draft: undefined, done: undefined, taken: { rooms: Object.keys(messages), receipt, messages } });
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
      outside={(session, draft) => go({ at: 'outside', workout: { ...fromSession(session, unit), weights: true }, from: { ...place, sessionId: session.id, draft, taken: undefined } })}
      discover={directory}
      back={() => { if (shareId) back(); else if (place.id) enter(place.id); else directory(); }} />
  );
  else if (place.at === 'create') page = <Create {...common} rooms={rooms} back={directory} choose={group => go({ at: 'preview', group, creating: true })} />;
  else if (place.at === 'preview') page = (
    <Preview {...common} group={place.group} creating={place.creating} back={() => place.creating ? go({ at: 'create' }) : place.from ? go({ at: 'find' }) : directory()}
      admit={joined => {
        setLanded(landed + 1);
        save([joined, ...rooms]);
        if (shareId) go({ at: 'share', sessionId: shareId }); else enter(joined.group.id);
      }} />
  );
  else page = (
    <Directory {...common} rooms={rooms} back={shareId ? () => go({ at: 'share', sessionId: shareId }) : back} backLabel={shareId ? 'Back' : 'Today'}
      open={id => enter(id)} create={() => go({ at: 'create' })} find={() => go({ at: 'find' })} preview={group => go({ at: 'preview', group })} />
  );
  return <View style={s.fill} testID="crew">{page}{landed > 0 && <TapShield key={landed} />}</View>;
}
