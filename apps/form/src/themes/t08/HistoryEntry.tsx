// One day's line in the journal: the date by hand in the margin, what was done, and the weather it was done in. A workout
// opens where it stands, with every set on its own slip; an exercise snack is only a pencilled note between the lines.
import { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { dateOf, entryVolume, FEELING_LABEL, itemVolume, longDate, type Feeling, type HistoryEntry } from '../core/history';
import { EXERCISES, numberText, repsText, setText, type ExerciseId } from '../core/library';
import { useThemeText } from '../core/useFormApp';
import { areaColor, areaPaint, blot, c, Doodle, jitter, paint, PaperCard, Reveal, Sketch, smooth, sp, Stamp, Tap, Txt, Underline, useGrow, type DoodleName, type PaintName } from './kit';

const WEATHER: Readonly<Record<Feeling, { icon: DoodleName; tint: PaintName }>> = { light: { icon: 'cloud', tint: 'sky' }, good: { icon: 'sun', tint: 'honey' }, tough: { icon: 'rain', tint: 'sky' } };
/** `2 sets of 8 × 6 kg each`, or every set in turn when they differ. */
function setsText(id: ExerciseId, sets: HistoryEntry['items'][number]['sets']): string {
  const texts = sets.map((set) => setText(id, set));
  return texts.length > 1 && new Set(texts).size === 1 ? `${texts.length} sets of ${texts[0]}` : texts.join(', ');
}
const minutesText = (minutes: number) => `${minutes} ${minutes === 1 ? 'minute' : 'minutes'}`;

export function WorkoutLine({ entry, open, fresh, only, onToggle }: {
  entry: HistoryEntry; open: boolean; /** Just saved: the ink is still wet. */ fresh: boolean; /** The movement being looked for, if any. */ only: ExerciseId | null; onToggle: () => void;
}) {
  const date = dateOf(entry.day);
  const grow = useGrow(1.35);
  const kg = entryVolume(entry);
  const weather = entry.feeling ? WEATHER[entry.feeling] : null;
  const line = `${minutesText(entry.minutes)}${kg ? `, ${numberText(kg)} kg` : ', bodyweight'}`;
  const found = only ? entry.items.find((item) => item.exerciseId === only) : undefined;
  return (
    <View>
      <Tap accessibilityLabel={`${longDate(entry.day)}. ${entry.title}, ${line}${entry.feeling ? `. ${FEELING_LABEL[entry.feeling]}` : ''}${fresh ? '. Just written' : ''}`} accessibilityHint={open ? 'Closes the entry' : 'Opens every set'} accessibilityState={{ expanded: open }} onPress={onToggle} style={styles.line}>
        <View style={{ width: sp[48] * grow }}>
          <Txt role="tab" color={c.pencil} align="center">{date.weekdayShort}</Txt>
          <Txt role="hand" color={fresh ? c.brush : c.ink} align="center">{date.date}</Txt>
        </View>
        <View style={styles.words}>
          {fresh
            ? <Underline double color={paint.honey.mid} width={3.4} seed={6} delay={260}><Txt role="lead" color={c.brush}>{entry.title}</Txt></Underline>
            : <Txt role="lead">{entry.title}</Txt>}
          <View style={[styles.facts, fresh ? styles.factsFresh : null]}>
            <Txt role="small" color={c.inkSoft}>{line}</Txt>
            <Strokes entry={entry} only={only} />
          </View>
          {found ? <Txt role="smallStrong" color={areaColor(found.exerciseId).deep}>{setsText(found.exerciseId, found.sets)}</Txt> : null}
          {fresh ? <Txt role="handSmall" color={paint.honey.deep}>Just written</Txt> : null}
        </View>
        {weather ? <Stamp on fresh={fresh} tilt={0} ring={paint.honey.mid} delay={220} style={styles.weather}><Doodle name={weather.icon} size={(fresh ? 40 : 30) * grow} weight={0.85} tint={weather.tint} /></Stamp> : null}
      </Tap>
      {open ? <Opened entry={entry} /> : null}
    </View>
  );
}

const TALLEST = 17;
/** The workout at a glance: one short stroke of paint per movement, taller where more was lifted. */
function Strokes({ entry, only }: { entry: HistoryEntry; only: ExerciseId | null }) {
  const strokes = useMemo(() => {
    const most = Math.max(1, ...entry.items.map(itemVolume));
    return entry.items.map((item, i) => {
      const tall = 5 + (itemVolume(item) / most) * (TALLEST - 6);
      const x = 3.5 + i * 7.5;
      return { id: item.exerciseId, d: smooth([[x + jitter(i, 1) * 0.6, TALLEST], [x + jitter(i, 2) * 0.7, TALLEST - tall / 2], [x + 0.6, TALLEST - tall]]) };
    });
  }, [entry]);
  return (
    <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Svg width={strokes.length * 7.5 + 2} height={TALLEST + 3}>
        {strokes.map((one, i) => <Path key={i} d={one.d} fill="none" stroke={areaColor(one.id).mid} strokeWidth={5} strokeLinecap="round" strokeOpacity={only && only !== one.id ? 0.3 : 1} />)}
      </Svg>
    </View>
  );
}

function Opened({ entry }: { entry: HistoryEntry }) {
  const { large } = useThemeText();
  return (
    <Reveal tilt={-2.4} rise={-18}>
      <PaperCard seed={entry.minutes} tilt={0.4} tape="right" style={styles.card}>
        {entry.items.map((item, i) => {
          const exercise = EXERCISES[item.exerciseId];
          const kg = itemVolume(item);
          return (
            <View key={`${item.exerciseId}-${i}`}>
              <View style={styles.item}>
                {large ? null : <Sketch exerciseId={item.exerciseId} size={60} square playing={i === 0} />}
                <View style={styles.words}>
                  <Txt role="bodyStrong">{exercise.name}</Txt>
                  <Txt role="small" color={c.inkSoft}>{kg ? `${numberText(kg)} kg in all${exercise.each ? ', a weight in each hand' : ''}` : 'Bodyweight'}</Txt>
                </View>
              </View>
              <View style={styles.slips}>
                {item.sets.map((set, n) => (
                  <Reveal key={n} index={i + n} rise={-8} tilt={-5}>
                    <PaperCard flat seed={i * 4 + n + 2} tilt={n % 2 ? 1.2 : -1} tone={areaPaint(item.exerciseId)} style={styles.slip}>
                      <Txt role="smallStrong" accessibilityLabel={`Set ${n + 1}: ${setText(item.exerciseId, set)}`}>{set.kg ? `${set.reps} × ${numberText(set.kg)} kg` : repsText(item.exerciseId, set.reps)}</Txt>
                    </PaperCard>
                  </Reveal>
                ))}
              </View>
            </View>
          );
        })}
        {entry.feeling ? <View style={styles.felt}><Doodle name={WEATHER[entry.feeling].icon} size={28} weight={0.85} tint={WEATHER[entry.feeling].tint} /><Txt role="handSmall">{FEELING_LABEL[entry.feeling]}</Txt></View> : null}
      </PaperCard>
    </Reveal>
  );
}

/** Exercise snacks: small, pencilled, and never in the way of the workouts. */
export function SnackLine({ entry }: { entry: HistoryEntry }) {
  const date = dateOf(entry.day);
  const grow = useGrow(1.35);
  const item = entry.items[0];
  const reps = item?.sets[0] ? `${repsText(item.exerciseId, item.sets[0].reps)}, ` : '';
  return (
    <View accessible accessibilityLabel={`${longDate(entry.day)}. ${entry.title}, an exercise snack. ${reps}${minutesText(entry.minutes)}`} style={styles.snack}>
      <Txt role="handSmall" color={c.pencil} align="center" style={{ width: sp[48] * grow }}>{date.date}</Txt>
      <Svg width={12} height={12} viewBox="-1 -1 14 14"><Path d={blot(12, 12, (-entry.day % 7) + 2, 0.1, 9)} fill={paint.honey.mid} stroke={paint.honey.deep} strokeWidth={1} strokeOpacity={0.7} /></Svg>
      <Txt role="small" color={c.pencil} style={styles.words}>{entry.title}, {reps}{entry.minutes} min</Txt>
    </View>
  );
}

const styles = StyleSheet.create({
  line: { flexDirection: 'row', alignItems: 'center', gap: sp[10], paddingVertical: sp[6] },
  words: { flex: 1 },
  facts: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: sp[10] },
  factsFresh: { marginTop: sp[10] },
  weather: { marginRight: sp[4] },
  card: { gap: sp[18], paddingHorizontal: sp[14], paddingTop: sp[20], paddingBottom: sp[16], marginVertical: sp[8] },
  item: { flexDirection: 'row', alignItems: 'center', gap: sp[12] },
  slips: { flexDirection: 'row', flexWrap: 'wrap', gap: sp[8], marginTop: sp[8] },
  slip: { paddingHorizontal: sp[10], paddingVertical: sp[6] },
  felt: { flexDirection: 'row', alignItems: 'center', gap: sp[8] },
  snack: { flexDirection: 'row', alignItems: 'center', gap: sp[10], minHeight: sp[32] },
});
