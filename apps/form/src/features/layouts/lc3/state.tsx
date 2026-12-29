// One state for all ten layouts. Every change remembers what was there before, so Undo sits beside whatever changed.
import { createContext, useContext, useMemo, useState, type ReactNode } from 'react';
import type { Audience, DayId, PersonId } from './data';

export type Data = {
  hello: Partial<Record<PersonId, string>>; answered: readonly PersonId[]; passed: readonly PersonId[]; hidden: readonly PersonId[];
  cheer: Partial<Record<PersonId, string>>; keep: string | null; told: Partial<Record<string, string>>; mine: string | null; mineFor: Audience;
  asked: string | null; inGroup: boolean; joined: boolean; away: readonly DayId[]; showTraining: Audience;
};
export const START: Data = { hello: {}, answered: [], passed: [], hidden: [], cheer: {}, keep: null, told: {}, mine: null, mineFor: 'me', asked: null, inGroup: true, joined: false, away: [], showTraining: 'crew' };
type Note = { at: string; text: string; before: Data; after?: () => void };
export type SheetName = 'safety' | 'report' | 'leave' | null;
export type Api = {
  d: Data; note: Note | null; /** Changes something and says so at the place called `at`. */ change: (at: string, text: string, patch: Partial<Data>, onUndo?: () => void) => void; quiet: (patch: Partial<Data>) => void; undo: () => void; clear: () => void;
  sheet: SheetName; open: (sheet: SheetName) => void; calm: boolean; top: number; bottom: number; width: number; height: number; state: string;
};
const Context = createContext<Api | null>(null);
export function useApi(): Api { const api = useContext(Context); if (!api) throw new Error('A community layout needs its provider'); return api; }

export function CommunityProvider({ children, initial, ...size }: { children: ReactNode; initial?: Partial<Data> } & Pick<Api, 'calm' | 'top' | 'bottom' | 'width' | 'height' | 'state'>) {
  const { calm, top, bottom, width, height, state } = size;
  const [d, setD] = useState<Data>({ ...START, ...initial }), [note, setNote] = useState<Note | null>(null), [sheet, open] = useState<SheetName>(state === 'safety' ? 'safety' : null);
  const api = useMemo<Api>(() => ({
    d, note, sheet, open, calm, top, bottom, width, height, state,
    change: (at, text, patch, after) => { setNote({ at, text, before: d, after }); setD({ ...d, ...patch }); },
    quiet: (patch) => setD((was) => ({ ...was, ...patch })),
    undo: () => { if (note) { setD(note.before); note.after?.(); } setNote(null); }, clear: () => setNote(null),
  }), [d, note, sheet, calm, top, bottom, width, height, state]);
  return <Context.Provider value={api}>{children}</Context.Provider>;
}
