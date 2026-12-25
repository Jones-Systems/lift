import { formApi } from '../api/client';
import { createBodyScanStore, type BodyScanStore } from '../api/bodyScans';
import type { PhotoSession } from './qualifiedCapture';

/** Saved scans for exactly this sign-in: requests and late responses from any other session are refused. */
export function bodyScanStoreFor(session: PhotoSession): BodyScanStore {
  const auth = formApi.captureAuthContext();
  const accountId = session.accountId;
  return createBodyScanStore((path, method, body, key) => formApi.request(path, method, body, key),
    () => auth.isCurrent() && session.accountId === accountId && session.isCurrentSession(), accountId);
}
