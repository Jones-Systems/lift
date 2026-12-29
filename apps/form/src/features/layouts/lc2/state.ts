// One small store for all ten layouts. Every change can carry a note about where it happened, so Undo can stand there.
import { useCallback, useMemo, useRef, useState } from 'react';
import { questions, type DayId, type NoteId, type PersonId } from './data';

export type Facts = {
  said: Partial<Record<PersonId, string>>; passed: readonly PersonId[]; quiet: readonly PersonId[]; thanked: readonly string[]; kept: readonly NoteId[];
  /** Days on which you begin at the same time as someone. */ together: readonly DayId[];
  away: string | null; asked: string | null; answered: boolean; replied: string | null; who: number; what: number; left: boolean; reported: PersonId | null;
};
export type Change = { where: string; text: string };
export type Store = Facts & { change: Change | null; set: (patch: Partial<Facts>, change?: Change) => void; undo: () => void; settle: () => void };
export const start: Facts = { said: {}, passed: [], quiet: [], thanked: [], kept: [], together: [], away: null, asked: null, answered: false, replied: null, who: 0, what: 0, left: false, reported: null };

type Held = { facts: Facts; before: Facts | null; change: Change | null };
export const apply = (held: Held, patch: Partial<Facts>, change?: Change): Held =>
  ({ facts: { ...held.facts, ...patch }, before: change ? held.facts : held.before, change: change ?? held.change });
/** Goes back one step. An answer that arrived in the meantime goes with the question it belonged to. */
export const goBack = (held: Held): Held => (held.before ? { facts: held.before, before: null, change: null } : held);
export const toggle = <T,>(list: readonly T[], item: T): readonly T[] => (list.includes(item) ? list.filter((x) => x !== item) : [...list, item]);

export function useStore(from: Partial<Facts> = {}): Store {
  const [held, setHeld] = useState<Held>(() => ({ facts: { ...start, ...from }, before: null, change: null }));
  const set = useCallback((patch: Partial<Facts>, change?: Change) => setHeld((h) => apply(h, patch, change)), []);
  const undo = useCallback(() => setHeld(goBack), []);
  const settle = useCallback(() => setHeld((h) => (h.change ? { ...h, change: null, before: null } : h)), []);
  return useMemo(() => ({ ...held.facts, change: held.change, set, undo, settle }), [held, set, undo, settle]);
}

/** Asks a question. A sample answer comes a moment later, unless the question was taken back. */
export function useAsk(store: Store, where: string, words = 'Your question is with the group.'): (text: string) => void {
  const latest = useRef(store); latest.current = store;
  return useCallback((text: string) => {
    latest.current.set({ asked: text, answered: false }, { where, text: words });
    setTimeout(() => { if (latest.current.asked === text) latest.current.set({ answered: true }); }, ANSWER_MS);
  }, [where, words]);
}
export const ANSWER_MS = 1800;
export const sampleAnswer = questions.answer;
