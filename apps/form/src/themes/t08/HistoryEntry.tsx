// What was written on a day. A workout is set down in one of three ways, so a month never reads as one even list: the best
// day with a drawing, a line of its own, or half a page beside its neighbour. It opens where it stands, with every set.
import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { dateOf, entryVolume, FEELING_LABEL, itemVolume, longDate, type HistoryEntry } from '../core/history';
import { EXERCISES, numberText, repsText, setText, type ExerciseId } from '../core/library';
import { useThemeText } from '../core/useFormApp';
import { EffortMark } from './EffortMark';
import { minutesText, weightText } from './HistoryWords';
import { dayPaint } from './HistoryMonth';
import { areaColor, areaPaint, blot, Blot, c, jitter, paint, PaperCard, Reveal, Sketch, sp, Stamp, Tap, Txt, Underline, useGrow } from './kit';
import { countWord } from './words';

/** `2 sets of 8 × 6 kg each`, or every set in turn when they differ. */
function setsText(id: ExerciseId, sets: HistoryEntry['items'][number]['sets']): string {
  const texts = sets.map((set) => setText(id, set));
  return texts.length > 1 && new Set(texts).size === 1 ? `${texts.length} sets of ${texts[0]}` : texts.join(', ');
}
export const topItem = (entry: HistoryEntry) => entry.items.reduce((top, item) => (itemVolume(item) > itemVolume(top) ? item : top), entry.items[0]);

export type Shape = 'best' | 'line' | 'half';
export function WorkoutEntry({ entry, shape, note, open, fresh, only, flip = false, onToggle }: {
  entry: HistoryEntry; shape: Shape; /** Why this day has the drawing. */ note?: string; open: boolean; /** Just saved: the ink is still wet. */ fresh: boolean;
  /** The movement being looked for, if any. */ only: ExerciseId | null; /** Puts the drawing on the left. */ flip?: boolean; onToggle: () => void;
}) {
  const { large } = useThemeText();
  const grow = useGrow(1.35);
  const date = dateOf(entry.day);
  const tone = dayPaint(entry);
  const found = only ? entry.items.find((item) => item.exerciseId === only) : undefined;
  const line = `${shape === 'half' ? `${entry.minutes} min` : minutesText(entry.minutes)}, ${weightText(entry)}`;
  const felt = entry.feeling ? FEELING_LABEL[entry.feeling] : null;
  const drawn = shape === 'best' && !large ? topItem(entry) : null;
  return (
    <Tap accessibilityLabel={`${longDate(entry.day)}. ${note ? `${note}. ` : ''}${entry.title}, ${minutesText(entry.minutes)}, ${weightText(entry)}${felt ? `. ${felt}` : ''}${fresh ? '. Just written' : ''}`}
      accessibilityHint={open ? 'Closes the entry' : 'Opens every set'} accessibilityState={{ expanded: open }} onPress={onToggle} style={[styles.entry, flip ? styles.flip : null]}>
      <View style={styles.words}>
        <View style={styles.when}>
          <Underline color={paint[tone].mid} width={open ? 6 : 4} seed={date.date} style={styles.date}><Txt role="hand" color={fresh ? c.brush : c.ink}>{date.date}</Txt></Underline>
          <Txt role="day" color={c.pencil}>{date.weekdayShort}</Txt>
          {note ? <Txt role="handSmall" color={c.pencil} style={styles.shrink}>{note.toLowerCase()}</Txt> : null}
          {fresh ? <Txt role="handSmall" color={paint.honey.deep}>Just written</Txt> : null}
        </View>
        {fresh
          ? <Underline double color={paint.honey.mid} width={3.4} seed={6} delay={260} style={styles.wet}><Txt role="lead" color={c.brush}>{entry.title}</Txt></Underline>
          : <Txt role="lead">{entry.title}</Txt>}
        <Txt role="small" color={c.inkSoft}>{line}</Txt>
        {found ? <Txt role="smallStrong" color={areaColor(found.exerciseId).deep}>{setsText(found.exerciseId, found.sets)}</Txt> : null}
        {entry.feeling && felt ? (
          <View style={styles.felt}>
            <Stamp on fresh={fresh} tilt={0} ring={paint.sage.mid} delay={220}><EffortMark feeling={entry.feeling} size={(shape === 'half' ? 30 : 36) * grow} fresh={fresh} /></Stamp>
            <Txt role="small" color={c.inkSoft}>{felt.toLowerCase()}</Txt>
          </View>
        ) : null}
      </View>
      {drawn ? (
        <View style={styles.drawing}>
          <Blot w={148} h={112} tone={areaPaint(drawn.exerciseId)} seed={date.date} strength={0.7} style={styles.wash} />
          <Sketch exerciseId={drawn.exerciseId} size={132} maxHeight={132} playing={open} />
        </View>
      ) : shape === 'half' ? null : <Strokes entry={entry} only={only} />}
    </Tap>
  );
}

const TALLEST = 46;
const APART = 12;
/** The workout at a glance: one stroke of paint per movement, taller where more was lifted. */
function Strokes({ entry, only }: { entry: HistoryEntry; only: ExerciseId | null }) {
  const strokes = useMemo(() => {
    const most = Math.max(1, ...entry.items.map(itemVolume));
    return entry.items.map((item, i) => {
      const tall = 7 + (itemVolume(item) / most) * (TALLEST - 14);
      const x = 6 + i * APART;
      return { id: item.exerciseId, d: `M${x + jitter(i, 1)} ${TALLEST - 5}Q${x + jitter(i, 2) * 1.6} ${TALLEST - 5 - tall / 2} ${x + 1} ${TALLEST - 5 - tall}` };
    });
  }, [entry]);
  return (
    <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={styles.strokes}>
      <Svg width={strokes.length * APART + 2} height={TALLEST}>
        {strokes.map((one, i) => <Path key={i} d={one.d} fill="none" stroke={areaColor(one.id).mid} strokeWidth={8} strokeLinecap="round" strokeOpacity={only && only !== one.id ? 0.3 : 0.9} />)}
      </Svg>
    </View>
  );
}

export function Opened({ entry, titled }: { entry: HistoryEntry; /** Says which day it is, when the day itself is not right above. */ titled: boolean }) {
  const { large } = useThemeText();
  return (
    <Reveal key={entry.id} tilt={-2.4} rise={-18}>
      <PaperCard seed={entry.minutes} tilt={0.4} tape="right" style={styles.card}>
        {titled ? (
          <View>
            <Txt role="handSmall" color={c.pencil}>{longDate(entry.day)}</Txt>
            <Txt role="lead">{entry.title}</Txt>
            <Txt role="small" color={c.inkSoft}>{minutesText(entry.minutes)}, {weightText(entry)}</Txt>
            {entry.feeling ? <View style={styles.felt}><EffortMark feeling={entry.feeling} size={36} /><Txt role="small" color={c.inkSoft}>{FEELING_LABEL[entry.feeling].toLowerCase()}</Txt></View> : null}
          </View>
        ) : null}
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
      </PaperCard>
    </Reveal>
  );
}

const HoneyDab = ({ seed }: { seed: number }) => <Svg width={13} height={13} viewBox="-1 -1 14 14"><Path d={blot(12, 12, seed, 0.1, 9)} fill={paint.honey.mid} stroke={paint.honey.deep} strokeWidth={1} strokeOpacity={0.7} /></Svg>;

/** A week's exercise snacks on one pencilled line that opens. A single one is simply written out. */
export function SnackLines({ entries, unfolded }: { entries: readonly HistoryEntry[]; /** When snacks are what was asked for. */ unfolded: boolean }) {
  const [open, setOpen] = useState(false);
  const minutes = entries.reduce((sum, entry) => sum + entry.minutes, 0);
  if (unfolded || entries.length === 1) return <View style={styles.folded}>{entries.map((entry) => <Snack key={entry.id} entry={entry} />)}</View>;
  return (
    <View>
      <Tap accessibilityLabel={`${countWord(entries.length, true)} exercise snacks, ${minutesText(minutes)}`} accessibilityHint={open ? 'Folds them away' : 'Opens each one'} accessibilityState={{ expanded: open }} onPress={() => setOpen(!open)} style={styles.snack}>
        <HoneyDab seed={entries.length} />
        <Txt role="small" color={c.pencil} style={styles.shrink}>{countWord(entries.length, true)} exercise snacks, {minutesText(minutes)}</Txt>
        <Svg width={12} height={10} viewBox="0 0 12 10"><Path d={open ? 'M1.5 7.6C3.4 5.8 4.8 4 6 2C7.4 4 8.8 5.8 10.6 7.4' : 'M1.5 2.4C3.4 4.2 4.8 6 6 8C7.4 6 8.8 4.2 10.6 2.6'} fill="none" stroke={c.pencil} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" /></Svg>
      </Tap>
      {open ? <Reveal rise={-8} style={styles.inside}>{entries.map((entry) => <Snack key={entry.id} entry={entry} />)}</Reveal> : null}
    </View>
  );
}

function Snack({ entry }: { entry: HistoryEntry }) {
  const date = dateOf(entry.day);
  const item = entry.items[0];
  const reps = item?.sets[0] ? `${repsText(item.exerciseId, item.sets[0].reps)}, ` : '';
  return (
    <View accessible accessibilityLabel={`${longDate(entry.day)}. ${entry.title}, an exercise snack. ${reps}${minutesText(entry.minutes)}`} style={styles.snack}>
      <HoneyDab seed={(-entry.day % 7) + 2} />
      <Txt role="small" color={c.pencil} style={styles.shrink}><Txt role="day" color={c.pencil}>{date.weekdayShort} {date.date}</Txt>  {entry.title}, {reps}{entry.minutes} min</Txt>
    </View>
  );
}

const styles = StyleSheet.create({
  entry: { flexDirection: 'row', alignItems: 'center', gap: sp[14], paddingVertical: sp[6] },
  flip: { flexDirection: 'row-reverse' },
  words: { flex: 1 },
  shrink: { flexShrink: 1 },
  when: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', columnGap: sp[8], marginBottom: sp[6] },
  date: { minWidth: sp[24], alignItems: 'center' },
  wet: { marginBottom: sp[10] },
  felt: { flexDirection: 'row', alignItems: 'center', gap: sp[6], marginTop: sp[2] },
  drawing: { alignItems: 'center', justifyContent: 'flex-end', minHeight: sp[120] },
  wash: { position: 'absolute' },
  strokes: { marginRight: sp[8] },
  card: { gap: sp[18], paddingHorizontal: sp[14], paddingTop: sp[20], paddingBottom: sp[16], marginVertical: sp[8] },
  item: { flexDirection: 'row', alignItems: 'center', gap: sp[12] },
  slips: { flexDirection: 'row', flexWrap: 'wrap', gap: sp[8], marginTop: sp[8] },
  slip: { paddingHorizontal: sp[10], paddingVertical: sp[6] },
  folded: { marginTop: sp[4] },
  snack: { flexDirection: 'row', alignItems: 'center', gap: sp[8], minHeight: sp[32] },
  inside: { paddingLeft: sp[20] },
});
