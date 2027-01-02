import type { FigureMovement } from '../../../features/shared/illustration';
import { loadLabel } from '../../../features/training/model';
import type { Profile, Session } from '../../contract';
import { discover, type Alias, type Identity, type Landscape, type Listing } from '../../groups/model';

export {
  aliases, discover, invitation, reasons, templates, type Alias, type Identity, type Landscape, type Listing,
} from '../../groups/model';
import { invitation, reasons, templates } from '../../groups/model';
import { talk } from './listings';

export type Unit = Profile['unit'];
export type Author = 'me' | Identity;
export type Reason = typeof reasons[number];

/** What a workout looks like once someone has chosen to share it. Weights travel only when they said so. */
export type SharedSet = { reps: number; kg: number };
export type SharedMove = { id: string; name: string; movement: FigureMovement; weighted: boolean; sets: SharedSet[] };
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

export type Reply = { id: string; author: Author; text: string; cheers: Identity[]; cheered?: boolean; flagged?: Reason;
  /** Put out of sight without saying anything is wrong with it. */
  hidden?: boolean };
export type Message = {
  id: string; author: Author; text?: string; workout?: SharedWorkout;
  /** Short spoken time such as "7:12 am". */
  when: string;
  cheers: Identity[]; cheered?: boolean; replies: Reply[]; flagged?: Reason; hidden?: boolean;
  /** Which of the person's own workouts this came from, so it is never offered twice by accident. */
  from?: string;
};

export const feelings = ['Here today', 'Taking it easy', 'Rest day', 'Could use a cheer'] as const;
export type Feeling = typeof feelings[number];
export type CheckIn = { id: string; author: Author; feeling: Feeling; note?: string; when: string; cheers: Identity[]; cheered?: boolean };
export type News = { id: string; icon: 'users-round' | 'sun' | 'sparkles' | 'heart'; text: string; when: string };

export type Room = {
  group: Listing;
  alias: Alias;
  /** Shown in People. Off until chosen. */
  listed: boolean;
  /** Keeps this group off Today. */
  muted: boolean;
  /** Just reading: nothing in the room asks for a message or a check-in. */
  quiet: boolean;
  roster: Identity[];
  blocked: Identity[];
  /** People whose messages are hidden. They still show in People and Together. */
  hushed?: Identity[];
  /** Noted on this device only. */
  reported?: Partial<Record<Identity, Reason>>;
  /** Oldest first, the way a chat reads. */
  messages: Message[];
  checkIns: CheckIn[];
  news: News[];
  /** How many people dropped in on each of the last six days. Today is counted live. Never split by person. */
  week: { day: string; count: number }[];
};

/** How many check-ins lift the drawn sun to its highest. It is only for the art: never show it as a target, or count who is missing. */
export const fullSun = 5;
let serial = 0;
export const newId = (prefix: string) => `${prefix}-${++serial}`;
const squat: SharedMove = { id: 'squat', name: 'Squat', movement: 'squat', weighted: false, sets: [{ reps: 8, kg: 0 }, { reps: 8, kg: 0 }, { reps: 6, kg: 0 }] };
const row: SharedMove = { id: 'row', name: 'Supported row', movement: 'row', weighted: true, sets: [{ reps: 8, kg: 0 }, { reps: 8, kg: 0 }] };
const bridge: SharedMove = { id: 'bridge', name: 'Glute bridge', movement: 'bridge', weighted: false, sets: [{ reps: 10, kg: 0 }, { reps: 10, kg: 0 }] };

type Seed = Omit<Message, 'id' | 'replies' | 'cheers'> & { cheers?: Identity[]; replies?: [Identity, string, Identity[]?][] };
const conversations: Record<Landscape, Seed[]> = {
  sunrise: [
    { author: 'Acorn', when: '6:40 am', cheers: ['Otter', 'Red Kite'], text: 'Coffee’s on. Saving a spot for anyone starting a little late today.',
      replies: [
        ['Otter', 'Save me the comfy chair.'],
        ['Red Kite', 'Kettle’s on here too. Morning, all.', ['Acorn']],
        ['Sunbeam', 'Late is my favorite time to start.', ['Acorn', 'Otter']],
        ['Acorn', 'Comfy chair is yours, Otter.'],
      ] },
    { author: 'Sunbeam', when: '7:05 am', cheers: ['Acorn'], text: 'First morning back in a while. A hello would be lovely.',
      replies: [['Acorn', 'So good to see you back.', ['Red Kite']]] },
    { author: 'Red Kite', when: '7:30 am', cheers: ['Acorn', 'Sunbeam', 'Otter'], text: 'Slow and steady, and the knees said thank you.',
      workout: { kind: 'workout', title: 'Gentle full body', minutes: 18, moves: [squat, row, bridge], weights: false, unit: 'lb' },
      replies: [['Otter', 'Those bridges get me every time.'], ['Sunbeam', 'I might try this one tomorrow.']] },
    { author: 'Otter', when: '8:15 am', cheers: ['Sunbeam'], text: 'Setting tomorrow’s alarm a little later. See you when I see you.' },
  ],
  summit: [
    { author: 'Red Kite', when: '7:20 am', cheers: ['Otter'], text: 'Saving a cheer for whoever needs one today.' },
    { author: 'Otter', when: '8:02 am', cheers: ['Red Kite', 'Acorn'], text: 'I nearly talked myself out of starting again. Glad I came back.',
      replies: [['Red Kite', 'Glad you did too.']] },
  ],
  tide: [
    { author: 'Otter', when: '9:10 am', cheers: ['Sunbeam'], text: 'Leaving a hello here for the next person to drop in.' },
    { author: 'Red Kite', when: '9:40 am', cheers: ['Otter'], text: 'A quiet day here. Happy to have company.' },
    { author: 'Sunbeam', when: '10:05 am', cheers: ['Otter', 'Red Kite'], text: 'Taking things slowly today. Anyone else?' },
  ],
  moon: [
    { author: 'Acorn', when: '9:15 pm', cheers: ['Red Kite'], text: 'It’s nice to have this little moment at the end of the day.' },
    { author: 'Red Kite', when: '9:48 pm', cheers: ['Acorn'], text: 'The house is finally quiet. Hello, night crew.' },
  ],
  forest: [],
};
const arrivals: Partial<Record<Landscape, [Identity, Feeling, string, string?][]>> = {
  sunrise: [
    ['Acorn', 'Here today', '6:38 am', 'Two sugars and a stretch.'], ['Sunbeam', 'Could use a cheer', '7:02 am'],
    ['Red Kite', 'Taking it easy', '7:28 am', 'Easy on the knees.'], ['Otter', 'Rest day', '8:12 am'],
  ],
  summit: [['Red Kite', 'Here today', '7:18 am'], ['Otter', 'Here today', '8:00 am']],
  tide: [['Otter', 'Taking it easy', '9:08 am'], ['Sunbeam', 'Rest day', '10:01 am']],
  moon: [['Acorn', 'Here today', '9:12 pm']],
};
const pasts: Record<Landscape, number[]> = {
  sunrise: [3, 5, 4, 2, 5, 4], summit: [1, 2, 2, 1, 3, 2], tide: [2, 1, 2, 3, 1, 2], moon: [1, 2, 1, 1, 2, 2], forest: [0, 0, 0, 0, 0, 0],
};

export function join(group: Listing, alias: Alias, options: { listed?: boolean; quiet?: boolean; creating?: boolean } = {}): Room {
  const { listed = false, quiet = false, creating = false } = options;
  const said = talk[group.id];
  const seeds: Seed[] = creating ? [] : said?.messages ?? conversations[group.art];
  const messages = seeds.map(({ replies = [], cheers = [], ...seed }): Message => ({
    ...seed, id: newId('message'), cheers,
    replies: replies.map(([author, text, liked = []]) => ({ id: newId('reply'), author, text, cheers: liked })),
  }));
  const checkIns = creating ? [] : (said?.arrivals ?? arrivals[group.art] ?? []).map(([author, feeling, when, note]): CheckIn =>
    ({ id: newId('checkin'), author, feeling, when, note, cheers: [] }));
  const today = new Date();
  const week = (creating ? pasts.forest : pasts[group.art]).map((count, i) => {
    const date = new Date(today);
    date.setDate(date.getDate() - (6 - i));
    return { day: date.toLocaleDateString('en-US', { weekday: 'short' }), count };
  });
  const roster = [...new Set([...messages.map(m => m.author), ...checkIns.map(c => c.author)])].filter(who => who !== 'me');
  const news: News[] = creating ? [{ id: newId('news'), icon: 'sparkles', text: `You started ${group.title}.`, when: 'Today' }]
    : group.art === 'sunrise' ? [
      { id: newId('news'), icon: 'sun', text: 'All five dropped in. The sun came right up.', when: 'Yesterday' },
      { id: newId('news'), icon: 'users-round', text: 'Otter joined the crew.', when: 'Monday' },
    ] : [{ id: newId('news'), icon: 'heart', text: 'Someone new said hello this week.', when: 'This week' }];
  return { group, alias, listed, muted: false, quiet, roster, blocked: [], messages, checkIns, news, week };
}
export const sampleRoom = () => join(discover[0], 'Bluebird');

export const nameOf = (room: Room, who: Author): Identity => who === 'me' ? room.alias : who;
const allowed = (room: Room, who: Author) => who === 'me' || !room.blocked.includes(who);
const heard = (room: Room, who: Author) => allowed(room, who) && (who === 'me' || !room.hushed?.includes(who));
export const visibleReplies = (room: Room, message: Message) => message.replies.filter(r => !r.flagged && !r.hidden && heard(room, r.author));
export const visibleMessages = (room: Room) => room.messages.filter(m => !m.flagged && !m.hidden && heard(room, m.author));
export const visibleCheckIns = (room: Room) => room.checkIns.filter(c => allowed(room, c.author));
export const myCheckIn = (room: Room) => room.checkIns.find(c => c.author === 'me');
export const visibleRoster = (room: Room) => room.roster.filter(who => allowed(room, who));
export const cheerNames = (room: Room, item: { cheers: Identity[]; cheered?: boolean }) =>
  [...item.cheers.filter(who => allowed(room, who)).map(String), ...(item.cheered ? ['you'] : [])];

export const patchMessage = (room: Room, id: string, patch: (message: Message) => Message): Room =>
  ({ ...room, messages: room.messages.map(m => m.id === id ? patch(m) : m) });
export const patchReply = (room: Room, id: string, replyId: string, patch: (reply: Reply) => Reply): Room =>
  patchMessage(room, id, m => ({ ...m, replies: m.replies.map(r => r.id === replyId ? patch(r) : r) }));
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
  return { open: discover.filter(free), templates: templates.filter(free), invite: free(invitation) };
}

/** Turns a saved workout into what a group could see. */
export function fromSession(session: Session, unit: Unit): SharedWorkout {
  const moves = session.plan.moves.map((move): SharedMove => ({
    id: move.id, name: move.name, movement: move.movement, weighted: move.weighted,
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
