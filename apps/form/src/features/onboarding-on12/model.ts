// ON12: the answers, and the pure rules that turn them into twelve weeks and a first session.
// "Plan" rules are form's own choices. Where a published finding sits behind one, the rule names it.
import type { SourceId } from './sources';

export type Goal = 'floor' | 'stairs' | 'carry' | 'steady' | 'family' | 'muscle';
export type Experience = 'new' | 'returning' | 'regular';
export type Day = 0 | 1 | 2 | 3 | 4 | 5 | 6;
export type Minutes = 20 | 30 | 45;
export type Place = 'home' | 'gym' | 'both';
export type Kit = 'dumbbells' | 'bands' | 'bench' | 'barbell';
export type Area = 'neck' | 'shoulder' | 'back' | 'wrist' | 'hip' | 'knee' | 'ankle' | 'balance';
export type Worse = 'no' | 'yes' | 'unsure';
export type AgeBand = '35' | '50' | '65' | '75' | 'skip';
export type Look = 'standard' | 'clear';

export type Answers = Readonly<{
  look: Look;
  goal: Goal | null;
  experience: Experience | null;
  days: readonly Day[];
  minutes: Minutes;
  place: Place | null;
  kit: readonly Kit[];
  areas: readonly Area[];
  /** "Nothing right now" was chosen, or the question was skipped. */ areasDone: 'none' | 'skipped' | null;
  worse: Worse | null;
  /** A heart, metabolic or kidney condition, or symptoms with effort. */ condition: 'no' | 'yes' | 'skipped' | null;
  age: AgeBand | null;
  /** Body weight in kilograms; null when skipped. Used only to suggest first weights. */ bodyKg: number | null;
  unit: 'lb' | 'kg';
  /** Weeks tapped as missed on the path. */ missed: readonly number[];
  /** Movement swapped by hand, by slot. */ swaps: Readonly<Record<string, string>>;
}>;

export const START: Answers = {
  look: 'standard', goal: null, experience: null, days: [0, 3], minutes: 30, place: null, kit: [], areas: [], areasDone: null, worse: null,
  condition: null, age: null, bodyKg: null, unit: 'lb', missed: [], swaps: {},
};

export const DAY_LETTER = ['M', 'T', 'W', 'T', 'F', 'S', 'S'] as const;
export const DAY_NAME = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'] as const;
export const MAX_DAYS = 4;

/** `short` reads inside a sentence, `aim` stands on the path. */
export const GOALS: readonly { id: Goal; title: string; short: string; aim: string }[] = [
  { id: 'floor', title: 'Getting down to the floor and back up', short: 'the floor and back up', aim: 'Toward getting up from the floor' },
  { id: 'stairs', title: 'Stairs and hills without stopping', short: 'stairs and hills', aim: 'Toward easier stairs and hills' },
  { id: 'carry', title: 'Carrying and lifting at home', short: 'carrying and lifting', aim: 'Toward carrying and lifting well' },
  { id: 'steady', title: 'Feeling steady on my feet', short: 'steady on your feet', aim: 'Toward steadier feet' },
  { id: 'family', title: 'Keeping up on long days out', short: 'long days out', aim: 'Toward longer days out' },
  { id: 'muscle', title: 'More muscle', short: 'more muscle', aim: 'Toward more muscle' },
];

/** Why form is for this person, said under the answer they just gave. */
export const GOAL_WHY: Record<Goal, string> = {
  floor: 'Your plan works on this directly: a leg movement and a push in every session, starting from a height that suits you.',
  stairs: 'Stairs are one leg pushing your whole weight. Your plan trains exactly that, first with support, then with load.',
  carry: 'You will learn to lift with your hips first. It is the movement behind shopping bags, luggage and flower pots.',
  steady: 'Balance was one of the things strength training improved in published reviews. Your plan adds calf and single-leg work.',
  family: 'Long days ask for legs and a back that tire later. Your sessions cover the whole body rather than one part.',
  muscle: 'Your plan adds a set before it adds weight, and tracks both, so you can see what your muscles are being asked to do.',
};

/** What someone may notice in ordinary life, for each stretch of the path. Possible, never promised. */
export const GOAL_LIFE: Record<Goal, readonly [string, string, string]> = {
  floor: [
    'Sitting down and standing up is the first thing you practice. Notice how often a day asks for it.',
    'The movement should feel like your own by now. Notice it when you reach a low shelf, or tie a shoe.',
    'A fair test: down to the floor and back up, and whether one hand is enough where it took two.',
  ],
  stairs: [
    'Legs can feel heavy on the stairs the day after a session. At the start that is the work, not a setback.',
    'Notice whether you still reach for the rail out of need, or out of habit.',
    'A fair test: a flight you know well, and how you feel at the top.',
  ],
  carry: [
    'Notice how you pick things up. That is the learning, before any strength.',
    'Bags close to the body, hips first. Notice whether you do it without telling yourself to.',
    'A fair test: the same shopping in from the car, or the same suitcase onto the shelf.',
  ],
  steady: [
    'Standing on one leg may feel worse than you expected. It is a skill, and you are only starting it.',
    'Notice how you put on a shoe: sitting, leaning or standing. Keep a wall within reach.',
    'A fair test: grass, gravel, or a curb in the evening, and how much you think about it.',
  ],
  family: [
    'You may be more tired in the evening after the first sessions, not less.',
    'Notice whether a session has become an ordinary part of the day rather than an event.',
    'A fair test: a long day out, how you feel on the way home, and the morning after.',
  ],
  muscle: [
    'Nothing to see yet. Muscles can feel tight and worked for a day or two.',
    'Notice the log, not the mirror: more repetitions, then another set.',
    'Muscle has been measured after 12 weeks in studies. For you it may show clearly, or barely.',
  ],
};

export const STRETCHES = [
  { id: 'learn', weeks: [1, 2], title: 'Weeks 1 and 2' },
  { id: 'settle', weeks: [3, 7], title: 'Weeks 3 to 7' },
  { id: 'show', weeks: [8, 12], title: 'Weeks 8 to 12' },
] as const;

export const EXPERIENCES: readonly { id: Experience; title: string; why: string }[] = [
  { id: 'new', title: 'It is new to me', why: 'You are not behind. About one in four US adults meets both the aerobic and the strength guidelines. Your first three weeks are for learning the movements.' },
  { id: 'returning', title: 'I have done some, not lately', why: 'After a 10-week break, people in one trial regained strength quickly. That was weeks away, not years, so your first two weeks stay lighter than you remember.' },
  { id: 'regular', title: 'I train most weeks', why: 'One week to find your weights, then the plan starts adding. You will reach the harder sessions sooner.' },
];

export const PLACES: readonly { id: Place; title: string }[] = [{ id: 'home', title: 'At home' }, { id: 'gym', title: 'At a gym' }, { id: 'both', title: 'Both' }];
export const KITS: readonly { id: Kit; title: string }[] = [
  { id: 'dumbbells', title: 'Dumbbells' }, { id: 'bands', title: 'Bands' }, { id: 'bench', title: 'Bench or firm chair' }, { id: 'barbell', title: 'Barbell' },
];
export const AREAS: readonly { id: Area; title: string; noun: string }[] = [
  { id: 'knee', title: 'Knee', noun: 'knee' }, { id: 'hip', title: 'Hip', noun: 'hip' }, { id: 'back', title: 'Back', noun: 'back' },
  { id: 'shoulder', title: 'Shoulder', noun: 'shoulder' }, { id: 'neck', title: 'Neck', noun: 'neck' }, { id: 'wrist', title: 'Elbow or wrist', noun: 'elbow or wrist' },
  { id: 'ankle', title: 'Ankle or foot', noun: 'ankle or foot' }, { id: 'balance', title: 'Balance', noun: 'balance' },
];
export const AGES: readonly { id: Exclude<AgeBand, 'skip'>; title: string; studies: readonly SourceId[] }[] = [
  { id: '35', title: '35–49', studies: ['stand', 'spread', 'once'] },
  { id: '50', title: '50–64', studies: ['older', 'survey', 'spread'] },
  { id: '65', title: '65–74', studies: ['older', 'oldest', 'spread'] },
  { id: '75', title: '75 or over', studies: ['oldest', 'older', 'range'] },
];
export const studiesFor = (age: AgeBand | null): readonly SourceId[] => AGES.find((a) => a.id === age)?.studies ?? ['stand', 'spread', 'habit'];

export function listOf(words: readonly string[]): string {
  return words.length <= 1 ? words.join('') : `${words.slice(0, -1).join(', ')} and ${words[words.length - 1]}`;
}
export const areaWords = (areas: readonly Area[]): string => listOf(AREAS.filter((a) => areas.includes(a.id)).map((a) => a.noun));
export const hasWeights = (a: Answers): boolean => a.place === 'gym' || a.place === 'both' || a.kit.includes('dumbbells') || a.kit.includes('barbell');
/** New, severe or worsening pain, or a condition: a clinician comes before the first session. */
export const needsCheck = (a: Answers): boolean => a.condition === 'yes' || (a.areas.length > 0 && (a.worse === 'yes' || a.worse === 'unsure'));

/* ---------------- twelve weeks ---------------- */

export const WEEKS = 12;
export type WeekKind = 'learn' | 'add' | 'ease' | 'build' | 'missed';
export type Week = Readonly<{
  n: number; kind: WeekKind; sessions: number; minutes: number;
  /** How long the session marks are, 0 to 1: work done in a session. */ size: number;
  /** How heavy they are drawn, 0 to 1: the weight used. */ load: number;
  /** form asks how a careful area felt after each session. */ check: boolean;
}>;

const learnWeeks = (a: Answers): number => (a.experience === 'new' ? 3 : a.experience === 'regular' ? 1 : 2) + (a.areas.length ? 1 : 0);

/** The plan without missed weeks: learn, add, one easier week, build. */
function baseWeek(a: Answers, n: number): Omit<Week, 'n'> {
  const learn = learnWeeks(a), ease = n === 7, kind: WeekKind = ease ? 'ease' : n <= learn ? 'learn' : n < 7 ? 'add' : 'build';
  const along = Math.max(0, n - learn) / (WEEKS - learn), weights = hasWeights(a) || a.place === null;
  const size = (0.42 + 0.3 * (a.minutes / 45)) + (kind === 'learn' ? 0 : 0.28 * (weights ? Math.min(1, along * 1.4) : along));
  return {
    kind, sessions: a.days.length, minutes: kind === 'ease' ? Math.round(a.minutes * 0.7 / 5) * 5 : a.minutes, size: ease ? size * 0.66 : size,
    load: weights ? (kind === 'learn' ? 0.08 : ease ? 0.3 : 0.12 + 0.88 * along) : 0.1, check: a.areas.length > 0 && n <= 4,
  };
}

/** A missed week leaves a gap. The next one repeats the last week done, and the rest carries on from there. */
export function buildWeeks(a: Answers): Week[] {
  let done = 0;
  return Array.from({ length: WEEKS }, (_, i) => {
    const n = i + 1;
    if (a.missed.includes(n)) return { n, kind: 'missed', sessions: a.days.length, minutes: 0, size: 0, load: 0, check: false };
    if (a.missed.includes(n - 1) && done > 0) return { n, ...baseWeek(a, done) };
    done += 1;
    return { n, ...baseWeek(a, done) };
  });
}

export const totalSessions = (weeks: readonly Week[]): number => weeks.reduce((n, w) => n + (w.kind === 'missed' ? 0 : w.sessions), 0);

/** One plain line for a week: what the plan does, and what it may be like. */
export function describeWeek(a: Answers, weeks: readonly Week[], n: number): { title: string; text: string } {
  const w = weeks[n - 1], weights = hasWeights(a) || a.place === null, after = a.missed.includes(n - 1) && w.kind !== 'missed';
  const add = weights ? 'a little weight' : 'a few repetitions';
  if (w.kind === 'missed') return { title: `Week ${n} · Missed`, text: 'Nothing is lost and nothing starts over. The next week picks up where you left off.' };
  if (after) return { title: `Week ${n} · Back again`, text: 'The same work as the last week you did, so the first session back feels known.' };
  const lines: Partial<Record<number, string>> = {
    1: 'Light on purpose. Expect new movements, and some soreness a day or two later.',
    2: 'The same movements again. Less to remember, so usually less to think about.',
    12: 'Look back at week 1. Studies of this length measured strength here, and people differed widely.',
  };
  const title = { learn: 'Learn', add: 'Add', ease: 'Easier', build: 'Build', missed: 'Missed' }[w.kind];
  const text = lines[n] ?? (w.kind === 'learn' ? 'Still learning. Weights stay light until the movements feel steady.'
    : w.kind === 'ease' ? 'Shorter on purpose, so you can catch your breath before the second half.'
      : w.kind === 'add' ? `When a set feels comfortable, form suggests ${add}. You decide.`
        : n >= 10 ? 'Some days still feel hard. That part does not go away, because the work grows with you.'
          : `Familiar movements with ${weights ? 'more weight' : 'more repetitions'}. Progress is often uneven here.`);
  return { title: `Week ${n} · ${title}`, text };
}

/* ---------------- first session ---------------- */

export type Slot = 'legs' | 'push' | 'hinge' | 'pull' | 'calves' | 'shoulders' | 'arms';
export type SetPlan = { reps: number; kg: number | null };
export type Move = Readonly<{
  slot: Slot; id: string; name: string;
  /** The 3D movement that shows exactly this, or null when there is none. */ figure: string | null;
  cues: readonly string[]; sets: readonly SetPlan[]; loaded: 'pair' | 'bar' | 'band' | 'none';
  /** Why this part is in the plan, tied to an answer. */ why: string; source: SourceId;
}>;
type Option = { id: string; name: string; figure: string | null; loaded: Move['loaded']; /** Share of body weight for one hand or the whole bar. */ share: number; cues: readonly string[]; home: boolean; needs?: Kit; level?: Experience[] };

const OPTIONS: Record<Slot, readonly Option[]> = {
  legs: [
    { id: 'chair-squat', name: 'Sit to stand', figure: 'chair-squat', loaded: 'none', share: 0, home: true, cues: ['Feet under your knees.', 'Lean forward, then stand.', 'Sit back down slowly.'] },
    { id: 'dumbbell-squat', name: 'Squat with dumbbells', figure: 'dumbbell-squat', loaded: 'pair', share: 0.05, home: true, needs: 'dumbbells', cues: ['Weights hang by your sides.', 'Sit down between your feet.', 'Push the floor away to stand.'] },
    { id: 'back-squat', name: 'Barbell squat', figure: 'back-squat', loaded: 'bar', share: 0.25, home: false, needs: 'barbell', level: ['returning', 'regular'], cues: ['Bar rests on your upper back.', 'Sit down between your feet.', 'Push the floor away to stand.'] },
    { id: 'reverse-lunge', name: 'Step-back lunge', figure: 'reverse-lunge', loaded: 'pair', share: 0.04, home: true, needs: 'dumbbells', level: ['returning', 'regular'], cues: ['Take a long step back.', 'Drop straight down.', 'Push through the front foot.'] },
  ],
  push: [
    { id: 'raised-push-up', name: 'Raised push-up', figure: 'raised-push-up', loaded: 'none', share: 0, home: true, cues: ['Hands on something solid and high.', 'Body in one long line.', 'Lower slowly, then push away.'] },
    { id: 'push-up', name: 'Push-up', figure: 'push-up', loaded: 'none', share: 0, home: true, level: ['regular'], cues: ['Hands under your shoulders.', 'Body in one long line.', 'Lower slowly, then push away.'] },
    { id: 'bench-press', name: 'Bench press', figure: 'bench-press', loaded: 'bar', share: 0.25, home: false, needs: 'barbell', level: ['returning', 'regular'], cues: ['Shoulder blades down and back.', 'Lower the bar to your chest.', 'Press up smoothly.'] },
  ],
  hinge: [
    { id: 'hip-hinge', name: 'Hip hinge', figure: 'hip-hinge', loaded: 'none', share: 0, home: true, cues: ['Soft knees.', 'Send your hips straight back.', 'Stand tall by squeezing your seat.'] },
    { id: 'dumbbell-rdl', name: 'Romanian deadlift', figure: 'dumbbell-rdl', loaded: 'pair', share: 0.07, home: true, needs: 'dumbbells', cues: ['Weights close to your legs.', 'Send your hips back, back long.', 'Stop when the back of your legs feels tight.'] },
    { id: 'romanian-deadlift', name: 'Barbell deadlift, Romanian', figure: 'romanian-deadlift', loaded: 'bar', share: 0.3, home: false, needs: 'barbell', level: ['regular'], cues: ['Bar close to your legs.', 'Send your hips back, back long.', 'Stand tall, no leaning back.'] },
  ],
  pull: [
    { id: 'dumbbell-row', name: 'Dumbbell row', figure: 'dumbbell-row', loaded: 'pair', share: 0.05, home: true, needs: 'dumbbells', cues: ['Hinge forward and stay there.', 'Pull your elbows back.', 'Lower all the way.'] },
    { id: 'band-row', name: 'Band row', figure: null, loaded: 'band', share: 0, home: true, needs: 'bands', cues: ['Fix the band at chest height.', 'Pull your elbows back.', 'Let it return slowly.'] },
    { id: 'bent-over-row', name: 'Barbell row', figure: 'bent-over-row', loaded: 'bar', share: 0.25, home: false, needs: 'barbell', level: ['regular'], cues: ['Hinge forward and stay there.', 'Pull toward your belly.', 'Lower all the way.'] },
  ],
  calves: [{ id: 'calf-raise', name: 'Calf raise', figure: 'calf-raise', loaded: 'pair', share: 0.05, home: true, cues: ['Rise onto your toes.', 'Pause at the top.', 'Lower slowly.'] }],
  shoulders: [{ id: 'lateral-raise', name: 'Side raise', figure: 'lateral-raise', loaded: 'pair', share: 0.02, home: true, needs: 'dumbbells', cues: ['Elbows a little bent.', 'Stop at shoulder height.', 'Lower slower than you lift.'] }],
  arms: [{ id: 'biceps-curl', name: 'Biceps curl', figure: 'biceps-curl', loaded: 'pair', share: 0.04, home: true, needs: 'dumbbells', cues: ['Elbows by your sides.', 'Lift without swinging.', 'Lower slower than you lift.'] }],
};
/** Movements by session length, the most useful first. */
const ORDER: readonly Slot[] = ['legs', 'push', 'hinge', 'pull', 'calves', 'shoulders', 'arms'];
const COUNT: Record<Minutes, number> = { 20: 4, 30: 5, 45: 7 };

function possible(a: Answers, o: Option): boolean {
  const gym = a.place === 'gym' || a.place === 'both';
  if (o.needs && !gym && !a.kit.includes(o.needs)) return false;
  return !o.level || o.level.includes(a.experience ?? 'new');
}
export function optionsFor(a: Answers, slot: Slot): { id: string; name: string }[] {
  return OPTIONS[slot].filter((o) => possible(a, o)).map(({ id, name }) => ({ id, name }));
}

/** The suggestion before any swap: gentler where someone asked for care, simpler where it is new. */
function pick(a: Answers, slot: Slot): Option | null {
  const all = OPTIONS[slot].filter((o) => possible(a, o)), swapped = all.find((o) => o.id === a.swaps[slot]);
  if (swapped) return swapped;
  const gentle = (id: string) => all.find((o) => o.id === id), regular = a.experience === 'regular', gym = a.place === 'gym' || a.place === 'both';
  if (slot === 'legs') return (a.areas.some((x) => x === 'knee' || x === 'hip' || x === 'balance') && gentle('chair-squat')) || (regular && gym && gentle('back-squat')) || (a.experience !== 'new' && gentle('dumbbell-squat')) || all[0] || null;
  if (slot === 'hinge') return (a.areas.includes('back') && gentle('hip-hinge')) || (regular && gym && gentle('romanian-deadlift')) || gentle('dumbbell-rdl') || all[0] || null;
  if (slot === 'push') return (a.areas.some((x) => x === 'shoulder' || x === 'wrist' || x === 'neck') && gentle('raised-push-up')) || (regular && gentle(gym ? 'bench-press' : 'push-up')) || all[0] || null;
  if (slot === 'shoulders' && a.areas.some((x) => x === 'shoulder' || x === 'neck')) return null;
  if (slot === 'arms' && a.areas.includes('wrist')) return null;
  return (regular && gym && slot === 'pull' && gentle('bent-over-row')) || all[0] || null;
}

const KG = 0.45359237;
/** Lightest sensible first weight, rounded down to something found on a rack. form's own rule: start low, adjust after one set. */
export function firstKg(a: Answers, o: { loaded: Move['loaded']; share: number }): number | null {
  if (o.loaded === 'none' || o.loaded === 'band' || !hasWeights(a)) return null;
  if (o.loaded === 'bar') return Math.max(20, a.bodyKg ? Math.floor(a.bodyKg * o.share * (a.experience === 'regular' ? 1.4 : 1) / 2.5) * 2.5 : 20);
  if (a.bodyKg === null) return 2;
  const kg = a.bodyKg * o.share * (a.experience === 'regular' ? 1.6 : a.experience === 'returning' ? 1.15 : 0.9);
  return Math.max(1, Math.floor(kg));
}
const RACK_LB = [2, 3, 5, 8, 10, 12, 15, 20, 25, 30, 35, 40, 45, 50], RACK_KG = [1, 2, 3, 4, 5, 6, 8, 10, 12, 14, 16, 18, 20];
export function weightText(a: Answers, kg: number | null, loaded: Move['loaded']): string {
  if (loaded === 'band') return 'light band';
  if (kg === null) return 'bodyweight';
  // Racks carry their own steps in pounds and in kilograms, so a weight is always one that exists.
  const down = (rack: readonly number[], x: number) => [...rack].reverse().find((r) => r <= x + 0.05) ?? rack[0];
  if (loaded === 'bar') return a.unit === 'kg' ? `${kg} kg` : `${Math.round(kg / KG / 5) * 5} lb`;
  return a.unit === 'kg' ? `${down(RACK_KG, kg)} kg` : `${down(RACK_LB, kg / KG)} lb`;
}

function whyOf(a: Answers, slot: Slot, o: Option): { why: string; source: SourceId } {
  const goal = GOALS.find((g) => g.id === a.goal)?.short, near = (x: Area) => a.areas.includes(x);
  switch (slot) {
    case 'legs':
      if (near('knee') || near('hip')) return { why: `You asked for care with your ${near('knee') ? 'knee' : 'hip'}. A seat sets the depth, so you decide how far to go.`, source: 'joints' };
      return { why: `Standing up under your own weight is behind ${goal ?? 'most of what a day asks of your legs'}. It comes first, while you are fresh.`, source: 'stand' };
    case 'push':
      if (o.id === 'raised-push-up') return { why: near('shoulder') || near('wrist') ? 'Hands on something high take load off the place you asked us to mind.' : 'The higher your hands, the lighter it is. You lower them over the weeks instead of adding weight.', source: 'stand' };
      return { why: 'One pushing movement covers chest, shoulders and the back of the arms.', source: 'stand' };
    case 'hinge':
      if (near('back')) return { why: 'Your back asked for care, so you learn the hinge with empty hands before any weight is added.', source: 'safety' };
      return { why: 'Hips first, back long. It is the way to lift a box, and it is easier to learn light.', source: 'range' };
    case 'pull': return { why: 'It balances the pushing and covers the upper back, so all major muscle groups get their turn.', source: 'who' };
    case 'calves': return { why: near('balance') ? 'Keep one hand on a wall. This trains the push-off that keeps you steady.' : 'Small, simple and useful for walking and stairs. A calmer end to the session.', source: 'stand' };
    case 'shoulders': return { why: 'You gave us 45 minutes, so there is room for the shoulders on their own.', source: 'who' };
    default: return { why: 'The last few minutes go to the arms, for carrying and pulling.', source: 'enjoy' };
  }
}

export function firstSession(a: Answers): { moves: Move[]; sets: number; minutes: Minutes; gaps: string[] } {
  const count = a.minutes === 20 || a.experience === 'new' || a.experience === null ? 2 : 3, gaps: string[] = [];
  const moves = ORDER.slice(0, COUNT[a.minutes]).flatMap((slot): Move[] => {
    const o = pick(a, slot);
    if (!o) { if (slot === 'pull') gaps.push('Nothing here trains pulling, because it needs a band or a weight. One light band would fill that gap.'); return []; }
    const kg = firstKg(a, o), top = slot === 'legs' || slot === 'hinge' ? 8 : 10;
    // The first set is a rehearsal: lighter, and a little longer.
    const sets = Array.from({ length: count }, (_, i): SetPlan => ({ reps: i === 0 ? top + 2 : top, kg: kg === null ? null : i === 0 && o.loaded === 'pair' ? Math.max(1, Math.floor(kg * 0.75)) : kg }));
    return [{ slot, id: o.id, name: o.name, figure: o.figure, cues: o.cues, sets, loaded: kg === null && o.loaded !== 'band' ? 'none' : o.loaded, ...whyOf(a, slot, o) }];
  });
  return { moves, sets: count, minutes: a.minutes, gaps };
}

/* ---------------- how a study becomes a choice ---------------- */

export function choicesOf(a: Answers): { source: SourceId; choice: string }[] {
  const d = a.days.length;
  return [
    d >= 2 ? { source: 'who', choice: `Your week has ${d} strength days, and every session covers the whole body.` }
      : { source: 'once', choice: 'One day is where you start. form keeps a second day in view for when it suits you.' },
    { source: 'failure', choice: 'Each set ends while you could still do one or two more. You never have to go until you can’t.' },
    { source: 'habit', choice: 'A missed week leaves a gap, not a penalty. The next one repeats what you last did.' },
  ];
}

export const toggle = <V,>(list: readonly V[], item: V): V[] => (list.includes(item) ? list.filter((v) => v !== item) : [...list, item]);
export const poundsOf = (kg: number): number => Math.round(kg / KG);
export const kgOf = (lb: number): number => lb * KG;
