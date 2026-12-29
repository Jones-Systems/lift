// The record behind all ten versions: which sets exist, where each one is kept, and how two devices are joined.
// Two rules hold everywhere. A set has one id for life, so sending or joining twice never repeats it. And a set is
// "on this phone" until the account has answered, so no screen can promise more than is true.

export type LiftId = 'back-squat' | 'bent-over-row' | 'overhead-press';
export type Device = 'phone' | 'watch' | 'tablet';
export type Where = 'phone' | 'account';
export type SetRecord = Readonly<{ id: string; lift: LiftId; n: number; weight: number; reps: number; at: string; device: Device; where: Where }>;
/** Two devices that say different things about the same set. Both stay until the person chooses. */
export type Clash = Readonly<{ id: string; mine: SetRecord; theirs: SetRecord }>;

export type Lift = Readonly<{ id: LiftId; name: string; short: string; weight: number; reps: number; sets: number; step: number; cue: string }>;
export const LIFTS: readonly Lift[] = [
  { id: 'back-squat', name: 'Back squat', short: 'Squat', weight: 95, reps: 8, sets: 3, step: 5, cue: 'Sit between your heels. Keep the whole foot down.' },
  { id: 'bent-over-row', name: 'Bent-over row', short: 'Row', weight: 65, reps: 10, sets: 3, step: 5, cue: 'Long back. Pull to the bottom of your ribs.' },
  { id: 'overhead-press', name: 'Overhead press', short: 'Press', weight: 45, reps: 8, sets: 3, step: 5, cue: 'Ribs down. Finish with the bar over your ears.' },
];
export const liftOf = (id: LiftId): Lift => LIFTS.find((lift) => lift.id === id)!;

/** Starting weights after weeks away, about a third under the last ones. */
export const LIGHTER: Readonly<Record<LiftId, number>> = { 'back-squat': 65, 'bent-over-row': 45, 'overhead-press': 35 };

export type Slot = Readonly<{ id: string; lift: LiftId; n: number; weight: number; reps: number }>;
/** Tuesday's workout as nine places a set can go. The place gives the set its id. */
export const PLAN: readonly Slot[] = LIFTS.flatMap((lift) => Array.from({ length: lift.sets }, (_, i) => ({ id: `tue-${lift.id}-${i + 1}`, lift: lift.id, n: i + 1, weight: lift.weight, reps: lift.reps })));

const CLOCK = ['6:32', '6:36', '6:40', '6:46', '6:50', '6:54', '7:00', '7:04', '7:08'];
export const clockAt = (index: number): string => CLOCK[Math.max(0, Math.min(CLOCK.length - 1, index))];

export function logSet(sets: readonly SetRecord[], slot: Slot, values: { weight: number; reps: number }, signal: boolean, device: Device = 'phone'): SetRecord[] {
  const index = PLAN.findIndex((p) => p.id === slot.id);
  const made: SetRecord = { id: slot.id, lift: slot.lift, n: slot.n, weight: values.weight, reps: values.reps, at: clockAt(index), device, where: signal ? 'account' : 'phone' };
  return sets.some((s) => s.id === slot.id) ? sets.map((s) => (s.id === slot.id ? { ...made, at: s.at } : s)) : [...sets, made];
}
/** The first `count` places as done, the first `inAccount` of them already with the account. */
export function done(count: number, inAccount = count, change: Partial<Record<string, Partial<SetRecord>>> = {}): SetRecord[] {
  return PLAN.slice(0, count).map((slot, i) => ({ ...slot, at: clockAt(i), device: 'phone', where: i < inAccount ? 'account' : 'phone', ...change[slot.id] }));
}
/** Changing a set the account already has sends the new version, so it waits on the phone again unless there is signal. */
export const changeSet = (sets: readonly SetRecord[], id: string, values: Partial<Pick<SetRecord, 'weight' | 'reps'>>, signal: boolean): SetRecord[] =>
  sets.map((s) => (s.id === id ? { ...s, ...values, where: signal ? 'account' : 'phone' } : s));
export const removeSet = (sets: readonly SetRecord[], id: string): SetRecord[] => sets.filter((s) => s.id !== id);

/** The account's answer. It takes what is waiting by id; a second answer changes nothing. */
export function arrive(sets: readonly SetRecord[], ids?: readonly string[]): SetRecord[] {
  return sets.map((s) => (s.where === 'phone' && (!ids || ids.includes(s.id)) ? { ...s, where: 'account' } : s));
}

/** Puts another device's sets beside mine. The same set counts once; a set only one device has is kept; a difference is asked about. */
export function join(mine: readonly SetRecord[], theirs: readonly SetRecord[]): { sets: SetRecord[]; clashes: Clash[]; once: number; added: number } {
  const clashes: Clash[] = []; let once = 0;
  for (const other of theirs) {
    const own = mine.find((s) => s.id === other.id);
    if (!own) continue;
    if (own.weight === other.weight && own.reps === other.reps) once += 1; else clashes.push({ id: own.id, mine: own, theirs: other });
  }
  const extra = theirs.filter((s) => !mine.some((m) => m.id === s.id));
  const order = (s: SetRecord) => PLAN.findIndex((p) => p.id === s.id);
  return { sets: [...mine, ...extra].sort((a, b) => order(a) - order(b)), clashes, once, added: extra.length };
}
export const settle = (sets: readonly SetRecord[], clash: Clash, reps: number, signal: boolean): SetRecord[] => changeSet(sets, clash.id, { reps }, signal);

export const waiting = (sets: readonly SetRecord[]): SetRecord[] => sets.filter((s) => s.where === 'phone');
const WORDS = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];
export const inWords = (n: number): string => WORDS[n] ?? String(n);
export const upper = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1);
export const plural = (n: number, one: string, many = `${one}s`): string => `${n} ${n === 1 ? one : many}`;
/** The only way any version says where sets are kept. */
export function whereWords(sets: readonly SetRecord[]): string {
  const here = waiting(sets).length, there = sets.length - here;
  if (!sets.length) return 'No sets yet';
  if (!here) return `${plural(there, 'set')} in your account`;
  if (!there) return `${plural(here, 'set')} on this phone`;
  return `${there} in your account, ${here} on this phone`;
}
export const setWords = (s: Pick<SetRecord, 'weight' | 'reps'>): string => `${s.weight} lb × ${s.reps}`;

// Version 1. A set as it was really done. `did` is the exercise itself, also after a swap or with no plan at all.
export type Done = Omit<SetRecord, 'lift'> & Readonly<{ did: string }>;
export function writeSet(sets: readonly Done[], id: string, n: number, values: { did: string; weight: number; reps: number }): Done[] {
  const made: Done = { id, n, ...values, at: clockAt(sets.length), device: 'phone', where: 'phone' };
  return sets.some((s) => s.id === id) ? sets.map((s) => (s.id === id ? { ...made, at: s.at } : s)) : [...sets, made];
}
export const sendAll = (sets: readonly Done[]): Done[] => sets.map((s) => ({ ...s, where: 'account' as const }));
/** Sets under the exercise actually done, in the order the exercises were done. */
export const byExercise = (sets: readonly Done[]): { did: string; sets: Done[] }[] =>
  Array.from(new Set(sets.map((s) => s.did))).map((did) => ({ did, sets: sets.filter((s) => s.did === did) }));
export const doneWords = (s: Done): string => (s.weight ? `${s.weight} lb × ${s.reps}` : `${s.reps} reps, no weight`);

// What someone types themselves. Pain is answered at once on the phone and leads to seeing someone. Anything else gets a
// question back, because these pages can't know the answer and don't pretend to.
export const hurts = (text: string): boolean => /\b(hurt|pain|ach(e|ing)|sore|injur|swell|swollen|numb|dizz|faint|chest)/i.test(text);
export const ownReply = (text: string): string => (hurts(text)
  ? 'Stop that movement for today. If it is sharp, stays or comes back, see a doctor or physiotherapist before you train it again. With chest pain, faintness or sudden weakness, call emergency services now.'
  : 'Which lift do you mean, and how did the last set feel? With those two I can be exact.');

// Version 10. A starting range, worked out from what the person said about each set and how long ago that was.
export type Feel = 'easy' | 'right' | 'hard';
export type Range = Readonly<{ low: number; high: number }>;
const five = (value: number) => Math.round(value / 5) * 5;
/** Each answer closes one side. "About right" closes both. Never narrower than one plate step. */
export function narrow(range: Range, weight: number, feel: Feel): Range {
  if (feel === 'right') return { low: Math.max(range.low, weight - 5), high: Math.min(Math.max(range.high, weight), weight + 5) };
  if (feel === 'easy') { const low = Math.max(range.low, weight); return { low, high: Math.max(range.high, low + 10) }; }
  const high = Math.min(range.high, weight); return { low: Math.max(0, Math.min(range.low, high - 10)), high };
}
/** Time away opens the range downward: nobody is asked to lift more because they were gone. */
export function widen(range: Range, weeks: number): Range {
  return { low: Math.max(five(range.low * (1 - Math.min(0.5, weeks * 0.05))), 0), high: range.high };
}
/** The next weight to try: the lower half of the range, on a plate step. */
export const nextTry = (range: Range): number => Math.max(5, five(range.low + (range.high - range.low) * 0.4));
export const wide = (range: Range): number => range.high - range.low;
