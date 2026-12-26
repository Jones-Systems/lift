// Every set as its own step, side by side. Tap one, then − and + change how many and how heavy, just for that set.
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Say, useLook } from '../look';
import { loadLabel, type PlanMove, type PlanSet, type Unit } from '../model';
import { RoundButton, Settle } from '../parts';
import { measure as M } from '../tokens';
import { Big, countOf, many, TextButton } from './bits';
import { plan as P } from './plantokens';

const LB = 2.2046226;
const LIMIT = { times: [1, 30, 1], steps: [10, 100, 5] } as const;

function heavier(kg: number, unit: Unit, by: 1 | -1): number {
  if (unit === 'kg') return Math.min(60, Math.max(1, Math.round(kg) + by));
  const lb = Math.max(2.5, Math.round((kg * LB) / 2.5) * 2.5 + by * 2.5);
  return Math.min(60, lb / LB);
}

function write(count: number, word: 'times' | 'steps'): string {
  return word === 'steps' ? `${count} steps` : String(count);
}

export function SetEditor({ sets, tool, unit, onChange, onSuggested, name }: { sets: readonly PlanSet[]; tool: PlanMove['tool']; unit: Unit; onChange: (sets: readonly PlanSet[]) => void; onSuggested?: () => void; name: string }) {
  const { c } = useLook();
  const [picked, setPicked] = useState(0);
  const at = Math.min(picked, sets.length - 1);
  const set = sets[at];
  const { count, unit: word } = countOf(set.reps);
  const [least, most, by] = LIMIT[word];
  const change = (patch: Partial<PlanSet>) => onChange(sets.map((item, i) => (i === at ? { ...item, ...patch } : item)));
  const recount = (d: number) => change({ reps: write(Math.min(most, Math.max(least, count + d * by)), word) });
  const same = sets.every((item) => item.reps === set.reps && item.kg === set.kg);
  return (
    <View style={s.all}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={s.reel} contentContainerStyle={s.row}>
        {sets.map((item, i) => {
          const on = i === at;
          const ink = on ? c.onChosen : c.tileInk;
          return (
            <Pressable key={i} testID={`ets-set-${i + 1}`} accessibilityRole="radio" accessibilityState={{ checked: on }} aria-checked={on} onPress={() => setPicked(i)}
              accessibilityLabel={`Set ${i + 1}, ${many(countOf(item.reps).count, word)}, ${tool === 'bands' ? 'with your band' : loadLabel(item.kg, unit)}`}
              style={({ pressed }) => [s.set, { backgroundColor: on ? c.chosen : c.tile, borderColor: c.edge, borderWidth: c.edgeWidth, transform: [{ scale: pressed ? 0.95 : 1 }] }]}>
              <Say role="small" color={ink}>{`Set ${i + 1}`}</Say>
              <Settle key={item.reps} from={1.12}><Big k={P.setNumber} color={ink}>{String(countOf(item.reps).count)}</Big></Settle>
              {word === 'steps' ? <Say role="small" color={ink}>{count === 1 ? 'step' : 'steps'}</Say> : null}
              {item.kg === null ? null : <Say role="small" color={ink}>{loadLabel(item.kg, unit)}</Say>}
            </Pressable>
          );
        })}
      </ScrollView>
      <Stepper value={`${count}`} word={count === 1 ? word.slice(0, -1) : word} less={`Fewer in set ${at + 1} of ${name}`} more={`More in set ${at + 1} of ${name}`} onLess={() => recount(-1)} onMore={() => recount(1)} testID="reps" />
      {set.kg === null
        ? <Say role="strong" align="center">{tool === 'bands' ? 'With your band' : 'Bodyweight, nothing to hold'}</Say>
        : <Stepper value={loadLabel(set.kg, unit)} less={`Lighter in set ${at + 1} of ${name}`} more={`Heavier in set ${at + 1} of ${name}`} onLess={() => change({ kg: heavier(set.kg ?? 1, unit, -1) })} onMore={() => change({ kg: heavier(set.kg ?? 1, unit, 1) })} testID="load" />}
      {same ? null : <TextButton label={`Make every set like set ${at + 1}`} testID="ets-same" onPress={() => onChange(sets.map(() => set))} />}
      {onSuggested ? <TextButton label="Back to the suggested sets" testID="ets-suggested" onPress={onSuggested} /> : null}
    </View>
  );
}

function Stepper({ value, word, less, more, onLess, onMore, testID }: { value: string; word?: string; less: string; more: string; onLess: () => void; onMore: () => void; testID: string }) {
  return (
    <View style={s.stepper}>
      <RoundButton glyph="minus" label={less} onPress={onLess} testID={`ets-${testID}-less`} />
      <View style={s.value} accessibilityLiveRegion="polite">
        <Settle key={value} from={1.12}><Big align="center">{value}</Big></Settle>
        {word ? <Say role="body">{word}</Say> : null}
      </View>
      <RoundButton glyph="plus" label={more} onPress={onMore} testID={`ets-${testID}-more`} />
    </View>
  );
}

const s = StyleSheet.create({
  all: { gap: M.gap },
  reel: { marginHorizontal: -P.panelPad },
  row: { gap: M.tight, paddingHorizontal: P.panelPad },
  set: { minWidth: P.setWidth, minHeight: P.setHeight, borderRadius: P.setRadius, paddingHorizontal: M.gap, paddingVertical: M.tight, alignItems: 'center', justifyContent: 'center' },
  stepper: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: M.tight },
  value: { flex: 1, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', justifyContent: 'center', gap: M.tight },
});
