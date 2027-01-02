// The people around one made-up person: who is training now, what they chose to share, and what this person chose to share back.
// Someone's progress, days and logs are only here because they turned them on. Nobody is late, and nothing is ranked.
import { useEffect, useState } from 'react';
import { addDays, monday, sayDay, shortDate, TODAY, weekday, weekOf } from '../../whole/core/dates';
import { useForm } from '../../whole/core/store';
import type { DoneMove, Facts, SetGoal } from '../../whole/core/types';
import { findGroup, hidden, messagesOf, myGroups, noOneYet, peopleStart, type Group, type PeopleKept, type Sees } from '../../whole/areas/people/groups';

export type Reply = { id: string; from: string; text: string };
export type Shared = { id: string; date: string; name: string; minutes: number; moves: DoneMove[]; /** Left out unless they chose to show them. */ weights: boolean; words?: string; replies?: Reply[]; at?: string };
export type Tone = 'aqua' | 'leaf' | 'mint' | 'line';
export type Pal = {
  id: string; name: string; tone: Tone;
  /** What they let the group see of today. */ today?: 'doing' | 'done' | 'resting';
  /** The workout under way: how far it was when this app opened. Their weights stay theirs. */ going?: { name: string; moves: { id: string; sets: number }[]; done: number; since: string };
  /** The days they train, Monday is 0. Null when they keep their week to themselves. */ days: number[] | null; /** How many of this week's are done. */ did?: number; /** How the week goes, when that is all they let you see. */ week?: { done: number; of: number };
  words?: string; shared: Shared[];
};
const reps = (n: number, count: number, load: number | null = null): SetGoal[] => Array.from({ length: n }, () => ({ reps: count, load }));
const start = monday(TODAY);

const robin: Pal = { id: 'robin', name: 'Robin', tone: 'aqua', today: 'doing', days: [2, 4], did: 0, going: { name: 'Step and press', since: '9:12 AM', done: 6, moves: [{ id: 'step-up', sets: 3 }, { id: 'supported-row', sets: 3 }, { id: 'overhead-press', sets: 3 }, { id: 'glute-bridge', sets: 3 }] },
  shared: [{ id: 'robin-1', date: addDays(start, -3), name: 'Step and press', minutes: 29, weights: false, words: 'First week back after a cold. Kept it easy.', moves: [{ id: 'step-up', sets: reps(3, 8) }, { id: 'supported-row', sets: reps(3, 10) }, { id: 'overhead-press', sets: reps(2, 8) }] }] };
const jo: Pal = { id: 'jo', name: 'Jo', tone: 'leaf', today: 'done', days: [0, 1, 2, 5], did: 3,
  shared: [{ id: 'jo-1', date: TODAY, at: '6:40 AM', name: 'Legs and press', minutes: 31, weights: true, words: 'Third one this week. Split squats felt steady for once.',
    moves: [{ id: 'split-squat', sets: [{ reps: 8, load: null }, { reps: 8, load: null }, { reps: 7, load: null }] }, { id: 'floor-press', sets: [{ reps: 10, load: 15 }, { reps: 10, load: 15 }, { reps: 8, load: 20 }] }, { id: 'glute-bridge', sets: reps(3, 12) }, { id: 'calf-raise', sets: reps(2, 15) }],
    replies: [{ id: 'r1', from: 'Robin', text: 'Nice! What did you change?' }, { id: 'r2', from: 'Jo', text: 'Went lighter and slowed down on the way down.' }, { id: 'r3', from: 'Reed', text: 'Stealing that for Friday.' }] },
  { id: 'jo-2', date: addDays(start, 1), name: 'Back and arms', minutes: 27, weights: true, moves: [{ id: 'supported-row', sets: reps(3, 10, 20) }, { id: 'bicep-curl', sets: reps(3, 10, 10) }] }] };
const reed: Pal = { id: 'reed', name: 'Reed', tone: 'mint', today: 'resting', days: [0, 1, 4], did: 2, words: 'Rest day here. Back at it Friday.', shared: [{ id: 'reed-1', date: addDays(start, 1), name: 'Hips and core', minutes: 34, weights: false, moves: [{ id: 'dumbbell-hinge', sets: reps(3, 10) }, { id: 'dead-bug', sets: reps(3, 6) }] }] };
const sam: Pal = { id: 'sam', name: 'Sam', tone: 'line', days: null, shared: [] };
const plain = (id: string, name: string, tone: Tone, days: number[] | null, more: Partial<Pal> = {}): Pal => ({ id, name, tone, days, did: days?.filter((d) => d < weekday(TODAY)).length, shared: [], ...more });
const more: Pal[] = [
  plain('alexandrina', 'Alexandrina', 'aqua', [1, 3, 5]), plain('maria-fernanda', 'Maria Fernanda', 'leaf', [0, 2, 4], { today: 'done', shared: [{ id: 'mf-1', date: TODAY, at: '5:55 AM', name: 'Full body before work', minutes: 42, weights: false, moves: [{ id: 'goblet-squat', sets: reps(4, 8) }, { id: 'push-up', sets: reps(3, 9) }] }] }),
  plain('christopher', 'Christopher', 'mint', [2, 5], { today: 'doing', going: { name: 'Legs', since: '9:20 AM', done: 2, moves: [{ id: 'goblet-squat', sets: 4 }, { id: 'reverse-lunge', sets: 3 }, { id: 'calf-raise', sets: 2 }] } }),
  plain('bo', 'Bo', 'line', null), plain('priya', 'Priya', 'aqua', [3, 6]), plain('tomasz', 'Tomasz', 'leaf', [0, 3]), plain('lee', 'Lee', 'mint', null),
];
/** A group of two, the usual five, a full one of twelve, and one where nobody shares anything. */
export type Size = 'crew' | 'two' | 'twelve' | 'quiet' | 'alone';
const sizes: Record<Size, Pal[]> = { crew: [robin, jo, reed, sam], two: [jo], twelve: [robin, jo, reed, sam, ...more], quiet: [robin, jo, reed, sam].map((p) => ({ id: p.id, name: p.name, tone: p.tone, days: null, shared: [] })), alone: [] };

export type Given = { id: string; /** One of this person's own saved workouts. */ session: string; to: string[]; weights: boolean; words: string };
export type Kept = {
  size: Size; /** The group whose people stand in the row. */ group?: string; /** Who was cheered today. */ cheers: string[]; replies: (Reply & { to: string })[];
  /** Lets people who are training see how far along this workout is. Off until someone turns it on. */ show: boolean;
  given: Given[]; asked: { who: string; date: string }[]; notes: { who: string; text: string }[]; hushed: string[]; blocked: string[]; /** Keeps the numbers folded in a workout until they are wanted. */ calmly?: boolean;
};
export const first: Kept = { size: 'crew', cheers: [], replies: [], show: false, given: [], asked: [], notes: [], hushed: [], blocked: [] };
export const withKept = (f: Facts, patch: Partial<Kept>): Facts => ({ ...f, areas: { ...f.areas, crew: { ...f.areas.crew, ...patch } } });
/* ---------------- the groups someone is in ---------------- */

/** The shared app keeps the groups: which ones, who is blocked, what each one sees. Here nothing is seen until it is turned on. */
export const peopleOf = (f: Pick<Facts, 'areas'>): PeopleKept => { const was = f.areas.people as Partial<PeopleKept> | undefined; return { ...peopleStart, ...was, sees: was?.sees ?? {} }; };
export const withPeople = (f: Facts, patch: Partial<PeopleKept>): Facts => ({ ...f, areas: { ...f.areas, people: { ...peopleOf(f), ...patch } } });
export const seesOf = (k: PeopleKept, group: string): Sees => k.sees[group] ?? hidden;
/** Nobody here yet, and nobody has asked. */
export const onMyOwn = (f: Facts): Facts => withPeople(withKept(f, { size: 'alone' }), noOneYet);
/** A real person who helps, once they are let in. */
export const DANA: Pal = { id: 'trainer', name: 'Dana', tone: 'mint', days: null, shared: [] };
const TONES: readonly Tone[] = ['aqua', 'leaf', 'mint', 'line'], known = new Map([robin, jo, reed, sam, ...more].map((p) => [p.name, p.tone]));
/** One person, one color, whichever group they stand in. */
const toneOf = (name: string): Tone => known.get(name) ?? TONES[[...name].reduce((n, c) => n + c.charCodeAt(0), 0) % TONES.length];
const doing: readonly NonNullable<Pal['going']>[] = [{ name: 'Rows and presses', since: '9:05 AM', done: 5, moves: [{ id: 'supported-row', sets: 3 }, { id: 'floor-press', sets: 3 }, { id: 'calf-raise', sets: 2 }] }, { name: 'Legs', since: '9:18 AM', done: 2, moves: [{ id: 'sit-to-stand', sets: 3 }, { id: 'step-up', sets: 3 }, { id: 'glute-bridge', sets: 2 }] }];
function palsIn(g: Group, size: Size): Pal[] {
  if (g.id === 'movers') return sizes[size]; let turn = 0;
  return g.friends.map((f) => ({ id: f.id, name: f.name, tone: toneOf(f.name), today: f.today, going: f.today === 'doing' ? doing[(turn += 1) % 2] : undefined, days: null, week: f.week ?? undefined,
    shared: g.messages.filter((m) => m.from === f.name && m.log).map((m) => ({ id: m.id, date: m.log!.date, name: m.log!.name, minutes: 12, moves: m.log!.moves, weights: !m.log!.noWeights, words: m.text, replies: g.messages.filter((r) => r.to === m.id).map((r) => ({ id: r.id, from: r.from, text: r.text })) })) }));
}
/** What people said, without the workouts they shared. Replies stay with what they answer. */
export function saidIn(f: Pick<Facts, 'areas'>, g: Group) {
  const k = peopleOf(f), all = messagesOf(k, g), logs = new Set(g.messages.filter((m) => m.log).map((m) => m.id));
  return all.filter((m) => !m.to && !logs.has(m.id)).map((m) => ({ ...m, replies: all.filter((r) => r.to === m.id).map((r) => ({ id: r.id, from: r.from, text: r.text })) }));
}

const rank = (p: Pal) => (p.today === 'doing' ? 0 : p.today === 'done' ? 1 : p.today === 'resting' ? 2 : 3);
export function useCrew() {
  const { s, mine, change } = useForm(), [kept, keep] = mine('crew', first), people = peopleOf(s), groups = myGroups(people), group: Group | undefined = groups.find((g) => g.id === kept.group) ?? groups[0];
  const free = (p: Pal) => !kept.blocked.includes(p.id) && !people.blocked.includes(p.name), palsOf = (g: Group) => palsIn(g, kept.size).filter(free).sort((a, b) => rank(a) - rank(b)), pals = group ? palsOf(group) : [];
  return { kept, keep, people, groups, group, pals, palsOf, /** Everyone in any of your groups. */ around: groups.flatMap(palsOf), alone: !pals.length, now: pals.find((p) => p.today === 'doing'),
    named: (id: string) => pals.find((p) => p.id === id) ?? groups.flatMap((g) => palsIn(g, kept.size)).filter(free).find((p) => p.id === id),
    /** Changes what the shared app keeps about people. */ put: (words: string, patch: Partial<PeopleKept>) => change(words, (f) => withPeople(f, patch)),
    cheer: (p: Pal) => { if (!kept.cheers.includes(p.id)) keep({ cheers: [...kept.cheers, p.id] }, `${p.name} gets your cheer.`); } };
}
/** Gone from every page and every group, and never told. */
export const block = (f: Facts, p: Pick<Pal, 'id' | 'name'>): Facts => withPeople(withKept(f, { blocked: [...new Set([...((f.areas.crew?.blocked as string[] | undefined) ?? []), p.id])] }), { blocked: [...new Set([...peopleOf(f).blocked, p.name])] });
export const unblock = (f: Facts, name: string): Facts => withPeople(withKept(f, { blocked: ((f.areas.crew?.blocked as string[] | undefined) ?? []).filter((id) => id !== name.toLowerCase().replace(/ /g, '-')) }), { blocked: peopleOf(f).blocked.filter((x) => x !== name) });
export const anyone = (f: Pick<Facts, 'areas'>, id: string) => findGroup(peopleOf(f), id);
/** What someone is up to, in two or three words. Nobody is late. */
export const sayNow = (p: Pal) => (p.today === 'doing' ? 'Training now' : p.today === 'done' ? 'Done today' : p.today === 'resting' ? 'Resting today' : p.week ? (p.week.done ? `${p.week.done} of ${p.week.of} this week` : `${p.week.of} planned`) : p.days ? `${p.days.length} days a week` : 'Private');
/** One letter, or two when someone else has the same one. */
export const letters = (name: string, all: readonly { name: string }[]) => (all.filter((x) => x.name !== name && x.name[0] === name[0]).length ? name.slice(0, 2) : name.slice(0, 1));
/** "Jo", "Jo and Robin", "Jo, Robin and Reed". */
export const together = (names: readonly string[]) => (names.length < 2 ? names[0] ?? '' : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`);
/** The day of something logged. It always names the date. */
export const logDay = (iso: string) => { const said = sayDay(iso); return said.includes(',') ? said : `${said}, ${shortDate(iso)}`; };
export const trainsOn = (p: Pal, date: string) => !!p.days?.includes(weekday(date));
export const daysIn = (p: Pal) => weekOf(TODAY).map((d, i) => ({ date: d, trains: !!p.days?.includes(i), done: !!p.days && p.days.indexOf(i) > -1 && p.days.indexOf(i) < (p.did ?? 0) }));

/* ---------------- how far along someone is ---------------- */

const opened = Date.now(), SET = 48_000;
export function useSlowly(on: boolean) { const [now, setNow] = useState(() => Date.now()); useEffect(() => { if (!on) return undefined; const timer = setInterval(() => setNow(Date.now()), 4000); return () => clearInterval(timer); }, [on]); return now; }
export const setsOf = (p: Pal) => p.going?.moves.map((m) => m.sets) ?? [];
/** Made-up people move on by themselves, a set at a time, and stop at their last one. */
export function farOf(p: Pal, now: number) {
  const g = p.going!, all = g.moves.reduce((n, m) => n + m.sets, 0), done = Math.min(all - 1, g.done + Math.floor((now - opened) / SET)); let at = 0, before = 0;
  while (at < g.moves.length - 1 && done >= before + g.moves[at].sets) { before += g.moves[at].sets; at += 1; }
  return { done, all, at, set: done - before + 1, move: g.moves[at] };
}
const ORDER = ['first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth'];
export const nth = (i: number) => ORDER[i] ?? `${i + 1}th`;
