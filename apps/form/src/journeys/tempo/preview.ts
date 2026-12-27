import { createJournal, type Journal } from '../sample/journal';
import { firstLook, keepSwap, swapSlot, type Swap } from '../shared/cueSwapState';
import { routineFor } from '../sample/routine';
import type { Session } from '../port';

/** Screens a review page can open directly with `&screen=`. Each uses its own temporary sample and saves nothing. */
export const screens = ['today', 'start', 'snack', 'plan', 'exercise', 'edit', 'workout', 'workout-cues', 'workout-figure', 'workout-later', 'workout-still', 'rest', 'pause', 'finish', 'progress', 'history', 'coach', 'settings'] as const;
export type PreviewScreen = (typeof screens)[number];
export type Seed = { journal: Journal; show?: boolean; receipt?: Session };
export const asScreen = (value: string | null | undefined) => screens.find(name => name === value);

function sets(session: Session, count: number) {
  const slots = session.routine.moves.flatMap(move => Array.from({ length: move.sets }, (_, i) => ({ move, number: i + 1 })));
  return slots.slice(0, count).map(({ move, number }, i) => ({ id: 'preview-' + i, key: move.key, number, reps: 8 + (i % 3), kg: move.kg }));
}
/** Workout screens that open past the automatic start, and what someone would have done to get there. */
const chosen: Partial<Record<PreviewScreen, Swap>> = {
  'workout-cues': { view: 'cues', by: 'person', plays: 2 }, 'workout-figure': { view: 'figure', by: 'person', plays: 2 },
};
export function previewSeed(screen: PreviewScreen | undefined): Seed | undefined {
  if (!screen) return undefined;
  const journal = createJournal('week');
  if (!screen.startsWith('workout') && !['rest', 'pause', 'finish'].includes(screen)) return { journal };
  const now = Date.now(), finished = screen === 'finish';
  const session: Session = { id: 'run-preview', routine: routineFor(journal.setup, journal.prefs.restSeconds, journal.history),
    startedAt: new Date(now - (finished ? 19 : 4) * 60_000).toISOString(), completedAt: finished ? new Date(now).toISOString() : null, sets: [] };
  session.sets = sets(session, finished ? 99 : screen === 'workout-later' ? 3 : 2);
  if (finished) return { journal: { ...journal, history: [session, ...journal.history] }, receipt: session };
  keepSwap(swapSlot(session.id, session.routine.moves[1].key, 1), chosen[screen] ?? firstLook);
  const prefs = { ...journal.prefs, reducedMotion: screen === 'workout-still' };
  return { journal: { ...journal, prefs, open: session }, show: true };
}
