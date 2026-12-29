// One session for every layout: what is logged, what comes next, and how to take a change back. Pure, so it can be tested.
import { createContext, useContext } from 'react';
import type { MoveId } from '../../../variants/d/moves';
import { itemFrom, MINUTES_PER_SET, moveOf, REST_SECONDS, WORKOUT, type Item } from './data';
export type { Item };

export type Log = { reps: number; weight: number };
export type Panel = 'swap' | 'help' | 'pause' | 'left';
/** Where a change happened, so its words and Undo can stand beside it. */
export type Where = 'log' | 'weight' | 'movement' | 'order' | 'time';
export type State = {
  phase: 'start' | 'set' | 'rest' | 'done';
  items: Item[]; at: number; logs: Record<string, Log[]>; draft: Log; cue: number;
  panel: Panel | null; restEnds: number | null; /** When the workout was paused, or null while it runs. */ pausedAt: number | null;
  change: { where: Where; text: string; before: State } | null;
  /** Left part way: the start offers to carry on. */ away: boolean; saved: boolean;
};
export type Action =
  | { type: 'start'; now: number } | { type: 'log'; now: number } | { type: 'log-as'; log: Log; now: number } | { type: 'next' } | { type: 'more-rest'; now: number }
  | { type: 'reps'; by: number } | { type: 'weight'; by: number } | { type: 'set-draft'; draft: Partial<Log> } | { type: 'lighter' }
  | { type: 'cue'; to: number } | { type: 'panel'; to: Panel | null; now: number }
  | { type: 'swap'; to: MoveId } | { type: 'later' } | { type: 'go-to'; key: string } | { type: 'fit'; minutes: number }
  | { type: 'undo' } | { type: 'clear-change' } | { type: 'finish' } | { type: 'leave' } | { type: 'save' } | { type: 'again' };

const draftOf = (item: Item): Log => ({ reps: item.reps, weight: item.weight });
export const fresh = (): State => ({ phase: 'start', items: WORKOUT.items, at: 0, logs: {}, draft: draftOf(WORKOUT.items[0]), cue: 0, panel: null, restEnds: null, pausedAt: null, change: null, away: false, saved: false });

export const logsOf = (s: State, item: Item): Log[] => s.logs[item.key] ?? [];
export const isDone = (s: State, item: Item): boolean => logsOf(s, item).length >= item.sets;
export const current = (s: State): Item => s.items[s.at];
/** The set being done, or up next: 1 is the first. */
export const setNumber = (s: State): number => Math.min(current(s).sets, logsOf(s, current(s)).length + 1);
export const setsLeft = (s: State): number => s.items.reduce((n, i) => n + Math.max(0, i.sets - logsOf(s, i).length), 0);
export const setsDone = (s: State): number => s.items.reduce((n, i) => n + logsOf(s, i).length, 0);
export const minutesLeft = (s: State): number => Math.max(1, Math.round(setsLeft(s) * MINUTES_PER_SET));
/** The item after the current one that still has sets, or null. */
export function following(s: State): Item | null {
  for (let k = 1; k < s.items.length; k += 1) { const item = s.items[(s.at + k) % s.items.length]; if (!isDone(s, item)) return item; }
  return null;
}
export const restLeft = (s: State, now: number): number => (s.restEnds === null ? 0 : Math.max(0, Math.ceil((s.restEnds - (s.pausedAt ?? now)) / 1000)));
export const clock = (seconds: number): string => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
export const plural = (n: number, one: string): string => `${n} ${one}${n === 1 ? '' : 's'}`;

/** A movement's name inside a sentence; proper names keep their capital. */
export const inText = (name: string): string => (name.startsWith('Romanian') ? name : name.toLowerCase());
const kg = (w: number) => `${Number.isInteger(w) ? w : w.toFixed(1)} kg`;
/** The weight in words. A movement without weight says so. */
export const weightText = (item: Pick<Item, 'bodyweight' | 'each'>, w: number): string => (w <= 0 ? 'bodyweight' : item.bodyweight ? `bodyweight plus ${kg(w)}` : `${kg(w)}${item.each ? ' each' : ''}`);
export const logText = (item: Item, log: Log): string => (log.weight <= 0 ? `${plural(log.reps, 'rep')}, bodyweight` : `${log.reps} at ${weightText(item, log.weight)}`);
/** Every movement in one sentence. */
export const listText = (items: readonly Item[]): string => `${items.map((i, k) => (k ? inText(i.name) : i.name)).join(', ')}.`;
export const planText = (item: Item): string => `${plural(item.sets, 'set')} of ${item.reps}, ${weightText(item, item.weight)}`;

const change = (before: State, next: State, where: Where, text: string): State => ({ ...next, change: { where, text, before: { ...before, change: null, panel: null } } });
const settle = (s: State, at: number): State => ({ ...s, at, draft: draftOf(s.items[at]), cue: 0 });
const clampReps = (n: number) => Math.min(30, Math.max(1, n)), clampWeight = (n: number) => Math.min(200, Math.max(0, n));
const running = (s: State, now: number): State => (s.pausedAt === null ? s : { ...s, pausedAt: null, restEnds: s.restEnds === null ? null : s.restEnds + (now - s.pausedAt) });

function log(s: State, entry: Log, now: number): State {
  const item = current(s); if (s.phase === 'start' || s.phase === 'done' || isDone(s, item)) return s;
  const n = setNumber(s), logs = { ...s.logs, [item.key]: [...logsOf(s, item), entry] };
  let next: State = { ...s, logs, draft: entry, phase: 'rest', restEnds: now + REST_SECONDS * 1000 };
  if (isDone(next, item)) { const after = following(next); next = after ? settle(next, next.items.indexOf(after)) : { ...next, phase: 'done', restEnds: null }; }
  return change(s, next, 'log', isDone(next, item) ? `${item.name} done, last set ${logText(item, entry)}` : `Set ${n} logged, ${logText(item, entry)}`);
}

export function reducer(s: State, a: Action): State {
  const item = current(s);
  switch (a.type) {
    case 'start': return { ...s, phase: 'set', away: false, panel: null, pausedAt: null, change: null, restEnds: null };
    case 'log': return log(s, s.draft, a.now);
    case 'log-as': return log(s, { reps: clampReps(a.log.reps), weight: clampWeight(a.log.weight) }, a.now);
    case 'next': return s.phase === 'rest' ? { ...s, phase: 'set', restEnds: null, change: null } : s;
    case 'more-rest': return s.phase === 'rest' ? { ...s, restEnds: Math.max(a.now, s.restEnds ?? 0) + 30000 } : s;
    case 'reps': return { ...s, draft: { ...s.draft, reps: clampReps(s.draft.reps + a.by) } };
    case 'weight': return { ...s, draft: { ...s.draft, weight: clampWeight(s.draft.weight + a.by * item.step) } };
    case 'set-draft': return { ...s, draft: { reps: clampReps(a.draft.reps ?? s.draft.reps), weight: clampWeight(a.draft.weight ?? s.draft.weight) } };
    case 'lighter': { const w = clampWeight(s.draft.weight - 2 * item.step); return change(s, { ...s, draft: { ...s.draft, weight: w }, panel: null }, 'weight', `Weight now ${weightText(item, w)}`); }
    case 'cue': return { ...s, cue: (a.to + 3) % 3 };
    case 'panel': {
      if (a.to === 'pause') return { ...s, panel: 'pause', pausedAt: s.pausedAt ?? a.now };
      return s.panel === 'pause' ? { ...running(s, a.now), panel: a.to } : { ...s, panel: a.to };
    }
    case 'swap': {
      // Sets already done stay with the movement they were done with; the rest go to the new one.
      const had = logsOf(s, item).length, to = itemFrom(had ? `${item.key}${a.to}` : item.key, a.to, item.sets - had), items = [...s.items];
      if (had) items.splice(s.at, 1, { ...item, sets: had }, to); else items[s.at] = to;
      return change(s, { ...settle({ ...s, items, panel: null }, had ? s.at + 1 : s.at) }, 'movement', `${moveOf(a.to).name} instead of ${inText(item.name)}`);
    }
    case 'later': {
      if (!following(s)) return s;
      const items = s.items.filter((i) => i !== item); items.push(item); const at = items.findIndex((i) => !isDone(s, i));
      return change(s, settle({ ...s, items, panel: null }, at), 'order', `${item.name} moved to the end`);
    }
    case 'go-to': {
      const at = s.items.findIndex((i) => i.key === a.key); if (at < 0 || at === s.at || isDone(s, s.items[at])) return s;
      return change(s, { ...settle(s, at), panel: null, phase: s.phase === 'start' ? 'start' : 'set', restEnds: null }, 'order', `Now ${inText(s.items[at].name)}`);
    }
    case 'fit': {
      // Fewer sets, starting from the end of the list and never touching what is done.
      const room = Math.max(1, Math.round(a.minutes / MINUTES_PER_SET)); let over = setsLeft(s) - room; if (over <= 0) return s;
      let items = s.items.map((i) => ({ ...i }));
      for (let floor = 2; floor >= 0 && over > 0; floor -= 1) for (let k = items.length - 1; k >= 0 && over > 0; k -= 1) {
        const least = Math.max(logsOf(s, items[k]).length + (k === s.at ? 1 : 0), floor); while (items[k].sets > least && over > 0) { items[k].sets -= 1; over -= 1; }
      }
      const key = item.key; items = items.filter((i) => i.sets > 0);
      return change(s, { ...s, items, at: items.findIndex((i) => i.key === key), panel: null }, 'time', `Now about ${a.minutes} minutes`);
    }
    case 'undo': return s.change ? s.change.before : s;
    case 'clear-change': return s.change ? { ...s, change: null } : s;
    case 'finish': return { ...s, phase: 'done', panel: null, pausedAt: null, restEnds: null, change: null };
    case 'leave': return { ...s, phase: 'start', panel: null, pausedAt: null, away: true, change: null };
    case 'save': return { ...s, saved: true, change: null };
    case 'again': return fresh();
  }
}

/** Opens a layout part way through, for `&state=`. */
export function launch(name: string | null, now: number): State {
  let s = fresh(); const run = (...list: Action[]) => { for (const a of list) s = reducer(s, a); };
  if (!name || name === 'start') return s;
  run({ type: 'start', now });
  if (name === 'rest') run({ type: 'log', now });
  else if (name === 'swap' || name === 'help' || name === 'pause' || name === 'left') run({ type: 'panel', to: name, now });
  else if (name === 'last' || name === 'done') { while (setsLeft(s) > (name === 'done' ? 0 : 1)) run({ type: 'log', now }, { type: 'next' }); }
  else if (name === 'bodyweight') run({ type: 'go-to', key: 'b' }, { type: 'swap', to: 'push-up' });
  return s;
}

/** A set in someone's own words: "9 at 40", "8 reps, 35 kg", "12". */
export function parseSet(text: string, draft: Log): Log | null {
  const words: Record<string, string> = { five: '5', six: '6', seven: '7', eight: '8', nine: '9', ten: '10', eleven: '11', twelve: '12' };
  const plain = text.toLowerCase().replace(/[a-z]+/g, (w) => words[w] ?? w), found = plain.match(/\d+(?:[.,]\d+)?/g)?.map((n) => Number(n.replace(',', '.')));
  if (!found?.length || found[0] < 1 || found[0] > 30 || !Number.isInteger(found[0]) || (found[1] ?? 0) > 200) return null;
  return { reps: found[0], weight: found[1] ?? draft.weight };
}

export type Answer = { text: string; offers: readonly ('lighter' | 'swap' | 'more-rest' | 'finish' | 'cue')[] };
export const QUESTIONS = ['It feels too heavy', 'Something hurts', 'Where should I feel it?'] as const;
/** The coach's sample answers. Real ones would come from the coach. */
export function answer(text: string, s: State): Answer {
  const q = text.toLowerCase(), item = current(s), m = moveOf(item.move);
  if (/hurt|pain|sore|knee|back|shoulder|ache|dizzy/.test(q)) return { text: 'Stop this movement for today. You can swap it or finish here. If the pain is sharp or stays, have someone look at it.', offers: ['swap', 'finish'] };
  if (/heavy|hard|too much|tired/.test(q)) return s.draft.weight > 0 ? { text: `Take a little off and keep the same reps. ${weightText(item, clampWeight(s.draft.weight - 2 * item.step))} is a good next try.`, offers: ['lighter', 'more-rest'] } : { text: 'Do fewer reps this time, and rest as long as you need.', offers: ['more-rest', 'swap'] };
  if (/feel|where|muscle/.test(q)) return { text: m.feel, offers: ['cue', 'swap'] };
  if (/rack|bench|bar|busy|equipment|swap|instead/.test(q)) return { text: 'You can do something close to it instead.', offers: ['swap'] };
  return { text: `For ${inText(item.name)}, start with this: ${m.cues[0].toLowerCase()}. Is it the weight, or how it feels?`, offers: ['lighter', 'swap'] };
}

export type Api = { s: State; act: (a: Action) => void; now: number; calm: boolean; width: number; height: number; top: number; bottom: number; large: boolean };
export const ApiContext = createContext<Api | null>(null);
export function useApi(): Api { const api = useContext(ApiContext); if (!api) throw new Error('A workout layout needs its page'); return api; }
