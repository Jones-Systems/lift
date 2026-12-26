// The Workout tab in Twilight. With nothing under way it only asks: which workout, and what is in it. A session starts from
// its own button and then keeps the journey on top while sets, rest and pause change below it.
import { useCallback, useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import { EXERCISES } from '../t09t10core/data';
import { useStage } from '../t09t10core/stage';
import { elapsedSeconds, mmss, useDemo, useNow, type Session } from '../t09t10core/store';
import { FinishBody } from './WorkoutFinish';
import { Journey, journeyMap } from './WorkoutJourney';
import { LogPulse, type Flight } from './WorkoutPulse';
import { AllSetBody, RestBody } from './WorkoutRest';
import { PauseBody } from './WorkoutPause';
import { ReadyBody } from './WorkoutReady';
import { SetBody } from './WorkoutSet';
import { barFor, Clock, StepBar } from './WorkoutParts';
import { Btn, RoundBtn, useScale10 } from './kit';
import { areaLight, k } from './kit.tokens';
import { flight, live, w } from './Workout.tokens';
import { pt } from './WorkoutPause.tokens';

export function WorkoutScreen() {
  const { state } = useDemo();
  if (state.session) return <Live session={state.session} />;
  const record = state.finishedId ? state.history.find((item) => item.id === state.finishedId) : undefined;
  return record ? <FinishBody record={record} /> : <ReadyBody />;
}

function Live({ session }: { session: Session }) {
  const { act } = useDemo();
  const { width, height, top, bottom, compact, reduce } = useStage();
  const [turned, setTurned] = useState(false);
  const [pulse, setPulse] = useState<Flight | null>(null);
  const paused = session.pausedAt !== null;
  const bar = useRef(live.log + bottom);
  const scrolled = useRef(0);
  const onScroll = useCallback((x: number) => { scrolled.current = x; }, []);
  const log = () => {
    const bead = journeyMap(session.items, width, compact, session.ex).beads[session.ex][session.set];
    const { area } = EXERCISES[session.items[session.ex].exerciseId];
    if (!reduce) setPulse({ id: session.beat + 1, from: [width / 2, height - bar.current / 2 - bottom / 2], to: [bead.x - scrolled.current, top + live.bar + bead.y], color: areaLight[area] });
    act({ type: 'log', now: Date.now() });
  };
  const main = barFor(session, act, log);
  // The big button changes its job in place, so for a moment after each change it lets a second tap of a double tap go by.
  const changed = useRef(0);
  useEffect(() => { changed.current = Date.now(); }, [main.testID, session.beat]);
  const press = () => { if (Date.now() - changed.current > flight.settle) main.onPress(); };
  return (
    <View style={k.fill}>
      <View style={{ paddingTop: top }}>
        <TopBar session={session} />
        <View style={{ opacity: paused ? pt.dim : 1 }} pointerEvents={paused ? 'none' : 'auto'}><Journey session={session} view={width} onScroll={onScroll} /></View>
      </View>
      {paused ? <PauseBody session={session} /> : session.phase === 'rest' ? <RestBody session={session} /> : session.phase === 'done' ? <AllSetBody session={session} />
        : <SetBody session={session} turned={turned} onTurned={() => setTurned(true)} />}
      <StepBar {...main} onPress={press} onHeight={(size) => { bar.current = size; }} />
      {pulse ? <LogPulse key={pulse.id} from={pulse.from} to={pulse.to} color={pulse.color} onLanded={() => setPulse((old) => (old?.id === pulse.id ? null : old))} /> : null}
    </View>
  );
}

function TopBar({ session }: { session: Session }) {
  const { act } = useDemo();
  const { large } = useScale10();
  const now = useNow(session.pausedAt === null, 500);
  const pause = () => act({ type: 'pause', now: Date.now() });
  const seconds = elapsedSeconds(session, now);
  return (
    <View style={[k.gutter, w.top]}>
      <RoundBtn icon="arrow-left" label="Back to Today. Your workout stays open." onPress={() => act({ type: 'tab', to: 'today' })} testID="t10-leave" />
      <View style={w.time} accessible accessibilityLabel={`Workout time ${mmss(seconds)}`}><Clock seconds={seconds} /></View>
      {session.pausedAt !== null ? <RoundBtn icon="play" label="Keep going" onPress={() => act({ type: 'resume', now: Date.now() })} />
        : large ? <RoundBtn icon="pause" label="Pause" onPress={pause} testID="t10-pause" /> : <Btn small tone="veil" icon="pause" label="Pause" onPress={pause} testID="t10-pause" />}
    </View>
  );
}
