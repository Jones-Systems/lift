// The scan as it ships: the front view only, which is `SCAN_VIEWS` in capture/limits.ts.
import React from 'react';
import { afterEach, beforeEach, expect, jest, test } from '@jest/globals';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react-native';
import { Dimensions, StyleSheet } from 'react-native';
import { BodyFlow } from '../../../src/body/BodyFlow';
import { SCAN_VIEWS, type PhotoAnalysisConsent, type PhotoCapturePort } from '../../../src/body/capture';
import * as estimator from '../../../src/body/scan/bodyScan';
import * as binding from '../../../src/body/qualifiedCapture';
import type { BodyScanSaveInput, SavedBodyScan } from '../../../src/body/scan/proportions';
import { consent, frame, next, obey, pass, press, scan, scanCamera, untilReview } from './scanCamera';

beforeEach(() => { jest.useFakeTimers(); });
afterEach(async () => { await cleanup(); jest.useRealTimers(); await textSize(1); });

const { window, screen: device } = { window: Dimensions.get('window'), screen: Dimensions.get('screen') };
const textSize = (fontScale: number) => act(async () => {
  Dimensions.set({ window: { ...window, fontScale }, screen: { ...device, fontScale } });
});
const twoViews = /\bside\b|sideways|\bviews\b|\bboth (photos|views)\b/i;
const says = (pattern: RegExp) => screen.queryAllByText(pattern).map(node => node.props.children);

type Observations = ReturnType<typeof scan.pair>;
async function open({ vision = false, asked = true, unit = 'cm', seen = value => value }:
  { vision?: boolean; unit?: 'cm' | 'ft-in'; asked?: boolean; seen?: (value: Observations, attempt: number, decision: PhotoAnalysisConsent) => Observations } = {}) {
  const camera = scanCamera();
  camera.burstTakesTime();
  const analyses: PhotoAnalysisConsent[] = [], leases: string[] = [], released: string[] = [], saved: BodyScanSaveInput[] = [];
  let request = 0;
  const port: PhotoCapturePort = { ...camera.port, ...(vision ? {} : { synthetic: true as const }),
    availability: async () => ({ ready: true, reason: 'ready' }),
    permissionStatus: async () => ({ status: asked ? 'granted' : 'not_determined' }),
    permissionRetirement: operation => ({ operation, status: 'retired' }),
    requestPermission: async (_, requestId) => ({ requestId, status: 'granted' }),
    acquire: async ({ leaseId, requestId }) => { leases.push(leaseId); return { leaseId, requestId, operationId: 'operation' }; },
    cancel: async ({ leaseId }) => { released.push(leaseId); return { leaseId, status: 'released' }; },
    isAnalysisCurrent: () => true,
    analyze: async (_, decision) => { analyses.push(decision);
      return seen(scan.pair(decision, { score: 0.8 }), analyses.length, decision); } };
  const scans = { latest: async () => null, list: async () => [], remove: async () => {}, latestProportions: async () => null,
    save: async (input: BodyScanSaveInput) => { saved.push(input); return { ...input, id: 'scan-1', createdAt: '2026-12-25T10:00:00.000Z' } as SavedBodyScan; } };
  jest.spyOn(binding, 'qualifiedCapture').mockReturnValue({ port, Preview: camera.Preview, Live: camera.Live,
    savedHeight: async () => ({ heightCm: 180, unit }) });
  await render(<BodyFlow appMode="basic" onClose={() => {}} accountId="synthetic" scans={scans} photoSession={{
    accountId: 'synthetic', sessionGeneration: 'sign-in', signal: new AbortController().signal, isCurrentSession: () => true,
    createRequestId: () => 'request-' + ++request, retainCleanup: () => {} }} />);
  await press('body-guided-photos');
  return { camera, analyses, leases, released, saved };
}
const reviewing = () => screen.queryByTestId('photo-review') !== null;
const views = (calls: readonly string[]) => calls.filter(call => /front|side/.test(call));

test('one tap takes two rounds of the front, and no screen, prompt, photo or decision mentions a side', async () => {
  expect(SCAN_VIEWS).toEqual(['front']);
  const estimated = jest.spyOn(estimator, 'estimateBodyScanFromFrames');
  const f = await open({ asked: false });
  expect(says(twoViews)).toEqual([]);
  // Everything that Save would keep is named before the camera opens.
  expect(screen.getByText(/proportions, arm span, leg length and the height you enter are saved to your profile only if you tap Save/)).toBeTruthy();
  await consent();
  expect(says(twoViews)).toEqual([]);
  await next();
  await frame();
  expect(says(twoViews)).toEqual([]);
  await next();
  expect(screen.getByTestId('photo-step')).toHaveTextContent('Front · 1 of 2');
  await obey(f.camera, reviewing);
  expect(views(f.camera.calls)).toEqual(['front', 'extend front']);
  expect(f.camera.said.filter(text => twoViews.test(text))).toEqual([]);
  expect(screen.getByText('Check your photo')).toBeTruthy();
  // One photo stands for all twenty, and the page says so before anyone agrees to measure them.
  expect(screen.getByText(/This is one of the photos Form just took\. If you continue, it finds points .* in all of them/)).toBeTruthy();
  expect(says(twoViews)).toEqual([]);
  expect(screen.queryByTestId('photo-retake-side')).toBeNull();
  await next();
  expect(f.analyses).toEqual([expect.objectContaining({ frontFrameId: 'front2', sideFrameId: null })]);
  // The lengths need the height, so it goes along with the photos.
  expect(estimated.mock.calls.at(-1)!.slice(1)).toEqual([[], 'synthetic', { heightCm: 180 }]);
  expect(screen.getByTestId('scan-result')).toBeTruthy();
  expect(f.released).toEqual(f.leases);
});

test.each<['cm' | 'ft-in', RegExp]>([['cm', / cm \(/], ['ft-in', / in \(/]])('a retake replaces the photo, and the lengths from both rounds, shown in %s, are kept only after Save', async (unit, shown) => {
  const lens = { intrinsics: { fx: 2250, fy: 2250, cx: 600, cy: 800 } };
  const f = await open({ vision: true, unit, seen: (value, _, decision) => ({ ...value, front: { view: 'front', frameId: decision.frontFrameId,
    frames: [1, 1, 2, 2].map(stand => ({ ...scan.observation('front', { score: 0.7, capture: lens }), stand })) } }) });
  await consent();
  await next();
  await obey(f.camera, reviewing);
  await press('photo-retake-front');
  await frame();
  await obey(f.camera, reviewing);
  expect(views(f.camera.calls)).toEqual(['front', 'extend front', 'retake front', 'extend front']);
  await next();
  expect(f.analyses).toEqual([expect.objectContaining({ frontFrameId: 'front4', sideFrameId: null })]);
  expect(screen.getByTestId('scan-length-hipToAnkle')).toHaveTextContent(shown);
  expect(f.saved).toEqual([]);
  await press('scan-save');
  expect(f.saved).toHaveLength(1);
  expect(f.saved[0]!.lengths).toMatchObject({ heightCm: 180, rounds: 2, shotsPerView: 2 });
  expect(JSON.stringify(f.saved)).not.toMatch(/photo|image|joint|frameId|lease|operation|preview|deviceModel/i);
  await press('scan-done');
  expect(screen.getByTestId('body-saved-scan')).toBeTruthy();
  expect(screen.getByTestId('scan-length-hipToAnkle')).toHaveTextContent(shown);
});

test('the timer also takes two rounds, and an unusable photo says why, then starts again with the same height', async () => {
  const f = await open({ seen: (value, attempt, decision) => attempt > 1 ? value : { ...value, front: { view: 'front',
    frameId: decision.frontFrameId, frames: [{ stand: 1, poseCount: 2, personCount: 2, capture: scan.capture() }] } } });
  const estimated = jest.spyOn(estimator, 'estimateBodyScanFromFrames');
  f.camera.instant();
  await fireEvent.press(screen.getByLabelText('Increase Height, cm'));
  await consent();
  await press('a-footer-secondary');
  await untilReview();
  expect(views(f.camera.calls)).toEqual(['front', 'extend front']);
  expect(says(twoViews)).toEqual([]);
  await next();
  expect(screen.getByTestId('scan-abstain')).toBeTruthy();
  expect(screen.getByText('Make sure only you are in the frame.')).toBeTruthy();
  expect(f.released).toEqual(['request-1']);
  await press('scan-retake');
  expect(screen.getByTestId('photo-height-value').props.accessibilityValue.text).toBe('181');
  await next();
  await frame();
  await press('a-footer-secondary');
  await untilReview();
  await next();
  expect(screen.getByTestId('scan-result')).toBeTruthy();
  expect(estimated.mock.lastCall![3]).toEqual({ heightCm: 181 });
  expect(f.released).toEqual(['request-1', 'request-2']);
  await pass(1000);
});

test('at the largest text size Start follows the instructions, and a prompt fits the space it really has', async () => {
  await textSize(3.1);
  await open();
  await consent();
  // Pinned below, the buttons left no room for the instructions on a small phone.
  let scrolls = screen.getByTestId('photo-next').parent;
  while (scrolls && scrolls.type !== 'RCTScrollView') scrolls = scrolls.parent;
  expect(within(scrolls!).getByText('Set up your phone')).toBeTruthy();
  await next();
  const size = () => StyleSheet.flatten(screen.getByTestId('photo-prompt').props.style).fontSize;
  const space = (height: number) => fireEvent(screen.getByTestId('photo-prompt'), 'layout', { nativeEvent: { layout: { x: 0, y: 0, width: window.width, height } } });
  await space(400);
  const roomy = size();
  await space(70);
  expect(size()).toBeLessThan(roomy);
  // "Walk back" in one or two whole lines, never cut off.
  expect(size() * 1.06).toBeLessThanOrEqual(70);
});

test('the timer reaches a leg-only result without requiring an arm pose or offering to save', async () => {
  const f = await open({ vision: true, seen: (value, _, decision) => {
    const photo = scan.observation('front', { capture: { intrinsics: { fx: 2250, fy: 2250, cx: 600, cy: 800 } } });
    delete (photo.joints as Record<string, unknown>).leftWrist;
    return { ...value, front: { view: 'front', frameId: decision.frontFrameId, frames: [photo, { ...photo, stand: 2 }] } };
  } });
  f.camera.instant();
  await consent();
  await press('a-footer-secondary');
  await untilReview();
  expect(views(f.camera.calls)).toEqual(['front', 'extend front']);
  await next();
  expect(screen.getByTestId('scan-length-armSpan')).toHaveTextContent(/^Arm spanNot measured$/);
  expect(screen.getByTestId('scan-length-hipToAnkle')).toHaveTextContent(/about \d+ cm \(/);
  expect(screen.queryByTestId('scan-save')).toBeNull();
  expect(screen.queryByTestId('scan-range-armSpanToHeight')).toBeNull();
  expect(screen.getByText(/these results stay on this screen only/)).toBeTruthy();
  expect(f.released).toEqual(f.leases);
  await press('scan-done');
  expect(screen.queryByTestId('body-saved-scan')).toBeNull();
  expect(f.saved).toEqual([]);
});
