import React from 'react';
import { View } from 'react-native';
import { dayText } from '../dates';
import type { Unit } from '../port';
import { count, weightText, type Workout } from '../progress/records';
import { feelings } from './CelebrateFeel';
import { Icon } from './Icon';
import { Arrive, Burst, Pop, Squeeze } from './motion';
import { p } from './progress.tokens';
import { Star } from './ProgressParts';
import { loadText, type Snack } from './store';
import { color, s } from './tokens';
import { Slashes, T } from './ui';

export const minutesOf = (row: Workout) => row.seconds === null ? null : Math.max(1, Math.round(row.seconds / 60));
const setText = (set: Workout['groups'][number]['results'][number], unit: Unit) => {
  const { reps, kg, reported } = set.set;
  if (reported) return set.text;
  return !kg && reps ? count(reps, 'rep') : loadText(kg || null, unit) + (reps ? ' × ' + reps : '');
};

/** One workout: a light date mark and the facts, opening in place to show every set sideways. */
export function HistoryEntry({ row, unit, bests, open, toggle, feel, welcome }: {
  row: Workout; unit: Unit; bests?: Set<string>; open: boolean; toggle(): void; feel?: string; welcome: boolean;
}) {
  const time = minutesOf(row), { name } = row.session.routine;
  const facts = [time !== null && time + ' min', row.lifted > 0 && `${weightText(row.lifted)} ${unit}`, count(row.session.sets.length, 'set')].filter(Boolean).join(' · ');
  const felt = feelings.find(item => item.id === feel);
  return <View style={open && p.entryOpen}>
    <Squeeze accessibilityRole="button" accessibilityState={{ expanded: open }} aria-expanded={open} onPress={toggle} style={p.entry}
      accessibilityLabel={`${name}, ${dayText(row.day)}, ${facts}${bests ? `, ${count(bests.size, 'new best')}` : ''}`}>
      <View style={p.day}>
        <View style={[p.dayMark, !!bests && p.dayBest]} />
        <T kind="caption">{dayText(row.day, { weekday: 'short' })}</T>
        <T kind="sub">{Number(row.day.slice(-2))}</T>
      </View>
      <View style={p.entryText}>
        <View style={p.entryName}>
          <T kind="action">{name}</T>
          {bests && <View style={p.best}><T kind="caption">{bests.size > 1 ? count(bests.size, 'new best') : 'New best'}</T></View>}
        </View>
        <T kind="detail" style={s.muted}>{facts}</T>
      </View>
      <Pop mark={open}><Icon name={open ? 'up' : 'down'} size={20} /></Pop>
    </Squeeze>
    {welcome && <View>
      <Burst mark={row.session.id} style={p.welcomeBurst} />
      <Arrive from="below" style={p.welcome}><Slashes size={14} /><T kind="label">Saved to your history. Nicely done.</T></Arrive>
    </View>}
    {open && <View style={p.moves}>
      {row.groups.map(({ move, key, results }, i) => {
        const best = !!move && !!bests?.has(move.id);
        // Heaviest first, then most reps: only the set to be proud of is lit.
        const top = best ? [...results].sort((a, b) => (b.heaviest?.value ?? 0) - (a.heaviest?.value ?? 0) || (b.set.reps ?? 0) - (a.set.reps ?? 0))[0] : undefined;
        return <Arrive key={key} index={i} style={p.moveRow}>
          <View style={p.moveName}>
            <View style={s.shrink}>
              <T kind="label">{move?.name ?? 'Movement'}</T>
              {results.every(({ set }) => !set.kg && !set.reported) && <T kind="small" style={s.muted}>Bodyweight</T>}
            </View>
            {best && <Star on size={18} tint={color.action} />}
          </View>
          <View style={p.sets} accessible accessibilityLabel={results.map(result => `Set ${result.set.number}, ${setText(result, unit).replace(/ × (\d+)$/, ', $1 reps')}`).join('. ')}>
            {results.map(result => <View key={result.set.id} style={[p.set, result === top && p.setBest]}>
              <T kind="small">{setText(result, unit)}</T>
            </View>)}
          </View>
        </Arrive>;
      })}
    </View>}
    {open && felt && <T kind="detail" style={[s.muted, p.felt]}>{`You said: ${felt.label}`}</T>}
  </View>;
}

/** A snack stays small: a short mark, its name and its minutes on one line. */
export function SnackEntry({ snack }: { snack: Snack }) {
  return <View style={p.snackRow} accessible accessibilityLabel={`Exercise snack, ${snack.name}, ${dayText(snack.day)}, ${count(snack.minutes, 'minute')}`}>
    <View style={p.snackDay}>
      <View style={p.snackMark} />
      <T kind="caption" style={s.muted}>{dayText(snack.day, { weekday: 'short' }) + ' ' + Number(snack.day.slice(-2))}</T>
    </View>
    <T kind="detail" style={p.entryText}>{snack.name}<T kind="detail" style={s.muted}>{` · ${snack.minutes} min`}</T></T>
  </View>;
}
