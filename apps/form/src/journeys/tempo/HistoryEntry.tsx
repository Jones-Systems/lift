import React from 'react';
import { View } from 'react-native';
import { dayText } from '../dates';
import type { Unit } from '../port';
import { count, weightText, type Workout } from '../progress/records';
import { feelings } from './CelebrateFeel';
import { Icon } from './Icon';
import { Arrive, Pop, Squeeze } from './motion';
import { p } from './progress.tokens';
import { BestMarks } from './ProgressParts';
import { moveName } from './SnackModel';
import { minutesOf, snackLifted } from './stats';
import { loadText, type Snack, type SnackSet } from './store';
import { color, s } from './tokens';
import { Action, T } from './ui';

const feltText = ({ id, label }: (typeof feelings)[number]) => id === 'rough' ? label : 'Felt ' + label.toLowerCase();
const setText = (set: Workout['groups'][number]['results'][number], unit: Unit) => {
  const { reps, kg, reported } = set.set;
  if (reported) return set.text;
  if (!kg && reps) return count(reps, 'rep');
  return (set.heaviest ? `${weightText(set.heaviest.value)} ${unit}` : loadText(kg || null, unit)) + (reps ? ' × ' + reps : '');
};

/** Every set of a workout, sideways, one line per exercise. */
export function EverySet({ row, unit, bests }: { row: Workout; unit: Unit; bests?: Set<string> }) {
  return <View style={p.moves}>
    {row.groups.map(({ move, key, results }, i) => {
      const best = !!move && !!bests?.has(move.id);
      // Heaviest first, then most reps: only the set to be proud of is lit.
      const top = best ? [...results].sort((a, b) => (b.heaviest?.value ?? 0) - (a.heaviest?.value ?? 0) || (b.set.reps ?? 0) - (a.set.reps ?? 0))[0] : undefined;
      return <Arrive key={key} index={i} style={p.moveRow}>
        <View style={p.moveName}>
          <View style={s.shrink}>
            <T kind="label">{move?.name ?? 'Exercise'}</T>
            {results.every(({ set }) => !set.kg && !set.reported) && <T kind="small" style={s.muted}>Bodyweight</T>}
          </View>
        </View>
        <View style={p.sets} accessible accessibilityLabel={(best ? 'New best. ' : '') + results.map(result => `Set ${result.set.number}, ${setText(result, unit).replace(/ × (\d+)$/, ', $1 reps')}`).join('. ')}>
          {results.map(result => <View key={result.set.id} style={[p.set, result === top && p.setBest]}>
            {result === top && <BestMarks />}
            <T kind="small">{setText(result, unit)}</T>
          </View>)}
        </View>
      </Arrive>;
    })}
  </View>;
}

/** One workout: its date, then what set it apart, opening in place to show every set. */
export function HistoryEntry({ row, unit, named, bests, open, toggle, feel, welcome }: {
  row: Workout; unit: Unit; bests?: Set<string>; open: boolean; toggle(): void; feel?: string; welcome: boolean;
  /** Says the workout's name, for people who do more than one. */
  named: boolean;
}) {
  const time = minutesOf(row), { name } = row.session.routine;
  const sets = count(row.session.sets.length, 'set'), lifted = row.lifted > 0 && `${weightText(row.lifted)} ${unit}`;
  const lead = lifted || sets, rest = [time !== null && time + ' min', named && name].filter(Boolean).join(' · ');
  const felt = feelings.find(item => item.id === feel), proud = bests && (bests.size > 1 ? count(bests.size, 'new best') : 'New best');
  return <View style={open && p.entryOpen}>
    <Squeeze accessibilityRole="button" accessibilityState={{ expanded: open }} aria-expanded={open} onPress={toggle} style={p.entry}
      accessibilityLabel={[name, dayText(row.day), lifted, time !== null && count(time, 'minute'), sets, felt && feltText(felt), proud].filter(Boolean).join(', ')}>
      <View style={p.day}>
        <View style={p.dayMark} />
        <T kind="caption">{dayText(row.day, { weekday: 'short' })}</T>
        <T kind="sub">{Number(row.day.slice(-2))}</T>
      </View>
      <View style={p.entryText}>
        <View style={p.entryLead}>
          <T kind="sub">{lead}</T>
          {!!rest && <T style={s.muted}>{rest}</T>}
        </View>
        {(proud || felt) && <View style={p.entryNotes}>
          {proud && <View style={p.best}><BestMarks tint={color.blue} /><T kind="small">{proud}</T></View>}
          {felt && <T kind="small" style={s.muted}>{feltText(felt)}</T>}
        </View>}
      </View>
      <Pop mark={open}><Icon name={open ? 'up' : 'down'} size={20} /></Pop>
    </Squeeze>
    {welcome && <Arrive from="below" style={p.welcome}><Icon name="check" size={18} /><T kind="label" style={s.shrink}>Saved to your history</T></Arrive>}
    {open && <View style={p.unfolded}>
      <T kind="detail" style={s.muted}>{`${name} · ${sets}`}</T>
      <EverySet row={row} unit={unit} bests={bests} />
    </View>}
  </View>;
}

const snackSet = ({ reps, kg, seconds }: SnackSet, unit: Unit) =>
  reps ? (kg ? `${loadText(kg, unit)} × ${reps}` : count(reps, 'rep')) : seconds ? `${seconds} sec` : 'Done';

/** A snack stays small: a short mark, its name and its minutes on one line. It opens to show its sets. */
export function SnackEntry({ snack, unit, open, toggle, remove }: { snack: Snack; unit: Unit; open: boolean; toggle(): void; remove(): void }) {
  const lifted = snackLifted(snack, unit), sets = snack.sets ?? [];
  const about = `${snack.minutes}\u00a0min` + (lifted ? ` · ${weightText(lifted)} ${unit}` : '');
  const moves = [...new Set(sets.map(set => set.movement))];
  return <View style={open && p.entryOpen}>
    <Squeeze accessibilityRole="button" accessibilityState={{ expanded: open }} aria-expanded={open} onPress={toggle} style={p.snackRow}
      accessibilityLabel={`Exercise snack, ${snack.name}, ${dayText(snack.day)}, ${about}`}>
      <View style={p.snackDay}>
        <T kind="caption" style={s.muted}>{dayText(snack.day, { weekday: 'short' }) + ' ' + Number(snack.day.slice(-2))}</T>
      </View>
      <View style={p.snackMark} />
      <T kind="detail" style={p.entryText}>{snack.name}<T kind="detail" style={s.muted}>{' · ' + about}</T></T>
      <Icon name={open ? 'up' : 'down'} size={18} tint={color.muted} />
    </Squeeze>
    {open && <Arrive from="below" style={p.unfolded}>
      {moves.length ? <View style={p.moves}>{moves.map(id => <View key={id} style={p.moveRow}>
        <View style={p.moveName}><T kind="label" style={s.shrink}>{moveName(id)}</T></View>
        <View style={p.sets}>{sets.filter(set => set.movement === id).map((set, i) => <View key={i} style={p.set}><T kind="small">{snackSet(set, unit)}</T></View>)}</View>
      </View>)}</View> : <T kind="detail" style={s.muted}>Only the time was kept for this one.</T>}
      <Action kind="link" icon="trash" label="Remove this snack" onPress={remove} style={s.start} />
    </Arrive>}
  </View>;
}
