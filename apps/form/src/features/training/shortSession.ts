// "Only have 20 minutes?": today's choice to start only the first movements of a plan. The choice names the plan and
// the civil day, never the movements, so an edited plan is shortened again from what it now contains.
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import * as Crypto from 'expo-crypto';
import type { Plan, PlanItem } from '../../api/domain';
import { deviceSecureItems, type SecureItemPort } from '../onboarding/draft';

export const SHORT_MINUTES = 20;
const MIN_MOVEMENTS = 2;
type Shortened = { items: PlanItem[]; minutes: number };
export type ShortSession = Shortened & { planId: string };
export type ShortChoice = { planId: string; date: string };

/** Two minutes a set plus one to change movement. An estimate, so screens say "about". */
export const estimatedMinutes = (items: readonly PlanItem[]) => items.reduce((n, item) => n + item.setTarget * 2 + 1, 0);

/** The first movements that fit, in plan order; null when the plan is already short or fewer than two would fit. */
export function shorten(plan: Pick<Plan, 'items' | 'minutes'>): Shortened | null {
  if (plan.minutes <= SHORT_MINUTES) return null;
  let count = 0;
  while (count < plan.items.length && estimatedMinutes(plan.items.slice(0, count + 1)) <= SHORT_MINUTES) count++;
  if (count < MIN_MOVEMENTS || count === plan.items.length) return null;
  const items = plan.items.slice(0, count);
  return { items, minutes: estimatedMinutes(items) };
}

export const civilDate = (at: Date) =>
  `${at.getFullYear()}-${String(at.getMonth() + 1).padStart(2, '0')}-${String(at.getDate()).padStart(2, '0')}`;

export type ShortChoiceStore = { load(): Promise<ShortChoice | null>; save(choice: ShortChoice | null): Promise<void> };

// One queue for every owner: a remounted screen must not read ahead of the previous one's write.
let tail: Promise<unknown> = Promise.resolve();
function serialize<T>(operation: () => Promise<T>): Promise<T> {
  const result = tail.then(operation);
  tail = result.catch(() => undefined);
  return result;
}

/** One this-device-only item per account. Its name is a digest, so it does not reveal the account. */
export function shortChoiceStore(scope: { baseURL: string; accountId: string }, items: SecureItemPort = deviceSecureItems): ShortChoiceStore {
  const key = async () => `form.workout.short.v1.${await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256,
    JSON.stringify([scope.baseURL, scope.accountId]))}`;
  return {
    load: () => serialize(async () => {
      const text = await items.getItem(await key());
      if (text === null) return null;
      try {
        const value = JSON.parse(text) as Partial<ShortChoice> | null;
        if (typeof value?.planId === 'string' && typeof value.date === 'string') return { planId: value.planId, date: value.date };
      } catch { /* unreadable: treated as no choice */ }
      return null;
    }),
    save: choice => serialize(async () => {
      const name = await key();
      await (choice ? items.setItem(name, JSON.stringify(choice)) : items.deleteItem(name));
    }),
  };
}

/** Today's choice for one signed-in account. It ends with the day, with Restore, once a workout starts, or on sign-out. */
export function useShortSession({ store, plan, isCurrentSession, now = () => new Date() }: {
  store: ShortChoiceStore; plan: Plan | null; isCurrentSession: () => boolean; now?: () => Date;
}): { offered: boolean; short: ShortSession | null; choose: () => void; clear: () => void } {
  const [choice, setChoice] = useState<ShortChoice | null>(null);
  const [, wake] = useState(0);
  const touched = useRef(false);
  const session = useRef(isCurrentSession); session.current = isCurrentSession;
  const change = useCallback((next: ShortChoice | null) => {
    touched.current = true; setChoice(next);
    // A device that cannot store the choice still keeps it for as long as the app stays open.
    void store.save(next).catch(() => undefined);
  }, [store]);
  useEffect(() => {
    let alive = true;
    store.load().then(saved => { if (alive && !touched.current) setChoice(saved); }, () => undefined);
    // The app may have slept past midnight.
    const listener = AppState.addEventListener('change', state => { if (state === 'active') wake(n => n + 1); });
    return () => {
      alive = false; listener.remove();
      if (!session.current()) void store.save(null).catch(() => undefined);
    };
  }, [store]);
  const shortened = plan ? shorten(plan) : null;
  const today = civilDate(now());
  const chosen = !!plan && !!shortened && choice?.planId === plan.id && choice.date === today;
  return {
    offered: !!shortened, short: chosen ? { ...shortened, planId: plan.id } : null,
    choose: () => { if (plan && shortened) change({ planId: plan.id, date: civilDate(now()) }); },
    clear: () => change(null),
  };
}
