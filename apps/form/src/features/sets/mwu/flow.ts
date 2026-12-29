// The state behind all ten versions: how someone arrives, what comes before the bar, the sets, and what is kept afterwards.
// Each version decides where these are met and in what order. `x` is a version's own small state.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Platform } from 'react-native';
import { before, LIFTS, lightsOf, partsFor, REAL_SETS, secondsOf, shortened, swapped, usuallySkipped, VISITS, type Feel, type Item, type PartId, type WindId } from './data';

export type Stage = 'home' | 'prep' | 'lift' | 'end' | 'saved' | 'pain';
export type Tab = 'today' | 'plan' | 'workout' | 'coach' | 'progress';
export type Entry = { lift: number; kg: number; reps: number; light: boolean };
export type Step = { light: boolean; kg: number; reps: number; /** Which set of its kind, from 1. */ n: number; /** Its place in the untouched ramp. */ slot: number };
export type State<X> = {
  stage: Stage; tab: Tab; day: 'Tuesday' | 'Friday'; feel: Feel; items: Item[]; left: PartId[]; kg: number[]; /** Lighter sets taken out, as "exercise-slot". */ dropped: string[];
  /** The order of the exercises today, as places in LIFTS. */ order: number[]; lift: number; step: number; resting: boolean; reps: number; log: Entry[]; /** Seconds of warm-up done. */ warmed: number;
  wind: WindId[]; keepMinutes: boolean; /** Minutes since the last thing you did, after a break. */ away: number | null; note: string | null; pain: Stage; x: X;
};
export type Flow<X = unknown> = {
  s: State<X>; steps: Step[]; now: Step | undefined; seconds: number;
  put: (patch: Partial<State<X>>, note?: string) => void; own: (patch: Partial<X>, note?: string) => void; /** A clock moving on. What was just changed, and its Undo, stay. */ tick: (patch: Partial<X>) => void; undo: (() => void) | null; go: (stage: Stage, patch?: Partial<State<X>>) => void;
  arrive: (feel: Feel) => void; skip: (key: PartId) => void; bring: (key: PartId) => void; swap: (key: PartId) => void; did: (key: PartId, on?: boolean) => void; shorten: () => void;
  start: () => void; logSet: () => void; jump: (step: number) => void; weigh: (by: number) => void; count: (by: number) => void; ready: () => void; hurts: () => void; finish: () => void; save: () => void; /** The same day a week later, with what Form has learned. */ later: () => void;
};

export function stepsOf(s: Pick<State<unknown>, 'kg' | 'feel' | 'dropped'>, lift: number): Step[] {
  const l = LIFTS[lift], lights = lightsOf(lift, s.kg[lift], s.feel).map((x, slot) => ({ ...x, light: true, n: slot + 1, slot })).filter((x) => !s.dropped.includes(`${lift}-${x.slot}`)).map((x, i) => ({ ...x, n: i + 1 }));
  return [...lights, ...Array.from({ length: l.sets }, (_, i) => ({ light: false, kg: s.kg[lift], reps: l.low, n: i + 1, slot: i }))];
}
const LEFT = usuallySkipped(VISITS);
export function fresh<X>(x: X, tab: Tab): State<X> {
  const s = { stage: 'home' as const, tab, day: 'Tuesday' as const, feel: 'usual' as const, items: partsFor('usual', LEFT), left: LEFT, kg: LIFTS.map((l) => l.kg), dropped: [], order: LIFTS.map((_, i) => i), lift: 0, step: 0, resting: false, reps: 8, log: [], warmed: 0, wind: [], keepMinutes: true, away: null, note: null, pain: 'home' as const, x };
  return s;
}
/** Every set of the day, as if it had been done. */
export function allDone(s: Pick<State<unknown>, 'kg' | 'feel' | 'dropped'>): Entry[] { return LIFTS.flatMap((_, lift) => stepsOf(s, lift).map((x) => ({ lift, kg: x.kg, reps: x.reps, light: x.light }))); }
export const realSets = (log: readonly Entry[]) => log.filter((e) => !e.light).length;

/** The main moments, the same names in every version. A version adds its own on top. */
export function moment<X>(name: string | null | undefined, s: State<X>): Partial<State<X>> {
  const mid = (step: number, more: Partial<State<X>> = {}): Partial<State<X>> => { const steps = stepsOf(s, 0); return { stage: 'lift', step, reps: steps[step].reps, warmed: 200, log: steps.slice(0, step).map((x) => ({ lift: 0, kg: x.kg, reps: x.reps, light: x.light })), ...more }; };
  switch (name) {
    case 'prep': return { stage: 'prep' };
    case 'warm': case 'stiff': return { feel: name, items: partsFor(name, s.left) };
    case 'light': return mid(0);
    case 'set': return mid(stepsOf(s, 0).filter((x) => x.light).length);
    case 'rest': return mid(stepsOf(s, 0).filter((x) => x.light).length + 1, { resting: true });
    case 'away': return mid(stepsOf(s, 0).filter((x) => x.light).length + 1, { away: 14 });
    case 'end': return { stage: 'end', log: allDone(s), warmed: 200 };
    case 'saved': return { stage: 'saved', log: allDone(s), warmed: 200 };
    case 'pain': return { stage: 'pain', pain: 'prep' };
    default: return {};
  }
}
export function asked(name: string): string | null { if (Platform.OS !== 'web' || typeof window === 'undefined') return null; try { return new URLSearchParams(window.location.search).get(name); } catch { return null; } }

export function useFlow<X extends object>(state: string | null | undefined, tab: Tab, x: X, own: Record<string, Partial<State<X>> | ((s: State<X>) => Partial<State<X>>)> = {}, /** What a version takes along to the next visit. */ learned?: (s: State<X>) => Partial<State<X>>): Flow<X> {
  const [box, set] = useState<{ s: State<X>; was: State<X> | null }>(() => { const s = fresh(x, tab), mine = own[state ?? '']; return { s: { ...s, ...moment(state, s), ...(typeof mine === 'function' ? mine(s) : mine) }, was: null }; });
  const { s, was } = box, first = useRef(x), learn = useRef(learned);
  /** A patch with a note can be undone: the note shows where the change happened, with Undo beside it. */
  const change = useCallback((make: (s: State<X>) => Partial<State<X>>, note?: string) => set((b) => ({ s: { ...b.s, note: note ?? null, ...make(b.s) }, was: note ? b.s : null })), []);
  return useMemo<Flow<X>>(() => {
    const steps = stepsOf(s, Math.min(s.lift, LIFTS.length - 1)), now = steps[s.step], on = (key: PartId, make: (i: Item) => Item) => s.items.map((i) => (i.key === key ? make(i) : i));
    const enter = (to: State<X>): Partial<State<X>> => { const first = stepsOf(to, 0)[0]; return { stage: 'lift', lift: 0, step: 0, resting: false, reps: first.reps }; };
    return {
      s, steps, now, seconds: before(s.items, stepsOf(s, 0).filter((x) => x.light).length),
      put: (patch, note) => change(() => patch, note), own: (patch, note) => change((b) => ({ x: { ...b.x, ...patch } }), note), tick: (patch) => set((b) => ({ ...b, s: { ...b.s, x: { ...b.s.x, ...patch } } })), undo: was ? () => set({ s: was, was: null }) : null, go: (stage, patch) => change(() => ({ stage, ...patch })),
      arrive: (feel) => change((b) => ({ feel, items: partsFor(feel, b.left), dropped: [] })),
      skip: (key) => change(() => ({ items: on(key, (i) => ({ ...i, state: 'off' })) }), 'Left out.'), bring: (key) => change(() => ({ items: on(key, (i) => ({ ...i, state: 'on' })) })),
      swap: (key) => change(() => ({ items: on(key, swapped) }), 'Swapped.'), did: (key, yes = true) => change((b) => { const it = b.items.find((i) => i.key === key); return !it || (it.state === 'done') === yes ? {} : { items: on(key, (i) => ({ ...i, state: yes ? 'done' : 'on' })), warmed: Math.max(0, b.warmed + (yes ? 1 : -1) * secondsOf(it)) }; }),
      shorten: () => change((b) => ({ items: shortened(b.items) }), 'Shorter now.'),
      start: () => change(enter),
      logSet: () => change((b) => {
        const all = stepsOf(b, b.lift), step = all[b.step]; if (!step) return {};
        const log = [...b.log, { lift: b.lift, kg: step.kg, reps: b.reps, light: step.light }], next = b.step + 1;
        if (next < all.length) return { log, step: next, reps: all[next].reps, resting: !step.light, away: null };
        const then = b.order[b.order.indexOf(b.lift) + 1];
        if (then !== undefined) return { log, lift: then, step: 0, reps: stepsOf(b, then)[0].reps, resting: true, away: null };
        return { log, stage: 'end', resting: false, away: null };
      }),
      jump: (step) => change(() => ({ step, reps: steps[step].reps, resting: false }), step > s.step ? (steps[s.step].light ? 'Went ahead.' : 'Skipped a set.') : undefined),
      weigh: (by) => change((b) => { const kg = b.kg.map((k, i) => (i === b.lift ? Math.max(LIFTS[i].each ? 1 : 20, Math.min(250, k + by * (LIFTS[i].each ? 1 : 2.5))) : k)), old = stepsOf(b, b.lift), then = stepsOf({ ...b, kg }, b.lift), left = old.length - b.step; return { kg, step: Math.max(0, then.length - left) }; }),
      count: (by) => change((b) => ({ reps: Math.max(1, Math.min(50, b.reps + by)) })), ready: () => change(() => ({ resting: false, away: null })),
      hurts: () => change((b) => ({ stage: 'pain', pain: b.stage })), finish: () => change(() => ({ stage: 'end' })), save: () => change(() => ({ stage: 'saved' })), later: () => change((b) => ({ ...fresh(first.current, tab), day: b.day === 'Tuesday' ? 'Friday' : 'Tuesday', left: b.left, items: partsFor('usual', b.left), kg: b.kg, keepMinutes: b.keepMinutes, ...learn.current?.(b) })),
    };
  }, [s, was, change, tab]);
}

/** Counts down once a second while `on`. The count belongs to `key`: a new key starts it again. */
export function useCountdown(from: number, on: boolean, key: string): number {
  const [left, setLeft] = useState(from), at = useRef(key);
  useEffect(() => { if (at.current !== key) { at.current = key; setLeft(from); } if (!on) return undefined; const id = setInterval(() => setLeft((n) => Math.max(0, n - 1)), 1000); return () => clearInterval(id); }, [from, on, key]);
  return at.current === key ? left : from;
}
export const progressOf = (log: readonly Entry[]) => `${realSets(log)} of ${REAL_SETS} sets`;
