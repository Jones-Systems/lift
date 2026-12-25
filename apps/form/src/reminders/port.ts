// Reminders port: local notifications only. Native adapter in native.ts; in-memory adapter in memory.ts.
import type { ReminderPlan } from './schedule';

export type ReminderPermission = 'granted' | 'provisional' | 'denied' | 'undetermined' | 'unsupported';

export type RemindersPort = {
  /** Current notification permission, without prompting. */
  permission(): Promise<ReminderPermission>;
  /** Shows the system prompt when undetermined. Call only after the person chose to turn reminders on. */
  requestPermission(): Promise<ReminderPermission>;
  /** Replace every Form reminder with one repeating weekly reminder per plan weekday. */
  replaceSchedule(plan: ReminderPlan): Promise<void>;
  /** Remove every scheduled Form reminder. Rejects unless the phone did so: with RemindersMissing if this build cannot ask it. */
  cancelAll(): Promise<void>;
  /** The app's page in the system Settings app, where a refused permission can be turned back on. */
  openSettings(): Promise<void>;
};

/** This build has no notifications component. Nothing else means that, and least of all a permission that could not be read. */
export class RemindersMissing extends Error {
  constructor() { super('Reminders could not be cancelled on this device.'); }
}

export function canDeliver(permission: ReminderPermission): boolean {
  return permission === 'granted' || permission === 'provisional';
}
