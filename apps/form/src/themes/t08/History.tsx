// Turning back through the journal, a few months at a time. Each month opens with its days painted along one line; its best day
// has a drawing, the others share the page, and a week of exercise snacks folds into one pencilled line.
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useThemeText } from '../core/useFormApp';
import { dateOf, entryVolume, mondayOf, type HistoryEntry } from '../core/history';
import { EXERCISES, numberText, type ExerciseId } from '../core/library';
import { areaPaint, BrushButton, c, Page, paint, Reveal, sp, Txt, Underline, type ScreenProps } from './kit';
import { Opened, SnackLines, WorkoutEntry, type Shape } from './HistoryEntry';
import { PaintedMonth } from './HistoryMonth';
import { hoursText, movementsIn, nameInText } from './ProgressMath';
import { Sentence } from './ProgressSentence';

type Kind = 'all' | 'workout' | 'snack';
type Month = { key: string; name: string; year: number; entries: HistoryEntry[] };
/** An entry opens under the painted month when its day was pressed there, and in its own place otherwise. */
type Open = { id: string; from: 'month' | 'page' } | null;
const AT_ONCE = 3;
/** Fewer workouts than this and calling one the best says nothing. */
const ENOUGH = 3;

function byMonth(entries: readonly HistoryEntry[]): Month[] {
  const months: Month[] = [];
  for (const entry of entries) {
    const { month, year } = dateOf(entry.day);
    const key = `${month}-${year}`;
    if (months[months.length - 1]?.key !== key) months.push({ key, name: month, year, entries: [] });
    months[months.length - 1].entries.push(entry);
  }
  return months;
}

export default function History({ app }: ScreenProps) {
  const { state, act } = app;
  const [open, setOpen] = useState<Open>(state.freshEntryId ? { id: state.freshEntryId, from: 'page' } : null);
  const [kind, setKind] = useState<Kind>('all');
  const [only, setOnly] = useState<ExerciseId | 'any'>('any');
  const [turned, setTurned] = useState(AT_ONCE);
  const inKind = (next: Kind) => state.history.filter((entry) => next === 'all' || entry.kind === next);
  const ofKind = inKind(kind);
  const found = only === 'any' ? ofKind : ofKind.filter((entry) => entry.items.some((item) => item.exerciseId === only));
  const months = byMonth(found);
  const shown = months.slice(0, turned);
  const pickKind = (next: Kind) => {
    setKind(next);
    // A movement that is never in this kind of entry would leave the page empty.
    if (only !== 'any' && !movementsIn(inKind(next)).includes(only)) setOnly('any');
  };
  return (
    <Page name="history" style={styles.page}>
      <View style={styles.head}>
        <BrushButton variant="icon" icon="back" label="Back to progress" onPress={() => act({ type: 'view', launch: null })} style={styles.back} />
        <Txt role="title" heading>Looking back</Txt>
      </View>
      <Sentence tone="sky" parts={[
        { key: 'kind', title: 'What to look for', value: kind, onPick: (id) => pickKind(id as Kind), options: [{ id: 'all', label: 'Everything' }, { id: 'workout', label: 'Workouts' }, { id: 'snack', label: 'Exercise snacks' }] },
        'with',
        { key: 'movement', title: 'Which movement', value: only, onPick: (id) => setOnly(id as ExerciseId | 'any'), options: [{ id: 'any', label: 'Any movement', word: 'any movement' }, ...movementsIn(ofKind).map((id) => ({ id, label: EXERCISES[id].name, word: `the ${nameInText(id)}`, tone: areaPaint(id) }))] },
      ]} />
      {shown.map((month) => <MonthPage key={month.key} month={month} open={open} fresh={state.freshEntryId} only={only === 'any' ? null : only} snacksOnly={kind === 'snack'}
        onOpen={(id, from) => setOpen(open?.id === id && open.from === from ? null : { id, from })} />)}
      {shown.length < months.length
        ? <BrushButton variant="soft" tone="sky" icon="book" label={`Turn back to ${months[shown.length].name}`} accessibilityHint="Shows a few months more" onPress={() => setTurned(turned + AT_ONCE)} style={styles.more} />
        : <Txt role="handSmall" color={c.pencil} style={styles.start}>{found.length ? `Your first page: ${months[months.length - 1].name} ${months[months.length - 1].year}` : 'Nothing like that yet.'}</Txt>}
    </Page>
  );
}

type Week = { monday: number; workouts: HistoryEntry[]; snacks: HistoryEntry[] };
function byWeek(entries: readonly HistoryEntry[]): Week[] {
  const weeks: Week[] = [];
  for (const entry of entries) {
    const monday = mondayOf(entry.day);
    if (weeks[weeks.length - 1]?.monday !== monday) weeks.push({ monday, workouts: [], snacks: [] });
    weeks[weeks.length - 1][entry.kind === 'snack' ? 'snacks' : 'workouts'].push(entry);
  }
  return weeks;
}
/** Two plain days share a row; a day with a drawing, a fresh one or one left over has the row to itself. */
function rowsOf(workouts: readonly HistoryEntry[], alone: (entry: HistoryEntry) => boolean): HistoryEntry[][] {
  const rows: HistoryEntry[][] = [];
  for (const entry of workouts) {
    const last = rows[rows.length - 1];
    if (last?.length === 1 && !alone(entry) && !alone(last[0])) last.push(entry);
    else rows.push([entry]);
  }
  return rows;
}
const most = (entries: readonly HistoryEntry[], of: (entry: HistoryEntry) => number) => entries.reduce((top, entry) => (of(entry) > of(top) ? entry : top), entries[0]);

function MonthPage({ month, open, fresh, only, snacksOnly, onOpen }: {
  month: Month; open: Open; fresh: string | null; only: ExerciseId | null; snacksOnly: boolean; onOpen: (id: string, from: 'month' | 'page') => void;
}) {
  const { large } = useThemeText();
  const workouts = month.entries.filter((entry) => entry.kind === 'workout');
  const kg = workouts.reduce((sum, entry) => sum + entryVolume(entry), 0);
  const snacks = month.entries.length - workouts.length;
  const minutes = month.entries.reduce((sum, entry) => sum + entry.minutes, 0);
  const did = [workouts.length ? `${workouts.length} ${workouts.length === 1 ? 'workout' : 'workouts'}` : '', snacks ? `${snacks} exercise ${snacks === 1 ? 'snack' : 'snacks'}` : ''].filter(Boolean).join(', ');
  const time = minutes < 60 ? `${minutes} min` : `${Math.floor(minutes / 60)} h ${minutes % 60} min`;
  // The heaviest day one month and the longest the next, so the drawing is not always of the same workout.
  const heavy = dateOf(month.entries[0].day).monthIndex % 2 === 0;
  const best = !only && workouts.length >= ENOUGH ? most(workouts, heavy ? entryVolume : (entry) => entry.minutes) : null;
  const pressed = open?.from === 'month' ? month.entries.find((entry) => entry.id === open.id) : undefined;
  return (
    <View style={styles.month}>
      <Reveal tilt={-1.6}>
        <View style={styles.monthHead}>
          <Underline color={paint.sky.mid} width={4.5} seed={month.name.length}><Txt role="handBig" heading>{month.name}</Txt></Underline>
          <View accessible accessibilityLabel={`${did}. ${only ? '' : `${hoursText(minutes)}${kg ? `, ${numberText(kg)} kilograms` : ''}`}`} style={styles.sum}>
            <Txt role="smallStrong" color={c.inkSoft}>{did}</Txt>
            {/* With one movement picked, whole-workout totals would answer a different question. */}
            {only ? null : <Txt role="small" color={c.inkSoft}>{time}{kg ? `, ${numberText(kg)} kg` : ''}</Txt>}
          </View>
        </View>
      </Reveal>
      <PaintedMonth entries={month.entries} only={only} open={pressed?.id ?? null} onOpen={(id) => onOpen(id, 'month')} />
      {pressed ? <Opened entry={pressed} titled /> : null}
      {byWeek(month.entries).map((week) => (
        <View key={week.monday} style={styles.week}>
          {rowsOf(week.workouts, (entry) => large || entry === best || entry.id === fresh).map((row) => {
            const opened = open?.from === 'page' ? row.find((entry) => entry.id === open.id) : undefined;
            const shape: Shape = row.length > 1 ? 'half' : row[0] === best ? 'best' : 'line';
            return (
              <View key={row[0].id}>
                <View style={styles.row}>
                  {row.map((entry, i) => (
                    <View key={entry.id} style={[styles.share, i ? styles.lower : null]}>
                      <WorkoutEntry entry={entry} shape={shape} note={shape === 'best' ? (heavy ? 'Heaviest day' : 'Longest day') : undefined} flip={!heavy && shape === 'best'}
                        open={opened === entry} fresh={fresh === entry.id} only={only} onToggle={() => onOpen(entry.id, 'page')} />
                    </View>
                  ))}
                </View>
                {opened ? <Opened entry={opened} titled={row.length > 1} /> : null}
              </View>
            );
          })}
          {week.snacks.length ? <SnackLines entries={week.snacks} unfolded={snacksOnly} /> : null}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  page: { gap: sp[4] },
  head: { flexDirection: 'row', alignItems: 'center' },
  back: { marginLeft: -sp[12] },
  month: { marginTop: sp[14] },
  monthHead: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: sp[16], rowGap: sp[8], marginBottom: sp[14] },
  sum: { flexShrink: 1 },
  week: { marginTop: sp[14] },
  row: { flexDirection: 'row', gap: sp[12] },
  share: { flex: 1 },
  /** The second of a pair hangs a little lower, as if written later. */
  lower: { marginTop: sp[14] },
  more: { alignSelf: 'flex-start', marginTop: sp[20] },
  start: { marginTop: sp[24] },
});
