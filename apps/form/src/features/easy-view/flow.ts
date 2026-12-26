// Big view runs on Open Mat's own session rules (`reducer`): the same set is recorded by the same action, so changing view
// can never change what counts. This adds only what a second way of showing it needs: which screen is up, correcting the set
// just recorded, and a longer rest.
import { useCallback, useEffect, useMemo, useState } from 'react';
import { haptic } from '../shared/motion';
import { currentMove, launchState, planMoves, planTotals, reducer, remainingRest, REST_TICK_MS, stepValue, validate, type Action, type Confirmed, type State } from '../../variants/a/model';
import { setsOf } from '../../variants/a/components';
import { WORKOUTS, workoutFrom, type Workout } from './log';

export const SCREENS = ['today', 'ready', 'workout', 'count', 'rest', 'finish', 'progress', 'history', 'more', 'choose'] as const;
export type EasyScreen = (typeof SCREENS)[number];
export const SCREEN_NAME: Record<EasyScreen, string> = {
  today: 'Today', ready: 'Get ready', workout: 'Workout', count: 'Workout, counting reps', rest: 'Rest', finish: 'Finish', progress: 'Progress', history: 'Workout history',
  more: 'More', choose: 'Choosing a view',
};
const REST_START_SECONDS = 48;
const LONGER_MS = 30_000;
const FINISHED_MINUTES = 34;
const SECOND = 1000;

const everySet = (state: State): Confirmed[] =>
  planMoves(state.plan).flatMap((move, index) => Array.from({ length: setsOf(move, state.plan) }, (_, set) => ({ move: index, set: set + 1, reps: move.defReps, kg: move.kg })));

function openAt(screen: EasyScreen, exercise: number): State {
  const working = screen === 'workout' || screen === 'count';
  const state = launchState(working || screen === 'rest' || screen === 'finish' ? 'workout' : 'today', screen === 'rest' ? 'resting' : undefined);
  if (screen === 'rest' && state.session) return { ...state, session: { ...state.session, restEndsAt: Date.now() + REST_START_SECONDS * SECOND, frozenRest: null } };
  if (screen === 'finish' && state.session) {
    const moves = planMoves(state.plan);
    return { ...state, confirmed: everySet(state), session: { ...state.session, move: moves.length - 1, set: 1, status: 'complete' } };
  }
  const chosen = planMoves(state.plan)[exercise];
  if (chosen && state.session && exercise) return { ...state, session: { ...state.session, move: exercise }, draft: { ...state.draft, reps: chosen.defReps, kg: chosen.kg } };
  return state;
}

export type Flow = ReturnType<typeof useFlow>;
/** `exercise` opens a set of another exercise than the first; the gallery uses it to show every movement. */
export function useFlow(initial: EasyScreen, exercise = 0) {
  const [screen, setScreen] = useState<EasyScreen>(initial);
  const [state, setState] = useState<State>(() => openAt(initial, exercise));
  const [now, setNow] = useState(() => Date.now());
  const [saved, setSaved] = useState<Workout | null>(null);
  const act = useCallback((action: Action) => setState((previous) => reducer(previous, action)), []);
  const endsAt = state.session?.status === 'resting' ? state.session.restEndsAt : null;
  useEffect(() => {
    if (endsAt === null) return undefined;
    const tick = () => {
      const time = Date.now();
      setNow(time);
      // A finished rest waits for a tap. Nothing on this view leaves on a timer.
      if (time >= endsAt) act({ type: 'end-rest' });
    };
    tick();
    const id = setInterval(tick, REST_TICK_MS);
    return () => clearInterval(id);
  }, [endsAt, act]);

  const session = state.session ?? { status: 'active' as const, move: 0, set: 1, restEndsAt: null, frozenRest: null };
  const move = currentMove(state);
  const moves = planMoves(state.plan);
  const total = setsOf(move, state.plan);
  const last = state.confirmed[state.confirmed.length - 1] ?? null;
  const moveDone = !!last && last.move === session.move && last.set >= total;
  const nextMove = moveDone ? moves[session.move + 1] ?? null : null;
  const log = useMemo(() => (saved ? [saved, ...WORKOUTS] : WORKOUTS), [saved]);
  const go = useCallback((to: EasyScreen) => setScreen(to), []);
  return {
    screen, go, state, log, move, moves, total, session, last, nextMove,
    seconds: remainingRest(session, now),
    resting: session.status === 'resting',
    draft: state.draft,
    minutes: planTotals(state.plan).minutes,
    finished: workoutFrom(state.confirmed, FINISHED_MINUTES),
    plan: (short: boolean) => act(short ? { type: 'apply-short' } : { type: 'undo-short' }),
    start: (short: boolean) => {
      if (!state.session && short !== (state.plan === 'short')) act(short ? { type: 'apply-short' } : { type: 'undo-short' });
      act({ type: 'start-workout' });
    },
    step: (field: 'reps' | 'kg', direction: -1 | 1) => {
      if (validate({ ...state.draft, [field]: stepValue(field, state.draft[field], direction) })) return;
      haptic('selection');
      act({ type: 'step', field, direction });
    },
    record: () => {
      const ends = session.set >= total && session.move >= moves.length - 1;
      haptic(ends ? 'success' : 'light');
      act({ type: 'confirm-set', now: Date.now() });
      setScreen(ends ? 'finish' : 'rest');
    },
    /** Corrects the set just recorded; the set stays recorded once. */
    amend: (field: 'reps' | 'kg', direction: -1 | 1) => setState((previous) => {
      const at = previous.confirmed.length - 1;
      if (at < 0) return previous;
      const set = { ...previous.confirmed[at], [field]: stepValue(field, previous.confirmed[at][field], direction) };
      if (validate({ reps: set.reps, kg: set.kg, error: null, focus: null })) return previous;
      haptic('selection');
      return { ...previous, confirmed: [...previous.confirmed.slice(0, at), set] };
    }),
    longer: () => setState((previous) => (previous.session?.restEndsAt ? { ...previous, session: { ...previous.session, restEndsAt: previous.session.restEndsAt + LONGER_MS } } : previous)),
    next: (to: EasyScreen = 'workout') => { act({ type: 'end-rest' }); act({ type: 'next-set' }); setScreen(to); },
    save: () => { haptic('success'); setSaved(workoutFrom(state.confirmed, FINISHED_MINUTES)); act({ type: 'save' }); setScreen('progress'); },
    leave: () => { act({ type: 'end-without-recording' }); setScreen('today'); },
  };
}
