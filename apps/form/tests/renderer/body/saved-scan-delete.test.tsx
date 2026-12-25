import React from 'react';
import { afterEach, expect, jest, test } from '@jest/globals';
import { cleanup, fireEvent, render, screen } from '@testing-library/react-native';
import type { BodyScanStore } from '../../../src/api/bodyScans';
import { ApiError } from '../../../src/api/transport';
import { BodyFlow } from '../../../src/body/BodyFlow';
import type { PhotoSession } from '../../../src/body/qualifiedCapture';
import type { SavedBodyScan } from '../../../src/body/scan/proportions';

afterEach(async () => { await cleanup(); });

const range = (value: number, low: number, high: number) => ({ value, low, high });
const savedScan = (id: string) => ({ id, createdAt: '2026-12-15T10:00:01.000Z', schema: 'form.body-scan/v1', method: 'projected_2d_v1',
  confidence: 'medium', minimumConfidence: 0.8, disagreement: 0.03,
  ranges: { torsoToLeg: range(0.615, 0.55, 0.68), shoulderToHip: range(1.429, 1.28, 1.58),
    upperArmToForearm: range(1, 0.92, 1.08), armSpanToHeight: range(0.857, 0.79, 0.93) },
  femurToTibiaRatio: 1, capture: { motion: 'measured', maxTiltDeg: 0.5, shortEdgePx: 1200, lensType: 'rear_wide',
    zoomFactor: 1, visionRevision: 1 }, consentedAt: '2026-12-15T10:00:00.000Z' }) as SavedBodyScan;

test('a delete whose reply was lost is confirmed when tried again', async () => {
  const saved = [savedScan('synthetic-scan-1'), savedScan('synthetic-scan-2')];
  // The server replays a repeated request key, and answers 404 when a new key names a deleted scan.
  const receipts = new Set<string>();
  let lost = true, request = 0;
  const remove = jest.fn(async (id: string, key: string) => {
    if (receipts.has(key)) return;
    const index = saved.findIndex(item => item.id === id);
    if (index < 0) throw new ApiError(404, 'body_scan_not_found', 'synthetic missing');
    saved.splice(index, 1);
    receipts.add(key);
    if (lost) { lost = false; throw new Error('synthetic lost reply'); }
  });
  const scans = { latest: async () => saved.at(-1) ?? null, remove } as unknown as BodyScanStore;
  const session: PhotoSession = { accountId: 'synthetic-account', sessionGeneration: 'synthetic-sign-in', signal: new AbortController().signal,
    isCurrentSession: () => true, createRequestId: () => 'request-' + ++request, retainCleanup: () => {} };
  await render(<BodyFlow appMode="basic" onClose={() => {}} accountId={session.accountId} photoSession={session} scans={scans} />);
  const press = (id: string) => fireEvent.press(screen.getByTestId(id));
  const removeShown = async () => { await press('body-saved-scan-delete'); await press('body-saved-scan-delete-confirm'); };

  await removeShown();
  expect(screen.getByTestId('body-saved-scan-delete-failed')).toBeTruthy();
  await removeShown();
  expect(screen.queryByTestId('body-saved-scan-delete-failed')).toBeNull();
  // The earlier scan takes its place, and deleting that one is a new request.
  expect(screen.getByTestId('body-saved-scan')).toBeTruthy();
  await removeShown();
  expect(screen.queryByTestId('body-saved-scan')).toBeNull();
  expect(saved).toHaveLength(0);
  const [first, retried, second] = remove.mock.calls;
  expect(retried).toEqual(first);
  expect(second[0]).toBe('synthetic-scan-1');
  expect(second[1]).not.toBe(first[1]);
});
