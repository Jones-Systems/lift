// Better together: the steps, the answers and the pure rules behind them. Company comes first and changes who is
// around the plan, never the plan itself. The first workout is built only from answers the person gave, every
// change can be explained, and nothing here is stored or sent. Age, height and weight are not asked because the
// first plan does not use them.
import { DAY_KEYS, DAY_NAMES, type DayKey } from '../shared/controls/model';
import { AREAS, EXPERIENCE, MAX_GOALS, areasPhrase, type InjuryArea } from '../onboarding/model';
import type { MoveFigure } from './art/Mover';
import type { PersonId } from './art/cast';
import type { LookName } from './tokens';

export { DAY_KEYS, DAY_NAMES, MAX_GOALS, type DayKey };

/* ---------------- steps ---------------- */

export type StepId =
  | 'welcome' | 'company' | 'sharing' | 'note' | 'goal' | 'experience' | 'week' | 'place' | 'care' | 'care-check' | 'care-pause'
  | 'feel' | 'look' | 'plan' | 'invite' | 'keep' | 'door' | 'arrive';

export type Company = 'friend' | 'group' | 'solo';
export type Relation = 'partner' | 'friend' | 'parent' | 'child' | 'sibling' | 'other';
export type GroupKind = 'company' | 'nudge';
export type ShareKey = 'moved' | 'days' | 'cheers';
export type NoteId = 'small' | 'gentle' | 'song' | 'yours';
export type GoalId = 'less-pain' | 'stronger' | 'keep-up-family' | 'independent' | 'build-muscle';
export type Experience = 'new' | 'returning' | 'regular';
export type Minutes = 20 | 35 | 45;
export type Place = 'home' | 'gym' | 'both';
export type Kit = 'dumbbells' | 'kettlebell' | 'bands' | 'machines' | 'body';
export type CareArea = InjuryArea | 'balance';
export type Worsening = 'no' | 'yes' | 'unsure';
export type Floor = 'easy' | 'slow' | 'no';
export type Bag = 'light' | 'steady' | 'strong';
export type Unit = 'kg' | 'lb';
export type InviteChoice = 'send' | 'later';

export type Answers = Readonly<{
  company: Company | null;
  relation: Relation;
  groupKind: GroupKind | null;
  /** Everything starts private. These are previews until `agreed` is set by an explicit yes. */
  share: Readonly<Record<ShareKey, boolean>>;
  /** The separate, explicit yes to sharing. Cleared whenever who or what changes. */
  agreed: boolean;
  /** A separate yes to naming the together days in the invitation. */
  suggest: boolean;
  /** Who stands for you, and for the person coming along, in the pictures. Only pictures: nothing else follows from it. */
  me: PersonId;
  mate: PersonId | null;
  note: NoteId | null;
  goals: readonly GoalId[];
  experience: Experience | null;
  days: readonly DayKey[];
  together: readonly DayKey[];
  minutes: Minutes;
  place: Place | null;
  kit: readonly Kit[];
  care: readonly CareArea[];
  /** True once "Nothing right now" is chosen, so an empty list is an answer and not a skip. */
  careNone: boolean;
  worsening: Worsening | null;
  floor: Floor | null;
  bag: Bag | null;
  unit: Unit;
  look: LookName;
  invite: InviteChoice | null;
  /** Slot → chosen alternative, set by "Swap" on the plan. */
  swaps: Readonly<Partial<Record<Slot, MoveFigure>>>;
}>;

export const EMPTY: Answers = {
  company: null, relation: 'friend', groupKind: null, share: { moved: false, days: false, cheers: false }, agreed: false, suggest: false, me: 'coral', mate: null, note: null,
  goals: [], experience: null, days: ['mon', 'wed', 'fri'], together: [], minutes: 35, place: null, kit: [],
  care: [], careNone: false, worsening: null, floor: null, bag: null, unit: 'kg', look: 'standard', invite: null, swaps: {},
};

/** The steps this person will see. Company and sore spots change the path; going back never loses an answer. */
export function pathFor(a: Answers): StepId[] {
  const care: StepId[] = a.care.length ? (a.worsening && a.worsening !== 'no' ? ['care', 'care-check', 'care-pause'] : ['care', 'care-check']) : ['care'];
  return [
    'welcome', 'company', a.company === 'solo' ? 'note' : 'sharing', 'goal', 'experience', 'week', 'place', ...care,
    'feel', 'look', 'plan', ...(a.company === 'friend' || a.company === 'group' ? ['invite' as const] : []), 'keep', 'door', 'arrive',
  ];
}

export const QUESTION_COUNT = 9;
const QUESTION: Partial<Record<StepId, number>> = {
  company: 1, sharing: 2, note: 2, goal: 3, experience: 4, week: 5, place: 6, care: 7, 'care-check': 7, 'care-pause': 7, feel: 8, look: 9,
};
export const questionNumber = (step: StepId): number | null => QUESTION[step] ?? null;

/** How much of the band is woven: 0 at welcome, 1 when the plan is ready. */
export function woven(step: StepId): number {
  if (step === 'welcome') return 0;
  const n = QUESTION[step];
  return n ? n / (QUESTION_COUNT + 1) : 1;
}

export const STEP_NAME: Record<StepId, string> = {
  welcome: 'Welcome', company: 'Your company', sharing: 'What they’d see', note: 'A note to you', goal: 'What it’s for', experience: 'Where you’re starting',
  week: 'Your days', place: 'Your place', care: 'Going gently', 'care-check': 'Going gently', 'care-pause': 'Going gently', feel: 'What feels right',
  look: 'Easy on the eyes', plan: 'Your plan', invite: 'Your company', keep: 'Keep your plan', door: 'First day', arrive: 'All set',
};

export function stepReady(step: StepId, a: Answers): { ready: boolean; reason?: string } {
  const need = (ok: boolean, reason: string) => (ok ? { ready: true } : { ready: false, reason });
  switch (step) {
    case 'company': return need(!!a.company, 'Pick whichever feels right today. You can change it later.');
    case 'sharing': return need(a.company !== 'group' || !!a.groupKind, 'Pick the kind of group you’d enjoy.');
    case 'note': return need(!!a.note, 'Pick a line you’d like to hear.');
    case 'goal': return need(a.goals.length > 0, 'Pick one, or up to three.');
    case 'experience': return need(!!a.experience, 'Pick the one that sounds most like you.');
    case 'week': return need(a.days.length >= 1, 'Pick at least one day.');
    case 'place': return need(!!a.place && a.kit.length > 0, a.place ? 'Pick what you have, or “Just my body”.' : 'Pick where you’ll usually be.');
    case 'care': return need(a.care.length > 0 || a.careNone, 'Pick any that apply, or “Nothing right now”.');
    case 'care-check': return need(!!a.worsening, 'Pick the closest answer.');
    default: return { ready: true };
  }
}

/** Applies an answer. Changing who or what is shared always takes back an earlier yes. */
export function answer(a: Answers, patch: Partial<Answers>): Answers {
  // Naming someone else brings their own picture back.
  const next = { ...a, ...patch, ...('relation' in patch ? { mate: null } : null) };
  const shareChanged = 'share' in patch || 'company' in patch || 'relation' in patch || 'groupKind' in patch;
  if (shareChanged && !('agreed' in patch)) return { ...next, agreed: false, suggest: false, invite: null };
  if ('days' in patch) return { ...next, together: next.together.filter((d) => next.days.includes(d)), suggest: false, agreed: next.share.days ? false : next.agreed };
  if ('together' in patch) return { ...next, suggest: false };
  if ('care' in patch) return { ...next, worsening: next.care.length && a.care.every((x) => next.care.includes(x)) && next.care.length === a.care.length ? next.worsening : null };
  return next;
}

/** Steps with a visible way past. */
export const SKIPPABLE: ReadonlySet<StepId> = new Set<StepId>(['note', 'care', 'feel']);

/* ---------------- company ---------------- */

export const COMPANY: readonly { id: Company; title: string; brief: string; line: string; faces: readonly PersonId[] }[] = [
  { id: 'friend', title: 'Someone I know', brief: 'Two plans, one good habit', line: 'You each get your own plan. Same days if you like, never the same weights.', faces: ['coral', 'plum'] },
  { id: 'group', title: 'A small group', brief: 'Cheers, never rankings', line: 'A few people who cheer each other on. No rankings, no comparing.', faces: ['fern', 'coral', 'marigold'] },
  { id: 'solo', title: 'On my own', brief: 'The same full plan, your pace', line: 'Your own good company. The same full plan, at your own pace.', faces: ['coral'] },
];

export const RELATIONS: readonly { id: Relation; label: string; noun: string; person: PersonId }[] = [
  { id: 'friend', label: 'A friend', noun: 'your friend', person: 'plum' },
  { id: 'partner', label: 'My partner', noun: 'your partner', person: 'sky' },
  { id: 'parent', label: 'A parent', noun: 'your parent', person: 'marigold' },
  { id: 'child', label: 'Son or daughter', noun: 'your son or daughter', person: 'fern' },
  { id: 'sibling', label: 'Brother or sister', noun: 'your brother or sister', person: 'sky' },
  { id: 'other', label: 'Someone else', noun: 'your person', person: 'plum' },
];
export const relationOf = (a: Answers) => RELATIONS.find((r) => r.id === a.relation) ?? RELATIONS[0];
/** The person drawn beside you. */
export const mateOf = (a: Answers): PersonId => a.mate ?? relationOf(a).person;
/** The cast with you in the first woman's place, and her in yours, so the same face never appears twice. */
export const faceFor = (a: Answers, id: PersonId): PersonId => (id === 'coral' ? a.me : id === a.me ? 'coral' : id);
export const CAST: readonly { id: PersonId; label: string }[] = [
  { id: 'coral', label: 'Silver hair, knitted jumper' }, { id: 'sky', label: 'Short dark hair and a beard' }, { id: 'fern', label: 'Red hair, green cardigan' },
  { id: 'marigold', label: 'White hair and glasses' }, { id: 'plum', label: 'Russet headscarf' },
];
/** "your friend" or "your group"; null when going alone. */
export function companyNoun(a: Answers): string | null {
  return a.company === 'friend' ? relationOf(a).noun : a.company === 'group' ? 'your group' : null;
}

export const GROUPS: readonly { id: GroupKind; title: string; detail: string }[] = [
  { id: 'company', title: 'Kind company', detail: 'Cheers and hellos. No nudging.' },
  { id: 'nudge', title: 'A friendly nudge', detail: 'People who notice, and check in.' },
];

export const SHARES: readonly { id: ShareKey; title: string; seen: string }[] = [
  { id: 'moved', title: 'I moved today', seen: 'Moved today' },
  { id: 'days', title: 'My days', seen: 'Planning Mon, Wed, Fri' },
  { id: 'cheers', title: 'Cheers', seen: 'Cheer' },
];
export const NEVER_SHARED = ['Weights', 'Sore spots', 'Anything about your body'] as const;

export const NOTES: readonly { id: NoteId; text: string }[] = [
  { id: 'small', text: 'Small counts. Begin with one.' },
  { id: 'gentle', text: 'Go gently. You’re still going.' },
  { id: 'song', text: 'Put on a good song and see.' },
  { id: 'yours', text: 'This time is yours.' },
];
export const noteText = (a: Answers): string | null => NOTES.find((n) => n.id === a.note)?.text ?? null;

/* ---------------- questions ---------------- */

export const GOAL_LIST: readonly { id: GoalId; title: string; plan: string; change: string; because: string }[] = [
  { id: 'independent', title: 'Stay independent as I age', plan: 'Steady On', change: 'Balance work moves near the start', because: 'You want to stay independent, so steadiness comes early.' },
  { id: 'keep-up-family', title: 'Keep up with family', plan: 'Keep Up', change: 'Carrying moves near the start', because: 'You want to keep up with family, so carrying comes early.' },
  { id: 'less-pain', title: 'Move with less pain getting in the way', plan: 'Easy Does It', change: 'Fewer repeats to begin with', because: 'You want sore spots in the way less, so it starts with fewer repeats.' },
  { id: 'stronger', title: 'Get stronger', plan: 'Strong Start', change: 'One more set for your legs', because: 'You want to get stronger, so your legs get one more set.' },
  { id: 'build-muscle', title: 'Build muscle', plan: 'Build & Grow', change: 'Pulling moves near the start, with one more set', because: 'You want to build muscle, so your back gets one more set.' },
];
const goalOf = (a: Answers) => GOAL_LIST.find((g) => g.id === a.goals[0]) ?? null;
/** Every goal picked changes the workout: some bring a part forward, some change the sets. The first also names the plan. */
const GOAL_SLOT: Partial<Record<GoalId, Slot>> = { independent: 'steady', 'keep-up-family': 'carry', 'build-muscle': 'pull' };
const GOAL_NEEDS: Record<GoalId, Slot | null> = { independent: 'steady', 'keep-up-family': 'carry', stronger: 'legs', 'build-muscle': 'pull', 'less-pain': null };
export const planName = (a: Answers): string => goalOf(a)?.plan ?? 'First Steps';

export const EXPERIENCE_LIST = EXPERIENCE.map((e) => (e.value === 'regular' ? { ...e, detail: 'Ready to do a bit more' } : e));
export const MINUTE_LIST: readonly { id: Minutes; moves: number }[] = [{ id: 20, moves: 4 }, { id: 35, moves: 5 }, { id: 45, moves: 7 }];

export const PLACES: readonly { id: Place; title: string }[] = [
  { id: 'home', title: 'At home' }, { id: 'gym', title: 'At a gym' }, { id: 'both', title: 'Both' },
];
export const KITS: readonly { id: Kit; title: string }[] = [
  { id: 'dumbbells', title: 'Dumbbells' }, { id: 'kettlebell', title: 'Kettlebell' }, { id: 'bands', title: 'Bands' },
  { id: 'machines', title: 'Machines' }, { id: 'body', title: 'Just my body' },
];
export const CARE_LIST: readonly { id: CareArea; title: string }[] = [
  ...AREAS.filter((x) => x.key !== 'other').map((x) => ({ id: x.key as CareArea, title: x.label })),
  { id: 'balance', title: 'Balance' }, { id: 'other', title: 'Something else' },
];
export const CHECKS: readonly { id: Worsening; title: string }[] = [
  { id: 'no', title: 'No, it’s been like this a while' }, { id: 'yes', title: 'Yes' }, { id: 'unsure', title: 'Not sure' },
];
export const FLOORS: readonly { id: Floor; title: string }[] = [
  { id: 'easy', title: 'Easy' }, { id: 'slow', title: 'Takes a moment' }, { id: 'no', title: 'I’d rather not' },
];
export const BAGS: readonly { id: Bag; title: string }[] = [
  { id: 'light', title: 'Just a little' }, { id: 'steady', title: 'A normal shop' }, { id: 'strong', title: 'A full one' },
];

export function toggle<T>(list: readonly T[], item: T): T[] {
  return list.includes(item) ? list.filter((x) => x !== item) : [...list, item];
}
export const toggleGoal = (list: readonly GoalId[], id: GoalId): readonly GoalId[] =>
  list.includes(id) ? list.filter((x) => x !== id) : list.length < MAX_GOALS ? [...list, id] : list;
export const toggleDay = (list: readonly DayKey[], day: DayKey): DayKey[] => {
  const next = toggle(list, day);
  return DAY_KEYS.filter((d) => next.includes(d));
};
/** "Just my body" clears the equipment, and any equipment clears "Just my body". */
export const toggleKit = (list: readonly Kit[], id: Kit): Kit[] =>
  id === 'body' ? (list.includes('body') ? [] : ['body']) : toggle(list.filter((x) => x !== 'body'), id);
/** A gym starts with its usual equipment; home starts with nothing assumed. */
export const kitFor = (place: Place, kit: readonly Kit[]): readonly Kit[] =>
  place === 'home' ? kit.filter((k) => k !== 'machines') : kit.some((k) => k !== 'body') ? kit : ['dumbbells', 'machines'];

/* ---------------- the first workout ---------------- */

export type Slot = 'legs' | 'push' | 'pull' | 'hinge' | 'carry' | 'steady' | 'middle';
type Load = 'none' | 'weight' | 'band' | 'machine';
type Count = 'reps' | 'side' | 'steps';
type MoveDef = Readonly<{
  id: MoveFigure; slot: Slot; name: string; load: Load; factor?: number; needs?: readonly Kit[]; floor?: boolean; count?: Count;
  /** Areas this version loads more than its alternatives. */
  hardOn: readonly CareArea[];
  cues: readonly [string, string, string];
}>;

const MOVES: readonly MoveDef[] = [
  { id: 'goblet-squat', slot: 'legs', name: 'Goblet squat', load: 'weight', factor: 1, needs: ['dumbbells', 'kettlebell'], hardOn: ['knee', 'hip', 'lower-back', 'elbow-wrist', 'balance'],
    cues: ['Hold the weight close to your chest.', 'Sit down between your feet, heels on the floor.', 'Push the floor away to stand tall.'] },
  { id: 'sit-to-stand', slot: 'legs', name: 'Sit to stand', load: 'none', hardOn: [],
    cues: ['Sit near the front of a sturdy chair.', 'Lean forward a little, then stand up tall.', 'Lower yourself slowly, all the way.'] },
  { id: 'machine-press', slot: 'push', name: 'Seated chest press', load: 'machine', needs: ['machines'], hardOn: ['shoulder', 'neck', 'elbow-wrist'],
    cues: ['Set the handles level with your chest.', 'Press forward without locking your elbows.', 'Come back slowly.'] },
  { id: 'floor-press', slot: 'push', name: 'Floor press', load: 'weight', factor: 1, needs: ['dumbbells'], floor: true, hardOn: ['shoulder', 'neck', 'elbow-wrist'],
    cues: ['Lie down with knees bent, palms facing in.', 'Press the weights up over your chest.', 'Lower until your arms rest on the floor.'] },
  { id: 'band-press', slot: 'push', name: 'Band press', load: 'band', needs: ['bands'], hardOn: ['shoulder', 'elbow-wrist'],
    cues: ['Loop the band behind your back.', 'Press both hands forward at chest height.', 'Let them come back slowly.'] },
  { id: 'counter-press', slot: 'push', name: 'Counter push-up', load: 'none', hardOn: ['shoulder', 'elbow-wrist', 'neck'],
    cues: ['Hands on a solid counter, feet back.', 'Keep one long line from heels to head.', 'Bend your elbows, then press away.'] },
  { id: 'wall-press', slot: 'push', name: 'Wall press', load: 'none', hardOn: [],
    cues: ['Stand an arm’s length from a wall.', 'Bend your elbows and bring your chest closer.', 'Press away until your arms are long.'] },
  { id: 'machine-row', slot: 'pull', name: 'Seated row', load: 'machine', needs: ['machines'], hardOn: ['upper-back', 'elbow-wrist', 'shoulder'],
    cues: ['Sit tall with your feet braced.', 'Pull the handles towards your ribs.', 'Let your arms lengthen slowly.'] },
  { id: 'row', slot: 'pull', name: 'Supported row', load: 'weight', factor: 1, needs: ['dumbbells', 'kettlebell'], hardOn: ['lower-back', 'elbow-wrist', 'shoulder', 'upper-back'],
    cues: ['Put one hand on a chair, back long.', 'Draw your elbow towards your hip.', 'Lower the weight slowly.'] },
  { id: 'band-row', slot: 'pull', name: 'Band row', load: 'band', needs: ['bands'], hardOn: ['elbow-wrist'],
    cues: ['Fix the band to something solid at waist height.', 'Pull your elbows back past your ribs.', 'Return slowly, shoulders low.'] },
  { id: 'squeeze', slot: 'pull', name: 'Shoulder squeeze', load: 'none', hardOn: [],
    cues: ['Sit or stand tall, arms bent at your sides.', 'Gently draw your shoulder blades together.', 'Hold for a breath, then let go.'] },
  { id: 'deadlift', slot: 'hinge', name: 'Easy deadlift', load: 'weight', factor: 1.5, needs: ['dumbbells', 'kettlebell'], hardOn: ['lower-back', 'hip', 'knee', 'elbow-wrist', 'upper-back'],
    cues: ['Weights close to your legs, knees soft.', 'Send your hips back, keeping your back long.', 'Stand up by bringing your hips forward.'] },
  { id: 'bridge', slot: 'hinge', name: 'Bridge', load: 'none', floor: true, hardOn: ['neck', 'lower-back'],
    cues: ['Lie on your back, feet flat, knees bent.', 'Press through your heels and lift your hips.', 'Lower one bit at a time.'] },
  { id: 'hinge', slot: 'hinge', name: 'Hip hinge', load: 'none', hardOn: [],
    cues: ['Hands on your hips, knees soft.', 'Send your hips back as if closing a drawer.', 'Stand tall again.'] },
  { id: 'carry', slot: 'carry', name: 'One-bag carry', load: 'weight', factor: 1.5, needs: ['dumbbells', 'kettlebell'], count: 'steps', hardOn: ['shoulder', 'elbow-wrist', 'upper-back', 'lower-back', 'balance', 'ankle-foot', 'neck'],
    cues: ['Hold one weight at your side.', 'Walk tall, as if you had two.', 'Swap hands halfway.'] },
  { id: 'march', slot: 'carry', name: 'Easy march', load: 'none', count: 'steps', hardOn: [],
    cues: ['Stand near a wall or a chair.', 'Lift one knee, then the other.', 'Let your arms swing.'] },
  { id: 'calf-raise', slot: 'steady', name: 'Heel raise', load: 'none', hardOn: ['ankle-foot'],
    cues: ['Rest your hands on a chair back.', 'Rise onto the balls of your feet.', 'Lower slowly, heels last.'] },
  { id: 'knee-lift', slot: 'steady', name: 'Standing knee lift', load: 'none', count: 'side', hardOn: [],
    cues: ['Keep one hand on a chair back.', 'Lift one knee to a comfortable height.', 'Hold for a breath, then lower.'] },
  { id: 'bird-dog', slot: 'middle', name: 'Reach and hold', load: 'none', floor: true, count: 'side', hardOn: ['knee', 'elbow-wrist', 'shoulder', 'neck'],
    cues: ['On hands and knees, back level.', 'Reach one arm and the other leg away.', 'Hold for a breath, then change sides.'] },
];

export type PlannedSet = Readonly<{ count: string; load: string }>;
export type PlannedMove = Readonly<{
  slot: Slot; id: MoveFigure; name: string; cues: readonly string[]; sets: readonly PlannedSet[]; short: string;
  /** Said on the row when an answer changed this movement. */
  gentler: string | null;
  swapTo: Readonly<{ id: MoveFigure; name: string }> | null;
}>;

const ORDER: Record<GoalId | 'none', readonly Slot[]> = {
  none: ['legs', 'push', 'pull', 'hinge', 'steady', 'carry', 'middle'],
  stronger: ['legs', 'push', 'pull', 'hinge', 'carry', 'steady', 'middle'],
  'build-muscle': ['legs', 'pull', 'push', 'hinge', 'carry', 'steady', 'middle'],
  'less-pain': ['legs', 'pull', 'hinge', 'push', 'steady', 'carry', 'middle'],
  'keep-up-family': ['legs', 'carry', 'pull', 'push', 'hinge', 'steady', 'middle'],
  independent: ['legs', 'steady', 'pull', 'push', 'hinge', 'carry', 'middle'],
};

/** What waits until a clinician has seen it, when an area is new, severe or getting worse. */
const PAUSES: Record<CareArea, readonly Slot[]> = {
  neck: ['push', 'pull', 'carry', 'middle'], shoulder: ['push', 'pull', 'carry', 'middle'], 'upper-back': ['pull', 'hinge', 'carry', 'middle'],
  'lower-back': ['legs', 'hinge', 'pull', 'carry', 'middle'], 'elbow-wrist': ['push', 'pull', 'carry', 'middle'],
  hip: ['legs', 'hinge', 'steady', 'carry', 'middle'], knee: ['legs', 'hinge', 'steady', 'carry', 'middle'],
  'ankle-foot': ['legs', 'steady', 'carry', 'hinge'], balance: ['legs', 'steady', 'carry', 'hinge'],
  // Something we cannot place: nothing is safe to assume, so the whole workout waits.
  other: ['legs', 'push', 'pull', 'hinge', 'carry', 'steady', 'middle'],
};
export const needsCheck = (a: Answers): boolean => a.care.length > 0 && (a.worsening === 'yes' || a.worsening === 'unsure');

const BASE: Record<Unit, Record<Bag, number>> = { kg: { light: 2, steady: 4, strong: 6 }, lb: { light: 5, steady: 8, strong: 12 } };
/** The first weight suggested for one dumbbell, from the shopping-bag answer; null when it was skipped. */
export const firstWeight = (a: Answers): string | null => (a.bag ? `${BASE[a.unit][a.bag]} ${a.unit}` : null);

function usable(def: MoveDef, a: Answers): boolean {
  return (!def.needs || def.needs.some((k) => a.kit.includes(k))) && !(def.floor && (a.floor === 'no' || (a.floor === 'slow' && a.care.length > 0)));
}
const gentle = (def: MoveDef, a: Answers) => !def.hardOn.some((area) => a.care.includes(area));

/** Versions of a slot this person can do, best first. New starters meet the bodyweight version of legs and hinge first. */
function versions(slot: Slot, a: Answers): MoveDef[] {
  const all = MOVES.filter((m) => m.slot === slot && usable(m, a) && gentle(m, a));
  return a.experience === 'new' && (slot === 'legs' || slot === 'hinge') ? [...all.filter((m) => m.load === 'none'), ...all.filter((m) => m.load !== 'none')] : all;
}

function setsFor(def: MoveDef, a: Answers): PlannedSet[] {
  const has = (id: GoalId) => a.goals.includes(id);
  let reps = a.experience === 'regular' ? [12, 10, 8] : a.experience === 'returning' ? [10, 8] : [8, 8];
  if (has('less-pain')) reps = reps.map((r) => r - 2);
  const extra = (has('stronger') && def.slot === 'legs') || (has('build-muscle') && def.slot === 'pull');
  if (extra) reps = [...reps, reps[reps.length - 1]];
  const count = def.count ?? 'reps';
  return reps.map((r, i) => {
    const heavier = a.experience !== 'new' && i === reps.length - 1 && !extra ? (a.unit === 'kg' ? 1 : 2) : 0;
    const load = def.load === 'none' ? 'bodyweight' : def.load === 'band' ? 'light band' : def.load === 'machine' ? 'a light setting'
      : a.bag ? `${Math.round(BASE[a.unit][a.bag] * (def.factor ?? 1)) + heavier} ${a.unit}` : 'a light weight';
    return { count: count === 'steps' ? `${r * 2 + 4} steps` : count === 'side' ? `${Math.max(4, r - 2)} each side` : `${r} times`, load };
  });
}

/** One short line for a closed row: "2 sets of 8, bodyweight". */
function shortSets(sets: readonly PlannedSet[]): string {
  const unit = sets[0].count.replace(/^\d+/, '').replace(' times', '');
  const counts = [...new Set(sets.map((s) => parseInt(s.count, 10)))];
  const loads = [...new Set(sets.map((s) => s.load))];
  const load = loads.length === 1 ? loads[0] : `${parseInt(loads[0], 10)} to ${loads[loads.length - 1]}`;
  return `${sets.length} sets of ${counts.join(' then ')}${unit} · ${load}`;
}

export type Workout = Readonly<{ name: string; minutes: number; moves: readonly PlannedMove[]; paused: readonly string[] }>;

const SLOT_WORD: Record<Slot, string> = {
  legs: 'legs', push: 'pushing', pull: 'pulling', hinge: 'hips and back', carry: 'carrying', steady: 'balance', middle: 'middle',
};

export function buildWorkout(a: Answers): Workout {
  const order = [...ORDER[a.goals[0] ?? 'none']];
  a.goals.slice(1).forEach((id, i) => {
    const slot = GOAL_SLOT[id];
    if (!slot || order.indexOf(slot) <= 2 + i) return;
    order.splice(order.indexOf(slot), 1);
    order.splice(2 + i, 0, slot);
  });
  const waiting = new Set<Slot>(needsCheck(a) ? a.care.flatMap((area) => PAUSES[area]) : []);
  const limit = MINUTE_LIST.find((m) => m.id === a.minutes)?.moves ?? 5;
  const used = new Set<MoveFigure>();
  const moves: PlannedMove[] = [];
  const paused: string[] = [];
  for (const slot of order) {
    if (moves.length >= limit) break;
    if (waiting.has(slot)) { paused.push(SLOT_WORD[slot]); continue; }
    // A steadier or gentler movement from another slot stands in when a slot has nothing left.
    const pool = [...versions(slot, a), ...(slot === 'middle' ? versions('steady', a) : [])].filter((m) => !used.has(m.id));
    if (!pool.length) continue;
    const def = pool.find((m) => m.id === a.swaps[slot]) ?? pool[0];
    const other = pool[(pool.indexOf(def) + 1) % pool.length];
    const without = versions(slot, { ...a, care: [] })[0];
    const eased = !!without && a.care.length > 0 && without.id !== def.id && !a.swaps[slot];
    used.add(def.id);
    // Only the sore spots that version would really have loaded are named; otherwise the floor was the reason.
    const loaded = without ? a.care.filter((x) => without.hardOn.includes(x)) : [];
    const areaWord = areasPhrase(loaded.filter((x): x is InjuryArea => x !== 'balance' && x !== 'other'));
    const why = areaWord ? `kinder to your ${areaWord}` : loaded.length ? 'steadier to do' : 'no getting down needed';
    const sets = setsFor(def, a);
    moves.push({
      slot, id: def.id, name: def.name, cues: def.cues, sets, short: shortSets(sets),
      gentler: eased ? `Instead of ${without.name.toLowerCase()}, ${why}` : null,
      swapTo: other && other.id !== def.id ? { id: other.id, name: other.name } : null,
    });
  }
  // The time follows what is really in it, to the nearest five minutes.
  const minutes = Math.max(5, Math.round((a.minutes * moves.length) / limit / 5) * 5);
  return { name: planName(a), minutes, moves, paused: [...new Set(paused)] };
}

/* ---------------- the week and the reason ---------------- */

const DAY3: Record<DayKey, string> = { mon: 'Mon', tue: 'Tue', wed: 'Wed', thu: 'Thu', fri: 'Fri', sat: 'Sat', sun: 'Sun' };
export const dayShort = (d: DayKey) => DAY3[d];
export const daysShort = (days: readonly DayKey[]) => days.map(dayShort).join(', ');
export function listWords(words: readonly string[]): string {
  return words.length < 2 ? words.join('') : `${words.slice(0, -1).join(', ')} and ${words[words.length - 1]}`;
}

/** Days with training on the next day as well (the week wraps round). */
export function backToBack(days: readonly DayKey[]): boolean {
  return days.length > 1 && days.some((d) => days.includes(DAY_KEYS[(DAY_KEYS.indexOf(d) + 1) % 7]));
}
export function weekLine(days: readonly DayKey[]): string {
  if (!days.length) return 'Pick at least one day.';
  if (days.length > 4) return 'That’s a full week. Three days is plenty to begin with.';
  if (backToBack(days)) return 'Two days in a row is fine. A day between feels easier.';
  return days.length === 1 ? 'One day is a real start.' : 'A rest day after each one.';
}

/** The next workouts from today (Monday = 0), today included. */
export function upcoming(days: readonly DayKey[], today: number, count: number, from = 0): { day: DayKey; when: string }[] {
  const out: { day: DayKey; when: string }[] = [];
  for (let i = from; i < 21 && out.length < count && days.length; i += 1) {
    const day = DAY_KEYS[(today + i) % 7];
    if (days.includes(day)) out.push({ day, when: i === 0 ? 'Today' : i === 1 ? 'Tomorrow' : i < 7 ? DAY_NAMES[day] : `Next ${DAY_NAMES[day]}` });
  }
  return out;
}
/** The next chosen day after today, in the words a sentence needs. */
export function nextDay(days: readonly DayKey[], today: number): string {
  const when = upcoming(days, today, 1, 1)[0]?.when ?? 'your next day';
  return when === 'Tomorrow' ? 'tomorrow' : when;
}
/** What a coming day says. Company is only ever a maybe here: nobody has answered yet. */
export function dayNote(a: Answers, day: DayKey, first: boolean, minutes: number): string {
  const asked = a.company === 'group' ? a.invite !== 'later' : a.invite === null || (a.invite === 'send' && a.suggest);
  if (a.company !== 'solo' && a.together.includes(day) && asked) return a.invite === 'send' ? 'If they join' : 'Maybe together';
  return first ? 'First one' : `${minutes} min`;
}
export const todayIndex = (date: Date): number => (date.getDay() + 6) % 7;

export type Reason = Readonly<{ id: string; from: string; so: string }>;

/** How many sets, in words, counted from the workout itself: a goal can add one for the legs or the back. */
export function setsWords(a: Answers, w: Workout): string {
  const least = Math.min(...w.moves.map((m) => m.sets.length));
  const more = w.moves.filter((m) => m.sets.length > least).map((m) => (m.slot === 'legs' ? 'your legs' : 'your back'));
  const count = least === 2 ? 'two' : 'three';
  return `${count} ${a.experience === 'new' ? 'short ' : ''}sets of each${more.length ? `, and one more for ${listWords(more)}` : ''}`;
}

/** Why the plan looks like this: each line starts from something the person said. */
export function reasons(a: Answers): Reason[] {
  const w = buildWorkout(a);
  const out: Reason[] = [];
  const area = areasPhrase(a.care.filter((x): x is InjuryArea => x !== 'balance' && x !== 'other'));
  if (needsCheck(a)) out.push({ id: 'care', from: `Until you’ve had your ${area || 'sore spot'} checked`, so: 'anything that loads it waits.' });
  // A goal is only given as a reason when its part is really in this workout.
  a.goals.forEach((id) => {
    const need = GOAL_NEEDS[id];
    if (need && !w.moves.some((m) => m.slot === need)) return;
    const [from, so] = GOAL_LIST.find((g) => g.id === id)!.because.split(', so ');
    out.push({ id, from, so: `so ${so}` });
  });
  if (!needsCheck(a) && w.moves.some((m) => m.gentler && !m.gentler.endsWith('no getting down needed'))) out.push({ id: 'care', from: 'You told us what’s sore', so: 'so we picked gentler versions.' });
  if (a.experience && w.moves.length) {
    const from = { new: 'You’re new to this', returning: 'You’ve done some before', regular: 'You move most weeks' }[a.experience];
    out.push({ id: 'experience', from, so: `so there are ${setsWords(a, w)}.` });
  }
  out.push({ id: 'days', from: `You chose ${listWords(a.days.map(dayShort))}`, so: a.days.length > 1 && !backToBack(a.days) ? 'so there’s a rest day after each one.' : 'so that’s when it’s waiting for you.' });
  if (a.kit.length) out.push({ id: 'kit', from: a.kit.includes('body') ? 'You have yourself' : `You have ${listWords(a.kit.map((k) => KITS.find((x) => x.id === k)!.title.toLowerCase()))}`, so: 'and that’s all this plan needs.' });
  if (a.floor === 'no') out.push({ id: 'floor', from: 'You’d rather stay off the floor', so: 'so everything is standing or sitting.' });
  if (a.bag && w.moves.some((m) => m.sets.some((s) => s.load.endsWith(a.unit)))) out.push({ id: 'bag', from: `A shopping bag told us to try ${firstWeight(a)}`, so: 'and you can change it any time.' });
  return out;
}

/** What the last answer changed, in a few words: the line above the button. */
export function changeLine(step: StepId, a: Answers): string {
  const w = buildWorkout(a);
  const size = `${w.moves.length} movements, ${w.minutes} minutes`;
  switch (step) {
    case 'company': return a.company === 'friend' ? 'Your plan, with a place beside you' : a.company === 'group' ? 'Your plan, with friendly faces around it' : a.company === 'solo' ? 'Your plan, all yours' : 'Your plan starts here';
    case 'sharing': {
      const on = [a.share.moved ? 'moved today' : null, a.share.days ? 'your days' : null, a.share.cheers ? 'cheers' : null].filter((x): x is string => !!x);
      return on.length ? `Once you say yes: ${listWords(on)}` : 'Nothing shared. Your plan is private';
    }
    case 'note': return a.note ? 'Your note will be waiting with your plan' : 'Your plan, all yours';
    case 'goal': { const g = GOAL_LIST.find((x) => x.id === a.goals[a.goals.length - 1]); return g ? `“${planName(a)}”: ${g.change.charAt(0).toLowerCase()}${g.change.slice(1)}` : 'Your plan gets its name here'; }
    case 'experience': return a.experience ? setsWords(a, w).replace(/^t/, 'T') : `“${planName(a)}” is taking shape`;
    case 'week': return a.days.length ? `${a.days.length} ${a.days.length === 1 ? 'day' : 'days'} a week, ${size}` : 'Waiting for your days';
    case 'place': return a.kit.length ? `Starts with ${listWords(w.moves.slice(0, 2).map((m) => m.name.toLowerCase()))}` : 'We’ll only use what you have';
    case 'care': case 'care-check': {
      const eased = w.moves.filter((m) => m.gentler);
      return eased.length ? `${eased[0].name} ${eased[0].gentler!.split(',')[0].replace('Instead', 'instead')}` : a.careNone ? 'No changes needed. All good' : 'We’ll soften anything that’s sore';
    }
    case 'care-pause': return w.moves.length ? `${w.moves.length} ${w.moves.length === 1 ? 'movement stays' : 'movements stay'} in for now` : 'Your plan will wait for you';
    case 'feel': return a.bag ? `First weight to try: ${firstWeight(a)}` : a.floor === 'no' ? 'Everything standing or sitting' : 'We’ll begin light';
    case 'look': return a.look === 'easy' ? 'Bigger and clearer from here on' : 'Looking good as it is';
    case 'plan': return w.moves.length ? 'Tap a movement to see how it goes' : 'It will wait for you';
    default: return size;
  }
}

/* ---------------- short explanations ---------------- */

export type InfoId =
  | 'company' | 'sharing' | 'group' | 'goal' | 'experience' | 'week' | 'together' | 'kit' | 'care' | 'floor' | 'bag' | 'body' | 'look' | 'plan' | 'invite' | 'keep';
export type Info = Readonly<{ title: string; text: readonly string[]; source?: { label: string; url: string } }>;

export const CDC_ADULTS = { label: 'CDC, Adult Activity: An Overview', url: 'https://www.cdc.gov/physical-activity-basics/guidelines/adults.html' } as const;

export const INFO: Record<InfoId, Info> = {
  company: { title: 'Does it change my plan?', text: ['No. All three choices get the same full plan, made from your own answers.', 'It only changes who’s around it. You can switch any time.'] },
  sharing: { title: 'What stays private?', text: ['Everything, until you say yes. We’ll check with you again before anything is shared.', 'What you lift, sore spots and anything about your body are never shown to anyone else. We never point out a missed day.'] },
  group: { title: 'What is a small group?', text: ['A few people who like the same kind of company. You choose the name they see.', 'There are no rankings, and you can leave whenever you like.'] },
  goal: { title: 'Why do we ask?', text: ['Your first pick names your plan and decides what comes early in each workout.', 'You can pick up to three, and change them later.'] },
  experience: { title: 'What does this change?', text: ['How many sets you start with, and whether your first moves use a weight.', 'There’s no wrong answer. Starting easy is a good plan.'] },
  week: {
    title: 'How many days is enough?',
    text: ['Whatever fits your life is a good place to begin. Two or three days is a comfortable start for many people.', 'General guidance for adults includes muscle-strengthening activity on at least two days a week. It’s a guide, not a test.'],
    source: CDC_ADULTS,
  },
  together: { title: 'What’s a together day?', text: ['A day you’d like company. You each do your own workout, side by side or miles apart.', 'It’s only an idea for now. Nobody is told until you invite them.'] },
  kit: { title: 'What if I have nothing?', text: ['Then your plan uses your own body, a wall and a sturdy chair. That’s plenty to begin with.'] },
  care: { title: 'Why ask about sore spots?', text: ['So we can leave out or soften movements that load them. This isn’t a diagnosis, and you can skip it.', 'Your answer is only for your plan. A friend or group never sees it.'] },
  floor: { title: 'Why ask about the floor?', text: ['Some movements are done lying down. If that’s no fun, we’ll use standing or sitting ones instead.'] },
  bag: { title: 'Why a shopping bag?', text: ['It’s an easy way to guess a first weight without asking for yours.', 'It’s only a first try. If it feels wrong, change it during your workout.'] },
  body: { title: 'No age, height or weight?', text: ['Your first plan doesn’t use them, so we don’t ask.', 'If you ever want to add them, they’re in Settings, and only you see them.'] },
  look: { title: 'What’s the difference?', text: ['“Easier to see” has bigger words, stronger colours and a calmer picture. Everything works the same.', 'You can switch back any time in Settings.'] },
  plan: { title: 'Can I change this?', text: ['All of it. Swap a movement here, or change days, sets and weights later.', 'It’s a starting point made from your answers, not medical advice.'] },
  invite: { title: 'What will they get?', text: ['A link and the short message you see here. They make their own plan from their own answers.', 'They see only what you’ve said yes to, and you can stop sharing any time.'] },
  keep: { title: 'Why make an account?', text: ['So your plan is still here on a new phone. Until then your answers stay on this one.', 'You can look around first and do it later.'] },
};

export const areasIntro = (areas: readonly CareArea[]): string => {
  const phrase = areasPhrase(areas.filter((x): x is InjuryArea => x !== 'balance' && x !== 'other'));
  return phrase ? `About your ${phrase}.` : 'About what you told us.';
};

/** Safety wording kept from the current onboarding. */
export const CHECK_NOTICE = (areas: readonly CareArea[]): string => {
  const phrase = areasPhrase(areas.filter((x): x is InjuryArea => x !== 'balance' && x !== 'other'));
  return `New, severe or worsening pain should be checked by a clinician before you train it. Until then, skip movements that load your ${phrase || 'sore area'}.`;
};
export const RED_FLAGS = [
  'Chest pain or pressure, severe or unusual shortness of breath, or fainting',
  'Sudden weakness or numbness in your face, arm or leg, or trouble speaking',
  'New numbness around your groin or buttocks, or new bladder or bowel problems',
  'Severe or unexpected muscle pain, marked weakness, or dark tea- or cola-colored urine',
  'A limb that looks deformed, or is cold, pale or numb',
] as const;

/** Answers shown when a reviewer opens a later step directly. */
export function sampleAnswers(company: Company): Answers {
  return {
    ...EMPTY, company, relation: 'friend', groupKind: company === 'group' ? 'company' : null, note: company === 'solo' ? 'small' : null,
    share: company === 'solo' ? EMPTY.share : { moved: true, days: false, cheers: true },
    goals: ['independent', 'keep-up-family'], experience: 'returning', place: 'home', kit: ['dumbbells'], care: ['knee'], worsening: 'no', floor: 'slow', bag: 'steady',
    together: company === 'solo' ? [] : ['wed'],
  };
}
