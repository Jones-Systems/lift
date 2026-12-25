// One rule for editing a saved answer. Sheets and the cue screen keep their fields here instead of handling save results themselves.
//
// - An unconfirmed save is settled first, by resending exactly that request. Its revision stops it applying twice.
// - Edits made since then are sent next, as their own save. Only fields that differ from the saved answer are sent.
// - If another device changed a field that was edited here, nothing is sent until the person has been told.
import { useReducer, useRef, useState } from 'react';
import type { ApiError } from '../../api/client';
import type { SaveResult } from '../contract';
import { useBusy } from './commands';
import { COPY, errorCopy } from './copy';
import { Notice } from './ui';

export type CommitResult =
  | { status: 'saved' } | { status: 'stale' } | { status: 'unknown' } | { status: 'failed'; error: ApiError }
  /** The sheet closed while a request was in flight; nothing more was sent. */
  | { status: 'closed'; unconfirmed: boolean };

type Options<T extends { revision: number }, V extends object> = {
  saved: T;
  /** The fields this sheet edits. A field is saved, compared and reported as one answer. */
  view: (saved: T) => V;
  /** Matches the server's own trimming and rounding, so an unchanged answer is recognized. */
  clean?: (value: V) => V;
  valid?: (value: V) => boolean;
  /** `saved` is the copy these changes were made to. Its revision guards the save. */
  save: (changes: Partial<V>, saved: T) => Promise<SaveResult<T>>;
  /** After a conflict, show the other device's answer in place of the one that was sent. Newer edits always stay. */
  staleShowsLatest?: boolean;
};
type State<T, V> = {
  values: Partial<V>;
  /** The saved answer each edited field replaces, as far as the person knows. */
  bases: Partial<V>;
  /** The latest answer a save returned, until the screen's own copy catches up. */
  confirmed: T | null;
  pending: { sent: Partial<V>; retry: () => Promise<SaveResult<T>> } | null;
  /** An unconfirmed save was later refused, so the saved copy may be out of date. */
  uncertain: boolean;
};

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
const keysOf = <V extends object>(value: Partial<V>) => Object.keys(value) as (keyof V)[];
export const UNCONFIRMED = 'The result could not be confirmed. Try again checks it first, then saves anything you’ve changed since.';
const blank = <T, V>(): State<T, V> => ({ values: {}, bases: {}, confirmed: null, pending: null, uncertain: false });

export function useEdits<T extends { revision: number }, V extends object>(options: Options<T, V>) {
  const { view, valid, save, staleShowsLatest = false } = options;
  const clean = options.clean ?? ((value: V) => value);
  const [, redraw] = useReducer((count: number) => count + 1, 0);
  // Replaced on reset, so a result that arrives after the sheet closed finds a different state and stops.
  const state = useRef<State<T, V>>(blank());
  const latest = useRef(options.saved);
  latest.current = options.saved;

  const copyNow = (s: State<T, V>) => (s.confirmed && s.confirmed.revision > latest.current.revision ? s.confirmed : latest.current);
  const savedNow = (s: State<T, V>) => view(copyNow(s));
  const unsaved = (s: State<T, V>, values = s.values): Partial<V> => {
    const saved = savedNow(s), now = clean(saved), wanted = clean({ ...saved, ...values });
    const changes: Partial<V> = {};
    for (const key of keysOf(values)) if (s.uncertain || !same(wanted[key], now[key])) changes[key] = wanted[key];
    return changes;
  };
  const rebase = (s: State<T, V>, keys: (keyof V)[]) => {
    const now = clean(savedNow(s));
    for (const key of keys) s.bases[key] = now[key];
  };

  /** Forgets the answers that are still exactly what was sent, and keeps the ones edited since. */
  const without = (s: State<T, V>, values: Partial<V>, sent: Partial<V>): Partial<V> => {
    const wanted = clean({ ...savedNow(s), ...values }), newer = { ...values };
    for (const key of keysOf(sent)) if (same(wanted[key], sent[key])) delete newer[key];
    return newer;
  };

  const settle = (s: State<T, V>, result: SaveResult<T>, sent: Partial<V>): CommitResult => {
    const retried = s.pending !== null;
    s.pending = null;
    if (result.status === 'unknown') { s.pending = { sent, retry: result.retry }; return { status: 'unknown' }; }
    if (result.status === 'failed') { s.uncertain ||= retried; return result; }
    s.uncertain = false;
    s.confirmed = result.status === 'saved' ? result.value : result.latest;
    const now = clean(savedNow(s));
    // Resending a save that did land comes back as stale; the account already holds that answer.
    if (result.status === 'saved' || keysOf(sent).every(key => same(now[key], sent[key]))) {
      s.values = without(s, s.values, sent);
      rebase(s, keysOf(sent));
      return { status: 'saved' };
    }
    if (staleShowsLatest) s.values = without(s, s.values, sent);
    rebase(s, keysOf(s.values));
    return { status: 'stale' };
  };

  /** Sends one request. The caller continues only after `saved`. */
  const send = async (s: State<T, V>, sent: Partial<V>, request: () => Promise<SaveResult<T>>): Promise<CommitResult> => {
    const result = await request();
    if (state.current !== s) return { status: 'closed', unconfirmed: result.status === 'unknown' };
    const settled = settle(s, result, sent);
    redraw();
    return settled;
  };

  /** Saves what is on screen now. Edits made while it runs stay unsaved, for the next press. */
  const commit = async (): Promise<CommitResult> => {
    const s = state.current;
    let values = { ...s.values };
    if (s.pending) {
      const { sent, retry } = s.pending;
      const result = await send(s, sent, retry);
      if (result.status !== 'saved') return result;
      values = without(s, values, sent);
    }
    const changes = unsaved(s, values);
    if (!keysOf(changes).length || (valid && !valid({ ...savedNow(s), ...values }))) return { status: 'saved' };
    const now = clean(savedNow(s));
    if (keysOf(changes).some(key => !same(s.bases[key], now[key]))) {
      rebase(s, keysOf(s.values));
      return { status: 'stale' };
    }
    return send(s, changes, () => save(changes, copyNow(s)));
  };

  return {
    value: { ...savedNow(state.current), ...state.current.values } as V,
    saved: savedNow(state.current),
    change: (next: Partial<V>) => {
      const s = state.current, now = clean(savedNow(s));
      for (const key of keysOf(next)) if (!(key in s.values)) s.bases[key] = now[key];
      Object.assign(s.values, next);
      redraw();
    },
    commit,
    /** Read from the current state, so they are right after an await as well as while rendering. */
    hasUnsaved: () => keysOf(unsaved(state.current)).length > 0,
    pending: () => state.current.pending?.sent ?? null,
    unconfirmed: () => state.current.pending !== null || state.current.uncertain,
    reset: () => { state.current = blank(); redraw(); },
  };
}

/** The Save button, notice and closing for a sheet whose edits are one save. */
export function useEditSheet<T extends { revision: number }, V extends object>({ onClose, reload, ...options }: Options<T, V> & {
  onClose: () => void;
  /** Reads the account again when the sheet closes on a save that may still have been stored. */
  reload?: () => Promise<void>;
}) {
  const edits = useEdits(options);
  const { busy, run } = useBusy();
  const [banner, setBanner] = useState<{ kind: 'error' | 'info'; text: string; retry?: true } | null>(null);
  const close = () => {
    if (edits.unconfirmed()) void reload?.();
    edits.reset(); setBanner(null); onClose();
  };
  const submit = () => void run(async () => {
    setBanner(null);
    const result = await edits.commit();
    switch (result.status) {
      case 'saved': if (!edits.hasUnsaved()) close(); return;
      case 'closed': if (result.unconfirmed) void reload?.(); return;
      case 'stale': setBanner({ kind: 'info', text: COPY.stale }); return;
      case 'unknown': setBanner({ kind: 'error', retry: true, text: UNCONFIRMED }); return;
      default: setBanner({ kind: 'error', text: errorCopy(result.error) });
    }
  });
  const notice = banner ? <Notice kind={banner.kind} text={banner.text} announce action={banner.retry ? { label: 'Try again', onPress: submit } : null} /> : null;
  return { value: edits.value, saved: edits.saved, change: edits.change, busy, submit, close, notice };
}
