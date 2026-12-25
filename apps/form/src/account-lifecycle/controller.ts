import { availableSettings, DeviceCleanupError, deletionReceipt, exportReceipt, grantReceipt, LifecycleError, recoveryReceipt,
  type DeletionReceipt, type DevicePart, type ExportReceipt, type RecoveryReceipt } from './contracts';
import type { LifecycleApi } from './api';

export type ReceiptStore = {
  load(): Promise<unknown | null>;
  save(receipt: RecoveryReceipt): Promise<void>;
  dispatchPrepared?(receipt: RecoveryReceipt, start: (committed: RecoveryReceipt) => Promise<unknown> | null): Promise<unknown>;
  retainSelection?(receipt: RecoveryReceipt): Promise<void>;
  /** Forgets a request that ended without being confirmed. */
  discard?(receipt: RecoveryReceipt): Promise<void>;
};
export type LifecycleContext = {
  accountId: string; sessionKey: string; isCurrent(): boolean; api: LifecycleApi;
  actionsQualified?: boolean; onAccessDisabled?: (receipt?: DeletionReceipt) => Promise<void>;
  recoveryOnly?: boolean; lastDisabledReceipt?: DeletionReceipt; refreshDeletionAccess?: () => Promise<boolean>;
  receipts?: ReceiptStore; createReceipt?: () => Promise<RecoveryReceipt>;
  /** Notes what to clear from this device while the account can still be read. Nothing is confirmed if it fails.
   *  With leaveHealth, an unfinished Apple Health sync no longer stops it. */
  prepareConfirmation?: (leaveHealth: boolean) => Promise<void>;
  deliverExport?: (receipt: ExportReceipt, isCurrent: () => boolean) => Promise<'delivered' | 'cancelled'>;
};
export type LifecycleState = Readonly<{
  phase: 'idle' | 'loading' | 'ready' | 'unavailable' | 'pending' | 'unknown' | 'error' | 'disabled' | 'disposed';
  available: boolean; exportAvailable: boolean; deletionAvailable: boolean;
  receipt: DeletionReceipt | null;
  /** False from the moment a confirmation is sent until the server answers, so an older state is not shown as true. */
  receiptCurrent: boolean; canCheckStatus: boolean; canConfirmDeletion: boolean;
  /** Signed out, and the server cannot say what became of the request. The person can still clear this phone. */
  canClearDevice: boolean;
  /** Apple Health has not finished on this phone. Confirming again deletes the account and leaves that part here for now. */
  leavesHealth: boolean;
  exportStatus: 'none' | 'delivered' | 'cancelled'; message: string;
}>;
const parts: Record<DevicePart, string> = { sets: 'workout sets that never sent', times: 'reminder times',
  reminders: 'scheduled reminders, which you can also stop in the phone’s Settings',
  health: 'Form’s place in Apple Health, which can include readings it never sent', unlistedSets: '' };
/** Trying again helps with everything except a list that this phone never had. */
const canRepeat = (error: unknown) => !(error instanceof DeviceCleanupError) || error.left.some(part => part !== 'unlistedSets');
/** Says what may still be on this phone, as far as it knows. */
function leftHere(error: unknown, next: string): string {
  const left = error instanceof DeviceCleanupError ? error.left : [];
  const named = left.map(part => parts[part]).filter(Boolean);
  return [...(canRepeat(error) ? [`Some data may still be on this phone${named.length ? `: ${named.join('; ')}` : ''}. ${next}`] : []),
    ...(left.includes('unlistedSets') ? ['Form cleared what it knows about on this phone. It has no full list of workout sets that never sent, so some may still be stored here.'] : [])].join(' ');
}
export function createAccountLifecycleController(context: LifecycleContext) {
  let disposed = false, busy = false, initialized = false, recovery: RecoveryReceipt | null = null, held = false;
  let state: LifecycleState = { phase: 'idle', available: false, exportAvailable: false, deletionAvailable: false,
    receipt: null, receiptCurrent: true, canCheckStatus: false, canConfirmDeletion: false, canClearDevice: false, leavesHealth: false, exportStatus: 'none', message: '' };
  const listeners = new Set<() => void>();
  const current = () => !disposed && context.isCurrent();
  const publish = (patch: Partial<LifecycleState>) => {
    if (!current()) return;
    state = { ...state, ...patch };
    for (const listener of listeners) listener();
  };
  const fail = (error: unknown, sent: boolean) => {
    const e = error as { code?: string; effectUnknown?: boolean; originalEffectUnknown?: boolean } | null;
    const unknown = sent && (e?.effectUnknown === true || e?.originalEffectUnknown === true || !e?.code ||
      e.code === 'deletion_effect_unknown' || e.code === 'deletion_confirmation_unavailable');
    held ||= unknown || e?.code === 'action_reauthentication_unqualified';
    const canClearDevice = context.recoveryOnly === true && !!context.onAccessDisabled && e?.code === 'status_receipt_invalid';
    publish({ phase: unknown ? 'unknown' : 'error', canConfirmDeletion: !held && state.canConfirmDeletion, canClearDevice,
      leavesHealth: state.leavesHealth || e?.code === 'health_reading_unfinished', message: unknown
      ? 'We don’t know if that worked. Don’t try again yet. Check the deletion status first.'
      : e?.code === 'action_reauthentication_failed' ? 'That password didn’t work. Enter it again.'
      : e?.code === 'action_reauthentication_rate_limited' ? 'Too many attempts. Wait before trying again.'
      : e?.code === 'action_reauthentication_unqualified' ? 'This account can’t be deleted here because it doesn’t use a password.'
      : e?.code === 'device_data_unlisted' ? 'We couldn’t check this phone for workout sets that never sent, so nothing was deleted. Try again.'
      : e?.code === 'health_reading_unfinished' ? 'Apple Health hasn’t finished syncing on this phone, so nothing was deleted. Finish or disconnect it in Settings first. If you can’t, you can still delete your account. Form’s place in Apple Health then stays on this phone for now, and can include readings it never sent.'
      : canClearDevice ? 'The server can’t confirm this request any more. It may have expired.'
      : e?.code === 'status_receipt_invalid' ? 'This request is no longer valid or has expired. Contact support.'
      : e?.code === 'status_unavailable' ? 'We couldn’t check the status. Try again later.'
      : e?.code === 'invalid_recovery_receipt' ? 'The request saved on this device couldn’t be read. Contact support.'
      : held && !state.canCheckStatus ? 'This device couldn’t save the request. Close this screen and open it again.'
      : held ? 'We couldn’t confirm the request. Check the deletion status again.'
      : 'That didn’t work. Try again later.' });
  };
  async function run(action: () => Promise<void>, sent: () => boolean = () => false) {
    if (!current() || busy) return;
    busy = true;
    try { await action(); } catch (error) { fail(error, sent()); }
    finally { busy = false; }
  }
  async function accept(value: unknown, expected: 'initiate' | 'confirm' | 'status', requestId: string) {
    if (!context.isCurrent() || (disposed && expected !== 'confirm')) return;
    const receipt = deletionReceipt(value, requestId);
    if (expected === 'confirm' && !receipt.disabled) throw new LifecycleError('invalid_deletion_receipt', true);
    if (state.receipt?.disabled && !receipt.disabled) throw new LifecycleError('regressed_deletion_receipt', true);
    // A dispatched confirmation can outlive the settings view. The original
    // session still owns teardown, but a replacement session must never run it.
    let eligible = !receipt.disabled && !context.recoveryOnly;
    if (eligible && expected === 'status' && context.refreshDeletionAccess) {
      eligible = await context.refreshDeletionAccess();
      if (!current()) return;
    }
    const canConfirmDeletion = eligible && context.actionsQualified === true && !!context.onAccessDisabled;
    held = false;
    publish({ receipt, receiptCurrent: true, phase: receipt.disabled ? 'disabled' : 'ready', canCheckStatus: true, canConfirmDeletion, canClearDevice: false,
      deletionAvailable: false, exportAvailable: false,
      message: receipt.disabled ? receipt.complete ? 'Your account is deleted.'
        : 'Your account is closed. We’re still deleting your data, and you don’t need to do anything.'
        : canConfirmDeletion ? 'Nothing is deleted yet. Save the request ID below so you can check progress on this device later.'
        : context.recoveryOnly ? 'This account isn’t deleted yet. Sign in to it to continue.'
        : 'This account isn’t deleted yet, and it can’t be confirmed right now.' });
    if (receipt.disabled && context.isCurrent() && context.onAccessDisabled) {
      try { await context.onAccessDisabled(receipt); }
      catch (error) { publish({ message: (receipt.complete ? 'Your account is deleted. ' : 'Your account is closed. We’re still deleting your data. ')
        + leftHere(error, 'Close the app, open it again and check the deletion status to clear it.') }); }
    }
  }
  /** The server no longer knows this request, and this session still works, so the account was never closed. */
  async function startOver(): Promise<boolean> {
    const store = context.receipts;
    if (context.recoveryOnly || !recovery || !store?.discard || !context.refreshDeletionAccess) return false;
    let offered: boolean;
    try { offered = await context.refreshDeletionAccess(); } catch { return false; }
    if (!current()) return true;
    await store.discard(recovery);
    recovery = null; held = false;
    const deletionAvailable = offered && !!context.createReceipt && !!context.onAccessDisabled;
    publish({ phase: deletionAvailable ? 'ready' : 'unavailable', receipt: null, receiptCurrent: true, canCheckStatus: false, canConfirmDeletion: false, deletionAvailable,
      message: 'Your earlier request ended and nothing was deleted. ' + (deletionAvailable ? 'Choose Continue to start again.' : 'This account can’t be deleted here right now.') });
    return true;
  }
  return {
    snapshot: (): LifecycleState => current() ? state : { ...state, phase: 'disposed', receipt: null, available: false,
      exportAvailable: false, deletionAvailable: false, canCheckStatus: false, canConfirmDeletion: false, canClearDevice: false, leavesHealth: false, exportStatus: 'none', message: '' },
    subscribe(listener: () => void) { listeners.add(listener); return () => { listeners.delete(listener); }; },
    initialize: () => run(async () => {
      if (initialized) return;
      publish({ phase: 'loading' });
      if (context.receipts) {
        const saved = await context.receipts.load();
        if (!current()) return;
        if (saved !== null) {
          recovery = recoveryReceipt(saved, context.accountId, context.api.baseURL);
          if (recovery.dispatch !== 'prepared') {
            held = true; initialized = true;
            if (context.recoveryOnly && context.lastDisabledReceipt?.disabled && context.lastDisabledReceipt.requestId === recovery.requestId) {
              await accept(context.lastDisabledReceipt, 'status', recovery.requestId);
              return;
            }
            publish({ canCheckStatus: true, phase: 'unknown', message: 'You already asked to delete this account. Check the deletion status to continue.' });
            return;
          }
          if (context.recoveryOnly || !context.receipts.dispatchPrepared) {
            publish({ phase: 'unavailable', message: 'This request wasn’t sent. Sign in to the account to continue.' });
            return;
          }
        }
      }
      if (context.recoveryOnly) {
        publish({ phase: 'error', message: 'No deletion request for this account was found on this device.' });
        return;
      }
      const settings = await context.api.settings();
      if (!current()) return;
      const available = availableSettings(settings, context.accountId) && context.actionsQualified === true;
      const deletionAvailable = available && !!context.receipts && !!context.createReceipt && !!context.onAccessDisabled;
      initialized = true;
      publish({ available, phase: available ? 'ready' : 'unavailable', exportAvailable: available && !recovery && !!context.deliverExport,
        deletionAvailable, message: deletionAvailable && recovery ? 'Your earlier request wasn’t sent. Choose Continue to send it.'
          : deletionAvailable ? 'Read what happens before you continue.'
          : 'This account can’t be deleted here right now.' });
    }),
    exportAccount: (password: string) => {
      let sent = false;
      return run(async () => {
        if (!state.exportAvailable || held || recovery || !password || password.length > 128) return;
        publish({ phase: 'pending', message: 'Preparing account export…', exportStatus: 'none' });
        sent = true;
        const grant = grantReceipt(await context.api.grant('account_export', password), 'account_export', Date.now());
        if (!current()) return;
        const result = exportReceipt(await context.api.export(grant), context.accountId);
        if (!current()) return;
        const delivered = await context.deliverExport!(result, current);
        if (!current()) return;
        if (delivered !== 'delivered' && delivered !== 'cancelled') throw new LifecycleError('export_delivery_unknown', true);
        publish({ phase: 'ready', exportStatus: delivered, message: delivered === 'delivered'
          ? 'Partial export delivered. Check its manifest for omissions and retained data.' : 'Export delivery cancelled. No saved file is confirmed.' });
      }, () => sent);
    },
    requestDeletion: () => {
      let sent = false;
      return run(async () => {
        if (!state.deletionAvailable || context.actionsQualified !== true || held || (recovery && recovery.dispatch !== 'prepared')) return;
        publish({ phase: 'pending', message: 'Saving your request…' });
        const store = context.receipts!;
        const existing = recovery;
        const candidate = existing ?? recoveryReceipt({ ...await context.createReceipt!(),
          ...(store.dispatchPrepared ? { dispatch: 'prepared' } : {}) }, context.accountId, context.api.baseURL);
        if (!current()) return;
        // Persist and read back before the first server effect; never regenerate an uncertain request.
        recovery = candidate; held = true;
        publish({ deletionAvailable: false, exportAvailable: false });
        if (!existing) await store.save(candidate);
        if (!current()) return;
        const readback = recoveryReceipt(await store.load(), context.accountId, context.api.baseURL);
        if (JSON.stringify(candidate) !== JSON.stringify(readback)) throw new LifecycleError('receipt_storage_unconfirmed');
        if (!current()) return;
        const start = (committed: RecoveryReceipt) => {
          if (!current() || sent || context.actionsQualified !== true) return null;
          recovery = committed;
          publish({ canCheckStatus: true });
          if (!current()) return null;
          sent = true;
          return context.api.initiate(committed);
        };
        const result = candidate.dispatch === 'prepared'
          ? await store.dispatchPrepared!(candidate, start) : await start(candidate);
        if (sent) await accept(result, 'initiate', candidate.requestId);
      }, () => sent);
    },
    confirmDeletion: (password: string, confirmation: string) => {
      let sent = false;
      return run(async () => {
        if (!state.canConfirmDeletion || context.actionsQualified !== true || !context.onAccessDisabled || held || !recovery ||
          state.receipt?.phase !== 'awaiting_reauthentication' || confirmation !== 'DELETE' || !password || password.length > 128) return;
        publish({ phase: 'pending', message: 'Deleting your account…' });
        try { await context.prepareConfirmation?.(state.leavesHealth); } catch (error) { throw new LifecycleError((error as { code?: string } | null)?.code === 'health_reading_unfinished' ? 'health_reading_unfinished' : 'device_data_unlisted'); }
        if (!current()) return;
        sent = true;
        const grant = grantReceipt(await context.api.grant('account_delete', password), 'account_delete', Date.now());
        if (!current()) return;
        if (context.actionsQualified !== true) throw new LifecycleError('action_reauthentication_unqualified');
        const { requestId } = recovery;
        held = true;
        publish({ receiptCurrent: false });
        await accept(await context.api.confirm(requestId, grant), 'confirm', requestId);
      }, () => sent);
    },
    checkStatus: () => run(async () => {
      if (!recovery || !state.canCheckStatus) return;
      const { requestId } = recovery;
      held = true;
      publish({ phase: 'pending', canConfirmDeletion: false, message: 'Checking deletion status…' });
      let value: unknown;
      try { value = await context.api.status(recovery); }
      catch (error) {
        if ((error as { code?: string } | null)?.code === 'status_receipt_invalid' && await startOver()) return;
        throw error;
      }
      await accept(value, 'status', requestId);
    }),
    /** An explicit choice, because it also removes sets of an account that turns out not to be deleted. */
    clearDevice: () => run(async () => {
      if (!state.canClearDevice || !context.onAccessDisabled) return;
      publish({ phase: 'pending', message: 'Clearing this phone…' });
      try { await context.onAccessDisabled(); }
      catch (error) {
        const again = canRepeat(error);
        publish({ phase: again ? 'error' : 'ready', canClearDevice: again, message: leftHere(error, 'Try again.') });
        return;
      }
      publish({ phase: 'ready', canClearDevice: false, message: 'This phone no longer holds data for this account.' });
    }),
    dispose() { disposed = true; recovery = null; state = { ...state, receipt: null }; listeners.clear(); },
  };
}
export type AccountLifecycleController = ReturnType<typeof createAccountLifecycleController>;
