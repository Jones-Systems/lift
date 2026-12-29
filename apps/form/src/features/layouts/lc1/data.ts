// Invented people and numbers for the ten Community versions. Nobody here is real, and nothing leaves the page.
export type PersonId = 'ruth' | 'daniel' | 'mei' | 'you';
export type NearId = PersonId | 'tom' | 'ana' | 'ken' | 'pia';
export type Joint = 'Knees' | 'Hip' | 'Shoulder' | 'Back';
export type Near = { id: NearId; name: string; age: number; years: number; days: number; joint: Joint; place: 'Home' | 'Gym' };

export const NEAR: readonly Near[] = [
  { id: 'you', name: 'You', age: 61, years: 2, days: 3, joint: 'Knees', place: 'Home' },
  { id: 'ruth', name: 'Ruth', age: 65, years: 4, days: 3, joint: 'Knees', place: 'Home' },
  { id: 'daniel', name: 'Daniel', age: 58, years: 9, days: 3, joint: 'Knees', place: 'Gym' },
  { id: 'mei', name: 'Mei', age: 63, years: 1, days: 2, joint: 'Hip', place: 'Home' },
  { id: 'tom', name: 'Tom', age: 69, years: 6, days: 2, joint: 'Back', place: 'Home' },
  { id: 'ana', name: 'Ana', age: 56, years: 5, days: 4, joint: 'Shoulder', place: 'Gym' },
  { id: 'ken', name: 'Ken', age: 72, years: 8, days: 3, joint: 'Knees', place: 'Home' },
  { id: 'pia', name: 'Pia', age: 68, years: 2, days: 3, joint: 'Knees', place: 'Home' },
];
export const near = (id: NearId): Near => NEAR.find((p) => p.id === id) ?? NEAR[0];
export const nameOf = (id: NearId) => near(id).name;

/** What two people share, as plain facts about training. Nothing about how anyone looks. */
export function inCommon(id: NearId): string[] {
  const a = near('you'), b = near(id), out: string[] = [];
  if (a.joint === b.joint) out.push(b.joint);
  if (a.days === b.days) out.push(`${b.days} days a week`);
  if (a.place === b.place) out.push(b.place === 'Home' ? 'trains at home' : 'trains at a gym');
  if (Math.abs(a.age - b.age) <= 5) out.push('within 5 years');
  return out;
}

export const GROUP = { name: 'Steady knees', ages: '55 to 70', people: ['ruth', 'daniel', 'mei', 'you'] as const };
export const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as const;
export const TODAY = 3;
export type Session = { day: number; name: string; min: number; sets: number };
export const WEEK: Record<PersonId, { done: readonly Session[]; planned: readonly number[] }> = {
  ruth: { done: [{ day: 0, name: 'Lower body', min: 28, sets: 9 }, { day: 2, name: 'Upper body', min: 24, sets: 8 }], planned: [5] },
  daniel: { done: [{ day: 1, name: 'Full body', min: 41, sets: 14 }], planned: [3, 6] },
  mei: { done: [{ day: 0, name: 'Full body', min: 20, sets: 6 }], planned: [5] },
  you: { done: [{ day: 1, name: 'Full body', min: 32, sets: 11 }], planned: [3, 5] },
};
export const weekTotal = (ids: readonly PersonId[]) => ids.reduce((n, id) => ({ done: n.done + WEEK[id].done.length, all: n.all + WEEK[id].done.length + WEEK[id].planned.length }), { done: 0, all: 0 });

/** Something a member kept doing, with the numbers they wrote down. */
export type Step = { week: number; reps: number; depth: string; hold: string; /** How far into the movement the figure stands. */ at: number; note: string };
export type Story = { by: PersonId; title: string; move: 'reverse-lunge' | 'calf-raise'; name: string; line: string; swapFrom: string; steps: readonly Step[] };
export const STORIES: Record<'ruth' | 'daniel', Story> = {
  ruth: {
    by: 'ruth', title: 'Step back instead', move: 'reverse-lunge', name: 'Reverse lunge', swapFrom: 'Forward lunge',
    line: 'Forward lunges bothered my knees. Stepping back is the version I kept.',
    steps: [
      { week: 1, reps: 5, depth: 'A third', hold: 'Wall', at: 0.27, note: 'Short step, one hand on the wall.' },
      { week: 3, reps: 6, depth: 'Half', hold: 'Fingertips', at: 0.36, note: 'Same step, a little lower.' },
      { week: 5, reps: 8, depth: 'Two thirds', hold: 'None', at: 0.44, note: 'Let go of the wall.' },
      { week: 8, reps: 10, depth: 'Full', hold: 'None', at: 0.56, note: 'Still bodyweight. I stayed here.' },
    ],
  },
  daniel: {
    by: 'daniel', title: 'Slow calf raises first', move: 'calf-raise', name: 'Calf raise', swapFrom: 'March on the spot',
    line: 'I do these before squats. It is the warm-up I actually keep up.',
    steps: [
      { week: 1, reps: 8, depth: 'Half', hold: 'Wall', at: 0.2, note: 'Both hands on the wall.' },
      { week: 2, reps: 10, depth: 'Two thirds', hold: 'Wall', at: 0.27, note: 'One second at the top.' },
      { week: 4, reps: 12, depth: 'Full', hold: 'Fingertips', at: 0.4, note: 'Two seconds at the top.' },
      { week: 6, reps: 15, depth: 'Full', hold: 'None', at: 0.42, note: 'Three seconds at the top.' },
    ],
  },
};
export type StoryId = keyof typeof STORIES;

/** A question whose answers are numbers, so they can stand next to each other. */
export type Measure = { id: 'seat' | 'warm'; ask: string; by: PersonId; short: string; unit: string; min: number; max: number; step: number; low: string; high: string; start: number; answers: readonly { by: PersonId; value: number; load: string; text: string }[] };
export const MEASURES: readonly Measure[] = [
  { id: 'seat', ask: 'How high is your squat seat?', by: 'you', short: 'Seat height', unit: 'cm', min: 36, max: 54, step: 2, low: 'Lower seat', high: 'Higher seat', start: 46,
    answers: [
      { by: 'daniel', value: 50, load: '24 kg', text: 'A box in the gym. I take one plate away when it feels easy.' },
      { by: 'ruth', value: 44, load: 'Bodyweight', text: 'A dining chair. I touch it and stand, I don’t sit.' },
      { by: 'mei', value: 40, load: 'Bodyweight', text: 'My sofa, slowly. Three seconds on the way down.' },
    ] },
  { id: 'warm', ask: 'How long is your warm-up?', by: 'mei', short: 'Warm-up', unit: 'min', min: 2, max: 14, step: 1, low: 'Shorter', high: 'Longer', start: 6,
    answers: [
      { by: 'daniel', value: 12, load: 'Bike', text: 'Easy bike, then calf raises.' },
      { by: 'ruth', value: 8, load: 'Walk', text: 'Once round the block does it.' },
      { by: 'mei', value: 5, load: 'Bodyweight', text: 'Two easy sets of my first movement.' },
    ] },
];
export const OPEN_QUESTION = { by: 'mei' as PersonId, text: 'My hip is stiff on Thursdays. Do you train anyway?', starts: ['I shorten it to 15 minutes', 'I swap lunges for bridges', 'I move it to the next day'] };
export const NOTES = ['Good steady week', 'That helped me, thank you', 'See you Saturday'];
export const SLOTS = [
  { id: 'sat9', day: 'Sat', time: '9:00', free: ['ruth', 'mei'] as PersonId[] },
  { id: 'sat16', day: 'Sat', time: '16:00', free: ['daniel', 'mei'] as PersonId[] },
  { id: 'sun10', day: 'Sun', time: '10:00', free: ['ruth'] as PersonId[] },
];
export const slotText = (id: string) => { const s = SLOTS.find((x) => x.id === id); return s ? `${s.day} ${s.time}` : ''; };
export type FigureMove = 'reverse-lunge' | 'calf-raise' | 'push-up';
export type SharedMove = { move: FigureMove; name: string; short: string; reps: number; cue: string; at: number; view: readonly [number, number, number] };
export const TOGETHER: { name: string; min: number; moves: readonly SharedMove[] } = { name: 'The same three movements', min: 20, moves: [
  { move: 'reverse-lunge', name: 'Reverse lunge', short: 'Lunge', reps: 6, cue: 'Step back, front foot flat', at: 0.5, view: [1.05, 0.12, 1] },
  { move: 'push-up', name: 'Push-up', short: 'Push-up', reps: 6, cue: 'Head to heels in one line', at: 0.42, view: [0.86, 0.2, 1.06] },
  { move: 'calf-raise', name: 'Calf raise', short: 'Calves', reps: 10, cue: 'Pause at the top', at: 0.42, view: [0.9, 0.12, 1] },
] };
export const REASONS = ['Unkind or pushy', 'Comments on my body', 'Unsafe advice', 'Selling something', 'Something else'];
export const AUDIENCES = { one: 'One person', group: 'My group', alike: 'People like me' } as const;
export type Audience = keyof typeof AUDIENCES;
export const audienceNote: Record<Audience, string> = { one: 'Only the person you pick', group: '3 people in Steady knees', alike: 'Matched by age, joint and days' };

export const VERSIONS: readonly { title: string; line: string }[] = [
  { title: '1. The same session, together', line: 'Names stand under the movement each person is on; your sets and log stay below.' },
  { title: '2. The week as a grid', line: 'People down, days across; a day opens under its own row.' },
  { title: '3. Now in the middle', line: 'Earlier days above, today in a wide band where you speak, plans below.' },
  { title: '4. Answers on a ruler', line: 'Answers stand at their real value on an upright scale; you place yours.' },
  { title: '5. Map of people like you', line: 'Age across, years of training up; one panel follows your tap.' },
  { title: '6. What worked, week by week', line: 'The figure on top, weeks along the bottom, then try it in your plan.' },
  { title: '7. Three things, then done', line: 'One short item at a time, all controls under the thumb, with an end.' },
  { title: '8. The week in steel', line: 'The grid as flowing lanes on a steel field; the tone fills the screen only when you join.' },
  { title: '9. What worked, in the studio', line: 'A full-height figure in white light, one very large number.' },
  { title: '10. Answers as levels', line: 'The ruler as stacked tones that fill the screen, one level per answer.' },
];
