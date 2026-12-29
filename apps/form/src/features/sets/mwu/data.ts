// One day's workout, the parts that get you ready for it, and the rule for the lighter first sets. Sample data. The rules are
// Form's own plain habits, not a claim about injury or soreness.
import type { MoveFile } from './person/props';

export const BAR = 20;
export type LiftId = 'back-squat' | 'bench-press' | 'bent-over-row' | 'romanian-deadlift' | 'calf-raise';
export type Lift = { id: LiftId; name: string; short: string; sets: number; low: number; high: number; kg: number; each?: boolean; cue: string; file: MoveFile };
export const LIFTS: readonly Lift[] = [
  { id: 'back-squat', name: 'Back squat', short: 'Squat', sets: 3, low: 8, high: 10, kg: 40, cue: 'Whole foot stays flat.', file: 'back-squat' },
  { id: 'bench-press', name: 'Bench press', short: 'Bench', sets: 3, low: 8, high: 10, kg: 30, cue: 'Lower with control.', file: 'bench-press' },
  { id: 'bent-over-row', name: 'Bent-over row', short: 'Row', sets: 3, low: 10, high: 12, kg: 30, cue: 'Pull toward your belly.', file: 'bent-over-row' },
  { id: 'romanian-deadlift', name: 'Romanian deadlift', short: 'Deadlift', sets: 1, low: 10, high: 10, kg: 40, cue: 'Slide the bar down your thighs.', file: 'romanian-deadlift' },
  { id: 'calf-raise', name: 'Calf raise', short: 'Calf raise', sets: 1, low: 12, high: 12, kg: 8, each: true, cue: 'Pause at the top.', file: 'calf-raise' },
];
export const REAL_SETS = LIFTS.reduce((n, l) => n + l.sets, 0);
export const DAY = 'Full-body strength';

/** How someone arrives. It changes how much comes first, never the workout itself. */
export type Feel = 'usual' | 'warm' | 'stiff';
export const FEELS: readonly { id: Feel; label: string }[] = [{ id: 'warm', label: 'Already warm' }, { id: 'usual', label: 'As usual' }, { id: 'stiff', label: 'Stiff and slow' }];

export type PartId = 'walk' | 'hinge' | 'sit' | 'reach' | 'heel' | 'step' | 'swing' | 'circle';
export type Part = { name: string; how: string; /** Why it is there today, in a few words. */ why: string; reps?: number; secs?: number; sides?: boolean; file?: MoveFile; swap: PartId };
export const PARTS: Record<PartId, Part> = {
  walk: { name: 'Easy walk', how: 'On the spot, or a lap of the room.', why: 'Gets you moving', secs: 120, swap: 'heel' },
  hinge: { name: 'Hip hinge', how: 'Push your hips back, then stand up tall.', why: 'The bend in your row and deadlift', reps: 8, file: 'hip-hinge', swap: 'swing' },
  sit: { name: 'Easy squat', how: 'No bar. Only as low as feels comfortable.', why: 'Your squat, without the weight', reps: 8, file: 'chair-stand', swap: 'step' },
  reach: { name: 'Arm reach', how: 'Both arms up, then slowly down.', why: 'Shoulders, before the bench press', reps: 8, file: 'arm-reach', swap: 'circle' },
  heel: { name: 'Heel raise', how: 'Rest your fingers on the rack. Up, then slowly down.', why: 'Ankles, for the squat and calf raise', reps: 10, file: 'heel-raise', swap: 'walk' },
  step: { name: 'Step back', how: 'Hold the rack if you like. One leg, then the other.', why: 'Knees and hips, one side at a time', reps: 6, sides: true, file: 'step-back', swap: 'sit' },
  swing: { name: 'Leg swing', how: 'Hold the rack. Let one leg swing, then the other.', why: 'Loose hips, for the row and deadlift', reps: 8, sides: true, swap: 'hinge' },
  circle: { name: 'Arm circles', how: 'Small circles, then bigger ones.', why: 'Shoulders, before the bench press', reps: 10, swap: 'reach' },
};
/** A place in the warm-up. `key` stays the same when the part in it is swapped. */
export type Item = { key: PartId; id: PartId; reps?: number; secs?: number; state: 'on' | 'off' | 'done' };
const item = (id: PartId, more: Partial<Item> = {}): Item => ({ key: id, id, reps: PARTS[id].reps, secs: PARTS[id].secs, state: 'on', ...more });
const off = (id: PartId, left: readonly PartId[]): Partial<Item> => (left.includes(id) ? { state: 'off' } : {});
/** What fits this day, for how someone arrives. `left` are the parts this person usually leaves out: still there, but off. */
export function partsFor(feel: Feel, left: readonly PartId[] = []): Item[] {
  if (feel === 'warm') return [item('sit', { reps: 5 })];
  if (feel === 'stiff') return [item('walk', { secs: 180 }), item('heel'), item('hinge', { reps: 10 }), item('sit', { reps: 10 }), item('reach', { reps: 10, ...off('reach', left) })];
  return [item('walk'), item('hinge'), item('sit'), item('reach', off('reach', left))];
}
export const live = (items: readonly Item[]) => items.filter((i) => i.state !== 'off');
/** The short way: the movement of the first exercise, and nothing else. */
export const shortened = (items: readonly Item[]): Item[] => items.map((i) => (i.key === 'sit' ? i : { ...i, state: 'off' as const }));
export const swapped = (i: Item): Item => { const id = PARTS[i.id].swap; return { ...i, id, reps: PARTS[id].reps, secs: PARTS[id].secs }; };

const REP_SECONDS = 5;
export const secondsOf = (i: Item) => i.secs ?? (i.reps ?? 0) * REP_SECONDS * (PARTS[i.id].sides ? 2 : 1);
export const amount = (i: Item) => (i.secs ? `${i.secs / 60} min` : `${i.reps}${PARTS[i.id].sides ? ' each side' : ''}`);
export const amountSaid = (i: Item) => (i.secs ? `${i.secs / 60} minutes` : `${i.reps} times${PARTS[i.id].sides ? ' each side' : ''}`);

/* ---------------- lighter first sets ---------------- */
export type Light = { kg: number; reps: number };
/** Weights go up in fives, so nobody hunts for small plates before the sets that count. */
const five = (n: number) => Math.max(BAR, Math.round(n / 5) * 5);
const SHARES: readonly { upTo: number; at: readonly number[] }[] = [{ upTo: 27.5, at: [] }, { upTo: 50, at: [0.75] }, { upTo: 90, at: [0.6, 0.8] }, { upTo: Infinity, at: [0.5, 0.7, 0.85] }];
const LIGHT_REPS = [5, 3, 2] as const;
/** The empty bar first, then steps toward the working weight with fewer reps each time. Every step is lighter than the work. */
export function ramp(kg: number, feel: Feel = 'usual'): Light[] {
  if (kg <= BAR) return [];
  const at = SHARES.find((s) => kg <= s.upTo)!.at, steps: Light[] = [{ kg: BAR, reps: 8 }];
  at.forEach((share, i) => { const next = five(kg * share); if (next < kg && next > steps[steps.length - 1].kg) steps.push({ kg: next, reps: LIGHT_REPS[i] }); });
  if (feel === 'warm') return steps.slice(-1);
  return feel === 'stiff' ? [{ kg: BAR, reps: 8 }, ...steps] : steps;
}
/** Later exercises need one lighter set at most: by then you are moving. */
export function oneLighter(lift: Lift, kg: number): Light[] { return lift.each || kg <= BAR ? [] : [{ kg: Math.max(BAR, Math.floor((kg * 0.7) / 5) * 5), reps: 6 }]; }
export const lightsOf = (i: number, kg: number, feel: Feel) => (i === 0 ? ramp(kg, feel) : oneLighter(LIFTS[i], kg));

const PLATES = [20, 15, 10, 5, 2.5, 1.25] as const;
/** What goes on each side to get from one weight to the next. Going up only ever adds plates. */
export function platesBetween(from: number, to: number): number[] {
  let left = (to - from) / 2; const out: number[] = [];
  for (const p of PLATES) while (left >= p - 0.001) { out.push(p); left -= p; }
  return out;
}

const LIGHT_SECONDS = 60;
export const minutes = (seconds: number) => Math.max(1, Math.round(seconds / 60));
/** Everything before the first set that counts, in seconds. */
export const before = (items: readonly Item[], lights: number) => items.filter((i) => i.state === 'on').reduce((n, i) => n + secondsOf(i), 0) + lights * LIGHT_SECONDS;
/** The sample visit starts at the time on the preview's phone bar. */
const ARRIVE = 9 * 60 + 41;
export function clockAt(seconds: number): string { const m = ARRIVE + Math.round(seconds / 60); return `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`; }
export const mmss = (n: number) => `${Math.floor(Math.max(0, n) / 60)}:${String(Math.max(0, Math.floor(n)) % 60).padStart(2, '0')}`;
export const kgText = (kg: number, each?: boolean) => `${kg} kg${each ? ' each' : ''}`;
export const list = (words: readonly string[]) => (words.length < 2 ? words.join('') : `${words.slice(0, -1).join(', ')} and ${words[words.length - 1]}`);

/* ---------------- winding down ---------------- */
export type WindId = 'slow' | 'calf' | 'chest' | 'breathe';
export const WIND: Record<WindId, { name: string; how: string; why: string; secs: number }> = {
  slow: { name: 'Slow walk', how: 'Around the room, at half your usual pace.', why: 'Lets your breath settle', secs: 60 },
  calf: { name: 'Calf stretch', how: 'Hands on a wall, one heel back. Then the other.', why: 'After squats and calf raises', secs: 60 },
  chest: { name: 'Arms open', how: 'Forearm on a door frame, turn away a little. Then the other side.', why: 'After the bench press', secs: 60 },
  breathe: { name: 'Easy breathing', how: 'Sit down. Let the breath out be the longer one.', why: 'A quiet end', secs: 60 },
};

/* ---------------- words that must stay the same everywhere ---------------- */
export const WORDS = {
  lights: 'Lighter sets are kept with their exercise and marked light. They never count toward totals or bests.',
  minutes: 'The rest is kept as minutes only, not movement by movement.',
  why: 'It gets you ready: a few easy minutes, then the movement itself with less weight.',
  mixed: 'Nobody can promise that. The evidence on injury and soreness is mixed. It does get you ready for the first set.',
  windOptional: 'Only if you feel like it. The workout is finished either way.',
} as const;

/** The last six visits: what was done before the first set. Newest last. */
export const VISITS: readonly { day: string; did: readonly PartId[]; lights: number; min: number }[] = [
  { day: '10 Dec', did: ['walk', 'hinge', 'sit', 'reach'], lights: 2, min: 7 }, { day: '13 Dec', did: ['walk', 'hinge', 'sit', 'reach'], lights: 2, min: 7 }, { day: '17 Dec', did: ['walk', 'hinge', 'sit'], lights: 2, min: 6 },
  { day: '20 Dec', did: ['hinge', 'sit'], lights: 2, min: 4 }, { day: '24 Dec', did: ['walk', 'hinge', 'sit'], lights: 2, min: 6 }, { day: '27 Dec', did: ['walk', 'hinge', 'sit'], lights: 2, min: 6 },
];
/** Left out of the last three visits, or more, counts as "usually skipped". */
export function usuallySkipped(visits: readonly { did: readonly PartId[] }[], all: readonly PartId[] = ['walk', 'hinge', 'sit', 'reach'], streak = 3): PartId[] {
  const last = visits.slice(-streak); return last.length < streak ? [] : all.filter((id) => last.every((v) => !v.did.includes(id)));
}
