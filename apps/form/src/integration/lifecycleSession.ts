import { createLifecycleApi } from '../account-lifecycle/api';
import { availableSettings, DeviceCleanupError, LifecycleError, type DevicePart, type DeletionMethod, recoveryReceipt, UUID, type DeletionReceipt, type ExportReceipt, type RecoveryReceipt } from '../account-lifecycle/contracts';
import type { LifecycleContext, ReceiptStore } from '../account-lifecycle/controller';
import { createAccountExport } from '../account-lifecycle/wholeExport';
import type { AccountSettings } from '../api/settings';
import type { FormTransport } from '../api/transport';
import type { LocalTeardownResult } from '../voice-coaching/contracts';
import type { SharedVoiceScope } from './sharedVoice';

type LifecycleTransport = Pick<FormTransport, 'baseURL' | 'request' | 'captureAuthContext' | 'subscribeAuthChanges' | 'captureRevokedSessionClear'>;
export type LifecycleReceiptCustody = (accountId: string, baseURL: string) => Promise<{
  receipts: ReceiptStore; createReceipt?(): Promise<RecoveryReceipt>;
} | null>;
export type LifecycleShellBinding = Readonly<{
  accountId: string; sessionKey: string; voiceScope: SharedVoiceScope;
  isCurrent(): boolean;
  claimAccessDisabled(): { isCurrent(): boolean; disposeSpeech(): Promise<void> };
}>;
export type LifecycleRecoverySelection = Readonly<{
  accountId: string; baseURL: string; sessionKey: string;
  requestId?: string;
  isCurrent(): boolean;
}>;
export type LifecycleCleanup = Readonly<{ status: 'not_started' | 'pending' | 'complete' | 'incomplete'; failedSteps: readonly string[] }>;
const changed = () => new LifecycleError('session_changed');
const denied = async (): Promise<never> => { throw new LifecycleError('lifecycle_action_unavailable'); };
const endpoint = (value: string) => value.replace(/\/$/, '');
function lazyReceipts(accountId: string, baseURL: string, custody: LifecycleReceiptCustody | undefined, current: () => boolean,
  writable = false) {
  if (!custody) return undefined;
  let retained: ReturnType<LifecycleReceiptCustody> | undefined;
  let loaded: Awaited<ReturnType<LifecycleReceiptCustody>> = null;
  let verified: RecoveryReceipt | null = null;
  let readyToSend: RecoveryReceipt | null = null;
  const assertCurrent = () => { if (!current()) throw changed(); };
  const receipts: ReceiptStore = {
    async load() {
      assertCurrent();
      retained ??= custody(accountId, baseURL);
      const result = await retained;
      assertCurrent();
      if (!result) return null;
      const value = await result.receipts.load();
      assertCurrent();
      verified = value === null ? null : Object.freeze(recoveryReceipt(value, accountId, baseURL));
      loaded = result;
      return verified;
    },
    save: writable ? async receipt => {
      assertCurrent();
      if (!loaded?.createReceipt || verified) throw new LifecycleError('receipt_storage_unconfirmed');
      const candidate = recoveryReceipt(receipt, accountId, baseURL);
      await loaded.receipts.save(candidate);
      assertCurrent();
      if (!candidate.dispatch && !loaded.receipts.dispatchPrepared) readyToSend = candidate;
    } : denied,
    get dispatchPrepared() {
      const store = loaded?.receipts;
      if (!writable || !store?.dispatchPrepared) return undefined;
      const dispatch: NonNullable<ReceiptStore['dispatchPrepared']> = async (receipt, start) => {
        assertCurrent();
        if (verified?.dispatch !== 'prepared' || JSON.stringify(verified) !== JSON.stringify(receipt))
          throw new LifecycleError('receipt_storage_unconfirmed');
        return store.dispatchPrepared!(receipt, committed => {
          if (!current()) return null;
          const { dispatch, ...expected } = receipt;
          const saved = Object.freeze(recoveryReceipt(committed, accountId, baseURL));
          if (dispatch !== 'prepared' || JSON.stringify(saved) !== JSON.stringify(expected)) return null;
          verified = readyToSend = saved;
          try {
            const result = start(saved);
            if (result === null) verified = receipt;
            return result;
          } finally { readyToSend = null; }
        });
      };
      return dispatch;
    },
    get discard() {
      const store = loaded?.receipts;
      if (!writable || !store?.discard) return undefined;
      return async (receipt: RecoveryReceipt) => {
        assertCurrent();
        if (!verified || verified.dispatch || JSON.stringify(verified) !== JSON.stringify(receipt)) throw new LifecycleError('receipt_storage_unconfirmed');
        await store.discard!(receipt);
        verified = readyToSend = null;
        assertCurrent();
      };
    },
  };
  return {
    receipts,
    canWrite: () => writable && typeof loaded?.createReceipt === 'function' && typeof loaded.receipts.save === 'function',
    verified: () => verified,
    consumeInitiation(receipt: RecoveryReceipt) {
      if (!readyToSend || !verified || verified.dispatch || JSON.stringify(readyToSend) !== JSON.stringify(verified) ||
        JSON.stringify(recoveryReceipt(receipt, accountId, baseURL)) !== JSON.stringify(verified)) return null;
      readyToSend = null;
      return verified;
    },
    async retainSelection() {
      assertCurrent();
      if (writable && verified && !verified.dispatch) await loaded?.receipts.retainSelection?.(verified);
      assertCurrent();
    },
    async createReceipt() {
      assertCurrent();
      if (!writable || !loaded?.createReceipt || verified) throw new LifecycleError('receipt_storage_unconfirmed');
      const receipt = await loaded.createReceipt();
      assertCurrent();
      return recoveryReceipt(receipt, accountId, baseURL);
    },
  };
}

/** Removes what the app stored on this device for an account that is now deleted. */
export type ClearDeviceData = (accountId: string, baseURL: string) => Promise<void>;
/** Notes what that will be, before the account closes and its workouts can no longer be listed. */
export type PrepareDeviceData = (accountId: string, baseURL: string, workouts: readonly { id: string; status: string }[]) => Promise<void>;
const prepareDevice: PrepareDeviceData = async (accountId, ...scope) => {
  await (await import('../features/training/pendingSets')).preparePendingSetsCleanup(accountId, ...scope);
};
async function listWorkouts(request: (path: string) => Promise<unknown>): Promise<{ id: string; status: string }[]> {
  const workouts: { id: string; status: string }[] = [], pages = new Set<string>();
  for (let before: string | null = null; ;) {
    const page = await request('/v1/history?limit=50' + (before ? `&before=${encodeURIComponent(before)}` : '')) as { items?: unknown; nextBefore?: unknown } | null;
    if (!Array.isArray(page?.items) || (page.nextBefore !== null && typeof page.nextBefore !== 'string')) throw new LifecycleError('device_data_unlisted');
    for (const { id, status } of page.items as { id?: unknown; status?: unknown }[]) {
      if (typeof id !== 'string' || typeof status !== 'string') throw new LifecycleError('device_data_unlisted');
      workouts.push({ id, status });
    }
    before = page.nextBefore;
    if (!before) return workouts;
    if (pages.has(before)) throw new LifecycleError('device_data_unlisted');
    pages.add(before);
  }
}
/** Cancels every reminder this app scheduled, and rejects unless the phone accepted it. */
export type CancelReminders = () => Promise<void>;
const cancelNativeReminders: CancelReminders = async () => (await import('../reminders/native')).createNativeReminders().cancelAll();
// Every part is tried, whatever happens to the others, and every part can be repeated.
const clearDevice = (cancelReminders: CancelReminders = cancelNativeReminders): ClearDeviceData => async (accountId, baseURL) => {
  const [sets, ...rest] = await Promise.allSettled([
    import('../features/training/pendingSets').then(sets => sets.clearPendingSets(accountId, baseURL)),
    import('../reminders/choices').then(reminders => reminders.createReminderChoices().clear(accountId)),
    cancelReminders(),
    import('../health/cleanup').then(health => health.clearHealthReading(accountId)),
    import('../features/baseline/store').then(baseline => baseline.createBaselineStore().clear(accountId)),
  ]);
  const left: DevicePart[] = (['times', 'reminders', 'health', 'baseline'] as const).filter((_, index) => rest[index]!.status === 'rejected');
  if (sets.status === 'rejected') left.unshift('sets');
  else if (!sets.value) left.push('unlistedSets');
  if (left.length) throw new DeviceCleanupError(left);
};

/** Called only for an explicit request-ID submission from the signed-out route. */
export async function openSignedOutLifecycleRecovery(options: {
  api: Pick<FormTransport, 'baseURL' | 'captureAuthContext'>;
  requestId: string;
  sessionKey: string;
  isCurrent(): boolean;
  readReceipt?: (baseURL: string, requestId: string) => Promise<RecoveryReceipt | null>;
  clearDeviceData?: ClearDeviceData;
  fetcher?: typeof fetch;
}) {
  const { api, sessionKey, isCurrent, fetcher } = options;
  if (!sessionKey?.trim() || typeof options.requestId !== 'string') return null;
  const requestId = options.requestId.trim().toLowerCase();
  if (!UUID.test(requestId) || !isCurrent() || !api.baseURL) return null;
  const baseURL = endpoint(api.baseURL);
  const auth = api.captureAuthContext();
  const current = () => isCurrent() && endpoint(api.baseURL) === baseURL && auth.isCurrent();
  try {
    const read = options.readReceipt ?? (await import('../account-lifecycle/native')).readNativeRecoveryReceipt;
    if (!current()) return null;
    const value = await read(baseURL, requestId);
    if (!current() || !value?.accountId?.trim()) return null;
    const receipt = Object.freeze(recoveryReceipt(value, value.accountId, baseURL));
    if (receipt.dispatch || receipt.requestId.toLowerCase() !== requestId) return null;
    return createLifecycleRecovery({
      selection: { accountId: receipt.accountId, baseURL, sessionKey, requestId: receipt.requestId, isCurrent: current },
      receiptCustody: async () => ({ receipts: { load: async () => receipt, save: denied } }),
      fetcher, clearDeviceData: options.clearDeviceData ?? clearDevice(),
    });
  } catch {
    // A missing record, invalid binding and denied device access look alike.
    return null;
  }
}

export function createLifecycleRecovery(options: {
  selection: LifecycleRecoverySelection | null;
  receiptCustody?: LifecycleReceiptCustody;
  fetcher?: typeof fetch;
  clearDeviceData?: ClearDeviceData;
}) {
  const { clearDeviceData } = options;
  if (!options.selection?.accountId || !options.selection.baseURL || !options.selection.sessionKey) return null;
  const selection = Object.freeze({ ...options.selection, baseURL: endpoint(options.selection.baseURL) });
  let disposed = false, expired = false;
  const current = () => {
    if (!selection.isCurrent()) expired = true;
    return !disposed && !expired;
  };
  const api = createLifecycleApi({ baseURL: selection.baseURL, request: denied }, options.fetcher);
  const custody = lazyReceipts(selection.accountId, selection.baseURL, options.receiptCustody, current);
  const context: LifecycleContext = Object.freeze({
    accountId: selection.accountId, sessionKey: selection.sessionKey, isCurrent: current, actionsQualified: false,
    recoveryOnly: true,
    receipts: custody?.receipts,
    // The app may have closed before it could clear this after the confirmation.
    ...(clearDeviceData ? { onAccessDisabled: () => clearDeviceData(selection.accountId, selection.baseURL) } : {}),
    api: Object.freeze({ ...api, settings: denied, challenge: denied, proofGrant: denied, grant: denied, export: denied, initiate: denied, confirm: denied,
      async status(receipt: RecoveryReceipt) {
        if (!current()) throw changed();
        if (receipt.accountId !== selection.accountId || receipt.baseURL !== selection.baseURL || receipt.dispatch) throw changed();
        const selected = selection.requestId ? custody?.verified() : receipt;
        if (!selected || selected.requestId !== receipt.requestId || selected.statusSecret !== receipt.statusSecret ||
          selected.commandKey !== receipt.commandKey || (selection.requestId && selected.requestId !== selection.requestId)) throw changed();
        const result = await api.status(selected);
        if (!current()) throw changed();
        return result;
      } }),
  });
  return { context, dispose() { disposed = true; } };
}

export function createLifecycleSession(options: {
  api: LifecycleTransport;
  shell: LifecycleShellBinding;
  receiptCustody?: LifecycleReceiptCustody;
  accountClosure?: boolean;
  captureResources(): () => Promise<void>;
  stopAudio(): Promise<LocalTeardownResult>;
  prepareDeviceData?: PrepareDeviceData;
  clearDeviceData?: ClearDeviceData;
  /** The owner of the reminder schedule, so its own unfinished writes cannot put a reminder back. */
  cancelReminders?: CancelReminders;
  /** Hands a finished export to the person. Without it, this device can't export. */
  deliverExport?: (receipt: ExportReceipt) => Promise<'delivered' | 'cancelled'>;
  fetcher?: typeof fetch;
}) {
  const { api, receiptCustody, captureResources, stopAudio, fetcher } = options;
  const shell = Object.freeze({ ...options.shell });
  if (!shell.accountId || !shell.sessionKey || shell.voiceScope.account.accountId !== shell.accountId ||
    shell.voiceScope.account.authSessionId !== shell.sessionKey) throw new LifecycleError('lifecycle_scope_invalid');
  const accountId = shell.accountId, sessionKey = shell.sessionKey, baseURL = endpoint(api.baseURL);
  const auth = api.captureAuthContext();
  const clearRevokedSession = api.captureRevokedSessionClear(auth);
  let disposed = false, foreignAuth = false, expired = false;
  let cleanup: LifecycleCleanup = Object.freeze({ status: 'not_started', failedSteps: [] });
  let teardown: Promise<void> | undefined;
  let lastDisabledReceipt: DeletionReceipt | undefined;
  const current = () => {
    if (!auth.isCurrent() || !shell.isCurrent() || !shell.voiceScope.isCurrent() || endpoint(api.baseURL) !== baseURL) expired = true;
    return !disposed && !expired;
  };
  const subscription = api.subscribeAuthChanges(source => { if (source !== auth) foreignAuth = true; });
  const onAccessDisabled = (receipt?: DeletionReceipt): Promise<void> => {
    if (teardown) return teardown;
    if (!current() || foreignAuth) return Promise.reject(changed());
    if (receipt?.disabled && receipt.requestId === custody?.verified()?.requestId) lastDisabledReceipt = receipt;
    cleanup = Object.freeze({ status: 'pending', failedSteps: [] });
    let resolve!: () => void, reject!: (error: unknown) => void;
    teardown = new Promise<void>((yes, no) => { resolve = yes; reject = no; });
    // Retain the result before the shell invalidates the authenticated controller's view.
    void (async () => {
      const failures: string[] = []; let device: unknown;
      try {
        const disposeResources = captureResources();
        const claim = shell.claimAccessDisabled();
        const owned = () => !foreignAuth && claim.isCurrent();
        const attempt = async (name: string, action: () => Promise<unknown>) => {
          try { if (!owned()) throw changed(); await action(); if (!owned()) throw changed(); }
          catch { failures.push(name); }
        };
        await Promise.all([
          attempt('resources', disposeResources),
          attempt('speech', () => claim.disposeSpeech()),
          attempt('audio', async () => { if ((await stopAudio()).status !== 'released') throw new LifecycleError('audio_cleanup_incomplete'); }),
          attempt('local_session', clearRevokedSession),
          attempt('device_data', async () => {
            try { await (options.clearDeviceData ?? clearDevice(options.cancelReminders))(accountId, baseURL); } catch (error) { device = error; throw error; }
          }),
        ]);
      } catch { failures.push('account_custody'); }
      cleanup = Object.freeze({ status: failures.length ? 'incomplete' : 'complete', failedSteps: Object.freeze(failures) });
      subscription.remove();
      if (failures.length) reject(failures.length === 1 && device ? device : new LifecycleError('device_cleanup_incomplete'));
      else resolve();
    })();
    return teardown;
  };
  const accountClosureEnabled = options.accountClosure === true && !!receiptCustody;
  const custody = lazyReceipts(accountId, baseURL, receiptCustody, current, accountClosureEnabled);
  const apiClient = createLifecycleApi({ baseURL, async request<T>(path: string, method?: string, body?: unknown, key?: string): Promise<T> {
    if (!current()) throw changed();
    const result = await api.request<T>(path, method, body, key);
    if (!current()) throw changed();
    return result;
  } }, fetcher);
  const accountExport = options.deliverExport ? createAccountExport({ api: apiClient, accountId, isCurrent: current, deliver: options.deliverExport }) : null;
  let qualified = false, exportOffered = false, method: DeletionMethod = 'password', activeAppleSubscription = false;
  const settings = async () => {
    qualified = false; exportOffered = false;
    const value = await apiClient.settings();
    if (!current()) throw changed();
    if (accountClosureEnabled && custody?.canWrite() && availableSettings(value, accountId)) {
      const { identity, stagedAccountLifecycle, capabilities } = value as Partial<AccountSettings>;
      const methods = identity?.signInMethods;
      const deletion = capabilities?.accountDeletion;
      method = deletion?.supported ? deletion.reauthentication ?? 'password' : 'password';
      qualified = Array.isArray(methods) && methods.length === 1 && methods[0] === (method === 'password' ? 'emailPassword' : method);
      activeAppleSubscription = deletion?.supported === true && deletion.activeAppleSubscription === true;
      exportOffered = method === 'password' && stagedAccountLifecycle?.export === true;
    }
    return value;
  };
  const guardedApi: LifecycleContext['api'] = {
    baseURL, settings, export: denied,
    async initiate(receipt) {
      const saved = qualified && custody?.consumeInitiation(receipt);
      if (!saved) return denied();
      return apiClient.initiate(saved);
    },
    async challenge(requestId, selected, resend) {
      const saved = custody?.verified();
      if (!qualified || !saved || saved.dispatch || saved.requestId !== requestId || selected !== method) return denied();
      return apiClient.challenge!(requestId, selected, resend);
    },
    async proofGrant(requestId, proof) {
      const saved = custody?.verified();
      if (!qualified || !saved || saved.dispatch || saved.requestId !== requestId || proof.method !== method) return denied();
      return apiClient.proofGrant!(requestId, proof);
    },
    async grant(purpose, password) {
      const saved = custody?.verified();
      if (!qualified || !saved || saved.dispatch || method !== 'password' || purpose !== 'account_delete') return denied();
      return apiClient.grant(purpose, password);
    },
    async confirm(requestId, grant) {
      const saved = custody?.verified();
      if (!qualified || !saved || saved.dispatch || saved.requestId !== requestId) return denied();
      return apiClient.confirm(requestId, grant, method);
    },
    async status(receipt) {
      if (!current() || receipt.dispatch || receipt.accountId !== accountId || receipt.baseURL !== baseURL) throw changed();
      const result = await apiClient.status(receipt);
      if (!current()) throw changed();
      return result;
    },
  };
  const context: LifecycleContext = Object.freeze({ accountId, sessionKey, isCurrent: current,
    get deletionMethod() { return method; }, get activeAppleSubscription() { return activeAppleSubscription; },
    api: Object.freeze(guardedApi), get actionsQualified() { return qualified && current(); }, onAccessDisabled,
    get accountExport() { return qualified && exportOffered && current() ? accountExport : null; },
    receipts: custody?.receipts,
    ...(accountClosureEnabled && custody ? {
      createReceipt: async () => qualified ? custody.createReceipt() : denied(),
      async prepareConfirmation() {
        if (!current()) throw changed();
        // The stored names use the address exactly as the workout screen does.
        await (options.prepareDeviceData ?? prepareDevice)(accountId, api.baseURL, await listWorkouts(path => api.request(path)));
        if (!current()) throw changed();
      },
      refreshDeletionAccess: async () => {
        await settings();
        // Older receipts need the device lookup bound before sign-in is disabled.
        if (qualified) await custody.retainSelection();
        return qualified;
      },
    } : {}) });
  return {
    context, accountClosureEnabled,
    accountExport,
    cleanupSnapshot: (): LifecycleCleanup => cleanup,
    recovery(selection: LifecycleRecoverySelection | null) {
      if (!selection || selection.accountId !== accountId || endpoint(selection.baseURL) !== baseURL || selection.sessionKey === sessionKey) return null;
      const recovery = createLifecycleRecovery({ selection, receiptCustody, fetcher });
      if (!recovery) return null;
      const recoveryContext: LifecycleContext = Object.freeze({ ...recovery.context, lastDisabledReceipt,
        async onAccessDisabled() {
          if (!recovery.context.isCurrent()) throw changed();
          if (!teardown) throw new LifecycleError('device_cleanup_unconfirmed');
          await teardown;
          if (!recovery.context.isCurrent()) throw changed();
        } });
      return { ...recovery, context: recoveryContext, cleanupSnapshot: () => cleanup };
    },
    dispose() { disposed = true; if (!teardown) subscription.remove(); },
  };
}
export type LifecycleHostSession = ReturnType<typeof createLifecycleSession>;
