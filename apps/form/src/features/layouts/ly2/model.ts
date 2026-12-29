// What all ten versions share: the five things to look at, the four small exercises, one sample person, and the rules between them.
// Nothing here measures or scores. It keeps what someone says they noticed, in their words, and offers practice to go with it.
import type { PoseId, Stance } from './person/poses';
import type { Crop, Guide } from './person/types';

export type PartId = 'head' | 'shoulders' | 'hips' | 'balance' | 'feet';
export type Answer = 'left' | 'even' | 'right' | 'over' | 'front' | 'far' | 'unsure';
export type MoveId = 'head' | 'blades' | 'hip' | 'heels';
export type Place = 'warmup' | 'snack' | 'kettle';

export type Part = Readonly<{
  id: PartId; name: string; /** What to do before looking. */ how: string; ask: string; view: 'front' | 'side'; crop: Crop; guide: Guide;
  answers: readonly Readonly<{ id: Answer; label: string; /** A few words, for a small space. */ short: string; /** One full sentence. */ said: string; /** The same, inside a longer sentence. */ phrase: string }>[];
}>;

export const PARTS: readonly Part[] = [
  {
    id: 'shoulders', name: 'Shoulders', how: 'Face a mirror and let your arms hang.', ask: 'Does one shoulder sit a little higher?', view: 'front', crop: 'upper', guide: 'shoulders',
    answers: [
      { id: 'left', label: 'My left', short: 'Left higher', said: 'Your left shoulder sits a little higher.', phrase: 'my left shoulder sits a little higher' },
      { id: 'even', label: 'About even', short: 'About even', said: 'Your shoulders look about even.', phrase: 'my shoulders look about even' },
      { id: 'right', label: 'My right', short: 'Right higher', said: 'Your right shoulder sits a little higher.', phrase: 'my right shoulder sits a little higher' },
    ],
  },
  {
    id: 'hips', name: 'Hips', how: 'Rest your hands on the top of your hips.', ask: 'Is one hand a little higher?', view: 'front', crop: 'hips', guide: 'hips',
    answers: [
      { id: 'left', label: 'My left', short: 'Left higher', said: 'Your left hip sits a little higher.', phrase: 'my left hip sits a little higher' },
      { id: 'even', label: 'About even', short: 'About even', said: 'Your hips look about even.', phrase: 'my hips look about even' },
      { id: 'right', label: 'My right', short: 'Right higher', said: 'Your right hip sits a little higher.', phrase: 'my right hip sits a little higher' },
    ],
  },
  {
    id: 'feet', name: 'Weight', how: 'Close your eyes for one slow breath.', ask: 'Which foot carries more of your weight?', view: 'front', crop: 'feet', guide: 'feet',
    answers: [
      { id: 'left', label: 'My left', short: 'More on the left', said: 'You lean a little onto your left foot.', phrase: 'more of my weight is on my left foot' },
      { id: 'even', label: 'Both alike', short: 'Both alike', said: 'Your weight is shared between both feet.', phrase: 'my weight is shared between both feet' },
      { id: 'right', label: 'My right', short: 'More on the right', said: 'You lean a little onto your right foot.', phrase: 'more of my weight is on my right foot' },
    ],
  },
  {
    id: 'balance', name: 'Balance', how: 'Hold a counter and lift one foot, then the other.', ask: 'Which leg feels steadier to stand on?', view: 'front', crop: 'full', guide: 'hips',
    answers: [
      { id: 'left', label: 'My left', short: 'Left steadier', said: 'You feel steadier on your left leg.', phrase: 'I feel steadier on my left leg' },
      { id: 'even', label: 'Both alike', short: 'Both alike', said: 'You feel equally steady on both legs.', phrase: 'I feel equally steady on both legs' },
      { id: 'right', label: 'My right', short: 'Right steadier', said: 'You feel steadier on your right leg.', phrase: 'I feel steadier on my right leg' },
    ],
  },
  {
    id: 'head', name: 'Head', how: 'Stand with your back against a wall.', ask: 'Does your head rest on the wall too?', view: 'side', crop: 'upper', guide: 'plumb',
    answers: [
      { id: 'over', label: 'Yes, easily', short: 'Rests easily', said: 'Your head rests easily over your shoulders.', phrase: 'my head rests against it easily' },
      { id: 'front', label: 'If I try', short: 'A little in front', said: 'Your head sits a little in front of your shoulders.', phrase: 'my head reaches it if I try' },
      { id: 'far', label: 'Not quite', short: 'In front', said: 'Your head sits in front of your shoulders.', phrase: 'my head does not quite reach it' },
    ],
  },
];
export const partOf = (id: PartId): Part => PARTS.find((p) => p.id === id)!;
/** From the top of the body down, for versions that follow the body rather than the visit. */
export const TOP_DOWN: readonly PartId[] = ['head', 'shoulders', 'hips', 'balance', 'feet'];

export type Move = Readonly<{
  id: MoveId; name: string; /** What it wakes, in plain words. */ wakes: string; muscles: string; how: string; cues: readonly string[]; dose: string; short: string; minutes: number;
  pose: PoseId; turn: number; crop: Crop; marks: readonly string[]; /** The parts it goes with. */ parts: readonly PartId[]; sided: boolean;
}>;
export const MOVES: readonly Move[] = [
  {
    id: 'head', name: 'Head back', wakes: 'the small muscles at the front of your neck', muscles: 'Front of the neck', how: 'Keep your chin level and slide your head straight back, as if to meet a wall. Hold for one slow breath, then let go.',
    cues: ['Chin stays level', 'Back, not up', 'One slow breath'], dose: '6 slow repeats', short: '6 times', minutes: 1, pose: 'head', turn: 90, crop: 'upper', marks: ['neck'], parts: ['head'], sided: false,
  },
  {
    id: 'blades', name: 'Wall slide', wakes: 'the muscles under your shoulder blades', muscles: 'Under the shoulder blades', how: 'Stand with your back to a wall. Slide your arms up, then bring them down slowly and feel your shoulder blades settle.',
    cues: ['Arms stay near the wall', 'Down slower than up', 'Neck stays long'], dose: '8 slow repeats', short: '8 times', minutes: 2, pose: 'blades', turn: 148, crop: 'tall', marks: ['trapLower', 'serratus'], parts: ['shoulders'], sided: false,
  },
  {
    id: 'hip', name: 'One-foot stand', wakes: 'the muscles at the side of your hip', muscles: 'Side of the hip', how: 'Keep one hand near a counter. Let one foot float behind you and stand tall on the other for three slow breaths.',
    cues: ['Hips stay level', 'Tall through the crown', 'A hand near the counter'], dose: '3 holds on each side', short: '3 holds a side', minutes: 2, pose: 'hip', turn: 48, crop: 'full', marks: ['gluteMed'], parts: ['balance', 'hips'], sided: true,
  },
  {
    id: 'heels', name: 'Slow heel raise', wakes: 'the muscles that steady your ankles', muscles: 'Lower leg and ankle', how: 'Rise over your big toes, pause, and take three slow counts to come down.',
    cues: ['Weight over the big toes', 'Pause at the top', 'Three counts down'], dose: '8 slow repeats', short: '8 times', minutes: 1, pose: 'heels', turn: 62, crop: 'full', marks: ['calves', 'shin'], parts: ['feet'], sided: false,
  },
];
export const moveOf = (id: MoveId): Move => MOVES.find((m) => m.id === id)!;

export const PLACES: readonly Readonly<{ id: Place; name: string; when: string; said: string; more: string }>[] = [
  { id: 'warmup', name: 'Before my workouts', when: 'Tuesdays and Fridays', said: 'before my Tuesday and Friday workouts', more: 'They become the first few minutes of each workout.' },
  { id: 'snack', name: 'As an afternoon snack', when: 'Weekdays at 3:00', said: 'as a short snack on weekday afternoons', more: 'A reminder at 3:00. Tap it and you begin.' },
  { id: 'kettle', name: 'While the kettle is on', when: 'Each morning, no clock', said: 'each morning while the kettle is on', more: 'Tied to something you already do, so there is no alarm.' },
];
export const placeOf = (id: Place) => PLACES.find((p) => p.id === id)!;
export const LATER = [
  { weeks: 2, name: 'In two weeks', date: 'Tuesday, March 23' }, { weeks: 4, name: 'In four weeks', date: 'Tuesday, April 6' }, { weeks: 6, name: 'In six weeks', date: 'Tuesday, April 20' },
] as const;
export const laterOf = (weeks: number) => LATER.find((l) => l.weeks === weeks) ?? LATER[1];
export const TODAY = 'Tuesday, March 9';

export const WHY = 'Large muscles move you. Small ones quietly hold your head, shoulder blades, hips and feet in place while you move. When they get little practice, other muscles do their share. A few slow repeats, done often, give them their practice back.';
/** The same explanation in two sentences, where the screen is mostly picture. */
export const WHY_SHORT = 'Large muscles move you. Small ones quietly hold you in place, and a few slow repeats, done often, keep them in practice.';
export const EVEN_NOTE = 'Nobody is perfectly even, and you don’t need to be.';
export const SEE = {
  title: 'When to see someone',
  lead: 'This is a look in the mirror, not an examination. Please see a doctor or a physical therapist if:',
  points: ['something hurts for more than two weeks, or wakes you at night', 'you notice numbness, tingling or a weak arm or leg', 'it began after a fall', 'the way you stand changed suddenly'],
  now: 'Sudden weakness on one side, a drooping face or trouble speaking is an emergency. Call 911.',
} as const;

/** What the sample person noticed four weeks before, for the versions that show then and now. */
export const BEFORE: Record<PartId, Answer> = { shoulders: 'right', hips: 'even', feet: 'right', balance: 'right', head: 'far' };
export const BEFORE_DATE = 'February 9';
/** What a finished sample check says today. */
export const SAMPLE: Record<PartId, Answer> = { shoulders: 'right', hips: 'even', feet: 'right', balance: 'right', head: 'front' };

export type Kept = Readonly<{ answers: Partial<Record<PartId, Answer>>; /** Null until someone changes it; until then it follows the answers. */ moves: readonly MoveId[] | null; place: Place | null; weeks: number; /** One more hold on the less steady side. */ extra: boolean }>;
export type State = Kept & Readonly<{ step: string; /** Which one of several is open: a part, an exercise. */ at: number; done: readonly MoveId[]; undo: Readonly<{ said: string; /** Where it happened, so Undo can stand beside it. */ where: string; back: Kept }> | null; seen: boolean; asks: number }>;
export type Action =
  | { type: 'answer'; part: PartId; answer: Answer; /** Changing an earlier answer offers Undo. */ change?: boolean }
  | { type: 'drop' | 'add'; move: MoveId } | { type: 'swap'; from: MoveId; to: MoveId } | { type: 'place'; place: Place } | { type: 'weeks'; weeks: number } | { type: 'extra'; on: boolean }
  | { type: 'go'; step: string; at?: number; /** Back from changing one thing, so its Undo comes along. */ keep?: boolean } | { type: 'done'; move: MoveId } | { type: 'undo' } | { type: 'see'; open: boolean } | { type: 'ask' } | { type: 'again' };

export const EMPTY: State = { answers: {}, moves: null, place: null, weeks: 4, extra: true, step: 'start', at: 0, done: [], undo: null, seen: false, asks: 0 };
const kept = (s: State): Kept => ({ answers: s.answers, moves: s.moves, place: s.place, weeks: s.weeks, extra: s.extra });

/** Two or three exercises that go with what was noticed. When all is even, a small set to stay in practice. */
export function suggested(answers: State['answers']): MoveId[] {
  const off = (id: PartId) => { const a = answers[id]; return !!a && a !== 'even' && a !== 'over' && a !== 'unsure'; };
  const picks = MOVES.filter((m) => m.parts.some(off)).map((m) => m.id);
  // The one for balance earns its place first, then from the head down. Never more than three.
  const order: MoveId[] = ['hip', 'head', 'blades', 'heels'], chosen = order.filter((id) => picks.includes(id)).slice(0, 3);
  for (const id of order) if (chosen.length < 2 && !chosen.includes(id)) chosen.push(id);
  return MOVES.map((m) => m.id).filter((id) => chosen.includes(id));
}
export const movesOf = (s: State): readonly MoveId[] => s.moves ?? suggested(s.answers);
export const minutesOf = (s: State): number => movesOf(s).reduce((n, id) => n + moveOf(id).minutes, 0);
/** The side that gets one more hold: the one that felt less steady. */
export function weaker(s: State): 'left' | 'right' | null { const a = s.answers.balance; return a === 'left' ? 'right' : a === 'right' ? 'left' : null; }
export const extraSide = (s: State): 'left' | 'right' | null => (s.extra ? weaker(s) : null);
export const doseOf = (s: State, id: MoveId): string => { const m = moveOf(id), side = m.sided ? extraSide(s) : null; return side ? `3 holds on each side, and one more on the ${side}` : m.dose; };
export const holds = (s: State, side: 'left' | 'right'): number => (extraSide(s) === side ? 4 : 3);
export const answered = (s: State): number => PARTS.filter((p) => s.answers[p.id]).length;
export const nextPart = (s: State): number => PARTS.findIndex((p) => !s.answers[p.id]);
export const isOff = (a: Answer | undefined): boolean => a === 'left' || a === 'right' || a === 'front' || a === 'far';

export function wordsOf(part: PartId, a: Answer | undefined): { short: string; said: string; phrase: string } {
  const p = partOf(part), found = p.answers.find((x) => x.id === a);
  if (found) return found;
  return a === 'unsure' ? { short: 'Hard to tell', said: `Your ${p.name.toLowerCase()} ${p.name.endsWith('s') ? 'were' : 'was'} hard to judge today.`, phrase: 'I could not tell' } : { short: '', said: '', phrase: '' };
}
/** What was noticed in as few words as make sense alone, for half a screen. */
export function briefOf(part: PartId, a: Answer | undefined): string {
  const name = partOf(part).name, side = a === 'left' ? 'left' : 'right', one = a === 'left' || a === 'right';
  if (!a || a === 'unsure') return `${name}, hard to tell`;
  if (part === 'head') return a === 'over' ? 'Head rests easily' : a === 'front' ? 'Head a little in front' : 'Head in front';
  if (part === 'feet') return one ? `Weight on the ${side}` : 'Weight on both feet';
  if (part === 'balance') return one ? `Steadier on the ${side}` : 'Steady on both legs';
  return one ? `${side[0].toUpperCase()}${side.slice(1)} ${part === 'hips' ? 'hip' : 'shoulder'} higher` : `${name} about even`;
}
/** The person as the answers describe them, a little larger than life so it can be seen. */
export function stanceOf(answers: State['answers']): Stance {
  const side = (a: Answer | undefined) => (a === 'right' ? 1 : a === 'left' ? -1 : 0);
  return { shoulder: side(answers.shoulders), hips: side(answers.hips), weight: side(answers.feet), head: answers.head === 'far' ? 1 : answers.head === 'front' ? 0.55 : 0 };
}
export const count = (n: number, one: string): string => `${['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six'][n] ?? n} ${one}${n === 1 ? '' : 's'}`;
export const list = (words: readonly string[]): string => (words.length < 2 ? words.join('') : `${words.slice(0, -1).join(', ')} and ${words[words.length - 1]}`);

export function reduce(s: State, a: Action): State {
  const remember = (said: string, where: string) => ({ said, where, back: kept(s) });
  switch (a.type) {
    case 'answer': {
      const was = s.answers[a.part], answers = { ...s.answers, [a.part]: a.answer };
      if (was === a.answer) return s;
      return { ...s, answers, undo: was && a.change ? remember(`${partOf(a.part).name} changed`, a.part) : s.undo?.where === a.part ? null : s.undo };
    }
    case 'drop': { const now = movesOf(s); return now.includes(a.move) ? { ...s, moves: now.filter((m) => m !== a.move), undo: remember(`${moveOf(a.move).name} left out`, a.move) } : s; }
    case 'add': { const now = movesOf(s); return now.includes(a.move) ? s : { ...s, moves: MOVES.map((m) => m.id).filter((m) => m === a.move || now.includes(m)), undo: remember(`${moveOf(a.move).name} added`, a.move) }; }
    case 'swap': return { ...s, moves: movesOf(s).map((m) => (m === a.from ? a.to : m)), undo: remember(`${moveOf(a.to).name} instead of ${moveOf(a.from).name.toLowerCase()}`, a.to) };
    case 'place': return { ...s, place: a.place, undo: s.place && s.place !== a.place ? remember('Moved', 'place') : s.undo };
    case 'weeks': return { ...s, weeks: a.weeks };
    case 'extra': return { ...s, extra: a.on, undo: remember(a.on ? 'One more hold added' : 'Both sides alike', 'hip') };
    case 'go': return { ...s, step: a.step, at: a.at ?? 0, undo: a.step === s.step || a.keep ? s.undo : null };
    case 'done': return s.done.includes(a.move) ? s : { ...s, done: [...s.done, a.move] };
    case 'undo': return s.undo ? { ...s, ...s.undo.back, undo: null } : s;
    case 'see': return { ...s, seen: a.open };
    case 'ask': return { ...s, asks: s.asks + 1 };
    case 'again': return { ...EMPTY };
  }
}

/** The main moments, for the address `&state=<name>`. Every version knows these names. */
export const SCENES = ['start', 'check', 'half', 'noticed', 'practice', 'plan', 'saved', 'later', 'see'] as const;
export type Scene = (typeof SCENES)[number];
export function sceneOf(name: string | null): State {
  const full: State = { ...EMPTY, answers: SAMPLE };
  switch (name) {
    case 'check': return { ...EMPTY, step: 'check' };
    case 'half': return { ...EMPTY, step: 'check', at: 2, answers: { shoulders: 'right', hips: 'even' } };
    case 'noticed': return { ...full, step: 'noticed' };
    case 'practice': return { ...full, step: 'practice' };
    case 'plan': return { ...full, step: 'plan' };
    case 'saved': return { ...full, step: 'saved', place: 'warmup' };
    case 'later': return { ...full, step: 'later', place: 'warmup' };
    case 'see': return { ...full, step: 'noticed', seen: true };
    default: return EMPTY;
  }
}
