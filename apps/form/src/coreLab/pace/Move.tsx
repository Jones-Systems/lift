import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { haptic } from '../../features/shared/motion';
import { Notice } from '../kit';
import { scheduleLabel, type Period, type Schedule } from '../Reschedule';
import { Button, Choice, p, Sheet, Txt, useLarge, useTextScale } from './kit';
import { Tap } from './motion';
import { g } from './plan.tokens';
import { theme } from './print';

const parts: [Period, string][] = [['any', 'Any time'], ['morning', 'Morning'], ['afternoon', 'Afternoon'], ['evening', 'Evening']];
const hours: Record<Exclude<Period, 'any'>, readonly string[]> = {
  morning: ['6:00 AM', '7:00 AM', '8:00 AM', '9:00 AM'],
  afternoon: ['12:00 PM', '1:30 PM', '3:00 PM', '4:30 PM'],
  evening: ['5:30 PM', '6:30 PM', '7:30 PM', '8:30 PM'],
};

/** Moves today's workout along the week. Sets already done travel with it, and an unsaved change is kept to try again. */
export function MoveWorkout({ now, name, current, logged, save, close }: {
  now: number; name: string; current: Schedule; logged: number;
  /** Returns false when the change was not saved. */
  save(schedule: Schedule): boolean | void; close(): void;
}) {
  const [draft, setDraft] = useState(current);
  const [failed, setFailed] = useState(false);
  const large = useLarge();
  // The date's disc grows with larger text, so the figures stay inside it.
  const disc = g.move.disc * Math.min(g.move.most, Math.max(1, useTextScale()));
  const changed = draft.day !== current.day || draft.period !== current.period || draft.time !== current.time;
  const submit = () => {
    if (save(draft) === false) { setFailed(true); haptic('error'); }
  };
  return (
    <Sheet title="Move this workout" detail={name} onClose={close} testID="pace-move" footer={(
      <>
        {failed && <Notice theme={theme} tone="failed" testID="pace-move-failed" title="That didn’t save"
          detail={`It’s still set for ${scheduleLabel(current, now)}. Your new choice is kept, so you can try again.`} />}
        <Button label={failed ? 'Try again' : changed ? `${draft.day ? 'Move to' : 'Set for'} ${scheduleLabel(draft, now)}` : 'Pick a new day or time'} disabled={!changed && !failed}
          onPress={submit} testID="pace-move-save" />
      </>
    )}>
      {logged > 0 && <Txt color={p.color.mintDeep}>{logged === 1 ? 'The set you’ve done comes along.' : `The ${logged} sets you’ve done come along.`}</Txt>}
      <View accessibilityRole="radiogroup" accessibilityLabel="Day" style={[s.days, large && s.wrap]}>
        {Array.from({ length: 7 }, (_, day) => {
          const date = new Date(now);
          date.setDate(date.getDate() + day);
          const full = date.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });
          const on = draft.day === day;
          return (
            <Tap key={day} role="radio" state={{ checked: on }} feel="selection" label={day === 0 ? `Today, ${full}` : full}
              onPress={() => setDraft({ ...draft, day })} style={[s.day, large && s.dayLarge]}>
              <Txt role="small" color={on ? p.theme.ink : p.theme.muted} center>{day === 0 ? 'Today' : date.toLocaleDateString('en-US', { weekday: 'short' })}</Txt>
              <View style={[s.date, { minWidth: disc, minHeight: disc, borderRadius: disc / 2 }, on && s.dateOn]}><Txt role="strong" center>{date.getDate()}</Txt></View>
            </Tap>
          );
        })}
      </View>
      <Txt role="strong">What part of the day?</Txt>
      <View accessibilityRole="radiogroup" accessibilityLabel="Part of the day" style={s.options}>
        {parts.map(([id, label]) => (
          <Choice key={id} label={label} tone={p.color.sun} selected={draft.period === id} onPress={() => setDraft({ day: draft.day, period: id })} />
        ))}
      </View>
      {draft.period !== 'any' && (
        <>
          <Txt role="strong">A time, if you like</Txt>
          <View accessibilityRole="radiogroup" accessibilityLabel="Start time" style={s.options}>
            {hours[draft.period].map(time => (
              <Choice key={time} label={time} tone={p.color.sun} selected={draft.time === time}
                onPress={() => setDraft({ ...draft, time: draft.time === time ? undefined : time })} />
            ))}
          </View>
        </>
      )}
    </Sheet>
  );
}

const s = StyleSheet.create({
  days: { flexDirection: 'row' },
  wrap: { flexWrap: 'wrap', rowGap: p.space.m },
  day: { flex: 1, alignItems: 'center', gap: p.space.xs, minHeight: p.size.big, paddingTop: p.space.s },
  dayLarge: { flexBasis: `${g.move.share}%` as const, flexGrow: 0 },
  date: { alignItems: 'center', justifyContent: 'center', backgroundColor: p.theme.card },
  dateOn: { backgroundColor: p.color.sun },
  options: { flexDirection: 'row', flexWrap: 'wrap', gap: p.space.s },
});
