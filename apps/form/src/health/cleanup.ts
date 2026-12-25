// What account deletion clears from this phone for Apple Health: the phone reader's own files, which can hold values
// that were read but not sent. Apple Health itself and its permissions are never changed.
import { bindHealthKitNative } from '../native/healthKit';
import type { FormHealthQueryNative } from '../native/healthKit.types';
import { healthDeviceStore, identityOf, type HealthDeviceRecord, type HealthDeviceStore } from './device';

export type HealthEraser = Pick<FormHealthQueryNative, 'eraseQueryPosition' | 'eraseAccountPositions'>;

/**
 * Clears the saved connection's files, then any others that are proved to be this account's. A record that is missing or
 * unreadable can't hide them. It rejects while some may be left, and can be repeated: the record stays until they are gone.
 */
export async function clearHealthReading(accountId: string, store: Pick<HealthDeviceStore, 'load' | 'save'> = healthDeviceStore(accountId),
  native = bindHealthKitNative().module as HealthEraser | null): Promise<void> {
  let record: HealthDeviceRecord | null = null, unreadable = false;
  try { record = await store.load(); } catch (error) {
    if ((error as { code?: unknown } | null)?.code !== 'health_record_unreadable') throw error;
    unreadable = true;
  }
  if (native) {
    const identity = record && identityOf(record);
    if (identity) await native.eraseQueryPosition(identity, record!.disconnectKey ?? record!.connectKey);
    await native.eraseAccountPositions(accountId, 'account_deleted');
  } else if (record || unreadable) throw new Error('health_native_unavailable');
  await store.save(null);
}
