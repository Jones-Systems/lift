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

/** Null: nobody can read this entry, so it is of no use to anyone. */
function parse(text: string): Record<string, unknown> | null {
  try {
    const row = JSON.parse(text) as { accountId?: unknown; choice?: unknown; accounts?: unknown } | null;
    // Saved by an earlier version of Form, which kept one account's times.
    if (typeof row?.accountId === 'string') return { [row.accountId]: row.choice };
    return row?.accounts && typeof row.accounts === 'object' ? { ...row.accounts } : null;
  } catch { return null; }
}

// One at a time across every store, since they share one entry: clearing an account waits for a save that already started.
let tail: Promise<unknown> = Promise.resolve();
function inTurn<T>(work: () => Promise<T>): Promise<T> {
  const result = tail.then(work, work);
  tail = result.catch(() => undefined);
  return result;
}

/** One entry with each account's own times, so another account on the same phone starts from its own training days and replaces nobody's. */
export function createReminderChoices(items?: SecureItemPort): ReminderChoiceStore {
  return {
    load: accountId => inTurn(async () => {
      const text = await (items ?? deviceItems()).getItem(REMINDER_CHOICE_KEY);
      const choice = text === null ? null : parse(text)?.[accountId];
      return isReminderChoice(choice) ? choice : null;
    }),
    async save(accountId, choice) {
      if (!isReminderChoice(choice)) throw new TypeError('reminder_choice_invalid');
      const { weekdays, hour, minute } = choice;
      await inTurn(async () => {
        const store = items ?? deviceItems(), text = await store.getItem(REMINDER_CHOICE_KEY);
        await store.setItem(REMINDER_CHOICE_KEY, JSON.stringify({ accounts: { ...(text === null ? null : parse(text)), [accountId]: { weekdays, hour, minute } } }));
      });
    },
    clear: accountId => inTurn(async () => {
      const store = items ?? deviceItems();
      const held = async () => {
        const text = await store.getItem(REMINDER_CHOICE_KEY);
        return text === null ? {} : parse(text) ?? { [accountId]: null };
      };
      const { [accountId]: mine, ...others } = await held();
      if (mine === undefined) return;
      if (Object.keys(others).length) await store.setItem(REMINDER_CHOICE_KEY, JSON.stringify({ accounts: others }));
      else await store.deleteItem(REMINDER_CHOICE_KEY);
      if (accountId in await held()) throw new Error('reminder_choice_not_cleared');
    }),
  };
}
