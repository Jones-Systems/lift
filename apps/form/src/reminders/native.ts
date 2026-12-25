// expo-notifications adapter: repeating local notifications only. Form registers no push token and has no
// APNs entitlement (see plugins/withLocalNotificationsOnly.js). The native module loads on first use, so importing
// this file never touches the device.
import { Linking, Platform } from 'react-native';
import type * as ExpoNotifications from 'expo-notifications';
import { canDeliver, RemindersMissing, type ReminderPermission, type RemindersPort } from './port';
import { REMINDER_CONTENT, nativeWeekday, type ReminderPlan } from './schedule';

type Notifications = Pick<typeof ExpoNotifications, 'getPermissionsAsync' | 'requestPermissionsAsync' |
  'scheduleNotificationAsync' | 'cancelAllScheduledNotificationsAsync' | 'SchedulableTriggerInputTypes'>;
type PermissionStatus = Awaited<ReturnType<Notifications['getPermissionsAsync']>>;

export const REMINDER_ID_PREFIX = 'form-reminder-';

/**
 * Whether the installed app was built with the notifications component. An app update can reach an older build without
 * it. Ask before loading expo-notifications: Metro reports an error thrown while a lazy require loads as fatal, before
 * the caller's catch runs, so in a release build try/catch alone would not prevent a crash.
 */
export function notificationsInstalled(): boolean {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { requireOptionalNativeModule } = require('expo') as typeof import('expo');
    return ['ExpoNotificationScheduler', 'ExpoNotificationPermissionsModule'].every(name => requireOptionalNativeModule(name) !== null);
  } catch { return false; }
}

export function permissionFrom(status: PermissionStatus | null | undefined): ReminderPermission {
  // iOS UNAuthorizationStatus: 0 not determined, 1 denied, 2 authorized, 3 provisional, 4 ephemeral.
  const ios = status?.ios?.status;
  if (ios === 0) return 'undetermined';
  if (ios === 1) return 'denied';
  if (ios === 2 || ios === 4) return 'granted';
  if (ios === 3) return 'provisional';
  if (status?.status === 'granted') return 'granted';
  if (status?.status === 'denied') return 'denied';
  if (status?.status === 'undetermined') return 'undetermined';
  return 'unsupported';
}

export function createNativeReminders(options: {
  installed?: () => boolean;
  load?: () => Notifications;
  openSettings?: () => Promise<void>;
  platform?: string;
} = {}): RemindersPort {
  // Platform can be absent in non-native hosts and synthetic harnesses; that is simply unsupported.
  const platform = options.platform ?? Platform?.OS;
  const supported = platform === 'ios' || platform === 'android';
  let module: Notifications | null | undefined;
  /** Null without the component. Throws, and tries again next time, if it is there and does not load. */
  const component = (): Notifications | null => {
    if (module !== undefined) return module;
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    module = supported && (options.installed ?? notificationsInstalled)() ? (options.load ?? (() => require('expo-notifications') as Notifications))() : null;
    return module;
  };
  const notifications = (): Notifications | null => { try { return component(); } catch { return null; } };
  const read = async (ask: boolean): Promise<ReminderPermission> => {
    const n = notifications();
    if (!n) return 'unsupported';
    try {
      return permissionFrom(ask
        ? await n.requestPermissionsAsync({ ios: { allowAlert: true, allowSound: true, allowBadge: false } })
        : await n.getPermissionsAsync());
    } catch { return 'unsupported'; }
  };
  return {
    permission: () => read(false),
    async requestPermission() {
      const current = await read(false);
      return current === 'undetermined' ? read(true) : current;
    },
    async replaceSchedule(plan: ReminderPlan) {
      const n = notifications();
      if (!n) throw new Error('Reminders are not supported on this device.');
      if (!canDeliver(await read(false))) throw new Error('Notification permission is not granted.');
      await n.cancelAllScheduledNotificationsAsync();
      for (const day of plan.weekdays) {
        await n.scheduleNotificationAsync({
          identifier: `${REMINDER_ID_PREFIX}${day}`,
          content: { title: REMINDER_CONTENT.title, body: REMINDER_CONTENT.body, sound: 'default' },
          trigger: { type: n.SchedulableTriggerInputTypes.WEEKLY, weekday: nativeWeekday(day), hour: plan.hour, minute: plan.minute },
        });
      }
    },
    async cancelAll() {
      const n = component();
      // The browser never scheduled any. A phone may have, from a build that still had the component.
      if (!n && supported) throw new RemindersMissing();
      await n?.cancelAllScheduledNotificationsAsync();
    },
    openSettings: options.openSettings ?? (async () => { await Linking?.openSettings(); }),
  };
}
