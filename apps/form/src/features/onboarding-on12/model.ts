// ON12: the answers, and the pure rules that turn them into twelve weeks and a first session.
// "Plan" rules are form's own choices. Where a published finding sits behind one, the rule names it.
import type { SourceId } from './sources';

export type Goal = 'floor' | 'stairs' | 'carry' | 'steady' | 'family' | 'muscle';
export type Experience = 'new' | 'returning' | 'regular';
export type Day = 0 | 1 | 2 | 3 | 4 | 5 | 6;
export type Minutes = 20 | 30 | 45;
export type Place = 'home' | 'gym' | 'both';
export type Kit = 'dumbbells' | 'bands' | 'barbell';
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
  /** Weights someone who trains already named themselves, by movement, in kilograms. */ firsts: Readonly<Record<string, number>>;
}>;

export const START: Answers = {
  look: 'standard', goal: null, experience: null, days: [0, 3], minutes: 30, place: null, kit: [], areas: [], areasDone: null, worse: null,
  condition: null, age: null, bodyKg: null, unit: 'lb', missed: [], swaps: {}, firsts: {},
};

export const DAY_LETTER = ['M', 'T', 'W', 'T', 'F', 'S', 'S'] as const;
export const DAY_NAME = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'] as const;
export const MAX_DAYS = 4;

/** `short` reads inside a sentence and, after "Toward", at the end of the path. */
export const GOALS: readonly { id: Goal; title: string; short: string }[] = [
  { id: 'floor', title: 'Getting down to the floor and back up', short: 'getting up from the floor' },
  { id: 'stairs', title: 'Stairs and hills without stopping', short: 'easier stairs and hills' },
  { id: 'carry', title: 'Carrying and lifting at home', short: 'carrying and lifting well' },
  { id: 'steady', title: 'Feeling steady on my feet', short: 'steadier feet' },
  { id: 'family', title: 'Keeping up on long days out', short: 'longer days out' },
  { id: 'muscle', title: 'More muscle', short: 'more muscle' },
];
export const shortOf = (a: Answers): string | null => GOALS.find((g) => g.id === a.goal)?.short ?? null;

/** Why form is for this person, said under the answer they just gave. Each one matches the order of the session below. */
export const GOAL_WHY: Record<Goal, string> = {
  floor: 'Getting up takes your legs, then your arms. Your sessions start with both, from a height that suits you.',
  stairs: 'Stairs ask a lot of your legs. They come first in every session, while you are fresh.',
  carry: 'You learn to lift with your hips. It is the movement behind shopping bags, luggage and flower pots, so it opens every session.',
  steady: 'Balance was one of the things strength training improved in published reviews. Your sessions start with your legs, standing up and lowering with control.',
  family: 'Long days ask for legs and a back that tire later. Both come early in every session.',
  muscle: 'Each session gives the large muscles a turn, and form logs every set, so you can see what you are asking of them.',
};

/** What someone may notice in ordinary life, for each stretch of the path. Possible, never promised. */
export const GOAL_LIFE: Record<Goal, readonly [string, string, string]> = {
  floor: [
    'Sitting down and standing up is something you do all day. Now it is also practice, so notice how often a day asks for it.',
    'The movement should feel like your own by now. You may catch yourself doing it at a low shelf, or to tie a shoe.',
    'It could mean sitting on the floor to sort a drawer without planning how to get up. Try it with a chair beside you.',
  ],
  stairs: [
    'Legs can feel heavy on the stairs the day after a session. At the start that is the work, not a setback.',
    'Notice whether you still reach for the rail out of need, or out of habit.',
    'It could mean keeping a conversation going on the stairs.',
  ],
  carry: [
    'You begin to notice how you pick things up. That is the learning, before any strength.',
    'Bags close to the body, hips first. After a while you may do it without telling yourself to.',
    'It could mean one trip in from the car instead of two.',
  ],
  steady: [
    'Notice how often you reach for a wall or a table without thinking. That is where you begin, not a fault.',
    'Putting on a shoe is a good moment to look: sitting, leaning or standing. Keep a wall within reach.',
    'It could mean a gravel path where you look at the view, not at your feet. Try it by day, with something to hold.',
  ],
  family: [
    'You may be more tired in the evening after the first sessions, not less.',
    'By now a session may have become an ordinary part of the day rather than an event.',
    'It could mean a long day out, with something left for the evening.',
  ],
  muscle: [
    'There is nothing to see yet, and that is as it should be.',
    'Look at the log, not the mirror: more repetitions, then more weight.',
    'It could mean heavier weights in your log, and perhaps a shirt that sits differently. For some it shows clearly, for others barely.',
  ],
};
/** What it is for, said on the way into the first session, and where to look for it later on. */
export const GOAL_FOR: Record<Goal, { reason: string; look: string }> = {
  floor: { reason: 'What it is for: the rug, the garden bed, the back of a low cupboard, and getting up again after.', look: 'Look for it in small things, like tying a shoe on one knee.' },
  stairs: { reason: 'What it is for: the view at the top of the hill, without planning a stop on the way.', look: 'Look for it in small things, like taking the stairs without deciding to.' },
  carry: { reason: 'What it is for: your own suitcase, up onto the rack.', look: 'Look for it in small things, like the heavy pan or a bag of soil.' },
  steady: { reason: 'What it is for: stepping off a curb with your mind on where you are going.', look: 'Look for it in small things, like putting on trousers without leaning on the bed.' },
  family: { reason: 'What it is for: a museum, a market or a long walk, and still being good company at dinner.', look: 'Look for it in small things, like saying yes to the long way home.' },
  muscle: { reason: 'What it is for: opening the log and finding heavier weights than the week you began.', look: 'Look for it in small things, like your first weight becoming your warm-up.' },
};

export const STRETCHES = [
  { id: 'learn', weeks: [1, 2], title: 'Weeks 1 and 2' },
  { id: 'settle', weeks: [3, 7], title: 'Weeks 3 to 7' },
  { id: 'show', weeks: [8, 12], title: 'Weeks 8 to 12' },
] as const;

export const EXPERIENCES: readonly { id: Experience; title: string; sub: string; why: string }[] = [
  { id: 'new', title: 'It is new to me', sub: 'Three weeks for learning', why: 'You are not behind. About one in four US adults meets both the aerobic and the strength guidelines. Your first three weeks are for learning the movements.' },
  { id: 'returning', title: 'I have done some, not lately', sub: 'Two lighter weeks to come back', why: 'After a 10-week break, people in one trial regained strength quickly. That was weeks away, not years, so your first two weeks stay lighter than you remember.' },
  { id: 'regular', title: 'I train most weeks', sub: 'One week to find your weights', why: 'You know the movements, so the plan starts adding from week 2 and reaches the harder sessions sooner.' },
];

export const PLACES: readonly { id: Place; title: string }[] = [{ id: 'home', title: 'At home' }, { id: 'gym', title: 'At a gym' }, { id: 'both', title: 'Both' }];
export const KITS: readonly { id: Kit; title: string }[] = [
  { id: 'dumbbells', title: 'Dumbbells' }, { id: 'bands', title: 'Bands' }, { id: 'barbell', title: 'Barbell' },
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

export const learnWeeks = (a: Answers): number => (a.experience === 'new' ? 3 : a.experience === 'regular' ? 1 : 2) + (a.areas.length ? 1 : 0);

/** The plan without missed weeks: learn, add, one easier week, build. */
function baseWeek(a: Answers, n: number): Omit<Week, 'n'> {
  const learn = learnWeeks(a), ease = n === 7, kind: WeekKind = ease ? 'ease' : n <= learn ? 'learn' : n < 7 ? 'add' : 'build';
  const along = Math.max(0, n - learn) / (WEEKS - learn), weights = hasWeights(a) || a.place === null;
  const size = (0.26 + 0.42 * (a.minutes / 45)) + (kind === 'learn' ? 0 : 0.32 * (weights ? Math.min(1, along * 1.4) : along));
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

/** Whether any week before this one was done, and the next one that will be. */
const startedBefore = (missed: readonly number[], n: number): boolean => Array.from({ length: n - 1 }, (_, i) => i + 1).some((w) => !missed.includes(w));
const nextAfter = (missed: readonly number[], n: number): number | null => Array.from({ length: WEEKS - n }, (_, i) => n + 1 + i).find((w) => !missed.includes(w)) ?? null;
/** What missing a week does, in one line. */
export function missNote(missed: readonly number[], n: number): string {
  const next = nextAfter(missed, n);
  if (next === null) return `Week ${n} missed. The path ends a little earlier, and what you did still counts.`;
  return startedBefore(missed, n) ? `Week ${n} missed. Week ${next} repeats what you last did, and nothing starts over.` : `Week ${n} missed. You begin in week ${next} instead, with the same first session.`;
}

export const totalSessions = (weeks: readonly Week[]): number => weeks.reduce((n, w) => n + (w.kind === 'missed' ? 0 : w.sessions), 0);

/** One plain line for a week: what the plan does, and what it may be like. */
export function describeWeek(a: Answers, weeks: readonly Week[], n: number): { title: string; text: string } {
  const w = weeks[n - 1], weights = hasWeights(a) || a.place === null, started = startedBefore(a.missed, n), after = a.missed.includes(n - 1) && w.kind !== 'missed';
  const add = weights ? 'a little weight' : 'a few repetitions';
  if (w.kind === 'missed') return { title: `Week ${n} · Missed`, text: started ? 'Nothing is lost and nothing starts over. You pick up where you left off.' : 'Nothing is lost. You begin a little later, with the same first session.' };
  if (after && !started) return { title: `Week ${n} · Your first week`, text: 'The same light start, only later. Expect new movements, and some soreness a day or two after.' };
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
  /** Why this part is in the plan, tied to an answer. */ why: string; source: SourceId | null;
}>;
type Option = { id: string; name: string; figure: string | null; loaded: Move['loaded']; /** Share of body weight for one hand or the whole bar. */ share: number; cues: readonly string[]; needs?: Kit; /** Needs a rack or a bench. */ gym?: true; level?: Experience[] };

const OPTIONS: Record<Slot, readonly Option[]> = {
  legs: [
    { id: 'chair-squat', name: 'Sit to stand', figure: 'chair-squat', loaded: 'none', share: 0, cues: ['A firm chair, against a wall.', 'Lean forward, then stand.', 'Sit back down slowly.'] },
    { id: 'dumbbell-squat', name: 'Squat with dumbbells', figure: 'dumbbell-squat', loaded: 'pair', share: 0.05, needs: 'dumbbells', cues: ['Weights hang by your sides.', 'Sit down between your feet.', 'Push the floor away to stand.'] },
    { id: 'back-squat', name: 'Barbell squat', figure: 'back-squat', loaded: 'bar', share: 0.25, gym: true, level: ['returning', 'regular'], cues: ['Bar rests on your upper back.', 'Sit down between your feet.', 'Push the floor away to stand.'] },
    { id: 'reverse-lunge', name: 'Step-back lunge', figure: 'reverse-lunge', loaded: 'pair', share: 0.04, needs: 'dumbbells', level: ['returning', 'regular'], cues: ['Take a long step back.', 'Drop straight down.', 'Push through the front foot.'] },
  ],
  push: [
    { id: 'raised-push-up', name: 'Raised push-up', figure: 'raised-push-up', loaded: 'none', share: 0, cues: ['Hands on something solid and high.', 'Body in one long line.', 'Lower slowly, then push away.'] },
    { id: 'push-up', name: 'Push-up', figure: 'push-up', loaded: 'none', share: 0, level: ['regular'], cues: ['Hands under your shoulders.', 'Body in one long line.', 'Lower slowly, then push away.'] },
    { id: 'bench-press', name: 'Bench press', figure: 'bench-press', loaded: 'bar', share: 0.25, gym: true, level: ['returning', 'regular'], cues: ['Shoulder blades down and back.', 'Lower the bar to your chest.', 'Press up smoothly.'] },
  ],
  hinge: [
    { id: 'hip-hinge', name: 'Hip hinge', figure: 'hip-hinge', loaded: 'none', share: 0, cues: ['Soft knees.', 'Send your hips straight back.', 'Stand tall by squeezing your glutes.'] },
    { id: 'dumbbell-rdl', name: 'Romanian deadlift', figure: 'dumbbell-rdl', loaded: 'pair', share: 0.07, needs: 'dumbbells', cues: ['Weights close to your legs.', 'Send your hips back, back long.', 'Stop when the back of your legs feels tight.'] },
    { id: 'romanian-deadlift', name: 'Barbell Romanian deadlift', figure: 'romanian-deadlift', loaded: 'bar', share: 0.3, needs: 'barbell', level: ['regular'], cues: ['Bar close to your legs.', 'Send your hips back, back long.', 'Stand tall, no leaning back.'] },
  ],
  pull: [
    { id: 'dumbbell-row', name: 'Dumbbell row', figure: 'dumbbell-row', loaded: 'pair', share: 0.05, needs: 'dumbbells', cues: ['Hinge forward and stay there.', 'Pull your elbows back.', 'Lower all the way.'] },
    { id: 'band-row', name: 'Band row', figure: null, loaded: 'band', share: 0, needs: 'bands', cues: ['Fix the band at chest height.', 'Pull your elbows back.', 'Let it return slowly.'] },
    { id: 'bent-over-row', name: 'Barbell row', figure: 'bent-over-row', loaded: 'bar', share: 0.25, needs: 'barbell', level: ['regular'], cues: ['Hinge forward and stay there.', 'Pull toward your belly.', 'Lower all the way.'] },
  ],
  calves: [{ id: 'calf-raise', name: 'Calf raise', figure: 'calf-raise', loaded: 'pair', share: 0.05, cues: ['Rise onto your toes.', 'Pause at the top.', 'Lower slowly.'] }],
  shoulders: [{ id: 'lateral-raise', name: 'Side raise', figure: 'lateral-raise', loaded: 'pair', share: 0.02, needs: 'dumbbells', cues: ['Elbows a little bent.', 'Stop at shoulder height.', 'Lower slower than you lift.'] }],
  arms: [{ id: 'biceps-curl', name: 'Biceps curl', figure: 'biceps-curl', loaded: 'pair', share: 0.04, needs: 'dumbbells', cues: ['Elbows by your sides.', 'Lift without swinging.', 'Lower slower than you lift.'] }],
};
/** The four that cover the whole body are always there; longer sessions add from the rest. The goal decides what comes first. */
const WHOLE: readonly Slot[] = ['legs', 'push', 'hinge', 'pull'];
const EXTRA: Record<Goal, readonly Slot[]> = {
  floor: ['calves', 'arms', 'shoulders'], stairs: ['calves', 'arms', 'shoulders'], steady: ['calves', 'shoulders', 'arms'], family: ['calves', 'shoulders', 'arms'],
  carry: ['arms', 'calves', 'shoulders'], muscle: ['shoulders', 'arms', 'calves'],
};
const ORDER: Record<Goal, readonly Slot[]> = {
  floor: ['legs', 'push', 'hinge', 'pull', 'calves', 'arms', 'shoulders'], stairs: ['legs', 'calves', 'hinge', 'push', 'pull', 'arms', 'shoulders'],
  steady: ['legs', 'calves', 'hinge', 'pull', 'push', 'shoulders', 'arms'], family: ['legs', 'hinge', 'pull', 'push', 'calves', 'shoulders', 'arms'],
  carry: ['hinge', 'legs', 'pull', 'push', 'arms', 'calves', 'shoulders'], muscle: ['legs', 'push', 'pull', 'hinge', 'shoulders', 'arms', 'calves'],
};
const COUNT: Record<Minutes, number> = { 20: 4, 30: 5, 45: 7 };

/** Someone who trains in both places starts at home, with what is there. */
const atGym = (a: Answers): boolean => a.place === 'gym';
const has = (a: Answers, kit: Kit): boolean => atGym(a) || a.kit.includes(kit);
function possible(a: Answers, o: Option): boolean {
  if ((o.gym && !atGym(a)) || (o.needs && !has(a, o.needs))) return false;
  return !o.level || o.level.includes(a.experience ?? 'new');
}
export function optionsFor(a: Answers, slot: Slot): { id: string; name: string }[] {
  return OPTIONS[slot].filter((o) => possible(a, o)).map(({ id, name }) => ({ id, name }));
}

/** The suggestion before any swap: gentler where someone asked for care, simpler where it is new. */
function pick(a: Answers, slot: Slot): Option | null {
  const all = OPTIONS[slot].filter((o) => possible(a, o)), swapped = all.find((o) => o.id === a.swaps[slot]);
  if (swapped) return swapped;
  const gentle = (id: string) => all.find((o) => o.id === id), regular = a.experience === 'regular';
  if (slot === 'legs') return (a.areas.some((x) => x === 'knee' || x === 'hip' || x === 'balance') && gentle('chair-squat')) || (a.goal === 'stairs' && gentle('reverse-lunge')) || (regular && gentle('back-squat')) || (a.experience !== 'new' && gentle('dumbbell-squat')) || all[0] || null;
  if (slot === 'hinge') return (a.areas.includes('back') && gentle('hip-hinge')) || (regular && gentle('romanian-deadlift')) || gentle('dumbbell-rdl') || all[0] || null;
  if (slot === 'push') return (a.areas.some((x) => x === 'shoulder' || x === 'wrist' || x === 'neck') && gentle('raised-push-up')) || (regular && (gentle('bench-press') || gentle('push-up'))) || all[0] || null;
  if (slot === 'shoulders' && a.areas.some((x) => x === 'shoulder' || x === 'neck')) return null;
  if (slot === 'arms' && a.areas.includes('wrist')) return null;
  return (regular && slot === 'pull' && gentle('bent-over-row')) || all[0] || null;
}

const KG = 0.45359237;
/** Where the body weight control starts, and what is assumed for someone who trains and names their own weights anyway. */
export const TYPICAL_KG = 75;
/** Lightest sensible first weight, rounded down to something found on a rack. form's own rule: start low, adjust after one set. */
export function firstKg(a: Answers, o: { id?: string; loaded: Move['loaded']; share: number }): number | null {
  if (o.loaded === 'none' || o.loaded === 'band' || !has(a, o.loaded === 'pair' ? 'dumbbells' : 'barbell')) return null;
  if (o.id && a.firsts[o.id]) return a.firsts[o.id];
  const trains = a.experience === 'regular', body = a.bodyKg ?? (trains ? TYPICAL_KG : null);
  if (o.loaded === 'bar') return Math.max(20, body ? Math.floor(body * o.share * (trains ? 1.4 : 1) / 2.5) * 2.5 : 20);
  if (body === null) return 2;
  const kg = body * o.share * (trains ? 1.8 : a.experience === 'returning' ? 1.15 : 0.9);
  return trains ? Math.max(o.share < 0.03 ? 5 * KG : 10 * KG, kg) : Math.max(1, Math.floor(kg));
}
const RACK_LB = [2, 3, 5, 8, 10, 12, 15, 20, 25, 30, 35, 40, 45, 50], RACK_KG = [1, 2, 3, 4, 5, 6, 8, 10, 12, 14, 16, 18, 20];
const down = (rack: readonly number[], x: number): number => [...rack].reverse().find((v) => v <= x + 0.05) ?? rack[0];
/** The next weight up or down that exists on a rack. */
export function stepKg(a: Answers, kg: number, loaded: Move['loaded'], by: 1 | -1): number {
  if (loaded === 'bar') return Math.max(20, kg + by * (a.unit === 'kg' ? 2.5 : 10 * KG));
  const rack = a.unit === 'kg' ? RACK_KG : RACK_LB, one = a.unit === 'kg' ? 1 : KG, i = rack.indexOf(down(rack, kg / one));
  return rack[Math.min(rack.length - 1, Math.max(0, i + by))] * one;
}
export function weightText(a: Answers, kg: number | null, loaded: Move['loaded']): string {
  if (loaded === 'band') return 'light band';
  if (kg === null) return 'bodyweight';
  // Racks carry their own steps in pounds and in kilograms, so a weight is always one that exists.
  if (loaded === 'bar') return a.unit === 'kg' ? `${kg} kg` : `${Math.round(kg / KG / 5) * 5} lb`;
  return a.unit === 'kg' ? `${down(RACK_KG, kg)} kg` : `${down(RACK_LB, kg / KG)} lb`;
}

const LEG_WHY: Record<Goal, string> = {
  floor: 'It is the last part of getting up from the floor.', stairs: 'Stairs ask for the same push.', carry: 'Your legs do the lifting, so your back has less to do.',
  steady: 'Rising slowly, without your hands, is steadiness you can practice.', family: 'Long days are mostly legs.', muscle: 'It works some of the largest muscles you have.',
};
/** Why this movement is here, for what is really chosen, also after a swap. Without a source it is form's own choice, and says so. */
function whyOf(a: Answers, slot: Slot, o: Option): { why: string; source: SourceId | null } {
  const near = (x: Area) => a.areas.includes(x), sore = near('knee') ? 'knee' : near('hip') ? 'hip' : null;
  switch (slot) {
    case 'legs':
      if (o.id === 'chair-squat' && sore) return { why: `You asked for care with your ${sore}. A seat sets the depth, so you decide how far to go.`, source: 'joints' };
      if (o.id === 'chair-squat' && near('balance')) return { why: 'You asked for care with your balance. There is always a seat behind you to sit back on.', source: null };
      if (sore || near('balance')) return { why: `You chose this one. Go only as deep as feels comfortable for your ${sore ?? 'balance'}.`, source: null };
      if (o.id === 'reverse-lunge') return { why: 'One leg takes most of your weight, much as it does on a stair.', source: null };
      return { why: `${o.id === 'back-squat' ? 'Standing up with weight on your back.' : o.id === 'dumbbell-squat' ? 'Standing up with weight in your hands.' : 'Standing up under your own weight.'} ${a.goal ? LEG_WHY[a.goal] : 'Most of what a day asks of your legs.'}`, source: 'stand' };
    case 'push':
      if (o.id === 'raised-push-up') return { why: near('shoulder') || near('wrist') || near('neck') ? 'Hands on something high take load off the place you asked us to mind.' : a.goal === 'floor' ? 'Your arms help you off the floor. The higher your hands, the lighter it is, and you lower them over the weeks.' : 'The higher your hands, the lighter it is. You lower them over the weeks instead of adding weight.', source: null };
      return { why: 'One pushing movement covers chest, shoulders and the back of the arms.', source: null };
    case 'hinge':
      if (o.id === 'hip-hinge') return { why: near('back') ? 'Your back asked for care, so you learn this with empty hands before any weight is added.' : 'Hips back, back long. You learn it with empty hands, because it is the way to lift a box.', source: null };
      return { why: near('back') ? 'You chose this one. Start with the lightest weight, and stop if your back complains.' : 'Hips back, back long. It is the way to lift a box, and light is the way to learn it.', source: null };
    case 'pull': return { why: 'It balances the pushing and covers the upper back, so all major muscle groups get their turn.', source: 'who' };
    case 'calves': return { why: near('balance') || a.goal === 'steady' ? 'Keep one hand on a wall. This trains the push-off in every step.' : 'Small and simple, and part of every step and every stair.', source: null };
    case 'shoulders': return { why: 'There is time for the shoulders on their own, for shelves and anything overhead.', source: null };
    default: return { why: 'There is time for the arms on their own, for carrying and pulling.', source: null };
  }
}

export type Session = { moves: Move[]; sets: number; /** What it will really take, to the nearest five. */ minutes: number; /** Shorter than asked, because there is nothing more to do with what is there. */ shorter: boolean; gaps: string[] };
export function firstSession(a: Answers): Session {
  const fresh = a.experience === 'new' || a.experience === null, count = a.minutes === 20 || fresh ? 2 : 3, gaps: string[] = [], goal = a.goal ?? 'floor';
  const found = (slots: readonly Slot[]) => slots.flatMap((slot) => { const o = pick(a, slot); return o ? [{ slot, o }] : []; });
  const whole = found(WHOLE); if (!whole.some((x) => x.slot === 'pull')) gaps.push('Nothing here trains pulling, because it needs a band or a weight. One light band would fill that gap.');
  const chosen = [...whole, ...found(EXTRA[goal]).slice(0, Math.max(0, COUNT[a.minutes] - WHOLE.length))].sort((x, y) => ORDER[goal].indexOf(x.slot) - ORDER[goal].indexOf(y.slot));
  const moves = chosen.map(({ slot, o }): Move => {
    const kg = firstKg(a, o), top = slot === 'legs' || slot === 'hinge' ? 8 : 10;
    // The first set is a rehearsal: lighter, and a little longer.
    const sets = Array.from({ length: count }, (_, i): SetPlan => ({ reps: i === 0 ? top + 2 : top, kg: kg === null ? null : i === 0 && o.loaded === 'pair' ? Math.max(1, kg * 0.75) : kg }));
    return { slot, id: o.id, name: o.name, figure: o.figure, cues: o.cues, sets, loaded: kg === null && o.loaded !== 'band' ? 'none' : o.loaded, ...whyOf(a, slot, o) };
  });
  // form's own estimate: getting ready, about 1.7 minutes a set with its rest, and time to watch each movement when they are new.
  const minutes = Math.round((5 + moves.length * count * 1.7 + (fresh ? moves.length * 1.4 : 0)) / 5) * 5;
  return { moves, sets: count, minutes, shorter: minutes < a.minutes - 5, gaps };
}
export const sessionLine = (x: Session): string => `${x.moves.length} movements, ${x.sets} sets each, about ${x.minutes} minutes.${x.shorter ? ' That is what your equipment allows for now.' : ''}`;
/** Whether there is a weight to suggest in the first session. */
export const suggestsWeights = (a: Answers): boolean => firstSession(a).moves.some((m) => m.loaded === 'pair' || m.loaded === 'bar');

/** What a change of place or equipment did to the first session, in one line. */
export function whatChanged(before: Answers, after: Answers): string {
  const was = firstSession(before).moves, now = firstSession(after).moves, added = now.filter((m) => !was.some((w) => w.id === m.id)), gone = was.filter((m) => !now.some((w) => w.id === m.id));
  if (!added.length && !gone.length) return 'Your first session stays the same.';
  if (added.length > 2) return `${added.length} movements in your first session changed.`;
  if (!added.length) return `${listOf(gone.map((m) => m.name))} ${gone.length > 1 ? 'leave' : 'leaves'} your first session.`;
  return `${listOf(added.map((m, i) => (i ? m.name.toLowerCase() : m.name)))} ${added.length > 1 ? 'join' : 'joins'} your first session.`;
}

/* ---------------- how a study becomes a choice ---------------- */

export function choicesOf(a: Answers): { source: SourceId; choice: string }[] {
  const d = a.days.length, pulls = a.place === null || !firstSession(a).gaps.length;
  return [
    d >= 2 ? { source: 'who', choice: `Your week has ${d} strength days. ${pulls ? 'Every session covers the whole body.' : 'Each covers your legs, hips and pushing. A band would add pulling.'}` }
      : { source: 'once', choice: 'One day is your plan. You can add a second whenever you like.' },
    { source: 'failure', choice: 'Each set ends while you could still do one or two more. You never have to go until you can’t.' },
    { source: 'layoff', choice: 'A missed week leaves a gap, not a penalty. The next one repeats what you last did.' },
  ];
}

export const toggle = <V,>(list: readonly V[], item: V): V[] => (list.includes(item) ? list.filter((v) => v !== item) : [...list, item]);
export const poundsOf = (kg: number): number => Math.round(kg / KG);
export const kgOf = (lb: number): number => lb * KG;
