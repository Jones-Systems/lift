// What account deletion clears from this phone for Apple Health: the phone reader's own files, which can hold values
// that were read but not sent. Apple Health itself and its permissions are never changed.
import { bindHealthKitNative } from '../native/healthKit';
import type { FormHealthQueryNative } from '../native/healthKit.types';
import { healthDeviceStore, type HealthDeviceStore } from './device';

/** False when this build has no phone reader to ask. */
async function eraseReading(accountId: string): Promise<boolean> {
  const { module } = bindHealthKitNative();
  if (!module) return false;
  await (module as FormHealthQueryNative).eraseAccountPositions(accountId, 'account_deleted');
  return true;
}

/**
 * Goes by account, so a saved record that is missing or unreadable cannot hide files that are still here. It can be
 * repeated: the record stays until they are gone. Without a phone reader, a record means files may be here, so it rejects.
 */
export async function clearHealthReading(accountId: string, store: HealthDeviceStore = healthDeviceStore(accountId), erase = eraseReading): Promise<void> {
  if (!await erase(accountId) && await store.load() !== null) throw new Error('health_native_unavailable');
  await store.save(null);
}
