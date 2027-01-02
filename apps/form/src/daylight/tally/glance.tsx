// What the pages of At a glance tell each other: which row to open, and how tall the bar at the bottom is now.
import { createContext, useCallback, useContext, useLayoutEffect, useMemo, useState, type ReactNode } from 'react';
import { useForm } from '../../whole/core/store';
import type { Params, TabId } from '../../whole/core/types';

/** Something to open where it stands. A page takes it and clears it. */
export type Ask = { kind: 'free'; date: string } | { kind: 'day'; id: string; part?: 'move' | 'add' } | { kind: 'trend'; id: string } | { kind: 'session'; id: string } | { kind: 'weight'; add?: boolean } | { kind: 'list'; of: 'moves' | 'past' } | { kind: 'group'; id: string; part?: 'chat' | 'sees' | 'person' | 'message'; /** The person or the message. */ which?: string } | { kind: 'pause' } | { kind: 'change' };
type Glance = { ask: Ask | null; send: (ask: Ask | null) => void; /** Height of the bar in view, so Undo stays clear of it. */ floor: number; setFloor: (height: number) => void };
const GlanceContext = createContext<Glance>({ ask: null, send: () => {}, floor: 0, setFloor: () => {} });
export const useGlance = () => useContext(GlanceContext);
export function GlanceProvider({ children }: { children: ReactNode }) {
  const [ask, send] = useState<Ask | null>(null), [floor, setFloor] = useState(0), value = useMemo(() => ({ ask, send, floor, setFloor }), [ask, floor]);
  return <GlanceContext.Provider value={value}>{children}</GlanceContext.Provider>;
}

/** The screens that are a place on a page here, and where that is. */
const spots: Record<string, [TabId, (p: Params) => Ask | null]> = {
  day: ['plan', (p) => ({ kind: 'day', id: p.id })], 'move-day': ['plan', (p) => ({ kind: 'day', id: p.id, part: 'move' })], 'add-move': ['plan', (p) => ({ kind: 'day', id: p.id, part: 'add' })],
  'add-workout': ['plan', (p) => ({ kind: 'free', date: p.date })],
  trend: ['progress', (p) => ({ kind: 'trend', id: p.id })], session: ['progress', (p) => ({ kind: 'session', id: p.id })],
  'body-weight': ['progress', () => ({ kind: 'weight' })], weigh: ['progress', () => ({ kind: 'weight', add: true })],
  history: ['progress', () => ({ kind: 'list', of: 'past' })], 'movements-done': ['progress', () => ({ kind: 'list', of: 'moves' })], 'choose-movement': ['progress', () => ({ kind: 'list', of: 'moves' })],
  group: ['people', (p) => ({ kind: 'group', id: p.id, part: p.view === 'chat' ? 'chat' : undefined })], 'group-manage': ['people', (p) => ({ kind: 'group', id: p.id, part: 'sees' })], person: ['people', (p) => ({ kind: 'group', id: p.group, part: 'person', which: p.id })], message: ['people', (p) => ({ kind: 'group', id: p.group, part: 'message', which: p.id })], 'chat-add': ['people', (p) => ({ kind: 'group', id: p.group, part: 'chat' })],
  workout: ['today', () => null], pause: ['today', () => ({ kind: 'pause' })], change: ['today', () => ({ kind: 'change' })], weight: ['today', () => null], reps: ['today', () => null], seconds: ['today', () => null],
};
/** Opens a screen. What is a row on one of the four pages opens there instead. */
export function useOpen() {
  const { go, home } = useForm(), { send } = useGlance();
  return useCallback((name: string, p: Params = {}) => { const spot = spots[name]; if (!spot) { go(name, p); return; } send(spot[1](p)); home(spot[0]); }, [go, home, send]);
}
/** Takes the place of a screen that others open by name, and goes to its row. */
export function Jump({ name, p }: { name: string; p: Params }) {
  const { back } = useForm(), open = useOpen();
  useLayoutEffect(() => { back(); open(name, p); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return null;
}
