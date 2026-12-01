// Keeps scheduled reminders equal to the signed-in account's saved reminder preference and training days.
// The runtime feeds it every shell snapshot; it is the only writer of the device schedule.
import type { Account } from '../api/domain';
import { canDeliver, type ReminderPermission, type RemindersPort } from './port';
import { planKey, reminderPlan, type ReminderPlan } from './schedule';

export type ReminderSyncSnapshot = Readonly<{ phase: string; account: Account | null }>;
export type ReminderSyncState = Readonly<{
  /** What is on the device as far as this process knows: 'none', a plan key, or 'unknown' before the first write. */
  applied: string;
  accountId: string | null;
  permission: ReminderPermission | null;
  error: string | null;
}>;

type Desired = { accountId: string | null; plan: ReminderPlan | null } | null;

function desiredFor(snapshot: ReminderSyncSnapshot): Desired {
  if (snapshot.phase === 'signed-out') return { accountId: null, plan: null };
  if ((snapshot.phase === 'ready' || snapshot.phase === 'onboarding') && snapshot.account) {
    return { accountId: snapshot.account.accountId, plan: reminderPlan(snapshot.account.preferences) };
  }
  // restoring, loading and error keep whatever was scheduled until the account is known again.
  return null;
}

export function createReminderSync(port: RemindersPort) {
  let desired: Desired = null;
  let state: ReminderSyncState = { applied: 'unknown', accountId: null, permission: null, error: null };
  let queue: Promise<void> = Promise.resolve();
  let disposed = false;

  async function apply(force: boolean) {
    const target = desired;
    if (disposed || !target) return;
    const key = target.plan ? planKey(target.plan) : 'none';
    if (!force && state.applied === key && state.accountId === target.accountId && state.error === null) return;
    try {
      if (!target.plan) {
        await port.cancelAll();
        state = { applied: 'none', accountId: target.accountId, permission: state.permission, error: null };
        return;
      }
      const permission = await port.permission();
      if (canDeliver(permission)) {
        await port.replaceSchedule(target.plan);
        state = { applied: key, accountId: target.accountId, permission, error: null };
      } else {
        // Nothing can be delivered; leave no stale schedule. Settings shows the recovery path.
        await port.cancelAll();
        state = { applied: 'none', accountId: target.accountId, permission, error: null };
      }
    } catch (caught) {
      state = { ...state, error: caught instanceof Error ? caught.message : 'Reminders could not be updated.' };
    }
  }
  function enqueue(force: boolean) {
    queue = queue.then(() => apply(force));
    return queue;
  }

  return {
    /** Feed each shell snapshot. Reschedules on preference change; cancels on sign-out or account change. */
    observe(snapshot: ReminderSyncSnapshot) {
      const next = desiredFor(snapshot);
      if (!next) return queue;
      const changed = !desired || desired.accountId !== next.accountId || planKey(desired.plan) !== planKey(next.plan);
      desired = next;
      return changed || state.error !== null ? enqueue(false) : queue;
    },
    /** Re-check permission and re-apply, e.g. after a permission prompt or returning from the Settings app. */
    refresh() { return enqueue(true); },
    /** Explicit cancellation for account deletion or sign-out paths that bypass a snapshot. */
    cancelAll() { desired = { accountId: null, plan: null }; return enqueue(true); },
    state(): ReminderSyncState { return state; },
    idle() { return queue; },
    dispose() { disposed = true; },
  };
}
export type ReminderSync = ReturnType<typeof createReminderSync>;
