// What the person shows in each lesson, and what someone can answer about their own body. The words themselves are in `words.ts`.
import type { Show } from '../figure/clips';
import type { Joint, Mark, Side } from '../figure/Teacher';
import { words, type LessonId, type Words } from './words';

/** One moment of a lesson on the person. */
export type Beat = { show: Show; marks?: readonly Mark[]; face?: number; near?: { at: Joint; side?: Side; by: number }; warm?: boolean };
/** Something to compare, both allowed to be fine. Never a right and a wrong body. */
export type Pair = { ask: string; a: Beat & { word: string }; b: Beat & { word: string } };
/** A joint someone can move with a finger, and how to say where it is. */
export type Pull = { show: Show; at: Joint; side?: Side; word: string; low: string; mid: string; high: string; marks?: readonly Mark[]; face?: number };
export type Answer = { id: string; label: string; /** The step of the lesson that speaks to this answer. */ step?: 0 | 1 | 2 };
export type Lesson = Words & {
  id: LessonId; group: 'Ankles' | 'Hips' | 'Left and right' | 'Doing it well' | 'Line-up' | 'Shoulders' | 'Balance';
  main: Beat; beats: readonly [Beat, Beat, Beat]; tryIt: Beat; gentler?: Beat; pair?: Pair; pull?: Pull;
  /** Asked before the lesson, when it starts with your own guess. */ guess: { ask: string; answers: readonly string[] };
  /** Asked after trying it. `hurt` and `skip` are always offered as well. */ noticed: { ask: string; answers: readonly Answer[]; /** Asked for the right, then the left. */ sides?: boolean };
  /** Movements in the library this helps with. */ moves: readonly string[]; /** One short look-for during a set. Empty when the lesson has none. */ cue?: string;
};
const level: readonly Answer[] = [{ id: 'right', label: 'Right' }, { id: 'left', label: 'Left' }, { id: 'same', label: 'About the same' }];
const shinOverFoot: Mark = { kind: 'bend', at: 'ankle', good: true }, hipSpot: Mark = { kind: 'spot', at: 'hip', good: true };
const squats = ['goblet-squat', 'bodyweight-squat', 'sit-to-stand', 'wall-sit'], hinges = ['dumbbell-hinge', 'hip-hinge', 'single-leg-deadlift'];

type Shown = Omit<Lesson, keyof Words | 'id'>;
const shown: Record<LessonId, Shown> = {
  'effort-or-pain': {
    group: 'Doing it well', main: { show: 'goblet-squat', warm: true }, beats: [{ show: 'goblet-squat', warm: true }, { show: 'calf-raise', warm: true }, { show: 'wall-push-up', warm: true }], tryIt: { show: 'calf-raise', warm: true },
    guess: { ask: 'Is it normal to feel your muscles working?', answers: ['Yes', 'No', 'Not sure'] }, noticed: { ask: 'What did you feel?', answers: [{ id: 'work', label: 'Muscles working' }, { id: 'little', label: 'Not much' }] }, moves: [],
  },
  ankles: {
    group: 'Ankles', main: { show: 'ankle-wall', marks: [shinOverFoot] },
    beats: [{ show: 'ankle-squat', marks: [shinOverFoot] }, { show: 'ankle-squat-tight', marks: [{ kind: 'spot', at: 'heel', word: 'Heel lifts' }], near: { at: 'ankle', by: 1.7 } }, { show: 'ankle-squat-wide', face: -50 }],
    tryIt: { show: 'ankle-wall', marks: [{ kind: 'spot', at: 'heel', good: true, word: 'Heel stays down' }] },
    pair: { ask: 'Where do the heels go?', a: { show: 'ankle-squat', word: 'Heels down', marks: [{ kind: 'spot', at: 'heel', good: true }] }, b: { show: 'ankle-squat-tight', word: 'Heels lift', marks: [{ kind: 'spot', at: 'heel' }] } },
    pull: { show: 'ankle-wall', at: 'knee', word: 'Slide the knee toward the wall', low: 'The shin stands up', mid: 'The shin tips over the foot', high: 'The knee is at the wall', marks: [shinOverFoot] },
    guess: { ask: 'Heel down, could your knee touch a wall a few finger-widths away?', answers: ['Yes', 'No', 'Not sure'] },
    noticed: { ask: 'How close did your knee get?', sides: true, answers: [{ id: 'touch', label: 'It touched', step: 0 }, { id: 'close', label: 'Close', step: 1 }, { id: 'far', label: 'Not close', step: 1 }] }, moves: [...squats, 'calf-raise', 'step-up', 'split-squat'], cue: 'Heels stay down',
  },
  hips: {
    group: 'Hips', main: { show: 'hip-turn', marks: [hipSpot] }, beats: [{ show: 'hip-bend', marks: [hipSpot] }, { show: 'one-leg', marks: [hipSpot] }, { show: 'hip-turn', marks: [hipSpot] }], tryIt: { show: 'hip-turn', marks: [hipSpot] },
    pair: { ask: 'Two things the same joint does', a: { show: 'hip-bend', word: 'It bends', marks: [hipSpot] }, b: { show: 'hip-turn', word: 'It turns', marks: [hipSpot] } },
    pull: { show: 'hip-turn', at: 'ankle', word: 'Swing the foot out', low: 'The foot hangs straight', mid: 'The thigh bone turns', high: 'The hip has turned all it will', marks: [hipSpot] },
    guess: { ask: 'Sitting, when your foot swings out, which joint turns?', answers: ['Hip', 'Knee', 'Ankle'] },
    noticed: { ask: 'Which side turned more easily?', answers: level }, moves: [...hinges, 'glute-bridge', 'side-leg-lift', 'bodyweight-squat'], cue: 'Hips go back first',
  },
  'good-form': {
    group: 'Doing it well', main: { show: 'squat-half' }, beats: [{ show: 'squat-half' }, { show: 'squat-side' }, { show: 'squat-front' }], tryIt: { show: 'squat-chair' },
    pair: { ask: 'Same movement, two amounts', a: { show: 'squat-half', word: 'Smaller' }, b: { show: 'squat-side', word: 'Deeper' } }, guess: { ask: 'Does good form look the same on everyone?', answers: ['Yes', 'No', 'Not sure'] },
    noticed: { ask: 'Could you slow it down and stop where you chose?', answers: [{ id: 'yes', label: 'Yes' }, { id: 'most', label: 'Most of the time' }, { id: 'no', label: 'Not yet' }] }, moves: [],
  },
  squat: {
    group: 'Doing it well', main: { show: 'squat-side', warm: true }, beats: [{ show: 'squat-held' }, { show: 'squat-front', marks: [{ kind: 'line', through: ['knee', 'toe'], good: true, side: 'right' }, { kind: 'line', through: ['knee', 'toe'], good: true, side: 'left' }] }, { show: 'squat-half', marks: [{ kind: 'spot', at: 'heel', good: true, word: 'Heels down' }] }], tryIt: { show: 'squat-held' }, gentler: { show: 'squat-chair' },
    pair: { ask: 'Two good squats', a: { show: 'squat-half', word: 'Smaller' }, b: { show: 'squat-side', word: 'Deeper' } },
    pull: { show: 'squat-side', at: 'pelvis', word: 'Send the hips back and down', low: 'Standing', mid: 'A small squat', high: 'A deeper squat', marks: [{ kind: 'spot', at: 'heel', good: true }] },
    guess: { ask: 'Which goes first, your hips or your knees?', answers: ['Hips', 'Knees', 'Together'] },
    noticed: { ask: 'Did your heels stay down?', answers: [{ id: 'yes', label: 'Yes', step: 2 }, { id: 'little', label: 'They lifted a little', step: 2 }, { id: 'unsure', label: 'Not sure', step: 2 }] }, moves: squats, cue: 'Go only as low as you control',
  },
  sides: {
    group: 'Left and right', main: { show: 'side-foot' }, beats: [{ show: 'side-heels', marks: [{ kind: 'heights', at: 'heel' }] }, { show: 'side-weight' }, { show: 'side-foot' }], tryIt: { show: 'side-foot' },
    pair: { ask: 'The same person on two days', a: { show: 'side-heels', word: 'Monday', marks: [{ kind: 'heights', at: 'heel' }] }, b: { show: 'side-heels-even', word: 'Thursday', marks: [{ kind: 'heights', at: 'heel' }] } },
    pull: { show: 'side-foot', at: 'ankle', word: 'Lift the foot', low: 'Both feet down', mid: 'Weight moves to the other side', high: 'One foot holds you' },
    guess: { ask: 'How common is a small difference between left and right?', answers: ['Common', 'Rare', 'Not sure'] }, noticed: { ask: 'Which side felt steadier?', answers: level }, moves: ['split-squat', 'reverse-lunge', 'supported-row', 'single-leg-calf-raise', 'suitcase-carry'], cue: 'Same work on both sides',
  },
  'sides-time': {
    group: 'Left and right', main: { show: 'side-weight' }, beats: [{ show: 'side-foot' }, { show: 'side-shift' }, { show: 'side-heels', marks: [{ kind: 'heights', at: 'heel' }] }], tryIt: { show: 'side-weight' },
    pair: { ask: 'Standing up, two ways', a: { show: 'side-shift', word: 'More on one leg' }, b: { show: 'side-even', word: 'Even' } }, pull: { show: 'side-weight', at: 'pelvis', word: 'Move the weight over one foot', low: 'In the middle', mid: 'Moving across', high: 'Over one foot' },
    guess: { ask: 'Which would you want to know about?', answers: ['A gap you’ve always had', 'A gap that’s new', 'Both the same'] }, noticed: { ask: 'Which side felt easier?', answers: level }, moves: ['single-leg-sit', 'step-up', 'split-squat', 'supported-row'], cue: 'Same work on both sides',
  },
  hinge: {
    group: 'Doing it well', main: { show: 'hip-bend', marks: [hipSpot] }, beats: [{ show: 'hip-bend', marks: [hipSpot] }, { show: 'dumbbell-hinge' }, { show: 'hip-bend' }], tryIt: { show: 'hip-bend' }, pull: { show: 'hip-bend', at: 'pelvis', word: 'Send the hips back', low: 'Standing', mid: 'The hips go back', high: 'The chest has followed' },
    guess: { ask: 'Picking something up, what bends most?', answers: ['Hips', 'Knees', 'Back'] }, noticed: { ask: 'Where did you feel it?', answers: [{ id: 'legs', label: 'Backs of my legs' }, { id: 'hips', label: 'Hips' }, { id: 'none', label: 'Not much' }] }, moves: hinges, cue: 'Hips go back first',
  },
  lineup: {
    group: 'Line-up', main: { show: 'line-tall', marks: [{ kind: 'line', through: ['head', 'shoulder', 'hip', 'ankle'], good: true }] }, beats: [{ show: 'line-tall', marks: [{ kind: 'line', through: ['shoulder', 'hip', 'ankle'], good: true }] }, { show: 'line-side' }, { show: 'line-front', marks: [{ kind: 'line', through: ['hip', 'knee', 'toe'], good: true }] }], tryIt: { show: 'line-held' },
    pair: { ask: 'From two sides', a: { show: 'line-front', word: 'Front' }, b: { show: 'line-side', word: 'Side' } }, pull: { show: 'line-tall', at: 'head', word: 'Draw the head up', low: 'Standing easily', mid: 'A little taller', high: 'Tall' },
    guess: { ask: 'Is there one right way to stand?', answers: ['Yes', 'No', 'Not sure'] }, noticed: { ask: 'How much could you change it?', answers: [{ id: 'lot', label: 'A lot' }, { id: 'little', label: 'A little' }, { id: 'none', label: 'Not much' }] }, moves: ['overhead-press', 'goblet-squat'], cue: 'Knees point where your toes point',
  },
  balance: { group: 'Balance', main: { show: 'one-leg' }, beats: [{ show: 'one-leg' }, { show: 'side-weight' }, { show: 'side-foot' }], tryIt: { show: 'one-leg' }, guess: { ask: 'Could you stand on one leg for ten seconds?', answers: ['Yes', 'No', 'Not sure'] }, noticed: { ask: 'Which side felt steadier?', answers: level }, moves: ['single-leg-calf-raise', 'standing-march', 'split-squat', 'single-leg-deadlift'], cue: 'Eyes on one spot' },
  shoulders: { group: 'Shoulders', main: { show: 'arms-up' }, beats: [{ show: 'arms-up' }, { show: 'arms-up-left' }, { show: 'overhead-press' }], tryIt: { show: 'arms-up' }, guess: { ask: 'Could both thumbs reach a wall behind you?', answers: ['Yes', 'No', 'Not sure'] }, noticed: { ask: 'How far did your arms go?', sides: true, answers: [{ id: 'all', label: 'To the wall' }, { id: 'close', label: 'Close' }, { id: 'far', label: 'Not close' }] }, moves: ['overhead-press', 'side-raise'], cue: 'Stop where it stays easy' },
  pushup: { group: 'Doing it well', main: { show: 'incline-push-up', warm: true }, beats: [{ show: 'wall-push-up' }, { show: 'incline-push-up' }, { show: 'push-up' }], tryIt: { show: 'incline-push-up' }, gentler: { show: 'wall-push-up' }, guess: { ask: 'Is a push-up at a counter a real push-up?', answers: ['Yes', 'No', 'Not sure'] }, noticed: { ask: 'Could you keep one straight line?', answers: [{ id: 'yes', label: 'Yes' }, { id: 'most', label: 'Most of the time' }, { id: 'no', label: 'Not yet' }] }, moves: ['incline-push-up', 'wall-push-up', 'knee-push-up', 'push-up'], cue: 'One line from head to heels' },
  'side-hold': { group: 'Doing it well', main: { show: 'side-hold' }, beats: [{ show: 'side-hold' }, { show: 'side-hold' }, { show: 'side-hold' }], tryIt: { show: 'side-hold' }, guess: { ask: 'Which muscles hold you up on your side?', answers: ['Waist', 'Arms', 'Legs'] }, noticed: { ask: 'Which side felt easier?', answers: level }, moves: ['suitcase-carry', 'forearm-plank', 'side-leg-lift'] },
};
export const lessons = (Object.keys(words) as LessonId[]).map((id): Lesson => ({ ...words[id], ...shown[id], id })).sort((a, b) => a.order - b.order);
export const lessonOf = (id: string | undefined): Lesson => lessons.find((x) => x.id === id) ?? lessons.find((x) => x.id === 'ankles')!;
export const groups = [...new Set(lessons.map((x) => x.group))];
/** The lessons that go with one movement, most useful first. */
export const lessonsFor = (move: string) => lessons.filter((x) => x.moves.includes(move)).sort((a, b) => a.moves.indexOf(move) - b.moves.indexOf(move));
/** What someone noticed, in words. */
export const sayAnswer = (l: Lesson, id: string) => l.noticed.answers.find((a) => a.id === id)?.label ?? (id === 'hurt' ? 'It hurt' : id === 'skip' ? 'Not tried yet' : id);
export type { LessonId };
