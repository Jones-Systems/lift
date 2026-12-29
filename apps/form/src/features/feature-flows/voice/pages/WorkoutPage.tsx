// Workout page. Opening it never starts anything: it names the workout and lists what is in it. Once started it
// keeps the movement, the sets and the time on one screen, moves into a breathing rest between sets, and ends
// with what was done. The seat holds the one thing to do next.
import { useEffect, useLayoutEffect, useRef } from 'react';
import { haptic } from '../../../shared/motion';
import { useFlowEnv } from '../../kit';
import { useStage, type PageProps } from '../contract';
import { currentSet, logSet, setTotals } from '../model';
import { showHistory } from './progressModel';
import { MainAction } from '../ui';
import { ActiveWorkout } from './workoutActive';
import { FinishedWorkout, movedTo, ReadyWorkout, startToday } from './workoutEnds';
import { carryOn, endRest, hold, logged, look, openRun, rememberRun, startRest, startRun, useRun } from './workoutRest';
import { workout as w } from './workout.tokens';

export function WorkoutPage(props: PageProps) {
  const { app } = props;
  const { status } = app.workout;
  // Runs once per visit: coming back from another tab keeps this workout's time.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useLayoutEffect(() => { openRun(app); }, []);
  useEffect(() => { rememberRun(app); }, [app]);
  const over = useRef(false);
  useEffect(() => {
    if (status === 'finished') { endRest(); hold(); }
    // Undoing the finish picks the clock up where it stopped. Leaving the page does not: a finished workout keeps its time.
    else if (over.current) carryOn();
    over.current = status === 'finished';
  }, [status]);
  // Starting, finishing and going back to it each show another page, from its top.
  const { toTop } = useStage();
  const was = useRef(status);
  useEffect(() => { if (was.current !== status) toTop(); was.current = status; }, [status, toTop]);
  if (status === 'ready') return <ReadyWorkout {...props} />;
  if (status === 'finished') return <FinishedWorkout {...props} />;
  return <ActiveWorkout {...props} />;
}

export function WorkoutSeat({ app, update, go }: PageProps) {
  const { large, compact, width } = useFlowEnv();
  const run = useRun();
  const { status, restSeconds } = app.workout;
  const now = currentSet(app);
  const seat = (() => {
    if (status === 'ready') {
      const moved = !!movedTo(app);
      return {
        id: 'start', label: large ? 'Start' : moved ? 'Start it today' : 'Start workout', full: `Start ${app.workout.title}${moved ? ' today' : ''}`,
        press: () => { startRun(); update(startToday); },
      };
    }
    if (status === 'finished' || !now) return { id: 'history', label: large || compact ? 'History' : width < w.finish.roomyFrom ? 'See your history' : 'See it in your history', full: 'See it in your history', press: () => { showHistory(); go('progress'); } };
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
    <MainAction testID={`voice-seat-${seat.id}`} label={seat.label} full={seat.full} onPress={seat.press} />
  );
}
