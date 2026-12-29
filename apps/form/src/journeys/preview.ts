import { Platform } from 'react-native';
import type { Page, Rest, Route } from './model';
import type { Journal } from './sample/journal';
import type { Routine, Session } from './port';

/**
 * Review links: `?journey=harbor&sample=week&screen=rest` opens that screen on a temporary copy of the sample,
 * so nothing on the device is read or changed.
 */
export const screens = ['today', 'set', 'cues', 'rest', 'review', 'finish', 'receipt', 'sets', 'guide', 'plan', 'library',
  'history', 'coach', 'week', 'settings'] as const;
export type ScreenName = (typeof screens)[number];
export const screenOf = (value: string | null | undefined) => screens.find(name => name === value);

const logged: Partial<Record<ScreenName, 'none' | 'one' | 'half' | 'all'>> =
  { set: 'none', cues: 'one', rest: 'none', sets: 'half', guide: 'one', review: 'all', finish: 'half', receipt: 'all' };
const minutes = { none: 0, one: 3, half: 9, all: 17 };

/** The workout that screen needs, with sets already in it. */
export function seeded(screen: ScreenName, state: Journal, plan: Routine, now = Date.now()): { journal: Journal; receipt: Session | null } {
  const stage = logged[screen];
  if (!stage) return { journal: state, receipt: null };
  const all = plan.moves.flatMap(move => Array.from({ length: move.sets }, (_, i) =>
    ({ id: 'seed-' + move.key + '-' + i, key: move.key, number: i + 1, kg: move.kg, reps: move.reps })));
  const count = stage === 'none' ? 0 : stage === 'one' ? 1 : stage === 'half' ? Math.ceil(all.length / 2) : all.length;
  const session: Session = { id: 'run-' + now, startedAt: new Date(now - minutes[stage] * 60_000).toISOString(), routine: plan,
    sets: all.slice(0, count), completedAt: null };
  if (screen !== 'receipt') return { journal: { ...state, open: session }, receipt: null };
  const done = { ...session, completedAt: new Date(now).toISOString() };
  return { journal: { ...state, history: [done, ...state.history] }, receipt: done };
}

/** Pages that open on top of the seeded state. */
export const pageOf: Partial<Record<ScreenName, Page>> =
  { finish: 'finish', sets: 'sets', guide: 'guide', plan: 'plan', library: 'library', history: 'progress', coach: 'coach', week: 'week', settings: 'settings' };

/** Tells a surrounding review page which screen is showing. Only the screen's name leaves the app. */
export function announceScreen(name: string) {
  if (Platform.OS !== 'web' || typeof window === 'undefined' || !window.parent || window.parent === window) return;
  window.parent.postMessage({ type: 'form-preview:screen', screen: name }, '*');
}
/** The name for a page; the workout page names its own set and cue views. */
export function nameOf(route: Route, run: { rest: Rest | null; needsSet: boolean; editing: unknown } | null) {
  if (route.page === 'progress') return 'history';
  if (route.page === 'setup') return route.date ? 'setup-' + route.date : 'setup';
  if (route.page !== 'workout') return route.page;
  if (!run) return 'workout';
  return run.rest ? 'rest' : !run.needsSet && !run.editing ? 'review' : undefined;
}
