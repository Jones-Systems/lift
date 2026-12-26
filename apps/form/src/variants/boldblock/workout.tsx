// The workout. Opening it starts nothing: without a session it shows what is in the workout and asks. Once under way
// the whole phone takes the current exercise's colour, and every logged set leaves a block behind.
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { isPaused } from '../session/model';
import { useStage } from '../session/stage';
import { Finish } from './finish';
import type { ScreenProps } from './index';
import { blockFor, S } from './tokens';
import { Field, TopRow, Track, type From } from './workout-parts';
import { Pause } from './workout-pause';
import { Ready } from './workout-ready';
import { Rest } from './workout-rest';
import { ActiveSet } from './workout-set';

export function WorkoutScreen({ state, act }: ScreenProps) {
  if (!state.session) return <Ready state={state} act={act} />;
  if (state.session.status === 'complete') return <Finish state={state} act={act} />;
  return <UnderWay state={state} act={act} />;
}

/** Where a new colour floods in from: the thumb for a logged set, the block itself when someone picks one. */
const THUMB: From = { x: 0.5, y: 0.92 };
const TRACK_Y = 0.17;

function UnderWay({ state, act }: ScreenProps) {
  const { compact } = useStage();
  const [from, setFrom] = useState(THUMB);
  const session = state.session!;
  const block = blockFor(session.spot.move);
  const paused = isPaused(session);
  return (
    <View style={s.room}>
      <Field block={block} from={from} />
      {paused ? <Pause state={state} act={act} /> : (
        <>
          <View style={[s.top, compact && s.topCompact]}>
            <TopRow session={session} block={block} onLeave={() => act({ type: 'go', to: 'today' })} onPause={() => act({ type: 'pause', now: Date.now() })} />
            <Track state={state} onJump={(spot, x) => { setFrom({ x, y: TRACK_Y }); act({ type: 'jump', spot }); }} />
          </View>
          {session.status === 'resting' ? <Rest key={session.beat} state={state} act={act} /> : <ActiveSet state={state} act={act} onLog={() => setFrom(THUMB)} />}
        </>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  room: { flex: 1 },
  top: { gap: S.x8, paddingBottom: S.x8 },
  topCompact: { gap: S.x4, paddingBottom: S.x4 },
});
