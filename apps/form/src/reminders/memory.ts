// In-memory reminders adapter for tests and previews. It never touches the device.
import type { ReminderPermission, RemindersPort } from './port';
import type { ReminderPlan } from './schedule';

export type MemoryReminders = RemindersPort & {
  readonly scheduled: readonly ReminderPlan[];
  readonly calls: readonly string[];
  setPermission(permission: ReminderPermission): void;
};

export function createMemoryReminders(options: {
  permission?: ReminderPermission;
  /** Permission the next system prompt resolves to when the current one is undetermined. */
  answer?: ReminderPermission;
  fail?: Partial<Record<keyof RemindersPort, Error>>;
} = {}): MemoryReminders {
  let permission: ReminderPermission = options.permission ?? 'undetermined';
  let scheduled: ReminderPlan[] = [];
  const calls: string[] = [];
  const step = (name: keyof RemindersPort) => {
    calls.push(name);
    const failure = options.fail?.[name];
    if (failure) throw failure;
  };
  return {
    get scheduled() { return scheduled; },
    get calls() { return calls; },
    setPermission(next) { permission = next; },
    async permission() { step('permission'); return permission; },
    async requestPermission() {
      step('requestPermission');
      if (permission === 'undetermined') permission = options.answer ?? 'granted';
      return permission;
    },
    async replaceSchedule(plan) { step('replaceSchedule'); scheduled = [plan]; },
    async cancelAll() { step('cancelAll'); scheduled = []; },
    async openSettings() { step('openSettings'); },
  };
}
