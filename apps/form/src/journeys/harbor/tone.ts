import { createContext, useContext } from 'react';
import type { Journey } from '../model';
import { tones, type Tone, type ToneName } from './tone.tokens';

export const ToneContext = createContext<Tone>(tones.day);
export const useTone = () => useContext(ToneContext);

/** The page color follows where you are in the workout, on every screen opened from it. */
export function toneOf(j: Journey): ToneName {
  if (j.data.receipt && j.route.page !== 'today') return 'done';
  if (!j.data.active) return 'day';
  return j.run?.rest ? 'rest' : 'work';
}

/** 0 at the first set, 1 when every planned set is logged. */
export function progressOf(j: Journey) {
  const { run } = j;
  if (!run) return 0;
  const planned = run.session.routine.moves.reduce((sum, move) => sum + move.sets, 0);
  return Math.min(1, run.session.sets.length / Math.max(1, planned));
}
