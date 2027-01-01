// Everything someone has told us, the one sentence it makes, and which question comes next. Questions about the person
// come first, then where they train and with what, then days and time. Pure data and functions; nothing is saved or sent.
import {
  A_CONDITION, CARE_AREAS, EXPERIENCES, AGES, GOALS, KIT_PHRASE, LIMITS, NO_CARE, PLACES, daysPhrase, list,
  type AgeBand, type Answers, type Care, type DayKey, type Experience, type Gear, type Goal, type How, type Limit, type Minutes, type Pattern, type Place,
} from './model';

export type Provider = 'apple' | 'google' | 'facebook';
export type StepId = 'name' | 'goal' | 'first' | 'look' | 'experience' | 'care' | 'check' | 'pause' | 'condition' | 'limits' | 'how' | 'health' | 'body' | 'age' | 'height' | 'weight'
  | 'place' | 'gear-home' | 'gear-gym' | 'gear-outdoors' | 'days' | 'minutes' | 'remind';
/** Topics that can appear as words in the sentence. `gear` is the plan's word for the equipment of the place it is for. */
export type Slot = 'name' | 'goal' | 'experience' | 'care' | 'limits' | 'age' | 'height' | 'weight' | 'place' | 'gear' | 'gear-home' | 'gear-gym' | 'gear-outdoors' | 'days' | 'minutes' | 'remind';

export type Told = Readonly<{
  name: string; nameFrom: Provider | null; noName: boolean;
  goals: readonly Goal[];
  /** Their own words for what they want, and the goals those words cover. Goals tapped as well are added after them. */
  goalWords: string | null; goalFrom: readonly Goal[];
  experience: Experience | null;
  care: Care;
  limits: Readonly<{ state: 'unasked' | 'none' | 'some' | 'skipped'; how: Readonly<Partial<Record<Limit, How | null>>>; doctor: string }>;
  /** Whether Apple Health was offered and what it gave. `came` stays null until the phone's own screen has closed. */
  health: 'unasked' | 'use' | 'skip'; came: Readonly<{ age?: number; height?: number; weight?: number }> | null;
  age: AgeBand | 'private' | null; years: number | null;
  /** Inches. */ height: number | 'private' | null;
  /** Pounds, whatever it is shown in. */ weight: number | 'private' | null; units: 'lb' | 'kg';
  places: readonly Place[]; gear: Readonly<Partial<Record<Place, readonly Gear[]>>>; other: Readonly<Partial<Record<Place, string>>>;
  days: readonly DayKey[]; minutes: Minutes | null;
  /** Minutes after midnight. */ remind: Readonly<{ on: boolean; at: number }> | null;
  swaps: Readonly<Partial<Record<Pattern, string>>>;
}>;

export const NOTHING: Told = {
  name: '', nameFrom: null, noName: false, goals: [], goalWords: null, goalFrom: [], experience: null, care: NO_CARE, limits: { state: 'unasked', how: {}, doctor: '' },
  health: 'unasked', came: null, age: null, years: null, height: null, weight: null, units: 'lb', places: [], gear: {}, other: {}, days: [], minutes: null, remind: null, swaps: {},
};

/* ---------------- people's numbers, in words ---------------- */

export const KG = 0.45359237;
export const shownWeight = (t: Pick<Told, 'units'>, lb: number): string => (t.units === 'kg' ? `${Math.round(lb * KG)} kg` : `${Math.round(lb)} lb`);
export const shownHeight = (t: Pick<Told, 'units'>, inches: number): string => (t.units === 'kg' ? `${Math.round(inches * 2.54)} cm` : `${Math.floor(inches / 12)} ft ${Math.round(inches % 12)} in`);
export function shownTime(at: number): string {
  const h = Math.floor(at / 60) % 24, m = at % 60;
  return `${h % 12 === 0 ? 12 : h % 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`;
}
export const bandOf = (years: number): AgeBand => (years < 40 ? 'under40' : years < 50 ? '40s' : years < 60 ? '50s' : years < 70 ? '60s' : years < 80 ? '70s' : '80plus');

/* ---------------- one place at a time, for the plan ---------------- */

/** What the plan needs for one place. Nobody trains at home and at the gym in the same hour. */
export function forPlace(t: Told, place: Place | null = t.places[0] ?? null): Answers {
  const hard = Object.entries(t.limits.how).filter((x): x is [Limit, How] => t.limits.state === 'some' && !!x[1]);
  return {
    goals: t.goals, goalWords: t.goalWords ? goalPhrase(t) : null, experience: t.experience, days: t.days, minutes: t.minutes, place, gear: (place && t.gear[place]) || [],
    care: t.care, age: t.age, name: t.name, swaps: t.swaps, limits: hard.length ? Object.fromEntries(hard) : undefined,
  };
}

/* ---------------- the sentence ---------------- */

const few = (words: readonly string[], most: number) => (words.length > most + 1 ? `${words.slice(0, most).join(', ')} and ${words.length - most} more` : list(words));
function goalPhrase(t: Told, most = 99): string {
  const own = t.goalWords ? [t.goalWords] : [];
  const rest = t.goals.filter((g) => !t.goalWords || !t.goalFrom.includes(g)).map((g) => GOALS.find((o) => o.id === g)?.phrase ?? g);
  return few([...own, ...rest], most);
}
/** "I can’t kneel", "I need help to bend down": how each one reads on its own. */
export function limitPhrase(t: Told): string {
  const all = Object.entries(t.limits.how) as [Limit, How | null][];
  const say = (how: How | null, lead: string) => {
    const ids = all.filter(([id, h]) => id !== 'doctor' && h === how).map(([id]) => LIMITS.find((o) => o.id === id)?.phrase ?? id);
    return ids.length ? [`${lead} ${ids.length > 1 ? `${ids.slice(0, -1).join(', ')} ${how === 'help' ? 'and' : 'or'} ${ids[ids.length - 1]}` : ids[0]}`] : [];
  };
  const doctor = 'doctor' in t.limits.how ? [t.limits.doctor.trim() ? `my doctor said to avoid ${t.limits.doctor.trim()}` : 'my doctor told me to avoid some things'] : [];
  return list([...say('cant', 'can’t'), ...say('help', 'need help to'), ...say('rather', 'would rather not'), ...say(null, 'find it hard to'), ...doctor]);
}
/** The words that fill a topic's blank, or null while there is nothing to say. `brief` shortens long lists while the talk goes on. */
export function phrase(slot: Slot, t: Told, brief = false): string | null {
  const most = brief ? 2 : 99;
  switch (slot) {
    case 'name': return t.name.trim() || null;
    case 'goal': return t.goals.length ? goalPhrase(t, most) : null;
    case 'experience': return EXPERIENCES.find((o) => o.id === t.experience)?.phrase ?? null;
    case 'care': {
      const { care } = t;
      if (care.state === 'some') return few([...CARE_AREAS.filter((o) => care.areas.includes(o.id)).map((o) => o.phrase), ...(care.condition ? [care.condition] : [])], most) || null;
      return care.state === 'none' ? 'nothing' : care.state === 'skipped' ? 'rather not say' : null;
    }
    case 'limits': return t.limits.state === 'some' ? limitPhrase(t) || null : t.limits.state === 'none' ? 'every kind of movement' : null;
    case 'age': return t.years !== null ? String(t.years) : AGES.find((o) => o.id === t.age)?.phrase ?? null;
    case 'height': return typeof t.height === 'number' ? shownHeight(t, t.height) : null;
    case 'weight': return typeof t.weight === 'number' ? shownWeight(t, t.weight) : null;
    case 'place': return t.places.length ? list(PLACES.filter((o) => t.places.includes(o.id)).map((o) => o.phrase)) : null;
    case 'gear-home': case 'gear-gym': case 'gear-outdoors': {
      const at = slot.slice(5) as Place, kit = t.gear[at];
      if (!kit?.length || !t.places.includes(at)) return null;
      return few(kit.map((g) => (g === 'other' ? t.other[at]?.trim() || KIT_PHRASE.other : g === 'bench' && at === 'outdoors' ? 'a park bench' : KIT_PHRASE[g])), brief ? 3 : 99);
    }
    case 'gear': return null;
    case 'days': return t.days.length ? daysPhrase(t.days) : null;
    case 'minutes': return t.minutes ? `${t.minutes} minutes` : null;
    case 'remind': return t.remind?.on ? shownTime(t.remind.at) : null;
  }
}

export type Segment = Readonly<{ slot: Slot; before: string; word: string | null; after: string }>;
const ORDER: readonly Slot[] = ['name', 'goal', 'experience', 'care', 'limits', 'age', 'height', 'weight', 'place', 'gear-home', 'gear-gym', 'gear-outdoors', 'days', 'minutes', 'remind'];

/** What has been said so far, with a blank for the topic being asked about. Joins and full stops follow what is there. */
export function sentence(t: Told, active: Slot | null, brief = false): Segment[] {
  const shown = ORDER.filter((slot) => slot === active || phrase(slot, t, brief) !== null);
  const has = (slot: Slot) => shown.includes(slot);
  return shown.map((slot): Segment => {
    const word = phrase(slot, t, brief);
    const at = (before: string, after: string): Segment => ({ slot, before, word, after });
    switch (slot) {
      case 'name': return at('Call me ', '. ');
      case 'goal': return at('I want strength for ', '. ');
      case 'experience': return at('I’ve done ', ' strength work lately. ');
      case 'care': return t.care.state === 'none' ? at('There’s ', ' to be careful with right now. ') : t.care.state === 'skipped' ? at('I’d ', ' if anything needs care. ') : at('Please be careful with ', '. ');
      case 'limits': return t.limits.state === 'none' ? at('I can do ', '. ') : at(word?.startsWith('my doctor') ? '' : 'I ', '. ');
      case 'age': return at('I’m ', has('height') ? ', ' : has('weight') ? ' ' : '. ');
      case 'height': return at(has('age') ? '' : 'I’m ', has('weight') ? ' tall ' : ' tall. ');
      case 'weight': return at(has('age') || has('height') ? 'and I weigh ' : 'I weigh ', '. ');
      case 'place': return at('I’ll train ', '. ');
      case 'gear-home': return t.gear.home?.includes('none') ? at('At home it’s ', '. ') : at('At home I have ', '. ');
      case 'gear-gym': return at('The gym has ', '. ');
      case 'gear-outdoors': return t.gear.outdoors?.includes('none') ? at('Outdoors it’s ', '. ') : at('Outdoors I can use ', '. ');
      case 'days': return at(t.days.length === 7 ? 'I can make time ' : 'I can make time on ', has('minutes') ? ' ' : '. ');
      case 'minutes': return at(has('days') ? 'for ' : 'I can make time for ', '. ');
      default: return at('Remind me at ', ' on workout days.');
    }
  });
}
/** Things they chose to keep to themselves. Shown once at the end, so nothing is left out silently. */
export function keptPrivate(t: Told): string[] {
  return [...(t.noName ? ['your name'] : []), ...(t.limits.state === 'skipped' ? ['what is hard for you'] : []), ...(t.age === 'private' ? ['your age'] : []), ...(t.height === 'private' ? ['your height'] : []), ...(t.weight === 'private' ? ['your weight'] : [])];
}

/* ---------------- which question comes next ---------------- */

const PART_OF: Readonly<Partial<Record<StepId, Slot | null>>> = { first: 'goal', look: null, check: 'care', pause: null, condition: null, how: 'limits', health: null, body: null };
/** The part of the sentence a question fills. Most questions fill their own. */
export const slotOf = (step: StepId): Slot | null => { const part = PART_OF[step]; return part === undefined ? (step as Slot) : part; };
export const gearPlace = (step: StepId): Place | null => (step.startsWith('gear-') ? (step.slice(5) as Place) : null);

export function answered(step: StepId, t: Told): boolean {
  switch (step) {
    case 'name': return !!t.name.trim() || t.noName;
    case 'goal': return t.goals.length > 0;
    // Nothing has to be changed on these: Next is enough.
    case 'first': case 'look': case 'pause': case 'body': return true;
    case 'experience': return t.experience !== null;
    case 'care': return t.care.state === 'none' || t.care.state === 'skipped' || (t.care.state === 'some' && (t.care.areas.length > 0 || !!t.care.condition));
    case 'check': return t.care.worsening !== null;
    case 'condition': return typeof t.care.cleared === 'boolean';
    case 'limits': return t.limits.state === 'none' || t.limits.state === 'skipped' || (t.limits.state === 'some' && Object.keys(t.limits.how).length > 0);
    case 'how': return (Object.entries(t.limits.how) as [Limit, How | null][]).every(([, how]) => how !== null);
    case 'health': return t.health !== 'unasked';
    case 'age': return t.age !== null;
    case 'height': return t.height !== null;
    case 'weight': return t.weight !== null;
    case 'place': return t.places.length > 0;
    case 'gear-home': case 'gear-gym': case 'gear-outdoors': return (t.gear[gearPlace(step) as Place]?.length ?? 0) > 0;
    case 'days': return t.days.length > 0;
    case 'minutes': return t.minutes !== null;
    case 'remind': return t.remind !== null;
  }
}
const worrying = (care: Care) => care.worsening === 'yes' || care.worsening === 'unsure';
/** Every question this person gets, in order. Follow-ups only appear when an answer calls for them. */
export function route(t: Told): StepId[] {
  const { care } = t, some = care.state === 'some';
  const when = (is: boolean, ...steps: StepId[]) => (is ? steps : []);
  return ['name', 'goal', ...when(t.goals.length > 1, 'first'), 'look', 'experience', 'care', ...when(some && care.areas.length > 0, 'check'), ...when(some && worrying(care), 'pause'), ...when(some && !!care.condition, 'condition'),
    'limits', ...when(t.limits.state === 'some' && Object.keys(t.limits.how).some((id) => id !== 'doctor'), 'how'), 'health', ...when(t.health === 'use', 'body'), 'age', 'height', 'weight',
    'place', ...PLACES.filter((o) => t.places.includes(o.id)).map((o) => `gear-${o.id}` as StepId), 'days', 'minutes'];
}
/** A confirmed answer stays confirmed until what it was about changes. */
export function keyOf(step: StepId, t: Told): string {
  switch (step) {
    case 'first': return `first:${[...t.goals].sort().join()}`;
    case 'check': return `check:${[...t.care.areas].sort().join()}`;
    case 'pause': return `pause:${[...t.care.areas].sort().join()}:${t.care.worsening}`;
    case 'condition': return `condition:${t.care.condition}`;
    case 'how': return `how:${Object.keys(t.limits.how).sort().join()}`;
    default: return step;
  }
}
/** Shown even when the answer is already known: lists are rarely complete in passing, and the others are not answers. */
const ALWAYS: ReadonlySet<StepId> = new Set(['first', 'look', 'care', 'pause', 'body', 'place', 'gear-home', 'gear-gym', 'gear-outdoors']);
const open = (t: Told, sure: ReadonlySet<string>) => route(t).filter((step) => (sure.has(keyOf(step, t)) ? !answered(step, t) : ALWAYS.has(step) || !answered(step, t)));
/** The next open question. Something new, severe or getting worse always comes first, however and whenever it was said. */
export function nextStep(t: Told, sure: ReadonlySet<string>): StepId | null {
  const left = open(t, sure);
  return left.includes('pause') ? 'pause' : left[0] ?? null;
}
const ABOUT: Readonly<Partial<Record<StepId, string>>> = { first: 'goal', check: 'care', pause: 'care', condition: 'care', how: 'limits', health: 'you', body: 'you', age: 'you', weight: 'you', 'gear-home': 'place', 'gear-gym': 'place', 'gear-outdoors': 'place' };
const topicOf = (step: StepId): string => (step === 'height' ? 'you' : ABOUT[step] ?? step);
/** Name, goal, look, experience, care, limits, you, place, days and minutes. */
export const GROUPS = 10;
/** Topics still to come, this one included. It only ever goes down: follow-ups belong to the topic that raised them. */
export const toGo = (t: Told, sure: ReadonlySet<string>, at: StepId): number => new Set([topicOf(at), ...open(t, sure).map(topicOf)]).size;

/* ---------------- changing one answer ---------------- */

/** A tap on a goal keeps the person's own words, unless the tap takes away something those words were about. */
export function tapGoal(t: Told, goal: Goal): Told {
  if (!t.goals.includes(goal)) return { ...t, goals: [...t.goals, goal] };
  const mine = t.goalFrom.includes(goal);
  return { ...t, goals: t.goals.filter((g) => g !== goal), goalWords: mine ? null : t.goalWords, goalFrom: mine ? [] : t.goalFrom };
}
export function tapCare(t: Told, next: Partial<Care>): Told {
  const care: Care = { ...t.care, ...next, state: 'some' };
  return { ...t, care: { ...care, state: care.areas.length || care.condition ? 'some' : 'unasked', worsening: 'areas' in next ? null : care.worsening } };
}
export const tapCondition = (t: Told): Told => tapCare(t, { condition: t.care.condition ? null : A_CONDITION, cleared: null });
export function tapLimit(t: Told, id: Limit): Told {
  const how = { ...t.limits.how };
  if (id in how) delete how[id]; else how[id] = id === 'doctor' ? 'cant' : null;
  return { ...t, limits: { ...t.limits, how, state: Object.keys(how).length ? 'some' : 'unasked' } };
}
export function tapPlace(t: Told, place: Place): Told {
  return { ...t, places: t.places.includes(place) ? t.places.filter((p) => p !== place) : PLACES.map((o) => o.id).filter((p) => p === place || t.places.includes(p)) };
}
/** "No equipment" and "Most gym equipment" stand alone; choosing one thing clears them. */
export function tapGear(t: Told, place: Place, id: Gear): Told {
  const now = t.gear[place] ?? [], alone = id === 'none' || id === 'full';
  const next = now.includes(id) ? now.filter((g) => g !== id) : alone ? [id] : [...now.filter((g) => g !== 'none' && g !== 'full'), id];
  return { ...t, gear: { ...t.gear, [place]: next } };
}
