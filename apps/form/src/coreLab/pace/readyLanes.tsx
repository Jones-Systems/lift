import { useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Svg from 'react-native-svg';
import { Icon } from '../../features/shared/icons';
import { PaperFigure } from '../../features/shared/illustration';
import { PlannedGrip } from '../athlete/PlannedGrip';
import type { Move, Profile } from '../contract';
import { laneFor, p, Txt, useLarge } from './kit';
import { moveWords, plural, setWords, weightWord, type PaceMove } from './model';
import { Lane, Stride, Tap } from './motion';
import { r } from './ready.tokens';

/** Figures that lie down fill only the lower part of their square. */
export const lying = (move: Pick<Move, 'movement'>) => ['deadbug', 'bridge', 'press', 'push', 'plank'].includes(move.movement);

/** An exercise as the athlete in a round of its own colour. */
export function MoveDisc({ move, size, on, demo }: { move: PaceMove; size: number; on?: boolean; demo?: boolean }) {
  const tone = laneFor(move);
  return (
    <View style={[s.disc, { width: size, height: size, borderRadius: size, backgroundColor: on ? tone.fill : tone.bed }]}>
      <PlannedGrip move={move}>
        <PaperFigure decorative movement={move.movement} size={size * 0.94} state={demo ? 'demo' : 'still'} style={lying(move) ? { marginTop: -size * 0.24 } : undefined} />
      </PlannedGrip>
    </View>
  );
}

/** One exercise on the lane: its picture, its name and how many sets. */
function Stop({ move, size, on, done, started, unit, choose }: {
  move: PaceMove; size: number; on: boolean; done: number; started: boolean; unit: Profile['unit']; choose(): void;
}) {
  const sets = move.targets.length;
  const all = done >= sets;
  return (
    <Tap role="radio" state={{ checked: on }} feel="selection" give={0.97} onPress={choose} testID={`ready-stop-${move.id}`} style={s.stop}
      label={`${move.name}, ${moveWords(move, unit)}${done ? `, ${plural(done, 'set')} done` : ''}`}>
      <View style={[s.ring, on && s.chosen]}>
        <MoveDisc move={move} size={size} on={on} />
        {all && <View style={s.tick}><Icon name="check" size={p.size.iconS} color={p.theme.onAction} /></View>}
      </View>
      <View>
        <Txt role="strong" center>{move.name}</Txt>
        <Txt role="small" color={p.theme.muted} center>{all ? 'Done' : started && done ? `${done} of ${plural(sets, 'set')}` : plural(sets, 'set')}</Txt>
      </View>
    </Tap>
  );
}

/** The stop that is open: how the exercise goes, what to think about, and every set. */
function Open({ move, unit, done }: { move: PaceMove; unit: Profile['unit']; done: number }) {
  const large = useLarge();
  return (
    <View accessibilityLiveRegion="polite" aria-live="polite" style={s.open}>
      <Stride key={move.id} from="right" far={18}>
        <View style={[s.about, large && s.stacked]}>
          <MoveDisc move={move} size={r.lane.stage} demo />
          <View style={large ? undefined : s.words}>
            <Txt role="title">{move.name}</Txt>
            <Txt>{move.cue}</Txt>
          </View>
        </View>
      </Stride>
      <View style={s.sets}>
        {move.targets.map((set, i) => (
          <View key={i} accessible accessibilityLabel={`Set ${i + 1}, ${setWords(set, unit)}${i < done ? ', done' : ''}`} style={[s.set, i < done && { backgroundColor: laneFor(move).fill }]}>
            <Txt role="strong" center>{plural(set.reps, 'rep')}</Txt>
            <Txt role="small" center>{weightWord(set.kg, unit)}</Txt>
          </View>
        ))}
      </View>
    </View>
  );
}

/**
 * The workout as one plain lane with a stop for each exercise. A longer workout runs off the page and comes back on
 * the next line, like reading. Choosing a stop shows it moving, with its cue and every set.
 */
export function ExerciseLane({ moves, unit, started = false, done }: { moves: readonly PaceMove[]; unit: Profile['unit']; started?: boolean; done(id: string): number }) {
  const large = useLarge();
  const { width: screen } = useWindowDimensions();
  const [width, setWidth] = useState(Math.min(screen, 440) - p.space.l * 2);
  const left = moves.findIndex(move => done(move.id) < move.targets.length);
  const next = left < 0 ? moves.length : left;
  // Larger words fill the page with the list itself, so nothing is open until someone chooses it.
  const [chosen, choose] = useState(large ? undefined : moves[started ? Math.min(next, moves.length - 1) : 0]?.id);
  const across = Math.min(moves.length, large ? 2 : moves.length === 4 ? 4 : 3);
  const column = width / Math.max(1, across);
  const size = Math.min(large ? r.lane.disc : across > 3 ? r.lane.small : r.lane.disc, column - p.space.s);
  const middle = size / 2 + r.lane.ring;
  const long = width + p.space.l * 2;
  const rows = Array.from({ length: Math.ceil(moves.length / Math.max(1, across)) }, (_, i) => moves.slice(i * across, (i + 1) * across));
  const open = moves.find(move => move.id === chosen) ?? (large ? undefined : moves[0]);
  const detail = open && <Open move={open} unit={unit} done={done(open.id)} />;
  return (
    <View style={s.lane}>
      <View accessibilityRole="radiogroup" accessibilityLabel="Exercises" style={s.rows} onLayout={event => setWidth(event.nativeEvent.layout.width)}>
        {rows.map((row, line) => {
          // Filled up to the exercise that is next.
          const reached = next - line * across;
          const share = !started || reached < 0 ? 0 : reached >= row.length ? 1 : (p.space.l + column * (reached + 0.5)) / long;
          return (
            <View key={line} style={s.rows}>
              <View style={s.row}>
                <View pointerEvents="none" style={[s.track, { top: middle - r.lane.width / 2 }]}>
                  <Svg width={long} height={r.lane.width}>
                    <Lane d={`M0 ${r.lane.width / 2}H${long}`} length={long} width={r.lane.width} color={started ? r.color.done : r.color.lane} bed={started ? r.color.lane : undefined}
                      share={started ? share : 1} delay={line * r.lane.duration / 3} duration={r.lane.duration} cap="butt" />
                  </Svg>
                </View>
                {row.map(move => (
                  <View key={move.id} style={{ width: column }}>
                    <Stop move={move} size={size} on={move === open} started={started} done={done(move.id)} unit={unit} choose={() => choose(move.id)} />
                  </View>
                ))}
              </View>
              {/* Beside larger words it opens under its own row, where the finger is. */}
              {large && open && row.includes(open) && detail}
            </View>
          );
        })}
      </View>
      {!large && detail}
    </View>
  );
}

const s = StyleSheet.create({
  lane: { gap: p.space.ml },
  rows: { gap: p.space.m },
  row: { flexDirection: 'row' },
  track: { position: 'absolute', left: -p.space.l },
  stop: { alignItems: 'center', gap: p.space.xs, paddingHorizontal: p.space.xxs },
  ring: { borderRadius: p.radius.pill, borderWidth: r.lane.ring, borderColor: p.theme.paper },
  chosen: { borderColor: p.theme.action },
  disc: { overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  tick: {
    position: 'absolute', right: -p.space.xs, bottom: -p.space.xs, width: r.lane.tick, height: r.lane.tick, borderRadius: r.lane.tick, backgroundColor: p.theme.action,
    alignItems: 'center', justifyContent: 'center',
  },
  open: { gap: p.space.m },
  about: { flexDirection: 'row', alignItems: 'center', gap: p.space.ml },
  stacked: { flexDirection: 'column', alignItems: 'flex-start' },
  words: { flex: 1, gap: p.space.xs },
  sets: { flexDirection: 'row', flexWrap: 'wrap', gap: p.space.s },
  set: {
    minWidth: r.lane.set, flexGrow: 1, borderRadius: p.radius.l, paddingHorizontal: p.space.sm, paddingVertical: p.space.s, backgroundColor: r.color.chip,
    alignItems: 'center', justifyContent: 'center',
  },
});
