// The first workout, opened only after the person has confirmed it. Sets, rests, a pause that offers help, and an end
// that shows what was done. Leaving keeps the place; every change can be undone where it happened.
import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFlow } from './flow';
import { gap } from './settings';
import { EnvProvider, Room, useEnv } from './ui';
import { Finished } from './workout-end';
import { LeaveBody, PauseBody } from './workout-help';
import { change, newSession, nextOpen, rowAt, sampleSession, setsDone, type Change, type Session } from './workout-model';
import { BreathLight, Rail, TopRow, WorkoutClock } from './workout-parts';
import { RestView } from './workout-rest';
import { NoteLine, SetView } from './workout-set';
import { haptic } from '../shared/motion';

export type WorkoutStart = 'session' | 'rest' | 'finished' | 'confirm';

const REST = 60, SHORT_REST = 30;
/** Someone who leaves finds the same place again for as long as the app stays open. */
let kept: { session: Session; seconds: number } | null = null;

export function Workout({ start, onLeave }: { start: WorkoutStart; onLeave: () => void }) {
  const { answers } = useFlow(), { look, calm, openSheet } = useEnv(), insets = useSafeAreaInsets();
  const [resumed, setResumed] = useState(() => start === 'session' && !!kept), [clock] = useState(() => { const c = new WorkoutClock(start === 'session' ? kept?.seconds ?? 0 : start === 'rest' ? 92 : start === 'finished' ? 24 * 60 + 10 : 0); c.left = start === 'rest' ? REST : 0; return c; });
  const [session, send] = useReducer(change, null, () => (start === 'rest' || start === 'finished' ? sampleSession(answers, start) : (start === 'session' && kept?.session) || newSession(answers)));
  const [paused, setPaused] = useState(false), [inward, setInward] = useState(true), { phase } = session, resting = phase === 'rest', finished = phase === 'finished';

  // A new rest begins with its full length; stepping back into one keeps what was left of it, or gives half a minute.
  const act = useCallback((c: Change) => {
    if (c.type === 'log') { const next = nextOpen(change(session, c), session.at); clock.setLeft(next?.part === session.at.part && rowAt(session).plan.unit === 'sec' ? SHORT_REST : REST); }
    if ((c.type === 'back' || c.type === 'on') && phase === 'set' && clock.left < 5) clock.setLeft(c.type === 'back' ? SHORT_REST : 0);
    setResumed(false); send(c);
  }, [session, phase, clock]);
  useEffect(() => { if (Platform.OS === 'web' && typeof window !== 'undefined') window.parent?.postMessage({ type: 'form-preview:screen', screen: phase === 'set' ? 'session' : phase }, '*'); }, [phase]);
  useEffect(() => {
    if (paused || finished) return undefined;
    let last = Date.now(); const id = setInterval(() => { const now = Date.now(), dt = Math.min(2, (now - last) / 1000); last = now; if (clock.pass(dt, resting)) { haptic('light'); send({ type: 'rested' }); } }, 200);
    return () => clearInterval(id);
  }, [paused, finished, resting, clock]);
  const logged = setsDone(session), before = useRef(logged); useEffect(() => { if (logged > before.current) haptic('light'); before.current = logged; }, [logged]);
  useEffect(() => { kept = finished ? null : logged || clock.seconds > 20 ? { session, seconds: clock.seconds } : kept; }, [session, finished, logged, clock]);

  const hold = useCallback(() => setPaused(true), []), carryOn = useCallback(() => setPaused(false), []), close = useCallback(() => openSheet(null), [openSheet]);
  const then = (go: () => void) => () => { close(); go(); };
  const openPause = () => openSheet({ title: 'Paused', testID: 'pause-sheet', body: <PauseBody session={session} seconds={clock.seconds} onOpen={hold} onClosed={carryOn} close={close} onSwap={(a) => { close(); send({ type: 'swap', answers: a }); }} onEasier={then(() => send({ type: 'easier' }))} onSkip={then(() => send({ type: 'skip' }))} onEnd={then(() => send({ type: 'finish' }))} /> });
  const leave = () => { kept = logged ? { session: { ...session, note: null, phase: 'set', from: null }, seconds: clock.seconds } : null; close(); onLeave(); };
  const openLeave = () => openSheet({ title: 'Leave the workout?', testID: 'leave-sheet', body: <LeaveBody session={session} onOpen={hold} onClosed={carryOn} onStay={close} onLeave={leave} onEnd={then(() => send({ type: 'finish' }))} /> });

  const first = session.at.part === 0 && session.at.set === 0 && !session.from, stepBack = first ? null : () => act({ type: 'back' });
  const along = useMemo(() => 0.2 + (session.at.part / Math.max(1, session.parts.length - 1)) * 0.6, [session.at.part, session.parts.length]);
  return (
    <EnvProvider tone={finished ? 'sand' : 'deep'} look={look} openSheet={openSheet}>
      <View style={s.fill} testID="on16-workout">
        <Room tone={finished ? 'sand' : 'deep'} look={look} along={finished ? 0.5 : along} calm={calm} />
        <BreathLight on={resting} moving={!paused} onTurn={setInward} />
        {finished ? <Finished session={session} seconds={clock.seconds} onBack={() => send(session.note ? { type: 'undo' } : { type: 'reopen' })} onDone={() => { kept = null; onLeave(); }} /> : (
          <View style={[s.fill, { paddingTop: insets.top + gap.s4 }]}>
            <TopRow clock={clock} onLeave={openLeave} onPause={openPause} />
            <Rail session={session} onGo={(to) => act({ type: 'go', to })} />
            {resumed ? <View style={s.resumed}><NoteLine text="You’re back where you left off" label="Start over" testID="on16-start-over" onUndo={() => { kept = null; clock.setSeconds(0); clock.setLeft(0); send({ type: 'reset', to: newSession(answers) }); setResumed(false); }} /></View> : null}
            {resting ? <RestView session={session} send={act} clock={clock} inward={inward} onSkip={() => send({ type: 'rested' })} />
              : <SetView session={session} send={act} paused={paused} onBack={stepBack} onNext={() => act({ type: 'on', resting: clock.left > 0 })} />}
          </View>
        )}
      </View>
    </EnvProvider>
  );
}

const s = StyleSheet.create({ fill: { flex: 1 }, resumed: { alignItems: 'center', paddingHorizontal: gap.s16, paddingTop: gap.s4 } });
