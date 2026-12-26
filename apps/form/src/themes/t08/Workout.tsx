// The Workout tab: a page that names the workout before anything starts, then sets, rest, pause and the finished page.
import { useRef, useState } from 'react';
import { EXERCISES } from '../core/library';
import { currentItem } from '../core/model';
import { Sheet, type ScreenProps } from './kit';
import WorkoutDone from './WorkoutDone';
import WorkoutLive from './WorkoutLive';
import WorkoutPaused from './WorkoutPaused';
import WorkoutReady from './WorkoutReady';
import { SwapChoices, type Lift } from './WorkoutParts';

export default function Workout({ app }: ScreenProps) {
  const { state, act } = app;
  const { session } = state;
  const [swapping, setSwapping] = useState(state.launch === 'swap');
  const lift: Lift = useRef(null);
  if (!session) return <WorkoutReady app={app} lift={lift} />;
  const close = () => { setSwapping(false); act({ type: 'view', launch: null }); };
  const from = currentItem(session).exerciseId;
  return (
    <>
      {session.phase === 'finished' ? <WorkoutDone app={app} session={session} />
        : session.phase === 'paused' ? <WorkoutPaused app={app} session={session} onSwap={() => setSwapping(true)} />
          : <WorkoutLive app={app} session={session} lift={lift} />}
      <Sheet open={swapping && session.phase !== 'finished'} title={`Swap the ${EXERCISES[from].name.toLowerCase()}`} onClose={close}>
        <SwapChoices from={from} onKeep={close} onPick={(exerciseId) => { close(); act({ type: 'swap-now', exerciseId }); }} />
      </Sheet>
    </>
  );
}
