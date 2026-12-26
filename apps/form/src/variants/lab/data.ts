// The app underneath Quiet Editorial (T1) and Performance Lab (T2): movements, workouts, the calendar, the group and the
// coach's canned words. Fictional local demo data only (Alex, the week of Oct 5). No account, network or live coach.
// Nothing here is a visual value; each design owns its own look.
import type { FigureMovement } from '../../features/shared/figure/clip';

export type MoveId =
  | 'squat' | 'press' | 'row' | 'hinge' | 'calf' | 'split' | 'bridge' | 'wallpush' | 'pushup' | 'overhead' | 'curl' | 'deadbug' | 'plank';
export type Area = 'Legs' | 'Push' | 'Pull' | 'Core';
export const AREAS: readonly Area[] = ['Legs', 'Push', 'Pull', 'Core'];

export type Movement = {
  id: MoveId;
  name: string;
  /** A short name for tight places such as the exercise marks. Never less than a real word. */
  short: string;
  /** The authored clip that genuinely shows this movement. Every movement offered in the app has one. */
  clip: FigureMovement;
  area: Area;
  /** The one cue that stays on screen while a set is logged. */
  cue: string;
  /** The full how-to, in the order a person does it. */
  steps: readonly [string, string, string];
  /** One friendly line on what it helps with. */
  why: string;
  /** Weight in each hand (counted twice in total weight). */
  each: boolean;
  /** Counted in seconds instead of reps. */
  timed?: boolean;
  /** Kilograms a dumbbell step changes. */
  swaps: readonly MoveId[];
  /** The easier one the coach may offer. Left out when nothing here is clearly easier. */
  gentler?: MoveId;
  /** What a swapped-in or added set starts from. */
  start: SetSpec;
};
/** `kg: 0` means bodyweight, and is always said in words. */
export type SetSpec = { reps: number; kg: number };

export const MOVEMENTS: Readonly<Record<MoveId, Movement>> = {
  squat: { id: 'squat', name: 'Goblet squat', short: 'Squat', clip: 'squat', area: 'Legs', cue: 'Sit between your feet.',
    steps: ['Hold the weight close to your chest.', 'Sit down between your feet, chest tall.', 'Press the floor away to stand.'],
    why: 'Makes stairs and low chairs easier.', each: false, swaps: ['split', 'bridge', 'calf'], gentler: 'bridge', start: { reps: 10, kg: 12 } },
  press: { id: 'press', name: 'Dumbbell floor press', short: 'Floor press', clip: 'press', area: 'Push', cue: 'Lower slowly, press smoothly.',
    steps: ['Lie down with your knees bent.', 'Lower until your upper arms rest on the floor.', 'Press up until your arms are long.'],
    why: 'Builds the push you use for doors and bags.', each: true, swaps: ['wallpush', 'pushup', 'overhead'], gentler: 'wallpush', start: { reps: 10, kg: 8 } },
  row: { id: 'row', name: 'One-arm dumbbell row', short: 'Row', clip: 'row', area: 'Pull', cue: 'Pull toward your hip.',
    steps: ['Lean on your support, back long.', 'Pull the weight toward your hip.', 'Lower it slowly, all the way.'],
    why: 'A stronger back for carrying and posture.', each: false, swaps: ['curl', 'hinge'], gentler: 'curl', start: { reps: 12, kg: 10 } },
  hinge: { id: 'hinge', name: 'Dumbbell Romanian deadlift', short: 'Deadlift', clip: 'hinge', area: 'Legs', cue: 'Send your hips back.',
    steps: ['Stand tall with soft knees.', 'Send your hips back, weights near your legs.', 'Stand up by squeezing your hips forward.'],
    why: 'Teaches a safe way to pick things up.', each: true, swaps: ['bridge', 'squat'], gentler: 'bridge', start: { reps: 10, kg: 14 } },
  calf: { id: 'calf', name: 'Standing calf raise', short: 'Calf raise', clip: 'calf', area: 'Legs', cue: 'Rise, pause, lower.',
    steps: ['Stand near a wall if you like.', 'Rise onto your toes and pause.', 'Lower slowly until your heels touch.'],
    why: 'Steadier ankles for walking and balance.', each: false, swaps: ['bridge', 'split'], start: { reps: 12, kg: 0 } },
  split: { id: 'split', name: 'Split squat', short: 'Split squat', clip: 'split', area: 'Legs', cue: 'Drop straight down.',
    steps: ['Take one long step and stay there.', 'Bend both knees, straight down.', 'Press through your front foot to rise.'],
    why: 'One leg at a time, for balance.', each: false, swaps: ['squat', 'bridge'], gentler: 'bridge', start: { reps: 8, kg: 0 } },
  bridge: { id: 'bridge', name: 'Glute bridge', short: 'Bridge', clip: 'bridge', area: 'Legs', cue: 'Lift your hips, then pause.',
    steps: ['Lie down with your feet flat.', 'Lift your hips until your body is one line.', 'Pause, then lower gently.'],
    why: 'Strong hips, kind to your knees.', each: false, swaps: ['hinge', 'squat'], start: { reps: 12, kg: 0 } },
  wallpush: { id: 'wallpush', name: 'Wall push-up', short: 'Wall push', clip: 'wallpush', area: 'Push', cue: 'Bring your chest to the wall.',
    steps: ['Hands on the wall at chest height.', 'Bend your elbows, body in one line.', 'Push the wall away.'],
    why: 'Chest and arms, anywhere there is a wall.', each: false, swaps: ['pushup', 'press'], start: { reps: 12, kg: 0 } },
  pushup: { id: 'pushup', name: 'Push-up', short: 'Push-up', clip: 'push', area: 'Push', cue: 'Keep one long line.',
    steps: ['Hands under your shoulders.', 'Lower as one long line.', 'Push the floor away.'],
    why: 'A whole-body push with no equipment.', each: false, swaps: ['wallpush', 'press'], gentler: 'wallpush', start: { reps: 8, kg: 0 } },
  overhead: { id: 'overhead', name: 'Dumbbell overhead press', short: 'Overhead', clip: 'overhead', area: 'Push', cue: 'Reach for the ceiling.',
    steps: ['Weights at your shoulders.', 'Press up without leaning back.', 'Lower to your shoulders slowly.'],
    why: 'For high shelves and overhead lockers.', each: true, swaps: ['press', 'wallpush'], gentler: 'wallpush', start: { reps: 8, kg: 5 } },
  curl: { id: 'curl', name: 'Dumbbell biceps curl', short: 'Curl', clip: 'curl', area: 'Pull', cue: 'Elbows stay by your sides.',
    steps: ['Stand tall, arms long.', 'Curl up without swinging.', 'Lower slowly.'],
    why: 'For carrying shopping and lifting bags.', each: true, swaps: ['row'], start: { reps: 10, kg: 6 } },
  deadbug: { id: 'deadbug', name: 'Dead bug', short: 'Dead bug', clip: 'deadbug', area: 'Core', cue: 'Keep your back heavy.',
    steps: ['Lie down, arms and knees up.', 'Reach one arm and the other leg away.', 'Come back and change sides.'],
    why: 'A calm way to a stronger middle.', each: false, swaps: ['plank', 'bridge'], gentler: 'bridge', start: { reps: 8, kg: 0 } },
  plank: { id: 'plank', name: 'Forearm plank', short: 'Plank', clip: 'plank', area: 'Core', cue: 'Breathe and stay long.',
    steps: ['Elbows under your shoulders.', 'Make one long line, head to heels.', 'Keep breathing until time is up.'],
    why: 'Steady strength through your middle.', each: false, timed: true, swaps: ['deadbug', 'bridge'], gentler: 'deadbug', start: { reps: 20, kg: 0 } },
};
export const MOVE_IDS = Object.keys(MOVEMENTS) as MoveId[];
export const movement = (id: MoveId): Movement => MOVEMENTS[id];

export type PlanItem = { key: string; move: MoveId; sets: SetSpec[] };
export type Workout = { id: string; title: string; note: string; items: PlanItem[] };

const s = (reps: number, kg: number): SetSpec => ({ reps, kg });
const item = (move: MoveId, ...sets: SetSpec[]): PlanItem => ({ key: move, move, sets });

export const FULL_BODY: Workout = {
  id: 'full', title: 'Full-body strength', note: 'A little of everything, head to heels.',
  items: [
    item('squat', s(10, 12), s(10, 12), s(8, 14)),
    item('press', s(10, 8), s(10, 8), s(8, 10)),
    item('row', s(12, 10), s(12, 10), s(10, 12)),
    item('hinge', s(10, 14)),
    item('calf', s(12, 0)),
  ],
};
const LEGS: Workout = {
  id: 'legs', title: 'Legs and balance', note: 'Steady feet and strong hips.',
  items: [item('split', s(8, 0), s(8, 0), s(8, 4)), item('bridge', s(12, 0), s(12, 0)), item('hinge', s(10, 14), s(10, 14)), item('calf', s(12, 0), s(12, 0))],
};
const UPPER: Workout = {
  id: 'upper', title: 'Easy upper body', note: 'Push, pull and reach.',
  items: [item('wallpush', s(12, 0), s(12, 0)), item('row', s(12, 10), s(12, 10), s(10, 12)), item('overhead', s(8, 5), s(8, 5)), item('curl', s(10, 6), s(10, 6))],
};
const CALM: Workout = {
  id: 'calm', title: 'Calm core', note: 'Slow, low and close to the floor.',
  items: [item('deadbug', s(8, 0), s(8, 0)), item('bridge', s(12, 0), s(12, 0)), item('plank', s(20, 0), s(20, 0))],
};

export const TODAY = { id: 'wed', short: 'Wed', long: 'Wednesday, October 7', compact: 'Wed, Oct 7' } as const;
export type DayId = 'mon' | 'tue' | 'wed' | 'thu' | 'fri' | 'sat' | 'sun';
export type DayKind = 'done' | 'today' | 'planned' | 'rest';
export type Day = { id: DayId; short: string; date: number; long: string; kind: DayKind; workout: Workout | null; line: string };
export const WEEK: readonly Day[] = [
  { id: 'mon', short: 'Mon', date: 5, long: 'Monday', kind: 'done', workout: FULL_BODY, line: 'Done, 31 minutes' },
  { id: 'tue', short: 'Tue', date: 6, long: 'Tuesday', kind: 'rest', workout: null, line: 'Rest day' },
  { id: 'wed', short: 'Wed', date: 7, long: 'Wednesday', kind: 'today', workout: FULL_BODY, line: 'Today' },
  { id: 'thu', short: 'Thu', date: 8, long: 'Thursday', kind: 'rest', workout: null, line: 'Rest day' },
  { id: 'fri', short: 'Fri', date: 9, long: 'Friday', kind: 'planned', workout: LEGS, line: 'Coming up' },
  { id: 'sat', short: 'Sat', date: 10, long: 'Saturday', kind: 'rest', workout: null, line: 'Rest day' },
  { id: 'sun', short: 'Sun', date: 11, long: 'Sunday', kind: 'rest', workout: null, line: 'Rest day' },
];
/** What comes after today, soonest first. */
export const UPCOMING: readonly { id: string; when: string; workout: Workout }[] = [
  { id: 'u1', when: 'Friday, Oct 9', workout: LEGS },
  { id: 'u2', when: 'Monday, Oct 12', workout: UPPER },
  { id: 'u3', when: 'Wednesday, Oct 14', workout: CALM },
];

/** A two-minute movement for a kettle-boil. It counts toward minutes, not toward weight. */
export const SNACKS: readonly { id: string; move: MoveId; minutes: number; line: string }[] = [
  { id: 'n1', move: 'wallpush', minutes: 2, line: 'While the kettle boils' },
  { id: 'n2', move: 'calf', minutes: 2, line: 'While you brush your teeth' },
  { id: 'n3', move: 'bridge', minutes: 3, line: 'Before you get out of bed' },
];

export type Member = { id: string; name: string; done: number; goal: number; you?: boolean; line: string };
/** Invented people. `line` is what they did last, in plain words. */
export const GROUP: { name: string; goal: number; members: readonly Member[] } = {
  name: 'Morning Movers', goal: 12,
  members: [
    { id: 'you', name: 'You', done: 1, goal: 3, you: true, line: 'Full-body on Monday' },
    { id: 'g1', name: 'Rosa', done: 2, goal: 3, line: 'Finished a workout today' },
    { id: 'g2', name: 'Theo', done: 1, goal: 2, line: 'Long walk yesterday' },
    { id: 'g3', name: 'June', done: 3, goal: 3, line: 'Reached this week’s goal' },
  ],
};

/** Something the coach can do for you with one tap. Never done without the tap. */
export type OfferId = 'shorten' | 'lighter' | 'swap' | 'breather' | 'start' | 'stop';
export type Offer = { id: OfferId; label: string };
export type CoachReply = { text: string; offer?: Offer };
export const COACH_HELLO = 'Hi Alex. How is today feeling? Tell me anything, or tap a question.';
export const OPENERS: readonly { id: string; label: string }[] = [
  { id: 'time', label: 'I only have 20 minutes' },
  { id: 'sore', label: 'My knees are sore' },
  { id: 'why', label: 'Why these movements?' },
  { id: 'tired', label: 'I slept badly' },
];
export const PAUSE_OPENERS: readonly { id: string; label: string }[] = [
  { id: 'unwell', label: 'I’m not feeling well' },
  { id: 'notworking', label: 'This isn’t working for me' },
];

const REPLIES: readonly { match: RegExp; reply: CoachReply }[] = [
  { match: /chest (?:pain|hurt|tight|feel)|pain in my chest|dizz|\bfaint|short of breath|out of breath|breathless|(?:can.?t|cannot|hard to|trouble|struggling to) (?:catch my breath|breathe|breathing)/i, reply: { text: 'Please stop and sit down. If you have chest pain, feel faint or can’t catch your breath, get medical help now. The workout can wait.', offer: { id: 'stop', label: 'Stop and save what I did' } } },
  { match: /unwell|not feeling|\bsick\b|\bill\b/i, reply: { text: 'Thank you for saying so. Resting is a good choice, and what you’ve done still counts. We can stop here, or take a two-minute breather first.', offer: { id: 'breather', label: 'Take a two-minute breather' } } },
  { match: /knee|sore|hurt|ache|pain|not working|isn.t working|wrong/i, reply: { text: 'Let’s change it, then. We can swap to something gentler. If a pain is sharp or new, skip it today and check with someone you trust.', offer: { id: 'swap', label: 'Swap for something gentler' } } },
  { match: /20 min|\bshort|\btime\b|busy|quick/i, reply: { text: 'Twenty minutes is plenty. We’d keep the squat, the floor press and the row, and save the rest for another day.', offer: { id: 'shorten', label: 'Use the 20-minute version' } } },
  { match: /tired|slept|sleep|heavy|hard|lighter/i, reply: { text: 'Then today is an easy day. Lighter weights still build strength, and you can always add more next time.', offer: { id: 'lighter', label: 'Make today lighter' } } },
  { match: /why|these|explain/i, reply: { text: 'You get one push, one pull and some leg work, so your whole body has a turn. The calf raise at the end helps your balance.' } },
];
export function replyFor(text: string): CoachReply {
  return REPLIES.find((r) => r.match.test(text))?.reply
    ?? { text: 'I hear you. I’m a sample coach, so my answers are short. I can make today shorter, lighter or gentler.', offer: { id: 'lighter', label: 'Make today lighter' } };
}
export const MESSAGE_LIMIT = 280;
