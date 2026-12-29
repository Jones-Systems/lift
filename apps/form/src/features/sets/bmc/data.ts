// The one state and data file of the movement-check set. Every person, date, clip and result here is made up.
// Results only say what a side view can show. `reach` is how far each rep goes along the full movement, and the pictures are
// drawn from the same numbers, so a sentence and its picture cannot disagree.
import { EXERCISE_FILES } from '../../shared/figure3d/exercises';

export type LiftId = 'squat' | 'back-squat' | 'overhead-press' | 'romanian-deadlift' | 'biceps-curl';
export type Clip = { id: string; lift: LiftId; /** Shown as written. */ when: string; reach: readonly number[] };

const file = (id: string) => EXERCISE_FILES[id] as Record<string, unknown> & { tempo: { start: number; out: number; end: number; back: number } };
/** Feet this many hip widths apart. */
const STANCE = 1.5;
/** A squat with nothing in the hands: the app's back squat without its bar, arms reaching forward. */
const squat = {
  ...file('back-squat'), id: 'squat', name: 'Squat', root: { mode: 'stand', over: 'balance' }, load: { kind: 'none', share: 0 }, elbows: undefined,
  hands: { mode: 'free', elevation: [[0, 10], [0.45, 62], [1, 84]], plane: 82, bend: [16, 14], pronation: 80 },
  feet: { width: STANCE, toeOut: 14 }, tempo: { first: 'lower', start: 0.5, out: 2, end: 0.3, back: 1.7 },
  pose: { knee: [4, 123], pelvis: [4, 32], lumbar: [2, 17], neck: [-4, -34], retract: 2 },
};
delete (squat as { elbows?: unknown }).elbows;
export const LIFT_FILES: Readonly<Record<LiftId, unknown>> = {
  squat, 'back-squat': file('back-squat'), 'overhead-press': file('overhead-press'), 'romanian-deadlift': file('romanian-deadlift'), 'biceps-curl': file('biceps-curl'),
};

/** Where in a rep the far end is, as shares of the rep, and how long a rep takes. */
export function peakOf(lift: LiftId): { peakFrom: number; peakTo: number; peak: number; seconds: number } {
  const { start, out, end, back } = (LIFT_FILES[lift] as ReturnType<typeof file>).tempo, seconds = start + out + end + back;
  return { peakFrom: (start + out) / seconds, peakTo: (start + out + end) / seconds, peak: (start + out + end / 2) / seconds, seconds };
}
/** The moment of rep `n` (from 0) worth looking at. */
export const keyMoment = (clip: Clip, n: number): number => n + peakOf(clip.lift).peak;

export type LiftWords = {
  name: string; /** What to watch, before filming. */ watch: string; /** The one thing to try, in one breath. */ cue: string; short: string; /** The same thing checked without a camera. */ feel: string;
};
export const LIFT: Record<Exclude<LiftId, 'biceps-curl'>, LiftWords> = {
  squat: { name: 'Squat', watch: 'How low your hips go', cue: 'Sit until your hips are level with your knees.', short: 'Hips down to knee height', feel: 'Wiggle your toes at the bottom.' },
  'back-squat': { name: 'Back squat', watch: 'How low your hips go', cue: 'Sit until your hips are level with your knees.', short: 'Hips down to knee height', feel: 'Wiggle your toes at the bottom.' },
  'overhead-press': { name: 'Overhead press', watch: 'Whether your elbows finish straight', cue: 'Reach up until your elbows are straight, then lower.', short: 'Finish with straight elbows', feel: 'Pause for one breath at the top.' },
  'romanian-deadlift': { name: 'Romanian deadlift', watch: 'How far your hips travel back', cue: 'Push your hips back until the bar is down at your knees.', short: 'Hips back until the bar is at your knees', feel: 'Feel the backs of your legs lengthen.' },
};

/** Reps that stop short of the full movement, and reps that go all the way. */
export const FULL = 0.92;
export const reaches = (clip: Clip): boolean[] => clip.reach.map((r) => r >= FULL);
const LIST = ['none', 'one', 'two', 'three', 'four', 'five', 'six'];
export const word = (n: number): string => LIST[n] ?? String(n);
/** "rep 3", "reps 1 and 2", "all three reps": counted from one, as people count. */
export function repWords(which: readonly number[], total: number): string {
  if (which.length === total && total > 1) return `all ${word(total)} reps`;
  const n = which.map((i) => i + 1); if (n.length === 1) return `rep ${n[0]}`;
  return `reps ${n.slice(0, -1).join(', ')} and ${n[n.length - 1]}`;
}
/** One sentence about what the side view shows. No score, no reason, no guess at what it can't show. */
export function seen(clip: Clip): string {
  const full = reaches(clip), short = full.flatMap((ok, i) => (ok ? [] : [i])), all = clip.reach.length, who = repWords(short, all), some = short.length > 0;
  if (clip.lift === 'overhead-press') return some ? `Your elbows stay bent at the top of ${who}.` : `Your elbows finish straight on all ${word(all)} reps.`;
  if (clip.lift === 'romanian-deadlift') return some ? `The bar stops above your knees on ${who}.` : `The bar comes down to your knees on all ${word(all)} reps.`;
  return some ? `Your hips stop above your knees on ${who}.` : `Your hips come down to knee height on all ${word(all)} reps.`;
}

/* ---------------- sample clips ---------------- */

const clip = (id: string, lift: LiftId, when: string, reach: readonly number[]): Clip => ({ id, lift, when, reach });
export const SAMPLE = {
  squatFirst: clip('sq-1', 'squat', 'Today, first three', [0.7, 0.68, 0.7]),
  squatSecond: clip('sq-2', 'squat', 'Today, second three', [0.97, 1, 0.98]),
  guide: clip('guide', 'squat', '', [1, 1, 1]),
  backGuide: clip('guide-bar', 'back-squat', '', [1, 1, 1]),
  squatSep: clip('sq-sep', 'squat', '28 September', [0.62, 0.6, 0.62]),
  squatOct: clip('sq-oct', 'squat', '30 October', [0.7, 0.68, 0.7]),
  squatNov: clip('sq-nov', 'squat', '29 November', [0.74, 0.72, 0.74]),
  squatDec: clip('sq-dec', 'squat', '29 December', [0.98, 0.97, 0.98]),
  backSet: clip('bs-2', 'back-squat', 'Today, set 2', [0.99, 0.98, 0.78, 0.76, 0.74]),
  backNext: clip('bs-3', 'back-squat', 'Today, set 3', [1, 0.99, 0.99, 0.98, 0.98]),
  backOld: clip('bs-old', 'back-squat', '24 November', [0.78, 0.76, 0.74, 0.7, 0.68]),
  backPhotos: clip('bs-ph', 'back-squat', '15 December', [0.99, 0.99, 0.98, 0.8, 0.76]),
  press: clip('op-1', 'overhead-press', 'Today', [1, 1, 0.88]),
  pressAgain: clip('op-2', 'overhead-press', 'Today, again', [1, 1, 1]),
  pressOld: clip('op-0', 'overhead-press', '8 December', [0.88, 0.87, 0.86]),
  hinge: clip('rd-1', 'romanian-deadlift', 'Today, set 2', [0.62, 0.6, 0.6, 0.58]),
  hingeOld: clip('rd-0', 'romanian-deadlift', '11 December', [0.55, 0.54, 0.54, 0.52]),
  hingeNext: clip('rd-2', 'romanian-deadlift', 'Thursday, set 1', [1, 0.99, 0.99, 0.98]),
} as const;

/* ---------------- state ---------------- */

/** What a check leaves behind: clips on this phone, and at most one thing to try. Both can always be taken back. */
export type SetState = { clips: readonly Clip[]; removed: readonly { clip: Clip; index: number }[]; cue: string | null; cueBefore: string | null | undefined };
export type SetAction =
  | { type: 'film'; clip: Clip } | { type: 'delete'; ids: readonly string[] } | { type: 'undo-delete' }
  | { type: 'keep-cue'; cue: string } | { type: 'drop-cue' } | { type: 'undo-cue' };
export const start = (clips: readonly Clip[] = [], cue: string | null = null): SetState => ({ clips, removed: [], cue, cueBefore: undefined });
export function reduce(s: SetState, a: SetAction): SetState {
  switch (a.type) {
    case 'film': return s.clips.some((c) => c.id === a.clip.id) ? s : { ...s, clips: [a.clip, ...s.clips] };
    case 'delete': return { ...s, removed: s.clips.flatMap((c, index) => (a.ids.includes(c.id) ? [{ clip: c, index }] : [])), clips: s.clips.filter((c) => !a.ids.includes(c.id)) };
    case 'undo-delete': { const clips = [...s.clips]; for (const r of s.removed) clips.splice(r.index, 0, r.clip); return { ...s, clips, removed: [] }; }
    case 'keep-cue': return { ...s, cueBefore: s.cue, cue: a.cue };
    case 'drop-cue': return { ...s, cueBefore: s.cue, cue: null };
    case 'undo-cue': return s.cueBefore === undefined ? s : { ...s, cue: s.cueBefore, cueBefore: undefined };
  }
}

/* ---------------- words every version shares ---------------- */

export const WORDS = {
  sample: 'Sample result', sampleWhy: 'A made-up example, shown with a 3D person in place of you. Form’s camera check hasn’t passed its tests on real film yet, so it isn’t switched on.',
  private: 'The video stays on this phone.', unclear: 'Couldn’t see that clearly',
  pain: 'Stop this movement for now.', painMore: 'A camera can’t tell why something hurts. If it’s sharp, doesn’t settle or keeps coming back, see a doctor or a physiotherapist.',
  urgent: 'Chest pain, trouble breathing, or sudden weakness or numbness: call emergency services now.',
} as const;

/** The ten, as the gallery and the owner's page name them. */
export const VERSIONS = [
  { style: 'standard', title: '1. Standard: three reps together' },
  { style: 'standard', title: '2. Standard: you answer first' },
  { style: 'standard', title: '3. Standard: ask Coach' },
  { style: 'standard', title: '4. Standard: by feel, no camera' },
  { style: 'refined', title: '5. Refined: a monthly look' },
  { style: 'refined', title: '6. Refined: one page this evening' },
  { style: 'refined', title: '7. Refined: for your trainer' },
  { style: 'clinical', title: '8. Clinical: a line to reach' },
  { style: 'clinical', title: '9. Clinical: every rep side by side' },
  { style: 'clinical', title: '10. Clinical: keep that set' },
] as const;
