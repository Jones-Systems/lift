// Keeps scheduled reminders equal to the signed-in account's saved reminder preference, training days and picked times.
// The runtime feeds it every shell snapshot; it is the only writer of the device schedule.
import type { Account } from '../api/domain';
import { canDeliver, RemindersMissing, type ReminderPermission, type RemindersPort } from './port';
import type { ReminderChoiceStore } from './choices';
import { planKey, reminderPlan, type ReminderPlan } from './schedule';

export type ReminderSyncSnapshot = Readonly<{ phase: string; account: Account | null }>;
export type ReminderSyncState = Readonly<{
  /** What is on the device as far as this process knows: 'none', a plan key, or 'unknown' before the first write. */
  applied: string;
  accountId: string | null;
  permission: ReminderPermission | null;
  error: string | null;
}>;

type Desired = { accountId: string | null; preferences: Account['preferences'] | null } | null;

function desiredFor(snapshot: ReminderSyncSnapshot): Desired {
  if (snapshot.phase === 'signed-out') return { accountId: null, preferences: null };
  if ((snapshot.phase === 'ready' || snapshot.phase === 'onboarding') && snapshot.account) {
    return { accountId: snapshot.account.accountId, preferences: snapshot.account.preferences };
  }
  // restoring, loading and error keep whatever was scheduled until the account is known again.
  return null;
}

/** Same account, switch and training days. Picked times change through refresh(). */
function same(a: Desired, b: Desired): boolean {
  const key = (desired: Desired) => desired?.preferences ? planKey(reminderPlan(desired.preferences)) : 'none';
  return !!a && !!b && a.accountId === b.accountId && key(a) === key(b);
}

export function createReminderSync(port: RemindersPort, choices?: Pick<ReminderChoiceStore, 'load'>) {
  let desired: Desired = null;
  let state: ReminderSyncState = { applied: 'unknown', accountId: null, permission: null, error: null };
  let queue: Promise<void> = Promise.resolve();
  let disposed = false;
  /** Whose reminders this process may have put on the device, even when that write failed partway. */
  let holder: string | null = null;

  /** Day to day, a build without the component has nothing it could cancel. An explicit request is told so. */
  async function cancel(explicit: boolean) {
    try { await port.cancelAll(); } catch (error) { if (explicit || !(error instanceof RemindersMissing)) throw error; }
    holder = null;
  }
  async function apply(force: boolean, explicit: boolean) {
    const target = desired;
    if (disposed || !target) return;
    try {
      const wanted = target.accountId !== null && target.preferences?.remindersEnabled === true;
      // Another account's reminders go first, whether or not this account's times can be read.
      if (wanted && holder !== null && holder !== target.accountId) {
        await cancel(explicit);
        if (disposed) return;
        state = { applied: 'none', accountId: target.accountId, permission: state.permission, error: null };
      }
      // An unreadable choice throws here and keeps the existing schedule instead of moving it to the default time.
      const choice = wanted ? await choices?.load(target.accountId!) ?? null : null;
      if (disposed) return;
      const plan: ReminderPlan | null = target.preferences ? reminderPlan(target.preferences, choice) : null;
      const key = planKey(plan);
      if (!force && state.applied === key && state.accountId === target.accountId && state.error === null) return;
      if (!plan) {
        await cancel(explicit);
        if (disposed) return;
        state = { applied: 'none', accountId: target.accountId, permission: state.permission, error: null };
        return;
      }
      const permission = await port.permission();
      if (disposed) return;
      if (canDeliver(permission)) {
        holder = target.accountId;
        await port.replaceSchedule(plan);
        if (disposed) return;
        state = { applied: key, accountId: target.accountId, permission, error: null };
      } else {
        // Nothing can be delivered; leave no stale schedule. Settings shows the recovery path.
        await cancel(explicit);
        if (disposed) return;
        state = { applied: 'none', accountId: target.accountId, permission, error: null };
      }
    } catch (caught) {
      if (disposed) return;
      state = { ...state, error: caught instanceof Error ? caught.message : 'Reminders could not be updated.' };
    }
  }
  function enqueue(force: boolean, explicit = false) {
    queue = queue.then(() => apply(force, explicit));
    return queue;
  }

  return {
    /** Feed each shell snapshot. Reschedules on preference change; cancels on sign-out or account change. */
    observe(snapshot: ReminderSyncSnapshot) {
      const next = desiredFor(snapshot);
      if (!next) return queue;
      const changed = !same(desired, next);
      desired = next;
      return changed || state.error !== null ? enqueue(false) : queue;
    },
    /** Re-check permission and re-apply, after a permission prompt, new times or returning to the app. */
    refresh() { return enqueue(true); },
    /** Explicit cancellation for account deletion or sign-out paths that bypass a snapshot. */
    cancelAll() { desired = { accountId: null, preferences: null }; return enqueue(true, true); },
    state(): ReminderSyncState { return state; },
    idle() { return queue; },
    dispose() { disposed = true; },
  };
}
export type ReminderSync = ReturnType<typeof createReminderSync>;
