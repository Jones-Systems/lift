// Context-aware PaperFigure for the focused movement (D3 §4.5, I8). A matched movement plays its authored demo
// on arrival for three cycles, then holds still; "Replay demo" plays it again. An unmatched movement never gets
// a demo and is never labelled as one: it shows a standing figure and says so. Selectors come from
// features/shared/illustration only (never figure/exercises or figure/clip, FOUNDATION).
import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { AthleteGrip, workoutGrip } from '../../coreLab/athlete/grip';
import type { Theme } from '../../coreLab/contract';
import { Stage } from '../../coreLab/live/workout/Stage';
import { t } from '../shared/tokens';
import { figureCanCelebrate, figureCycleMs, figureDemoCycles, figureMovementFor, PaperFigure } from '../shared/illustration';
import { useReduceMotion } from '../shared/motionProvider';
import { PlainAction, Txt } from '../shared/ui';
import { TC } from './copy';

/** A demo plays this many authored cycles, then the figure holds its still pose (D-6), unless the clip sets its own count. */
export const DEMO_CYCLES = 3;
/** How long the first-set celebration is held before returning to the still pose. */
export const CELEBRATE_HOLD_MS = 1600;
/** An unmatched movement's standing figure, per requested size. */
const UNMATCHED_SIZE = { 200: 120, 120: 96 } as const;

type FigureMode = 'demo' | 'still' | 'celebrate';

export function MovementFigure({ exerciseId, exerciseName, loadKg, size, presented, offscreen, arrivalKey, yieldSeq, reactionSeq, theme, testID = 'a-workout-figure' }: {
  exerciseId: string;
  exerciseName: string;
  loadKg?: number;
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
  theme?: Theme;
  testID?: string;
}) {
  const reduceMotion = useReduceMotion();
  const movement = figureMovementFor({ exerciseId, name: exerciseName });
  const [mode, setMode] = useState<FigureMode>('still');
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const live = presented && !offscreen;
  // Effects below read the latest values through this ref, so none of them re-runs just because a flag changed.
  const latest = useRef({ movement, live, reduceMotion });
  latest.current = { movement, live, reduceMotion };

  const clear = () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
  };
  const hold = (next: FigureMode, ms: number) => {
    clear();
    setMode(next);
    timer.current = setTimeout(() => { timer.current = null; setMode('still'); }, ms);
  };
  const playDemo = () => {
    const { movement: m, live: isLive, reduceMotion: reduced } = latest.current;
    if (!m || !isLive || reduced) return;
    hold('demo', (figureDemoCycles(m) ?? DEMO_CYCLES) * figureCycleMs(m));
  };

  // Arrival: mount or a new movement. The demo never resumes by itself after it is interrupted.
  useEffect(() => {
    clear();
    setMode('still');
    playDemo();
    return clear;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [arrivalKey]);

  // Covered, off screen or reduced: a running demo or reaction ends at once, with the still pose as the final state.
  useEffect(() => {
    if (live && !reduceMotion) return;
    clear();
    setMode('still');
  }, [live, reduceMotion]);

  // Confirm or a cover-initiating action yields the figure to the lifter.
  const seenYield = useRef(yieldSeq);
  useEffect(() => {
    if (seenYield.current === yieldSeq) return;
    seenYield.current = yieldSeq;
    setMode((current) => {
      if (current !== 'demo') return current;
      clear();
      return 'still';
    });
  }, [yieldSeq]);

  // First acknowledged set: one celebration, only from a still pose that stands on both feet (or the unmatched standing
  // figure). A push-up plank, a hinged row, a split stance, a lying press or a wall lean cannot rise into the arms-up
  // finish without a jump.
  const seenReaction = useRef(reactionSeq);
  useEffect(() => {
    if (reactionSeq === null || Object.is(seenReaction.current, reactionSeq)) return;
    seenReaction.current = reactionSeq;
    const { movement: m, reduceMotion: reduced, live: visible } = latest.current;
    if (reduced || (theme && !visible) || (m !== null && !figureCanCelebrate(m))) return;
    hold('celebrate', CELEBRATE_HOLD_MS);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reactionSeq]);

  useEffect(() => clear, []);

  const canReplay = mode === 'still' && !reduceMotion;
  const width = !movement ? UNMATCHED_SIZE[size] : theme && size === 200 ? 168 : size;
  const figure = movement ? (
    <Pressable accessible={false} disabled={!canReplay} onPress={playDemo}>
      <PaperFigure movement={movement} state={mode} size={width} paused={!live} label={TC.demoLabel(exerciseName)} testID={testID} />
    </Pressable>
  ) : (
    <PaperFigure movement="stand" state={mode === 'celebrate' ? 'celebrate' : 'still'} size={width} decorative testID={testID} />
  );
  return (
    <View style={theme ? s.live : s.wrap}>
      {theme ? (
        <Stage theme={theme} size={width}>
          <AthleteGrip.Provider value={workoutGrip(movement, exerciseId, exerciseName, loadKg)}>
            {figure}
          </AthleteGrip.Provider>
        </Stage>
      ) : figure}
      {!movement ? (
        <Txt role="meta" tone="secondary" style={theme ? [s.caption, { color: theme.muted }] : s.caption}>{TC.demoNone}</Txt>
      ) : canReplay ? (
        <PlainAction label={TC.demoReplay} captureId="a-workout-demo-replay" chevron={null} placement="centered" onPress={playDemo}
          onDark={theme?.action} />
      ) : null}
    </View>
  );
}

const s = StyleSheet.create({
  wrap: { alignItems: 'center', gap: t.space.s8 },
  live: { alignSelf: 'stretch', alignItems: 'center' },
  caption: { textAlign: 'center' },
});
