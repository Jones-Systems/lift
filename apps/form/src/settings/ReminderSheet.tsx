// Picks the reminder days and time. Turning reminders on opens it before iPhone's own question; later it edits them.
import { useLayoutEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useAnnounce } from '../features/shared/announce';
import { t } from '../features/shared/tokens';
import { ChipChoice, ChipSet, Notice, PlainAction, PrimaryAction, Sheet, StepperField, Txt } from '../features/shared/ui';
import {
  DEFAULT_REMINDER_TIME, SHORT_DAYS, formatReminderTime, reminderTimes, type IsoWeekday, type ReminderChoice,
} from '../reminders/schedule';
import type { ReminderAccess } from './model';

const STEP_MINUTES = 15;
const DAY_MINUTES = 24 * 60;
const NO_DAYS = 'Pick at least one day.';

type Props = {
  access: ReminderAccess; trainingDaysPerWeek: number;
  onConfirm: (choice: ReminderChoice) => void; onClose: () => void;
};

export function ReminderSheet({ access, trainingDaysPerWeek, onConfirm, onClose }: Props) {
  const open = access.sheet !== null;
  const [edited, setEdited] = useState<ReminderChoice | null>(null);
  // Each opening starts from the saved times, never from an abandoned edit.
  useLayoutEffect(() => { if (open) setEdited(null); }, [open]);
  // Keep the title while the sheet slides away.
  const shown = useRef(access.sheet);
  if (access.sheet) shown.current = access.sheet;
  const turningOn = shown.current === 'turnOn';
  const draft: ReminderChoice = edited ?? reminderTimes(trainingDaysPerWeek, access.choice) ?? { weekdays: [], ...DEFAULT_REMINDER_TIME };
  useAnnounce(open && !draft.weekdays.length ? NO_DAYS : null);
  const change = (next: (current: ReminderChoice) => ReminderChoice) => setEdited(current => next(current ?? draft));
  const toggleDay = (day: IsoWeekday) => change(current => ({ ...current, weekdays: current.weekdays.includes(day)
    ? current.weekdays.filter(item => item !== day) : [...current.weekdays, day].sort((a, b) => a - b) }));
  const stepTime = (delta: -1 | 1) => change(current => {
    const minutes = (current.hour * 60 + current.minute + delta * STEP_MINUTES + DAY_MINUTES) % DAY_MINUTES;
    return { ...current, hour: Math.floor(minutes / 60), minute: minutes % 60 };
  });

  return (
    <Sheet visible={open} large title={turningOn ? 'Get workout reminders?' : 'Reminder days and time'} onClose={onClose}
      testID="a-reminders-sheet" closeTestID="a-reminders-close"
      actions={<>
        <PrimaryAction label={turningOn ? 'Turn on reminders' : 'Save changes'} captureId="a-reminders-confirm"
          loading={access.requesting} disabled={access.requesting || !draft.weekdays.length} onPress={() => onConfirm(draft)} />
        {turningOn ? <PlainAction label="Not now" chevron={null} placement="centered" captureId="a-reminders-later"
          disabled={access.requesting} onPress={onClose} /> : null}
      </>}>
      {access.saveFailed ? <Notice kind="error" announce text="We couldn't save your reminders. Try again." /> : null}
      <View style={s.group}>
        <Txt role="bodyStrong">Days</Txt>
        <ChipSet label="Reminder days">{SHORT_DAYS.map((label, index) => {
          const day = index + 1 as IsoWeekday;
          return <ChipChoice key={day} label={label} selected={draft.weekdays.includes(day)} testID={`a-reminders-day-${day}`}
            onPress={() => toggleDay(day)} />;
        })}</ChipSet>
        {draft.weekdays.length ? null : <Txt role="meta" tone="secondary">{NO_DAYS}</Txt>}
      </View>
      <StepperField label="Time" value={formatReminderTime(draft)} testID="a-reminders-time" full onStep={stepTime} />
      {turningOn ? <Txt tone="secondary">Next, iPhone asks whether Form may send notifications. You can turn reminders off here at any time.</Txt> : null}
    </Sheet>
  );
}

const s = StyleSheet.create({ group: { gap: t.space.s12 } });
