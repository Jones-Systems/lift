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
import { Find, lookingFor, type FindStart } from './Find';
import { fresh as anyGroup } from './finding';
import type { Described } from './listings';
import type { Step } from './JoinPreview';
import { block, carried } from './neighbors';
import { openingView, useScreenName, type View as Opening } from './entry';
import { LogExercise } from './LogExercise';
import { Manage } from './Manage';
import {
  answer, checkIn, discover, fromSession, invitation, join, sampleRoom, say, sessionFrom, summary, templates, trimmed, visibleMessages,
  type Identity, type Message, type Room, type SharedWorkout,
} from './model';
import { OutsideShare, type OutsideStart } from './OutsideShare';
import { PersonPage, type PersonStart } from './PersonPage';
import { RoomPage, type Tab } from './Room';
import { Safety } from './Safety';
import { TapShield } from './TapShield';
import { ShareWorkout, type ShareChoice } from './ShareWorkout';

/** What the chat should do as it opens. Used by review links and by the way back from a share. */
export type ChatStart = { open?: string; replyTo?: string; workout?: string; adding?: boolean; arrived?: string;
  /** Something just saved to the person's own history and shown to nobody, such as "Squat". */
  kept?: string;
  /** What Safety just hid, said once with a way to undo it. `before` is the room as it was. */
  hid?: { did: 'flagged' | 'hidden'; reply: boolean; before: Room };
  /** The message someone was at when they opened a person's page. */
  near?: string;
};
type Place =
  | { at: 'directory' } | { at: 'create' } | { at: 'find'; start?: FindStart }
  /** One person's own page, opened by tapping them anywhere. `from` is where Back goes. */
  | { at: 'person'; id: string; who: Identity; start?: PersonStart; from: Place }
  /** A picture of one workout for outside Form. It is given the whole workout, and decides nothing for the person. */
  | { at: 'outside'; workout: SharedWorkout; start?: OutsideStart; from: Place }
  | { at: 'preview'; group: Described; creating?: boolean; step?: Step; from?: 'find' }
  | { at: 'room'; id: string; tab: Tab; start?: ChatStart; justShared?: { rooms: string[]; receipt: string } }
  | { at: 'manage'; id: string } | { at: 'safety'; id: string; messageId: string; replyId?: string }
  | { at: 'log'; id?: string } | { at: 'share'; id?: string; sessionId?: string; done?: Sent; taken?: Sent };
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
    case 'join': return at({ at: 'preview', group: discover[1], step: 'join' });
    case 'create-write': return at({ at: 'preview', group: templates[0], creating: true, step: 'write' });
    case 'create': return at({ at: 'create' });
    case 'find': return at({ at: 'find' });
    case 'find-open': return at({ at: 'find', start: 'open' });
    case 'find-filtered': return at({ at: 'find', start: 'filtered' });
    case 'find-none': return at({ at: 'find', start: 'none' });
    case 'person': return person();
    case 'block': return person('block');
    case 'report': return person('report');
    case 'blocked': return { ...person(), rooms: block([base, second], 'Acorn', true) };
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
    case 'checked-in': return room('together', undefined, checkIn(base, 'Taking it easy', 'Tea first, then a stretch.'));
    case 'people': return room('people');
    case 'log': return at({ at: 'log', id });
    case 'share': return at({ at: 'share', id });
    case 'shared': {
      const session = sampleHistory(Date.now())[0];
      const [next, messageId] = say(base, { workout: trimmed(fromSession(session, 'lb'), { weights: false, minutes: true }), text: 'Took it one set at a time.', from: session.id });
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
  // What someone is looking for stays as it was while they look inside a group.
  const [looking, look] = useState(() => lookingFor(initial.place.at === 'find' ? initial.place.start : undefined));
  const [asked, setAsked] = useState<readonly string[]>([]);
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
  const unshare = (receipt: string) => save(rooms.map(item => ({ ...item, messages: item.messages.filter(m => m.author !== 'me' || m.from !== receipt) })));

  useScreenName(place.at === 'room' ? tabNames[place.tab] : place.at === 'share' && place.done ? 'Workout shared'
    : place.at === 'preview' && place.step ? (place.step === 'join' ? 'Your name here' : 'Say what it’s like') : names[place.at], visible);

  const common = { theme, design, reduced };
  let page;
  if (place.at === 'room' && room) page = (
    <RoomPage key={room.group.id} {...common} room={room} tab={place.tab} start={place.start} change={change}
      select={tab => go({ ...place, tab, start: undefined })}
      backLabel={shareId ? 'Recap' : 'Groups'} back={shareId ? back : directory} manage={() => go({ at: 'manage', id: room.group.id })}
      safety={(messageId, replyId) => go({ at: 'safety', id: room.group.id, messageId, replyId })}
      person={(who, near) => go({ at: 'person', id: room.group.id, who, from: { at: 'room', id: room.group.id, tab: place.tab, start: near ? { near } : undefined } })}
      outside={workout => go({ at: 'outside', workout, from: { at: 'room', id: room.group.id, tab: place.tab } })}
      log={() => go({ at: 'log', id: room.group.id })} share={() => { setVisit(visit + 1); go({ at: 'share', id: room.group.id }); }} />
  );
  else if (place.at === 'manage' && room) page = (
    <Manage {...common} room={room} rooms={rooms} change={change} changeAll={save} back={() => enter(room.group.id)}
      leave={() => { save(rooms.filter(item => item !== room)); directory(); }} />
  );
  else if (place.at === 'safety' && room) page = (
    <Safety {...common} room={room} messageId={place.messageId} replyId={place.replyId}
      done={(next, did) => {
        change(next);
        setLanded(landed + 1);
        enter(room.group.id, 'chat', { ...(place.replyId && { open: place.messageId }), hid: { did, reply: !!place.replyId, before: room } });
      }}
      person={who => go({ at: 'person', id: room.group.id, who, start: 'care', from: place })}
      back={() => enter(room.group.id, 'chat', visibleMessages(room).some(item => item.id === place.messageId) ? { open: place.messageId } : undefined)} />
  );
  else if (place.at === 'person' && room) page = (
    <PersonPage key={place.who} {...common} room={room} rooms={rooms} who={place.who} start={place.start} change={change} changeAll={save}
      // Someone just blocked or hidden has no message left to go back to.
      back={() => place.from.at === 'safety' && (room.blocked.includes(place.who) || room.hushed?.includes(place.who)) ? enter(room.group.id) : go(place.from)} />
  );
  else if (place.at === 'outside') page = (
    <OutsideShare {...common} workout={place.workout} name={rooms[0]?.alias} start={place.start} back={() => go(place.from)} />
  );
  else if (place.at === 'find') page = (
    <Find {...common} rooms={rooms} start={place.start} asked={asked} looking={looking} look={look} back={directory} create={() => go({ at: 'create' })} open={group => go({ at: 'preview', group, from: 'find' })} />
  );
  else if (place.at === 'log') page = (
    <LogExercise {...common} rooms={rooms} from={place.id} unit={unit}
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
      sessionId={place.sessionId} recap={!!shareId} done={place.done}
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
      outside={session => go({ at: 'outside', workout: { ...fromSession(session, unit), weights: true }, from: { ...place, sessionId: session.id } })}
      discover={directory}
      back={() => { if (shareId) back(); else if (place.id) enter(place.id); else directory(); }} />
  );
  else if (place.at === 'create') page = <Create {...common} rooms={rooms} back={directory} choose={group => go({ at: 'preview', group, creating: true, step: 'write' })} />;
  else if (place.at === 'preview') page = (
    <Preview {...common} group={place.group} creating={place.creating} step={place.step} next={(step, group) => go({ ...place, step, group })}
      asked={asked.includes(place.group.id)} ask={on => setAsked(on ? [...asked, place.group.id] : asked.filter(id => id !== place.group.id))}
      back={() => place.step === 'join' ? go({ ...place, step: place.creating ? 'write' : undefined }) : place.creating ? go({ at: 'create' }) : place.from ? go({ at: 'find' }) : directory()}
      admit={joined => {
        setLanded(landed + 1);
        save([carried(joined, rooms), ...rooms]);
        if (shareId) go({ at: 'share', sessionId: shareId }); else enter(joined.group.id);
      }} />
  );
  else page = (
    <Directory {...common} rooms={rooms} back={shareId ? () => go({ at: 'share', sessionId: shareId }) : back} backLabel={shareId ? 'Back' : 'Today'}
      open={id => enter(id)} create={() => go({ at: 'create' })} find={() => { look(anyGroup); go({ at: 'find' }); }} preview={group => go({ at: 'preview', group })} />
  );
  return <View style={s.fill} testID="crew">{page}{landed > 0 && <TapShield key={landed} />}</View>;
}
