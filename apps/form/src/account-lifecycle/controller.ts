import { availableSettings, deletionReceipt, exportReceipt, grantReceipt, LifecycleError, recoveryReceipt,
  type DeletionReceipt, type ExportReceipt, type RecoveryReceipt } from './contracts';
import type { LifecycleApi } from './api';

export type ReceiptStore = {
  load(): Promise<unknown | null>;
  save(receipt: RecoveryReceipt): Promise<void>;
  dispatchPrepared?(receipt: RecoveryReceipt, start: (committed: RecoveryReceipt) => Promise<unknown> | null): Promise<unknown>;
  retainSelection?(receipt: RecoveryReceipt): Promise<void>;
};
export type LifecycleContext = {
  accountId: string; sessionKey: string; isCurrent(): boolean; api: LifecycleApi;
  actionsQualified?: boolean; onAccessDisabled?: (receipt?: DeletionReceipt) => Promise<void>;
  recoveryOnly?: boolean; lastDisabledReceipt?: DeletionReceipt; refreshDeletionAccess?: () => Promise<boolean>;
  receipts?: ReceiptStore; createReceipt?: () => Promise<RecoveryReceipt>;
  deliverExport?: (receipt: ExportReceipt, isCurrent: () => boolean) => Promise<'delivered' | 'cancelled'>;
};
export type LifecycleState = Readonly<{
  phase: 'idle' | 'loading' | 'ready' | 'unavailable' | 'pending' | 'unknown' | 'error' | 'disabled' | 'disposed';
  available: boolean; exportAvailable: boolean; deletionAvailable: boolean;
  receipt: DeletionReceipt | null; canCheckStatus: boolean; canConfirmDeletion: boolean;
  exportStatus: 'none' | 'delivered' | 'cancelled'; message: string;
}>;
export function createAccountLifecycleController(context: LifecycleContext) {
  let disposed = false, busy = false, initialized = false, recovery: RecoveryReceipt | null = null, held = false;
  let state: LifecycleState = { phase: 'idle', available: false, exportAvailable: false, deletionAvailable: false,
    receipt: null, canCheckStatus: false, canConfirmDeletion: false, exportStatus: 'none', message: '' };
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
    publish({ phase: unknown ? 'unknown' : 'error', canConfirmDeletion: !held && state.canConfirmDeletion, message: unknown
      ? 'The result is unknown. Do not repeat this action. Check the retained deletion receipt or contact support.'
      : e?.code === 'action_reauthentication_failed' ? 'The password could not be verified. Enter it again.'
      : e?.code === 'action_reauthentication_rate_limited' ? 'Too many attempts. Wait before trying again.'
      : e?.code === 'action_reauthentication_unqualified' ? 'Password verification is unavailable for this sign-in method.'
      : e?.code === 'status_receipt_invalid' ? 'The status receipt is invalid or expired. Contact support before taking any further action.'
      : e?.code === 'status_unavailable' ? 'Status is unavailable. Check again later with the saved receipt.'
      : e?.code === 'invalid_recovery_receipt' ? 'This device could not verify the saved receipt. Contact support.'
      : held && !state.canCheckStatus ? 'Could not verify receipt storage. Reopen this screen to check the saved receipt before continuing.'
      : held ? 'Could not verify the request. Check its status again before taking any further action.'
      : 'This action is unavailable or could not be confirmed.' });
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
    publish({ receipt, phase: receipt.disabled ? 'disabled' : 'ready', canCheckStatus: true, canConfirmDeletion,
      deletionAvailable: false, exportAvailable: false,
      message: receipt.disabled ? 'Account access is disabled. Erasure is still incomplete. Billing cancellation has not been performed.'
        : canConfirmDeletion ? 'Save the request ID below to check status on this device after signing out. Verify your password to disable account access.'
        : context.recoveryOnly ? 'This request is waiting for verification. Sign in to the original account to continue.'
        : 'This request is waiting for verification. Password confirmation is unavailable for this account or connection.' });
    if (receipt.disabled && context.isCurrent() && context.onAccessDisabled) {
      try { await context.onAccessDisabled(receipt); }
      catch { publish({ message: 'Account access is disabled. Device cleanup could not be confirmed. Erasure remains incomplete.' }); }
    }
  }
  return {
    snapshot: (): LifecycleState => current() ? state : { ...state, phase: 'disposed', receipt: null, available: false,
      exportAvailable: false, deletionAvailable: false, canCheckStatus: false, canConfirmDeletion: false, exportStatus: 'none', message: '' },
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
            publish({ canCheckStatus: true, phase: 'unknown', message: 'A retained deletion request needs a status check before any further action.' });
            return;
          }
          if (context.recoveryOnly || !context.receipts.dispatchPrepared) {
            publish({ phase: 'unavailable', message: 'This request was not sent. Sign in to the original account to continue.' });
            return;
          }
        }
      }
      if (context.recoveryOnly) {
        publish({ phase: 'error', message: 'No deletion receipt was found for this account on this device.' });
        return;
      }
      const settings = await context.api.settings();
      if (!current()) return;
      const available = availableSettings(settings, context.accountId) && context.actionsQualified === true;
      const deletionAvailable = available && !!context.receipts && !!context.createReceipt && !!context.onAccessDisabled;
      initialized = true;
      publish({ available, phase: available ? 'ready' : 'unavailable', exportAvailable: available && !recovery && !!context.deliverExport,
        deletionAvailable, message: deletionAvailable && recovery ? 'This request was not sent. Choose Start deletion request to send it.'
          : deletionAvailable ? 'Review what happens before continuing.'
          : 'Account deletion requires a supported service, password sign-in and secure receipt storage.' });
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
        publish({ phase: 'pending', message: 'Retaining a deletion recovery receipt…' });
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
        publish({ phase: 'pending', message: 'Verifying account deletion…' });
        sent = true;
        const grant = grantReceipt(await context.api.grant('account_delete', password), 'account_delete', Date.now());
        if (!current()) return;
        if (context.actionsQualified !== true) throw new LifecycleError('action_reauthentication_unqualified');
        const { requestId } = recovery;
        held = true;
        await accept(await context.api.confirm(requestId, grant), 'confirm', requestId);
      }, () => sent);
    },
    checkStatus: () => run(async () => {
      if (!recovery || !state.canCheckStatus) return;
      const { requestId } = recovery;
      held = true;
      publish({ phase: 'pending', canConfirmDeletion: false, message: 'Checking deletion status…' });
      await accept(await context.api.status(recovery), 'status', requestId);
    }),
    dispose() { disposed = true; recovery = null; state = { ...state, receipt: null }; listeners.clear(); },
  };
}
export type AccountLifecycleController = ReturnType<typeof createAccountLifecycleController>;
