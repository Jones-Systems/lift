import { Platform } from 'react-native';
import * as Crypto from 'expo-crypto';
import * as SecureStore from 'expo-secure-store';
import { LifecycleError, recoveryReceipt, UUID, type ExportReceipt, type RecoveryReceipt } from './contracts';
import type { ReceiptStore } from './controller';

/** Sharing a file is only built for iPhone. Elsewhere there is no export to offer. */
export const nativeExportDelivery = Platform.OS === 'ios'
  ? async (receipt: ExportReceipt) => (await import('./exportFile')).shareExport(receipt) : undefined;

// This queue protects same-key writes within this JavaScript runtime, not across native processes.
const receiptWrites = new Map<string, Promise<void>>();
function serializeReceiptWrite<T>(key: string, write: () => Promise<T>): Promise<T> {
  const result = (receiptWrites.get(key) ?? Promise.resolve()).then(write);
  const settled = result.then(() => undefined, () => undefined);
  receiptWrites.set(key, settled);
  void settled.then(() => {
    if (receiptWrites.get(key) === settled) receiptWrites.delete(key);
  });
  return result;
}

const options = { keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY };
const storageError = () => new LifecycleError('receipt_storage_unconfirmed');
async function selectionKey(baseURL: string, requestId: string) {
  const digest = await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, JSON.stringify([baseURL, requestId.toLowerCase()]));
  return `form.lifecycle.selection.${digest}`;
}

// An explicit request ID locates one account on this device. The secret stays
// exclusively in its original endpoint/account receipt, never in a directory.
async function retainSelection({ baseURL, requestId, accountId }: RecoveryReceipt) {
  const key = await selectionKey(baseURL, requestId);
  const binding = JSON.stringify({ baseURL, requestId, accountId });
  await serializeReceiptWrite(key, async () => {
    const previous = await SecureStore.getItemAsync(key, options);
    if (previous === binding) return;
    if (previous !== null) throw storageError();
    await SecureStore.setItemAsync(key, binding, options);
    if (await SecureStore.getItemAsync(key, options) !== binding) throw storageError();
  });
}

export async function readNativeRecoveryReceipt(baseURL: string, requestId: string): Promise<RecoveryReceipt | null> {
  if (Platform.OS === 'web' || !UUID.test(requestId) || !await SecureStore.isAvailableAsync()) return null;
  const scope = baseURL.replace(/\/$/, '');
  const key = await selectionKey(scope, requestId);
  const value = await SecureStore.getItemAsync(key, options);
  if (!value) return null;
  const binding = JSON.parse(value);
  if (binding?.baseURL !== scope || typeof binding.accountId !== 'string' || !binding.accountId.trim()
    || typeof binding.requestId !== 'string' || binding.requestId.toLowerCase() !== requestId.toLowerCase()) return null;
  const custody = await nativeReceiptCustody(binding.accountId, scope);
  const stored = await custody?.receipts.load();
  if (!stored) return null;
  const receipt = recoveryReceipt(stored, binding.accountId, scope);
  return receipt.requestId === binding.requestId && !receipt.dispatch ? receipt : null;
}

export async function nativeReceiptCustody(accountId: string, baseURL: string): Promise<{
  receipts: ReceiptStore; createReceipt(): Promise<RecoveryReceipt>;
} | null> {
  if (Platform.OS === 'web' || !await SecureStore.isAvailableAsync()) return null;
  const scope = baseURL.replace(/\/$/, '');
  const digest = await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, JSON.stringify([scope, accountId]));
  const key = `form.lifecycle.receipt.${digest}`;
  return {
    receipts: {
      async load() {
        // A newly opened view must not see a tentative commit that a disposed
        // view is still restoring. The queue ends when dispatch starts.
        await receiptWrites.get(key);
        const value = await SecureStore.getItemAsync(key, options);
        return value === null ? null : recoveryReceipt(JSON.parse(value), accountId, scope);
      },
      async save(receipt) {
        recoveryReceipt(receipt, accountId, scope);
        const serialized = JSON.stringify(receipt);
        return serializeReceiptWrite(key, async () => {
          const previous = await SecureStore.getItemAsync(key, options);
          if (previous !== null && previous !== serialized) throw new Error('Receipt replacement is unavailable');
          await SecureStore.setItemAsync(key, serialized, options);
        });
      },
      async discard(receipt) {
        const expected = JSON.stringify(recoveryReceipt(receipt, accountId, scope));
        await serializeReceiptWrite(key, async () => {
          const value = await SecureStore.getItemAsync(key, options);
          if (value === null || JSON.stringify(recoveryReceipt(JSON.parse(value), accountId, scope)) !== expected) throw storageError();
          await SecureStore.deleteItemAsync(await selectionKey(scope, receipt.requestId), options);
          await SecureStore.deleteItemAsync(key, options);
          if (await SecureStore.getItemAsync(key, options) !== null) throw storageError();
        });
      },
      async retainSelection(receipt) {
        const expected = recoveryReceipt(receipt, accountId, scope);
        const value = await SecureStore.getItemAsync(key, options);
        if (expected.dispatch || !value || JSON.stringify(recoveryReceipt(JSON.parse(value), accountId, scope)) !== JSON.stringify(expected))
          throw storageError();
        await retainSelection(expected);
      },
      async dispatchPrepared(receipt, start) {
        const prepared = recoveryReceipt(receipt, accountId, scope);
        const { dispatch, ...committed } = prepared;
        if (dispatch !== 'prepared') throw storageError();
        const { result } = await serializeReceiptWrite(key, async () => {
          const original = JSON.stringify(prepared);
          if (await SecureStore.getItemAsync(key, options) !== original) throw storageError();
          await retainSelection(committed);
          // Consume the marker before dispatch. A crash after this write is
          // ambiguous. Only a synchronous refusal to start proves no effect.
          const serialized = JSON.stringify(committed);
          await SecureStore.setItemAsync(key, serialized, options);
          if (await SecureStore.getItemAsync(key, options) !== serialized) throw storageError();
          const result = start(committed);
          if (result !== null) return { result };
          await SecureStore.setItemAsync(key, original, options);
          if (await SecureStore.getItemAsync(key, options) !== original) throw storageError();
          throw new LifecycleError('session_changed');
        });
        return result;
      },
    },
    async createReceipt() {
      const bytes = await Crypto.getRandomBytesAsync(32);
      const statusSecret = Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('');
      return { accountId, baseURL: scope, requestId: Crypto.randomUUID(), commandKey: Crypto.randomUUID(), statusSecret };
    },
  };
}
