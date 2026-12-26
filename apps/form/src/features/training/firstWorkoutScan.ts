import { useEffect, useRef, useState } from 'react';
import * as Crypto from 'expo-crypto';
import type { StoredHistory } from '../../api/domain';
import type { FormResources } from '../../api/resources';
import { qualifiedCapture } from '../../body/qualifiedCapture';
import { bodyScanStoreFor } from '../../body/scanStore';
import { deviceSecureItems } from '../onboarding/draft';

export type ScanOffer = { start(): void; dismiss(): void };
export type ScanCandidate = ScanOffer & {
  accountId: string; resources: FormResources; isCurrentSession(): boolean;
  emptyHistory: StoredHistory | null;
};

/** TrainingHome owns one sign-in. Leaving Today invalidates the read, including when Body covers it to save a scan. */
export function useFirstWorkoutScan(candidate?: ScanCandidate) {
  const { accountId, resources, isCurrentSession, emptyHistory } = candidate ?? {};
  const [ready, setReady] = useState<{ history: StoredHistory; key: string } | null>(null);
  const touched = useRef(false);
  useEffect(() => {
    if (!resources) touched.current = false;
    if (!accountId || !resources || !isCurrentSession || !emptyHistory) { setReady(null); return; }
    let live = true;
    const current = () => live && isCurrentSession() && !touched.current;
    const check = async () => {
      const digest = await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, JSON.stringify([resources.api.baseURL, accountId]));
      if (!current() || !/^[a-f0-9]{64}$/.test(digest)) return;
      const key = `form.body-scan.dismissed.v1.${digest}`;
      if (await deviceSecureItems.getItem(key) !== null || !current() || !qualifiedCapture()) return;
      const saved = await bodyScanStoreFor({ accountId, isCurrentSession: current }, resources).latest();
      if (current() && saved === null) setReady({ history: emptyHistory, key });
    };
    // An unavailable keychain, camera or scan service is never evidence that this is someone's first scan.
    void check().catch(() => {});
    return () => { live = false; };
  }, [emptyHistory, accountId, resources, isCurrentSession]);

  const offer: ScanOffer | null = candidate && ready && ready.history === emptyHistory ? {
    start: candidate.start,
    dismiss() {
      if (!candidate.isCurrentSession()) return;
      // Keep it hidden for this sign-in even if the phone refuses the write.
      candidate.dismiss();
      void deviceSecureItems.setItem(ready.key, '1').catch(() => {});
    },
  } : null;
  // Do not insert a card under a finger or move a page the person has started scrolling.
  return { offer, onTouchStart: candidate && !offer ? () => { touched.current = true; } : undefined };
}
