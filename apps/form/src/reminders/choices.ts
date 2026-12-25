// The reminder days and time a person picked, kept on this phone only. Whether reminders are on is an account
// preference; when they arrive belongs to the phone that shows them. Nothing here is sent anywhere.
import type { SecureItemPort } from '../features/onboarding/draft';
import { isReminderChoice, type ReminderChoice } from './schedule';

export const REMINDER_CHOICE_KEY = 'form.reminders.schedule.v1';

export type ReminderChoiceStore = {
  /** null: this account has not picked days on this phone. Rejects when the phone's storage cannot be read. */
  load(accountId: string): Promise<ReminderChoice | null>;
  save(accountId: string, choice: ReminderChoice): Promise<void>;
  /** For a deleted account. Leaves another account's times alone and rejects unless this account's are gone. */
  clear(accountId: string): Promise<void>;
};

// Loaded on first use, so importing this file never touches the device.
// eslint-disable-next-line @typescript-eslint/no-require-imports
const deviceItems = () => (require('../features/onboarding/draft') as typeof import('../features/onboarding/draft')).deviceSecureItems;

/** One entry, tagged with its account, so another account on the same phone starts from its own training days. */
export function createReminderChoices(items?: SecureItemPort): ReminderChoiceStore {
  return {
    async load(accountId) {
      const text = await (items ?? deviceItems()).getItem(REMINDER_CHOICE_KEY);
      if (text === null) return null;
      let row: { accountId?: unknown; choice?: unknown } | null;
      try { row = JSON.parse(text); } catch { return null; }
      return row?.accountId === accountId && isReminderChoice(row.choice) ? row.choice : null;
    },
    async save(accountId, choice) {
      if (!isReminderChoice(choice)) throw new TypeError('reminder_choice_invalid');
      const { weekdays, hour, minute } = choice;
      await (items ?? deviceItems()).setItem(REMINDER_CHOICE_KEY, JSON.stringify({ accountId, choice: { weekdays, hour, minute } }));
    },
    async clear(accountId) {
      const store = items ?? deviceItems(), text = await store.getItem(REMINDER_CHOICE_KEY);
      if (text === null) return;
      let owner: unknown = accountId;
      try { owner = (JSON.parse(text) as { accountId?: unknown } | null)?.accountId ?? accountId; } catch { /* Unreadable: of no use to anyone. */ }
      if (owner !== accountId) return;
      await store.deleteItem(REMINDER_CHOICE_KEY);
      if (await store.getItem(REMINDER_CHOICE_KEY) !== null) throw new Error('reminder_choice_not_cleared');
    },
  };
}
