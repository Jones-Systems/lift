// The first workout, opened only after the person has confirmed it. Sets, rests, a pause that offers help, and an end
// that shows what was done. Leaving keeps the place; every change can be undone where it happened.
import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { Platform, StyleSheet, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFlow } from './flow';
import { buildPlan, type Answers } from './model';
import { gap } from './settings';
import { Ask, EnvProvider, Room, useEnv } from './ui';
import { Finished } from './workout-end';
import { LeaveBody, PauseBody } from './workout-help';
import { change, newSession, nextOpen, rowAt, sampleSession, setsDone, setsPlanned, type Change, type Session, updated } from './workout-model';
import { BreathLight, FrameContext, Rail, Stage, TopRow, WorkoutClock, type Frame, type Place } from './workout-parts';
import { RestView } from './workout-rest';
import { NoteLine, SetView } from './workout-set';
import { haptic } from '../shared/motion';

export type WorkoutStart = 'session' | 'rest' | 'finished' | 'confirm';

const REST = 60, SHORT_REST = 30;
/** Someone who leaves finds the same place again for as long as the app stays open. */
let kept: { session: Session; seconds: number; plan: string } | null = null;
/** The workout that was finished, so the next page knows it and it can be opened again. */
let ended: { session: Session; seconds: number } | null = null;
const planOf = (a: Answers): string => JSON.stringify(buildPlan(a).map((m) => [m.name, m.sets]));
export const finishedWorkout = (): number | null => (ended ? setsDone(ended.session) : null);
export const forgetWorkouts = (): void => { kept = null; ended = null; };

/** The workout someone left part-way, brought up to their plan: how many sets are done, and how many it has. */
export function keptWorkout(answers: Answers): { done: number; planned: number } | null {
  if (!kept) return null;
  const session = kept.plan === planOf(answers) ? kept.session : updated(kept.session, answers);
  return { done: setsDone(session), planned: setsPlanned(session) };
}

export function Workout({ start, onLeave }: { start: WorkoutStart; onLeave: () => void }) {
  const { answers } = useFlow(), { look, calm, big, openSheet } = useEnv(), insets = useSafeAreaInsets(), seen = useWindowDimensions(), [frame, setFrame] = useState<Frame>({ width: seen.width, height: seen.height });
  const [plan] = useState(() => planOf(answers)); if (kept && kept.plan !== plan) kept = { ...kept, session: updated(kept.session, answers), plan };
  const [resumed, setResumed] = useState(() => start === 'session' && !!kept), [clock] = useState(() => { const c = new WorkoutClock(start === 'session' ? kept?.seconds ?? 0 : start === 'rest' ? 92 : start === 'finished' ? ended?.seconds ?? 24 * 60 + 10 : 0); c.left = start === 'rest' ? REST : 0; return c; });
  const [session, send] = useReducer(change, null, () => (start === 'finished' && ended ? ended.session : start === 'rest' || start === 'finished' ? sampleSession(answers, start) : (start === 'session' && kept?.session) || newSession(answers)));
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
    let last = Date.now(); const id = setInterval(() => { const now = Date.now(), dt = Math.min(2, Math.max(0, now - last) / 1000); last = now; if (clock.pass(dt, resting)) { haptic('light'); send({ type: 'rested' }); } }, 200);
    return () => clearInterval(id);
  }, [paused, finished, resting, clock]);
  const logged = setsDone(session), before = useRef(logged); useEffect(() => { if (logged > before.current) haptic('light'); before.current = logged; }, [logged]);
  useEffect(() => { kept = finished || !logged ? null : { session, seconds: clock.seconds, plan }; }, [session, finished, logged, clock, plan]);

  const hold = useCallback(() => setPaused(true), []), carryOn = useCallback(() => setPaused(false), []), close = useCallback(() => openSheet(null), [openSheet]);
  const then = (go: () => void) => () => { close(); go(); };
  const openPause = () => openSheet({ title: 'Paused', testID: 'pause-sheet', body: <PauseBody session={session} seconds={clock.seconds} onOpen={hold} onClosed={carryOn} close={close} onSwap={(a) => { close(); send({ type: 'swap', answers: a }); }} onEasier={then(() => send({ type: 'easier', unit: answers.unit }))} onSkip={then(() => send({ type: 'skip' }))} onEnd={then(() => send({ type: 'finish' }))} /> });
  const leave = () => { kept = logged ? { session: { ...session, note: null, phase: 'set', from: null }, seconds: clock.seconds, plan } : null; close(); onLeave(); };
  const openLeave = () => openSheet({ title: 'Leave the workout?', testID: 'leave-sheet', body: <LeaveBody session={session} onOpen={hold} onClosed={carryOn} onStay={close} onLeave={leave} onEnd={then(() => send({ type: 'finish' }))} /> });

  const first = session.at.part === 0 && session.at.set === 0 && !session.from, stepBack = first ? null : () => act({ type: 'back' });
  const glides = !big && frame.height >= 640, [home, setHome] = useState<Place | null>(null), [away, setAway] = useState<Place | null>(null), [running, setRunning] = useState(false), { move } = session.parts[session.at.part];
  const along = useMemo(() => 0.2 + (session.at.part / Math.max(1, session.parts.length - 1)) * 0.6, [session.at.part, session.parts.length]);
  return (
    <EnvProvider tone={finished ? 'sand' : 'sage'} look={look} openSheet={openSheet}>
      <FrameContext.Provider value={frame}><View style={s.fill} testID="on16-workout" onLayout={(e) => { const { width, height } = e.nativeEvent.layout; setFrame((old) => (old.width === width && old.height === height ? old : { width, height })); }}>
        <Room tone={finished ? 'sand' : 'sage'} look={look} along={finished ? 0.5 : along} calm={calm} />
        <BreathLight on={resting} moving={!paused} onTurn={setInward} />
        {finished ? <Finished session={session} seconds={clock.seconds} onBack={() => send(session.note ? { type: 'undo' } : { type: 'reopen' })} onDone={() => { kept = null; ended = logged ? { session: { ...session, note: null }, seconds: clock.seconds } : null; onLeave(); }} /> : (
          <View style={[s.fill, { paddingTop: insets.top + gap.s4 }]}>
            <TopRow clock={clock} onLeave={openLeave} onPause={openPause} />
            <Rail session={session} onGo={(to) => act({ type: 'go', to })} />
            {resumed ? <View style={s.resumed}><NoteLine text="You’re back where you left off" label="Start over" testID="on16-start-over" onUndo={() => openSheet({ title: 'Start this workout over?', testID: 'over-sheet', body: <Ask text={logged === 1 ? 'The set you logged is erased.' : `The ${logged} sets you logged are erased.`} yes="Erase and start over" no="Keep them" onNo={close} onYes={then(() => { kept = null; clock.setSeconds(0); clock.setLeft(0); send({ type: 'reset', to: newSession(answers) }); setResumed(false); })} /> })} /></View> : null}
            <View style={s.fill} onLayout={(e) => { const { width, height: tall } = e.nativeEvent.layout; setHome((old) => old ?? { x: 0, y: 84, width, height: tall * 0.52 }); }}>
              {glides && home ? <Stage home={home} away={away} small={resting} move={move.figure} mode={calm || (running && !resting) ? 'still' : 'play'} at={1} easier={move.easier} scene={move.scene} load={rowAt(session).load !== null} tone="paper" person="two" turnable={!resting} reduceMotion={calm} label={`${move.name}, shown by a person.${resting ? '' : ' Drag sideways to turn.'}`} testID="on16-workout-person" /> : null}
              {resting ? <RestView glides={glides} onPlace={setAway} session={session} send={act} clock={clock} inward={inward} onSkip={() => send({ type: 'rested' })} />
              : <SetView glides={glides} onPlace={setHome} onRunning={setRunning} session={session} send={act} paused={paused} onBack={stepBack} onNext={() => act({ type: 'on', resting: clock.left > 0 })} />}
            </View>
          </View>
        )}
      </View></FrameContext.Provider>
    </EnvProvider>
  );
}

const s = StyleSheet.create({ fill: { flex: 1 }, resumed: { alignItems: 'center', paddingHorizontal: gap.s16, paddingVertical: gap.s4 } });
