import { useState, type ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { tokens as v3 } from '../../../../features/shared/editions.tokens';
import { Icon } from '../../../../features/shared/icons';
import { haptic } from '../../../../features/shared/motion';
import { webChoice } from '../../../../features/shared/webChoice';
import { scheduleLabel, type Period, type Schedule } from '../../../Reschedule';
import { dayFrom } from '../model';
import { Tap } from '../motion';
import { useDawn } from '../state';
import { Button, Card, d, On, Sheet, Txt, useGround, useLarge } from '../ui';
import { longDate, shortDay, useDays } from './days';
import { t } from './tokens';
import { useDayRow } from './Week';

const periods: readonly { id: Period; label: string }[] = [
  { id: 'any', label: 'Any time' }, { id: 'morning', label: 'Morning' }, { id: 'afternoon', label: 'Afternoon' }, { id: 'evening', label: 'Evening' },
];
const times: Record<Exclude<Period, 'any'>, readonly string[]> = {
  morning: ['6:00 AM', '7:00 AM', '8:00 AM', '9:00 AM'],
  afternoon: ['12:00 PM', '1:30 PM', '3:00 PM', '4:30 PM'],
  evening: ['5:30 PM', '6:30 PM', '7:30 PM', '8:30 PM'],
};

/**
 * Moves today's workout to another day and, if wanted, a part of the day or a time. Logged sets belong to the
 * workout, so they move with it. A failed save keeps the earlier day and the new choice, beside Retry.
 */
export function MoveDay(props: MoveDayProps) { return <On ground="leaf"><Move {...props} /></On>; }
type MoveDayProps = { /** Returns false when the change was not saved. */ save(next: Schedule): boolean | void; close(): void };

function Move({ save, close }: MoveDayProps) {
  const ground = useGround();
  const { now, plan, active, schedule: current, coming } = useDawn();
  const [draft, setDraft] = useState(current);
  const [failed, setFailed] = useState(false);
  const { bleed, fits } = useDayRow();
  const { extra } = useDays();
  const large = useLarge() || !fits;
  const logged = active?.entries.length ?? 0;
  const changed = draft.day !== current.day || draft.period !== current.period || draft.time !== current.time;
  const days = Array.from({ length: 7 }, (_, i) => {
    const date = dayFrom(now, i);
    return { date, other: coming.find(item => !item.moved && item.date.toDateString() === date.toDateString())?.plan.name };
  });
  const chosen = days[draft.day];
  const submit = () => {
    if (save(draft) !== false) return;
    setFailed(true);
    haptic('error');
  };
  const choose = (next: Schedule) => { setDraft(next); haptic('selection'); };

  return (
    <Sheet title="Reschedule" detail={(active?.plan ?? plan).name} close={close} testID="reschedule"
      footer={(
        <>
          {failed && (
            <Card on testID="reschedule-failed" style={s.failed}>
              <View accessibilityRole="alert" accessibilityLiveRegion="assertive">
                <Txt role="strong">Couldn’t save the change</Txt>
                <Txt role="small">{`Still set for ${scheduleLabel(current, now)}. Your new choice is still selected.`}</Txt>
              </View>
            </Card>
          )}
          <View style={s.pair}>
            <Button wide kind="soft" label="Cancel" onPress={close} />
            <Button wide label={failed ? 'Retry' : 'Save'} icon={failed ? 'rotate-cw' : undefined} onPress={submit} disabled={!changed && !failed}
              hint={changed || failed ? undefined : 'Choose another day or time to save.'} testID="reschedule-save" />
          </View>
        </>
      )}>
      {logged > 0 && (
        <View style={s.kept}>
          <Icon name="circle-check" size={d.icon.inline} color={ground.action} />
          <Txt>{`Your ${logged === 1 ? 'logged set stays' : `${logged} logged sets stay`} with this workout.`}</Txt>
        </View>
      )}
      <View accessibilityRole="radiogroup" accessibilityLabel="Day" style={[s.days, large ? s.options : bleed]}>
        {days.map(({ date, other }, i) => (
          <Pick key={i} label={i ? shortDay(date) : 'Today'} spoken={i ? longDate(date) : `Today, ${longDate(date)}`} checked={i === draft.day}
            style={[s.day, large && s.dayLarge]} onPress={() => choose({ ...draft, day: i })} date={date.getDate()} other={!!other} />
        ))}
      </View>
      <View accessibilityLiveRegion="polite">
        <Txt role="title">{draft.day ? longDate(chosen.date) : 'Today'}</Txt>
        <Txt tone="muted">
          {draft.day === current.day ? !draft.day && extra ? 'It’s an extra workout today.' : 'It’s planned for this day now.' : chosen.other ? `${chosen.other} is planned that day too.` : 'Nothing else is planned that day.'}
        </Txt>
      </View>

      <Group label="Time of day">
        {periods.map(({ id, label }) => (
          <Pick key={id} label={label} checked={draft.period === id} style={s.half} onPress={() => choose({ day: draft.day, period: id })} />
        ))}
      </Group>
      {draft.period !== 'any' && (
        <Group label="Start time">
          <Pick label="No set time" checked={!draft.time} style={s.time} onPress={() => choose({ day: draft.day, period: draft.period })} />
          {times[draft.period].map(time => (
            <Pick key={time} label={time} checked={draft.time === time} style={s.time} onPress={() => choose({ ...draft, time })} />
          ))}
        </Group>
      )}
    </Sheet>
  );
}

function Group({ label, children }: { label: string; children: ReactNode }) {
  return (
    <View style={s.group}>
      <View style={s.heading}><Txt role="strong">{label}</Txt><Txt role="small" tone="muted">Optional</Txt></View>
      <View accessibilityRole="radiogroup" accessibilityLabel={label} style={s.options}>{children}</View>
    </View>
  );
}

/** One of a few choices. A day also shows its date, and a ring when another workout is planned then. */
function Pick({ label, spoken = label, checked, onPress, style, date, other }: {
  label: string; spoken?: string; checked: boolean; onPress(): void; style?: StyleProp<ViewStyle>; date?: number; other?: boolean;
}) {
  const ground = useGround();
  const color = checked ? ground.onAction : ground.ink;
  const day = date !== undefined;
  return (
    <Tap accessibilityRole="radio" accessibilityLabel={other ? `${spoken}, another workout planned` : spoken} accessibilityState={{ checked }} {...webChoice('radio', { checked })}
      onPress={() => { if (!checked) onPress(); }} style={[s.pick, { backgroundColor: checked ? ground.action : day ? v3.color.transparent : ground.panel }, style]}>
      <Txt role={day ? 'small' : checked ? 'strong' : 'body'} center color={day && !checked ? ground.muted : color} lines={day ? 1 : undefined}>{label}</Txt>
      {day && <Txt role="strong" center color={color} figures>{date}</Txt>}
      {day && <View style={[s.mark, other && { borderColor: checked ? ground.onAction : ground.mark }]} />}
    </Tap>
  );
}

const s = StyleSheet.create({
  failed: { paddingVertical: d.gap.md },
  pair: { flexDirection: 'row', gap: d.gap.sm },
  kept: { flexDirection: 'row', alignItems: 'center', gap: d.gap.sm },
  days: { flexDirection: 'row' },
  day: { flexGrow: 1, flexShrink: 1, flexBasis: 0, minHeight: t.day.height, paddingHorizontal: 0, borderRadius: d.round.md },
  dayLarge: { flexBasis: t.day.quarter },
  mark: { width: t.week.dot + d.gap.hair, height: t.week.dot + d.gap.hair, borderRadius: d.round.full, borderWidth: v3.stroke.focus, borderColor: v3.color.transparent },
  group: { gap: d.gap.sm, marginTop: d.gap.sm },
  heading: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', columnGap: d.gap.sm },
  options: { flexDirection: 'row', flexWrap: 'wrap', gap: d.gap.sm },
  pick: { minHeight: d.touch, alignItems: 'center', justifyContent: 'center', gap: d.gap.hair, paddingHorizontal: d.gap.xs, paddingVertical: d.gap.sm, borderRadius: d.round.md },
  half: { flexGrow: 1, minWidth: t.day.half },
  time: { flexGrow: 1, minWidth: t.day.third },
});
