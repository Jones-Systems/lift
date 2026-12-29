// The one workout behind all ten versions: a sample plan, what was logged, and every change that can be made to it.
// Pure, so a test can walk it. Everything here is invented sample data and stays on the page.
import type { MoveId } from '../../../variants/d/moves';

export type SetLog = { reps: number; kg: number | null };
export type Item = {
  id: MoveId; name: string; sets: number; reps: number; /** Null for bodyweight. */ kg: number | null; each?: boolean; bar?: boolean;
  step: number; rest: number; last: readonly SetLog[]; note?: string; skipped?: boolean; /** The exercise this one replaced. */ was?: string; /** Two exercises with the same letter can alternate. */ pair?: string;
};
export type Logged = SetLog & { item: number; set: number; /** Reps left in the tank, if the person said. */ left?: number };
export type Phase = 'start' | 'set' | 'rest' | 'done' | 'saved';
export type Chat = { who: 'you' | 'coach'; text: string };
export type State = {
  phase: Phase; items: readonly Item[]; at: number; set: number; reps: number; kg: number | null; log: readonly Logged[];
  startedAt: number; pausedAt: number | null; restFrom: number; restFor: number; paired: boolean; chat: readonly Chat[];
  note: string | null; before: State | null;
};
export type Action =
  | { type: 'start'; now: number } | { type: 'reps' | 'kg'; by: number } | { type: 'values'; reps: number; kg?: number | null }
  | { type: 'log'; now: number } | { type: 'go' } | { type: 'more-rest' } | { type: 'effort'; left: number } | { type: 'jump'; to: number }
  | { type: 'swap'; to: MoveId } | { type: 'skip'; now: number } | { type: 'lighter' } | { type: 'fit'; minutes: number } | { type: 'pair' }
  | { type: 'edit'; item: number; set: number; reps: number } | { type: 'pause'; now: number } | { type: 'resume'; now: number }
  | { type: 'finish' } | { type: 'save' } | { type: 'undo' } | { type: 'reset' } | { type: 'say'; text: string; reply?: string };

export const TITLE = 'Strength A';
const x = (n: number, reps: number, kg: number | null): SetLog[] => Array.from({ length: n }, () => ({ reps, kg }));
export const PLAN: readonly Item[] = [
  { id: 'back-squat', name: 'Back squat', sets: 4, reps: 6, kg: 70, bar: true, step: 2.5, rest: 150, pair: 'a', last: [...x(3, 6, 67.5), { reps: 5, kg: 67.5 }], note: 'Slightly wider stance felt better.' },
  { id: 'bench-press', name: 'Bench press', sets: 4, reps: 6, kg: 55, bar: true, step: 2.5, rest: 120, pair: 'b', last: [...x(2, 6, 55), ...x(2, 5, 55)], note: 'Rack pin at 4.' },
  { id: 'bent-over-row', name: 'Bent-over row', sets: 3, reps: 10, kg: 45, bar: true, step: 2.5, rest: 90, pair: 'b', last: x(3, 10, 42.5) },
  { id: 'reverse-lunge', name: 'Reverse lunge', sets: 3, reps: 8, kg: 14, each: true, step: 2, rest: 90, last: x(3, 8, 12) },
  { id: 'push-up', name: 'Push-up', sets: 2, reps: 12, kg: null, step: 0, rest: 60, pair: 'a', last: [{ reps: 12, kg: null }, { reps: 10, kg: null }] },
];
type Swap = Pick<Item, 'id' | 'name' | 'reps' | 'kg' | 'each' | 'bar' | 'step'> & { why: string };
const S = (id: MoveId, name: string, reps: number, kg: number | null, step: number, why: string, more: Partial<Swap> = {}): Swap => ({ id, name, reps, kg, step, why, ...more });
const SWAPS: Partial<Record<MoveId, readonly Swap[]>> = {
  'back-squat': [S('reverse-lunge', 'Reverse lunge', 8, 14, 2, 'No rack needed', { each: true }), S('deadlift', 'Deadlift', 5, 80, 2.5, 'Same bar, from the floor', { bar: true })],
  'bench-press': [S('push-up', 'Push-up', 12, null, 0, 'No bench needed'), S('overhead-press', 'Overhead press', 6, 35, 2.5, 'Same bar, standing', { bar: true })],
  'bent-over-row': [S('pull-up', 'Pull-up', 6, null, 0, 'Bar overhead, no plates'), S('biceps-curl', 'Biceps curl', 12, 10, 1, 'Lighter on the back', { each: true })],
  'reverse-lunge': [S('calf-raise', 'Calf raise', 12, 16, 2, 'Less room needed', { each: true }), S('romanian-deadlift', 'Romanian deadlift', 8, 55, 2.5, 'Both feet on the floor', { bar: true })],
  'push-up': [S('bench-press', 'Bench press', 10, 40, 2.5, 'Lying on the bench', { bar: true }), S('lateral-raise', 'Lateral raise', 12, 6, 1, 'Easier on the wrists', { each: true })],
};
export const swapsFor = (it: Item): readonly Swap[] => SWAPS[it.id] ?? [S('back-squat', 'Back squat', 6, 60, 2.5, 'Barbell, in the rack', { bar: true }), S('push-up', 'Push-up', 12, null, 0, 'No equipment')];

export const setsDone = (s: State, item: number) => s.log.filter((l) => l.item === item).length;
export const logOf = (s: State, item: number, set: number) => s.log.find((l) => l.item === item && l.set === set);
export const itemDone = (s: State, i: number) => !!s.items[i].skipped || setsDone(s, i) >= s.items[i].sets;
export const totalSets = (s: State) => s.items.reduce((n, it) => n + (it.skipped ? 0 : it.sets), 0);
export const loggedSets = (s: State) => s.log.length;
const WORK = 45;
/** Seconds still to go: about 45 for a set, plus its rest. An estimate, and always worded as one. */
export const secondsLeft = (s: State) => s.items.reduce((n, it, i) => n + (it.skipped ? 0 : Math.max(0, it.sets - setsDone(s, i)) * (WORK + it.rest * (s.paired ? 0.7 : 1))), 0);
export const minutesLeft = (s: State) => Math.round(secondsLeft(s) / 60);
export const kgText = (kg: number | null, each?: boolean) => (kg === null ? 'bodyweight' : `${kg} kg${each ? ' each' : ''}`);
export const target = (it: Item) => (it.kg === null ? `${it.reps} reps, bodyweight` : `${it.reps} × ${kgText(it.kg, it.each)}`);
export const elapsed = (s: State, now: number) => (s.startedAt ? Math.max(0, Math.floor(((s.pausedAt ?? now) - s.startedAt) / 1000)) : 0);
export const restLeft = (s: State, now: number) => (s.phase === 'rest' ? Math.max(0, Math.ceil(s.restFor - ((s.pausedAt ?? now) - s.restFrom) / 1000)) : 0);
export const clock = (sec: number) => `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;
export const volume = (s: State) => s.log.reduce((n, l) => n + l.reps * (l.kg ?? 0) * (s.items[l.item].each ? 2 : 1), 0);

/** Plates for one side of a 20 kg bar, heaviest first. */
export function plates(kg: number, bar = 20): number[] {
  const out: number[] = []; let side = (kg - bar) / 2;
  for (const p of [25, 20, 15, 10, 5, 2.5, 1.25]) while (side >= p - 1e-6) { out.push(p); side -= p; }
  return out;
}

/** The exercise that alternates with this one, while it still has sets to do. */
export function partner(s: State, i = s.at): number | null {
  const pair = s.items[i].pair; if (!s.paired || !pair) return null;
  const k = s.items.findIndex((it, n) => n !== i && it.pair === pair && !itemDone(s, n)); return k < 0 ? null : k;
}
function after(s: State): { at: number; set: number } | null {
  const firstOpen = (i: number) => { for (let n = 1; n <= s.items[i].sets; n += 1) if (!logOf(s, i, n)) return n; return s.items[i].sets; };
  const mate = partner(s);
  if (mate !== null && !itemDone(s, mate)) return { at: mate, set: firstOpen(mate) };
  if (!itemDone(s, s.at)) return { at: s.at, set: firstOpen(s.at) };
  for (let k = 1; k <= s.items.length; k += 1) { const i = (s.at + k) % s.items.length; if (!itemDone(s, i)) return { at: i, set: firstOpen(i) }; }
  return null;
}
/** Points the controls at a set, filled in with what was used last in this workout, or the plan. */
function aim(s: State, at: number, set: number): State {
  const it = s.items[at], prior = [...s.log].reverse().find((l) => l.item === at);
  return { ...s, at, set, reps: it.reps, kg: prior ? prior.kg : it.kg };
}
const fresh = (): State => ({ phase: 'start', items: PLAN, at: 0, set: 1, reps: PLAN[0].reps, kg: PLAN[0].kg, log: [], startedAt: 0, pausedAt: null, restFrom: 0, restFor: 0, paired: false, chat: [], note: null, before: null });
const change = (s: State, next: State, note: string): State => ({ ...next, note, before: { ...s, before: null, note: null } });
const patchItem = (s: State, i: number, patch: Partial<Item>) => s.items.map((it, k) => (k === i ? { ...it, ...patch } : it));

export function reduce(s: State, a: Action): State {
  const it = s.items[s.at];
  switch (a.type) {
    case 'start': return { ...aim(s, 0, 1), phase: 'set', startedAt: a.now, note: null, before: null };
    case 'reps': return { ...s, reps: Math.min(50, Math.max(0, s.reps + a.by)) };
    case 'kg': return s.kg === null ? s : { ...s, kg: Math.min(300, Math.max(it.bar ? 20 : 0, s.kg + a.by * it.step)) };
    case 'values': return { ...s, reps: Math.min(50, Math.max(0, a.reps)), kg: s.kg === null || a.kg == null ? s.kg : Math.min(300, Math.max(0, a.kg)) };
    case 'log': {
      if (s.phase !== 'set' || logOf(s, s.at, s.set)) return s;
      const logged = { ...s, log: [...s.log, { item: s.at, set: s.set, reps: s.reps, kg: s.kg }] }, next = after(logged), note = s.kg === null ? `${s.reps} reps logged` : `${s.reps} × ${kgText(s.kg, it.each)} logged`;
      return change(s, next ? { ...aim(logged, next.at, next.set), phase: 'rest', restFrom: a.now, restFor: s.paired && next.at !== s.at ? 45 : it.rest } : { ...logged, phase: 'done' }, note);
    }
    case 'go': return s.phase === 'rest' ? { ...s, phase: 'set', note: null, before: null } : s;
    case 'more-rest': return { ...s, restFor: s.restFor + 30 };
    case 'effort': return { ...s, log: s.log.map((l, i) => (i === s.log.length - 1 ? { ...l, left: a.left } : l)) };
    case 'jump': {
      if (itemDone(s, a.to) || a.to === s.at) return s;
      let set = 1; while (logOf(s, a.to, set)) set += 1;
      return change(s, { ...aim(s, a.to, set), phase: 'set' }, `Moved to ${s.items[a.to].name.toLowerCase()}`);
    }
    case 'swap': {
      const to = swapsFor(it).find((w) => w.id === a.to); if (!to || itemDone(s, s.at)) return s;
      const { why: _why, ...move } = to, done = setsDone(s, s.at), next: Item = { ...it, each: undefined, bar: undefined, ...move, sets: it.sets - done, last: [], note: undefined, was: it.name };
      // Sets already done stay on record under the exercise they were done with; the swap takes over the sets that are left.
      if (done) return change(s, { ...aim({ ...s, items: [...s.items.slice(0, s.at), { ...it, sets: done }, next, ...s.items.slice(s.at + 1)], log: s.log.map((l) => (l.item > s.at ? { ...l, item: l.item + 1 } : l)) }, s.at + 1, 1) }, `Swapped for ${to.name.toLowerCase()}`);
      return change(s, { ...s, items: s.items.map((i, k) => (k === s.at ? next : i)), reps: to.reps, kg: to.kg }, `Swapped for ${to.name.toLowerCase()}`);
    }
    case 'skip': {
      const skipped = { ...s, items: patchItem(s, s.at, { skipped: true }) }, next = after(skipped);
      return change(s, next ? { ...aim(skipped, next.at, next.set), phase: 'set' } : { ...skipped, phase: 'done' }, `${it.name} skipped`);
    }
    case 'lighter': {
      if (s.kg === null) return change(s, { ...s, reps: Math.max(1, s.reps - 2) }, 'Two fewer reps');
      const kg = Math.max(it.bar ? 20 : 0, Math.round((s.kg * 0.9) / it.step) * it.step); return change(s, { ...s, kg }, `Now ${kgText(kg, it.each)}`);
    }
    case 'fit': {
      const items = s.items.map((i) => ({ ...i })), trial = () => ({ ...s, items });
      for (let guard = 0; guard < 40 && minutesLeft(trial()) > a.minutes; guard += 1) {
        const open = items.map((i, k) => ({ i, k })).filter(({ i, k }) => !i.skipped && i.sets > Math.max(1, setsDone(s, k), k === s.at ? s.set : 0)).sort((p, q) => q.i.sets - p.i.sets || q.k - p.k)[0];
        if (!open) break; open.i.sets -= 1;
      }
      const cut = totalSets(s) - totalSets(trial()); return cut ? change(s, trial(), `${cut} ${cut === 1 ? 'set' : 'sets'} taken out`) : s;
    }
    case 'pair': return change(s, { ...s, paired: !s.paired }, s.paired ? 'One at a time' : 'Paired');
    case 'edit': return change(s, { ...s, log: s.log.map((l) => (l.item === a.item && l.set === a.set ? { ...l, reps: Math.max(0, a.reps) } : l)) }, `Set ${a.set} is now ${Math.max(0, a.reps)} reps`);
    case 'pause': return s.pausedAt ? s : { ...s, pausedAt: a.now };
    case 'resume': { if (!s.pausedAt) return s; const gap = a.now - s.pausedAt; return { ...s, pausedAt: null, startedAt: s.startedAt + gap, restFrom: s.restFrom + gap }; }
    case 'finish': return change(s, { ...s, phase: 'done', pausedAt: null }, 'Finished early');
    case 'save': return { ...s, phase: 'saved', note: null, before: { ...s, before: null, note: null } };
    case 'undo': return s.before ? { ...s.before, chat: s.chat.length > s.before.chat.length ? [...s.chat, { who: 'coach', text: 'Undone. Nothing else changed.' }] : s.before.chat } : s;
    case 'reset': return { ...fresh(), paired: s.paired };
    case 'say': return { ...s, chat: [...s.chat, { who: 'you', text: a.text }, ...(a.reply ? [{ who: 'coach' as const, text: a.reply }] : [])] };
  }
}

/** Reads "5 at 70", "5x70", "5 reps" or "5" as a set. Anything else is a question. */
export function readSet(text: string): { reps: number; kg?: number } | null {
  const m = /^\s*(\d{1,2})\s*(?:reps?)?\s*(?:(?:at|x|×|@|,|with)\s*(\d{1,3}(?:\.\d+)?)\s*(?:kg)?)?\s*$/i.exec(text);
  return m ? { reps: Number(m[1]), ...(m[2] ? { kg: Number(m[2]) } : {}) } : null;
}
/** The coach's sample answers: short, and honest about what this preview can do. */
export function answer(text: string, s: State): string {
  const q = text.toLowerCase(), it = s.items[s.at];
  if (/hurt|pain|dizzy|unwell/.test(q)) return 'Stop this set. You can swap the exercise, skip it, or finish here. If it doesn’t settle, speak to a clinician.';
  if (/heavy|hard|light/.test(q)) return `Take it down about ten percent. ${it.kg === null ? 'Two fewer reps does the same.' : 'Your reps stay the same.'}`;
  if (/taken|busy|rack|swap|instead/.test(q)) return `Do another exercise first, or swap ${it.name.toLowerCase()} for something close.`;
  if (/how|form|cue/.test(q)) return 'Start with the first cue and leave the rest for later sets.';
  return 'I can make this lighter, swap it, or talk you through the cues.';
}

export const STATES = ['start', 'set', 'rest', 'swap', 'help', 'pause', 'list', 'last', 'done', 'saved'] as const;
export type StateName = (typeof STATES)[number];
/** The workout as it stands in each named state. */
export function launch(name: string | null | undefined, now: number, paired = false): State {
  const play = (n: number) => { let s = reduce({ ...fresh(), paired }, { type: 'start', now: now - 60000 - n * 170000 }); for (let i = 0; i < n; i += 1) s = reduce(reduce(s, { type: 'log', now: now - 32000 }), { type: 'go' }); return s; };
  switch (name) {
    case 'set': case 'swap': case 'help': case 'list': return play(2);
    case 'pause': return reduce(play(2), { type: 'pause', now });
    case 'rest': return reduce(play(1), { type: 'log', now: now - 32000 });
    case 'last': return play(15);
    case 'done': return reduce(play(15), { type: 'log', now });
    case 'saved': return reduce(reduce(play(15), { type: 'log', now }), { type: 'save' });
    default: return { ...fresh(), paired };
  }
}
