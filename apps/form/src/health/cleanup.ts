// What account deletion clears from this phone for Apple Health: the phone's own reading position, which can hold a page
// that was read but not sent. Apple Health itself and its permissions are never changed.
import { LifecycleError } from '../account-lifecycle/contracts';
import { bindHealthKitNative } from '../native/healthKit';
import type { FormHealthQueryNative } from '../native/healthKit.types';
import { healthDeviceStore, type HealthDeviceRecord, type HealthDeviceStore } from './device';

type Journal = NonNullable<HealthDeviceRecord['journal']>;
async function forgetReading({ context, journalId, serial }: Journal, key: string): Promise<void> {
  const { module } = bindHealthKitNative();
  if (!module) throw new Error('health_native_unavailable');
  await (module as FormHealthQueryNative).forgetQueryContext(context, journalId, serial, key);
}

/** After an interrupted read, only the open account can say where the phone stopped. So it has to finish before the account closes. */
export async function assertHealthReadingSettled(accountId: string, store: HealthDeviceStore = healthDeviceStore(accountId)): Promise<void> {
  if ((await store.load())?.reading) throw new LifecycleError('health_reading_unfinished');
}

/** Can be repeated: the record, and with it the key, stays until the reading position is gone. */
export async function clearHealthReading(accountId: string, store: HealthDeviceStore = healthDeviceStore(accountId), forget = forgetReading): Promise<void> {
  const record = await store.load();
  if (record?.journal) await forget(record.journal, record.disconnectKey ?? record.connectKey);
  await store.save(null);
}
