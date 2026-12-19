// Context-aware PaperFigure for the focused movement (D3 §4.5, I8). A matched movement plays its authored demo
// on arrival for three cycles, then eases into its still pose; "Replay demo" plays it again. While it plays, the
// lifter can pause it on its current frame and switch between normal speed and half-speed slow motion to study the
// form. Under Reduce Motion nothing moves: the figure holds the clip's key pose, and Previous / Next step through
// the key poses one still frame at a time. The controls sit in a footer of constant height, so nothing below the
// figure shifts when they change. An unmatched movement never gets a demo and is never labelled as one: it shows a
// smaller standing figure and says so. Selectors come from features/shared/illustration only (never figure/exercises
// or figure/clip, FOUNDATION).
import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { L, t } from '../shared/tokens';
import {
  FIGURE_TEMPOS, figureCanCelebrate, figureCycleMs, figureDemoCycles, figureKeyPoses, figureMovementFor, PaperFigure, type FigureTempo,
} from '../shared/illustration';
import { useReduceMotion } from '../shared/motionProvider';
import { PlainAction, Txt } from '../shared/ui';
import { TC } from './copy';

/** A demo plays this many authored cycles, then the figure holds its still pose (D-6), unless the clip sets its own count. */
export const DEMO_CYCLES = 3;
/** How long the first-set celebration is held before returning to the still pose. */
export const CELEBRATE_HOLD_MS = 1600;
/** An unmatched movement's standing figure, per requested size. */
const UNMATCHED_SIZE = { 200: 120, 120: 96 } as const;
/** Capture ids of the demo controls. The Replay id predates the others and stays stable for automation. */
export const DEMO_CONTROL_IDS = {
  footer: 'a-workout-demo-controls',
  replay: 'a-workout-demo-replay',
  pause: 'a-workout-demo-pause',
  resume: 'a-workout-demo-resume',
  tempo: 'a-workout-demo-tempo',
  previous: 'a-workout-demo-previous',
  next: 'a-workout-demo-next',
  step: 'a-workout-demo-step',
} as const;
/** Demo control copy. Every label names the demo, so it never reads like the rest timer's Pause and Resume. */
export const DEMO_COPY = {
  pause: 'Pause demo',
  resume: 'Resume demo',
  tempo: (tempo: FigureTempo) => `Speed ${tempo}×`,
  tempoA11y: (tempo: FigureTempo, next: FigureTempo) => `Speed ${tempo}×. Switches the demo to ${next}×`,
  previous: 'Previous',
  previousA11y: 'Previous pose',
  next: 'Next',
  nextA11y: 'Next pose',
  step: (index: number, count: number) => `Pose ${index + 1} of ${count}`,
} as const;

type FigureMode = 'demo' | 'still' | 'celebrate';
/** Demo time still to play, in clip milliseconds at 1×, and when (wall clock) it last started running, if it is running. */
type DemoClock = { leftMs: number; since: number | null; tempo: FigureTempo };

/** The tempo after `tempo` in FIGURE_TEMPOS (1× → 0.5× → 1×). */
export function nextTempo(tempo: FigureTempo): FigureTempo {
  return FIGURE_TEMPOS[(FIGURE_TEMPOS.indexOf(tempo) + 1) % FIGURE_TEMPOS.length];
}

/** Clip time left after running `elapsedMs` of wall time at `tempo` (half speed spends clip time at half the rate). */
export function demoTimeLeft(leftMs: number, elapsedMs: number, tempo: number): number {
  return Math.max(0, leftMs - Math.max(0, elapsedMs) * tempo);
}

export function MovementFigure({ exerciseId, exerciseName, size, presented, offscreen, arrivalKey, yieldSeq, reactionSeq, testID = 'a-workout-figure' }: {
  exerciseId: string;
  exerciseName: string;
  size: 200 | 120;
  /** Workout shown, app active and no sheet open. */
  presented: boolean;
  /** Scrolled out of view. */
  offscreen: boolean;
  /** The arrival demo replays when this changes (the focused occurrence id). */
  arrivalKey: string;
  /** Bumped on Confirm and on actions that cover the screen: a running demo ends. */
  yieldSeq: number;
  /** Bumped by the first acknowledged set of this movement: the figure celebrates once. Null otherwise. */
  reactionSeq: number | null;
  testID?: string;
}) {
  const reduceMotion = useReduceMotion();
  const movement = figureMovementFor({ exerciseId, name: exerciseName });
  const [mode, setMode] = useState<FigureMode>('still');
  const [frozen, setFrozen] = useState(false);
  const [tempo, setTempo] = useState<FigureTempo>(1);
  /** Reduce Motion step-through: the key pose on show, or null for the clip's own key pose. */
  const [step, setStep] = useState<number | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const clock = useRef<DemoClock>({ leftMs: 0, since: null, tempo: 1 });
  const live = presented && !offscreen;
  // Effects below read the latest values through this ref, so none of them re-runs just because a flag changed.
  const latest = useRef({ movement, live, reduceMotion, mode, frozen });
  latest.current = { movement, live, reduceMotion, mode, frozen };

  const clear = () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
  };
  /** Books the clip time a running demo has used and stops its clock. */
  const spend = () => {
    const c = clock.current;
    if (c.since !== null) c.leftMs = demoTimeLeft(c.leftMs, Date.now() - c.since, c.tempo);
    c.since = null;
  };
  /** Runs the demo clock: the demo ends (and the figure eases into its still pose) when its clip time is used up. */
  const run = () => {
    clear();
    const c = clock.current;
    c.since = Date.now();
    timer.current = setTimeout(() => {
      timer.current = null;
      c.since = null;
      c.leftMs = 0;
      setFrozen(false);
      setMode('still');
    }, c.leftMs / c.tempo);
  };
  /** Ends whatever plays at once: the still pose is the final state. */
  const stop = () => {
    clear();
    clock.current.since = null;
    clock.current.leftMs = 0;
    setFrozen(false);
    setMode('still');
  };
  const hold = (next: FigureMode, ms: number) => {
    stop();
    setMode(next);
    timer.current = setTimeout(() => { timer.current = null; setMode('still'); }, ms);
  };
  const playDemo = () => {
    const { movement: m, live: isLive, reduceMotion: reduced } = latest.current;
    if (!m || !isLive || reduced) return;
    stop();
    clock.current.leftMs = (figureDemoCycles(m) ?? DEMO_CYCLES) * figureCycleMs(m);
    setMode('demo');
    run();
  };
  /** Freezes a playing demo on its current frame; its remaining time waits with it. */
  const pause = () => {
    if (latest.current.mode !== 'demo' || latest.current.frozen) return;
    clear();
    spend();
    setFrozen(true);
  };
  const resume = () => {
    if (latest.current.mode !== 'demo' || !latest.current.frozen || !latest.current.live) return;
    setFrozen(false);
    run();
  };
  /** A new speed applies at once and keeps the frame on show; the demo still plays the same number of reps. */
  const changeTempo = () => {
    const next = nextTempo(clock.current.tempo);
    const running = clock.current.since !== null;
    spend();
    clock.current.tempo = next;
    if (running) run();
    setTempo(next);
  };

  // Arrival: mount or a new movement. The demo never resumes by itself after it is interrupted.
  useEffect(() => {
    stop();
    setStep(null);
    playDemo();
    return clear;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [arrivalKey]);

  // Covered, off screen or reduced: a running demo or reaction ends at once, with the still pose as the final state.
  useEffect(() => {
    if (live && !reduceMotion) return;
    stop();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [live, reduceMotion]);

  // Confirm or a cover-initiating action yields the figure to the lifter.
  const seenYield = useRef(yieldSeq);
  useEffect(() => {
    if (seenYield.current === yieldSeq) return;
    seenYield.current = yieldSeq;
    if (latest.current.mode === 'demo') stop();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [yieldSeq]);

  // First acknowledged set: one celebration, only from a still pose that stands on both feet (or the unmatched standing
  // figure). A push-up plank, a hinged row, a split stance, a lying press or a wall lean cannot rise into the arms-up
  // finish without a jump.
  const seenReaction = useRef(reactionSeq);
  useEffect(() => {
    if (reactionSeq === null || Object.is(seenReaction.current, reactionSeq)) return;
    seenReaction.current = reactionSeq;
    const { movement: m, reduceMotion: reduced } = latest.current;
    if (reduced || (m !== null && !figureCanCelebrate(m))) return;
    hold('celebrate', CELEBRATE_HOLD_MS);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reactionSeq]);

  useEffect(() => clear, []);

  if (!movement) {
    return (
      <View style={s.wrap}>
        <PaperFigure movement="stand" state={mode === 'celebrate' ? 'celebrate' : 'still'} size={UNMATCHED_SIZE[size]} decorative testID={testID} />
        <View style={s.footer} testID={DEMO_CONTROL_IDS.footer}>
          <Txt role="meta" tone="secondary" style={s.caption}>{TC.demoNone}</Txt>
        </View>
      </View>
    );
  }

  const poses = figureKeyPoses(movement);
  const shown = step ?? poses.keyPose;
  const stepBy = (delta: number) => setStep(((shown + delta) % poses.count + poses.count) % poses.count);
  const playing = mode === 'demo' && !frozen;
  const onFigure = reduceMotion ? () => stepBy(1)
    : mode === 'still' ? playDemo
    : mode === 'demo' ? (frozen ? resume : pause)
    : undefined;

  return (
    <View style={s.wrap}>
      <Pressable testID={`${testID}-tap`} accessible={false} disabled={!onFigure} onPress={onFigure}>
        <PaperFigure movement={movement} state={mode} size={size} paused={!live} tempo={tempo} frozen={frozen}
          pose={reduceMotion ? step ?? undefined : undefined} label={TC.demoLabel(exerciseName)} testID={testID} />
      </Pressable>
      <View style={s.footer} testID={DEMO_CONTROL_IDS.footer}>
        {reduceMotion ? (
          <>
            <PlainAction label={DEMO_COPY.previous} accessibilityLabel={DEMO_COPY.previousA11y} captureId={DEMO_CONTROL_IDS.previous}
              lead="chevron-left" chevron={null} placement="centered" onPress={() => stepBy(-1)} />
            <Txt role="meta" tone="secondary" captureId={DEMO_CONTROL_IDS.step} accessibilityLiveRegion="polite">
              {DEMO_COPY.step(shown, poses.count)}
            </Txt>
            <PlainAction label={DEMO_COPY.next} accessibilityLabel={DEMO_COPY.nextA11y} captureId={DEMO_CONTROL_IDS.next}
              chevron="chevron-right" placement="centered" onPress={() => stepBy(1)} />
          </>
        ) : (
          <>
            {mode === 'demo' ? (
              <PlainAction key={playing ? 'pause' : 'resume'} label={playing ? DEMO_COPY.pause : DEMO_COPY.resume}
                captureId={playing ? DEMO_CONTROL_IDS.pause : DEMO_CONTROL_IDS.resume} chevron={null}
                placement="centered" onPress={playing ? pause : resume} />
            ) : (
              <PlainAction key="replay" label={TC.demoReplay} captureId={DEMO_CONTROL_IDS.replay} chevron={null}
                placement="centered" disabled={mode !== 'still'} onPress={playDemo} />
            )}
            <PlainAction label={DEMO_COPY.tempo(tempo)} accessibilityLabel={DEMO_COPY.tempoA11y(tempo, nextTempo(tempo))}
              captureId={DEMO_CONTROL_IDS.tempo} chevron={null} placement="centered" onPress={changeTempo} />
          </>
        )}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  wrap: { alignItems: 'center', gap: t.space.s8 },
  // One row of plain actions tall in every state (playing, paused, finished, Reduce Motion, no demo), so the page below
  // never moves when the controls change.
  footer: {
    flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center', columnGap: t.space.s16,
    minHeight: L.plainAction.minHeight,
  },
  caption: { textAlign: 'center' },
});
