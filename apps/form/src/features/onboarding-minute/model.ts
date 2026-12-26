// Ready in a minute: the answers, the guesses and the pure rules that turn them into an honest first plan.
// Every answer starts as a sensible guess and is marked as one until the person sets it. Nothing is sent anywhere.

export type Goal = 'everyday' | 'joints' | 'family' | 'muscle' | 'comeback';
export type Experience = 'new' | 'returning' | 'regular';
export type Minutes = 10 | 20 | 30 | 45;
export type Days = 1 | 2 | 3 | 4 | 5;
export type Place = 'home' | 'gym' | 'out';
export type Kit = 'chair' | 'dumbbells' | 'kettlebell' | 'bands' | 'bench';
export type Area = 'knees' | 'back' | 'shoulders' | 'wrists' | 'hips' | 'balance' | 'floor';
export type Worsening = 'no' | 'yes' | 'unsure';
export type Weekday = 0 | 1 | 2 | 3 | 4 | 5 | 6;

export type Answers = Readonly<{
  goal: Goal;
  experience: Experience;
  minutes: Minutes;
  days: Days;
  place: Place;
  kit: readonly Kit[];
  /** null: not answered or skipped. An empty list means "nothing right now". */
  ease: readonly Area[] | null;
  /** Asked only after an area is chosen. Never read as "no" when it is missing. */
  worsening: Worsening | null;
}>;
/** The words in the sentence. `ease` carries its follow-up with it. */
export type Field = 'goal' | 'experience' | 'minutes' | 'days' | 'place' | 'kit' | 'ease';
export type Told = Readonly<Partial<Record<Field, true>>>;
export type Draft = Readonly<{ answers: Answers; told: Told }>;

/** What each reason for coming suggests, until the person says otherwise. */
const GUESS: Record<Goal, Pick<Answers, 'experience' | 'minutes' | 'days'>> = {
  everyday: { experience: 'returning', minutes: 20, days: 3 },
  joints: { experience: 'returning', minutes: 20, days: 3 },
  family: { experience: 'returning', minutes: 20, days: 3 },
  muscle: { experience: 'regular', minutes: 30, days: 3 },
  comeback: { experience: 'returning', minutes: 10, days: 2 },
};
const KIT_GUESS: Record<Place, readonly Kit[]> = { home: ['chair'], gym: ['dumbbells', 'bench'], out: ['bench'] };

export const START: Draft = {
  answers: { goal: 'everyday', ...GUESS.everyday, place: 'home', kit: KIT_GUESS.home, ease: null, worsening: null },
  told: {},
};

/** Records an answer. Guesses that depend on it move with it; anything the person set stays set. */
export function tell<F extends Field>(draft: Draft, field: F, value: Answers[F]): Draft {
  const told: Told = { ...draft.told, [field]: true };
  let answers: Answers = { ...draft.answers, [field]: value };
  if (field === 'goal') {
    const guess = GUESS[answers.goal];
    answers = {
      ...answers,
      experience: told.experience ? answers.experience : guess.experience,
      minutes: told.minutes ? answers.minutes : guess.minutes,
      days: told.days ? answers.days : guess.days,
    };
  }
  if (field === 'place' && !told.kit) answers = { ...answers, kit: KIT_GUESS[answers.place] };
  if (field === 'ease') answers = { ...answers, worsening: null };
  return { answers, told };
}

export function toggleKit(kit: readonly Kit[], item: Kit): Kit[] {
  return kit.includes(item) ? kit.filter((k) => k !== item) : KIT.map((k) => k.id).filter((k) => k === item || kit.includes(k));
}
export function toggleArea(ease: readonly Area[] | null, item: Area): Area[] {
  const now = ease ?? [];
  return now.includes(item) ? now.filter((a) => a !== item) : AREAS.map((a) => a.id).filter((a) => a === item || now.includes(a));
}

/* ---------------- choices ---------------- */

/** `word` completes the sentence; `label` and `detail` name the choice in the tray. */
export type Choice<T> = Readonly<{ id: T; label: string; word: string; detail?: string }>;

export const GOALS: readonly Choice<Goal>[] = [
  { id: 'everyday', label: 'Everyday strength', word: 'everyday strength' },
  { id: 'joints', label: 'Kind to my joints', word: 'to look after my joints' },
  { id: 'family', label: 'Family life', word: 'to keep up with family' },
  { id: 'muscle', label: 'Build muscle', word: 'to build muscle' },
  { id: 'comeback', label: 'Starting again', word: 'to get going again' },
];
export const EXPERIENCES: readonly Choice<Experience>[] = [
  { id: 'new', label: 'It’s new to me', word: 'nothing like it yet', detail: 'We’ll teach each move first' },
  { id: 'returning', label: 'A bit, on and off', word: 'a bit, on and off', detail: 'We’ll ease you back in' },
  { id: 'regular', label: 'Most weeks', word: 'strength work most weeks', detail: 'More reps, and weights if you have them' },
];
export const MINUTES: readonly Choice<Minutes>[] = [
  { id: 10, label: '10', word: '10 minutes' }, { id: 20, label: '20', word: '20 minutes' },
  { id: 30, label: '30', word: '30 minutes' }, { id: 45, label: '45', word: '45 minutes' },
];
export const DAYS: readonly Choice<Days>[] = [
  { id: 1, label: '1', word: 'one day' }, { id: 2, label: '2', word: 'two days' }, { id: 3, label: '3', word: 'three days' },
  { id: 4, label: '4', word: 'four days' }, { id: 5, label: '5', word: 'five days' },
];
export const PLACES: readonly Choice<Place>[] = [
  { id: 'home', label: 'At home', word: 'at home' },
  { id: 'gym', label: 'At a gym', word: 'at a gym' },
  { id: 'out', label: 'Outdoors', word: 'outdoors' },
];
export const KIT: readonly Choice<Kit>[] = [
  { id: 'chair', label: 'Sturdy chair', word: 'a sturdy chair' },
  { id: 'dumbbells', label: 'Dumbbells', word: 'dumbbells' },
  { id: 'kettlebell', label: 'Kettlebell', word: 'a kettlebell' },
  { id: 'bands', label: 'Bands', word: 'bands' },
  { id: 'bench', label: 'Bench', word: 'a bench' },
];
export const AREAS: readonly Choice<Area>[] = [
  { id: 'knees', label: 'Knees', word: 'my knees' },
  { id: 'back', label: 'Lower back', word: 'my lower back' },
  { id: 'shoulders', label: 'Shoulders', word: 'my shoulders' },
  { id: 'wrists', label: 'Wrists', word: 'my wrists' },
  { id: 'hips', label: 'Hips', word: 'my hips' },
  { id: 'balance', label: 'Balance', word: 'my balance' },
  { id: 'floor', label: 'Getting to the floor', word: 'getting to the floor' },
];

function join(words: readonly string[]): string {
  return words.length < 2 ? words.join('') : `${words.slice(0, -1).join(', ')} and ${words[words.length - 1]}`;
}
const wordOf = <T,>(list: readonly Choice<T>[], id: T): string => list.find((c) => c.id === id)?.word ?? '';

/** The word that fills a blank. Long lists shorten, so the sentence never becomes a paragraph. */
export function wordFor(field: Field, a: Answers): string {
  switch (field) {
    case 'goal': return wordOf(GOALS, a.goal);
    case 'experience': return wordOf(EXPERIENCES, a.experience);
    case 'minutes': return wordOf(MINUTES, a.minutes);
    case 'days': return wordOf(DAYS, a.days);
    case 'place': return wordOf(PLACES, a.place);
    case 'kit': return short(KIT.filter((k) => a.kit.includes(k.id)).map((k) => k.word), 'no equipment');
    case 'ease': return a.ease === null ? 'none mentioned yet' : short(AREAS.filter((x) => a.ease?.includes(x.id)).map((x) => x.word), 'nothing’s sore');
  }
}
function short(words: readonly string[], none: string): string {
  return !words.length ? none : words.length > 2 ? `${words[0]}, ${words[1].replace(/^my /, '')} and more` : join(words);
}
/** The plain words before the last blank, so the sentence reads well whatever goes in it. */
export function leadToEase(a: Answers): string {
  return a.ease === null ? '. Sore spots:' : a.ease.length ? '. Please go easy on' : '. Right now,';
}
/** "knees and lower back", for a sentence that already says "your". */
export function areaPhrase(ease: readonly Area[] | null): string {
  return join(AREAS.filter((a) => ease?.includes(a.id)).map((a) => (a.id === 'floor' ? 'getting to the floor' : a.label.toLowerCase())));
}

/* ---------------- movements ---------------- */

/** The drawings this design owns; see figure/. */
export type MoveArt =
  | 'sit-stand' | 'squat' | 'goblet-squat' | 'hinge' | 'deadlift' | 'bridge' | 'counter-push' | 'wall-push' | 'floor-press'
  | 'row' | 'seated-pull' | 'calf-raise' | 'march' | 'seated-march' | 'dead-bug' | 'counter-plank' | 'carry';
export type Slot = 'legs' | 'push' | 'hips' | 'pull' | 'ankles' | 'march' | 'middle' | 'carry';

export type Move = Readonly<{
  id: string;
  name: string;
  slot: Slot;
  art: MoveArt;
  /** Any one of these is enough. Empty means nothing is needed. */
  needs: readonly Kit[];
  weighted: boolean;
  /** Areas this version works hard. Left out for someone going easy on them. */
  loads: readonly Area[];
  /** What it helps with, in everyday words. */
  gives: string;
  setup: string;
  cues: readonly [string, string];
  /** Why it is the gentler choice: finishes "Easy on your knees: …". */
  kinder?: string;
  /** Said under a name that explains nothing by itself. */
  plain?: string;
  /** Holds the whole body in one line, so it waits for a back that needs checking. */
  braces?: true;
  /** Done on one side, then the other. */
  sides?: true;
  /** Counted in steps or seconds instead of repetitions. */
  unit?: 'steps' | 'seconds';
  /** What changes when the counter is a railing and the chair is a park bench. */
  outdoors?: Partial<Pick<Move, 'name' | 'setup' | 'cues'>>;
  /** The same for a gym floor. */
  gym?: Partial<Pick<Move, 'name' | 'setup' | 'cues'>>;
}>;

/** In order of preference within each slot: the first one that fits the answers is used, the rest are the swaps. */
export const MOVES: readonly Move[] = [
  { id: 'goblet-squat', name: 'Goblet squat', slot: 'legs', art: 'goblet-squat', needs: ['dumbbells', 'kettlebell'], weighted: true, loads: ['knees', 'back', 'hips', 'wrists'],
    gives: 'getting up and down', setup: 'Hold one weight close to your chest.', cues: ['Sit down between your heels', 'Push the floor away to stand'],
    plain: 'A squat, holding one weight' },
  { id: 'sit-stand', name: 'Sit to stand', slot: 'legs', art: 'sit-stand', needs: ['chair', 'bench'], weighted: false, loads: [],
    gives: 'getting up from a chair', setup: 'Put a sturdy chair against a wall.', cues: ['Lean forward, then stand tall', 'Lower slowly until you touch the seat'],
    kinder: 'the seat is there to catch you', outdoors: { setup: 'Use a bench that won’t move.' }, gym: { setup: 'Use a bench or box that won’t slide.' } },
  { id: 'half-squat', name: 'Half squat', slot: 'legs', art: 'squat', needs: [], weighted: false, loads: [],
    gives: 'getting up and down', setup: 'Stand near something steady.', cues: ['Sit back a little way', 'Only go as low as feels good'],
    kinder: 'you stay high, and stop where it feels good', outdoors: { setup: 'Stand by a railing or a tree.' }, gym: { setup: 'Stand by a rack or a wall.' } },
  { id: 'counter-push', name: 'Counter push-up', slot: 'push', art: 'counter-push', needs: [], weighted: false, loads: ['wrists', 'shoulders'],
    gives: 'pushing doors and strollers', setup: 'Hands on a counter that won’t move.', cues: ['Keep one long line, head to heels', 'Bring your chest to the edge, then press'], braces: true,
    outdoors: { name: 'Railing push-up', setup: 'Hands on a railing or bench that won’t move.' }, gym: { name: 'Raised push-up', setup: 'Hands on a bar or box that won’t move.' } },
  { id: 'floor-press', name: 'Floor press', slot: 'push', art: 'floor-press', needs: ['dumbbells'], weighted: true, loads: ['floor', 'shoulders', 'wrists'],
    gives: 'pushing and lifting', setup: 'Lie on your back, knees bent, a weight in each hand.', cues: ['Palms face each other', 'Press up, then lower until your arms touch down'] },
  { id: 'wall-push', name: 'Wall push-up', slot: 'push', art: 'wall-push', needs: [], weighted: false, loads: ['wrists'],
    gives: 'pushing doors and strollers', setup: 'Stand an arm’s length from a wall.', cues: ['Hands at chest height', 'Bend your elbows, then press away'],
    kinder: 'standing up, the wall takes most of your weight', outdoors: { name: 'Tree push-up', setup: 'Stand an arm’s length from a sturdy tree or wall.' } },
  { id: 'deadlift', name: 'Romanian deadlift', slot: 'hips', art: 'deadlift', needs: ['dumbbells', 'kettlebell'], weighted: true, loads: ['back', 'hips', 'wrists'],
    gives: 'picking things up', setup: 'Stand tall with the weight in front of your legs.', cues: ['Send your hips back to an imaginary wall', 'Keep the weight close to your legs'],
    plain: 'A slow bow and stand, holding a weight' },
  { id: 'hip-hinge', name: 'Hip hinge', slot: 'hips', art: 'hinge', needs: [], weighted: false, loads: [],
    gives: 'bending without rounding', setup: 'Hands on your hips, knees soft.', cues: ['Send your hips back', 'Stand up by squeezing your glutes'],
    kinder: 'no weight, and only as far as feels good' },
  { id: 'bridge', name: 'Hip bridge', slot: 'hips', art: 'bridge', needs: [], weighted: false, loads: ['floor'],
    gives: 'strong hips for stairs', setup: 'Lie on your back with your knees bent.', cues: ['Press through your heels', 'Lift until your knees, hips and shoulders line up'],
    kinder: 'you’re lying down the whole time' },
  { id: 'one-arm-row', name: 'One-arm row', slot: 'pull', art: 'row', needs: ['dumbbells', 'kettlebell'], weighted: true, loads: ['back', 'wrists'],
    gives: 'carrying bags', setup: 'Rest one hand on something steady.', cues: ['Pull your elbow to your back pocket', 'Lower it slowly'],
    sides: true },
  { id: 'band-pull', name: 'Seated band pull', slot: 'pull', art: 'seated-pull', needs: ['bands'], weighted: false, loads: [],
    gives: 'standing taller', setup: 'Sit tall with the band around your feet.', cues: ['Pull your elbows back', 'Let the band go slowly'],
    kinder: 'you’re sitting, and nothing is heavy', outdoors: { setup: 'Sit on a bench with the band around your feet.' } },
  { id: 'towel-pull', name: 'Seated towel pull', slot: 'pull', art: 'seated-pull', needs: [], weighted: false, loads: [],
    gives: 'standing taller', setup: 'Sit on something steady and loop a towel around one foot.', cues: ['Pull back while your foot pushes away', 'Keep breathing as you pull'],
    kinder: 'you’re sitting, and you decide how hard to pull', outdoors: { setup: 'Sit on a bench and loop a towel around one foot.' } },
  { id: 'calf-raise', name: 'Calf raise', slot: 'ankles', art: 'calf-raise', needs: [], weighted: false, loads: [],
    gives: 'steadier steps', setup: 'Fingertips on a counter or wall.', cues: ['Rise onto your toes', 'Count to three on the way down'],
    kinder: 'your fingertips stay on something steady', outdoors: { setup: 'Fingertips on a railing or a tree.' }, gym: { setup: 'Fingertips on a rack or a wall.' } },
  { id: 'march', name: 'Slow march', slot: 'march', art: 'march', needs: [], weighted: false, loads: ['balance', 'hips'],
    gives: 'stairs and curbs', setup: 'Stand tall beside a counter.', cues: ['Lift one knee, then pause', 'Set it down without a sound'], unit: 'steps',
    outdoors: { setup: 'Stand tall beside a railing.' }, gym: { setup: 'Stand tall beside a wall or a rack.' } },
  { id: 'seated-march', name: 'Seated march', slot: 'march', art: 'seated-march', needs: ['chair', 'bench'], weighted: false, loads: [],
    gives: 'stairs and curbs', setup: 'Sit tall near the front of the seat.', cues: ['Lift one knee at a time', 'Keep your chest tall'], unit: 'steps',
    kinder: 'you’re sitting down' },
  { id: 'dead-bug', name: 'Dead bug', slot: 'middle', art: 'dead-bug', needs: [], weighted: false, loads: ['floor'],
    gives: 'a steady middle', setup: 'Lie on your back, arms up, knees over hips.', cues: ['Reach one arm and the other leg away', 'Keep your back heavy on the floor'],
    sides: true, plain: 'On your back, reaching an arm and a leg' },
  { id: 'counter-plank', name: 'Counter plank', slot: 'middle', art: 'counter-plank', needs: [], weighted: false, loads: ['shoulders'],
    gives: 'a steady middle', setup: 'Forearms on a counter, feet back.', cues: ['One long line, head to heels', 'Keep breathing'], unit: 'seconds',
    kinder: 'you’re leaning, not lying', outdoors: { name: 'Railing plank', setup: 'Forearms on a sturdy railing or bench, feet back.' }, gym: { name: 'Raised plank', setup: 'Forearms on a bench or box, feet back.' } },
  { id: 'carry', name: 'Suitcase carry', slot: 'carry', art: 'carry', needs: ['dumbbells', 'kettlebell'], weighted: true, loads: ['back', 'balance', 'wrists'],
    gives: 'carrying groceries', setup: 'Hold a weight at your side.', cues: ['Walk tall, don’t lean', 'Slow, quiet steps'], unit: 'steps',
    sides: true, plain: 'A walk with a weight in one hand' },
];
export const moveById = (id: string): Move | undefined => MOVES.find((m) => m.id === id);

/** A name in the middle of a sentence. Romanian keeps its capital. */
export const inSentence = (move: Move): string => (move.name.startsWith('Romanian') ? move.name : move.name.toLowerCase());

const hasKit = (move: Move, kit: readonly Kit[]) => move.needs.length === 0 || move.needs.some((k) => kit.includes(k));
const suits = (move: Move, a: Answers) => !move.loads.some((area) => a.ease?.includes(area));
/** While something needs checking first, nothing is loaded with a weight, and a sore back holds no long lines. */
const settled = (move: Move, a: Answers) => !needsCare(a) || !(move.weighted || (move.braces && a.ease?.includes('back')));
/** The same move, with words for where the person will be. */
const placed = (move: Move, a: Answers): Move => ({ ...move, ...(a.place === 'out' ? move.outdoors : a.place === 'gym' ? move.gym : undefined) });
/**
 * What could fill a slot, best first. Someone training most weeks gets the weighted version whenever they have the weight;
 * someone new learns the shape with nothing in their hands, and the weighted one is a swap away.
 */
function ranked(slot: Slot, a: Answers): Move[] {
  // "Kind to my joints" means supported and unweighted first, whatever the experience; a weight is one swap away.
  const rank = (m: Move) => (a.goal === 'joints' ? (m.weighted ? 1 : 0) : a.experience === 'regular' ? (m.weighted ? 0 : 1) : a.experience === 'new' && slot !== 'pull' ? (m.weighted ? 1 : 0) : 0);
  return MOVES.filter((m) => m.slot === slot && hasKit(m, a.kit)).sort((x, y) => rank(x) - rank(y));
}

/** Which slots come first for each reason. The number that fit depends on the time. */
const ORDER: Record<Goal, readonly Slot[]> = {
  everyday: ['legs', 'push', 'pull', 'ankles', 'hips', 'march', 'carry', 'middle'],
  joints: ['legs', 'pull', 'hips', 'ankles', 'push', 'middle', 'march'],
  family: ['legs', 'hips', 'push', 'pull', 'carry', 'march', 'middle', 'ankles'],
  muscle: ['legs', 'push', 'pull', 'hips', 'middle', 'carry', 'ankles'],
  comeback: ['legs', 'push', 'ankles', 'pull', 'hips', 'march', 'middle'],
};
const SHAPE: Record<Minutes, { moves: number; sets: number }> = {
  10: { moves: 3, sets: 1 }, 20: { moves: 4, sets: 2 }, 30: { moves: 6, sets: 2 }, 45: { moves: 7, sets: 3 },
};
/** Time budget: three easy minutes to warm up, then about two minutes a set with its rest. */
const WARM_UP = 3;
const PER_SET = 2;

export type SetPlan = Readonly<{ count: number; /** kg; null is bodyweight, or a light weight chosen on the day. */ load: number | null }>;
export type PlannedMove = Readonly<{ slot: Slot; move: Move; sets: readonly SetPlan[]; why: string; swaps: readonly Move[]; swapped: boolean; /** What an unnamed weight should feel like. */ feel: 'light' | 'challenging' }>;
export type Edits = Readonly<{ swaps: Readonly<Partial<Record<Slot, string>>>; sets: Readonly<Record<string, readonly SetPlan[]>> }>;
export const NO_EDITS: Edits = { swaps: {}, sets: {} };
export type Plan = Readonly<{ name: string; moves: readonly PlannedMove[]; minutes: number; reason: string; held: readonly string[];
  /** What the plan did about sore spots, or why it is shorter than asked. Null when there is nothing to say. */
  gentle: string | null; shorter: string | null;
  /** The other workout, for people who train often enough to want one. Null: the same one each time. */
  second: readonly Move[] | null }>;

const PLAN_NAME: Record<Goal, string> = {
  everyday: 'Everyday strength', joints: 'Steady and supported', family: 'Strength for family life', muscle: 'Building strength', comeback: 'Back to strength',
};
const VERB: Record<Slot, string> = {
  legs: 'standing up', push: 'pushing', hips: 'bending', pull: 'pulling', carry: 'carrying', ankles: 'steady steps', march: 'climbing stairs', middle: 'holding steady',
};
/** One line about the whole workout, made from the moves that are really in it. */
function reasonFor(a: Answers, moves: readonly PlannedMove[]): string {
  if (a.goal === 'muscle') return 'The big moves first, while you’re fresh, with room to add more.';
  if (a.goal === 'comeback') return a.minutes === 10 ? 'Short on purpose, so it’s easy to repeat.' : 'A gentle way back in, at a pace you can repeat.';
  if (a.goal === 'joints') return moves.some((m) => m.move.weighted) ? 'Steady moves that work the muscles around your joints.' : 'Slow, supported moves that work the muscles around your joints.';
  const does = join(moves.slice(0, 4).map((m) => VERB[m.slot]));
  return `${does.charAt(0).toUpperCase()}${does.slice(1)}: ${a.goal === 'family' ? 'what a day with family asks of you.' : 'the things a day asks of you.'}`;
}
/** "4 moves", "1 move". */
export const movesText = (count: number): string => `${count} ${count === 1 ? 'move' : 'moves'}`;

/** While something is new, severe or getting worse, movements that load it wait for a clinician's advice. */
export const needsCare = (a: Answers): boolean => (a.ease?.length ?? 0) > 0 && (a.worsening === 'yes' || a.worsening === 'unsure');
/** The follow-up is for bodies, not floors: it is asked once any body area is chosen. */
export const needsCheck = (a: Answers): boolean => a.worsening === null && !!a.ease?.some((area) => area !== 'floor');
/** Everything in a slot that can touch these areas at all, so "wait" is generous. */
const TOUCHES: Record<Exclude<Area, 'floor'>, readonly Slot[]> = {
  knees: ['legs', 'march'], back: ['hips', 'pull', 'carry', 'middle'], shoulders: ['push', 'pull', 'carry', 'middle'],
  wrists: ['push', 'pull', 'carry', 'middle'], hips: ['legs', 'hips', 'march', 'middle'], balance: ['march', 'carry', 'ankles'],
};

const listed = (names: readonly string[], most: number) => (names.length > most ? `${names.slice(0, most).join(', ')} and more` : join(names));
/** What was done about sore spots, said so it reads well for a knee, for balance and for the floor. */
function gentleLine(a: Answers, out: readonly string[]): string | null {
  if (!a.ease?.length) return null;
  const body = a.ease.filter((x) => x !== 'floor'), floor = a.ease.includes('floor');
  const did = out.length ? `we left out ${listed(out, 2)}` : '';
  if (!body.length) return did ? `Nothing on the floor: ${did}.` : 'No getting down to the floor in this plan.';
  const lead = body.length === 1 && body[0] === 'balance' ? 'Steady support for your balance' : `Easy on your ${areaPhrase(body)}`;
  return `${lead}: ${did || 'every move here already suits'}.${floor ? ' Nothing on the floor.' : ''}`;
}

export function buildPlan(a: Answers, edits: Edits = NO_EDITS): Plan {
  const waiting = new Set<Slot>(needsCare(a) ? (a.ease ?? []).flatMap((area) => (area === 'floor' ? [] : TOUCHES[area])) : []);
  const shape = SHAPE[a.minutes];
  const setCount = shape.sets === 3 && a.experience === 'new' ? 2 : shape.sets;
  const moves: PlannedMove[] = [];
  const out: string[] = [];
  const wait: string[] = [];
  for (const slot of ORDER[a.goal]) {
    if (moves.length >= shape.moves) break;
    const able = ranked(slot, a);
    if (waiting.has(slot)) { if (able.length) wait.push(inSentence(placed(able[0], a))); continue; }
    const fits = able.filter((m) => suits(m, a) && settled(m, a));
    if (able.length && fits[0] !== able[0]) (needsCare(a) ? wait : out).push(inSentence(placed(able[0], a)));
    if (!fits.length) continue;
    const picked = fits.find((m) => m.id === edits.swaps[slot]);
    const move = picked ?? fits[0];
    moves.push({
      slot, move: placed(move, a), sets: edits.sets[move.id] ?? defaultSets(move, a, setCount), why: whyFor(move, a), feel: a.experience === 'regular' && a.goal !== 'joints' ? 'challenging' : 'light',
      swaps: fits.filter((m) => m !== move).map((m) => placed(m, a)), swapped: !!picked && picked !== fits[0],
    });
  }
  const sets = moves.reduce((n, m) => n + m.sets.length, 0);
  const minutes = WARM_UP + sets * PER_SET;
  // Three days or more, and not brand new: a second workout made from the other good choices, if there are enough of them.
  const other = moves.map((m) => m.swaps[0] ?? m.move);
  const varied = a.days >= 3 && a.experience !== 'new' && other.filter((m, i) => m.id !== moves[i].move.id).length >= 2;
  const areas = areaPhrase(a.ease);
  return {
    name: PLAN_NAME[a.goal], moves, minutes, reason: reasonFor(a, moves),
    held: waiting.size ? AREAS.filter((x) => x.id !== 'floor' && a.ease?.includes(x.id)).map((x) => x.label.toLowerCase()) : [],
    gentle: needsCare(a) ? (wait.length ? `Waiting until you’ve been seen: ${listed(wait, 3)}.` : null) : gentleLine(a, out),
    shorter: !moves.length || a.minutes - minutes < 6 ? null
      : waiting.size ? `Shorter than ${a.minutes} minutes while some moves wait.`
      : a.experience === 'new' ? `You have ${a.minutes} minutes. We start with less while it’s new.`
      : `You have ${a.minutes} minutes. This is what fits ${areas ? 'what you have and what you’re going easy on' : 'the equipment you have'}. Add a set to any move for more.`,
    second: varied ? other : null,
  };
}

/** New people begin at 8, regulars at 12: the two ends of the range explained in the app. */
const REPETITIONS: Record<Experience, number> = { new: 8, returning: 10, regular: 12 };
function defaultSets(move: Move, a: Answers, count: number): SetPlan[] {
  const reps = move.unit ? (a.experience === 'regular' ? 30 : 20) : REPETITIONS[a.experience];
  return Array.from({ length: count }, () => ({ count: reps, load: null }));
}

/** One reason per movement, tied to an answer where there is one. */
function whyFor(move: Move, a: Answers): string {
  const area = AREAS.find((x) => a.ease?.includes(x.id) && (x.id === 'floor' ? ranked(move.slot, a).some((m) => m.loads.includes('floor')) : TOUCHES[x.id].includes(move.slot)));
  if (area && move.kinder) return `${area.id === 'floor' ? 'No getting down to the floor' : area.id === 'balance' ? 'Steady for your balance' : `Easy on ${area.word.replace(/^my /, 'your ')}`}: ${move.kinder}.`;
  if (move.weighted) return `Uses your ${toolFor(move, a.kit) === 'kettlebell' ? 'kettlebell' : 'dumbbells'}. Good for ${move.gives}.`;
  if (a.experience === 'new' && ranked(move.slot, a).some((m) => m.weighted)) return `Good for ${move.gives}. Learn it like this first; your weights can come later.`;
  return `Good for ${move.gives}.`;
}

const SEATED = new Set<MoveArt>(['sit-stand', 'seated-pull', 'seated-march']);
const LEANING = new Set<MoveArt>(['counter-push', 'counter-plank', 'calf-raise', 'march', 'squat']);
/** What to have to hand: only what these moves use, not everything the person owns. */
export function fetchList(plan: Plan, a: Answers): string {
  const uses = (id: Kit) => a.kit.includes(id) && plan.moves.some(({ move }) => (id === 'dumbbells' || id === 'kettlebell' ? toolFor(move, a.kit) === (id === 'dumbbells' ? 'dumbbell' : 'kettlebell') : move.needs.includes(id) || (id === 'chair' && move.id === 'towel-pull')));
  const seat = KIT.filter((k) => uses(k.id)).filter((k, _, all) => k.id !== 'bench' || !all.some((x) => x.id === 'chair'));
  const words = seat.map((k) => k.word);
  if (plan.moves.some((m) => m.move.id === 'towel-pull')) words.push('a towel');
  if (a.place === 'out') {
    const seated = plan.moves.some(({ move }) => SEATED.has(move.art)), rail = plan.moves.some(({ move }) => LEANING.has(move.art));
    const find = [seated ? 'a bench' : '', rail ? 'a sturdy railing' : ''].filter(Boolean);
    const bring = words.filter((w) => w !== 'a bench');
    return `${find.length ? `Find ${join(find)} that won’t move. ` : ''}${bring.length ? `Bring ${join(bring)}.` : ''}`.trim() || 'You don’t need to bring anything.';
  }
  return words.length ? `Have ${join(words)} nearby.` : 'You don’t need to fetch anything.';
}

/** The first three minutes, already counted in the time. */
export function warmUp(a: Answers): Readonly<{ name: string; how: string; art: MoveArt; minutes: number; /** Shown as a resting pose: what is asked for is smaller than the drawn movement. */ hold: boolean }> {
  const has = (...areas: Area[]) => areas.some((x) => a.ease?.includes(x));
  const base = { name: 'Easy warm-up', minutes: WARM_UP };
  if (needsCare(a)) {
    // Nothing that is waiting to be checked is warmed up either.
    const legs = has('knees', 'hips', 'back', 'balance') ? 'Sit comfortably and circle your ankles' : 'March on the spot';
    const arms = !has('shoulders') ? 'roll your shoulders' : !has('wrists') ? 'open and close your hands' : 'take a few slow breaths';
    const seated = legs.startsWith('Sit');
    return { ...base, how: `${legs}, then ${arms}.`, art: seated ? 'seated-march' : 'march', hold: seated };
  }
  const seated = has('knees', 'hips', 'balance') && (a.kit.includes('chair') || a.kit.includes('bench'));
  return { ...base, how: seated ? 'March your feet while sitting, then roll your shoulders.' : 'March on the spot, then roll your shoulders.', art: seated ? 'seated-march' : 'march', hold: false };
}

export function countLabel(move: Move, set: SetPlan): string {
  return move.unit ? `${set.count} ${move.unit}` : String(set.count);
}
/** "2 sets of 10 · bodyweight"; a range when sets differ. */
export function doseLabel(p: PlannedMove, unit: LoadUnit = 'kg'): string {
  const counts = p.sets.map((s) => s.count);
  const low = Math.min(...counts), high = Math.max(...counts);
  const count = `${low === high ? low : `${low}–${high}`}${p.move.unit ? ` ${p.move.unit}` : ''}`;
  const loads = p.sets.map((s) => s.load).filter((l): l is number => l !== null);
  const top = loads.length ? loadLabel(Math.max(...loads), unit) : '';
  const load = !p.move.weighted ? 'bodyweight' : loads.length && loads.length < p.sets.length ? 'different weights' : top ? `${loadLabel(Math.min(...loads), unit) === top ? '' : 'up to '}${top}` : p.feel === 'light' ? 'a light weight' : 'challenging';
  return `${p.sets.length} ${p.sets.length === 1 ? 'set' : 'sets'} of ${count}${p.move.sides ? ' each side' : ''} · ${load}`;
}
export type LoadUnit = 'kg' | 'lb';
const KG_PER_LB = 0.45359237;
export function loadLabel(kg: number, unit: LoadUnit): string {
  return unit === 'kg' ? `${Math.round(kg * 2) / 2} kg` : `${Math.round(kg / KG_PER_LB)} lb`;
}
/** One step on the weight control: 5 lb or 2 kg, starting where that person is likely to. Below one step, "you pick" returns. */
export function stepLoad(load: number | null, by: 1 | -1, unit: LoadUnit, feel: PlannedMove['feel'] = 'light'): number | null {
  const step = unit === 'kg' ? 2 : 5 * KG_PER_LB;
  if (load === null) return by < 0 ? null : step * (feel === 'light' ? 1 : unit === 'kg' ? 4 : 3);
  const next = load + by * step;
  return next < step * 0.75 ? null : Math.min(next, 200);
}

/* ---------------- the week ---------------- */

export const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'] as const;
/** Days from the first workout, with a rest day between wherever the week allows. */
const SPREAD: Record<Days, readonly number[]> = { 1: [0], 2: [0, 3], 3: [0, 2, 4], 4: [0, 2, 4, 6], 5: [0, 1, 3, 4, 6] };

export type Upcoming = Readonly<{ offset: number; weekday: Weekday; label: string }>;
/** The coming workouts, starting `first` days from today (0 today, 1 tomorrow). */
export function upcoming(days: Days, today: Weekday, first: number): Upcoming[] {
  return SPREAD[days].map((gap) => {
    const offset = first + gap;
    const weekday = ((today + offset) % 7) as Weekday;
    return { offset, weekday, label: offset === 0 ? 'Today' : offset === 1 ? 'Tomorrow' : WEEKDAYS[weekday] };
  });
}

/* ---------------- asked later ---------------- */

export const LATER: readonly { ask: string; when: string }[] = [
  { ask: 'Which weights you have', when: 'The first time you pick one up' },
  { ask: 'If you’d like a reminder', when: 'After your first workout' },
  { ask: 'How your coach should talk', when: 'When you first ask the coach something' },
  { ask: 'Height and weight', when: 'Only if you turn on something that uses them' },
  { ask: 'An account', when: 'When you want to keep this plan somewhere safe' },
];

/** What the figure holds: something the person has. Floor moves are drawn on a mat even when small. */
export function toolFor(move: Move, kit: readonly Kit[]): 'dumbbell' | 'kettlebell' | 'band' | 'towel' | undefined {
  if (move.id === 'towel-pull') return 'towel';
  if (move.id === 'band-pull') return 'band';
  if (!move.weighted) return undefined;
  const bell = kit.includes('kettlebell') && move.needs.includes('kettlebell');
  return bell && (move.id === 'deadlift' || move.id === 'carry' || !kit.includes('dumbbells')) ? 'kettlebell' : 'dumbbell';
}
export const onFloor = (move: Move): boolean => move.loads.includes('floor');

/** The same answers as single words, for the row on the plan where there is no sentence around them. */
export function chipFor(field: Field, a: Answers): string {
  if (field === 'goal') return GOALS.find((g) => g.id === a.goal)?.label ?? '';
  if (field === 'experience') return EXPERIENCES.find((e) => e.id === a.experience)?.label ?? '';
  if (field === 'ease') return a.ease === null ? 'Sore spots: none mentioned' : a.ease.length ? `Easy on ${wordFor('ease', a)}` : 'Nothing’s sore';
  const word = field === 'days' ? `${wordFor(field, a)} a week` : wordFor(field, a);
  return word.charAt(0).toUpperCase() + word.slice(1);
}

/** What an edit just did, in a line or two: the biggest differences first, and never "nothing changed" when something did. */
export function describeChange(had: Pick<Plan, 'moves' | 'minutes' | 'second'>, has: Pick<Plan, 'moves' | 'minutes' | 'second'>): Readonly<{ text: string; fresh: readonly string[] }> {
  const added = has.moves.filter((m) => !had.moves.some((h) => h.move.id === m.move.id)).map((m) => m.move);
  const gone = had.moves.filter((m) => !has.moves.some((h) => h.move.id === m.move.id)).map((m) => m.move);
  const pairs = has.moves.flatMap((m) => { const before = had.moves.find((h) => h.move.id === m.move.id); return before ? [[before, m] as const] : []; });
  const most = (from: number, to: number) => (to > from ? `up from ${from}` : `down from ${from}`);
  const sets = pairs.find(([x, y]) => x.sets.length !== y.sets.length);
  const reps = pairs.find(([x, y]) => !y.move.unit && x.sets[0].count !== y.sets[0].count);
  // One or two are named. A straight trade names both sides; past that, the "New" tags on the rows say the rest.
  const came = added.length > 2 ? `${added.length} new moves.` : added.length ? `Added ${join(added.map(inSentence))}.` : '';
  const went = gone.length > 2 ? `${gone.length} moves out.` : gone.length ? `Took out ${join(gone.map(inSentence))}.` : '';
  if (!has.moves.length) return { text: 'Every move waits for now.', fresh: [] };
  const bits = [
    came && (added.length + gone.length > 2 || !went) ? came : [came, went].filter(Boolean).join(' '),
    has.minutes !== had.minutes ? `Now about ${has.minutes} minutes.` : '',
    reps ? `Now ${reps[1].sets[0].count} of each, ${most(reps[0].sets[0].count, reps[1].sets[0].count)}.` : '',
    sets ? `Now ${sets[1].sets.length} ${sets[1].sets.length === 1 ? 'set' : 'sets'} of each, ${most(sets[0].sets.length, sets[1].sets.length)}.` : '',
    !had.second && has.second ? 'A second workout takes turns with it.' : had.second && !has.second ? 'The same workout each time.' : '',
    !added.length && !gone.length && has.moves.some((m, i) => m.move.id !== had.moves[i].move.id) ? 'Same moves, in a new order.' : '',
  ].filter(Boolean);
  return { text: bits.length ? bits.slice(0, 2).join(' ') : 'Noted. The moves still suit you, so they stay.', fresh: added.map((m) => m.id) };
}

/** Two people share the demonstrations. Each move keeps its person wherever it is shown. */
const HIS = new Set(['goblet-squat', 'counter-push', 'floor-press', 'one-arm-row', 'calf-raise', 'dead-bug', 'carry', 'half-squat']);
export const whoFor = (move: Pick<Move, 'id'>): 'one' | 'two' => (HIS.has(move.id) ? 'two' : 'one');
