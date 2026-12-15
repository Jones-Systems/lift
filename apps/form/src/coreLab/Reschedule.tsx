import { tokens as v3 } from '../features/shared/editions.tokens';
import { useState } from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';
import { Icon } from '../features/shared/icons';
import { haptic } from '../features/shared/motion';
import { webChoice } from '../features/shared/webChoice';
import type { Theme } from './contract';
import { Action, Notice, Pair, Type } from './kit';
import { Sheet } from './Sheet';
import { useStudioFontScale } from './typeScale';

export type Period = 'any' | 'morning' | 'afternoon' | 'evening';
/** `day` counts days from today. A time is only kept together with its part of the day. */
export type Schedule = { day: number; period: Period; time?: string };
export const unmoved: Schedule = { day: 0, period: 'any' };

const periods: [Period, string][] = [['any', 'Any time'], ['morning', 'Morning'], ['afternoon', 'Afternoon'], ['evening', 'Evening']];
const times: Record<Exclude<Period, 'any'>, readonly string[]> = {
  morning: ['6:00 AM', '7:00 AM', '8:00 AM', '9:00 AM'],
  afternoon: ['12:00 PM', '1:30 PM', '3:00 PM', '4:30 PM'],
  evening: ['5:30 PM', '6:30 PM', '7:30 PM', '8:30 PM'],
};

function dateOf(day: number, now: number) {
  const date = new Date(now);
  date.setDate(date.getDate() + day);
  return date;
}

export function scheduleLabel({ day, period, time }: Schedule, now: number) {
  const date = dateOf(day, now);
  const when = day === 0 ? 'Today' : day === 1 ? 'Tomorrow'
    : date.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
  const part = time ?? periods.find(([id]) => id === period)?.[1];
  return period === 'any' ? when : `${when} · ${part}`;
}

/**
 * Equal columns for a wrapping group of choices, so a short last row keeps the
 * same chip width instead of stretching. Until the row is measured, chips share it.
 */
function useColumns() {
  const [row, setRow] = useState(0);
  return {
    onLayout: ({ nativeEvent }: { nativeEvent: { layout: { width: number } } }) => setRow(nativeEvent.layout.width),
    width: (columns: number) => row ? Math.floor((row - v3.space.s8 * (columns - 1)) / columns) : undefined,
  };
}

function Choice({ theme, label, spoken, checked, onPress, detail, wide, width }: {
  theme: Theme; label: string; spoken?: string; checked: boolean; onPress(): void; detail?: string; wide?: boolean; width?: number;
}) {
  return (
    <Pressable accessibilityRole="radio" accessibilityLabel={spoken ?? label} accessibilityState={{ checked }}
      {...webChoice('radio', { checked })} tabIndex={Platform.OS === 'web' ? (checked ? 0 : -1) : undefined}
      onPress={() => { onPress(); haptic('selection'); }}
      style={({ pressed }) => [s.choice, wide && s.wide, width !== undefined && { width, minWidth: 0, flexGrow: 0 }, {
        backgroundColor: checked ? theme.ink : theme.card, borderColor: checked ? theme.ink : theme.line,
        borderRadius: theme.id === 'pace' ? v3.radius.r12 : v3.radius.r24, opacity: pressed ? v3.alpha.a75 : 1,
      }]}>
      {!!detail && <Type theme={theme} role="caption" color={checked ? theme.paper : theme.muted}>{detail}</Type>}
      <Type theme={theme} color={checked ? theme.paper : theme.ink} style={[s.center, { fontFamily: theme.bold }]}>{label}</Type>
    </Pressable>
  );
}

/**
 * Moves the workout to another day and, if wanted, a part of the day or a
 * time. Logged sets belong to the workout, so they move with it. A failed
 * save leaves the earlier schedule in place and names it beside Retry.
 */
export function Reschedule({ theme, now, name, current, logged, save, close }: {
  theme: Theme; now: number; name: string; current: Schedule; logged: number;
  /** Returns false when the change was not saved. */
  save(schedule: Schedule): boolean | void; close(): void;
}) {
  const [draft, setDraft] = useState(current);
  const [failed, setFailed] = useState(false);
  const grid = useColumns();
  // Large type gives each day half the row and each time a full row.
  const large = useStudioFontScale() > 1.3;
  const dayWidth = grid.width(large ? 2 : 4);
  const timeWidth = grid.width(large ? 1 : 2);
  const changed = draft.day !== current.day || draft.period !== current.period || draft.time !== current.time;
  const submit = () => {
    if (save(draft) === false) {
      setFailed(true);
      haptic('error');
    }
  };
  return (
    <Sheet theme={theme} title="Reschedule" detail={name} onClose={close} testID="reschedule"
      footer={(
        <>
          {failed && (
            <Notice theme={theme} tone="failed" testID="reschedule-failed" title="Couldn’t save the change"
              detail={`Still set for ${scheduleLabel(current, now)}. Your new choice is still selected.`} />
          )}
          <Pair>
            <Action theme={theme} kind="tonal" label="Cancel" onPress={close} fill />
            <Action theme={theme} label={failed ? 'Retry' : 'Save'} icon={failed ? 'rotate-cw' : undefined} onPress={submit}
              disabled={!changed && !failed} hint={changed || failed ? undefined : 'Choose another day or time to save.'} fill testID="reschedule-save" />
          </Pair>
        </>
      )}>
      {logged > 0 && (
        <View style={[s.kept, { backgroundColor: theme.soft, borderRadius: theme.id === 'pace' ? v3.radius.r12 : v3.radius.r16 }]}>
          <Icon name="circle-check" size={20} color={theme.action} />
          <Type theme={theme} style={s.shrink}>
            {`Your ${logged === 1 ? 'logged set stays' : `${logged} logged sets stay`} with this workout.`}
          </Type>
        </View>
      )}
      <View style={s.group}>
        <Type theme={theme} role="strong">Day</Type>
        <View accessibilityRole="radiogroup" accessibilityLabel="Day" style={s.options} onLayout={grid.onLayout}>
          {Array.from({ length: 7 }, (_, day) => {
            const date = dateOf(day, now);
            const full = date.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });
            return (
              <Choice key={day} theme={theme} width={dayWidth} checked={draft.day === day} onPress={() => setDraft({ ...draft, day })}
                detail={day === 0 ? 'Today' : date.toLocaleDateString('en-US', { weekday: 'short' })}
                label={String(date.getDate())} spoken={day === 0 ? `Today, ${full}` : full} />
            );
          })}
        </View>
      </View>
      <View style={s.group}>
        <View style={s.heading}>
          <Type theme={theme} role="strong">Time of day</Type>
          <Type theme={theme} role="caption" color={theme.muted}>Optional</Type>
        </View>
        <View accessibilityRole="radiogroup" accessibilityLabel="Time of day" style={s.options}>
          {periods.map(([id, label]) => (
            <Choice key={id} theme={theme} wide width={timeWidth} label={label} checked={draft.period === id}
              onPress={() => setDraft({ day: draft.day, period: id })} />
          ))}
        </View>
      </View>
      {draft.period !== 'any' && (
        <View style={s.group}>
          <View style={s.heading}>
            <Type theme={theme} role="strong">Start time</Type>
            <Type theme={theme} role="caption" color={theme.muted}>Optional</Type>
          </View>
          <View accessibilityRole="radiogroup" accessibilityLabel="Start time" style={s.options}>
            <Choice theme={theme} wide width={timeWidth} label="No set time" checked={!draft.time}
              onPress={() => setDraft({ day: draft.day, period: draft.period })} />
            {times[draft.period].map(time => (
              <Choice key={time} theme={theme} wide width={timeWidth} label={time} checked={draft.time === time}
                onPress={() => setDraft({ ...draft, time })} />
            ))}
          </View>
        </View>
      )}
    </Sheet>
  );
}

const s = StyleSheet.create({
  kept: { flexDirection: 'row', alignItems: 'center', gap: v3.space.s10, paddingHorizontal: v3.space.s12, paddingVertical: v3.space.s10 },
  shrink: { flexShrink: 1 },
  group: { gap: v3.space.s8 },
  heading: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', justifyContent: 'space-between', columnGap: v3.space.s12 },
  options: { flexDirection: 'row', flexWrap: 'wrap', gap: v3.space.s8 },
  choice: { minWidth: v3.size.pt52, minHeight: v3.size.pt52, flexGrow: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: v3.space.s8, paddingVertical: v3.space.s6, borderWidth: v3.stroke.outline },
  wide: { minWidth: v3.size.pt120, minHeight: v3.size.touchMinimum },
  center: { textAlign: 'center' },
});
