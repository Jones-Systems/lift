// The workout's state, its one clock, and the room a version has on this screen.
import { createContext, useContext, useEffect, useMemo, useReducer, useState, type Dispatch } from 'react';
import { launch, reducer, type Action, type State } from './model';
import { toneOf, type Phase, type Tone } from './tokens';

export type Room = { w: number; h: number; /** A small phone: less air, the same controls. */ short: boolean; top: number; bottom: number; /** Text size, 1 is standard. */ text: number; big: boolean; /** Reduced motion. */ calm: boolean };
export type Flow = { s: State; act: Dispatch<Action>; light: boolean; setLight: (on: boolean) => void; tone: Tone; toneFor: (phase: Phase) => Tone; room: Room };
export const FlowContext = createContext<Flow | null>(null);
export function useFlow(): Flow { const flow = useContext(FlowContext); if (!flow) throw new Error('A version needs a flow'); return flow; }

export function useWorkout(state: string | null, bright: boolean, room: Room): Flow {
  const [s, act] = useReducer(reducer, state, launch), [light, setLight] = useState(bright);
  const running = !s.paused && s.phase !== 'today' && s.phase !== 'done';
  useEffect(() => { if (!running) return undefined; const id = setInterval(() => act({ type: 'tick' }), 1000); return () => clearInterval(id); }, [running]);
  return useMemo(() => ({ s, act, light, setLight, room, tone: toneOf(s.phase, light), toneFor: (phase: Phase) => toneOf(phase, light) }), [s, light, room]);
}
