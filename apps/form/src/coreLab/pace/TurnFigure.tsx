import { useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { PaperFigure } from '../../features/shared/illustration';
import { PlannedGrip } from '../athlete/PlannedGrip';
import { moveFor } from '../athlete3d/moves';
import { BODY_CREDIT, FIGURE_FLOOR, FIGURE_METRE, type StageHandle } from '../athlete3d/stage';
import { athleteLoaded, Turntable, useAthleteLoaded, warmAthlete } from '../athlete3d/Turntable';
import { p, useSkin } from './kit';
import type { PaceMove } from './model';
import { run, useStill } from './motion';

/** Which body can show this exercise from every side, or null when only a picture shows it. */
export const turnsFor = (move: Pick<PaceMove, 'movement' | 'id' | 'kg'>) => moveFor(move.movement, move.id === 'goblet' && move.kg > 0);
/** Gets the athlete ready before a workout opens. */
export const warm = (moves: readonly PaceMove[]) => warmAthlete(moves.flatMap(move => turnsFor(move) ?? []));

/**
 * A person doing one exercise. A finger turns them to see it from any side, and `turn` does the same from a button.
 * A picture stands in the same place first, and stays where 3D can't be drawn or doesn't know the exercise.
 */
export function TurnFigure({ move, size, playing, paused, label, testID, handle, onTurnable, rounds = 0, onDone }: {
  move: PaceMove; size: number; playing: boolean; paused?: boolean; label: string; testID?: string;
  handle?: { current: StageHandle | null }; onTurnable?(can: boolean): void;
  /** Stop after this many repeats. 0 goes on. */ rounds?: number; onDone?(): void;
}) {
  const still = useStill();
  const body = turnsFor(move);
  const [live, setLive] = useState(false);
  const shown = !!body && live;
  const flat = useSharedValue(body && athleteLoaded() ? 0 : 1);
  useEffect(() => { flat.value = withTiming(shown ? 0 : 1, run(still ? 0 : 220)); }, [flat, shown, still]);
  const tell = useRef(onTurnable);
  tell.current = onTurnable;
  useEffect(() => { tell.current?.(shown); }, [shown]);
  const fade = useAnimatedStyle(() => ({ opacity: flat.value }));
  return (
    <View style={{ width: size, height: size }}>
      <Animated.View style={[StyleSheet.absoluteFill, fade]} pointerEvents="none" aria-hidden={shown}>
          <PlannedGrip move={move}>
            <PaperFigure movement={move.movement} size={size} state={playing && !still && !shown ? 'demo' : 'still'} paused={paused} label={label} testID={testID} />
          </PlannedGrip>
      </Animated.View>
      {body && (
        <Turntable move={body} empty={move.kg <= 0} playing={playing && !paused && !still} calm={still} metre={size * FIGURE_METRE} lift={size * FIGURE_FLOOR}
          turnable label={label} handle={handle} rounds={rounds} onDone={onDone} onLive={setLive} />
      )}
    </View>
  );
}

/** The model's licence asks for this wherever the turnable athlete shows. It takes no room where there is none. */
export function FigureCredit() {
  const { theme } = useSkin();
  if (!useAthleteLoaded()) return null;
  return <Text style={[s.credit, { color: theme.muted }]} maxFontSizeMultiplier={1.3}>{BODY_CREDIT}</Text>;
}

const s = StyleSheet.create({ credit: { ...p.credit, fontFamily: p.theme.body } });
