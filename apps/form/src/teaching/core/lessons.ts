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
export type Answer = { id: string; label: string; /** The step of the lesson that speaks to this answer. */ step?: number };
export type Lesson = Words & {
  id: LessonId; group: 'Ankles' | 'Hips' | 'Left and right' | 'Doing it well' | 'Line-up' | 'Shoulders' | 'Balance';
  main: Beat; /** One for each step, in the same order. */ beats: readonly Beat[]; tryIt: Beat; gentler?: Beat; pair?: Pair; pull?: Pull;
  /** Asked before the lesson, when it starts with your own guess. */ guess: { ask: string; answers: readonly string[] };
  /** Asked after trying it. `hurt` and `skip` are always offered as well. */ noticed: { ask: string; answers: readonly Answer[]; /** Asked for the right, then the left. */ sides?: boolean };
  /** Movements in the library this helps with. */ moves: readonly string[]; /** The stop line can tell someone to skip it, so it comes before the movement is shown. */ stopFirst?: boolean; /** One short look-for during a set. Empty when the lesson has none. */ cue?: string; /** The only movements the cue fits. Without it, the cue fits every one of `moves` and the lesson's own try. */ cueOn?: readonly string[];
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
    guess: { ask: 'Toes a few finger-widths from a wall, heel down: could your knee reach it?', answers: ['Yes', 'No', 'Not sure'] },
    noticed: { ask: 'How close did your knee get?', sides: true, answers: [{ id: 'touch', label: 'It touched', step: 0 }, { id: 'close', label: 'Close' }, { id: 'far', label: 'Not close' }] }, moves: [...squats, 'calf-raise', 'step-up', 'split-squat'], cue: 'Heels stay down', cueOn: squats,
  },
  hips: {
    group: 'Hips', main: { show: 'hip-turn', marks: [hipSpot] }, beats: [{ show: 'hip-bend', marks: [hipSpot] }, { show: 'one-leg', marks: [hipSpot] }, { show: 'hip-turn', marks: [hipSpot] }], tryIt: { show: 'hip-turn', marks: [hipSpot] },
    pair: { ask: 'Two things the same joint does', a: { show: 'hip-bend', word: 'It bends', marks: [hipSpot] }, b: { show: 'hip-turn', word: 'It turns', marks: [hipSpot] } },
    pull: { show: 'hip-turn', at: 'ankle', word: 'Swing the foot out', low: 'The foot hangs straight', mid: 'The thigh bone turns', high: 'The hip has turned further', marks: [hipSpot] },
    guess: { ask: 'Sitting, when your foot swings out, which joint turns?', answers: ['Hip', 'Knee', 'Ankle'] },
    noticed: { ask: 'Which side turned more easily?', answers: level }, moves: [...hinges, 'glute-bridge', 'side-leg-lift', 'bodyweight-squat'], cue: 'Fold at your hips', cueOn: [...hinges, 'bodyweight-squat'],
  },
  'good-form': {
    group: 'Doing it well', main: { show: 'squat-small' }, beats: [{ show: 'squat-small' }, { show: 'squat-half' }, { show: 'squat-small' }, { show: 'squat-front' }], tryIt: { show: 'squat-small' }, gentler: { show: 'squat-chair' },
    pair: { ask: 'Same movement, two depths', a: { show: 'squat-half', word: 'Smaller' }, b: { show: 'squat-side', word: 'Deeper' } }, guess: { ask: 'Does good form look the same on everyone?', answers: ['Yes', 'No', 'Not sure'] },
    noticed: { ask: 'Did the third feel as smooth as the first?', answers: [{ id: 'yes', label: 'Yes', step: 1 }, { id: 'almost', label: 'Almost', step: 2 }, { id: 'no', label: 'Not yet', step: 2 }] }, moves: [], cue: 'Same pace every time',
  },
  squat: {
    group: 'Doing it well', main: { show: 'squat-side' }, beats: [{ show: 'squat-held' }, { show: 'squat-front', marks: [{ kind: 'line', through: ['knee', 'toe'], good: true, side: 'right' }, { kind: 'line', through: ['knee', 'toe'], good: true, side: 'left' }] }, { show: 'squat-half', marks: [{ kind: 'spot', at: 'heel', good: true, word: 'Heels down' }] }], tryIt: { show: 'squat-held' }, gentler: { show: 'squat-chair' },
    pair: { ask: 'Two good squats', a: { show: 'squat-half', word: 'Smaller' }, b: { show: 'squat-side', word: 'Deeper' } },
    pull: { show: 'squat-side', at: 'pelvis', word: 'Send the hips back and down', low: 'Standing', mid: 'A small squat', high: 'A deeper squat', marks: [{ kind: 'spot', at: 'heel', good: true }] },
    guess: { ask: 'How low does a good squat go?', answers: ['As low as possible', 'As low as you can control', 'Not sure'] },
    noticed: { ask: 'Did your heels stay down?', answers: [{ id: 'yes', label: 'Yes', step: 2 }, { id: 'little', label: 'They lifted a little', step: 2 }, { id: 'unsure', label: 'Not sure', step: 2 }] }, moves: squats, cue: 'Only as low as you can control',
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
    group: 'Doing it well', main: { show: 'hip-bend', marks: [hipSpot] }, beats: [{ show: 'hip-bend', marks: [hipSpot] }, { show: 'hip-held' }, { show: 'dumbbell-hinge' }], tryIt: { show: 'hip-held', marks: [hipSpot] }, gentler: { show: 'hip-stand' }, pull: { show: 'hip-bend', at: 'pelvis', word: 'Send the hips back', low: 'Standing', mid: 'The hips go back', high: 'The chest has followed', marks: [hipSpot] },
    guess: { ask: 'In a hinge, where do you fold?', answers: ['Hips', 'Knees', 'Back'] }, noticed: { ask: 'Did your hips go back more than down?', answers: [{ id: 'yes', label: 'Yes', step: 0 }, { id: 'down', label: 'More down', step: 0 }, { id: 'unsure', label: 'Not sure', step: 1 }] }, moves: hinges, cue: 'Hips back, then stand tall',
  },
  lineup: {
    group: 'Line-up', /* No line on the body: a straight one would look like the goal. */ main: { show: 'line-tall' }, beats: [{ show: 'line-tall' }, { show: 'line-side' }, { show: 'line-front' }], tryIt: { show: 'line-held' },
    pair: { ask: 'From two sides', a: { show: 'line-front', word: 'Front' }, b: { show: 'line-side', word: 'Side' } }, pull: { show: 'line-tall', at: 'head', word: 'Draw the head up', low: 'Standing easily', mid: 'A little taller', high: 'Tall' },
    guess: { ask: 'Is there one right way to stand?', answers: ['Yes', 'No', 'Not sure'] }, noticed: { ask: 'How much could you change it?', answers: [{ id: 'lot', label: 'A lot' }, { id: 'little', label: 'A little' }, { id: 'none', label: 'Not much' }] }, moves: ['overhead-press', 'goblet-squat'], cue: 'Steady from start to finish', cueOn: ['overhead-press', 'goblet-squat'],
  },
  balance: {
    group: 'Balance', main: { show: 'side-foot' }, beats: [{ show: 'side-weight' }, { show: 'side-weight' }, { show: 'side-foot', marks: [{ kind: 'spot', at: 'ankle', good: true }] }, { show: 'one-leg' }], tryIt: { show: 'side-foot' }, gentler: { show: 'side-weight' }, pull: { show: 'side-foot', at: 'ankle', word: 'Lift the foot', low: 'Both feet down', mid: 'Weight moves to the other side', high: 'One foot holds you' },
    guess: { ask: 'Can balance be practiced?', answers: ['Yes', 'No', 'Not sure'] }, noticed: { ask: 'Could you feel your ankle making small movements?', answers: [{ id: 'yes', label: 'Yes', step: 2 }, { id: 'little', label: 'A little', step: 2 }, { id: 'no', label: 'No', step: 2 }] }, moves: ['single-leg-calf-raise', 'standing-march', 'split-squat', 'single-leg-deadlift'], cue: 'One still spot, support within reach', stopFirst: true,
  },
  shoulders: {
    group: 'Shoulders', main: { show: 'arms-slide' }, beats: [{ show: 'arms-up' }, { show: 'arms-slide' }, { show: 'overhead-press' }], tryIt: { show: 'arms-slide' }, gentler: { show: 'arms-up' },
    guess: { ask: 'When you reach up, what moves?', answers: ['Just my arm', 'Arm and shoulder blade', 'Those and my upper back'] }, noticed: { ask: 'Could you feel your shoulder blades move?', answers: [{ id: 'yes', label: 'Yes', step: 1 }, { id: 'little', label: 'A little', step: 1 }, { id: 'no', label: 'Not yet', step: 1 }] }, moves: ['overhead-press', 'side-raise'], cue: 'Go as high as feels comfortable',
  },
  pushup: {
    group: 'Doing it well', main: { show: 'wall-push-up' }, beats: [{ show: 'wall-push-up' }, { show: 'wall-push-up', marks: [{ kind: 'line', through: ['shoulder', 'hip', 'ankle'], good: true }] }, { show: 'wall-push-up' }, { show: 'incline-push-up' }], tryIt: { show: 'wall-push-up' },
    pair: { ask: 'The same push, two heights', a: { show: 'wall-push-up', word: 'At a wall' }, b: { show: 'incline-push-up', word: 'At a counter' } }, guess: { ask: 'Which is easier, hands high or hands low?', answers: ['High', 'Low', 'The same'] },
    noticed: { ask: 'Did your head and hips arrive together?', answers: [{ id: 'yes', label: 'Yes', step: 1 }, { id: 'most', label: 'Most of the time', step: 1 }, { id: 'no', label: 'Not yet', step: 1 }] }, moves: ['incline-push-up', 'wall-push-up', 'knee-push-up', 'push-up'], cue: 'Head and hips move together',
  },
  'side-hold': {
    group: 'Doing it well', main: { show: 'side-wall' }, beats: [{ show: 'side-wall' }, { show: 'side-wall' }, { show: 'side-wall', face: -30 }], tryIt: { show: 'side-wall' }, guess: { ask: 'Leaning on one arm, what do you think would tire first?', answers: ['Arm', 'Waist', 'Hip'] },
    noticed: { ask: 'What tired first?', answers: [{ id: 'arm', label: 'Arm', step: 2 }, { id: 'waist', label: 'Waist', step: 1 }, { id: 'hip', label: 'Hip', step: 1 }, { id: 'none', label: 'Nothing' }] }, moves: ['suitcase-carry', 'forearm-plank', 'side-leg-lift'], stopFirst: true,
  },
};
export const lessons = (Object.keys(words) as LessonId[]).map((id): Lesson => ({ ...words[id], ...shown[id], id })).sort((a, b) => a.order - b.order);
export const lessonOf = (id: string | undefined): Lesson => lessons.find((x) => x.id === id) ?? lessons.find((x) => x.id === 'ankles')!;
export const groups = [...new Set(lessons.map((x) => x.group))];
/** What to look for in one movement, or nothing when the cue doesn't fit it. */
export const cueFor = (l: Lesson, move?: string | null): string | undefined => (!l.cueOn || (move && l.cueOn.includes(move)) ? l.cue : undefined);
/** The lessons that go with one movement, most useful first. */
export const lessonsFor = (move: string) => lessons.filter((x) => x.moves.includes(move)).sort((a, b) => a.moves.indexOf(move) - b.moves.indexOf(move));
/** What someone noticed, in words. */
export const sayAnswer = (l: Lesson, id: string) => l.noticed.answers.find((a) => a.id === id)?.label ?? (id === 'hurt' ? 'It hurt' : id === 'skip' ? 'Not tried yet' : id);
export type { LessonId };
