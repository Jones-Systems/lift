import { createJournal, type Journal } from '../sample/journal';
import { routineFor } from '../sample/routine';
import type { Session } from '../port';

/** Screens a review page can open directly with `&screen=`. Each uses its own temporary sample and saves nothing. */
export const screens = ['today', 'start', 'snack', 'snacks', 'snackdone', 'notice', 'reminders', 'plan', 'exercise', 'edit', 'workout', 'rest', 'pause', 'finish', 'progress', 'history', 'coach', 'settings'] as const;
export type PreviewScreen = (typeof screens)[number];
export type Seed = { journal: Journal; show?: boolean; receipt?: Session };
export const asScreen = (value: string | null | undefined) => screens.find(name => name === value);

function sets(session: Session, count: number) {
  const slots = session.routine.moves.flatMap(move => Array.from({ length: move.sets }, (_, i) => ({ move, number: i + 1 })));
  return slots.slice(0, count).map(({ move, number }, i) => ({ id: 'preview-' + i, key: move.key, number, reps: 8 + (i % 3), kg: move.kg }));
}
export function previewSeed(screen: PreviewScreen | undefined): Seed | undefined {
  if (!screen) return undefined;
  const journal = createJournal('week');
  if (!['workout', 'rest', 'pause', 'finish'].includes(screen)) return { journal };
  const now = Date.now(), finished = screen === 'finish';
  const session: Session = { id: 'run-preview', routine: routineFor(journal.setup, journal.prefs.restSeconds, journal.history),
    startedAt: new Date(now - (finished ? 19 : 4) * 60_000).toISOString(), completedAt: finished ? new Date(now).toISOString() : null, sets: [] };
  session.sets = sets(session, finished ? 99 : 2);
  if (finished) return { journal: { ...journal, history: [session, ...journal.history] }, receipt: session };
  return { journal: { ...journal, open: session }, show: true };
}
