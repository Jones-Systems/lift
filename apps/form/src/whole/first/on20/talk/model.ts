// "A talk with the coach": what the coach needs to know, how each answer reads back as a sentence, and the first plan
// those words build. Pure data and functions; fictional and local, nothing is saved or sent.
import { dayIds as DAY_KEYS } from '../../../core/dates';
import type { DayId as DayKey } from '../../../core/types';

export { DAY_KEYS, type DayKey };

/** Topics that can appear as a word in the sentence. */
export type SlotId = 'goal' | 'experience' | 'days' | 'minutes' | 'place' | 'gear' | 'care' | 'age';
/** One question at a time, in this order. `gear` is part of `place`; `look` changes the app, not the plan. */
export const TURNS = ['goal', 'look', 'experience', 'days', 'minutes', 'place', 'care', 'age'] as const;
export type TurnId = (typeof TURNS)[number];

export type Goal = 'family' | 'daily' | 'steady' | 'stronger' | 'muscle' | 'sore';
export type Experience = 'new' | 'returning' | 'regular';
export type Minutes = 15 | 20 | 30 | 45;
export type Place = 'home' | 'gym' | 'outdoors';
export type Gear = 'none' | 'chair' | 'dumbbells' | 'kettlebell' | 'bands' | 'bench';
export type CareArea = 'knees' | 'back' | 'shoulders' | 'hips' | 'wrists' | 'neck' | 'ankles' | 'balance' | 'other';
export type Worsening = 'no' | 'yes' | 'unsure';
export type AgeBand = 'under40' | '40s' | '50s' | '60s' | '70s' | '80plus';

export type Care = Readonly<{
  /** `unasked` until the coach has an answer; `skipped` is never read as "none". */
  state: 'unasked' | 'none' | 'some' | 'skipped';
  areas: readonly CareArea[];
  /** Null until "is any of it new, severe or getting worse?" is answered. Never collapsed into "no". */
  worsening: Worsening | null;
  /** A health condition, a pregnancy or similar, in the person's own words: "my heart condition". Never treated as a sore spot. */
  condition?: string | null;
  /** Whether a doctor or nurse has agreed to exercise. Null until asked. Until it is true, no workout can be started here. */
  cleared?: boolean | null;
}>;
export const A_CONDITION = 'a health condition';
/** Someone who should have a word with their own doctor or nurse before starting. */
export const checkFirst = (a: Answers): boolean => a.care.state === 'some' && !!a.care.condition && a.care.cleared !== true;

export type Answers = Readonly<{
  goals: readonly Goal[];
  /** The person's own words for what they want, when they said it their way. */
  goalWords: string | null;
  experience: Experience | null;
  days: readonly DayKey[];
  minutes: Minutes | null;
  place: Place | null;
  /** Empty until asked; `['none']` is a real answer. A gym needs no list. */
  gear: readonly Gear[];
  care: Care;
  age: AgeBand | 'private' | null;
  name: string;
  /** Movements the person chose instead of the coach's pick: pattern to movement id. */
  swaps: Readonly<Partial<Record<Pattern, string>>>;
}>;

export const NO_CARE: Care = { state: 'unasked', areas: [], worsening: null };
export const EMPTY: Answers = {
  goals: [], goalWords: null, experience: null, days: [], minutes: null, place: null, gear: [], care: NO_CARE, age: null, name: '', swaps: {},
};
export const MAX_GOALS = 3;

export type Option<T extends string | number> = Readonly<{ id: T; /** On the button, in the person's own voice. */ say: string; /** In the sentence. */ phrase: string }>;

export const GOALS: readonly Option<Goal>[] = [
  { id: 'family', say: 'Keeping up with family', phrase: 'keeping up with my family' },
  { id: 'daily', say: 'Stairs, bags, getting up', phrase: 'stairs, bags and getting up easily' },
  { id: 'steady', say: 'Staying steady on my feet', phrase: 'staying steady on my feet' },
  { id: 'stronger', say: 'Getting stronger', phrase: 'getting stronger' },
  { id: 'muscle', say: 'Building muscle', phrase: 'building muscle' },
  { id: 'sore', say: 'Less pain getting in the way', phrase: 'moving with less pain in the way' },
];
export const EXPERIENCES: readonly Option<Experience>[] = [
  { id: 'new', say: 'Hardly any', phrase: 'hardly any' },
  { id: 'returning', say: 'Some, on and off', phrase: 'some on-and-off' },
  { id: 'regular', say: 'Most weeks', phrase: 'regular' },
];
export const MINUTE_CHOICES: readonly Option<Minutes>[] = [
  { id: 15, say: '15 minutes', phrase: '15 minutes' },
  { id: 20, say: '20 minutes', phrase: '20 minutes' },
  { id: 30, say: '30 minutes', phrase: '30 minutes' },
  { id: 45, say: '45 minutes', phrase: '45 minutes' },
];
export const PLACES: readonly Option<Place>[] = [
  { id: 'home', say: 'At home', phrase: 'at home' },
  { id: 'gym', say: 'At a gym', phrase: 'at a gym' },
  { id: 'outdoors', say: 'Outdoors', phrase: 'outdoors' },
];
export const GEAR: readonly Option<Gear>[] = [
  { id: 'chair', say: 'A sturdy chair', phrase: 'a sturdy chair' },
  { id: 'dumbbells', say: 'Dumbbells', phrase: 'dumbbells' },
  { id: 'bands', say: 'Bands', phrase: 'bands' },
  { id: 'kettlebell', say: 'A kettlebell', phrase: 'a kettlebell' },
  { id: 'bench', say: 'A bench', phrase: 'a bench' },
  { id: 'none', say: 'No equipment', phrase: 'bodyweight only' },
];
export const CARE_AREAS: readonly Option<CareArea>[] = [
  { id: 'knees', say: 'Knees', phrase: 'my knees' },
  { id: 'back', say: 'Lower back', phrase: 'my lower back' },
  { id: 'shoulders', say: 'Shoulders', phrase: 'my shoulders' },
  { id: 'hips', say: 'Hips', phrase: 'my hips' },
  { id: 'wrists', say: 'Wrists or elbows', phrase: 'my wrists or elbows' },
  { id: 'neck', say: 'Neck', phrase: 'my neck' },
  { id: 'ankles', say: 'Ankles or feet', phrase: 'my ankles or feet' },
  { id: 'balance', say: 'My balance', phrase: 'my balance' },
  { id: 'other', say: 'Something else', phrase: 'something else' },
];
export const AGES: readonly Option<AgeBand>[] = [
  { id: 'under40', say: 'Under 40', phrase: 'under 40' },
  { id: '40s', say: '40s', phrase: 'in my 40s' },
  { id: '50s', say: '50s', phrase: 'in my 50s' },
  { id: '60s', say: '60s', phrase: 'in my 60s' },
  { id: '70s', say: '70s', phrase: 'in my 70s' },
  { id: '80plus', say: '80 or over', phrase: '80 or over' },
];

export const DAY_SHORT: Readonly<Record<DayKey, string>> = { mon: 'Mon', tue: 'Tue', wed: 'Wed', thu: 'Thu', fri: 'Fri', sat: 'Sat', sun: 'Sun' };

export function list(words: readonly string[]): string {
  if (words.length < 2) return words.join('');
  return `${words.slice(0, -1).join(', ')} and ${words[words.length - 1]}`;
}
const phrases = <T extends string | number>(options: readonly Option<T>[], ids: readonly T[]) =>
  list(options.filter((o) => ids.includes(o.id)).map((o) => o.phrase));

export function daysPhrase(days: readonly DayKey[]): string {
  if (days.length === 7) return 'every day';
  return list(DAY_KEYS.filter((d) => days.includes(d)).map((d) => DAY_SHORT[d]));
}
export function carePhrase(areas: readonly CareArea[]): string { return phrases(CARE_AREAS, areas); }

/** Sore spots inside a sentence of the coach's: "your knees", "your knees and the sore spot you mentioned". */
export function sore(areas: readonly CareArea[]): string {
  const named = areas.filter((x) => x !== 'other');
  const spot = areas.includes('other') ? [named.length ? 'the other sore spot' : 'the sore spot you mentioned'] : [];
  return list([...(named.length ? [yours(carePhrase(named))] : []), ...spot]) || 'the sore area';
}

/** The word that fills a topic's blank, or null while the coach has not heard it. */
export function slotPhrase(slot: SlotId, a: Answers): string | null {
  switch (slot) {
    case 'goal': return a.goals.length ? a.goalWords ?? phrases(GOALS, a.goals) : null;
    case 'experience': return EXPERIENCES.find((o) => o.id === a.experience)?.phrase ?? null;
    case 'days': return a.days.length ? daysPhrase(a.days) : null;
    case 'minutes': return a.minutes ? `${a.minutes} minutes` : null;
    case 'place': return PLACES.find((o) => o.id === a.place)?.phrase ?? null;
    case 'gear': return a.place === 'gym' ? null : a.gear.length ? phrases(GEAR, a.gear) : null;
    case 'care':
      if (a.care.state === 'some') return list([...(a.care.areas.length ? [carePhrase(a.care.areas)] : []), ...(a.care.condition ? [a.care.condition] : [])]) || null;
      return a.care.state === 'none' ? 'nothing' : a.care.state === 'skipped' ? 'rather not say' : null;
    case 'age': return a.age === 'private' ? 'keeping my age to myself' : AGES.find((o) => o.id === a.age)?.phrase ?? null;
  }
}

/** The person's words said back to them: "my knees" becomes "your knees". */
export function yours(phrase: string): string { return phrase.replace(/\bmy\b/g, 'your').replace(/\bI’d\b/g, 'you’d'); }

/** The sentence, one clause per topic: words before the blank, the slot, words after. */
export const CLAUSES: readonly Readonly<{ slot: SlotId; turn: TurnId; before: string; after: string }>[] = [
  { slot: 'goal', turn: 'goal', before: 'I want strength for ', after: '. ' },
  { slot: 'experience', turn: 'experience', before: 'I’ve done ', after: ' strength work lately. ' },
  { slot: 'days', turn: 'days', before: 'I can make time on ', after: ' ' },
  { slot: 'minutes', turn: 'minutes', before: 'for ', after: '. ' },
  { slot: 'place', turn: 'place', before: 'I’ll train ', after: ' ' },
  { slot: 'gear', turn: 'place', before: 'with ', after: '. ' },
  { slot: 'care', turn: 'care', before: 'Please be careful with ', after: '. ' },
  { slot: 'age', turn: 'age', before: 'I’m ', after: '.' },
];

export type Segment = Readonly<{ slot: SlotId; turn: TurnId; before: string; word: string | null; after: string }>;

/** What the coach has heard so far, plus the blank for the topic being asked about. Joins and full stops follow what is there. */
export function sentence(a: Answers, active: SlotId | null): Segment[] {
  const shown = CLAUSES.filter((c) => c.slot === active || slotPhrase(c.slot, a) !== null);
  const has = (slot: SlotId) => shown.some((c) => c.slot === slot);
  return shown.map((c) => {
    const word = slotPhrase(c.slot, a);
    let { before, after } = c;
    if (c.slot === 'days' && !has('minutes')) after = '. ';
    if (c.slot === 'place' && !has('gear')) after = '. ';
    if (c.slot === 'minutes' && !has('days')) before = 'I can make time for ';
    if (c.slot === 'gear' && !has('place')) before = 'I’ll train with ';
    if (a.gear.includes('none')) {
      if (c.slot === 'place' && has('gear')) after = ', ';
      if (c.slot === 'gear') before = has('place') ? '' : 'It’s ';
    }
    if (c.slot === 'care' && a.care.state === 'none') { before = 'There’s '; after = ' to be careful with right now. '; }
    if (c.slot === 'care' && a.care.state === 'skipped') { before = 'I’d '; after = ' if anything needs care. '; }
    if (c.slot === 'days' && a.days.length === 7) before = 'I can make time ';
    return { slot: c.slot, turn: c.turn, before, word, after };
  });
}

export function turnAnswered(turn: TurnId, a: Answers, look: string | null): boolean {
  switch (turn) {
    case 'goal': return a.goals.length > 0;
    case 'look': return look !== null;
    case 'experience': return a.experience !== null;
    case 'days': return a.days.length > 0;
    case 'minutes': return a.minutes !== null;
    case 'place': return a.place === 'gym' || (a.place !== null && a.gear.length > 0);
    case 'care': return a.care.state === 'none' || a.care.state === 'skipped' || (a.care.state === 'some' && (a.care.areas.length > 0 || !!a.care.condition)
      && (a.care.areas.length === 0 || a.care.worsening !== null) && (!a.care.condition || typeof a.care.cleared === 'boolean'));
    case 'age': return a.age !== null;
  }
}

/** "No equipment" clears the gear; choosing gear clears "No equipment". */
export function toggleGear(gear: readonly Gear[], id: Gear): Gear[] {
  if (id === 'none') return gear.includes('none') ? [] : ['none'];
  const rest = gear.filter((g) => g !== 'none');
  return rest.includes(id) ? rest.filter((g) => g !== id) : [...rest, id];
}
export function toggle<T>(items: readonly T[], id: T): T[] {
  return items.includes(id) ? items.filter((i) => i !== id) : [...items, id];
}

/* ---------------- the first plan ---------------- */

/** Movements the coach can demonstrate (see Moves.tsx). */
export type MoveClip = 'sitstand' | 'squat' | 'hinge' | 'wallpush' | 'floorpress' | 'row' | 'bandrow' | 'squeeze' | 'calf' | 'carry' | 'march';
export type Pattern = 'sit' | 'hinge' | 'push' | 'pull' | 'calf' | 'carry';

export type Move = Readonly<{
  id: string; pattern: Pattern; clip: MoveClip; name: string;
  /** Reps (or steps) per set; sets may differ. */
  sets: readonly number[]; unit: 'reps' | 'steps'; load: string; weighted: boolean;
  cues: readonly string[]; why: string; /** The words this choice came from. */ because: readonly SlotId[];
}>;
export type LeftOut = Readonly<{ pattern: Pattern; name: string; why: string }>;
export type FirstPlan = Readonly<{
  title: string; reason: string; minutes: number; warmup: number; restSeconds: number;
  moves: readonly Move[]; leftOut: readonly LeftOut[];
  /** True when every movement is waiting on a check-up: no workout is offered. */
  onHold: boolean;
}>;

type Draft = Omit<Move, 'sets' | 'unit' | 'id' | 'pattern'> & { unit?: Move['unit'] };

const PAIR = 'a light pair you could lift 15 times';
const ONE = 'one light weight you could lift 15 times';
const has = (a: Answers, ...ids: Gear[]) => a.place === 'gym' || ids.some((id) => a.gear.includes(id));
/** Credits the goal only where the movement really follows from it. */
const wants = (a: Answers, ...ids: Goal[]): SlotId[] => (ids.some((id) => a.goals.includes(id)) ? ['goal'] : []);
const careful = (a: Answers, ...ids: CareArea[]) => a.care.state === 'some' && ids.some((id) => a.care.areas.includes(id));

/** Every version of a pattern that suits the answers, best first. The rest are offered as swaps. */
function versions(pattern: Pattern, a: Answers): Draft[] {
  const support = has(a, 'chair', 'bench') ? 'a sturdy chair' : 'a wall';
  const gearWords: SlotId[] = a.place === 'gym' ? ['place'] : ['gear'];
  // One kettlebell is held in both hands; a pair goes one in each.
  const bell = a.place !== 'gym' && a.gear.includes('kettlebell') && !a.gear.includes('dumbbells');
  const one = bell ? 'a light kettlebell you could lift 15 times' : ONE;
  const sit: Draft = {
    clip: 'sitstand', name: 'Sit to stand', load: 'Bodyweight', weighted: false, because: wants(a, 'daily', 'steady', 'family', 'sore'),
    cues: [has(a, 'chair', 'bench') ? 'Sit near the front of the chair, feet flat.' : 'Sit near the front of any sturdy seat, feet flat.', 'Lean forward, press the floor away and stand tall.', 'Lower slowly until you feel the seat.'],
    why: 'Getting up with ease is the movement you will use most.',
  };
  const squat: Draft = {
    clip: 'squat', name: 'Squat with a weight', load: one, weighted: true, because: gearWords,
    cues: ['Hold the weight close to your chest.', 'Sit down between your feet, chest up.', 'Press the floor away to stand.'],
    why: 'You have something to hold, so your legs get a little more to do.',
  };
  const free: Draft = {
    clip: 'squat', name: 'Easy squat', load: 'Bodyweight', weighted: false, because: ['gear'],
    cues: ['Stand near a rail or a tree, and hold on if you like.', 'Sit back as far as feels easy.', 'Press the ground away to stand.'],
    why: 'No seat needed. You decide how low to go.',
  };
  const hinge: Draft = {
    clip: 'hinge', name: 'Hip hinge', load: 'Bodyweight', weighted: false, because: a.experience === 'new' ? ['experience'] : [],
    cues: ['Soft knees, hands on your thighs.', 'Send your hips back as if closing a door.', 'Squeeze to stand tall.'],
    why: 'This is how to pick things up. We learn it before adding weight.',
  };
  const deadlift: Draft = {
    clip: 'hinge', name: bell ? 'Kettlebell deadlift' : 'Dumbbell deadlift', load: bell ? one : PAIR, weighted: true, because: gearWords,
    cues: [bell ? 'Hold it in both hands, close to your legs.' : 'Weights close to your legs the whole way.', 'Send your hips back, back long.', 'Press the floor away to stand.'],
    why: 'Picking things up from low down, with the equipment you have.',
  };
  const wall: Draft = {
    clip: 'wallpush', name: 'Wall push-up', load: 'Bodyweight', weighted: false, because: a.gear.includes('none') ? ['gear'] : [],
    cues: ['Hands on the wall at chest height.', 'Bend your elbows and bring your chest in.', 'Push the wall away.'],
    why: 'A push you can do anywhere, and easy to make lighter or harder.',
  };
  const press: Draft = {
    clip: 'floorpress', name: 'Floor press', load: PAIR, weighted: true, because: gearWords,
    cues: ['Lie down, knees bent, weights above your chest.', 'Lower until your arms touch the floor.', 'Press up smoothly.'],
    why: 'The floor stops your elbows, so the range looks after itself.',
  };
  const row: Draft = {
    clip: 'row', name: 'Supported row', load: one, weighted: true, because: gearWords,
    cues: [`One hand on ${support}.`, 'Pull the weight towards your pocket.', 'Lower it slowly.'],
    why: 'Pulling balances all the pushing, with a hand down for support.',
  };
  const band: Draft = {
    clip: 'bandrow', name: 'Band row', load: 'a medium band', weighted: false, because: ['gear'],
    cues: ['Loop the band around something solid.', 'Pull your elbows back past your ribs.', 'Let it return slowly.'],
    why: 'Your band gives a steady pull without a heavy weight.',
  };
  const squeeze: Draft = {
    clip: 'squeeze', name: 'Shoulder-blade squeeze', load: 'Bodyweight', weighted: false, because: a.gear.includes('none') ? ['gear'] : [],
    cues: ['Stand tall, elbows bent by your sides.', 'Draw your elbows back and squeeze for two seconds.', 'Relax and repeat.'],
    why: 'No gear needed: your upper back does the work.',
  };
  const calf: Draft = careful(a, 'balance', 'ankles') ? {
    clip: 'calf', name: careful(a, 'balance') ? 'Calf raise, both hands on a chair' : 'Small calf raise', load: 'Bodyweight', weighted: false, because: ['care'],
    cues: ['Rest both hands on something steady.', 'Rise only as far as feels easy.', 'Lower as slowly as you can.'],
    why: careful(a, 'balance') ? 'You mentioned your balance, so both hands stay on the chair.' : 'You said to be careful with your ankles, so this one stays small and supported.',
  } : {
    clip: 'calf', name: 'Calf raise with support', load: 'Bodyweight', weighted: false, because: wants(a, 'daily', 'steady', 'family'),
    cues: ['Rest your fingertips on something steady.', 'Rise up onto your toes.', 'Lower as slowly as you can.'],
    why: 'Calves help with stairs and walking.',
  };
  const carry: Draft = {
    clip: 'carry', name: 'Carry and walk', load: bell ? one : PAIR, weighted: true, unit: 'steps', because: a.goals.includes('daily') || a.goals.includes('family') ? ['goal'] : gearWords,
    cues: [bell ? 'Stand tall, the weight in one hand.' : 'Stand tall, a weight in each hand.', 'Walk with short, steady steps.', bell ? 'Change hands halfway, and bend your knees to put it down.' : 'Put them down with bent knees.'],
    why: 'Carrying shopping or a bag is a skill of its own.',
  };
  const march: Draft = {
    clip: 'march', name: 'Slow march', load: 'Bodyweight', weighted: false, unit: 'steps', because: wants(a, 'steady', 'daily', 'family'),
    cues: ['Fingertips on something steady.', 'Lift one knee, pause, and set it down.', 'Stay tall and breathe.'],
    why: 'Standing on one leg for a moment, over and over, with support close by.',
  };
  // Somewhere sore that isn't on the list, or a health condition: the first plan stays without weights everywhere.
  const condition = a.care.state === 'some' && !!a.care.condition;
  const unnamed = careful(a, 'other') || condition;
  const minding = (...ids: CareArea[]) => yours(carePhrase(a.care.areas.filter((x) => ids.includes(x))));
  const weights = has(a, 'dumbbells', 'kettlebell') && !unnamed;
  switch (pattern) {
    case 'sit':
      if (careful(a, 'knees', 'hips')) return [{ ...sit, because: ['care'], why: `You said to be careful with ${yours(carePhrase(a.care.areas.filter((x) => x === 'knees' || x === 'hips')))}. The seat sets the depth, so you stay in charge.` }];
      if (unnamed) return [{ ...sit, because: ['care'], why: condition ? `You mentioned ${yours(a.care.condition ?? '')}, so your first plan uses no weights.` : 'You mentioned somewhere sore, so your first plan uses no weights. You can add them when it feels right.' }];
      if (careful(a, 'back', 'ankles')) return [{ ...sit, because: ['care'], why: `You said to be careful with ${minding('back', 'ankles')}, so this one has a seat and no weight.` }];
      if (a.place === 'outdoors' && a.gear.includes('none')) return [free, sit];
      return weights && a.experience !== 'new' ? [squat, sit] : weights ? [{ ...sit, because: ['experience'], why: 'New to this, so we learn it with a seat behind you. Weight comes later.' }, squat] : [sit];
    case 'hinge':
      if (careful(a, 'back', 'hips')) return [{ ...hinge, because: ['care'], why: `You said to be careful with ${minding('back', 'hips')}, so we learn the hinge with no weight at all.` }];
      return weights && a.experience !== 'new' ? [deadlift, hinge] : weights ? [hinge, deadlift] : [hinge];
    case 'push':
      if (careful(a, 'shoulders', 'wrists', 'neck')) return [{ ...wall, because: ['care'], why: `You said to be careful with ${yours(carePhrase(a.care.areas.filter((x) => x === 'shoulders' || x === 'wrists' || x === 'neck')))}. At a wall you choose how far to lean.` }];
      return has(a, 'dumbbells') && !unnamed ? [press, wall] : [wall];
    case 'pull':
      // Leaning on one hand with a weight asks a lot of a sore back, wrist, shoulder or neck, so these pulls are done standing.
      if (careful(a, 'back', 'wrists', 'shoulders', 'neck')) {
        const why = `You said to be careful with ${minding('back', 'wrists', 'shoulders', 'neck')}, so this one is done standing, with nothing heavy.`;
        const upright: Draft = { ...squeeze, because: ['care'], why };
        return a.gear.includes('bands') && !careful(a, 'wrists', 'shoulders') ? [upright, { ...band, because: ['care'], why }] : [upright];
      }
      if (weights) return a.gear.includes('bands') ? [row, band, squeeze] : [row, squeeze];
      return a.gear.includes('bands') ? [band, squeeze] : [squeeze];
    case 'calf': return [calf, march];
    case 'carry':
      if (careful(a, 'balance')) return [{ ...march, because: ['care'], why: 'You mentioned your balance, so this one stays next to a chair.' }];
      if (careful(a, 'back', 'wrists', 'shoulders', 'neck', 'hips', 'knees', 'ankles')) return [{ ...march, because: ['care'], why: `You said to be careful with ${minding('back', 'wrists', 'shoulders', 'neck', 'hips', 'knees', 'ankles')}, so we leave carrying weights for later.` }];
      return weights ? [carry, march] : [march];
  }
}

/** Movements that load each area. They wait while it is new or getting worse, and lose their weights otherwise. */
export const LOADS: Readonly<Record<CareArea, readonly Pattern[]>> = {
  knees: ['sit', 'calf', 'carry'], back: ['hinge', 'carry', 'sit', 'pull'], shoulders: ['push', 'pull', 'carry'], hips: ['sit', 'hinge', 'carry'],
  wrists: ['push', 'pull', 'carry'], neck: ['push', 'pull', 'carry'], ankles: ['calf', 'carry', 'sit'], balance: ['calf', 'carry'],
  other: ['sit', 'hinge', 'push', 'pull', 'calf', 'carry'],
};
const PATTERN_NAME: Readonly<Record<Pattern, string>> = {
  sit: 'Squatting', hinge: 'Hinging', push: 'Pushing', pull: 'Pulling', calf: 'Calf raises', carry: 'Carrying',
};
/** What each goal brings to the front of a short session. */
const ORDER: Readonly<Record<Goal, readonly Pattern[]>> = {
  family: ['sit', 'hinge', 'carry', 'pull', 'push', 'calf'],
  daily: ['sit', 'carry', 'hinge', 'calf', 'push', 'pull'],
  steady: ['sit', 'calf', 'carry', 'hinge', 'pull', 'push'],
  stronger: ['sit', 'hinge', 'push', 'pull', 'carry', 'calf'],
  muscle: ['sit', 'push', 'pull', 'hinge', 'calf', 'carry'],
  sore: ['sit', 'pull', 'hinge', 'push', 'calf', 'carry'],
};
const TITLE: Readonly<Record<Goal, string>> = {
  family: 'Strength for family life', daily: 'Everyday strength', steady: 'Steady on your feet',
  stronger: 'Strength foundations', muscle: 'Muscle foundations', sore: 'A gentle start',
};
const COUNT: Readonly<Record<Minutes, number>> = { 15: 3, 20: 4, 30: 5, 45: 6 };

/** About how long a session is once some movements are waiting. */
const TIME_FOR = [0, 10, 10, 15, 20, 30, 45] as const;

/** Every version of a movement that suits the answers, for "Swap". Never one that is already elsewhere in the plan. */
export function swapsFor(pattern: Pattern, a: Answers): Move[] {
  const taken = firstPlan(a).moves.filter((m) => m.pattern !== pattern).map((m) => m.clip);
  return versions(pattern, a).filter((v) => !taken.includes(v.clip)).map((v) => finish(pattern, v, a));
}

function finish(pattern: Pattern, draft: Draft, a: Answers): Move {
  const count = a.experience === 'regular' && (a.minutes ?? 30) >= 30 ? 3 : 2;
  const top = draft.unit === 'steps' ? 20 : a.goals.includes('muscle') ? 12 : 10;
  const drop = draft.unit === 'steps' ? 0 : 2;
  const sets = Array.from({ length: count }, (_, i) => (i === 0 ? top : top - drop));
  return { ...draft, id: `${pattern}-${draft.clip}-${draft.weighted ? 'w' : 'b'}`, pattern, unit: draft.unit ?? 'reps', sets };
}

export function firstPlan(a: Answers): FirstPlan {
  const goal = a.goals[0] ?? 'stronger';
  const minutes = a.minutes ?? 30;
  const older = a.age === '60s' || a.age === '70s' || a.age === '80plus';
  const waiting = a.care.state === 'some' && (a.care.worsening === 'yes' || a.care.worsening === 'unsure');
  const blocked = new Set<Pattern>(waiting ? a.care.areas.flatMap((area) => LOADS[area]) : []);
  const open = ORDER[goal].filter((p) => !blocked.has(p));
  const picked = open.slice(0, COUNT[minutes]);
  const choices = new Map(picked.map((p) => [p, versions(p, a).map((v) => finish(p, v, a))] as const));
  // What the person chose comes first; the rest are then picked so that no movement appears twice.
  const chosen = new Map<Pattern, Move>();
  picked.forEach((p) => { const own = choices.get(p)?.find((v) => v.id === a.swaps[p]); if (own) chosen.set(p, own); });
  const used = () => [...chosen.values()].map((v) => v.clip);
  picked.forEach((p) => { if (!chosen.has(p)) { const own = choices.get(p)?.find((v) => !used().includes(v.clip)); if (own) chosen.set(p, own); } });
  const moves = picked.flatMap((p) => { const own = chosen.get(p); return own ? [own] : []; });
  const leftOut = ORDER[goal].filter((p) => blocked.has(p)).map((pattern) => ({
    pattern, name: PATTERN_NAME[pattern], why: `They’ll wait until you’ve had ${sore(a.care.areas)} checked.`,
  }));
  // When movements are waiting, the plan says so instead of claiming to serve the goal in full.
  const held = leftOut.length > 0;
  const length = moves.length < COUNT[minutes] ? TIME_FOR[moves.length] : minutes;
  const time = a.days.length ? `${a.days.length} ${a.days.length === 1 ? 'day' : 'days'} a week, about ${length} minutes` : `About ${length} minutes`;
  const condition = a.care.state === 'some' ? a.care.condition : null;
  return {
    title: held || condition ? 'A gentle first step' : TITLE[goal], minutes: length, warmup: older || a.experience === 'new' ? 5 : 3, restSeconds: older ? 90 : 60,
    reason: held ? `${time}. Only moves that don’t load ${sore(a.care.areas)}, until you’ve had a check-up.`
      : condition ? `${time}, with no weights, keeping ${yours(condition)} in mind.` : `${time}, built around ${yours(slotPhrase('goal', a) ?? 'getting stronger')}.`,
    moves, leftOut, onHold: moves.length === 0,
  };
}

/** What a movement is good for, in a few plain words, for rows with no particular word behind them. */
export const GOOD_FOR: Readonly<Record<Pattern, string>> = {
  sit: 'For your legs', hinge: 'For your hips and back', push: 'For your chest and arms', pull: 'For your upper back', calf: 'For your calves and balance', carry: 'For your grip and posture',
};

/** The person's own words behind a choice, narrowed to the part that mattered ("dumbbells", not the whole list). */
export function saidFor(move: Move, a: Answers): { slot: SlotId; text: string } | null {
  const slot = move.because[0];
  if (!slot) return null;
  if (slot === 'gear') {
    const wanted: Gear[] = move.weighted ? ['dumbbells', 'kettlebell'] : move.clip === 'bandrow' ? ['bands'] : a.gear.slice();
    const found = wanted.find((g) => a.gear.includes(g));
    if (found) return { slot, text: GEAR.find((g) => g.id === found)?.phrase ?? found };
  }
  if (slot === 'care' && a.care.state === 'some') {
    const near = a.care.areas.filter((area) => LOADS[area].includes(move.pattern));
    return { slot, text: carePhrase(near.length ? near : a.care.areas) };
  }
  const text = slotPhrase(slot, a);
  return text ? { slot, text } : null;
}

/** Days a person gets when they ask the coach to choose: spread out, with rest between. */
export function suggestDays(count: 2 | 3 | 4): DayKey[] {
  return count === 2 ? ['mon', 'thu'] : count === 3 ? ['mon', 'wed', 'fri'] : ['mon', 'tue', 'thu', 'sat'];
}
