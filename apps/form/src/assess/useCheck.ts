// Where someone is in their first check, kept with the app's other facts, so stopping and coming back later just works.
import { useMemo } from 'react';
import type { Place } from '../whole/core/care';
import { TODAY } from '../whole/core/dates';
import { keptIn } from '../teaching/core/keep';
import { useForm } from '../whole/core/store';
import type { Facts, Workout } from '../whole/core/types';
import { checks, leftOut, type CheckId } from './checks';
import { againOn, changesFor, lessonsFor, resultsOf, withChanges, type Said, type SaidAll } from './results';

export type Kept = {
  said: SaidAll; /** They answered what we ask before starting. */ ready: boolean; /** Parts that hurt today. */ hurts: Place[];
  /** Fallen or unsteady in the past year. Anything but `no` leaves out standing on one leg. */ fell: 'no' | 'yes' | 'unsure' | null; /** First launch asks this. From 65 on, or when it isn't known, nobody is asked to stand on one leg. */ age: number | null;
  /** The only checks asked about, for a version with a short set. Null asks all seven. Add one with `patch({ only: [...only, id] })`. */ only: CheckId[] | null;
  /** They chose to see themselves with the camera. */ camera: boolean; /** Ended for today because they felt unwell. */ unwell: boolean;
  /** The day the results were first read. */ finished: string | null; /** The plan follows the results. */ applied: boolean; /** The plan as it was. */ before: Workout[] | null;
  /** When to check again. */ again: string | null; /** They said not now. */ later: boolean;
  /** Anything more one version keeps. */ more: Record<string, unknown>;
};
export const START: Kept = { said: {}, ready: false, hurts: [], fell: null, age: 52, only: null, camera: false, unwell: false, finished: null, applied: false, before: null, again: null, later: false, more: {} };
export const keptOf = (f: Pick<Facts, 'areas'>): Kept => ({ ...START, ...(f.areas.check as Partial<Kept> | undefined) });
const keep = (f: Facts, patch: Partial<Kept>): Facts => ({ ...f, areas: { ...f.areas, check: { ...f.areas.check, ...patch } } });
/** Why someone isn't asked to stand on one leg. Null when they may, and before they were asked. */
export const notOnOneLeg = (k: Pick<Kept, 'ready' | 'fell' | 'age'>): string | null => (k.age === null || k.age >= 65 ? 'We leave this one out for you' : k.fell === 'yes' ? 'You’ve fallen or felt unsteady' : k.fell === 'unsure' || (k.ready && k.fell === null) ? 'You weren’t sure about feeling steady' : null);
/** Saves one answer. */
export const withSaid = (f: Facts, id: CheckId, said: Said | null): Facts => { const all = { ...keptOf(f).said }; if (said) all[id] = said; else delete all[id]; return keep(f, { said: all }); };
/** A warning sign. Everything ends, and the whole app holds workouts until they say a clinician has seen them. */
export const warned = (f: Facts): Facts => { const x = keep(f, { unwell: true }); return { ...x, profile: { ...x.profile, onHold: true } }; };
/** The plan takes up the results. */
export const applied = (f: Facts): Facts => { const k = keptOf(f), base: Facts = k.before ? { ...f, workouts: k.before } : f; return keep(withChanges(base, changesFor(base, k.said)), { applied: true, before: k.before ?? f.workouts, finished: k.finished ?? TODAY, again: k.again ?? againOn() }); };
/** Back to the plan from before. The answers stay. */
export const putBack = (f: Facts): Facts => { const k = keptOf(f); return k.before ? keep({ ...f, workouts: k.before }, { applied: false, before: null }) : f; };

export function useCheck() {
  const { s, set, change } = useForm(), k = keptOf(s);
  return useMemo(() => {
    /** The checks this person is asked to do, and those left out, with why. */
    const out = Object.fromEntries(checks.map((c) => [c.id, leftOut(s, c.id, k.hurts) ?? (c.id === 'balance' ? notOnOneLeg(k) : null)])) as Record<CheckId, string | null>, mine = checks.filter((c) => !out[c.id] && (!k.only || k.only.includes(c.id))), left = mine.filter((c) => !k.said[c.id]), base: Facts = k.before ? { ...s, workouts: k.before } : s;
    return {
      ...k, out, mine, left, next: left[0] ?? null, doneCount: mine.length - left.length, /** Checks with something to show. */ answered: mine.filter((c) => k.said[c.id]?.state === 'done').length,
      results: resultsOf(k.said), changes: changesFor(base, k.said), /** None while someone feels unwell or on a day a lesson hurt, and never about a part that hurts or was left out. */ lessons: k.unwell || s.profile.onHold || keptIn(s).hurt.some((x) => x.date === TODAY) ? [] : lessonsFor(Object.fromEntries(Object.entries(k.said).filter(([id]) => !out[id as CheckId]))),
      patch: (p: Partial<Kept>) => set((f) => keep(f, p)), remember: (more: Record<string, unknown>) => set((f) => keep(f, { more: { ...keptOf(f).more, ...more } })),
      say: (id: CheckId, said: Said | null) => set((f) => withSaid(f, id, said)),
      /** They picked a warning sign. Open `get-help` right after. */ warned: () => set(warned),
      finish: () => set((f) => keep(f, { finished: keptOf(f).finished ?? TODAY })),
      /** Changes every workout to come, says so, and offers Undo. */ apply: () => change('Your plan starts where you are.', applied),
      undoPlan: () => change('Your plan is back to how it was.', putBack),
      setAgain: (date: string, words?: string) => (words ? change(words, (f) => keep(f, { again: date })) : set((f) => keep(f, { again: date }))),
    };
  }, [s, k, set, change]);
}
export type UseCheck = ReturnType<typeof useCheck>;
