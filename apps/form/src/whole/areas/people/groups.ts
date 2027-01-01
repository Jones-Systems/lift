// Made-up groups and the rules about who sees what. A person's week or start shows only if they chose to share it with that group.
import type { DoneMove } from '../../core/types';

export type Friend = { id: string; name: string; /** Null when they keep it to themselves. */ week: { done: number; of: number } | null; today?: 'done' | 'doing' | 'resting' };
/** A workout told to a group: what was done, and nothing else. */
export type Shared = { name: string; date: string; moves: DoneMove[]; /** The sender kept the weights to themselves. */ noWeights?: boolean };
export type Message = { id: string; from: string; day: string; time: string; text: string; /** A reply sits under the message it answers. */ to?: string; log?: Shared; /** Names of people who cheered it. */ cheers?: string[]; /** Which group, for what someone sends here. */ group?: string };
export type Group = { id: string; name: string; about?: string; friends: Friend[]; messages: Message[]; /** Messages not read yet. */ fresh?: number; /** People who cheered you today. */ cheered?: string[]; /** Anyone can ask to join. */ open?: boolean; /** Who asked you in. */ from?: string };
export const YOU = 'You';

const YESTERDAY = '2027-01-05', TODAY = '2027-01-06', reps = (n: number, count: number, load: number | null = null) => Array.from({ length: n }, () => ({ reps: count, load }));
/** The groups this person is already in. */
export const groups: Group[] = [
  {
    id: 'movers', name: 'Morning crew', about: 'Three workouts a week, before the day gets busy.', fresh: 2, cheered: ['Jo'],
    friends: [{ id: 'jo', name: 'Jo', week: { done: 3, of: 3 }, today: 'done' }, { id: 'robin', name: 'Robin', week: { done: 1, of: 2 }, today: 'doing' }, { id: 'reed', name: 'Reed', week: { done: 2, of: 3 }, today: 'resting' }, { id: 'sam', name: 'Sam', week: null }],
    messages: [
      { id: 'm1', from: 'Robin', day: YESTERDAY, time: '6:40 PM', text: 'Who is in for tomorrow morning?' },
      { id: 'm1a', from: 'Jo', day: YESTERDAY, time: '6:52 PM', text: 'Me. Early one.', to: 'm1' },
      { id: 'm1b', from: 'Reed', day: YESTERDAY, time: '7:05 PM', text: 'Rest day for me. Have a good one.', to: 'm1' },
      { id: 'm1c', from: 'Sam', day: YESTERDAY, time: '8:11 PM', text: 'Maybe after work.', to: 'm1' },
      { id: 'm2', from: 'Jo', day: TODAY, time: '7:14 AM', text: 'Third one done. Split squats felt steady for once.', cheers: ['Robin', 'Reed'],
        log: { name: 'Legs and press', date: TODAY, moves: [{ id: 'split-squat', sets: reps(3, 8) }, { id: 'floor-press', sets: [...reps(2, 10, 15), { reps: 8, load: 20 }] }, { id: 'calf-raise', sets: reps(2, 15) }] } },
      { id: 'm2a', from: 'Robin', day: TODAY, time: '7:31 AM', text: 'Nice! What did you change?', to: 'm2' },
      { id: 'm2b', from: 'Jo', day: TODAY, time: '7:33 AM', text: 'Went slower, and held on to the counter.', to: 'm2' },
      { id: 'm3', from: 'Robin', day: TODAY, time: '9:32 AM', text: 'Starting mine now.' },
    ],
  },
  {
    id: 'family', name: 'Family', about: 'Just us.',
    friends: [{ id: 'mina', name: 'Mina', week: { done: 1, of: 2 } }, { id: 'alexandrina', name: 'Alexandrina', week: { done: 0, of: 2 } }, { id: 'lou', name: 'Lou', week: null }],
    messages: [
      { id: 'f1', from: 'Mina', day: YESTERDAY, time: '5:20 PM', text: 'Lou did wall push-ups with me on the phone last night.', cheers: ['Alexandrina'], log: { name: 'Wall push-up', date: YESTERDAY, moves: [{ id: 'wall-push-up', sets: reps(2, 8) }] } },
      { id: 'f1a', from: 'Lou', day: YESTERDAY, time: '5:48 PM', text: 'Sixteen in all. Same time Thursday?', to: 'f1' },
    ],
  },
];
const people = (names: string[], today: Friend['today'][] = []): Friend[] => names.map((name, i) => ({ id: `${name.toLowerCase()}-${i}`, name, week: i % 4 === 3 ? null : { done: Math.min(i % 3 + (today[i] === 'done' || today[i] === 'doing' ? 1 : 0), 3), of: 3 }, today: today[i] }));
/** An invitation, and groups anyone can join. */
export const moreGroups: Group[] = [
  { id: 'sunday', name: 'Sunday lifters', from: 'Jo', about: 'One workout together, every Sunday.', friends: people(['Nina', 'Luis', 'Priya', 'Walt', 'Ines', 'Omar', 'Ruth', 'Ken', 'Bea', 'Tomas', 'Joan'], ['doing', 'done', undefined, undefined, 'doing', 'done', undefined, 'resting']), messages: [{ id: 's1', from: 'Nina', day: YESTERDAY, time: '9:10 AM', text: 'This Sunday: rows and a long warm-up. Come as you are.' }] },
  { id: 'again', name: 'Back to strength', open: true, about: 'Starting again after a long break.', friends: people(['Marin', 'Lee', 'Carol', 'Anton', 'Yuki', 'Paul'], [undefined, 'done']), messages: [{ id: 'a1', from: 'Lee', day: YESTERDAY, time: '12:30 PM', text: 'Week two. Stairs feel easier already.' }] },
  { id: 'home', name: 'Dumbbells at home', open: true, about: 'Small space, two weights.', friends: people(['Nadia', 'Greg', 'Sol', 'Irene'], ['done']), messages: [{ id: 'h1', from: 'Greg', day: YESTERDAY, time: '4:05 PM', text: 'What do you rest your hand on for one-arm rows?' }] },
  { id: 'evening', name: 'After-work half hour', open: true, about: 'Short evening workouts.', friends: people(['Theo', 'Amara', 'Jules']), messages: [] },
];

/** What one group may see of you. Sharing a workout is always its own choice. */
export type Sees = { /** When you start or finish. */ started: boolean; /** How many of this week's workouts are done. */ week: boolean };
export const hidden: Sees = { started: false, week: false };
export type Pro = { stage: 'none' | 'sent' | 'on' | 'ended'; plan: boolean; workouts: boolean; sore: boolean; months: '1' | '3' | 'open'; /** What you did with each suggestion. */ answers: Record<string, 'used' | 'left'>; notes: Message[] };
export type PeopleKept = {
  cheers: string[]; sent: Message[]; /** Messages you cheered. */ liked: string[]; left: string[]; joined: string[]; made: Group[]; declined: string[];
  blocked: string[]; reported: string[]; /** Groups that no longer ring. */ muted: string[]; read: string[]; sees: Record<string, Sees>; trainer: Pro;
};
export const proStart: Pro = { stage: 'none', plan: true, workouts: true, sore: false, months: '3', answers: {}, notes: [] };
export const peopleStart: PeopleKept = { cheers: [], sent: [], liked: [], left: [], joined: [], made: [], declined: [], blocked: [], reported: [], muted: [], read: [], sees: { movers: { started: true, week: true }, family: { started: true, week: false } }, trainer: proStart };

/** Someone brand new: no groups, and nobody has asked them in. */
export const noOneYet = { left: groups.map((g) => g.id), declined: moreGroups.map((g) => g.id) };

export const findGroup = (kept: PeopleKept, id: string) => [...groups, ...moreGroups, ...kept.made].find((g) => g.id === id);
export const isIn = (kept: PeopleKept, id: string) => !kept.left.includes(id) && (groups.some((g) => g.id === id) || kept.joined.includes(id) || kept.made.some((g) => g.id === id));
export const myGroups = (kept: PeopleKept) => [...groups, ...moreGroups, ...kept.made].filter((g) => isIn(kept, g.id));
export const groupName = (id: string, kept: PeopleKept = peopleStart) => findGroup(kept, id)?.name ?? 'Group';
/** Blocked people are gone from everywhere, and nothing says so to them. */
export const friendsOf = (kept: PeopleKept, g: Group) => g.friends.filter((f) => !kept.blocked.includes(f.name)).sort((a, b) => order(a) - order(b));
/** People who have moved today come first. Everyone else keeps their place; nobody is called late. */
const order = (f: Friend) => (f.today === 'doing' ? 0 : f.today === 'done' ? 1 : 2);
export const movedToday = (f: Friend) => f.today === 'doing' || f.today === 'done';
export const messagesOf = (kept: PeopleKept, g: Group) => [...g.messages, ...kept.sent.filter((m) => m.group === g.id)].filter((m) => !kept.blocked.includes(m.from) && !kept.reported.includes(m.id));

const list = (names: string[]) => (names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`);
export const sayNames = (names: string[], most = 2) => (names.length <= most ? list(names) : `${names.slice(0, most - 1).join(', ')} and ${names.length - most + 1} others`);
/** The group in one sentence. It only ever speaks of people who have started, never of those who have not. */
export function crewLine(friends: readonly Friend[]): string {
  const doing = friends.filter((f) => f.today === 'doing').map((f) => f.name), done = friends.filter((f) => f.today === 'done').map((f) => f.name);
  if (!friends.length) return 'Only you so far.';
  if (!doing.length && !done.length) return 'Quiet so far today.';
  if (doing.length + done.length > 3) return `${sayNames([...doing, ...done], 3)} have moved today.`;
  return [doing.length ? `${list(doing)} ${doing.length > 1 ? 'are' : 'is'} working out now.` : '', done.length ? `${list(done)} ${done.length > 1 ? 'are' : 'is'} done for today.` : ''].filter(Boolean).join(' ');
}
/** Two or three words under a face. A week with nothing done yet is only a plan. */
export const shortly = (f: Friend) => (f.today === 'doing' ? 'Started' : f.today === 'done' ? 'Done' : f.today === 'resting' ? 'Resting' : !f.week ? 'Private' : f.week.done ? `${f.week.done} of ${f.week.of}` : `${f.week.of} planned`);
/** The same in a full line. */
export const fully = (f: Friend) => inLines(f).join(', ');
export const inLines = (f: Friend): string[] => {
  const week = f.week ? (f.week.done ? `${f.week.done} of ${f.week.of} this week` : `${f.week.of} planned this week`) : '';
  const now = f.today === 'doing' ? 'Working out now' : f.today === 'done' ? 'Done for today' : f.today === 'resting' ? 'Resting today' : '';
  const lines = [now, week].filter(Boolean); return lines.length ? lines : ['Keeps their week private'];
};
