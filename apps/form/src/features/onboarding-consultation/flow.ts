// What every screen of the consultation can reach: the answers, moving about, sheets and the last change to undo.
import { createContext, useContext } from 'react';
import type { Overlay } from './ui';
import type { Answers, ScreenId } from './model';
import type { SourceId } from './sources';

/** What changed and where, with the values to put back. Nothing else is touched by Undo. */
export type Change = { where: string; text: string; undo: Partial<Answers>; times: number } | null;
/** How the first session was left: part way through, or finished. */
export type Left = { state: 'paused' | 'done'; move: string; sets: number; minutes: number };
export type Flow = {
  a: Answers; screen: ScreenId;
  set: (patch: Partial<Answers>) => void;
  /** Applies a change that can be undone from the place it was made. */
  change: (where: string, text: string, patch: Partial<Answers>) => void;
  undo: () => void; last: Change;
  go: (id: ScreenId) => void; next: () => void; back: () => void;
  /** Opens a question from the summary or the notes, then comes back. */ revisit: (id: ScreenId) => void; returning: ScreenId | null;
  open: (overlay: Overlay) => void; close: () => void; cite: (ids: readonly SourceId[], use?: string) => void;
  /** What the plan remembers. */ left: Left | null; kept: 'account' | 'phone' | null; keep: (where: 'account' | 'phone') => void;
  restart: () => void; bottom: number; top: number;
};
export const FlowContext = createContext<Flow | null>(null);
export function useFlow(): Flow {
  const flow = useContext(FlowContext);
  if (!flow) throw new Error('useFlow needs the consultation');
  return flow;
}
