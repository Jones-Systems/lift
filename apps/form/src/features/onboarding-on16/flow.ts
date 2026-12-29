// What the flow hands to every screen, and the names each screen can be opened by.
import { createContext, useContext } from 'react';
import type { View } from 'react-native';
import { canTry, CHECKS, SCREEN_IDS, type Answers, type CheckId, type ScreenId } from './model';

export type CheckPhase = 'ready' | 'doing' | 'note' | 'memory';
export type Route = Readonly<{ screen: ScreenId; check?: CheckId; phase?: CheckPhase; panel?: 'confirm' | 'session' | 'rest' | 'finished' }>;

export type FlowValue = Readonly<{
  answers: Answers; route: Route;
  /** Changes answers and remembers what they were, so the change can be undone where it shows. */
  update: (patch: Partial<Answers>, undoable?: boolean) => void;
  before: Answers | null; undo: () => void;
  /** 1 when the page was reached by going on, -1 by going back. */ way: 1 | -1;
  /** Scrolls the page until this part stands just under the header. */ bringUp: (part: View | null) => void;
  go: (route: Route) => void; next: () => void; back: () => void; startOver: () => void;
}>;
export const FlowContext = createContext<FlowValue | null>(null);
export function useFlow(): FlowValue { const flow = useContext(FlowContext); if (!flow) throw new Error('ON16 screens need the flow'); return flow; }

/** A check-in opens on its own page, or straight on the memory question when the timed version is left out. */
export const openCheck = (check: CheckId, a: Answers): Route => ({ screen: 'checks', check, phase: canTry(check, a) ? 'ready' : 'memory' });

export function routeName(r: Route): string {
  if (r.check) return `check-${r.check}${r.phase && r.phase !== 'ready' ? `-${r.phase}` : ''}`;
  return r.panel ? r.panel : r.screen;
}
/** Reads a name such as `plan`, `check-balance` or `check-rise-note`. An unknown name opens the first screen. */
export function parseRoute(name: string | undefined): Route {
  const id = (name ?? '').toLowerCase();
  if ((SCREEN_IDS as readonly string[]).includes(id)) return { screen: id as ScreenId };
  if (id === 'confirm' || id === 'session' || id === 'rest' || id === 'finished') return { screen: 'ready', panel: id };
  const [head, check, phase] = id.split('-');
  if (head === 'check' && CHECKS.some((c) => c.id === check)) return { screen: 'checks', check: check as CheckId, phase: phase === 'doing' || phase === 'note' || phase === 'memory' ? phase : 'ready' };
  return { screen: 'welcome' };
}
