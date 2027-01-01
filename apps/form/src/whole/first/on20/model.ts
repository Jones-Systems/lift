// "Just tell us": everything the coach can know about someone, kept in their own words wherever possible.
// Pure data and functions. Fictional and local: nothing here is saved or sent.
import { dayIds as DAY_KEYS } from '../../core/dates';
import type { DayId as DayKey } from '../../core/types';
import type { CareArea, Experience, Goal, Worsening } from './talk/model';

export { DAY_KEYS, type DayKey, type CareArea, type Experience, type Goal, type Worsening };

/** Kinds of movement the coach asks about. Each one decides which exercises may appear. */
export const MOVES = ['floor', 'kneel', 'lie', 'overhead', 'bend', 'grip', 'stand', 'balance', 'stairs'] as const;
export type MoveId = (typeof MOVES)[number];
/** What someone says about a movement. "Hard" is kept apart until they say whether they can, can with help or would rather not. */
export type Can = 'fine' | 'help' | 'hard' | 'rather' | 'cant' | 'unsure';
export type Limit = Readonly<{ can: Can; /** Their own words, when they used any. */ said: string | null; /** For the floor: which half is hard. */ part?: 'down' | 'up' | 'both' | null }>;

export const MOVE_NAME: Readonly<Record<MoveId, string>> = {
  floor: 'Getting to the floor and back up', kneel: 'Kneeling', lie: 'Lying on your back', overhead: 'Reaching overhead', bend: 'Bending down',
  grip: 'Gripping and holding', stand: 'Standing for a while', balance: 'Balance', stairs: 'Stairs',
};
/** Inside a sentence of the coach's. */
export const MOVE_WORD: Readonly<Record<MoveId, string>> = {
  floor: 'getting to the floor', kneel: 'kneeling', lie: 'lying on your back', overhead: 'reaching overhead', bend: 'bending down',
  grip: 'gripping things', stand: 'standing for a while', balance: 'your balance', stairs: 'stairs',
};
export const CAN_WORD: Readonly<Record<Can, string>> = { fine: 'Fine', help: 'Can with help', hard: 'Hard', rather: 'Would rather not', cant: 'Can’t', unsure: 'Not sure' };
/** Hard, but made possible by a hand on something or a seat between sets, so it is supported and not left out. */
export const supported = (id: MoveId, l: Limit | undefined): boolean => !!l && (l.can === 'help' || (l.can === 'hard' && (id === 'balance' || id === 'stand')));
/** Movements that stay out of the first plan. */
export const avoids = (id: MoveId, l: Limit | undefined): boolean => !!l && l.can !== 'fine' && !supported(id, l);

export type Side = 'left' | 'right' | 'both' | null;
export type Sore = Readonly<{
  area: CareArea; side: Side; kind: 'sore' | 'injury' | 'surgery'; said: string | null;
  /** Null until "is it new, severe or getting worse?" is answered. Never read as "no". */
  worse: Worsening | null;
}>;
export type Condition = Readonly<{ /** "a heart condition", in their words. */ words: string; said: string; /** Came from words on the "get help now" list. */ warning?: boolean }>;
export type Place = 'home' | 'gym' | 'outdoors';
export type Topic = 'wants' | 'moves' | 'health' | 'experience' | 'place' | 'week' | 'numbers' | 'name';
/** What someone can pass on, one by one. */
export type Pass = Topic | 'age' | 'weight' | 'height' | 'days' | 'minutes' | 'gear' | 'gymgear' | 'floorhow' | 'rest';
export type Want = Readonly<{ goal: Goal; said: string }>;
export type Measure = Readonly<{ value: number; from: 'said' | 'health'; sure: boolean }>;

export type Known = Readonly<{
  name: string; nameFrom: 'said' | 'Apple' | 'Google' | 'Facebook' | null; /** They confirmed what to be called. */ nameSure: boolean;
  wants: readonly Want[];
  limits: Readonly<Partial<Record<MoveId, Limit>>>;
  sore: readonly Sore[];
  conditions: readonly Condition[];
  /** Has a doctor or nurse agreed? Null until asked. Until it is true, no workout can be started. */
  cleared: boolean | null;
  /** Things a doctor said to avoid, word for word. */
  avoid: readonly string[];
  /** They said in so many words that there is nothing. Never assumed. */
  nothingElse: boolean;
  /** Words about health the preview could not place. Kept and shown, never guessed at. */
  unclear: readonly string[];
  experience: Experience | null; experienceSaid: string | null;
  places: readonly Place[]; gear: readonly string[] | null; gymGear: readonly string[] | null; gearSaid: string | null;
  days: readonly DayKey[]; daysChosen: boolean; minutes: number | null; weekSaid: string | null;
  age: Measure | null; /** Pounds. */ weight: Measure | null; /** Inches. */ height: Measure | null;
  passed: readonly Pass[];
}>;

export const NOTHING: Known = {
  name: '', nameFrom: null, nameSure: false, wants: [], limits: {}, sore: [], conditions: [], cleared: null, avoid: [], nothingElse: false, unclear: [],
  experience: null, experienceSaid: null, places: [], gear: null, gymGear: null, gearSaid: null, days: [], daysChosen: false, minutes: null, weekSaid: null,
  age: null, weight: null, height: null, passed: [],
};

/* ---------------- words ---------------- */

export function list(words: readonly string[], last = 'and'): string {
  if (words.length < 2) return words.join('');
  return `${words.slice(0, -1).join(', ')} ${last} ${words[words.length - 1]}`;
}
export const upper = (x: string) => x.charAt(0).toUpperCase() + x.slice(1);
export const lower = (x: string) => x.charAt(0).toLowerCase() + x.slice(1);
export const quote = (x: string) => `“${x}”`;

export const LONG_DAY: Readonly<Record<DayKey, string>> = { mon: 'Monday', tue: 'Tuesday', wed: 'Wednesday', thu: 'Thursday', fri: 'Friday', sat: 'Saturday', sun: 'Sunday' };
export const SHORT_DAY: Readonly<Record<DayKey, string>> = { mon: 'Mon', tue: 'Tue', wed: 'Wed', thu: 'Thu', fri: 'Fri', sat: 'Sat', sun: 'Sun' };
export const daysLine = (days: readonly DayKey[]) => (days.length === 7 ? 'every day' : list(DAY_KEYS.filter((d) => days.includes(d)).map((d) => LONG_DAY[d])));

const AREA: Readonly<Record<CareArea, readonly [one: string, many: string]>> = {
  knees: ['knee', 'knees'], back: ['back', 'back'], shoulders: ['shoulder', 'shoulders'], hips: ['hip', 'hips'], wrists: ['hand or wrist', 'hands or wrists'], neck: ['neck', 'neck'],
  ankles: ['foot or ankle', 'feet or ankles'], balance: ['balance', 'balance'], other: ['sore spot', 'sore spots'],
};
/** "left knee", "knees", "back". */
export const soreName = (s: Pick<Sore, 'area' | 'side'>): string => (s.side === 'left' || s.side === 'right' ? `${s.side} ${AREA[s.area][0]}` : s.area === 'other' ? AREA.other[0] : AREA[s.area][1]);
export const soreKind = (s: Sore) => (s.kind === 'surgery' ? 'had surgery' : s.kind === 'injury' ? 'an injury' : 'sore');
export const WORSE_WORD: Readonly<Record<Worsening, string>> = { no: 'not new or getting worse', yes: 'new, severe or getting worse', unsure: 'not sure if it’s changing' };

export const PLACE_WORD: Readonly<Record<Place, string>> = { home: 'At home', gym: 'At a gym', outdoors: 'Outdoors' };
export const EXPERIENCE_WORD: Readonly<Record<Experience, string>> = { new: 'New to strength training', returning: 'Done it before, coming back', regular: 'Training regularly' };

const KILOS = 0.45359237;
export type Units = 'lb' | 'kg';
export const weightLine = (lb: number, units: Units) => (units === 'kg' ? `${Math.round(lb * KILOS)} kg` : `${Math.round(lb)} lb`);
export const fromKilos = (kg: number) => kg / KILOS;
export const heightLine = (inches: number, units: Units) => (units === 'kg' ? `${Math.round(inches * 2.54)} cm` : `${Math.floor(Math.round(inches) / 12)} ft ${Math.round(inches) % 12} in`);

/* ---------------- safety ---------------- */

/** Something a doctor or nurse should agree to before the first workout. */
export const needsClearing = (k: Known): boolean => (k.conditions.length > 0 || k.avoid.length > 0) && k.cleared !== true;
export const waiting = (k: Known): readonly Sore[] => k.sore.filter((s) => s.worse === 'yes' || s.worse === 'unsure');
/** Nothing can be started until this is false. */
export const onHold = (k: Known): boolean => needsClearing(k) || waiting(k).length > 0;

/* ---------------- how far along ---------------- */

const has = (k: Known, ...ids: Pass[]) => ids.some((id) => k.passed.includes(id));
export const TOPICS: readonly Topic[] = ['wants', 'moves', 'health', 'experience', 'place', 'week', 'numbers', 'name'];
export const TOPIC_NAME: Readonly<Record<Topic, string>> = {
  wants: 'What you want', moves: 'How you move', health: 'Health and pain', experience: 'What you’ve done', place: 'Where, and with what', week: 'Your week', numbers: 'Age, weight and height', name: 'Your name',
};
export function topicDone(t: Topic, k: Known): boolean {
  if (has(k, t)) return true;
  switch (t) {
    case 'wants': return k.wants.length > 0;
    case 'moves': return ((!!k.limits.floor && !floorOpen(k)) || has(k, 'floorhow')) && (MOVES.every((m) => k.limits[m]) || has(k, 'rest'));
    case 'health': return (k.nothingElse || k.sore.length + k.conditions.length + k.avoid.length > 0) && k.sore.every((s) => s.worse !== null)
      && (k.conditions.length + k.avoid.length === 0 || k.cleared !== null);
    case 'experience': return k.experience !== null;
    case 'place': return k.places.length > 0 && (!k.places.some((p) => p !== 'gym') || k.gear !== null || has(k, 'gear')) && (!k.places.includes('gym') || k.gymGear !== null || has(k, 'gymgear'));
    case 'week': return (k.days.length > 0 || has(k, 'days')) && (k.minutes !== null || has(k, 'minutes'));
    case 'numbers': return (k.age !== null || has(k, 'age')) && (k.weight !== null || has(k, 'weight')) && (k.height !== null || has(k, 'height')) && [k.age, k.weight, k.height].every((m) => !m || m.sure);
    case 'name': return k.name !== '' && k.nameSure;
  }
}
/** "It's hard" is not enough for the floor: the plan needs to know whether help makes it possible. */
export const floorOpen = (k: Known): boolean => k.limits.floor?.can === 'hard';
export const topicsLeft = (k: Known): readonly Topic[] => TOPICS.filter((t) => !topicDone(t, k));
