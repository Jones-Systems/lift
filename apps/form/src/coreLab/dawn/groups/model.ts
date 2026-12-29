import type { FigureMovement } from '../../../features/shared/illustration';
import { loadLabel } from '../../../features/training/model';
import type { Profile, Session } from '../../contract';
import type { ToneId } from './look.tokens';
import type { BodyMove } from './figure';
import { bodyFor } from './catalog';

// Everyone here is made up. A name is whatever a person chose to be called in this group.
export type Alias = string;
export type Identity = string;
export type Time = 'Morning' | 'Midday' | 'Evening';
/** Only what can be shown before joining. */
export type Listing = {
  id: string; title: string; about: string; tone: ToneId; access: 'Open' | 'Invite only';
  time?: Time; people: number; busy?: string; note?: string; from?: Identity;
};

export const discover: Listing[] = [
  { id: 'early', title: 'Morning Crew', tone: 'evergreen', access: 'Open', time: 'Morning', people: 6, busy: 'Mostly 6 to 9 am',
    about: 'A little company while the day gets going. Most of us train at home.' },
  { id: 'steady', title: 'Starting Again', tone: 'clay', access: 'Open', time: 'Morning', people: 14, busy: 'Mostly 7 to 10 am',
    about: 'For coming back after time away, an injury or a busy few years.' },
  { id: 'home', title: 'Dumbbells at Home', tone: 'umber', access: 'Open', time: 'Midday', people: 9, busy: 'Mostly around noon',
    about: 'Short sessions with whatever weights you have in the house.' },
  { id: 'knees', title: 'Kind to the Knees', tone: 'olive', access: 'Open', time: 'Evening', people: 11, busy: 'Mostly 5 to 8 pm',
    about: 'Swapping movements that work around sore or replaced joints.' },
];
export const invitation: Listing = {
  id: 'night', title: 'Evening Strength', tone: 'slate', access: 'Invite only', time: 'Evening', people: 5, busy: 'Mostly after 8 pm', from: 'Marcus',
  about: 'Five of us who lift after dinner and compare notes.',
};
export const reasons = ['Unkind or pushy', 'Private information', 'Unsafe advice', 'Something else'] as const;
/** Who is made up to arrive when a demo invitation is used. */
export const sampleGuest: Identity = 'Joan';

export type Unit = Profile['unit'];
export type Author = 'me' | Identity;
export type Reason = typeof reasons[number];

/** What a workout looks like once someone has chosen to share it. Weights travel only when they said so. */
export type SharedSet = { reps: number; kg: number };
export type SharedMove = { id: string; name: string; movement: FigureMovement; weighted: boolean; sets: SharedSet[];
  /** The movement the 3D body can show, when it has one. */
  body?: BodyMove };
export type SharedWorkout = {
  kind: 'workout' | 'exercise';
  title: string;
  /** Left out when the person kept their time private. */
  minutes?: number;
  moves: SharedMove[];
  /** False means the group reads "Weights kept private", never a zero. */
  weights: boolean;
  unit: Unit;
};

export type Reply = { id: string; author: Author; text: string; cheers: Identity[]; cheered?: boolean; flagged?: Reason };
export type Message = {
  id: string; author: Author; text?: string; workout?: SharedWorkout;
  /** Short spoken time such as "7:12 am". */
  when: string;
  day?: 'Yesterday';
  edited?: boolean;
  cheers: Identity[]; cheered?: boolean; replies: Reply[]; flagged?: Reason;
  /** Which of the person's own workouts this came from, so it is never offered twice by accident. */
  from?: string;
};

export const feelings = ['Training today', 'Taking it easy', 'Rest day', 'A hard day'] as const;
export type Feeling = typeof feelings[number];
export type CheckIn = { id: string; author: Author; feeling: Feeling; note?: string; when: string; cheers: Identity[]; cheered?: boolean };
export type News = { id: string; text: string; when: string };
/** What reaches the person on their phone. */
export const alerts = ['Everything', 'Replies to me', 'Nothing'] as const;
export type Alerts = typeof alerts[number];

export type Room = {
  group: Listing;
  alias: Alias;
  /** Shown in People. Off until chosen. */
  listed: boolean;
  /** Keeps this group off Today. */
  muted: boolean;
  alerts: Alerts;
  /** Just reading: nothing in the room asks for a message or a check-in. */
  quiet: boolean;
  roster: Identity[];
  /** People here who keep their names off the list. They still read, so sharing counts them. */
  unlisted: number;
  blocked: Identity[];
  /** Oldest first, the way a chat reads. */
  messages: Message[];
  checkIns: CheckIn[];
  news: News[];
  /** How many people dropped in on each of the last six days. Today is counted live. Never split by person. */
  week: { day: string; long: string; count: number }[];
  /** The first message that arrived since the last visit. */
  newFrom?: string;
  /** The person's own message that has been answered since then. */
  answered?: string;
};

let serial = 0;
export const newId = (prefix: string) => `${prefix}-${++serial}`;
const move = (id: string, name: string, movement: FigureMovement, reps: number[], weighted = false): SharedMove =>
  ({ id, name, movement, weighted, sets: reps.map(count => ({ reps: count, kg: 0 })), body: bodyFor(name) });

type Seed = Omit<Message, 'id' | 'replies' | 'cheers'> & { cheers?: Identity[]; replies?: [Author, string, Identity[]?][] };
const conversations: Record<string, Seed[]> = {
  early: [
    { author: 'Dana', day: 'Yesterday', when: '7:15 am', cheers: ['Walter'], text: 'Has anyone found a good time of day for the longer sessions? Evenings keep slipping away from me.',
      replies: [['Walter', 'Straight after breakfast, before I can talk myself out of it.', ['Dana']]] },
    { author: 'me', day: 'Yesterday', when: '6:20 pm', cheers: ['Ines', 'Marcus'], text: 'Got twenty minutes in before work. The stairs at the station felt easier.',
      replies: [
        ['Marcus', 'That’s the one I notice too. Good going.'],
        ['Ines', 'Stairs are my test as well. How long have you been at it?'],
      ] },
    { author: 'Walter', when: '6:40 am', cheers: ['Dana', 'Ines', 'Marcus'], text: 'Kept the weight where it was and slowed down. My back was happy with that.',
      workout: { kind: 'workout', title: 'Full-body strength', minutes: 32, weights: false, unit: 'lb',
        moves: [move('deadlift', 'Deadlift', 'hinge', [8, 8, 6], true), move('row', 'Bent-over row', 'row', [10, 10], true), move('floor', 'Push-up', 'push', [8, 7])] },
      replies: [
        ['Dana', 'Slowing down changed everything for me.', ['Walter']],
        ['Ines', 'How do you keep your back flat on the last few?'],
        ['Walter', 'I stop two reps before it gets hard to hold.', ['Ines']],
        ['Marcus', 'Trying this on Thursday.'],
      ] },
    { author: 'Ines', when: '7:05 am', cheers: ['Walter'], text: 'First morning back in three weeks. My shoulder is behaving so far.',
      replies: [['Dana', 'Good to have you back. Go easy on the overhead work.', ['Ines']]] },
    { author: 'Marcus', when: '8:15 am', cheers: ['Dana'], text: 'I’m starting at eight tomorrow instead of six if anyone wants company.' },
  ],
  steady: [
    { author: 'Ruth', when: '7:20 am', cheers: ['Paul'], text: 'Two sessions this week after a year off. Sore in a good way.' },
    { author: 'Paul', when: '8:02 am', cheers: ['Ruth'], text: 'I nearly talked myself out of it this morning. Glad I went.', replies: [['Ruth', 'So am I.']] },
  ],
  home: [
    { author: 'Leon', when: '12:10 pm', cheers: ['Ruth'], text: 'One pair of tens, fifteen minutes, kitchen floor. Done.' },
    { author: 'Mei', when: '12:40 pm', cheers: ['Leon'], text: 'Does anyone have a way to row without a bench?', replies: [['Leon', 'One hand on a sturdy chair works for me.']] },
  ],
  knees: [
    { author: 'Paul', when: '5:30 pm', cheers: ['Mei'], text: 'Box squats to a high chair have been the easiest on mine.' },
  ],
  night: [
    { author: 'Marcus', when: '9:15 pm', cheers: ['Ruth'], text: 'Bench felt light tonight. Early to bed probably helped.' },
    { author: 'Ruth', when: '9:48 pm', cheers: ['Marcus'], text: 'Just a stretch for me. See you both on Thursday.' },
  ],
};
const arrivals: Record<string, [Identity, Feeling, string, string?][]> = {
  early: [
    ['Walter', 'Training today', '6:38 am', 'Done already, so the afternoon is free.'], ['Ines', 'A hard day', '7:02 am', 'Nervous about the shoulder.'],
    ['Dana', 'Taking it easy', '7:28 am', 'A walk instead of weights.'], ['Marcus', 'Rest day', '8:12 am'],
  ],
  steady: [['Ruth', 'Training today', '7:18 am'], ['Paul', 'Training today', '8:00 am']],
  home: [['Leon', 'Taking it easy', '12:08 pm']], knees: [['Paul', 'Rest day', '5:12 pm']], night: [['Marcus', 'Training today', '9:12 pm']],
};
const pasts: Record<string, number[]> = { early: [3, 5, 4, 2, 5, 4], steady: [4, 6, 5, 3, 6, 5], home: [2, 3, 2, 4, 3, 2], knees: [2, 2, 3, 1, 2, 3], night: [1, 2, 1, 1, 2, 2] };
/** A line people wrote about themselves. */
export const lines: Record<Identity, string> = {
  Walter: 'Lifting since spring. Careful with my back.', Ines: 'Rebuilding a shoulder, one week at a time.', Dana: 'Teaches in the week, trains around it.',
  Marcus: 'Trains before the school run.', Joan: 'New here. Looking forward to it.', Ruth: 'Back after a year away.', Paul: 'New knee, new routine.', Leon: 'Kitchen-floor regular.', Mei: 'Short sessions, most days.',
};

export function join(group: Listing, alias: Alias, options: { listed?: boolean; quiet?: boolean; creating?: boolean; known?: boolean } = {}): Room {
  const { listed = false, quiet = false, creating = false, known = false } = options;
  // Someone who has only just joined has written nothing yet.
  const seeds = creating ? [] : (conversations[group.id] ?? []).filter(seed => known || seed.author !== 'me');
  const messages = seeds.map(({ replies = [], cheers = [], ...seed }): Message => ({
    ...seed, id: newId('message'), cheers,
    replies: replies.map(([author, text, liked = []]) => ({ id: newId('reply'), author, text, cheers: liked })),
  }));
  const checkIns = creating ? [] : (arrivals[group.id] ?? []).map(([author, feeling, when, note]): CheckIn =>
    ({ id: newId('checkin'), author, feeling, when, note, cheers: [] }));
  const today = new Date();
  const week = (creating ? [0, 0, 0, 0, 0, 0] : pasts[group.id] ?? [0, 0, 0, 0, 0, 0]).map((count, i) => {
    const date = new Date(today);
    date.setDate(date.getDate() - (6 - i));
    return { day: date.toLocaleDateString('en-US', { weekday: 'short' }), long: date.toLocaleDateString('en-US', { weekday: 'long' }), count };
  });
  const roster = [...new Set([...messages.map(m => m.author), ...checkIns.map(c => c.author)])].filter(who => who !== 'me');
  const news: News[] = creating ? [{ id: newId('news'), text: `You started ${group.title}.`, when: 'Today' }] : [
    group.id === 'early' ? { id: newId('news'), text: 'Marcus joined the group.', when: 'Monday' } : { id: newId('news'), text: 'Someone new joined the group.', when: 'This week' },
  ];
  return {
    group, alias, listed, muted: false, alerts: 'Replies to me', quiet, roster, unlisted: creating ? 0 : Math.max(0, group.people - roster.length), blocked: [], messages, checkIns, news, week,
    newFrom: known ? messages.find(m => !m.day)?.id : undefined, answered: known ? messages.find(m => m.author === 'me')?.id : undefined,
  };
}
export const sampleRoom = () => join(discover[0], 'Alex', { known: true });

export const nameOf = (room: Room, who: Author): Identity => who === 'me' ? room.alias : who;
const allowed = (room: Room, who: Author) => who === 'me' || !room.blocked.includes(who);
export const visibleReplies = (room: Room, message: Message) => message.replies.filter(r => !r.flagged && allowed(room, r.author));
export const visibleMessages = (room: Room) => room.messages.filter(m => !m.flagged && allowed(room, m.author));
export const visibleCheckIns = (room: Room) => room.checkIns.filter(c => allowed(room, c.author));
export const myCheckIn = (room: Room) => room.checkIns.find(c => c.author === 'me');
export const visibleRoster = (room: Room) => room.roster.filter(who => allowed(room, who));
/** Everyone else who could read something shared here. */
export const readers = (room: Room) => visibleRoster(room).length + room.unlisted;
export const cheerNames = (room: Room, item: { cheers: Identity[]; cheered?: boolean }) =>
  [...item.cheers.filter(who => allowed(room, who)).map(String), ...(item.cheered ? ['you'] : [])];

export const patchMessage = (room: Room, id: string, patch: (message: Message) => Message): Room =>
  ({ ...room, messages: room.messages.map(m => m.id === id ? patch(m) : m) });
export const patchReply = (room: Room, id: string, replyId: string, patch: (reply: Reply) => Reply): Room =>
  patchMessage(room, id, m => ({ ...m, replies: m.replies.map(r => r.id === replyId ? patch(r) : r) }));
/** Puts one thing back where it was and leaves everything that happened since alone. */
export function insertAfter<X extends { id: string }>(list: readonly X[], item: X, after?: string): X[] {
  if (list.some(old => old.id === item.id)) return [...list];
  return list.toSpliced(after === undefined ? 0 : list.findIndex(old => old.id === after) + 1 || list.length, 0, item);
}
export const unblock = (room: Room, who: Identity): Room => ({ ...room, blocked: room.blocked.filter(item => item !== who) });
/** One line in the chat that says what was just taken out, with the way back beside it. */
export type Line = {
  key: string; text: string;
  /** The message or reply it is about, and the message it stood after. */
  id: string; replyId?: string; after?: string;
  /** Works on the room as it is now, so nothing done since is lost. */
  restore(room: Room, after?: string): Room;
};
/** Where a line belongs now, when the message above it may itself be gone. */
export function anchorOf(room: Room, lines: readonly Line[], line: Line): string | undefined {
  let after = line.after;
  for (let step = 0; after !== undefined && step <= lines.length; step += 1) {
    if (room.messages.some(m => m.id === after)) return after;
    after = lines.find(other => other.id === after && !other.replyId)?.after;
  }
  return undefined;
}
const before = (list: readonly { id: string }[], id: string) => list[list.findIndex(item => item.id === id) - 1]?.id;
export function takenBack(room: Room, id: string, replyId?: string): Line | undefined {
  const message = room.messages.find(m => m.id === id);
  if (!message) return undefined;
  const line = { key: newId('line'), id, replyId, after: before(room.messages, id) };
  if (!replyId) return { ...line, text: message.workout ? 'Taken back. It is only yours again.' : 'Message taken back.', restore: (now, after) => ({ ...now, messages: insertAfter(now.messages, message, after) }) };
  const reply = message.replies.find(item => item.id === replyId);
  const above = before(message.replies, replyId);
  return reply && { ...line, text: 'Reply taken back.', restore: now => patchMessage(now, id, m => ({ ...m, replies: insertAfter(m.replies, reply, above) })) };
}
export function putAway(room: Room, id: string, replyId: string | undefined, did: 'flagged' | 'blocked', who: Identity): Line {
  return {
    key: newId('line'), id, replyId: did === 'blocked' ? undefined : replyId, after: before(room.messages, id),
    text: did === 'blocked' ? `${who} is blocked here.` : `${replyId ? 'Reply' : 'Message'} hidden. Only you will notice.`,
    restore: now => did === 'blocked' ? unblock(now, who)
      : replyId ? patchReply(now, id, replyId, item => ({ ...item, flagged: undefined })) : patchMessage(now, id, m => ({ ...m, flagged: undefined })),
  };
}
export function say(room: Room, message: { text?: string; workout?: SharedWorkout; from?: string }): [Room, string] {
  const id = newId('message');
  return [{ ...room, messages: [...room.messages, { ...message, id, author: 'me', when: 'Just now', cheers: [], replies: [] }] }, id];
}
export function answer(room: Room, id: string, text: string): Room {
  return patchMessage(room, id, m => ({ ...m, replies: [...m.replies, { id: newId('reply'), author: 'me', text, cheers: [] }] }));
}
export function checkIn(room: Room, feeling: Feeling, note?: string): Room {
  const others = room.checkIns.filter(c => c.author !== 'me');
  return { ...room, checkIns: [...others, { id: newId('checkin'), author: 'me', feeling, note: note?.trim() || undefined, when: 'Just now', cheers: [] }] };
}
export const undoCheckIn = (room: Room): Room => ({ ...room, checkIns: room.checkIns.filter(c => c.author !== 'me') });

const spelled = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten'];
/** The one way we say how many people checked in, on every page. It never says out of how many. */
export const checkedIn = (count: number) => count ? `${spelled[count] ?? count} checked in today` : 'A quiet day so far';

/** The Today row. It states what happened and never asks for anything. */
export function summary(room: Room) {
  if (room.quiet) return 'Just reading';
  return checkedIn(visibleCheckIns(room).length);
}
export function availableGroups(rooms: readonly Room[]) {
  const free = (group: Listing) => !rooms.some(room => room.group.id === group.id);
  return { open: discover.filter(free), invite: free(invitation) ? invitation : undefined };
}
/** "Dana", "Dana and Walter", "Dana, Walter and Ines". */
export const together = (names: readonly string[]) =>
  names.length < 2 ? names[0] ?? '' : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;

/** Turns a saved workout into what a group could see. */
export function fromSession(session: Session, unit: Unit): SharedWorkout {
  const moves = session.plan.moves.map((move): SharedMove => ({
    id: move.id, name: move.name, movement: move.movement, weighted: move.weighted, body: bodyFor(move.name),
    sets: session.entries.filter(e => e.moveId === move.id).map(({ reps, kg }) => ({ reps, kg })),
  })).filter(move => move.sets.length > 0);
  return {
    kind: moves.length === 1 ? 'exercise' : 'workout', title: moves.length === 1 ? moves[0].name : session.plan.name,
    minutes: Math.max(1, Math.round(session.seconds / 60)), moves, weights: false, unit,
  };
}
/** Removes what the person kept private, so a private number never reaches a room at all. */
export function trimmed(workout: SharedWorkout, keep: { weights: boolean; minutes: boolean }): SharedWorkout {
  return {
    ...workout, weights: keep.weights, minutes: keep.minutes ? workout.minutes : undefined,
    moves: keep.weights ? workout.moves : workout.moves.map(m => ({ ...m, sets: m.sets.map(({ reps }) => ({ reps, kg: 0 })) })),
  };
}
export const setCount = (workout: SharedWorkout) => workout.moves.reduce((n, m) => n + m.sets.length, 0);
/** "Bodyweight" is an answer, not a missing number. */
export function loadText(workout: SharedWorkout, move: SharedMove, set: SharedSet) {
  if (!move.weighted || (workout.weights && set.kg <= 0)) return 'bodyweight';
  return workout.weights ? loadLabel(set.kg, workout.unit) : 'weight kept private';
}
export function sessionFrom(workout: SharedWorkout, now: number): Session {
  const moves = workout.moves.map(m => ({
    id: m.id, name: m.name, movement: m.movement, sets: m.sets.length, reps: m.sets[0].reps, kg: m.sets[0].kg, cue: '', weighted: m.weighted,
  }));
  const seconds = (workout.minutes ?? Math.max(1, setCount(workout) * 2)) * 60;
  return {
    id: 'logged-' + now, seconds, startedAt: now - seconds * 1000,
    plan: { name: workout.title, minutes: Math.round(seconds / 60), moves, total: setCount(workout), reason: 'Logged from a group.' },
    entries: workout.moves.flatMap(m => m.sets.map(({ reps, kg }) => ({ moveId: m.id, reps, kg }))),
  };
}
