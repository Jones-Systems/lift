// The one state and data file of the body-proportions set. Every date, length and result here is made up.
// A result is always a range. A change is offered only when the whole range is past the app's own rule
// (src/pose/thresholds.ts), so a wide range says "can't tell" instead of guessing.
import { RULES } from '../../../pose/thresholds';
import { EXERCISE_FILES } from '../../shared/figure3d/exercises';

/* ---------------- the 3D person's positions ---------------- */

export type LiftId = 'front' | 'side' | `squat-${1 | 2 | 3 | 4 | 5}` | `press-${1 | 2 | 3 | 4 | 5}`;
export type Clip = { id: string; lift: LiftId; reach: readonly number[] };
type File = Record<string, unknown> & { tempo: { start: number; out: number; end: number; back: number } };
const file = (id: string) => EXERCISE_FILES[id] as File;

const plain = { ...file('back-squat'), root: { mode: 'stand', over: 'balance' }, load: { kind: 'none', share: 0 }, elbows: undefined } as Record<string, unknown>;
delete plain.elbows;
const still = { ...plain, tempo: { first: 'lower', start: 1, out: 1, end: 1, back: 1 }, pose: { knee: 3, pelvis: 0, lumbar: 0, neck: 0 } };
/** Five foot positions, from under the hips to a good deal wider. A narrower stance leans further forward. */
const squat = (n: number) => ({
  ...plain, id: `squat-${n}`, name: 'Squat', hands: { mode: 'free', elevation: [[0, 10], [0.45, 62], [1, 84]], plane: 82, bend: [16, 14], pronation: 80 },
  feet: { width: 0.85 + n * 0.25, toeOut: 1 + n * 6 }, tempo: { first: 'lower', start: 0.5, out: 2, end: 0.4, back: 1.8 },
  pose: { knee: [4, 114 + n * 2], pelvis: [4, 50 - n * 5], lumbar: [2, 16], neck: [-4, -34], retract: 2 },
});
const press = (n: number) => ({ ...file('overhead-press'), id: `press-${n}`, hands: { ...(file('overhead-press').hands as object), grip: 1.4 + n * 0.1 } });
/** Where the feet and arms are in the two photos. Widths are in hip widths, the rest in degrees. */
const feet = (width: number, toeOut: number) => ({ width, toeOut });
const arms = (elevation: number, plane: number, bend: number, pronation: number) => ({ mode: 'free', elevation, plane, bend, pronation });
export const LIFT_FILES: Readonly<Record<LiftId, unknown>> = {
  front: { ...still, id: 'front', name: 'Front photo', feet: feet(1, 6), hands: arms(89, 4, 4, 95) },
  side: { ...still, id: 'side', name: 'Side photo', feet: feet(0.8, 4), hands: arms(8, 20, 12, 80) },
  'squat-1': squat(1), 'squat-2': squat(2), 'squat-3': squat(3), 'squat-4': squat(4), 'squat-5': squat(5),
  'press-1': press(1), 'press-2': press(2), 'press-3': press(3), 'press-4': press(4), 'press-5': press(5),
};
export const clipOf = (lift: LiftId): Clip => ({ id: lift, lift, reach: [1] });
export function peakOf(lift: LiftId): { peakFrom: number; peakTo: number; peak: number; seconds: number } {
  const { start, out, end, back } = (LIFT_FILES[lift] as File).tempo, seconds = start + out + end + back;
  return { peakFrom: (start + out) / seconds, peakTo: (start + out + end) / seconds, peak: (start + out + end / 2) / seconds, seconds };
}
export const lowest = (lift: LiftId): number => peakOf(lift).peak;

/* ---------------- what is measured ---------------- */

export type RatioId = 'legs' | 'arm' | 'span' | 'frame';
export type Range = readonly [number, number];
/** `pair` is what is compared with what: the first is the whole bar, the second is drawn against it with a soft end. */
export const RATIO: Record<RatioId, { name: string; pair: readonly [string, string]; from: string; tape: readonly [TapeId, TapeId] }> = {
  legs: { name: 'Torso to legs', pair: ['Legs', 'Torso'], from: 'Shoulder to hip, next to hip to ankle, in both photos.', tape: ['leg', 'torso'] },
  arm: { name: 'Upper arm to forearm', pair: ['Forearm', 'Upper arm'], from: 'Shoulder to elbow, next to elbow to wrist, in the front photo.', tape: ['fore', 'upper'] },
  span: { name: 'Arm span to height', pair: ['Height', 'Arm span'], from: 'Wrist to wrist plus an allowance for hands, next to your height, in the front photo.', tape: ['height', 'span'] },
  frame: { name: 'Shoulders to hips', pair: ['Hips', 'Shoulders'], from: 'Across the shoulder points, next to across the hip points, in the front photo.', tape: ['hips', 'shoulders'] },
};
export const RATIOS = Object.keys(RATIO) as RatioId[];
export const num = (r: Range): string => `${r[0].toFixed(2)} to ${r[1].toFixed(2)}`;
/** The same range as lengths anyone can picture. */
export function inWords(id: RatioId, r: Range): string {
  const [a, b] = RATIO[id].pair, lo = Math.round(r[0] * 100), hi = Math.round(r[1] * 100);
  return `For every 100 cm of ${a.toLowerCase()}, about ${lo === hi ? lo : `${lo} to ${hi}`} cm of ${b.toLowerCase()}.`;
}

export type Source = 'photos' | 'tape';
export type Built = { source: Source; when: string; ratios: Record<RatioId, Range | null> };
export const SAMPLE = {
  both: { source: 'photos', when: '29 December', ratios: { legs: [0.52, 0.57], arm: [1.27, 1.38], span: [0.98, 1.04], frame: null } },
  /** The side photo was left out: the leg range is too wide to suggest anything from. */
  front: { source: 'photos', when: '29 December', ratios: { legs: [0.5, 0.61], arm: [1.27, 1.38], span: [0.98, 1.04], frame: null } },
  again: { source: 'photos', when: '29 June', ratios: { legs: [0.51, 0.57], arm: [1.26, 1.37], span: [0.98, 1.04], frame: [1.24, 1.36] } },
} as const satisfies Record<string, Built>;

/* ---------------- what changes ---------------- */

export type ChangeId = 'squat' | 'legpress' | 'press' | 'bench';
export type Change = { id: ChangeId; exercise: string; part: string; before: string; after: string; short: string; why: string; feel: string; from: RatioId; lifts?: readonly [LiftId, LiftId] };
export const CHANGE: Record<ChangeId, Change> = {
  squat: { id: 'squat', exercise: 'Squat', part: 'Stance', before: 'Feet under your hips', after: 'Feet a hand wider, toes turned out', short: 'A hand wider', from: 'legs', lifts: ['squat-1', 'squat-4'],
    why: 'Your legs came out long next to your torso. With feet close together, that folds you forward at the bottom.', feel: 'Do you tip forward less at the bottom?' },
  legpress: { id: 'legpress', exercise: 'Leg press', part: 'Seat', before: 'Seat at 4', after: 'Seat at 5, one further back', short: 'Seat at 5', from: 'legs',
    why: 'Longer legs need a little more room at the bottom.', feel: 'Do your hips stay down on the seat?' },
  press: { id: 'press', exercise: 'Overhead press', part: 'Grip', before: 'Hands at your shoulders', after: 'Hands a thumb wider on each side', short: 'A thumb wider', from: 'arm', lifts: ['press-1', 'press-5'],
    why: 'Your upper arm came out long next to your forearm. A wider grip keeps your forearms upright under the bar.', feel: 'Are your forearms upright at the start?' },
  bench: { id: 'bench', exercise: 'Bench press', part: 'Exercise', before: 'Bar', after: 'Two dumbbells', short: 'Two dumbbells', from: 'arm',
    why: 'With a dumbbell in each hand, your elbows can find their own path.', feel: 'Do your shoulders feel freer?' },
};
export const CHANGES = Object.keys(CHANGE) as ChangeId[];
export type Verdict = 'change' | 'fine' | 'unknown';
/** A range that sits on both sides of a rule can't tell. Only a range wholly past it suggests a change. */
export function verdict(b: Built | null, id: RatioId): Verdict {
  const r = b?.ratios[id]; if (!r) return 'unknown';
  if (id === 'legs') return r[1] < RULES.longLegsTorsoToLegBelow ? 'change' : r[0] >= RULES.longLegsTorsoToLegBelow ? 'fine' : 'unknown';
  if (id === 'arm') return r[0] > RULES.longUpperArmAbove ? 'change' : r[1] <= RULES.longUpperArmAbove ? 'fine' : 'unknown';
  return 'fine';
}
export const offered = (b: Built | null): ChangeId[] => CHANGES.filter((id) => verdict(b, CHANGE[id].from) === 'change');

/* ---------------- a tape measure instead ---------------- */

export type TapeId = 'torso' | 'leg' | 'upper' | 'fore' | 'span' | 'height' | 'shoulders' | 'hips';
export const TAPE: Record<Exclude<TapeId, 'shoulders' | 'hips'>, { name: string; how: string; sample: number }> = {
  leg: { name: 'Leg', how: 'Crease of your hip to your ankle bone', sample: 88 },
  torso: { name: 'Torso', how: 'Top of your shoulder to the crease of your hip', sample: 48 },
  upper: { name: 'Upper arm', how: 'Tip of your shoulder to your elbow', sample: 33 },
  fore: { name: 'Forearm', how: 'Elbow to your wrist bone', sample: 25 },
  height: { name: 'Height', how: 'Without shoes', sample: 172 },
  span: { name: 'Arm span', how: 'Fingertip to fingertip, arms out', sample: 173 },
};
export type Lengths = Partial<Record<TapeId, number>>;
/** What is wrong with a typed length, in words, or null. */
export function lengthProblem(text: string, unit: 'cm' | 'in'): string | null {
  const t = text.trim().replace(',', '.'); if (!t) return null;
  const n = Number(t); if (!Number.isFinite(n) || n <= 0) return 'Type the length as a number, like 48.';
  const cm = unit === 'in' ? n * 2.54 : n;
  return cm > 250 ? `${t} ${unit} is longer than a person. Check the number and the unit.` : cm < 10 ? `${t} ${unit} is very short. Is it in ${unit === 'cm' ? 'inches' : 'centimeters'}?` : null;
}
/** A tape is steadier than a photo, but skin and joints still move: 2 percent either way. */
export function fromTape(l: Lengths, when = '29 December'): Built {
  const ratio = (id: RatioId): Range | null => { const [a, b] = RATIO[id].tape, x = l[a], y = l[b]; if (!x || !y) return null; const v = y / x; return [Math.round(v * 98) / 100, Math.round(v * 102) / 100]; };
  return { source: 'tape', when, ratios: { legs: ratio('legs'), arm: ratio('arm'), span: ratio('span'), frame: null } };
}

/* ---------------- state ---------------- */

export type State = { built: Built | null; using: readonly ChangeId[]; keepPhotos: boolean; before: State | null };
export type Action =
  | { type: 'measure'; built: Built; keepPhotos?: boolean } | { type: 'use'; id: ChangeId } | { type: 'use-all' } | { type: 'stop'; id: ChangeId }
  | { type: 'delete'; settings: boolean } | { type: 'undo-delete' };
export const start = (built: Built | null = null, using: readonly ChangeId[] = []): State => ({ built, using, keepPhotos: false, before: null });
/** Measuring never changes an exercise. Only the person's own tap does, and every tap can be taken back. */
export function reduce(s: State, a: Action): State {
  switch (a.type) {
    case 'measure': return { ...s, built: a.built, keepPhotos: a.keepPhotos ?? false, before: null };
    case 'use': return s.using.includes(a.id) ? s : { ...s, using: [...s.using, a.id] };
    case 'use-all': return { ...s, using: [...new Set([...s.using, ...offered(s.built)])] };
    case 'stop': return { ...s, using: s.using.filter((id) => id !== a.id) };
    case 'delete': return { built: null, using: a.settings ? [] : s.using, keepPhotos: false, before: { ...s, before: null } };
    case 'undo-delete': return s.before ?? s;
  }
}

/* ---------------- words every version shares ---------------- */

export const WORDS = {
  sample: 'Sample data', sampleWhy: 'A made-up example, shown with a 3D person in place of you. Measuring from photos isn’t switched on in Form yet.',
  photos: 'Photos stay on this phone and are deleted once they’re measured, unless you keep them.', wear: 'Ordinary fitted clothes are fine.',
  cant: 'Photos can’t show posture, hip level or bone length, so Form doesn’t guess at them.',
  never: 'Form never looks at weight or shape, and never compares you with anyone.', starting: 'A starting point to try, not a rule.',
  pain: 'Stop this movement for now.', painMore: 'How you’re built can’t explain pain. If it’s sharp, doesn’t settle or keeps coming back, see a doctor or a physiotherapist.',
  urgent: 'Chest pain, trouble breathing, or sudden weakness or numbness: call emergency services now.',
} as const;

/** The versions, as the gallery and the owner's page name them. */
export const VERSIONS: readonly { v: number; style: 'standard' | 'refined' | 'clinical'; title: string }[] = [
  { v: 1, style: 'standard', title: '1. Standard: asked at the squat' },
  { v: 2, style: 'standard', title: '2. Standard: this way or that way, no photo' },
  { v: 3, style: 'standard', title: '3. Standard: hand someone the phone' },
  { v: 4, style: 'standard', title: '4. Standard: with a tape, one length at a time' },
  { v: 5, style: 'refined', title: '5. Refined: a fitting' },
  { v: 6, style: 'refined', title: '6. Refined: a page with blanks' },
  { v: 7, style: 'refined', title: '7. Refined: one change a week' },
  { v: 8, style: 'clinical', title: '8. Clinical: you place the points' },
  { v: 9, style: 'clinical', title: '9. Clinical: edits to your plan' },
  { v: 10, style: 'clinical', title: '10. Clinical: a range that tightens' },
];
