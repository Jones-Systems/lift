// The reminder days and time a person picked, kept on this phone only. Whether reminders are on is an account
// preference; when they arrive belongs to the phone that shows them. Nothing here is sent anywhere.
import type { SecureItemPort } from '../features/onboarding/draft';
import { isReminderChoice, type ReminderChoice } from './schedule';

export const REMINDER_CHOICE_KEY = 'form.reminders.schedule.v1';

export type ReminderChoiceStore = {
  /** null: this account has not picked days on this phone. Rejects when the phone's storage cannot be read. */
  load(accountId: string): Promise<ReminderChoice | null>;
  save(accountId: string, choice: ReminderChoice): Promise<void>;
};

/** One entry, tagged with its account, so another account on the same phone starts from its own training days. */
export function createReminderChoices(items: SecureItemPort): ReminderChoiceStore {
  return {
    async load(accountId) {
      const text = await items.getItem(REMINDER_CHOICE_KEY);
      if (text === null) return null;
      let row: { accountId?: unknown; choice?: unknown } | null;
      try { row = JSON.parse(text); } catch { return null; }
      return row?.accountId === accountId && isReminderChoice(row.choice) ? row.choice : null;
    },
    async save(accountId, choice) {
      if (!isReminderChoice(choice)) throw new TypeError('reminder_choice_invalid');
      const { weekdays, hour, minute } = choice;
      await items.setItem(REMINDER_CHOICE_KEY, JSON.stringify({ accountId, choice: { weekdays, hour, minute } }));
    },
  };
}
