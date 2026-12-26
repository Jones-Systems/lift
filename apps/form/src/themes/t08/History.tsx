// Turning back through the journal: a few months at a time, workouts in ink and exercise snacks in pencil between them.
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { dateOf, entryVolume, mondayOf, type HistoryEntry } from '../core/history';
import { EXERCISES, numberText, type ExerciseId } from '../core/library';
import { areaPaint, BrushButton, c, Page, paint, Reveal, sp, Txt, Underline, type ScreenProps } from './kit';
import { SnackLine, WorkoutLine } from './HistoryEntry';
import { hoursText, movementsIn, nameInText } from './ProgressMath';
import { Sentence } from './ProgressSentence';

type Kind = 'all' | 'workout' | 'snack';
type Month = { key: string; name: string; year: number; entries: HistoryEntry[] };
const AT_ONCE = 3;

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
  const [open, setOpen] = useState<string | null>(state.freshEntryId);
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
      {shown.map((month) => <MonthPage key={month.key} month={month} open={open} fresh={state.freshEntryId} only={only === 'any' ? null : only} onToggle={(id) => setOpen(open === id ? null : id)} />)}
      {shown.length < months.length
        ? <BrushButton variant="soft" tone="sky" icon="book" label={`Turn back to ${months[shown.length].name}`} accessibilityHint="Shows a few months more" onPress={() => setTurned(turned + AT_ONCE)} style={styles.more} />
        : <Txt role="handSmall" color={c.pencil} style={styles.start}>{found.length ? `Your first page: ${months[months.length - 1].name} ${months[months.length - 1].year}` : 'Nothing like that yet.'}</Txt>}
    </Page>
  );
}

function MonthPage({ month, open, fresh, only, onToggle }: { month: Month; open: string | null; fresh: string | null; only: ExerciseId | null; onToggle: (id: string) => void }) {
  const workouts = month.entries.filter((entry) => entry.kind === 'workout');
  const kg = workouts.reduce((sum, entry) => sum + entryVolume(entry), 0);
  const snacks = month.entries.length - workouts.length;
  const minutes = month.entries.reduce((sum, entry) => sum + entry.minutes, 0);
  const did = [workouts.length ? `${workouts.length} ${workouts.length === 1 ? 'workout' : 'workouts'}` : '', snacks ? `${snacks} ${snacks === 1 ? 'snack' : 'snacks'}` : ''].filter(Boolean).join(', ');
  const time = minutes < 60 ? `${minutes} min` : `${Math.floor(minutes / 60)} h ${minutes % 60} min`;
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
      {month.entries.map((entry, i) => {
        const newWeek = i > 0 && mondayOf(entry.day) !== mondayOf(month.entries[i - 1].day);
        return (
          <View key={entry.id} style={newWeek ? styles.newWeek : null}>
            {entry.kind === 'snack' ? <SnackLine entry={entry} /> : <WorkoutLine entry={entry} open={open === entry.id} fresh={fresh === entry.id} only={only} onToggle={() => onToggle(entry.id)} />}
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  page: { gap: sp[4] },
  head: { flexDirection: 'row', alignItems: 'center' },
  back: { marginLeft: -sp[12] },
  month: { marginTop: sp[12] },
  monthHead: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: sp[16], rowGap: sp[8], marginBottom: sp[12] },
  sum: { flexShrink: 1 },
  newWeek: { marginTop: sp[14] },
  more: { alignSelf: 'flex-start', marginTop: sp[20] },
  start: { marginTop: sp[24] },
});
