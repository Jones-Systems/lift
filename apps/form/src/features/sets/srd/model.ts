// Reading that fits what you do: the words, the sample workout and the one state all ten versions share.
// Every piece is a sample article written for this preview. The only source named is a page that was opened and read.
import { useReducer } from 'react';

export type PieceId = 'weight' | 'two-left' | 'slow' | 'hinge' | 'rest' | 'light-first' | 'sore';
export type Topic = 'Choosing weights' | 'Effort' | 'Technique' | 'Resting' | 'Looking after yourself';
export type MoveId = 'squat' | 'hinge' | 'row' | 'calf';

export type Piece = {
  id: PieceId; topic: Topic; title: string; /** The title as someone would ask it. */ question: string; minutes: number;
  /** One sentence that is enough on its own. */ line: string;
  /** About four sentences. */ short: readonly string[];
  /** The whole piece, one idea in each paragraph. */ full: readonly string[];
  source?: { name: string; says: string; url: string };
};

export const PIECES: readonly Piece[] = [
  {
    id: 'weight', topic: 'Choosing weights', title: 'How to pick a weight', question: 'How do I know which weight to pick?', minutes: 2,
    line: 'Pick a weight you can lift for every planned rep, with about two good ones to spare.',
    short: [
      'Start lighter than you think you need.',
      'Do the planned reps, then ask how many more you could have done just as well.',
      'If the answer is about two, that is your weight for today.',
      'If it is four or more, go up by the smallest step you have. If it is none, come down one.',
    ],
    full: [
      'There is no correct weight for a movement, only one that suits you today. A short night, a long day or a week away all move it a little. So it helps to find it by feel.',
      'Start with something you are sure of. Do the planned reps at a steady pace and notice the speed near the end. When a rep slows down although you try just as hard, you are getting close to your limit.',
      'Then ask one question: how many more could I have done, and still done them well? About two is a good place to work. The set was hard enough to count, and there was room for a rep that goes wrong.',
      'If you had four or more left, take the smallest step up you have. If you had none, or had to change your form to finish, come down a step. That is how the next set gets to be right.',
      'Write down what you used. Next time you start from there instead of from a guess.',
    ],
    source: {
      name: 'CDC, What Counts as Physical Activity for Older Adults', url: 'https://www.cdc.gov/physical-activity-basics/adding-older-adults/what-counts.html',
      says: 'The CDC describes a set as 8 to 12 repetitions, to the point where it is hard to do another one without help. Stopping with two left ends a little before that.',
    },
  },
  {
    id: 'two-left', topic: 'Effort', title: 'What “two left in the tank” means', question: 'What does “two left in the tank” mean?', minutes: 2,
    line: 'It means you stop a set while two more good reps would still have been possible.',
    short: [
      'You end the set while two more good reps are still possible.',
      'You don’t have to do those two to know.',
      'The sign is speed: the last reps slow down, but they still look like the first.',
      'Your guess will be rough at first, and it gets better with practice.',
    ],
    full: [
      'A set doesn’t have to end because you cannot do another rep. It can end because you have done enough. “Two left in the tank” says where that is: you stop when two more good reps would still have been possible.',
      'Good is the word that matters. A rep that only goes up because your back bends, or because you swing the weight, is not one you had left.',
      'You can feel it coming. The weight moves more slowly although you push as hard as before. The first slow rep usually means that only a few are left.',
      'Your guess will be rough at first. It still helps. Say a number after each set, and once in a while check it on a movement where you can simply put the weight down, such as a biceps curl.',
      'Stopping a little early is not holding back. It keeps your form steady and leaves something for the next set.',
    ],
  },
  {
    id: 'slow', topic: 'Technique', title: 'Why slow lowering is harder', question: 'Why is lowering slowly so much harder?', minutes: 2,
    line: 'When you lower slowly, your muscles hold the weight the whole way down instead of letting it fall.',
    short: [
      'A weight that drops quickly does part of the trip by itself.',
      'Lower it over three slow counts and your muscles hold it the whole way.',
      'The same weight then feels heavier, so use a little less or do fewer reps.',
      'You may feel it more the next day, which is common after something new.',
    ],
    full: [
      'Every rep has two halves. One lifts the weight, the other brings it back, and it is easy to treat the second half as the way home.',
      'If you let the weight go quickly, gravity does most of that half for you. Take three slow counts and it can’t. Your muscles hold the weight back at every point on the way down, so each rep lasts longer and the set asks more of you.',
      'That is why a weight that felt right last week can feel heavy at a slower pace. Nothing is wrong. Use a little less, or stop a rep or two earlier.',
      'Going slowly also shows you where you lose control: the last part of a row, the bottom of a squat. Fast reps hide that.',
      'You don’t need it everywhere. One movement in one workout is enough to feel the difference.',
    ],
  },
  {
    id: 'hinge', topic: 'Technique', title: 'How to set up a hinge', question: 'How do I hinge without bending my back?', minutes: 2,
    line: 'A hinge folds at the hips: they go back, your back stays long, and your knees only soften.',
    short: [
      'Stand tall with the weight close to your thighs.',
      'Soften your knees, then leave them there.',
      'Send your hips back as if you were closing a car door behind you.',
      'Stop when the back of your thighs feels stretched, then stand up by bringing your hips forward.',
    ],
    full: [
      'Stand tall with your feet under your hips. Hold the weight close, against the front of your thighs.',
      'Soften your knees a little. From here on they hardly bend any further. That is what makes this a hinge and not a squat.',
      'Send your hips straight back, as if you were closing a car door behind you. Your chest comes forward because your hips went back.',
      'Stop when you feel a stretch along the back of your thighs. How low you get doesn’t matter. A long back does.',
      'Push the floor away and bring your hips forward until you stand tall. Stop there. There is no need to lean back.',
    ],
  },
  {
    id: 'rest', topic: 'Resting', title: 'How long to rest', question: 'How long should I rest between sets?', minutes: 1,
    line: 'Rest until you could do the next set as well as the last one.',
    short: [
      'Rest until you could do the next set as well as the last one.',
      'Big movements that use your legs and back usually need longer than small ones.',
      'If the next set falls apart early, the rest was too short.',
      'If you feel ready and your breathing is calm, go.',
    ],
    full: [
      'The rest is part of the set that follows. Its job is to let you do that set as well as the last one.',
      'Big movements that use your legs and back usually need longer than small ones. A squat takes more out of you than a curl.',
      'The clock is a suggestion. If your breathing is calm and you feel ready, go. If the last set fell apart early, take longer.',
    ],
  },
  {
    id: 'light-first', topic: 'Choosing weights', title: 'Why the first set is light', question: 'Why does my first set feel too easy?', minutes: 1,
    line: 'A light first set lets you practice the movement before it gets hard.',
    short: [
      'The first set is there to practice the movement before it gets hard.',
      'It tells you how you move today: stiff, tired or fresh.',
      'If it feels heavy, that is worth knowing before you add more.',
      'It isn’t supposed to tire you.',
    ],
    full: [
      'The first set is there to practice the movement before it gets hard. It isn’t supposed to tire you.',
      'It also tells you how you move today. If the light set already feels heavy, that is worth knowing before you add more.',
      'Go through the whole movement at an easy pace, then take your working weight.',
    ],
  },
  {
    id: 'sore', topic: 'Looking after yourself', title: 'Sore, or hurt?', question: 'Is this soreness, or did I hurt myself?', minutes: 1,
    line: 'An app can’t tell you that. If something hurts and you are not sure, stop and see someone who can look at it.',
    short: [
      'Tired, tender muscles after something new are common.',
      'Pain that is sharp or sudden, in a joint, or that stays is not something to train through.',
      'Stop, and see a doctor or physical therapist who can look at it.',
      'Chest pain, fainting or sudden trouble breathing: stop and call emergency services.',
    ],
    full: [
      'Tired, tender muscles after something new are common.',
      'Pain that is sharp or sudden, in a joint, or that stays is not something to train through. Stop, and see a doctor or physical therapist who can look at it.',
      'Chest pain, fainting or sudden trouble breathing: stop and call emergency services.',
    ],
  },
];
export const piece = (id: PieceId): Piece => PIECES.find((p) => p.id === id)!;

/** What the sample person has planned today, in pounds. */
export type PlanMove = { id: MoveId; name: string; sets: number; reps: number; weight: number; each?: boolean; note?: string };
export const TODAY: readonly PlanMove[] = [
  { id: 'squat', name: 'Back squat', sets: 3, reps: 8, weight: 85 },
  { id: 'hinge', name: 'Romanian deadlift', sets: 3, reps: 10, weight: 65 },
  { id: 'row', name: 'Bent-over row', sets: 3, reps: 10, weight: 55 },
  { id: 'calf', name: 'Calf raise', sets: 2, reps: 12, weight: 20, each: true },
];
export const planMove = (id: MoveId): PlanMove => TODAY.find((m) => m.id === id)!;
export const TODAY_NAME = 'Legs and back', TODAY_MINUTES = 35;
export const pounds = (m: Pick<PlanMove, 'weight' | 'each'>) => `${m.weight} lb${m.each ? ' each' : ''}`;
export const amount = (m: Pick<PlanMove, 'sets' | 'reps'>) => `${m.sets} × ${m.reps}`;

/** A change that a piece can ask for. Nothing changes until someone taps it, and it can always be undone. */
export type Change = { move: MoveId; label: string; to: Partial<Pick<PlanMove, 'reps' | 'weight' | 'sets' | 'note'>>; from: PieceId };
export const CHANGES: Record<'slowRow' | 'leaveTwo' | 'practiceHinge' | 'lighterSquat', Change> = {
  slowRow: { move: 'row', from: 'slow', label: 'Lower the row over three counts today, at 50 lb', to: { weight: 50, note: 'Down over three counts' } },
  leaveTwo: { move: 'squat', from: 'two-left', label: 'Say how many you had left after each squat set', to: { note: 'Say how many were left' } },
  practiceHinge: { move: 'hinge', from: 'hinge', label: 'Start with five practice hinges, no weight', to: { note: 'Five without weight first' } },
  lighterSquat: { move: 'squat', from: 'weight', label: 'Start the squat at 80 lb and decide after set one', to: { weight: 80, note: 'Decide after set one' } },
};
export const changed = (m: PlanMove, changes: readonly Change[]): PlanMove => changes.filter((c) => c.move === m.id).reduce((x, c) => ({ ...x, ...c.to }), m);

/** What reading leaves behind. Kept on this phone, and shared with no one. */
export type State = {
  kept: readonly PieceId[]; /** Paragraph or line reached, by piece. */ place: Partial<Record<PieceId, number>>; finished: readonly PieceId[];
  /** Turned away for now, and topics to see less of. */ hidden: readonly PieceId[]; fewer: readonly Topic[];
  changes: readonly Change[]; offline: boolean;
};
export type Action =
  | { type: 'keep'; id: PieceId; on?: boolean } | { type: 'place'; id: PieceId; at: number } | { type: 'finish'; id: PieceId } | { type: 'again'; id: PieceId }
  | { type: 'hide'; id: PieceId } | { type: 'show'; id: PieceId } | { type: 'fewer'; topic: Topic; on: boolean }
  | { type: 'change'; change: Change } | { type: 'undo'; move: MoveId } | { type: 'offline'; on: boolean };

const without = <T,>(list: readonly T[], x: T) => list.filter((y) => y !== x);
const adding = <T,>(list: readonly T[], x: T) => [...without(list, x), x];
export const START: State = { kept: [], place: {}, finished: [], hidden: [], fewer: [], changes: [], offline: false };
export function reduce(s: State, a: Action): State {
  switch (a.type) {
    case 'keep': return { ...s, kept: a.on ?? !s.kept.includes(a.id) ? adding(s.kept, a.id) : without(s.kept, a.id) };
    case 'place': return { ...s, place: { ...s.place, [a.id]: a.at } };
    case 'finish': return { ...s, finished: adding(s.finished, a.id) };
    case 'again': return { ...s, finished: without(s.finished, a.id), place: { ...s.place, [a.id]: 0 } };
    case 'hide': return { ...s, hidden: adding(s.hidden, a.id) };
    case 'show': return { ...s, hidden: without(s.hidden, a.id), fewer: without(s.fewer, piece(a.id).topic) };
    case 'fewer': return { ...s, fewer: a.on ? adding(s.fewer, a.topic) : without(s.fewer, a.topic) };
    // One change for each movement: a second one replaces the first, so Undo always means the plan as it was.
    case 'change': return { ...s, changes: [...s.changes.filter((c) => c.move !== a.change.move), a.change] };
    case 'undo': return { ...s, changes: s.changes.filter((c) => c.move !== a.move) };
    case 'offline': return { ...s, offline: a.on };
  }
}
/** Whether a piece may still be offered: not turned away, and not about something they want less of. Pain is never held back. */
export const offered = (s: State, id: PieceId) => id === 'sore' || (!s.hidden.includes(id) && !s.fewer.includes(piece(id).topic));
export const useReading = (start: Partial<State> = {}) => useReducer(reduce, { ...START, ...start });

/** Answers without a network, matched by plain words. Anything about pain goes to one answer only. */
export function find(text: string): PieceId | null {
  const q = text.toLowerCase(), has = (...words: string[]) => words.some((w) => q.includes(w));
  if (has('hurt', 'pain', 'ache', 'injur', 'sore', 'dizzy', 'faint', 'chest', 'numb', 'swollen')) return 'sore';
  if (has('tank', 'left', 'effort', 'how hard', 'failure', 'reserve')) return 'two-left';
  if (has('slow', 'lower', 'tempo', 'fast', 'three')) return 'slow';
  if (has('hinge', 'deadlift', 'hips', 'back')) return 'hinge';
  if (has('rest', 'between', 'wait', 'breath')) return 'rest';
  if (has('first', 'warm', 'easy', 'light')) return 'light-first';
  if (has('weight', 'heavy', 'pick', 'how much', 'pound', 'kilo')) return 'weight';
  return null;
}

export type VersionProps = { /** Opens at a main state of the version. */ initial?: string; /** Told which screen shows, on arrival and at every change. */ onScreen?: (screen: string) => void };
