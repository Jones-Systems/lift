// What a day held, as one small mark in the week: ticked off in the workout's own colour, a dumbbell still to come, a dab
// of honey for an exercise snack, a pencil dash for rest.
import { StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { doneOn, plannedOn, type State } from '../core/model';
import { Doodle } from './doodles';
import { Stamp } from './ink';
import { blot } from './paths';
import { areaPaint, c, paint, sp, type PaintName } from './tokens';

export type DayNote = Readonly<{ kind: 'done' | 'planned' | 'snack' | 'rest'; tone: PaintName; /** For the day's accessible name. */ said: string }>;
export function dayNote(state: State, day: number): DayNote {
  const entries = doneOn(state, day);
  const workout = entries.find((entry) => entry.kind === 'workout');
  const planned = day >= 0 ? plannedOn(state, day) : null;
  if (workout) return { kind: 'done', tone: areaPaint(workout.items[0].exerciseId), said: `${workout.title}, done` };
  if (planned) return { kind: 'planned', tone: areaPaint(planned.items[0]?.exerciseId ?? 'goblet-squat'), said: planned.title };
  return entries.length ? { kind: 'snack', tone: 'honey', said: 'an exercise snack' } : { kind: 'rest', tone: 'sky', said: 'a rest day' };
}

const TICK = 'M9.4 19.6C12.6 21.8 14.8 24.6 16.6 28.4C20.4 19.4 25.8 12.4 33.4 7.2C27 14.4 21.6 22.6 17.6 32.2C17 33.4 15.8 33.4 15.2 32.2C13.6 27.6 11.6 23.6 8.6 20.6C7.8 19.8 8.4 19 9.4 19.6Z';
export function DayMark({ note, strong = false, fresh = false, tilt = -6 }: { note: DayNote; /** The day being read. */ strong?: boolean; /** Thumps down, for a workout just saved. */ fresh?: boolean; tilt?: number }) {
  const { kind, tone } = note;
  return (
    <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={styles.mark}>
      {kind === 'done' ? (
        <Stamp on fresh={fresh} tilt={tilt} ring={paint[tone].mid}>
          <Svg width={32} height={32} viewBox="0 0 40 40">
            <Path d={blot(34, 32, 5, 0.12)} transform="translate(3 5)" fill={paint[tone].mid} fillOpacity={0.5} />
            <Path d={TICK} fill={paint[tone].deep} stroke={paint[tone].deep} strokeWidth={0.8} strokeLinejoin="round" />
          </Svg>
        </Stamp>
      ) : kind === 'planned' ? <Doodle name="dumbbell" size={28} weight={strong ? 0.86 : 0.7} color={strong ? c.ink : c.pencil} />
        : (
          <Svg width={28} height={28} viewBox="0 0 28 28">
            {kind === 'snack'
              ? <Path d={blot(13, 12, 7, 0.1, 11)} transform="translate(7.5 8.5)" fill={paint.honey.mid} stroke={paint.honey.deep} strokeWidth={1.2} />
              : <Path d="M8.6 14.7C11.4 13.7 15.6 14.9 19.6 13.8" fill="none" stroke={c.pencil} strokeWidth={1.8} strokeLinecap="round" />}
          </Svg>
        )}
    </View>
  );
}

const styles = StyleSheet.create({ mark: { minHeight: sp[36], alignItems: 'center', justifyContent: 'center' } });
