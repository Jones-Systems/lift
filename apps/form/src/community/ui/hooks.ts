// Small React bindings for the lane controllers. Controllers own every request, key and retry; these hooks only
// mount/dispose them with the view and read their immutable snapshots.
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import * as Crypto from 'expo-crypto';

/** A controller snapshot source: every lane controller returns the same snapshot object until it changes. */
export type SnapshotSource<T> = Readonly<{
  getSnapshot(): T;
  subscribe(listener: () => void): { remove(): void } | (() => void);
}>;

/** Reads a controller's snapshot. A controller that already ended refuses subscribers; its final snapshot still renders. */
export function useSnapshot<T>(source: SnapshotSource<T>): T {
  const subscribe = useCallback((listener: () => void) => {
    let handle: { remove(): void } | (() => void);
    try {
      handle = source.subscribe(listener);
    } catch {
      // An ended session refuses new observers; getSnapshot already reports the ended state.
      return () => undefined;
    }
    return typeof handle === 'function' ? handle : () => handle.remove();
  }, [source]);
  const getSnapshot = useCallback(() => source.getSnapshot(), [source]);
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
}

/**
 * Creates one disposable owner for as long as the view is mounted (and recreates it when `deps` change). Creation in an
 * effect keeps a development double-mount from leaking a controller. Returns undefined until created and null when
 * creation was refused because the account session already ended.
 */
export function useOwned<T extends { dispose(): void }>(create: () => T, deps: readonly unknown[]): T | null | undefined {
  const [owned, setOwned] = useState<T | null | undefined>(undefined);
  const factory = useRef(create);
  factory.current = create;
  useEffect(() => {
    let value: T | null;
    try {
      value = factory.current();
    } catch {
      // The account session ended before this view mounted: render the ended state.
      value = null;
    }
    setOwned(value);
    return () => { value?.dispose(); };
  }, deps);
  return owned;
}

/** Fire-and-observe: the controller publishes the outcome in its snapshot, so the rejected promise is already handled there. */
export function observe(work: Promise<unknown> | (() => Promise<unknown>)): void {
  try {
    const pending = typeof work === 'function' ? work() : work;
    pending.then(undefined, () => undefined);
  } catch {
    // A synchronous refusal (session ended, retry unavailable) is reflected by the controller's snapshot.
    return;
  }
}

/** Unpredictable idempotency key for one new command. Retries reuse the key the controller retained. */
export function newCommandKey(): string {
  return Crypto.randomUUID();
}

/** True after the first time `ready` was true; drives first-arrival entrances (later refreshes do not replay them). */
export function useFirstArrival(ready: boolean): boolean {
  const seen = useRef(false);
  const play = ready && !seen.current;
  useEffect(() => { if (ready) seen.current = true; }, [ready]);
  return play;
}

/** Keeps the last non-null value so a refresh never blanks a list the person is reading. */
export function useLastValue<T>(value: T | null): T | null {
  const last = useRef<T | null>(value);
  if (value !== null) last.current = value;
  return value ?? last.current;
}
