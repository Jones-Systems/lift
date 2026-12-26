import { tokens as v3 } from '../../features/shared/editions.tokens';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Icon } from '../../features/shared/icons';
import { Entrance, PressFeedback } from '../../features/shared/motionPrimitives';
import { loadLabel } from '../../features/training/model';
import type { Profile, Theme } from '../contract';
import { liftedKg } from '../demoStore';
import { Action, Type } from '../kit';
import { useAdvanced } from '../options';
import { SetStrip } from '../pieces/SetStrip';
import { liftedLabel } from '../RecapParts';
import { useStudioFontScale } from '../typeScale';
import { count, duration, heaviestSet, lifted, partial, time, type Saved } from './model';
import { Chevron, Unfold } from './Unfold';

export const dayLabel = (at: number, long = false) => new Date(at).toLocaleDateString('en-US', long
  ? { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' } : { weekday: 'short', month: 'short', day: 'numeric' });

/** One saved workout in words. `spoken` always says everything, however little a closed row shows. */
export function record(workout: Saved, unit: Profile['unit'], advanced: boolean) {
  const moved = liftedKg(workout);
  const top = advanced ? heaviestSet(workout.entries) : undefined;
  const name = `${workout.plan.name}${partial(workout) ? ' · Partial' : ''}`;
  const summary = [count(workout.entries.length, 'set'), moved ? liftedLabel(moved, unit) : '', duration(workout.seconds)]
    .filter(Boolean).join(' · ');
  const heaviest = top && `Heaviest set ${loadLabel(top.kg, unit)} × ${top.reps}`;
  return {
    name, summary, heaviest, moved,
    spoken: `${dayLabel(workout.savedAt, true)}, ${time(workout.savedAt)}, ${name}, ${summary}${heaviest ? `, ${heaviest}` : ''}`,
  };
}

type Shared = {
  theme: Theme; unit: Profile['unit']; weight(kg: number, weighted?: boolean): string; openRecap(id: string): void;
};

const about = (seconds: number) => seconds < 60 ? duration(seconds) : `${Math.round(seconds / 60)} min`;

/** The sets of one saved workout, one strip of flowers for each exercise. `named` adds what a history row already says. */
export function Logged({ theme, workout, unit, weight, openRecap, named = false }: Shared & { workout: Saved; named?: boolean }) {
  const { heaviest } = record(workout, unit, useAdvanced() && !named);
  const moves = workout.plan.moves.filter(move => workout.entries.some(entry => entry.moveId === move.id));
  let before = 0;
  return (
    <View>
      {named && <Type theme={theme} role="strong">{workout.plan.name}</Type>}
      {named && partial(workout) && (
        <Type theme={theme} color={theme.accent}>{workout.entries.length} of {count(workout.plan.total, 'set')} recorded</Type>
      )}
      {moves.map(move => {
        const sets = workout.entries.filter(entry => entry.moveId === move.id);
        const order = before;
        before += sets.length;
        return <SetStrip key={move.id} theme={theme} name={move.name} sets={sets} planned={move.sets} order={order}
          weight={kg => weight(kg, move.weighted)} />;
      })}
      <View style={s.foot}>
        <View style={s.facts}>
          <Type theme={theme} role="caption" color={theme.muted}>
            {named ? `${about(workout.seconds)} active` : `${time(workout.savedAt)} · ${about(workout.seconds)}`}
          </Type>
          {!!heaviest && <Type theme={theme} role="caption" color={theme.muted}>{heaviest}</Type>}
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel="View recap" onPress={() => openRecap(workout.id)}
          style={({ pressed }) => [s.recap, pressed && s.pressed]}>
          <Type theme={theme} role="strong" color={theme.action}>View recap</Type>
          <Icon name="chevron-right" size={20} color={theme.action} />
        </Pressable>
      </View>
    </View>
  );
}

function Row({ workout, initiallyOpen, last, ...shared }: Shared & {
  workout: Saved; initiallyOpen: boolean; /** The vine stops here. */ last: boolean;
}) {
  const { theme, unit } = shared;
  const [open, setOpen] = useState(initiallyOpen);
  const { moved, spoken } = record(workout, unit, useAdvanced());
  const scale = useStudioFontScale();
  const large = scale > 1.3;
  const badge = v3.size.pt50 * Math.max(1, scale);
  const date = new Date(workout.savedAt);
  const short = partial(workout);
  const facts = short ? `Partial · ${workout.entries.length} of ${count(workout.plan.total, 'set')}`
    : [count(workout.entries.length, 'set'), moved ? liftedLabel(moved, unit) : ''].filter(Boolean).join(' · ');
  const day = { fontFamily: theme.bold, color: open ? theme.onAction : theme.ink };
  return (
    <View>
      {!large && !last && <View style={[s.vine, { left: (badge - v3.stroke.heavy) / 2, backgroundColor: v3.groveArt.meadow }]} />}
      <PressFeedback kind="row" testID={`history-${workout.id}`} accessibilityState={{ expanded: open }}
        accessibilityLabel={spoken}
        accessibilityHint={open ? 'Hide workout details' : 'Show saved sets and recap'}
        style={s.row} onPress={() => setOpen(!open)}>
        {!large && (
          <View style={[s.day, { width: badge, height: badge, backgroundColor: open ? theme.action : theme.soft }]}>
            <Text style={[s.weekday, day]}>{date.toLocaleDateString('en-US', { weekday: 'short' })}</Text>
            <Text style={[s.date, day]}>{date.getDate()}</Text>
          </View>
        )}
        <View style={s.info}>
          {large && <Type theme={theme} role="strong">{dayLabel(workout.savedAt)}</Type>}
          <Type theme={theme} role={large ? 'body' : 'strong'}>{workout.plan.name}</Type>
          <Type theme={theme} role="caption" color={short ? theme.accent : theme.muted}>{facts}</Type>
        </View>
        <Chevron open={open} color={theme.action} />
      </PressFeedback>
      <Unfold open={open}>
        <View style={[s.opened, !large && { paddingLeft: badge + v3.space.s12 }]}><Logged {...shared} workout={workout} /></View>
      </Unfold>
    </View>
  );
}

const PAGE = 8;

/**
 * Workout history as a vine of days. A closed row says the day, the workout and one line of facts. Opening it shows the
 * sets side by side, with everything else about that workout beneath them.
 */
export function Diary({ workouts, focus, onFocus, ...shared }: Shared & {
  workouts: Saved[]; focus?: string;
  /** Where the focused workout starts, in points from the top of this list, when it is far enough down to need a scroll. */
  onFocus?(y: number): void;
}) {
  const { theme, unit } = shared;
  const focused = workouts.findIndex(workout => workout.id === focus);
  // A workout opened from its recap starts expanded, so it must be inside the first page.
  const [initial] = useState(Math.max(PAGE, focused + 1));
  const [limit, setLimit] = useState(initial);
  const moved = lifted(workouts);
  const seconds = workouts.reduce((sum, workout) => sum + workout.seconds, 0);
  const shown = workouts.slice(0, limit);
  const month = (at: number) => {
    const date = new Date(at);
    return date.toLocaleDateString('en-US', { month: 'long', year: date.getFullYear() === new Date().getFullYear() ? undefined : 'numeric' });
  };
  return (
    <View>
      <Type theme={theme} color={theme.muted} role="caption">
        {[count(workouts.length, 'workout'), moved ? `${liftedLabel(moved, unit)} lifted` : '', duration(seconds)].filter(Boolean).join(' · ')}
      </Type>
      {shown.map((workout, i) => {
        const starts = !i || month(shown[i - 1].savedAt) !== month(workout.savedAt);
        const next = shown[i + 1];
        return (
          <View key={workout.id} onLayout={i === focused && i > 1 ? e => onFocus?.(e.nativeEvent.layout.y) : undefined}>
            <Entrance play={i >= initial} index={(i - initial) % PAGE}>
              {starts && <Type theme={theme} role="title" style={s.month}>{month(workout.savedAt)}</Type>}
              <Row {...shared} workout={workout} initiallyOpen={i === focused}
                last={!next || month(next.savedAt) !== month(workout.savedAt)} />
            </Entrance>
          </View>
        );
      })}
      {limit < workouts.length && (
        <View style={s.more}>
          <Action theme={theme} kind="outline" label="Show older workouts" onPress={() => setLimit(limit + PAGE)} />
        </View>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  month: { marginTop: v3.space.s20, marginBottom: v3.space.s4 },
  row: { flexDirection: 'row', alignItems: 'center', gap: v3.space.s12, minHeight: v3.size.pt60, paddingVertical: v3.space.s6 },
  vine: { position: 'absolute', top: v3.space.s32, bottom: -v3.space.s32, width: v3.stroke.heavy },
  day: { borderRadius: v3.radius.r36, alignItems: 'center', justifyContent: 'center' },
  weekday: { fontSize: v3.typeSize.pt14, lineHeight: v3.leading.pt18 },
  date: { fontSize: v3.typeSize.pt18, lineHeight: v3.leading.pt20, fontVariant: ['tabular-nums'] },
  info: { flex: 1, gap: v3.space.s2 },
  opened: { paddingBottom: v3.space.s12 },
  foot: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', columnGap: v3.space.s12 },
  facts: { flexShrink: 1 },
  recap: { flexDirection: 'row', alignItems: 'center', gap: v3.space.s3, minHeight: v3.size.pt46 },
  more: { marginTop: v3.space.s16 },
  pressed: { opacity: v3.alpha.a65 },
});
