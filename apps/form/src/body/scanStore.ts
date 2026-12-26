import { formApi } from '../api/client';
import { createBodyScanStore, type BodyScanStore } from '../api/bodyScans';
import type { FormResources } from '../api/resources';
import type { PhotoSession } from './qualifiedCapture';

// Body can close before a Save reply arrives. Only readers from the same signed-in shell wait for it.
const pendingSaves = new WeakMap<FormResources, Set<Promise<unknown>>>();

/** Saved scans for exactly this sign-in: requests and late responses from any other session are refused. */
export function bodyScanStoreFor(session: Pick<PhotoSession, 'accountId' | 'isCurrentSession'>, resources?: FormResources): BodyScanStore {
  const api = resources?.api ?? formApi;
  const auth = api.captureAuthContext();
  const accountId = session.accountId;
  const store = createBodyScanStore((path, method, body, key) => api.request(path, method, body, key),
    () => auth.isCurrent() && session.accountId === accountId && session.isCurrentSession(), accountId);
  if (!resources) return store;
  const saves = pendingSaves.get(resources) ?? new Set<Promise<unknown>>();
  pendingSaves.set(resources, saves);
  return {
    ...store,
    async save(input, key) {
      const result = store.save(input, key);
      saves.add(result);
      try { return await result; } finally { saves.delete(result); }
    },
    async latest() {
      if (saves.size) await Promise.allSettled(saves);
      return store.latest();
    },
  };
}
