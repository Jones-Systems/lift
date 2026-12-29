// The one shared state and all sample data of the ten versions. Trainers are placeholders, prices are examples, and what a
// trainer says is a sample. Nothing here is sent or stored.
import { useCallback, useReducer } from 'react';

/* ---------------- what someone can ask ---------------- */

export type Need = 'start' | 'back' | 'feel' | 'depth' | 'load';
export const NEEDS: readonly { id: Need; label: string; short: string }[] = [
  { id: 'back', label: 'Is my back right?', short: 'My back' },
  { id: 'depth', label: 'How far down do I go?', short: 'How far down' },
  { id: 'feel', label: 'Where should I feel it?', short: 'Where I feel it' },
  { id: 'start', label: 'How do I begin?', short: 'How to begin' },
  { id: 'load', label: 'Is this weight right?', short: 'The weight' },
];
export const needOf = (id: Need | null) => NEEDS.find((n) => n.id === id) ?? NEEDS[0];

/* ---------------- how a person can help ---------------- */

export type Way = 'message' | 'video' | 'call' | 'visit';
export type WayInfo = { id: Way; name: string; what: string; when: string; long: string; price: number; cancel: string };
export const WAYS: readonly WayInfo[] = [
  { id: 'message', name: 'Message', what: 'You write, a trainer writes back', when: 'Answer today', long: 'one question', price: 6, cancel: 'Free to cancel until they open it' },
  { id: 'video', name: 'Short video', what: 'You film one set, they add notes to it', when: 'Notes by tomorrow', long: 'one set', price: 12, cancel: 'Free to cancel until they open it' },
  { id: 'call', name: 'Live call', what: 'You move, they watch and talk', when: 'Thursday, 6:10 pm', long: '15 minutes', price: 18, cancel: 'Free to change until Thursday noon' },
  { id: 'visit', name: 'In person', what: 'They stand next to you', when: 'Saturday, 10:00 am', long: '45 minutes', price: 45, cancel: 'Free to change until Friday noon' },
];
export const wayOf = (id: Way): WayInfo => WAYS.find((w) => w.id === id) ?? WAYS[0];
/** Every price is an example and says so wherever it shows. */
export const money = (n: number): string => `$${n}`;
export const example = (n: number): string => `${money(n)} (example)`;

export type Slot = 'thu' | 'fri' | 'sat';
export const SLOTS: readonly { id: Slot; day: string; date: string; time: string; label: string; until: string; free: readonly Trainer[] }[] = [
  { id: 'thu', day: 'Thu', date: '8', time: '6:10 pm', label: 'Thursday, 6:10 pm', until: 'Thursday noon', free: ['a', 'b'] },
  { id: 'fri', day: 'Fri', date: '9', time: '7:30 am', label: 'Friday, 7:30 am', until: 'Thursday, 7:30 pm', free: ['c'] },
  { id: 'sat', day: 'Sat', date: '10', time: '10:00 am', label: 'Saturday, 10:00 am', until: 'Friday noon', free: ['b', 'c', 'd'] },
];
/** The day a kind of help usually starts from, until someone picks another. */
const USUAL: Partial<Record<Way, Slot>> = { call: 'thu', visit: 'sat' };
export const slotOf = (id: Slot | null) => SLOTS.find((s) => s.id === id) ?? SLOTS[0];

/* ---------------- who ---------------- */

export type Trainer = 'a' | 'b' | 'c' | 'd';
export type TrainerInfo = { id: Trainer; name: string; letter: string; works: string; style: string; free: string };
/** Placeholders. A real trainer's page would hold their own words; no name, face, rating or qualification is invented here. */
export const TRAINERS: readonly TrainerInfo[] = [
  { id: 'a', name: 'Trainer\u00a0A', letter: 'A', works: 'People coming back after a long break', style: 'Short answers, one thing at a time', free: 'On now' },
  { id: 'b', name: 'Trainer\u00a0B', letter: 'B', works: 'People new to barbells', style: 'Shows it first, then explains', free: 'Tomorrow' },
  { id: 'c', name: 'Trainer\u00a0C', letter: 'C', works: 'People over 60', style: 'Slow, with time for questions', free: 'Friday' },
  { id: 'd', name: 'Trainer\u00a0D', letter: 'D', works: 'People who train four days a week', style: 'Numbers first, few words', free: 'Saturday' },
];
export const trainerOf = (id: Trainer | null): TrainerInfo => TRAINERS.find((x) => x.id === id) ?? TRAINERS[0];
export const nextTrainer = (id: Trainer): Trainer => TRAINERS[(TRAINERS.findIndex((x) => x.id === id) + 1) % TRAINERS.length].id;

/** What each version assumes about how trainers are checked. This is an open business question; none of it is decided. */
export const CHECKS: Record<number, readonly string[]> = {
  1: ['Form employs a small group and sets their hours', 'Form has seen their ID and teaching certificate', 'A second trainer reads a share of their answers'],
  2: ['Form has seen their ID and teaching certificate', 'They did a test review of sample videos first', 'Videos open only inside Form and can’t be saved'],
  3: ['They work for themselves and set their own hours', 'Form has seen their ID, certificate and insurance', 'Form looks at all three again each year'],
  4: ['They work for Form, on the same team that writes the app’s cues', 'Form has seen their ID and teaching certificate', 'They can correct what the app’s coach told you'],
  5: ['Form has seen their ID, certificate and two references', 'Each follows a limited number of people', 'Form asks you after a month whether it is working'],
  6: ['Form has seen their ID and teaching certificate', 'A second trainer reads every answer before you can', 'Nobody pays to be shown first'],
  7: ['Form has seen their ID, certificate and insurance', 'They hold a current first-aid certificate', 'The gym knows them, and other people are around'],
  8: ['Form has seen their ID and strength-coaching certificate', 'They did three test reviews before their first real one', 'They earn nothing from selling you anything else'],
  9: ['Form has seen their ID and teaching certificate', 'They showed Form how they teach this lift', 'All four steps follow one outline, so you can change trainer'],
  10: ['You know this person. Form has not checked them', 'They see only what you turn on', 'You can end their pass at any moment'],
};

/* ---------------- what a trainer may see ---------------- */

export type Share = 'sets' | 'plan' | 'note' | 'camera' | 'history';
export const SHARES: Record<Share, { label: string; detail: string }> = {
  sets: { label: 'Your last sets of this movement', detail: '3 sets of 10 at 30 kg' },
  plan: { label: 'This week’s plan', detail: '3 workouts, 35 minutes each' },
  note: { label: 'Your note', detail: '“Coming back after a few years off.”' },
  camera: { label: 'Your video', detail: 'Only for this, never saved by them' },
  history: { label: 'Your last 4 weeks', detail: 'Workouts done and weights used' },
};

/* ---------------- what comes back ---------------- */

export const MOVE = { id: 'romanian-deadlift', name: 'Romanian deadlift', plain: 'Bend at the hips with a bar in your hands', appCue: 'Send your hips back.', sets: 3, reps: 10, kg: 30 } as const;
/** A sample answer: what the trainer says, and three things to use or leave. `at` is the moment of the movement it is about. */
export type Advice = { say: string; cue: string; why: string; kg: number; pace: string; at: number };
export const ADVICE: Record<Need, Advice> = {
  back: { say: 'Slide the bar down your thighs and stop the moment your back wants to round. For most people that is just below the knee. You don’t need to reach the floor.', cue: 'Stop before your back rounds.', why: 'Lighter lets you feel where to stop.', kg: 20, pace: '3 seconds down', at: 0.42 },
  depth: { say: 'Go down until the bar is just below your knees, then stand up again. If your legs feel tight sooner, stop there. Lower is not better in this one.', cue: 'Stop just below your knees.', why: 'Lighter lets you find that spot.', kg: 25, pace: '3 seconds down', at: 0.46 },
  feel: { say: 'You should feel a stretch down the back of your thighs. If your lower back is doing most of the work, push your hips further back and go less deep.', cue: 'Feel the back of your thighs.', why: 'Lighter makes the stretch easier to notice.', kg: 20, pace: 'Pause 1 second low', at: 0.5 },
  start: { say: 'Stand tall with the bar against your thighs. Soften your knees a little, then push your hips back as if closing a car door behind you. The bar goes down because your hips go back.', cue: 'Close a car door with your hips.', why: 'Practise the first part before adding weight.', kg: 20, pace: '3 seconds down', at: 0.2 },
  load: { say: 'Stay with a weight you could lift three more times at the end of the set. If the last two are shaky, it is too much for now.', cue: 'Finish with three left in you.', why: 'You did two reps fewer in your last set.', kg: 25, pace: '3 seconds down', at: 0.5 },
};

export type Piece = 'cue' | 'kg' | 'pace';
export const PIECES: readonly Piece[] = ['cue', 'kg', 'pace'];

/* ---------------- the state ---------------- */

export type Status = 'draft' | 'booked' | 'answered' | 'cancelled';
export type Ask = {
  need: Need | null; way: Way; who: Trainer | null; slot: Slot; shares: readonly Share[];
  /** The price you said yes to. Changing how, who or when asks again. */ agreed: number | null;
  status: Status; kept: readonly Piece[]; left: readonly Piece[]; undo: { text: string; before: Ask } | null;
};
export type Act =
  | { type: 'set'; patch: Partial<Pick<Ask, 'need' | 'way' | 'who' | 'slot'>> }
  | { type: 'share'; id: Share } | { type: 'agree'; price?: number } | { type: 'book' } | { type: 'answer' }
  | { type: 'keep'; id: Piece } | { type: 'leave'; id: Piece } | { type: 'keep-all' }
  | { type: 'move'; slot: Slot } | { type: 'cancel' } | { type: 'swap'; who?: Trainer } | { type: 'undo' } | { type: 'clear-undo' } | { type: 'reset'; to: Partial<Ask> };

export const fresh = (over: Partial<Ask> = {}): Ask =>
  ({ need: null, way: 'message', who: null, slot: 'thu', shares: ['sets', 'note'], agreed: null, status: 'draft', kept: [], left: [], undo: null, ...over });

/** What still has to be settled before anything is booked, in plain words. Empty means it can be booked. */
export function missing(a: Ask): string[] {
  return [a.need ? null : 'what you need', a.who ? null : 'who helps', a.agreed === null ? 'the price' : null].filter((x): x is string => x !== null);
}
/** When it happens: the chosen time for a call or a visit, otherwise when an answer comes. */
export const whenOf = (a: Ask): string => (a.way === 'call' || a.way === 'visit' ? slotOf(a.slot).label : wayOf(a.way).when);
const plain = (a: Ask): Ask => ({ ...a, undo: null });
const without = <T,>(list: readonly T[], x: T) => list.filter((y) => y !== x);

export function reducer(a: Ask, act: Act): Ask {
  switch (act.type) {
    case 'set': {
      const usual = act.patch.way && act.patch.way !== a.way && !act.patch.slot ? USUAL[act.patch.way] : undefined;
      const next = { ...a, ...(usual ? { slot: usual } : null), ...act.patch, undo: null }, terms = next.way !== a.way || next.who !== a.who || next.slot !== a.slot;
      return terms && a.status === 'draft' ? { ...next, agreed: null } : next;
    }
    case 'share': return { ...a, shares: a.shares.includes(act.id) ? without(a.shares, act.id) : [...a.shares, act.id] };
    case 'agree': return { ...a, agreed: act.price ?? wayOf(a.way).price };
    case 'book': return missing(a).length ? a : { ...a, status: 'booked', undo: null };
    case 'answer': return a.status === 'booked' ? { ...a, status: 'answered', undo: null } : a;
    case 'keep': return a.kept.includes(act.id) ? a : { ...a, kept: [...a.kept, act.id], left: without(a.left, act.id), undo: { text: KEPT[act.id], before: plain(a) } };
    case 'leave': return { ...a, kept: without(a.kept, act.id), left: [...without(a.left, act.id), act.id], undo: { text: 'Left as it was', before: plain(a) } };
    case 'keep-all': return { ...a, kept: PIECES, left: [], undo: { text: 'All three are in your plan', before: plain(a) } };
    case 'move': return { ...a, slot: act.slot, undo: { text: `Moved to ${slotOf(act.slot).label}`, before: plain(a) } };
    case 'cancel': return { ...a, status: 'cancelled', undo: { text: 'Cancelled. Nothing to pay', before: plain(a) } };
    case 'swap': return { ...a, who: act.who ?? nextTrainer(a.who ?? 'a'), status: 'draft', agreed: null, kept: [], left: [], undo: { text: 'You have someone new', before: plain(a) } };
    case 'undo': return a.undo ? a.undo.before : a;
    case 'clear-undo': return plain(a);
    case 'reset': return fresh(act.to);
  }
}
const KEPT: Record<Piece, string> = { cue: 'New cue on your set screen', kg: 'Weight changed in your plan', pace: 'Pace added to your plan' };

/** The movement as your plan holds it now, and who each part came from. */
export function planNow(a: Ask): { cue: string; kg: number; pace: string | null; from: Record<Piece, Trainer | null> } {
  const advice = ADVICE[a.need ?? 'back'], has = (p: Piece) => a.kept.includes(p), who = a.who ?? 'a';
  return { cue: has('cue') ? advice.cue : MOVE.appCue, kg: has('kg') ? advice.kg : MOVE.kg, pace: has('pace') ? advice.pace : null, from: { cue: has('cue') ? who : null, kg: has('kg') ? who : null, pace: has('pace') ? who : null } };
}
/** One piece of advice as a change: what it was and what it becomes. */
export function change(a: Ask, piece: Piece): { name: string; before: string; after: string } {
  const advice = ADVICE[a.need ?? 'back'];
  if (piece === 'cue') return { name: 'Cue on your set screen', before: MOVE.appCue, after: advice.cue };
  if (piece === 'kg') return { name: 'Weight', before: `${MOVE.kg} kg`, after: `${advice.kg} kg` };
  return { name: 'Pace', before: 'No set pace', after: advice.pace };
}

export type Api = readonly [Ask, (act: Act) => void];
export function useAsk(start: Partial<Ask> = {}): Api {
  const [a, dispatch] = useReducer(reducer, start, (over) => fresh(over));
  return [a, useCallback((act: Act) => dispatch(act), [])];
}
