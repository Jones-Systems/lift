// What account deletion clears from this phone for Apple Health: the phone reader's own files, which can hold values
// that were read but not sent. Apple Health itself and its permissions are never changed.
import { bindHealthKitNative } from '../native/healthKit';
import type { FormHealthQueryNative, HealthKitIdentity } from '../native/healthKit.types';
import { healthDeviceStore, identityOf, type HealthDeviceStore } from './device';

async function eraseReading(identity: HealthKitIdentity, key: string): Promise<void> {
  const { module } = bindHealthKitNative();
  if (!module) throw new Error('health_native_unavailable');
  await (module as FormHealthQueryNative).eraseQueryPosition(identity, key);
}

/** Works after an interrupted read too, and can be repeated: the record stays until the phone reader's files are gone. */
export async function clearHealthReading(accountId: string, store: HealthDeviceStore = healthDeviceStore(accountId), erase = eraseReading): Promise<void> {
  const record = await store.load(), identity = record && identityOf(record);
  if (identity) await erase(identity, record!.disconnectKey ?? record!.connectKey);
  await store.save(null);
}
