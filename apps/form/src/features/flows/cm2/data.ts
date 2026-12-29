// Invented people, messages and numbers for the preview. Nothing here comes from a real group.
export type MoveId = 'back-squat' | 'bench-press' | 'bent-over-row' | 'romanian-deadlift' | 'calf-raise' | 'push-up' | 'overhead-press' | 'reverse-lunge';
export type Move = {
  id: MoveId; name: string; cue: string;
  /** What the person used last time, in pounds. Null means bodyweight. */ last: number | null; lastSets: number; lastReps: number;
  /** Where the camera stands: turn, height, closeness. */ view: readonly [number, number, number]; /** The moment that explains it best in a still. */ still: number;
};
const m = (id: MoveId, name: string, cue: string, last: number | null, lastSets: number, lastReps: number, view: Move['view'], still: number): Move => ({ id, name, cue, last, lastSets, lastReps, view, still });
export const MOVES: Record<MoveId, Move> = {
  'back-squat': m('back-squat', 'Back squat', 'Sit down between your feet.', 65, 3, 8, [0.62, 0.16, 1.02], 0.5),
  'bench-press': m('bench-press', 'Bench press', 'Lower the bar with control.', 55, 3, 8, [2.55, 0.5, 1.06], 0.4),
  'bent-over-row': m('bent-over-row', 'Bent-over row', 'Pull toward your belly.', 45, 3, 10, [2.3, 0.3, 1], 0.45),
  'romanian-deadlift': m('romanian-deadlift', 'Romanian deadlift', 'Send your hips back.', 75, 3, 8, [2.3, 0.18, 1], 0.5),
  'calf-raise': m('calf-raise', 'Calf raise', 'Rise, pause, lower.', null, 2, 12, [2.5, 0.14, 1.04], 0.42),
  'push-up': m('push-up', 'Push-up', 'Keep one long line.', null, 3, 6, [0.86, 0.2, 1.06], 0.5),
  'overhead-press': m('overhead-press', 'Overhead press', 'Ribs down, legs still.', 35, 3, 8, [0.55, 0.12, 1], 0.5),
  'reverse-lunge': m('reverse-lunge', 'Reverse lunge', 'Drop straight down.', null, 2, 8, [1, 0.14, 1.02], 0.52),
};
export const MOVE_LIST = Object.values(MOVES);

export type Item = { move: MoveId; sets: number; reps: number };
export type Exercise = Item & { kind: 'exercise'; tip?: string };
export type Workout = { kind: 'workout'; name: string; minutes: number; items: readonly Item[] };
export type Question = { kind: 'question'; options: readonly string[]; answers: Readonly<Record<string, number>>; about?: Item };
export type Attachment = Exercise | Workout | Question;
export type Reply = { id: string; from: string; when: string; text: string };
export type Message = { id: string; from: string; when: string; day: string; text: string; attach?: Attachment; replies: readonly Reply[]; edited?: boolean };
export type GroupId = 'morning' | 'home' | 'back';
export type Group = { id: GroupId; name: string; count: number; people: readonly string[]; runBy: string; /** The first message the person has not seen. */ newFrom?: string; messages: readonly Message[]; quiet?: string };
export const ME = 'You';

const item = (move: MoveId, sets: number, reps: number): Item => ({ move, sets, reps });
export const GROUPS: readonly Group[] = [
  {
    id: 'morning', name: 'Morning strength', count: 14, people: ['Dana', 'Joan', 'Lin', 'Pat', 'Ruth', 'Sam', 'Walt'], runBy: 'Dana and Walt', newFrom: 'm3',
    messages: [
      { id: 'm1', from: 'Dana', day: 'Yesterday', when: '6:58 PM', text: 'This is what I do when I only have half an hour.', replies: [{ id: 'r1', from: 'Lin', when: '7:20 PM', text: 'Adding this for Friday. Thank you.' }],
        attach: { kind: 'workout', name: 'Half-hour full body', minutes: 30, items: [item('back-squat', 3, 8), item('push-up', 3, 6), item('bent-over-row', 3, 10), item('reverse-lunge', 2, 8)] } },
      { id: 'm2', from: 'Pat', day: 'Yesterday', when: '8:15 PM', text: 'Skip the warm-up. Just put more weight on the bar every single day.', replies: [] },
      { id: 'm3', from: 'Ruth', day: 'Today', when: '7:40 AM', text: 'I started lowering for a slow count of three. Harder than it sounds.',
        replies: [{ id: 'r2', from: 'Sam', when: '7:52 AM', text: 'Same weight as usual?' }, { id: 'r3', from: 'Ruth', when: '7:55 AM', text: 'No, lighter. I took 20 pounds off.' }],
        attach: { kind: 'exercise', move: 'back-squat', sets: 3, reps: 8, tip: 'Lower for a slow count of three.' } },
      { id: 'm4', from: 'Sam', day: 'Today', when: '8:12 AM', text: 'For rows, what do you all use?', replies: [],
        attach: { kind: 'question', about: item('bent-over-row', 3, 10), options: ['Barbell', 'Dumbbells', 'Whatever is free'], answers: { Ruth: 0, Joan: 1, Walt: 1, Lin: 1, Dana: 2 } } },
    ],
  },
  {
    id: 'home', name: 'Dumbbells at home', count: 6, people: ['Joan', 'Lee', 'Marin', 'Walt'], runBy: 'Joan', quiet: 'Wednesday',
    messages: [
      { id: 'h1', from: 'Joan', day: 'Last Wednesday', when: '5:30 PM', text: 'Pressing in the kitchen again. The ceiling is just high enough.', replies: [{ id: 'r4', from: 'Lee', when: '6:02 PM', text: 'Mind the light.' }],
        attach: { kind: 'exercise', move: 'overhead-press', sets: 3, reps: 8, tip: 'Keep your ribs down as you press.' } },
    ],
  },
  { id: 'back', name: 'Getting back into it', count: 3, people: ['Marin', 'Lee'], runBy: 'Marin', messages: [] },
];

export type DayId = 'wed' | 'thu' | 'fri' | 'sat' | 'sun';
export type Day = { id: DayId; name: string; plan: string | null; items: readonly Item[] };
/** The rest of the week in the person's own plan. */
export const WEEK: readonly Day[] = [
  { id: 'wed', name: 'Wednesday', plan: null, items: [] },
  { id: 'thu', name: 'Thursday', plan: 'Lower body', items: [item('romanian-deadlift', 3, 8), item('reverse-lunge', 2, 8), item('calf-raise', 2, 12)] },
  { id: 'fri', name: 'Friday', plan: null, items: [] },
  { id: 'sat', name: 'Saturday', plan: 'Upper body', items: [item('bench-press', 3, 8), item('bent-over-row', 3, 10), item('overhead-press', 3, 8)] },
  { id: 'sun', name: 'Sunday', plan: null, items: [] },
];
/** An exercise joins the next workout that trains the same part. A whole workout goes to the next free day after tomorrow. */
const UPPER: readonly MoveId[] = ['bench-press', 'bent-over-row', 'push-up', 'overhead-press'];
export const suggestDay = (a: Exercise | Workout): DayId => (a.kind === 'workout' ? 'fri' : UPPER.includes(a.move) ? 'sat' : 'thu');

/** Workouts the person can share. */
export const MY_WORKOUTS: readonly (Workout & { from: string })[] = [
  { kind: 'workout', from: 'You did this on Monday', name: 'Monday upper body', minutes: 35, items: [item('bench-press', 3, 8), item('bent-over-row', 3, 10), item('overhead-press', 3, 8)] },
  { kind: 'workout', from: 'In your plan for Thursday', name: 'Lower body', minutes: 40, items: WEEK[1].items },
  { kind: 'workout', from: 'You saved this', name: 'No equipment', minutes: 20, items: [item('push-up', 3, 6), item('reverse-lunge', 2, 8), item('calf-raise', 2, 12)] },
];
export const REASONS = ['Unsafe training advice', 'Unkind or disrespectful', 'Selling something', 'Something else'] as const;
export const setsOf = (i: { sets: number; reps: number }) => `${i.sets} sets of ${i.reps}`;
export const weightOf = (lb: number | null) => (lb === null ? 'bodyweight' : `${lb} lb`);
