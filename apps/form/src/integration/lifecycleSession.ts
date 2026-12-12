import { createLifecycleApi } from '../account-lifecycle/api';
import { availableSettings, LifecycleError, recoveryReceipt, type DeletionReceipt, type RecoveryReceipt } from '../account-lifecycle/contracts';
import type { LifecycleContext, ReceiptStore } from '../account-lifecycle/controller';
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
      await loaded.receipts.save(recoveryReceipt(receipt, accountId, baseURL));
      assertCurrent();
    } : denied,
  };
  return {
    receipts,
    canWrite: () => writable && typeof loaded?.createReceipt === 'function' && typeof loaded.receipts.save === 'function',
    verified: () => verified,
    async createReceipt() {
      assertCurrent();
      if (!writable || !loaded?.createReceipt || verified) throw new LifecycleError('receipt_storage_unconfirmed');
      const receipt = await loaded.createReceipt();
      assertCurrent();
      return recoveryReceipt(receipt, accountId, baseURL);
    },
  };
}

export function createLifecycleRecovery(options: {
  selection: LifecycleRecoverySelection | null;
  receiptCustody?: LifecycleReceiptCustody;
  fetcher?: typeof fetch;
}) {
  if (!options.selection?.accountId || !options.selection.baseURL || !options.selection.sessionKey) return null;
  const selection = Object.freeze({ ...options.selection, baseURL: endpoint(options.selection.baseURL) });
  let disposed = false, expired = false;
  const current = () => {
    if (!selection.isCurrent()) expired = true;
    return !disposed && !expired;
  };
  const api = createLifecycleApi({ baseURL: selection.baseURL, request: denied }, options.fetcher);
  const context: LifecycleContext = Object.freeze({
    accountId: selection.accountId, sessionKey: selection.sessionKey, isCurrent: current, actionsQualified: false,
    recoveryOnly: true,
    receipts: lazyReceipts(selection.accountId, selection.baseURL, options.receiptCustody, current)?.receipts,
    api: Object.freeze({ ...api, settings: denied, grant: denied, export: denied, initiate: denied, confirm: denied,
      async status(receipt: RecoveryReceipt) {
        if (!current()) throw changed();
        if (receipt.accountId !== selection.accountId || receipt.baseURL !== selection.baseURL) throw changed();
        const result = await api.status(receipt);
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
    if (!auth.isCurrent() || !shell.isCurrent() || !shell.voiceScope.isCurrent()) expired = true;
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
      const failures: string[] = [];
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
        ]);
      } catch { failures.push('account_custody'); }
      cleanup = Object.freeze({ status: failures.length ? 'incomplete' : 'complete', failedSteps: Object.freeze(failures) });
      subscription.remove();
      if (failures.length) reject(new LifecycleError('device_cleanup_incomplete'));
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
  let qualified = false;
  const settings = async () => {
    qualified = false;
    const value = await apiClient.settings();
    if (!current()) throw changed();
    if (accountClosureEnabled && custody?.canWrite() && availableSettings(value, accountId)) {
      const methods = (value as { identity?: { signInMethods?: unknown } }).identity?.signInMethods;
      qualified = Array.isArray(methods) && methods.includes('emailPassword');
    }
    return value;
  };
  const guardedApi: LifecycleContext['api'] = {
    baseURL, settings, export: denied,
    async initiate(receipt) {
      const saved = custody?.verified();
      if (!qualified || !saved || saved.requestId !== receipt.requestId || saved.statusSecret !== receipt.statusSecret ||
        saved.commandKey !== receipt.commandKey || receipt.accountId !== accountId || receipt.baseURL !== baseURL) return denied();
      return apiClient.initiate(saved);
    },
    async grant(purpose, password) {
      if (!qualified || !custody?.verified() || purpose !== 'account_delete') return denied();
      return apiClient.grant(purpose, password);
    },
    async confirm(requestId, grant) {
      if (!qualified || custody?.verified()?.requestId !== requestId) return denied();
      return apiClient.confirm(requestId, grant);
    },
    async status(receipt) {
      if (!current() || receipt.accountId !== accountId || receipt.baseURL !== baseURL) throw changed();
      const result = await apiClient.status(receipt);
      if (!current()) throw changed();
      return result;
    },
  };
  const context: LifecycleContext = Object.freeze({ accountId, sessionKey, isCurrent: current,
    api: Object.freeze(guardedApi), get actionsQualified() { return qualified && current(); }, onAccessDisabled,
    receipts: custody?.receipts,
    ...(accountClosureEnabled && custody ? {
      createReceipt: async () => qualified ? custody.createReceipt() : denied(),
      refreshDeletionAccess: async () => { await settings(); return qualified; },
    } : {}) });
  return {
    context, accountClosureEnabled,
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
