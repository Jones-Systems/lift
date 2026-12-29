// The one shared data and logic file of the cardio set: sample week, how minutes count, the sentence reader, time-first
// suggestions, lamp-post intervals, week clashes and the sample pulse. Everything here is invented sample data.
//
// Rules every version keeps:
// - Talking leads. Advice comes from the talk answer, the person's own words and minutes done, never from pulse.
// - Counting follows general public guidance for adults (see NOTES.md for links): 150 minutes a week in which you can
//   talk but not sing; a minute in which you can say only a few words counts as two; strength on two days.
import { useCallback, useState } from 'react';

export type Talk = 'sing' | 'talk' | 'words';
export type Kind = 'walk' | 'ride' | 'swim' | 'stairs' | 'errand';
export type Outing = Readonly<{ id: string; day: number; kind: Kind; title: string; minutes: number; talk: Talk; note?: string }>;
export type Lift = Readonly<{ day: number; title: string; legs: boolean; done: boolean }>;

export const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'] as const;
export const TODAY = 2;
export const GUIDE = { minutes: 150, lifts: 2, source: 'General public guidance for adults (CDC). It isn’t written for you in particular.' } as const;

/** The talk test in plain words. `counts` is what one minute adds toward the week. */
export const TALK: Record<Talk, { say: string; short: string; level: string; counts: 0 | 1 | 2; how: string }> = {
  sing: { say: 'I could have sung', short: 'Easy enough to sing', level: 'Easy', counts: 0, how: 'Good for you, and outside the 150' },
  talk: { say: 'I could talk, not sing', short: 'Talking, not singing', level: 'Steady', counts: 1, how: 'Each minute counts once' },
  words: { say: 'Only a few words at a time', short: 'A few words at a time', level: 'Hard', counts: 2, how: 'Each minute counts twice' },
};
export const TALKS: readonly Talk[] = ['sing', 'talk', 'words'];

export const LIFTS: readonly Lift[] = [
  { day: 1, title: 'Legs, heavy', legs: true, done: true },
  { day: 4, title: 'Upper body', legs: false, done: false },
];

export const WEEK: readonly Outing[] = [
  { id: 'shops', day: 0, kind: 'errand', title: 'Walk to the shops and back', minutes: 24, talk: 'talk' },
  { id: 'dog', day: 0, kind: 'walk', title: 'Evening stroll', minutes: 20, talk: 'sing' },
  { id: 'ride', day: 2, kind: 'ride', title: 'Ride to work', minutes: 26, talk: 'talk' },
  { id: 'stairs', day: 2, kind: 'stairs', title: 'Stairs at the station', minutes: 6, talk: 'words' },
];

export const worth = (minutes: number, talk: Talk) => minutes * TALK[talk].counts;
export function totals(outings: readonly Outing[], lifts: readonly Lift[] = LIFTS) {
  let counted = 0, moved = 0; const days = new Set<number>();
  for (const o of outings) { counted += worth(o.minutes, o.talk); moved += o.minutes; days.add(o.day); }
  const lifted = lifts.filter((l) => l.done).length;
  return { counted, moved, days: days.size, lifted, left: Math.max(0, GUIDE.minutes - counted), liftsLeft: Math.max(0, GUIDE.lifts - lifted) };
}

/* ---------------- state with one step of undo ---------------- */

export type Change<S> = Readonly<{ value: S; before: S | null; said: string | null; at: string | null }>;
/** A value whose last change can always be taken back. `at` says where the change happened, so Undo shows there. */
export function useUndo<S>(first: S | (() => S)) {
  const [state, setState] = useState<Change<S>>(() => ({ value: typeof first === 'function' ? (first as () => S)() : first, before: null, said: null, at: null }));
  const change = useCallback((next: S | ((was: S) => S), said: string | null = null, at: string | null = null) => {
    setState((was) => ({ value: typeof next === 'function' ? (next as (w: S) => S)(was.value) : next, before: said ? was.value : null, said, at }));
  }, []);
  const undo = useCallback(() => setState((was) => (was.before === null ? was : { value: was.before, before: null, said: null, at: null })), []);
  return { ...state, change, undo };
}

/* ---------------- a sentence becomes a session (version 3) ---------------- */

export type Part = Readonly<{ text: string; is?: 'kind' | 'minutes' | 'talk' | 'hills' }>;
export type Heard = Readonly<{ parts: readonly Part[]; kind: Kind | null; minutes: number | null; talk: Talk | null; hills: boolean; now: boolean }>;
const NUMBER: Record<string, number> = { five: 5, ten: 10, fifteen: 15, twenty: 20, 'twenty-five': 25, thirty: 30, forty: 40, 'forty-five': 45, fifty: 50, sixty: 60 };
const FINDERS: readonly { is: NonNullable<Part['is']>; find: RegExp }[] = [
  { is: 'minutes', find: /an hour and a half|half an hour|quarter of an hour|three quarters of an hour|an hour|(?:\d+|twenty-five|forty-five|five|ten|fifteen|twenty|thirty|forty|fifty|sixty)[ -]?(?:minutes|minute|mins|min)\b/i },
  { is: 'talk', find: /could have sung|could(?: just about| still)? (?:talk|chat)(?:, not sing)?|could(?:n’t|n't| not) (?:talk|speak)|could only say a few words|only a few words(?: came)?(?: at a time)?|a few words|chatt(?:ed|ing)(?: all the way| the whole way)?|out of breath|had to stop(?: to breathe| for breath)?|puffed/i },
  { is: 'talk', find: /(?:nice and |very )?(?:easy|gentle|slow)\b/i },
  { is: 'hills', find: /\b(?:very )?hilly\b|uphill|up (?:the|a) hill|steep|hills?\b/i },
  { is: 'kind', find: /walk(?:ed|ing)?|stroll(?:ed)?|sw[aiu]m(?:ming)?|lengths|rode|ride|bik(?:e|ed|ing)|cycl(?:e|ed|ing)|stairs|shops?|errands?/i },
];
function readMinutes(text: string): number | null {
  const t = text.toLowerCase();
  if (t.includes('hour and a half')) return 90;
  if (t.includes('three quarters')) return 45;
  if (t.includes('half an hour')) return 30;
  if (t.includes('quarter')) return 15;
  if (t.includes('an hour')) return 60;
  const digits = /\d+/.exec(t); if (digits) return Number(digits[0]);
  const word = t.split(/ |-(?=min)/)[0]; return NUMBER[word] ?? null;
}
const readTalk = (text: string): Talk => (/not (?:talk|speak)|n’t|n't|breath|few words|puffed|had to stop/i.test(text) ? 'words' : /sung|easy|gentle|slow/i.test(text) ? 'sing' : 'talk');
const readKind = (text: string): Kind => (/sw|length/i.test(text) ? 'swim' : /rode|ride|bik|cycl/i.test(text) ? 'ride' : /stair/i.test(text) ? 'stairs' : /shop|errand/i.test(text) ? 'errand' : 'walk');

/** Reads one plain sentence. It marks the words it understood and never guesses what is missing. */
export function readSentence(sentence: string): Heard {
  const found: { is: NonNullable<Part['is']>; from: number; to: number }[] = [];
  for (const { is, find } of FINDERS) {
    const hit = find.exec(sentence); if (!hit) continue;
    const from = hit.index, to = from + hit[0].length;
    if (!found.some((f) => f.is === is || (from < f.to && to > f.from))) found.push({ is, from, to });
  }
  found.sort((a, b) => a.from - b.from);
  const parts: Part[] = []; let at = 0;
  for (const f of found) { if (f.from > at) parts.push({ text: sentence.slice(at, f.from) }); parts.push({ text: sentence.slice(f.from, f.to), is: f.is }); at = f.to; }
  if (at < sentence.length) parts.push({ text: sentence.slice(at) });
  const get = (is: Part['is']) => parts.find((p) => p.is === is)?.text;
  const kind = get('kind'), minutes = get('minutes'), talk = get('talk');
  return { parts, kind: kind ? readKind(kind) : null, minutes: minutes ? readMinutes(minutes) : null, talk: talk ? readTalk(talk) : null, hills: !!get('hills'),
    now: /^\s*(?:i’m |i'm )?(?:going|off|about to|heading|starting)\b/i.test(sentence) };
}

/** Changes the sentence itself, so what is kept always reads the way it was understood. */
export function fixSentence(sentence: string, fix: { minutes?: number; talk?: Talk }): string {
  const { parts } = readSentence(sentence), swap = (is: Part['is'], text: string) => parts.map((p) => (p.is === is ? text : p.text)).join('');
  if (fix.minutes !== undefined) return parts.some((p) => p.is === 'minutes') ? swap('minutes', `${fix.minutes} minutes`) : `${sentence}, ${fix.minutes} minutes`;
  if (!fix.talk) return sentence;
  const said = parts.find((p) => p.is === 'talk')?.text, plain = { sing: 'could have sung', talk: 'could talk, not sing', words: 'could only say a few words' } as const;
  // "Slow" or "easy" describes the walk, so it stays and the answer is added.
  return said && !/easy|gentle|slow/i.test(said) ? swap('talk', plain[fix.talk]) : `${sentence}, and I ${plain[fix.talk]}`;
}

/* ---------------- what fits the time you have (version 2) ---------------- */

export type Legs = 'fresh' | 'heavy';
export type Place = 'outside' | 'inside';
export type Fit = Readonly<{ id: string; title: string; why: string; aim: Talk; split: readonly [number, number, number]; kind: Kind }>;
/** Easy start, the main part, easy finish. They always add up to the time you gave. */
export function split(minutes: number): readonly [number, number, number] {
  const edge = Math.max(1, Math.min(5, Math.round(minutes * 0.15)));
  return [edge, minutes - 2 * edge, edge];
}
export function fits(minutes: number, legs: Legs, place: Place): readonly Fit[] {
  const s = split(minutes), long = minutes >= 25;
  if (place === 'inside') return [
    { id: 'bike', kind: 'ride', title: 'Exercise bike, light gear', why: legs === 'heavy' ? 'Turning the pedals lightly asks little of tired legs' : 'Warm, dry and easy to stop', aim: 'talk', split: s },
    legs === 'heavy' ? { id: 'indoor-walk', kind: 'walk', title: 'Laps of the shopping centre', why: 'Flat and dry', aim: 'talk', split: s }
      : { id: 'stairs', kind: 'stairs', title: 'Stairs at home, up briskly and down slowly', why: 'Hold the rail on the way down', aim: 'words', split: s },
  ];
  if (legs === 'heavy') return [
    { id: 'flat', kind: 'walk', title: long ? 'The flat path by the river' : 'Flat walk, out and back', why: 'You lifted heavy with your legs yesterday', aim: 'talk', split: s },
    { id: 'errand', kind: 'errand', title: 'An errand on foot', why: 'It counts like any other walk', aim: 'talk', split: s },
  ];
  return [
    { id: 'hill', kind: 'walk', title: long ? 'The hill, twice' : 'The hill, once', why: 'You say your legs feel fine', aim: 'words', split: s },
    { id: 'brisk', kind: 'walk', title: 'Brisk walk, out and back', why: 'No hills, steady all the way', aim: 'talk', split: s },
  ];
}

/* ---------------- lamp-post intervals (version 9) ---------------- */

export type Stretch = Readonly<{ hard: boolean; seconds: number }>;
/** Counts real stretches. Hard seconds count twice, the easy ones between them once. */
export function countStretches(stretches: readonly Stretch[]) {
  const sum = (hard: boolean) => stretches.filter((x) => x.hard === hard).reduce((n, x) => n + x.seconds, 0) / 60;
  const hard = sum(true), easy = sum(false);
  return { hard, easy, worth: Math.round(hard * 2 + easy), rounds: stretches.filter((x) => x.hard).length };
}
/** A stretch three times longer than the others before it usually means a tap was missed. */
export function missedTap(stretches: readonly Stretch[], current: number, hard: boolean): boolean {
  const same = stretches.filter((x) => x.hard === hard); if (same.length < 2) return false;
  return current > 3 * (same.reduce((n, x) => n + x.seconds, 0) / same.length);
}

/* ---------------- the week board (version 10) ---------------- */

export type Block = Readonly<{ id: string; day: number; lane: 'lift' | 'move'; title: string; minutes: number; talk: Talk; legs: boolean; done: boolean }>;
export const BOARD: readonly Block[] = [
  { id: 'legs', day: 1, lane: 'lift', title: 'Legs, heavy', minutes: 45, talk: 'talk', legs: true, done: true },
  { id: 'upper', day: 4, lane: 'lift', title: 'Upper body', minutes: 40, talk: 'talk', legs: false, done: false },
  { id: 'shops', day: 0, lane: 'move', title: 'Shops on foot', minutes: 24, talk: 'talk', legs: false, done: true },
  { id: 'hills', day: 2, lane: 'move', title: 'Hill walk', minutes: 30, talk: 'words', legs: true, done: false },
  { id: 'swim', day: 3, lane: 'move', title: 'Swim', minutes: 30, talk: 'talk', legs: false, done: false },
  { id: 'ride', day: 5, lane: 'move', title: 'Flat ride', minutes: 40, talk: 'talk', legs: false, done: false },
];
/** Two sessions that are both hard on the legs, on the same day or on days next to each other. */
export function clashes(blocks: readonly Block[]): readonly (readonly [Block, Block])[] {
  const tough = blocks.filter((b) => b.legs && (b.lane === 'lift' || b.talk === 'words')), out: (readonly [Block, Block])[] = [];
  tough.forEach((a, i) => tough.slice(i + 1).forEach((b) => { if (Math.abs(a.day - b.day) <= 1) out.push(a.day <= b.day ? [a, b] : [b, a]); }));
  return out;
}
export function boardTotals(blocks: readonly Block[]) {
  const move = blocks.filter((b) => b.lane === 'move'), sum = (list: readonly Block[]) => list.reduce((n, b) => n + worth(b.minutes, b.talk), 0);
  return { planned: sum(move), done: sum(move.filter((b) => b.done)), lifts: blocks.filter((b) => b.lane === 'lift').length };
}

/* ---------------- sample pulse (version 8) ---------------- */

export type Beat = Readonly<{ at: number; bpm: number | null }>;
/** An invented trace, one reading every 10 seconds: a climb, a lost signal, and one reading that can't be right. */
export function samplePulse(second: number): number | null {
  const step = Math.floor(second / 10);
  if (step >= 78 && step < 87) return null;
  if (step >= 108 && step < 111) return 188;
  const climb = 82 + 34 * (1 - Math.exp(-step / 14)), hill = step > 52 && step < 78 ? 16 * Math.sin(((step - 52) / 26) * Math.PI) : 0;
  return Math.round(climb + hill + 2 * Math.sin(step * 1.7));
}
export type Reading = Readonly<{ state: 'ok' | 'lost' | 'odd'; bpm: number | null }>;
/** Hides a missing reading, and one that jumps further than a pulse can in ten seconds. It never fills the gap. */
export function readPulse(beats: readonly Beat[], jump = 35): readonly Reading[] {
  let last: number | null = null;
  return beats.map(({ bpm }) => {
    if (bpm === null) return { state: 'lost', bpm: null };
    if (last !== null && Math.abs(bpm - last) > jump) return { state: 'odd', bpm };
    last = bpm; return { state: 'ok', bpm };
  });
}

export const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;
export const mins = (n: number) => `${n} ${n === 1 ? 'minute' : 'minutes'}`;
