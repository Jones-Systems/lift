// The one shared state and data file: what a person can answer, the plan those answers make, what membership is, and how a
// half finished start is kept on the phone. Invented sample data and placeholder prices throughout.
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Platform } from 'react-native';
import type { MoveFile } from './person/props';

/* ---------------- answers ---------------- */
export type Place = 'home' | 'weights' | 'gym';
export type Level = 'new' | 'some' | 'regular';
export type Area = 'knees' | 'back' | 'shoulders' | 'balance';
export type Minutes = 10 | 20 | 30 | 45;
export type Days = 1 | 2 | 3 | 4;
/** `null` is a question nobody has answered. The plan then uses a cautious guess, and says so. */
export type Answers = { place: Place | null; minutes: Minutes | null; days: Days | null; level: Level | null; care: readonly Area[] | null };
export const NOTHING: Answers = { place: null, minutes: null, days: null, level: null, care: null };
export const GUESS = { place: 'home', minutes: 20, days: 2, level: 'new', care: [] as readonly Area[] } as const;
export type Topic = keyof Answers;
export const settle = (a: Answers) => ({ place: a.place ?? GUESS.place, minutes: a.minutes ?? GUESS.minutes, days: a.days ?? GUESS.days, level: a.level ?? GUESS.level, care: a.care ?? GUESS.care });

export const PLACES: readonly { id: Place; label: string; short: string }[] = [
  { id: 'home', label: 'At home, nothing special', short: 'At home' }, { id: 'weights', label: 'At home, with dumbbells', short: 'Dumbbells' }, { id: 'gym', label: 'At a gym', short: 'Gym' },
];
export const LEVELS: readonly { id: Level; label: string; short: string }[] = [
  { id: 'new', label: 'New to this', short: 'New to it' }, { id: 'some', label: 'Some, not lately', short: 'Not lately' }, { id: 'regular', label: 'Most weeks', short: 'Most weeks' },
];
export const AREAS: readonly { id: Area; label: string }[] = [{ id: 'knees', label: 'Knees' }, { id: 'back', label: 'Lower back' }, { id: 'shoulders', label: 'Shoulders' }, { id: 'balance', label: 'Balance' }];
export const MINUTES: readonly Minutes[] = [10, 20, 30, 45];
export const DAYS: readonly Days[] = [1, 2, 3, 4];
export const areaWords = (care: readonly Area[]) => listed(care.map((id) => AREAS.find((a) => a.id === id)!.label.toLowerCase()));
export const listed = (words: readonly string[]) => (words.length < 2 ? words.join('') : `${words.slice(0, -1).join(', ')} and ${words[words.length - 1]}`);
/** The answer in a few words, or null when it is still a guess. */
export function said(a: Answers, topic: Topic): string | null {
  switch (topic) {
    case 'place': return a.place && PLACES.find((p) => p.id === a.place)!.short;
    case 'minutes': return a.minutes && `${a.minutes} minutes`;
    case 'days': return a.days && (a.days === 1 ? '1 day a week' : `${a.days} days a week`);
    case 'level': return a.level && LEVELS.find((l) => l.id === a.level)!.short;
    case 'care': return a.care && (a.care.length ? `Easy on ${areaWords(a.care)}` : 'Nothing sore');
  }
}

/* ---------------- the plan ---------------- */
export type Slot = 'sit' | 'push' | 'hinge' | 'pull' | 'step' | 'heel' | 'trunk' | 'carry';
export type Move = { slot: Slot; name: string; sets: number; reps: number; unit?: string; cue: string; /** Which answer put it here. */ from: Topic; why: string; guess: boolean; file?: MoveFile; /** Pounds, when the person already told us. */ lb?: number | null };
/** Whether a set of this is done with a weight someone chooses. */
export const weighed = (m: Move) => !!m.lb || /squat|press|deadlift|\brow\b|lunge|carry/i.test(m.name) && !/^bag/i.test(m.name);
type Pick =Pick3 & { from: Topic };
type Pick3 = { name: string; cue: string; why: string; reps?: number; unit?: string; file?: MoveFile };
const at = (from: Topic, name: string, cue: string, why: string, more: { reps?: number; unit?: string; file?: MoveFile } = {}): Pick => ({ from, name, cue, why, ...more });

/** Each part of the body's work, and the version of it that fits the answers. */
const CHOOSE: Record<Slot, (s: ReturnType<typeof settle>) => Pick> = {
  sit: ({ place, level, care }) => care.includes('knees') ? at('care', 'High seat stand', 'Use a seat a little higher than usual', 'A higher seat bends your knees less.')
    : level === 'new' ? at('level', 'Chair stand', 'Lean forward a little, then stand', 'You sit down and stand up already, so it is a movement you know.', { file: 'chair-stand' })
      : place === 'home' ? at('place', 'Slow chair stand', 'Take three seconds to sit down', 'Without weights, going slowly is what makes it work.', { file: 'chair-stand' })
        : place === 'gym' && level === 'regular' ? at('level', 'Back squat', 'Whole foot stays flat', 'You train most weeks and have a rack.', { reps: 6, file: 'back-squat' })
          : at('place', 'Goblet squat', 'Hold the weight close to your chest', 'One weight in front keeps you upright.'),
  push: ({ place, level, care }) => care.includes('shoulders') ? at('care', 'Wall push-up', 'Stop before it pinches', 'Standing at a wall asks less of your shoulders.')
    : level === 'new' ? at('level', 'Wall push-up', 'Step back until it takes some effort', 'You choose how hard it is by where you stand.')
      : place === 'home' ? (level === 'regular' ? at('level', 'Push-up', 'Keep one long line', 'You train most weeks.', { file: 'push-up' }) : at('level', 'Counter push-up', 'Hands on a solid counter', 'Halfway between a wall and the floor.'))
        : place === 'gym' && level === 'regular' ? at('level', 'Bench press', 'Lower with control', 'You train most weeks and have a bench.', { reps: 6, file: 'bench-press' })
          : at('place', place === 'gym' ? 'Chest press machine' : 'Floor press', place === 'gym' ? 'Handles level with your chest' : 'Elbows touch the floor softly', place === 'gym' ? 'The machine holds the path for you.' : 'The floor stops your elbows in time.'),
  hinge: ({ place, level, care }) => care.includes('back') ? at('care', 'Hip bridge', 'Push through your heels', 'Lying down, the floor holds your back.')
    : place === 'home' || level === 'new' ? at(place === 'home' ? 'place' : 'level', 'Hip hinge', 'Push your hips back', 'It teaches bending from the hips before any weight.', { file: 'hip-hinge' })
      : at('place', 'Romanian deadlift', 'Slide the weight down your thighs', 'You have weights, so the back of your legs can work.', place === 'gym' ? { file: 'romanian-deadlift' } : {}),
  pull: ({ place, level }) => place === 'home' ? at('place', 'Bag row', 'One hand on a table, pull the bag to your hip', 'A shopping bag is a good first weight.')
    : place === 'weights' ? at('place', 'One arm row', 'Pull the weight to your hip', 'One dumbbell and a chair are enough.')
      : level === 'regular' ? at('level', 'Bent-over row', 'Pull toward your belly', 'You train most weeks.', { file: 'bent-over-row' }) : at('place', 'Cable row', 'Sit tall, elbows close', 'The cable stays smooth all the way.'),
  step: ({ level, care, place }) => care.includes('knees') ? at('care', 'Side leg raise', 'Toes point forward', 'It strengthens the hip without bending the knee.')
    : care.includes('balance') ? at('care', 'Step back at a counter', 'Two fingers on the counter', 'You practise balance with something to hold.', { file: 'step-back' })
      : level === 'regular' && place !== 'home' ? at('level', 'Reverse lunge', 'Drop straight down', 'One leg at a time shows what a squat hides.', { file: 'reverse-lunge' })
        : level === 'new' ? at('level', 'Step back at a counter', 'Two fingers on the counter', 'One leg at a time, with something to hold.', { file: 'step-back' }) : at('level', 'Step back', 'Front foot stays flat', 'One leg at a time, only as low as feels steady.', { file: 'step-back' }),
  heel: ({ level }) => level === 'regular' ? at('level', 'Single leg heel raise', 'Pause at the top', 'Both legs together would be too easy for you.', { reps: 10 }) : at('minutes', 'Heel raise', 'Rise over the big toe', 'A small movement for ankles and calves that fits anywhere.', { reps: 10, file: 'heel-raise' }),
  trunk: () => at('minutes', 'Dead bug', 'Lower back stays on the floor', 'There is time for your middle as well.'),
  carry: ({ place }) => at('minutes', place === 'home' ? 'Bag carry' : 'Suitcase carry', 'Walk tall, do not lean', 'Carrying on one side trains grip and trunk together.', { reps: 30, unit: 'steps' }),
};
/** Most useful first. A shorter workout keeps the front of the list. */
export const ORDER: Record<Minutes, readonly Slot[]> = { 10: ['sit', 'push', 'heel'], 20: ['sit', 'push', 'hinge', 'pull'], 30: ['sit', 'push', 'hinge', 'pull', 'step', 'heel'], 45: ['sit', 'push', 'hinge', 'pull', 'step', 'heel', 'trunk', 'carry'] };
export const SLOT_WORDS: Record<Slot, string> = { sit: 'Legs', push: 'Pushing', hinge: 'Hips', pull: 'Pulling', step: 'One leg', heel: 'Ankles', trunk: 'Middle', carry: 'Carrying' };

export function planOf(a: Answers): Move[] {
  const s = settle(a), sets = s.level === 'new' || s.minutes <= 20 ? 2 : 3;
  return ORDER[s.minutes].map((slot) => { const p = CHOOSE[slot](s); return { slot, name: p.name, sets, reps: p.reps ?? 8, unit: p.unit, cue: p.cue, from: p.from, why: p.why, guess: a[p.from] === null, file: p.file }; });
}
/** Other versions of the same part, easiest first, for someone who wants a different one. */
export function others(slot: Slot, now: string): Move[] {
  const found = new Map<string, Move>();
  for (const care of [[], ['knees'], ['back'], ['shoulders'], ['balance']] as Area[][]) for (const level of ['new', 'some', 'regular'] as const) for (const place of ['home', 'weights', 'gym'] as const) {
    const p = CHOOSE[slot]({ place, level, care, minutes: 45, days: 2 });
    if (p.name !== now && !found.has(p.name)) found.set(p.name, { slot, name: p.name, sets: 2, reps: p.reps ?? 8, unit: p.unit, cue: p.cue, from: p.from, why: p.why, guess: false, file: p.file });
  }
  return [...found.values()];
}
/** The 3D file for a movement someone wrote down themselves, when Form has that very movement. */
const FILES = new Map((Object.keys(CHOOSE) as Slot[]).flatMap((slot) => others(slot, '')).map((m) => [m.name.toLowerCase(), m.file] as const));
export const fileOf = (name: string): MoveFile | undefined => FILES.get(name.trim().toLowerCase());
type Made = { a: Answers; own: readonly Move[] | null; swap: Partial<Record<Slot, string>>; left: readonly Slot[] };
/** The plan as it stands: the answers' own plan or the routine someone brought, with their swaps. */
export const movesOf = (s: Made): Move[] => (s.own ? [...s.own] : planOf(s.a)).map((m) => { const other = s.swap[m.slot] && others(m.slot, m.name).find((o) => o.name === s.swap[m.slot]); return other ? { ...other, sets: m.sets, why: 'You chose this one.' } : m; });
export const movesToDo = (s: Made): Move[] => movesOf(s).filter((m) => !s.left.includes(m.slot));
export const dose = (m: Pick2) => `${m.sets} × ${m.reps}${m.unit ? ` ${m.unit}` : ''}`;
type Pick2 = { sets: number; reps: number; unit?: string };
/** What one answer did to the plan, in one sentence. The same words are used wherever the change shows. */
export function difference(before: Answers, after: Answers): string {
  const a = planOf(before), b = planOf(after), names = (list: Move[]) => list.map((m) => m.name);
  const added = b.filter((m) => !names(a).includes(m.name)), gone = a.filter((m) => !names(b).includes(m.name)), swapped = added.filter((m) => gone.some((g) => g.slot === m.slot));
  const x = settle(before), y = settle(after);
  if (swapped.length) { const first = swapped[0], old = gone.find((g) => g.slot === first.slot)!; return swapped.length === 1 ? `${old.name} is now ${lower(first.name)}.` : `${old.name} is now ${lower(first.name)}, and ${swapped.length - 1} more changed.`; }
  if (added.length) return `${listed(names(added).map((n, i) => (i ? lower(n) : n)))} added.`;
  if (gone.length) return `${listed(names(gone).map((n, i) => (i ? lower(n) : n)))} left out.`;
  if (x.days !== y.days) return `${WEEK[y.days].length === 1 ? 'One day' : `${NUMBER[y.days]} days`} now: ${listed(WEEK[y.days])}.`;
  if (b[0].sets !== a[0].sets) return `${b[0].sets} sets of each instead of ${a[0].sets}.`;
  return SAME;
}
const SAME = 'This fits the plan you have, so nothing moved.';
/** Whether any answer to this question would change the plan as it stands. If none would, it is not asked. */
export function matters(a: Answers, topic: Topic): boolean {
  const options: Partial<Answers>[] = topic === 'place' ? PLACES.map((p) => ({ place: p.id })) : topic === 'level' ? LEVELS.map((l) => ({ level: l.id })) : topic === 'minutes' ? MINUTES.map((minutes) => ({ minutes })) : topic === 'days' ? DAYS.map((days) => ({ days })) : AREAS.map((x) => ({ care: [x.id] }));
  return options.some((patch) => difference(a, { ...a, ...patch }) !== SAME);
}
/** A movement's name inside a sentence. */
export const lower = (name: string) => (name.startsWith('Romanian') ? name : name.charAt(0).toLowerCase() + name.slice(1));
export const NUMBER = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight'];
/** The sample starts on Tuesday 29 December 2026. */
export const TODAY = 'Tuesday, December 29';
export const WEEK: Record<Days, readonly string[]> = { 1: ['Tuesday'], 2: ['Tuesday', 'Friday'], 3: ['Tuesday', 'Thursday', 'Saturday'], 4: ['Tuesday', 'Wednesday', 'Friday', 'Saturday'] };

/* ---------------- health ---------------- */
export const SIGNS = ['Chest pain or pressure when I exert myself', 'Fainting or dizzy spells', 'Getting out of breath in a way that is new', 'A heart condition, stroke or surgery in the last year', 'A pain that is new, severe or getting worse', 'A doctor has asked me not to exercise'] as const;
/** The same sign inside a sentence that starts with "You told us about". */
export const SIGN_WORDS = ['chest pain or pressure', 'fainting or dizzy spells', 'new breathlessness', 'a heart condition, stroke or surgery', 'a pain that is new, severe or getting worse', 'a doctor asking you not to exercise'] as const;
/** A warning sign inside someone's own words: which of the signs it is, or null. It is looked for before anything else in the text. */
export function warns(text: string): number | null {
  if (/chest (?:\w+ )?(?:pain|hurt|tight|pressure)|(?:pain|pressure|tight\w*) (?:in|on|across) (?:my|the) chest/i.test(text)) return 0;
  if (/\bfaint|dizz|\bblack\w* ?out|\bpass(?:ed|ing)? out/i.test(text)) return 1;
  return /(?:out of|short of|catch my|lose my) breath|breathless/i.test(text) ? 2 : null;
}
export type Health = 'unasked' | 'clear' | 'stop' | 'seen';

/* ---------------- membership: placeholders ---------------- */
export type Term = 'year' | 'month';
export type Member = 'none' | 'trial' | 'free';
export const PRICE = { year: '$96', month: '$14', yearByMonth: '$8', two: '$132', twoByMonth: '$11' } as const;
export const TRIAL = { days: 14, remind: 'January 10', ends: 'January 12' } as const;
export const priceOf = (term: Term) => (term === 'year' ? `${PRICE.year} a year` : `${PRICE.month} a month`);
export const renews = (term: Term, price = priceOf(term)) => `Free until ${TRIAL.ends}, then ${price}, renewing until you cancel with Apple.`;
export const FREE_KEEPS = ['The first week of this plan', 'Any single workout, whenever you like', 'Logging, and everything you have written down'] as const;
export const MEMBER_ADDS = ['Weeks that change with how your sets went', 'Coach, to ask or to swap anything', 'Every movement shown in 3D'] as const;

/* ---------------- the flow ---------------- */
export type Core = {
  at: string; trail: readonly string[]; a: Answers; health: Health; signs: readonly number[]; term: Term; member: Member;
  /** The last change, in words, with the answers from before it. */ note: string | null; before: Answers | null;
  /** Opened again after being closed half way. */ resumed: boolean; closed: boolean; tab: Tab; working: boolean; done: number; left: readonly Slot[];
  /** Movements swapped for another of the same part. */ swap: Partial<Record<Slot, string>>; /** A list that did not come from the answers, such as a routine someone brought. */ own: readonly Move[] | null;
};
export type Tab = 'today' | 'plan' | 'coach' | 'progress';
export type Patch<X> = Partial<Omit<Core, 'at' | 'trail'>> & { x?: Partial<X> };
export type Flow<X> = {
  v: number; s: Core & { x: X }; go: (to: string, patch?: Patch<X>) => void; back: () => void; canBack: boolean; put: (patch: Patch<X>) => void; answer: (patch: Partial<Answers>) => void; undo: () => void;
  later: () => void; reopen: () => void; restart: () => void;
};
const BLANK: Omit<Core, 'at'> = { trail: [], a: NOTHING, health: 'unasked', signs: [], term: 'year', member: 'none', note: null, before: null, resumed: false, closed: false, tab: 'today', working: false, done: 0, left: [], swap: {}, own: null };

const web = Platform.OS === 'web' && typeof window !== 'undefined';
export const asked = (name: string): string | null => { if (!web) return null; try { return new URLSearchParams(window.location.search).get(name); } catch { return null; } };
const keyOf = (v: number) => `form.set-mob.${v}`;
function kept<X>(v: number): (Core & { x: X }) | null { if (!web) return null; try { return JSON.parse(window.localStorage.getItem(keyOf(v)) ?? 'null') as (Core & { x: X }) | null; } catch { return null; } }
function keep(v: number, s: unknown | null) { if (!web) return; try { if (s) window.localStorage.setItem(keyOf(v), JSON.stringify(s)); else window.localStorage.removeItem(keyOf(v)); } catch (error) { console.info('This browser keeps nothing', error); } }

/** One start, kept on the phone after every step, so closing Form half way loses nothing. A named state is a sample and is not kept. */
export function useFlow<X>(v: number, first: string, x: X, named: Readonly<Record<string, Partial<Core> & { x?: Partial<X> }>>, state?: string | null, /** What a version settles by itself before anyone answers. */ a: Answers = NOTHING): Flow<X> {
  const start = useMemo(() => ({ ...BLANK, at: first, x, a }), [first, x, a]);
  const sample = state && named[state] ? named[state] : null;
  const [s, setS] = useState<Core & { x: X }>(() => {
    if (sample) return { ...start, ...sample, x: { ...x, ...sample.x } };
    const old = kept<X>(v);
    return old && typeof old.at === 'string' && old.at !== first ? { ...start, ...old, x: { ...x, ...old.x }, closed: false, working: false, resumed: !old.member || old.member === 'none' } : start;
  });
  useEffect(() => { if (!sample) keep(v, s.at === first ? null : s); }, [v, s, first, sample]);
  const put = useCallback((patch: Patch<X>) => setS((p) => ({ ...p, ...patch, x: { ...p.x, ...patch.x } })), []);
  const go = useCallback((to: string, patch: Patch<X> = {}) => setS((p) => ({ ...p, note: null, before: null, resumed: false, ...patch, x: { ...p.x, ...patch.x }, trail: to === p.at ? p.trail : [...p.trail, p.at], at: to })), []);
  const back = useCallback(() => setS((p) => (p.trail.length ? { ...p, note: null, before: null, resumed: false, at: p.trail[p.trail.length - 1], trail: p.trail.slice(0, -1) } : p)), []);
  const answer = useCallback((patch: Partial<Answers>) => setS((p) => { const a = { ...p.a, ...patch }; return { ...p, a, before: p.a, note: difference(p.a, a) }; }), []);
  const undo = useCallback(() => setS((p) => (p.before ? { ...p, a: p.before, before: null, note: null } : p)), []);
  const later = useCallback(() => put({ closed: true } as Patch<X>), [put]);
  const reopen = useCallback(() => put({ closed: false, resumed: true } as Patch<X>), [put]);
  const restart = useCallback(() => { keep(v, null); setS(start); }, [start, v]);
  return { v, s, go, back, canBack: s.trail.length > 0, put, answer, undo, later, reopen, restart };
}
