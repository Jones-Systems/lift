import * as Crypto from 'expo-crypto';
import * as SecureStore from 'expo-secure-store';
import type { StoreKitAccountBinding } from '../native/storeKit.types';

export type Attempt = Readonly<{ productId: string; requestId: string }>;
type Marker = Attempt & Readonly<{ scope: string; recoveryKey: string; phase: 'unissued' | 'recovering' }>;
export const attemptKey = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const options = { keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY };
const unavailable = () => new Error('dispatch_recovery_unavailable');

// A replacement controller must never recover a marker the original controller can still consume.
const operations = new Map<string, Promise<void>>();
function serialize<T>(scope: string, operation: () => Promise<T>): Promise<T> {
  const result = (operations.get(scope) ?? Promise.resolve()).then(operation);
  const settled = result.then(() => {}, () => {});
  operations.set(scope, settled);
  void settled.then(() => { if (operations.get(scope) === settled) operations.delete(scope); });
  return result;
}

export function dispatchRecovery(endpoint: string, account: StoreKitAccountBinding, bundleId: string) {
  const binding = JSON.stringify(['Sandbox', endpoint, account.accountId, account.appAccountToken, bundleId]);
  async function open() {
    if (!endpoint || !await SecureStore.isAvailableAsync()) throw unavailable();
    const scope = await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, binding);
    if (!/^[a-f0-9]{64}$/.test(scope)) throw unavailable();
    const key = 'form.apple.unissued.v1.' + scope;
    const read = () => SecureStore.getItemAsync(key, options);
    async function write(value: string | null) {
      if (value === null) await SecureStore.deleteItemAsync(key, options);
      else await SecureStore.setItemAsync(key, value, options);
      if (await read() !== value) throw unavailable();
    }
    return { scope, read, write };
  }

  return {
    async recover(allowed: ReadonlySet<string>, release: (attempt: Attempt, recoveryKey: string) => Promise<void>) {
      return serialize(binding, async () => {
        const slot = await open();
        const raw = await slot.read();
        if (raw === null) return false;
        const marker: Marker = JSON.parse(raw);
        if (!marker || marker.scope !== slot.scope || Object.keys(marker).length !== 5 ||
          (marker.phase !== 'unissued' && marker.phase !== 'recovering') ||
          !allowed.has(marker.productId) || typeof marker.requestId !== 'string' || !attemptKey.test(marker.requestId) ||
          typeof marker.recoveryKey !== 'string' || !attemptKey.test(marker.recoveryKey) ||
          marker.requestId.toLowerCase() === marker.recoveryKey.toLowerCase()) throw unavailable();
        // Claim the attempt before sending. Even a lost recovery reply must fence a late dispatch reply.
        const claimed = JSON.stringify({ ...marker, phase: 'recovering' });
        if (raw !== claimed) await slot.write(claimed);
        await release({ productId: marker.productId, requestId: marker.requestId }, marker.recoveryKey);
        if (await slot.read() !== claimed) throw unavailable();
        await slot.write(null);
        return true;
      });
    },
    forAttempt(attempt: Attempt, recoveryKey: string) {
      let retained: { slot: Awaited<ReturnType<typeof open>>; marker: string } | undefined;
      let consuming = false;
      return {
        async dispatch(send: () => Promise<void>, current: () => boolean) {
          const slot = await open();
          const marker = JSON.stringify({ scope: slot.scope, ...attempt, recoveryKey, phase: 'unissued' });
          const { response } = await serialize(binding, async () => {
            if (!current()) throw unavailable();
            // Only a fresh, confirmed server reservation can supersede an older preparation.
            retained = { slot, marker };
            await slot.write(marker);
            if (!current()) { await slot.write(null); throw unavailable(); }
            return { response: send() };
          });
          // The next sign-in can claim the unused attempt while the old network response is outstanding.
          await response;
          await serialize(binding, async () => {
            if (await slot.read() !== marker || !current()) throw unavailable();
            // No native call until deletion has been read back. A crash after deletion is ambiguous.
            consuming = true;
            await slot.write(null);
          });
        },
        abandon(cancel: () => Promise<void>, authenticated: () => boolean) {
          return serialize(binding, async () => {
            try {
              // The final presentation/session check can fail during the asynchronous handoff.
              if (retained && consuming && await retained.slot.read() === null) await retained.slot.write(retained.marker);
            } finally {
              // Storage failure must not prevent the original actor from releasing a known unused attempt.
              if (authenticated()) {
                await cancel();
                if (retained && await retained.slot.read() === retained.marker) await retained.slot.write(null);
              }
            }
          });
        },
      };
    },
  };
}
