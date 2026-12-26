// History: everything done, newest first, easy to run an eye down. Each workout is a ribbon of its movements' colours, each
// snack one round mark. The heading floods with a movement's hue when the list is narrowed to it.
import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { dateOf, entryVolume, liftedExercises, metricText, type HistoryEntry } from '../core/history';
import { EXERCISES, type ExerciseId } from '../core/library';
import type { FormApp } from '../core/useFormApp';
import { Bounce, Flood, Page, Pill, Round, Swing, Txt, useCalm, useShell, useShellLook } from './kit';
import { Entry, volumeOf } from './HistoryEntry';
import { Filters } from './ProgressFilters';
import type { Pick } from './ProgressMath';
import { Switch } from './ProgressSwitch';
import { c, hue, hueOf, sp } from './tokens';

type Kind = 'all' | 'workout' | 'snack';
const KINDS = [{ key: 'all', name: 'All' }, { key: 'workout', name: 'Workouts' }, { key: 'snack', name: 'Snacks' }] as const;
/** Months shown at first, and how many more each tap brings, so the list stays light. */
const MONTHS = 2;

export function History({ app }: { app: FormApp }) {
  const { history, freshEntryId } = app.state;
  const { top } = useShell();
  const calm = useCalm();
  const [kind, setKind] = useState<Kind>('all');
  const [move, setMove] = useState<ExerciseId | null>(null);
  const [months, setMonths] = useState(MONTHS);
  const [open, setOpen] = useState<string | null>(freshEntryId);
  const [field, setField] = useState<number>(sp[160]);
  const ground = move ? hueOf(move) : { base: c.ink, on: c.white };
  useShellLook({ status: ground.on, blob: move ? hueOf(move) : hue.tangerine });

  const moves = useMemo(() => [...new Set([...liftedExercises(history), ...history.flatMap((entry) => entry.items.map((item) => item.exerciseId))])], [history]);
  const groups = useMemo(() => {
    const list: { key: string; month: string; monthIndex: number; year: number; entries: HistoryEntry[] }[] = [];
    for (const entry of history) {
      if (kind !== 'all' && entry.kind !== kind) continue;
      if (move && !entry.items.some((item) => item.exerciseId === move)) continue;
      const { month, monthIndex, year } = dateOf(entry.day);
      const last = list[list.length - 1];
      if (last && last.year === year && last.monthIndex === monthIndex) last.entries.push(entry);
      else list.push({ key: `${year}-${monthIndex}`, month, monthIndex, year, entries: [entry] });
    }
    return list;
  }, [history, kind, move]);
  const more = groups.slice(months, months + MONTHS);
  const thisYear = dateOf(0).year;
  const back = () => app.act({ type: 'view', launch: null });
  return (
    <Page name="history" field={field} ground={ground.base}>
      <Flood color={ground.base} style={s.field}>
        <View style={[s.head, { paddingTop: top + sp[4] }]} onLayout={(e) => setField(e.nativeEvent.layout.height)}>
          <View style={s.title}>
            <Round icon="back" label="Back to progress" onPress={back} fill={c.white} ink={c.ink} size={sp[48]} />
            <View style={s.words}>
              <Txt role="title" color={ground.on} header>History</Txt>
              <Txt role="body" color={ground.on}>{soFar(history)}</Txt>
            </View>
          </View>
          <Switch label="What to show" options={KINDS} value={kind} ink={ground.on} ground={ground.base} onChange={(next) => setKind(next)} />
        </View>
      </Flood>
      <Filters picked={move ?? 'all'} onPick={(next: Pick) => { setMove(next === 'all' || next === move ? null : (next as ExerciseId)); }}
        items={[{ key: 'all', name: 'All', label: 'Every movement' }, ...moves.map((id) => ({ key: id, name: EXERCISES[id].short, label: `Only ${EXERCISES[id].name.toLowerCase()}` }))]} />
      {/* A narrowed list is a new list: its rows arrive again, also those that were below the screen before. */}
      {groups.slice(0, months).map((group) => (
        <View key={`${group.key} ${kind} ${move}`} style={s.month}>
          <View style={s.monthHead}>
            <Txt role="heading" header>{group.year === thisYear ? group.month : `${group.month} ${group.year}`}</Txt>
            <Txt role="body" color={c.soft}>{totals(group.entries, move)}</Txt>
          </View>
          {group.entries.map((entry, i) => {
            const fresh = entry.id === freshEntryId;
            const row = <Entry entry={entry} open={open === entry.id} fresh={fresh} focus={move} onToggle={() => setOpen(open === entry.id ? null : entry.id)} />;
            // Just after a workout only the new entry moves; the rest of the list holds still around it.
            if (freshEntryId) return fresh && !calm ? <Bounce key={entry.id} order={3}>{row}</Bounce> : <View key={entry.id}>{row}</View>;
            return <Swing key={entry.id} from={i % 2 ? 'right' : 'left'} distance={sp[18]} order={Math.min(i, 5)}>{row}</Swing>;
          })}
        </View>
      ))}
      {groups.length ? null : (
        <View style={s.month}>
          <Txt role="heading">Nothing here yet</Txt>
          <Txt role="body" color={c.soft}>{move ? `${EXERCISES[move].name} hasn’t come up as ${kind === 'snack' ? 'a snack' : 'part of a workout'} so far.` : 'Your first one will land right here.'}</Txt>
        </View>
      )}
      {more.length ? (
        <View style={s.more}>
          <Pill wide tone="soft" icon="down" label={`Show ${more.map((group) => (group.year === thisYear ? group.month : `${group.month} ${group.year}`)).join(' and ')}`} hint="Loads earlier entries" onPress={() => setMonths(months + MONTHS)} />
        </View>
      ) : groups.length ? <Txt role="body" color={c.soft} align="center" style={s.more}>That’s where it all began.</Txt> : null}
    </Page>
  );
}

function soFar(history: readonly HistoryEntry[]): string {
  const workouts = history.filter((entry) => entry.kind === 'workout').length;
  const snacks = history.length - workouts;
  return [workouts ? `${workouts} ${workouts === 1 ? 'workout' : 'workouts'}` : '', snacks ? `${snacks} ${snacks === 1 ? 'snack' : 'snacks'}` : ''].filter(Boolean).join(' and ');
}
/** A month in two facts; narrowed to a movement, only what that movement added. */
function totals(entries: readonly HistoryEntry[], move: ExerciseId | null): string {
  const kg = entries.reduce((sum, entry) => sum + (move ? volumeOf(entry, move) : entryVolume(entry)), 0);
  const minutes = entries.reduce((sum, entry) => sum + entry.minutes, 0);
  const first = move ? `${entries.length} ${entries.length === 1 ? 'time' : 'times'}` : metricText('minutes', minutes);
  return `${first}${kg ? `, ${metricText('weight', kg)}` : ''}`;
}

const s = StyleSheet.create({
  field: { borderBottomLeftRadius: sp[40], borderBottomRightRadius: sp[40] },
  head: { paddingHorizontal: sp[16], paddingBottom: sp[16], gap: sp[10] },
  title: { flexDirection: 'row', alignItems: 'center', gap: sp[14] },
  words: { flex: 1 },
  month: { paddingHorizontal: sp[24], paddingTop: sp[14], gap: sp[6] },
  monthHead: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', justifyContent: 'space-between', columnGap: sp[12] },
  more: { paddingHorizontal: sp[24], paddingTop: sp[24] },
});
