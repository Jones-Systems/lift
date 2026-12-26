// Workout page. Opening it never starts anything: it names the workout and lists what is in it. Once started it
// keeps the movement, the sets and the time on one screen, turns over into a living rest between sets, and ends
// with a small celebration. The seat holds the one thing to do next.
import { useEffect, useLayoutEffect } from 'react';
import { StyleSheet } from 'react-native';
import { haptic } from '../../../shared/motion';
import { useFlowEnv } from '../../kit';
import type { PageProps } from '../contract';
import { currentSet, logSet, setTotals } from '../model';
import { Turn } from '../turn';
import { showHistory } from './progressModel';
import { SeatAction } from './todayParts';
import { ActiveWorkout } from './workoutActive';
import { FinishedWorkout, ReadyWorkout } from './workoutEnds';
import { carryOn, endRest, hold, logged, look, openRun, rememberRun, startRest, startRun, useRun } from './workoutRest';
import { workout as w } from './workout.tokens';

export function WorkoutPage(props: PageProps) {
  const { app } = props;
  const { status } = app.workout;
  // Runs once per visit: coming back from another tab keeps this workout's time.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useLayoutEffect(() => { openRun(app); }, []);
  useEffect(() => { rememberRun(app); }, [app]);
  useEffect(() => {
    if (status !== 'finished') return undefined;
    endRest();
    hold();
    // Undoing the finish picks the clock up where it stopped.
    return () => carryOn();
  }, [status]);
  if (status === 'ready') return <ReadyWorkout {...props} />;
  if (status === 'finished') return <FinishedWorkout {...props} />;
  return <ActiveWorkout {...props} />;
}

export function WorkoutSeat({ app, update, go }: PageProps) {
  const { large, compact } = useFlowEnv();
  const run = useRun();
  const { status, restSeconds } = app.workout;
  const now = currentSet(app);
  const seat = (() => {
    if (status === 'ready') {
      return { id: 'start', label: large ? 'Start' : 'Start workout', full: `Start ${app.workout.title}`, press: () => { startRun(); update((state) => ({ ...state, workout: { ...state.workout, status: 'active' } })); } };
    }
    if (status === 'finished' || !now) return { id: 'history', label: large ? 'History' : compact ? 'See your history' : 'See it in your history', full: 'See it in your history', press: () => { showHistory(); go('progress'); } };
    if (run.heldAt !== null) return { id: 'resume', label: 'Resume', full: 'Resume your workout', press: carryOn };
    const number = now.setIndex + 1;
    if (run.viewing && run.viewing !== now.block.id) return { id: 'back', label: large && compact ? 'Back' : `Back to set ${number}`, full: `Back to set ${number}`, press: () => look(null) };
    const { rest } = run;
    if (rest) {
      return { id: 'ready', label: large && compact ? 'Ready' : 'I’m ready', full: `I’m ready for set ${number}`, press: () => { if (Date.now() - rest.startedAt > w.rest.guard) endRest(); } };
    }
    return {
      id: 'log', label: `Log set ${number}`, full: `Log set ${number}, ${now.set.reps} reps`,
      press: () => {
        haptic('success');
        const { done, total } = setTotals(app);
        if (done + 1 >= total) logged(now.set.id); else startRest(now.set.id, restSeconds);
        update((state) => logSet(state, now.set.id));
      },
    };
  })();
  return (
    <Turn face={seat.id} style={s.seat}>
      <SeatAction testID={`voice-seat-${seat.id}`} label={seat.label} full={seat.full} onPress={seat.press} />
    </Turn>
  );
}

const s = StyleSheet.create({ seat: { flex: 1, minWidth: 0 } });
