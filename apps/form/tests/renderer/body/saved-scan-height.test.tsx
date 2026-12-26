import React from 'react';
import { afterEach, expect, jest, test } from '@jest/globals';
import { act, cleanup, render, screen } from '@testing-library/react-native';
import type { BodyScanStore } from '../../../src/api/bodyScans';
import { BodyFlow } from '../../../src/body/BodyFlow';
import type { SavedHeight } from '../../../src/body/capture/savedHeight';
import * as binding from '../../../src/body/qualifiedCapture';
import type { SavedBodyScan, SavedLengths } from '../../../src/body/scan/proportions';

afterEach(async () => { await cleanup(); jest.restoreAllMocks(); });

const range = (value: number, low: number, high: number) => ({ value, low, high });
const lengths = (heightCm: number): SavedLengths => ({ method: 'height_scaled_pose_v1', heightCm, armSpan: { cm: 180, errorCm: 4 },
  rounds: 2, shotsPerView: 10, depth: 'none', correction: { version: 'synthetic', testedOn: 'public_data' } });
const scan = (heightCm: number | null) => ({ id: 'synthetic-scan', createdAt: '2026-12-15T10:00:01.000Z', schema: 'form.body-scan/v1',
  method: 'projected_2d_v1', confidence: 'medium', minimumConfidence: 0.6, disagreement: 0.01,
  ranges: { torsoToLeg: range(0.6, 0.55, 0.65), shoulderToHip: range(1.4, 1.2, 1.6), upperArmToForearm: range(1, 0.9, 1.1),
    armSpanToHeight: range(0.86, 0.82, 0.9) }, femurToTibiaRatio: 1.04, ...(heightCm === null ? {} : { lengths: lengths(heightCm) }),
  capture: { motion: 'measured', maxTiltDeg: 0.5, shortEdgePx: 1024, lensType: 'rear_wide', zoomFactor: 1, visionRevision: 1 },
  consentedAt: '2026-12-15T10:00:00.000Z' }) as SavedBodyScan;

async function show(scanCm: number | null, profile: SavedHeight | null) {
  const savedHeight = jest.fn(async () => profile);
  jest.spyOn(binding, 'qualifiedCapture').mockReturnValue({ savedHeight } as unknown as binding.PhotoBinding);
  const session: binding.PhotoSession = { accountId: 'synthetic-account', sessionGeneration: 'synthetic-sign-in',
    signal: new AbortController().signal, isCurrentSession: () => true, createRequestId: () => 'request', retainCleanup: () => {} };
  const scans = { latest: async () => scan(scanCm) } as unknown as BodyScanStore;
  await render(<BodyFlow appMode="basic" onClose={() => {}} accountId={session.accountId} photoSession={session} scans={scans} />);
  await act(async () => {});
  expect(screen.getByTestId('body-saved-scan')).toBeTruthy();
  return savedHeight;
}

test('a changed profile height asks for a new scan, in the unit the person uses', async () => {
  await show(175, { heightCm: 178, unit: 'cm' });
  expect(screen.getByText('This scan used a height of 175 cm, but your profile says 178 cm. Scan again to update these lengths.')).toBeTruthy();
  // The saved lengths stay as they were measured.
  expect(screen.getByTestId('scan-length-armSpan')).toBeTruthy();
  await cleanup();
  await show(175.3, { heightCm: 180.3, unit: 'ft-in' });
  expect(screen.getByTestId('scan-length-armSpan')).toHaveTextContent(/ in \(/);
  expect(screen.getByText(/used a height of 5 ft 9 in, but your profile says 5 ft 11 in/)).toBeTruthy();
});

test('nothing is said when the heights match, cannot be read, or would look the same', async () => {
  for (const [scanCm, profile] of [
    [175.26, { heightCm: 175.3, unit: 'cm' }], [175, { heightCm: 176, unit: 'ft-in' }],
    [175, { heightCm: null, unit: 'cm' }], [175, null],
  ] as const) {
    await show(scanCm, profile);
    expect(screen.queryByText(/Scan again to update/)).toBeNull();
    await cleanup();
  }
});

test('a scan without lengths never reads the profile height', async () => {
  const savedHeight = await show(null, { heightCm: 178, unit: 'cm' });
  expect(savedHeight).not.toHaveBeenCalled();
});
