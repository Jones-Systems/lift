import type { NativeSubscription } from './runtime';
import type { FormStoreKitNative, StoreKitProof } from './storeKit.types';

// Swift owns one update task. Order a replacement sign-in after the previous
// stop, even when cleanup ran while configure/startObserving was suspended.
const transitions = new WeakMap<FormStoreKitNative, Promise<void>>();
const owners = new WeakMap<FormStoreKitNative, NativeSubscription>();

export function createStoreKitObserver(
  native: FormStoreKitNative, productIds: readonly string[], current: () => boolean,
) {
  let subscription: NativeSubscription | undefined;
  let bundleId: string | undefined;
  let disposed = false;
  const assertCurrent = () => {
    if (disposed || !current()) throw new Error('session_changed');
  };
  function serialize<T>(operation: () => Promise<T>): Promise<T> {
    const next = (transitions.get(native) ?? Promise.resolve()).then(operation);
    transitions.set(native, next.then(() => {}, () => {}));
    return next;
  }

  return {
    verifiedBundleId() {
      return !disposed && current() && subscription && owners.get(native) === subscription ? bundleId : undefined;
    },
    observe(onTransaction: (proof: StoreKitProof) => void) {
      return serialize(async () => {
        assertCurrent();
        bundleId = undefined;
        const availability = await native.availability();
        assertCurrent();
        if (availability.reason !== 'payments_disabled' && !availability.available) throw new Error('store_unavailable');
        // Server verification settings cannot select Apple's purchase
        // environment. Never open a release checkout on a JS flag alone.
        if (availability.environment !== 'Sandbox') return 'sandbox_unconfirmed' as const;
        if (!subscription) {
          if ((await native.configure([...productIds])).configured !== true) throw new Error('store_unconfigured');
          assertCurrent();
          const listener = native.addListener('onTransaction', proof => {
            if (!disposed && current() && (!subscription || owners.get(native) === subscription)) onTransaction(proof);
          });
          try {
            if ((await native.startObserving()).observing !== true) throw new Error('store_observer_failed');
            assertCurrent();
            subscription = listener;
            owners.set(native, listener);
          } catch (error) {
            listener.remove();
            if (!owners.has(native)) await native.stopObserving();
            throw error;
          }
        }
        if (owners.get(native) !== subscription) throw new Error('session_changed');
        if (availability.available !== true || availability.reason !== 'available') return 'payments_disabled' as const;
        bundleId = availability.bundleId;
        return null;
      });
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      void serialize(async () => {
        if (!subscription) return;
        subscription.remove();
        if (owners.get(native) !== subscription) return;
        owners.delete(native);
        subscription = undefined;
        await native.stopObserving();
      });
    },
  };
}
