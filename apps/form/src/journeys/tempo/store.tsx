import React, { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { Movement } from '../athlete/contract';
import { civil, monday, shift } from '../dates';
import type { Journey } from '../model';
import type { JourneyPort, Move, Unit } from '../port';
import { shownLoad } from '../weight';
import { displayNumber } from '../wheel/model';

export type SetTarget = { reps: number; kg: number | null };
/** A short burst of movement outside a workout. */
export type Snack = { id: string; day: string; minutes: number; name: string; movement: Movement };
export type Message = { id: string; from: 'you' | 'coach'; text: string; actions?: CoachAction[] };
export type CoachAction = 'swap' | 'lighter' | 'shorter' | 'move-day' | 'rest-day' | 'guide' | 'resume' | 'progress';
export type Topic = 'unwell' | 'not-working' | null;

/** What Tempo remembers beside the shared sample: set-by-set targets, snacks, how it felt and the coach thread. */
type Extras = {
  targets: Record<string, SetTarget[]>; snacks: Snack[]; feel: Record<string, string>; cheers: Record<string, number>; chat: Message[];
  /** Starred exercise ids, in the person's own order. */
  favourites: string[];
  /** How Progress was last left: period, measure and hidden exercises. */
  views: Record<string, unknown>;
};
type Store = Extras & {
  setTargets(move: Move, targets: SetTarget[]): void;
  addSnack(snack: Omit<Snack, 'id'>): void; removeSnack(id: string): void;
  setFeel(session: string, feel: string): void; cheer(member: string): void;
  say(...messages: Omit<Message, 'id'>[]): void; clear(): void;
  star(id: string): void; orderFavourites(ids: string[]): void; setView(name: string, value: unknown): void;
};

export const snackMenu: { name: string; movement: Movement; minutes: number; line: string }[] = [
  { name: 'Calf raises', movement: 'calf-raise', minutes: 2, line: 'Rise onto your toes, lower slowly. Hold a counter if you like.' },
  { name: 'Wall push-ups', movement: 'wall-push-up', minutes: 3, line: 'Hands on the wall, a few easy presses.' },
  { name: 'Chair stands', movement: 'bodyweight-squat', minutes: 2, line: 'Sit down and stand up, at your own pace.' },
  { name: 'Floor bridges', movement: 'glute-bridge', minutes: 4, line: 'Lie on your back, lift your hips, breathe out.' },
];

function sampleSnacks(today: string): Snack[] {
  const base = monday(today);
  const rows: Snack[] = [];
  for (let week = -9; week <= 0; week++) for (const day of [1, 3, 5].slice(0, 1 + ((week + 12) % 3))) {
    const iso = shift(base, week * 7 + day);
    if (iso >= today) continue;
    const item = snackMenu[(week + 9 + day) % snackMenu.length];
    rows.push({ id: 'snack-' + iso, day: iso, minutes: item.minutes, name: item.name, movement: item.movement });
  }
  return rows;
}
/** How some of the example workouts felt; a few are left unanswered, as people do. */
const sampleFeel = ['right', '', 'hard', 'right', 'easy', '', 'rough', 'right', 'hard', ''];
const feltBefore = (data: JourneyPort, today: string) => Object.fromEntries(data.history
  .filter(session => session.startedAt.slice(0, 10) < today)
  .map((session, i) => [session.id, sampleFeel[i % sampleFeel.length]]).filter(([, feel]) => feel)) as Record<string, string>;
const blank: Extras = { targets: {}, snacks: [], feel: {}, cheers: {}, chat: [], favourites: [], views: {} };
/** Only the sample week carries a name, and only it gets example snacks and an example crew. */
export const isWeekSample = (data: JourneyPort) => !!data.sample && !!data.name;
const Context = createContext<Store | null>(null);

export function ExtrasProvider({ data, memory, children }: { data: JourneyPort; memory: boolean; children: ReactNode }) {
  const week = isWeekSample(data);
  const key = data.sample ? 'form.tempo.extras.1.' + (week ? 'week' : 'fresh') : null;
  const today = data.schedule?.value?.today ?? civil();
  const start = (): Extras => ({ ...blank, snacks: week ? sampleSnacks(today) : [], feel: week ? feltBefore(data, today) : {} });
  const [value, setValue] = useState<Extras>(start);
  const latest = useRef(value);
  useEffect(() => {
    if (!key || memory) return;
    let live = true;
    void AsyncStorage.getItem(key).then(raw => {
      if (!live || !raw) return;
      const saved: Partial<Extras> = JSON.parse(raw);
      latest.current = { ...latest.current, ...saved };
      setValue(latest.current);
    }).catch(() => { /* Extras are optional; the sample itself is untouched. */ });
    return () => { live = false; };
  }, [key, memory]);
  const store = useMemo<Store>(() => {
    const put = (patch: Partial<Extras>) => {
      latest.current = { ...latest.current, ...patch };
      setValue(latest.current);
      if (key && !memory) void AsyncStorage.setItem(key, JSON.stringify(latest.current)).catch(() => {});
    };
    const id = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    return { ...value,
      setTargets: (move, targets) => put({ targets: { ...latest.current.targets, [slot(move)]: targets } }),
      addSnack: snack => put({ snacks: [...latest.current.snacks, { ...snack, id: 'snack-' + id() }] }),
      removeSnack: gone => put({ snacks: latest.current.snacks.filter(row => row.id !== gone) }),
      setFeel: (session, feel) => put({ feel: { ...latest.current.feel, [session]: feel } }),
      cheer: member => put({ cheers: { ...latest.current.cheers, [member]: (latest.current.cheers[member] ?? 0) + 1 } }),
      say: (...messages) => put({ chat: [...latest.current.chat, ...messages.map(row => ({ ...row, id: id() }))].slice(-40) }),
      star: exercise => put({ favourites: latest.current.favourites.includes(exercise)
        ? latest.current.favourites.filter(item => item !== exercise) : [...latest.current.favourites, exercise] }),
      orderFavourites: favourites => put({ favourites }),
      setView: (name, view) => put({ views: { ...latest.current.views, [name]: view } }),
      clear: () => {
        latest.current = start();
        setValue(latest.current);
        if (key && !memory) void AsyncStorage.removeItem(key).catch(() => {});
      },
    };
  }, [value, key, memory]);
  return <Context.Provider value={store}>{children}</Context.Provider>;
}
export function useExtras() {
  const store = useContext(Context);
  if (!store) throw new Error('Tempo extras are missing.');
  return store;
}

const slot = (move: Move) => move.key + '/' + move.id;
/** One target per planned set. Sets without their own numbers follow the plan. */
export function targetsFor(move: Move, extras: Pick<Extras, 'targets'>): SetTarget[] {
  const saved = extras.targets[slot(move)] ?? [];
  return Array.from({ length: move.sets }, (_, i) => saved[i] ?? { reps: move.reps ?? 0, kg: move.kg });
}
/** "20 lb", or "Bodyweight" when there is no weight. */
export const loadText = (kg: number | null, unit: Unit) => kg === null ? 'Bodyweight' : displayNumber(shownLoad(kg, unit)) + ' ' + unit;
/** "3 sets · 8, 8, 6 reps · 20 lb" in the shortest honest form. */
export function planText(move: Move, targets: SetTarget[], unit: Unit) {
  const sets = targets.length + (targets.length === 1 ? ' set' : ' sets');
  if (move.kind.startsWith('source-')) return sets;
  const reps = [...new Set(targets.map(set => set.reps))], loads = [...new Set(targets.map(set => set.kg))];
  const load = loads.length === 1 ? loadText(loads[0], unit)
    : loadText(Math.min(...loads.map(kg => kg ?? 0)), unit).replace(' ' + unit, '') + '–' + loadText(Math.max(...loads.map(kg => kg ?? 0)), unit);
  return `${sets} × ${reps.length === 1 ? reps[0] : targets.map(set => set.reps).join(', ')} · ${load}`;
}

export type Member = { name: string; done: number; target: number; you?: boolean };
/** An example crew, shown only with the sample week. The names are made up. */
export function crewFor(j: Journey): { name: string; members: Member[]; done: number; target: number } | null {
  if (!isWeekSample(j.data)) return null;
  const members: Member[] = [
    { name: 'You', done: Math.min(j.week.completed, j.week.target), target: j.week.target, you: true },
    { name: 'Ash', done: 3, target: 3 }, { name: 'Reed', done: 2, target: 3 }, { name: 'Robin', done: 1, target: 2 },
  ];
  return { name: 'Morning crew', members, done: members.reduce((n, m) => n + m.done, 0), target: members.reduce((n, m) => n + m.target, 0) };
}
