// What the ten takes share: four movements, the steps toward each, and the rules for moving on, going back and coming
// back after a gap. Every person, day and count is invented. The steps, doses and signs of being ready are drafts that a
// physical therapist or an experienced coach has to review before anyone follows them (see NOTES.md).
import type { PoseId } from './person/poses';

export type MoveId = 'floor' | 'squat' | 'push' | 'hang';
export type Step = Readonly<{
  pose: PoseId; name: string; /** A few words for a list. */ short: string; how: string; cue: string;
  /** What one go is: a few careful repeats, or seconds held. */ unit: 'times' | 'seconds'; dose: number;
  /** What the support does, from most help to none. */ help: string; minutes: number;
}>;
export type Movement = Readonly<{
  id: MoveId; name: string; short: string; real: PoseId; /** Reads after "you can". */ can: string; whys: readonly [string, string, string];
  /** What to have around before starting. */ place: readonly string[]; /** The three ways the first check can go, and the step each one starts from. */
  check: Readonly<{ pose: PoseId; ask: string; how: string; answers: readonly (readonly [label: string, step: number])[] }>;
  steps: readonly [Step, Step, Step, Step, Step]; day: string; after: readonly [string, string, string]; review: string;
}>;

const s = (pose: PoseId, name: string, short: string, how: string, cue: string, unit: Step['unit'], dose: number, help: string, minutes = 3): Step => ({ pose, name, short, how, cue, unit, dose, help, minutes });

export const MOVEMENTS: Readonly<Record<MoveId, Movement>> = {
  floor: {
    id: 'floor', name: 'Get up from the floor without hands', short: 'Up from the floor', real: 'floor-stand', can: 'get up from the floor without your hands',
    whys: ['To play on the floor and get up again', 'To feel sure I could get up', 'Because I used to be able to'],
    place: ['A sturdy seat within reach, against a wall', 'A mat or carpet under your knees', 'Your phone in your pocket'],
    check: { pose: 'chair', ask: 'Can you stand up from a dining chair without your hands?', how: 'Chair against a wall. Feet flat, lean forward, stand. Try it three times.', answers: [['Yes, all three', 1], ['Only with a push', 0], ['Not today', 0]] },
    steps: [
      s('chair', 'Stand up from a chair', 'From a chair', 'Lean until your nose is over your toes, then stand.', 'Nose over toes', 'times', 6, 'The chair does part of the way'),
      s('knee-seat', 'Up from one knee, hand on a seat', 'One knee, hand on a seat', 'One foot forward, one knee down. Press the seat lightly and stand.', 'Push the floor away', 'times', 5, 'One hand on a seat'),
      s('knee-free', 'Up from one knee, no hands', 'One knee, no hands', 'The same, with the seat beside you in case you want it.', 'Weight on the front foot', 'times', 5, 'A seat within reach'),
      s('floor-knee', 'From sitting to one knee', 'Sitting to one knee', 'Fold one leg, reach forward, and let your hips roll up over that knee.', 'Reach, then roll', 'times', 4, 'A hand on the floor if you need it', 4),
      s('floor-stand', 'The whole way, slowly', 'The whole way', 'Sit, roll up to one knee, stand. Rest as long as you like in between.', 'One part at a time', 'times', 3, 'Nothing, with the seat still near', 4),
    ],
    day: 'Sit down on the mat, take a breath, and come up without your hands.',
    after: ['Sit on the floor for one phone call a week', 'Once in a warm-up, every other week', 'Leave it. It’s yours'], review: 'Anyone who has fallen lately, has a new knee or hip, or gets dizzy standing up needs a physical therapist’s advice first.',
  },
  squat: {
    id: 'squat', name: 'Sit into a deep squat', short: 'Deep squat', real: 'squat-deep', can: 'sit in a deep squat',
    whys: ['To garden without kneeling', 'To get down to a small child', 'To move the way I used to'],
    place: ['Something solid to hold, such as a kitchen counter', 'Bare feet or flat shoes', 'A seat behind you for the first weeks'],
    check: { pose: 'squat-high', ask: 'Can you lower to a chair without dropping the last bit?', how: 'Chair against a wall. Take three seconds down, touch it, and stand.', answers: [['Yes, all the way', 1], ['I drop at the end', 0], ['Not today', 0]] },
    steps: [
      s('squat-high', 'Squat to a dining chair', 'To a dining chair', 'Three seconds down, touch the seat, stand up again.', 'Knees over toes', 'times', 6, 'A seat at chair height'),
      s('squat-seat', 'Squat to a low stool', 'To a low stool', 'The same, to something lower. Keep your heels down.', 'Heels stay heavy', 'times', 6, 'A lower seat'),
      s('squat-rail', 'All the way down, holding on', 'Down, holding on', 'Hold something solid in front of you and sink as low as feels good.', 'Let your arms take some of it', 'seconds', 20, 'Both hands on a support'),
      s('squat-heels', 'All the way down, heels raised', 'Heels raised', 'Put a thin book under each heel and let go of the support.', 'Chest up, arms out', 'seconds', 15, 'A thin book under each heel'),
      s('squat-deep', 'All the way down, heels flat', 'Heels flat', 'Sink, stay a few breaths, and stand up.', 'Breathe at the bottom', 'seconds', 15, 'Nothing'),
    ],
    day: 'Feet flat, sink all the way, stay for three breaths, and stand up.',
    after: ['Squat to reach the low cabinet', 'Three breaths at the bottom before leg day', 'Leave it. It’s yours'], review: 'Knee or hip replacements, and pain at the front of the hip when it bends, need a professional’s advice first.',
  },
  push: {
    id: 'push', name: 'Do a first full push-up', short: 'First push-up', real: 'push-full', can: 'do a full push-up',
    whys: ['I’ve never done one', 'To push myself up with ease', 'To feel strong in my own weight'],
    place: ['A counter or table that can’t slide', 'Shoes that grip', 'Clear floor around you'],
    check: { pose: 'push-worktop', ask: 'Can you do one push-up against a counter?', how: 'Hands on the edge, body in one line. Lower for three seconds and press back.', answers: [['Yes, five or more', 1], ['One or two', 0], ['Not today', 0]] },
    steps: [
      s('push-worktop', 'Push-up on a counter', 'On a counter', 'Hands on the edge, body in one line, chest to the edge and back.', 'One long line', 'times', 8, 'Counter height'),
      s('push-seat', 'Push-up on a bench', 'On a bench', 'The same with your hands lower. Push the bench against a wall first.', 'Elbows angle back', 'times', 6, 'Bench height'),
      s('push-step', 'Push-up on a low step', 'On a low step', 'Hands on the bottom stair or a low step.', 'Hips stay with you', 'times', 5, 'One step off the floor'),
      s('push-slow', 'Lower slowly to the floor', 'Lower slowly', 'Take four seconds down from the top. Come up on your knees.', 'Slow all the way', 'times', 4, 'Knees on the way up'),
      s('push-full', 'One full push-up', 'From the floor', 'Down in one line, chest near the floor, and press back up.', 'Push the floor away', 'times', 1, 'Nothing'),
    ],
    day: 'Hands under your shoulders. Down in one line, and press back up. Once.',
    after: ['One before each upper body day', 'One whenever you think of it', 'Leave it. It’s yours'], review: 'Shoulder or wrist pain, recent surgery, or being told to avoid straining needs a professional’s advice first.',
  },
  hang: {
    id: 'hang', name: 'Hang from a bar', short: 'Hang from a bar', real: 'hang-free', can: 'hang from a bar',
    whys: ['To reach overhead with ease', 'To do a pull-up one day', 'To trust my grip'],
    place: ['A bar that is bolted in, never a door frame', 'A step under your feet the whole time', 'Clear floor, and someone nearby the first time'],
    check: { pose: 'hang-hold', ask: 'Can you reach up and hold the bar with your feet on a step?', how: 'Both feet flat on the step. Raise your arms slowly, hold the bar, count to ten.', answers: [['Yes, comfortably', 1], ['My arms don’t like it', 0], ['Not today', 0]] },
    steps: [
      s('hang-hold', 'Hold the bar, feet flat', 'Feet flat', 'Stand on the step and hold the bar. Let your shoulders get used to it.', 'Hold, don’t pull', 'seconds', 20, 'Both feet flat on the step'),
      s('hang-knees', 'Bend your knees a little', 'Knees bent', 'Bend your knees until your arms take some of your weight.', 'Arms long', 'seconds', 20, 'Feet still flat'),
      s('hang-toes', 'Only your toes on the step', 'Toes only', 'Lift your heels. Your toes are there to take over any time.', 'Light toes', 'seconds', 15, 'Toes on the step'),
      s('hang-short', 'Feet off for a few seconds', 'Feet off, briefly', 'Lift one foot, then the other. Find the step again before you let go.', 'Step first, then let go', 'seconds', 5, 'The step stays under you'),
      s('hang-free', 'Hang for twenty seconds', 'Twenty seconds', 'The same, for longer. Come down onto the step while you still could go on.', 'Come down early', 'seconds', 20, 'The step stays under you'),
    ],
    day: 'Step up, hold the bar, lift your feet. Come down onto the step.',
    after: ['Ten seconds after each upper body day', 'Whenever you pass a bar you trust', 'Leave it. It’s yours'], review: 'Shoulder injuries, weak bones and high blood pressure that isn’t under control need a professional’s advice first.',
  },
};
export const MOVE_IDS: readonly MoveId[] = ['floor', 'squat', 'push', 'hang'];
/** Said wherever somebody practices. Pain is never something to train through here. */
export const STOP_LINE = 'Pain, dizzy or breathless? Stop';
export const REVIEW = 'Steps and amounts are drafts for a physical therapist or coach to review.';

/* ---------------- the week the takes share ---------------- */

export type PlanDay = Readonly<{ day: string; date: number; what: string | null; minutes: number; legs: boolean; arms: boolean }>;
export const WEEK: readonly PlanDay[] = [
  { day: 'Monday', date: 28, what: 'Legs', minutes: 40, legs: true, arms: false }, { day: 'Tuesday', date: 29, what: null, minutes: 0, legs: false, arms: false },
  { day: 'Wednesday', date: 30, what: 'Upper body', minutes: 40, legs: false, arms: true }, { day: 'Thursday', date: 31, what: null, minutes: 0, legs: false, arms: false },
  { day: 'Friday', date: 1, what: 'Full body', minutes: 45, legs: true, arms: true }, { day: 'Saturday', date: 2, what: null, minutes: 0, legs: false, arms: false }, { day: 'Sunday', date: 3, what: null, minutes: 0, legs: false, arms: false },
];
export const TODAY = 2;
/** Days to put practice on: beside workouts that use other muscles, never two days in a row. The same muscles only if there would be fewer than two. */
export function goodDays(move: MoveId, wanted = 3): number[] {
  const own = (d: PlanDay) => (move === 'floor' || move === 'squat' ? d.legs : d.arms), order = WEEK.map((d, i) => ({ i, rank: own(d) ? 2 : d.what ? 0 : 1 })).sort((a, b) => a.rank - b.rank || a.i - b.i), out: number[] = [];
  for (const { i, rank } of order) if (out.length < (rank === 2 ? Math.min(2, wanted) : wanted) && out.every((o) => Math.abs(o - i) > 1)) out.push(i);
  return out.sort((a, b) => a - b);
}

/* ---------------- the rules ---------------- */

export type Feel = 'easy' | 'right' | 'hard';
export type Practice = Readonly<{ /** Days ago. */ ago: number; step: number; done: number; feel: Feel; /** Any pain ends the day and never counts toward moving on. */ pain?: boolean }>;
/** Two practices in a row at the full amount that did not feel hard. It is a suggestion; the person can always say no. */
export function readyByCount(move: MoveId, step: number, log: readonly Practice[]): boolean {
  const recent = [...log].sort((a, b) => a.ago - b.ago).slice(0, 2), full = MOVEMENTS[move].steps[step].dose;
  return recent.length === 2 && recent.every((p) => p.step === step && p.done >= full && p.feel !== 'hard' && !p.pain);
}
/** After a gap the step stays, for less; after two weeks it offers one step easier to begin with. Nothing is taken away. */
export function comeBack(step: number, daysAway: number): { step: number; share: number; say: string } {
  if (daysAway < 6) return { step, share: 1, say: 'Carry on where you were.' };
  if (daysAway < 14) return { step, share: 0.5, say: 'Same step, half as much today.' };
  return { step: Math.max(0, step - 1), share: 0.5, say: step ? 'Start one step easier today, then see.' : 'Same step, half as much today.' };
}
export const nextStep = (step: number) => Math.min(4, step + 1);
export const easierStep = (step: number) => Math.max(0, step - 1);
export const amount = (st: Step, share = 1): string => { const n = Math.max(1, Math.round(st.dose * share)); return st.unit === 'seconds' ? `${n} seconds` : n === 1 ? 'once' : `${n} times`; };
