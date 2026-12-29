import { useEffect, useRef, useState } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import { PaperFigure } from '../../features/shared/illustration';
import { PlannedGrip } from '../athlete/PlannedGrip';
import { moveFor } from '../athlete3d/moves';
import { BODY_CREDIT, FIGURE_FLOOR, FIGURE_METRE, type StageHandle } from '../athlete3d/stage';
import { Turntable, warmAthlete } from '../athlete3d/Turntable';
import { p, useSkin } from './kit';
import type { PaceMove } from './model';
import { useStill } from './motion';
import { pictureOf } from './Still';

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
  // Unknown until the live figure is drawn, or turns out not to be possible here.
  const [live, setLive] = useState<boolean>();
  const shown = !!body && !!live;
  const waits = !!body && live === undefined && playing && !still;
  const tell = useRef(onTurnable);
  tell.current = onTurnable;
  useEffect(() => { tell.current?.(shown); }, [shown]);
  return (
    <View style={{ width: size, height: size }}>
      {/* The picture holds the pose the live figure starts from, and goes in the same moment that one appears. */}
      <View style={[StyleSheet.absoluteFill, shown && s.gone]} pointerEvents="none" aria-hidden={shown}>
        {waits ? <Image source={pictureOf(body, 'start', move.kg <= 0)} style={{ width: size, height: size }} accessible={false} /> : (
          <PlannedGrip move={move}>
            <PaperFigure movement={move.movement} size={size} state={playing && !still && !shown ? 'demo' : 'still'} paused={paused} label={label} testID={testID} />
          </PlannedGrip>
        )}
      </View>
      {body && (
        <Turntable move={body} empty={move.kg <= 0} playing={playing && !paused && !still} calm={still} metre={size * FIGURE_METRE} lift={size * FIGURE_FLOOR}
          turnable label={label} handle={handle} rounds={rounds} onDone={onDone} onLive={setLive} />
      )}
    </View>
  );
}

/** The model's licence asks for this wherever the person shows, turnable or as a picture. */
export function FigureCredit() {
  const { theme } = useSkin();
  return <Text style={[s.credit, { color: theme.muted }]} maxFontSizeMultiplier={1.3}>{BODY_CREDIT}</Text>;
}

const s = StyleSheet.create({ gone: { opacity: 0 }, credit: { ...p.credit, fontFamily: p.theme.body } });
