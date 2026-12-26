import React from 'react';
import { afterEach, beforeEach, expect, jest, test } from '@jest/globals';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react-native';
import { AppState, type AppStateStatus } from 'react-native';
import { BodyFlow } from '../../src/body/BodyFlow';
import type { CaptureCleanup, CaptureLease, CaptureScope, PhotoAnalysisConsent, PhotoCapturePort } from '../../src/body/capture';
import * as estimator from '../../src/body/scan/bodyScan';
import type { SavedHeight } from '../../src/body/capture/savedHeight';
import * as capture from '../../src/body/qualifiedCapture';
import type { BodyScanSaveInput, SavedBodyScan } from '../../src/body/scan/proportions';
import { ApiError } from '../../src/api/transport';
import { promptSize } from '../../src/body/GuidedPhotoLive';
import { FIX, STEP } from '../../src/body/capture/prompts';
import * as native from '../../src/native/runtime';
import { consent, frame, next, nobody, obey, pass, press, scan, scanCamera, standing, timedScan, untilReview } from './body/scanCamera';

// These run the scan with the side view turned on. body/guided-photo-front-only.test.tsx runs it as it ships.
jest.mock('../../src/body/capture/limits', () => ({
  ...jest.requireActual<Record<string, unknown>>('../../src/body/capture/limits'), SCAN_VIEWS: ['front', 'side'],
}));

beforeEach(() => { jest.useFakeTimers(); });
afterEach(async () => { await cleanup(); jest.useRealTimers(); });

const pair = (decision: PhotoAnalysisConsent, options?: Record<string, unknown>) => scan.pair(decision, options);

function savedScan(id: string): SavedBodyScan {
  const range = (value: number, low: number, high: number) => ({ value, low, high });
  return { id, createdAt: '2026-12-15T10:00:01.000Z', schema: 'form.body-scan/v1', method: 'projected_2d_v1',
    confidence: 'medium', minimumConfidence: 0.8, disagreement: 0.03,
    ranges: { torsoToLeg: range(0.615, 0.55, 0.68), shoulderToHip: range(1.429, 1.28, 1.58),
      upperArmToForearm: range(1, 0.92, 1.08), armSpanToHeight: range(0.857, 0.79, 0.93) },
    femurToTibiaRatio: 1, capture: { motion: 'measured', maxTiltDeg: 0.5, shortEdgePx: 1200, lensType: 'rear_wide',
      zoomFactor: 1, visionRevision: 1 }, consentedAt: '2026-12-15T10:00:00.000Z' } as SavedBodyScan;
}

function scanStore() {
  const saved: SavedBodyScan[] = [];
  let id = 0;
  return {
    saved,
    latest: jest.fn(async (): Promise<SavedBodyScan | null> => saved.at(-1) ?? null),
    list: jest.fn(async () => [...saved].reverse()),
    save: jest.fn(async (input: BodyScanSaveInput, _key: string): Promise<SavedBodyScan> => {
      const stored = { ...input, id: 'synthetic-scan-' + ++id, createdAt: '2026-12-15T10:00:01.000Z' } as SavedBodyScan;
      saved.push(stored);
      return stored;
    }),
    remove: jest.fn(async (removed: string, _key: string) => {
      const index = saved.findIndex(item => item.id === removed);
      if (index >= 0) saved.splice(index, 1);
    }),
    latestProportions: jest.fn(async () => null),
  };
}
type Store = ReturnType<typeof scanStore>;

function fixture() {
  const camera = scanCamera();
  const controller = new AbortController();
  const cleanups: Promise<CaptureCleanup>[] = [];
  const { calls, shown } = camera;
  const analyses: PhotoAnalysisConsent[] = [];
  const scopes: (CaptureScope | undefined)[] = [];
  const cancelled: CaptureLease[] = [];
  let request = 0;
  const session: capture.PhotoSession = {
    accountId: 'synthetic-account', sessionGeneration: 'synthetic-sign-in', signal: controller.signal,
    isCurrentSession: () => !controller.signal.aborted, createRequestId: () => 'request-' + ++request,
    retainCleanup: receipt => { cleanups.push(receipt); },
  };
  const port: PhotoCapturePort = {
    ...camera.port,
    synthetic: true,
    async availability() { calls.push('availability'); return { ready: true, reason: 'ready' }; },
    async permissionStatus(scope) { calls.push('permission'); scopes.push(scope); return { status: 'granted' }; },
    async requestPermission(scope, requestId) { calls.push('request'); scopes.push(scope); return { requestId, status: 'granted' }; },
    permissionRetirement: operation => ({ operation, status: 'retired' }),
    async acquire({ leaseId, requestId }, scope) {
      calls.push('acquire'); scopes.push(scope);
      return { leaseId, requestId, operationId: 'operation' };
    },
    isAnalysisCurrent: () => true,
    async analyze(_, decision, scope) { analyses.push(decision); scopes.push(scope); return pair(decision); },
    async cancel(lease) { cancelled.push(lease); return { leaseId: lease.leaseId, status: 'released' }; },
  };
  const scans = scanStore();
  const body = (host = session, store: Store = scans) => (
    <BodyFlow appMode="basic" onClose={() => {}} accountId={host.accountId} photoSession={host} scans={store} />
  );
  const listeners = new Set<(value: AppStateStatus) => void>();
  let saved: SavedHeight | null = null;
  async function open() {
    jest.spyOn(capture, 'qualifiedCapture').mockReturnValue({ port, Preview: camera.Preview, Live: camera.Live, savedHeight: async () => saved });
    jest.spyOn(AppState, 'addEventListener').mockImplementation((type, listener) => {
      if (type === 'change') listeners.add(listener);
      return { remove: () => { listeners.delete(listener); } };
    });
    const rendered = await render(body());
    await press('body-guided-photos');
    return rendered;
  }
  return { port, camera, saveHeight: (value: SavedHeight) => { saved = value; }, session, controller, cleanups, calls, analyses, scopes, cancelled, shown, open, body, scans,
    appState: (state: AppStateStatus) => act(async () => { listeners.forEach(listener => listener(state)); }) };
}

/** Choices, then the timer for both views, up to the review. */
async function takePhotos() {
  await consent();
  expect(screen.getByTestId('photo-live')).toBeTruthy();
  await timedScan();
}
const disabled = () => screen.getByTestId('photo-next').props.accessibilityState.disabled as boolean;

test('without the native module a shell binding keeps Body Scan unavailable and manual entry unchanged', async () => {
  const bind = jest.spyOn(native, 'bindFormNativeModule');
  await render(fixture().body());
  // Body Scan is enabled, so the binding is probed; without the native module (web, Expo Go, older builds) it stays unavailable.
  expect(bind).toHaveBeenCalledWith('FormPhotoCapture');
  expect(screen.getAllByText(/needs the Form iPhone app with camera access/).length).toBeGreaterThan(0);
  expect(screen.queryByTestId('body-guided-photos')).toBeNull();
  expect(screen.getByTestId('body-unavailable-cameraCapture')).toBeTruthy();
  await press('body-continue');
  await press('body-session-only');
  await press('body-purpose-continue');
  await press('body-protocol-enter');
  expect(screen.getByTestId('body-measure')).toBeTruthy();
});

test('session choices, system permission, starting, and measuring the photos shown are separate decisions', async () => {
  const f = fixture();
  f.port.permissionStatus = async () => ({ status: 'not_determined' });
  await f.open();
  await press('photo-choice-photos');
  expect(disabled()).toBe(true);
  expect(f.calls).toEqual([]);
  await press('photo-choice-derived');
  await next();
  expect(screen.getByTestId('photo-permission')).toBeTruthy();
  expect(f.calls).toEqual(['availability']);
  await next();
  expect(f.calls).toEqual(['availability', 'availability', 'request', 'availability', 'acquire']);
  // The camera is on, but nothing is photographed until Start, however long that takes and whoever stands there.
  expect(screen.getByTestId('photo-live')).toBeTruthy();
  await f.camera.see(standing('front'));
  await pass(20_000);
  expect(f.calls).not.toContain('front');
  await timedScan();
  expect(f.shown.map(p => p.frameId)).toEqual(['front3', 'side4']);
  await press('photo-retake-front');
  expect(screen.queryByTestId('photo-review')).toBeNull();
  expect(f.calls).not.toContain('retake front');
  await press('photo-shutter');
  // A second tap cannot take another photo over the first.
  expect(screen.queryByTestId('photo-shutter')).toBeNull();
  await pass(500);
  await press('photo-finish');
  await frame();
  expect(f.calls).toContain('retake front');
  expect(screen.getByTestId('photo-review')).toBeTruthy();
  expect(f.shown.slice(2).map(p => p.frameId)).toEqual(['front5', 'side4']);
  expect(f.analyses).toEqual([]);
  await next();
  expect(f.analyses).toEqual([{ purpose: 'on_device_ratios_v1', decision: 'allow', leaseId: 'request-2',
    operationId: 'operation', frontFrameId: 'front5', sideFrameId: 'side4' }]);
  const only = { choice: 'session_only', consentVersion: null };
  for (const scope of f.scopes) {
    expect(scope).toEqual({ accountId: f.session.accountId, generation: 0, shellSessionGeneration: f.session.sessionGeneration,
      choices: { photos: only, derived: only } });
  }
  // The lease and both photos are released as soon as the derived result exists.
  expect(f.cancelled).toHaveLength(1);
  expect(await f.cleanups[0]).toMatchObject({ status: 'released', erasureConfirmed: false });
  expect(screen.getByTestId('scan-result')).toBeTruthy();
  expect(screen.getByText('Sample views')).toBeTruthy();
  expect(screen.getByText('0.55–0.65')).toBeTruthy();
  expectNoBuildLabels();
  expect(screen.getByText('0.82–0.90')).toBeTruthy();
  expect(screen.getByText('Sample results can’t be saved.')).toBeTruthy();
  expect(screen.queryByTestId('scan-save')).toBeNull();
  expect(screen.queryByText(/\b(cm|mm|inches|kg)\b|front3|side2|request-2|preview-/i)).toBeNull();
  expect(globalThis.fetch).not.toHaveBeenCalled();
  await press('scan-done');
  expect(screen.getByTestId('body-overview')).toBeTruthy();
  expect(f.scans.save).not.toHaveBeenCalled();
  await press('body-guided-photos');
  expect(screen.getByTestId('photo-choice-photos').props.accessibilityState.checked).toBe(false);
});

test('the phone’s own camera question hides the scan without ending it', async () => {
  const f = fixture();
  let answer!: (status: 'granted') => void;
  f.port.permissionStatus = async () => ({ status: 'not_determined' });
  f.port.requestPermission = (_, requestId) => new Promise(resolve => { answer = status => resolve({ requestId, status }); });
  await f.open();
  await consent();
  await next();
  // iOS makes Form inactive while its question is on screen.
  await f.appState('inactive');
  expect(screen.getByTestId('body-covered')).toBeTruthy();
  await act(async () => { answer('granted'); });
  await f.appState('active');
  expect(screen.queryByTestId('body-covered')).toBeNull();
  expect(screen.getByTestId('photo-live')).toBeTruthy();
  expect(f.cleanups).toHaveLength(0);

  // Once the camera is open, leaving the front ends the visit.
  await f.appState('inactive');
  await f.appState('active');
  expect(f.cleanups).toHaveLength(1);
  expect(screen.getByTestId('body-overview')).toBeTruthy();
});

test('leaving the app at the camera question still ends the scan', async () => {
  const f = fixture();
  f.port.permissionStatus = async () => ({ status: 'not_determined' });
  f.port.requestPermission = () => new Promise(() => {});
  await f.open();
  await consent();
  await next();
  await f.appState('inactive');
  await f.appState('background');
  await f.appState('active');
  expect(f.cleanups).toHaveLength(1);
  expect(screen.getByTestId('body-overview')).toBeTruthy();
});

test.each([[0, 30], [23, 30]])('a scan saved at %i:%i shows that day on this phone, not the day in London', async (hour, minute) => {
  const f = fixture();
  f.scans.saved.push({ ...savedScan('synthetic-scan-1'), createdAt: new Date(2026, 11, 15, hour, minute).toISOString() });
  await render(f.body());
  expect(screen.getByTestId('body-saved-scan')).toHaveTextContent(/^Saved Body Scan from Dec 15, 2026 ·/);
});

test('a declined permission never opens the camera and manual entry remains usable', async () => {
  const f = fixture();
  f.port.permissionStatus = async () => ({ status: 'denied' });
  await f.open();
  await consent();
  expect(screen.getByText(/Camera access is unavailable/)).toBeTruthy();
  expect(f.calls).toEqual(['availability']);
  await press('body-continue');
  expect(screen.getByTestId('body-purpose')).toBeTruthy();
});

test('a mismatched preview cannot be confirmed and unknown cleanup blocks another camera attempt', async () => {
  const f = fixture();
  f.camera.previews.show = async () => ({ previewId: 'stale', status: 'attached' });
  f.port.cancel = async ({ leaseId }) => ({ leaseId, status: 'unknown' });
  await f.open();
  await consent();
  await press('a-footer-secondary');
  await pass(60_000);
  expect(screen.getByText(/couldn’t confirm the camera session ended/)).toBeTruthy();
  expect(screen.getByTestId('body-guided-photos').props.onPress).toBeUndefined();
  await press('body-guided-photos');
  expect(screen.queryByTestId('photo-consent')).toBeNull();
  expect(f.analyses).toEqual([]);
  expect(await f.cleanups[0]).toMatchObject({ status: 'unknown', lease: { leaseId: 'request-1', operationId: 'operation' } });
});

test('an unusable side view withholds numbers, explains the retake and starts a fresh lease', async () => {
  const f = fixture();
  f.port.analyze = async (_, decision) => {
    f.analyses.push(decision);
    const value = pair(decision);
    if (f.analyses.length > 1) return value;
    return { ...value, side: { view: 'side', frameId: decision.sideFrameId,
      frames: [{ stand: 1, poseCount: 2, personCount: 2, capture: scan.capture() }] } };
  };
  await f.open();
  await takePhotos();
  await next();
  expect(screen.getByTestId('scan-abstain')).toBeTruthy();
  expect(screen.getByText('Make sure only you are in the frame.')).toBeTruthy();
  expect(screen.getByText(/from the side photo\. Nothing was saved\./)).toBeTruthy();
  expect(screen.queryByText(/\d\.\d\d–\d/)).toBeNull();
  expect(f.cancelled.map(lease => lease.leaseId)).toEqual(['request-1']);
  await press('scan-retake');
  // This sign-in's choices carry over; the lease, both photos and the comparison consent are new.
  expect(screen.getByTestId('photo-consent')).toBeTruthy();
  expect(screen.getByTestId('photo-choice-photos').props.accessibilityState.checked).toBe(true);
  await next();
  await frame();
  await timedScan();
  expect(f.analyses).toHaveLength(1);
  await next();
  expect(f.analyses[1]).toMatchObject({ frontFrameId: 'front7', sideFrameId: 'side8' });
  expect(f.analyses[1]!.leaseId).not.toBe(f.analyses[0]!.leaseId);
  expect(screen.getByTestId('scan-result')).toBeTruthy();
  expect(f.cancelled).toHaveLength(2);
});

test('a failed retake drops the old photo and takes a new one before anything can be measured', async () => {
  const f = fixture();
  f.port.retake = async ({ leaseId }, old) => ({
    status: 'failed', reason: 'capture_failed', leaseId, view: old.view, replacedFrameId: old.frameId,
  });
  await f.open();
  await takePhotos();
  await press('photo-retake-front');
  await press('photo-shutter');
  expect(screen.getByTestId('photo-prompt')).toHaveTextContent('Once more');
  expect(screen.queryByTestId('photo-finish')).toBeNull();
  await press('photo-shutter');
  await pass(500);
  await press('photo-finish');
  await frame();
  expect(screen.getByTestId('photo-review')).toBeTruthy();
  expect(f.analyses).toHaveLength(0);
  await next();
  expect(f.analyses[0]).toMatchObject({ frontFrameId: 'front5', sideFrameId: 'side4' });
  expect(screen.getByTestId('scan-result')).toBeTruthy();
});

test('late analysis after back or background cannot restore a result and cleanly re-enables entry', async () => {
  const f = fixture();
  let reply!: () => void;
  f.port.analyze = async (_, decision) => new Promise(resolve => { reply = () => resolve(pair(decision)); });
  await f.open();
  await takePhotos();
  await next();
  expect(screen.getByText('Measuring your photos…')).toBeTruthy();
  await press('a-back');
  expect(f.cleanups).toHaveLength(1);
  await act(async () => { reply(); });
  expect(f.cancelled).toHaveLength(1);
  expect(f.cancelled[0]).toMatchObject({ leaseId: 'request-1', operationId: 'operation' });
  expect(screen.getByTestId('body-overview')).toBeTruthy();
  expect(screen.queryByTestId('scan-result')).toBeNull();

  await press('body-guided-photos');
  await takePhotos();
  await next();
  expect(screen.getByText('Measuring your photos…')).toBeTruthy();
  await f.appState('background');
  await f.appState('active');
  expect(f.cleanups).toHaveLength(2);
  await act(async () => { reply(); });
  expect(f.cancelled).toHaveLength(2);
  expect(f.cancelled[1]).toMatchObject({ leaseId: 'request-2', operationId: 'operation' });
  expect(screen.getByTestId('body-overview')).toBeTruthy();
  expect(screen.queryByTestId('scan-result')).toBeNull();
});

test.each(['abort', 'sign-in', 'unmount'])('late analysis after %s cannot restore a result', async action => {
  const f = fixture();
  let reply!: () => void;
  f.port.analyze = async (_, decision) => new Promise(resolve => { reply = () => resolve(pair(decision)); });
  const mounted = await f.open();
  await takePhotos();
  await next();
  expect(screen.getByText('Measuring your photos…')).toBeTruthy();
  if (action === 'abort') await act(async () => { f.controller.abort(); });
  if (action === 'sign-in') await mounted.rerender(f.body({ ...f.session, sessionGeneration: 'another-sign-in' }));
  if (action === 'unmount') await mounted.unmount();
  expect(f.cleanups).toHaveLength(1);
  await act(async () => { reply(); });
  expect(f.cancelled).toHaveLength(1);
  expect(f.cancelled[0]).toMatchObject({ leaseId: 'request-1', operationId: 'operation' });
  if (action !== 'unmount') {
    expect(screen.getByTestId('body-overview')).toBeTruthy();
    expect(screen.queryByTestId('scan-result')).toBeNull();
  }
});

test('one tap takes both views twice, talks the person through it, and ends at one review', async () => {
  const f = fixture();
  f.camera.burstTakesTime();
  await f.open();
  await consent();
  expect(f.camera.said).toEqual([]);
  await next();
  expect(screen.getByTestId('photo-running')).toBeTruthy();
  // Real landmark scores are well under the estimator's limit. They must not stop the scan from starting.
  await obey(f.camera, () => screen.queryByTestId('photo-review') !== null);
  expect(screen.getByTestId('photo-review')).toBeTruthy();
  expect(f.calls.filter(call => /front|side/.test(call))).toEqual(['front', 'side', 'extend front', 'extend side']);
  expect(f.shown.map(p => p.frameId)).toEqual(['front3', 'side4']);
  expect(f.camera.said.filter(text => /^\d$/.test(text)).join('')).toBe('321321321321');
  for (const line of [STEP.front_start, STEP.turn, STEP.step_away, STEP.done]) expect(f.camera.said).toContain(line.say);
  // With a voice the light stays off, except for the end.
  expect(f.camera.signals).toEqual(['done']);
  expect(f.analyses).toEqual([]);
  expect(f.camera.watched()).toBeNull();
  await next();
  expect(f.analyses).toEqual([expect.objectContaining({ frontFrameId: 'front3', sideFrameId: 'side4' })]);
});

test('the count fills the screen, and the outline turns solid only for the right pose', async () => {
  const f = fixture();
  f.camera.burstTakesTime();
  await f.open();
  await consent();
  expect(screen.getByTestId('photo-outline-front', { includeHiddenElements: true })).toBeTruthy();
  await f.camera.see(standing('front'));
  expect(screen.getByTestId('photo-outline-front-posed', { includeHiddenElements: true })).toBeTruthy();
  await next();
  expect(screen.getByTestId('photo-prompt')).toHaveTextContent(STEP.front_start.show);
  expect(screen.getByTestId('photo-step')).toHaveTextContent('Front · 1 of 4');
  await f.camera.see(nobody());
  expect(screen.getByTestId('photo-outline-front', { includeHiddenElements: true })).toBeTruthy();
  await obey(f.camera, () => screen.queryByTestId('photo-count') !== null);
  expect(screen.getByTestId('photo-count')).toHaveTextContent('3');
  await obey(f.camera, () => f.camera.watched() === 'side');
  expect(screen.getByTestId('photo-step')).toHaveTextContent('Side · 2 of 4');
  expect(screen.queryByTestId('photo-finish')).toBeNull();
});

test('someone out of position is told what to change, and can stop early once both views are taken', async () => {
  const f = fixture();
  f.camera.burstTakesTime();
  await f.open();
  await consent();
  await f.camera.see(standing('front', { pitchDeg: -9 }));
  expect(screen.getByTestId('photo-level')).toHaveTextContent('Tip the top of the phone toward you.');
  await f.camera.see(standing('front'));
  expect(screen.getByTestId('photo-level')).toHaveTextContent('The phone is level.');
  await next();
  for (let at = 0; at < 12_000; at += 100) { await f.camera.see(nobody()); await pass(100, 100); }
  expect(f.camera.said).toContain(FIX.no_person.say);
  expect(screen.getByTestId('photo-prompt')).toHaveTextContent(FIX.no_person.show);
  expect(f.calls).not.toContain('front');
  await obey(f.camera, () => screen.queryByTestId('photo-finish') !== null);
  await press('photo-finish');
  await frame();
  expect(f.calls.filter(call => /front|side/.test(call))).toEqual(['front', 'side']);
  expect(screen.getByTestId('photo-review')).toBeTruthy();
});

test('with the voice off the light marks each step and nothing is spoken', async () => {
  const f = fixture();
  await f.open();
  await consent();
  await fireEvent(screen.getByLabelText('Speak each step'), 'valueChange', false);
  await timedScan();
  expect(f.camera.said).toEqual([]);
  expect(f.camera.signals).toEqual([...Array(4).fill(['count', 'count', 'count', 'taken']).flat(), 'done']);
});

test('when live checks stop working the timer finishes the scan', async () => {
  const f = fixture();
  f.camera.burstTakesTime();
  await f.open();
  await consent();
  await next();
  await obey(f.camera, () => f.camera.watched() === 'side');
  f.camera.instant();
  await f.camera.lose();
  await untilReview(45_000);
  expect(f.calls.filter(call => /front|side/.test(call))).toEqual(['front', 'side', 'extend front', 'extend side']);
});

test('without live checks from the start, Start runs the timer', async () => {
  const f = fixture();
  f.port.watch = () => { throw new Error('synthetic'); };
  await f.open();
  await consent();
  expect(screen.getByText(/so Form will use a timer/)).toBeTruthy();
  await next();
  await untilReview(45_000);
  expect(f.calls.filter(call => /front|side/.test(call))).toEqual(['front', 'side', 'extend front', 'extend side']);
});

test('a live view for another lease ends the visit', async () => {
  const f = fixture();
  f.camera.live.show = async () => ({ leaseId: 'stale', status: 'attached' });
  await f.open();
  await consent();
  expect(screen.getByText(/Body Scan couldn’t continue/)).toBeTruthy();
  expect(f.calls).not.toContain('front');
  expect(f.cancelled).toHaveLength(1);
});

test('retaking one view leaves the other, and changing your mind keeps both', async () => {
  const f = fixture();
  await f.open();
  await takePhotos();
  const taken = f.calls.length;
  await press('photo-retake-side');
  expect(f.camera.watched()).toBe('side');
  expect(f.camera.said.at(-1)).toBe(STEP.side_start.say);
  await press('photo-keep');
  await frame();
  expect(screen.getByTestId('photo-review')).toBeTruthy();
  expect(f.calls.slice(taken).some(call => /retake|extend|front|side/.test(call))).toBe(false);
  await next();
  expect(f.analyses).toEqual([expect.objectContaining({ frontFrameId: 'front3', sideFrameId: 'side4' })]);
});

test('an open camera without photos ends after five minutes', async () => {
  const f = fixture();
  await f.open();
  await consent();
  await pass(299_000, 1000);
  expect(f.cancelled).toHaveLength(0);
  await pass(1000);
  expect(f.cancelled).toHaveLength(1);
  expect(screen.getByText(/This scan ended and its photos were released/)).toBeTruthy();
});

test('photos are never held longer than three minutes, and a retake does not extend that', async () => {
  const f = fixture();
  await f.open();
  await consent();
  await pass(200_000, 1000);
  await press('a-footer-secondary');
  while (!f.calls.includes('front')) await pass(500);
  await untilReview();
  await pass(120_000, 1000);
  await press('photo-retake-front');
  await press('photo-shutter');
  await pass(500);
  await press('photo-finish');
  await frame();
  expect(screen.getByTestId('photo-review')).toBeTruthy();
  expect(f.cancelled).toHaveLength(0);
  await pass(52_000, 500);
  expect(f.cancelled).toHaveLength(1);
  expect(screen.queryByTestId('photo-review')).toBeNull();
  expect(screen.getByText(/This scan ended and its photos were released/)).toBeTruthy();
  expect(f.analyses).toEqual([]);
});

test('a saved height fills in the optional field, can be changed or left out, and is used for this scan only', async () => {
  const f = fixture();
  const used = jest.spyOn(estimator, 'estimateBodyScanFromFrames');
  f.saveHeight({ heightCm: 177.8, unit: 'ft-in' });
  await f.open();
  const height = () => screen.getByTestId('photo-height-value').props.accessibilityValue.text;
  expect(height()).toBe('5′ 10″');
  await press('photo-height-unit-cm');
  expect(height()).toBe('178');
  await takePhotos();
  await next();
  expect(used.mock.lastCall![3]).toEqual({ heightCm: 177.8 });
  await press('scan-done');

  await press('body-guided-photos');
  await press('photo-height-clear');
  expect(height()).toBe('—');
  expect(screen.queryByTestId('photo-height-clear')).toBeNull();
  await takePhotos();
  await next();
  expect(used.mock.lastCall![3]).toEqual({});
  expect(globalThis.fetch).not.toHaveBeenCalled();
});

test('a height the estimator has no lengths for is said up front, in the chosen unit', async () => {
  const f = fixture();
  f.saveHeight({ heightCm: 134, unit: 'cm' });
  await f.open();
  expect(screen.getByText(/only for heights from 135 to 215 cm\. You’ll still get your proportions\./)).toBeTruthy();
  await press('photo-height-unit-ft-in');
  expect(screen.getByText(/only for heights from 4′ 5″ to 7′ 1″\./)).toBeTruthy();
  await fireEvent.press(screen.getByLabelText('Increase Height, ft in'));
  expect(screen.queryByText(/only for heights/)).toBeNull();
  expect(screen.getByText(/Form needs it to estimate your arm span and leg length/)).toBeTruthy();
});

test('a height typed before the saved one arrives is kept', async () => {
  const f = fixture();
  let arrive!: (value: SavedHeight) => void;
  f.saveHeight(new Promise<SavedHeight>(resolve => { arrive = resolve; }) as never);
  await f.open();
  await act(async () => { fireEvent.press(screen.getByLabelText('Increase Height, cm')); });
  await act(async () => { arrive({ heightCm: 150, unit: 'ft-in' }); });
  expect(screen.getByTestId('photo-height-value').props.accessibilityValue.text).toBe('170');
});

test('instructions use the largest size whose words stay whole and fit', () => {
  // A normal phone and a small one.
  for (const [width, height] of [[354, 300], [272, 200]] as const) {
    for (const { show } of [...Object.values(FIX), ...Object.values(STEP)]) {
      const size = promptSize(show, width, height), perLine = Math.floor(width / (size * 0.56));
      expect(Math.max(...show.split(' ').map(word => word.length))).toBeLessThanOrEqual(perLine);
      // 72 pt reads at 3 m with ordinary eyesight. A long word on a small phone may need less, but never under 40.
      expect(size).toBeGreaterThanOrEqual(width > 300 && !/\S{9}/.test(show) ? 64 : 40);
    }
  }
});

async function visionResult(f: ReturnType<typeof fixture>) {
  delete (f.port as { synthetic?: true }).synthetic;
  f.port.analyze = async (_, decision) => {
    f.analyses.push(decision);
    return pair(decision, { score: 0.8, sideTorso: scan.sideTorsoFor(0.63) });
  };
  await f.open();
  await takePhotos();
  await next();
  expect(screen.getByTestId('scan-result')).toBeTruthy();
}

/** copy.ts promises that Form never calls a proportion long, short or unusual. */
function expectNoBuildLabels() {
  for (const id of ['shoulderToHip', 'upperArmToForearm']) expect(screen.queryByTestId(`scan-range-${id}`)).toBeNull();
  for (const label of [/\b(long|short|unusual)\b/i, /middle ranges/i, /\b(medium|high)\b/i]) {
    expect(screen.queryByText(label)).toBeNull();
  }
}

test('Save to profile keeps only derived numbers and Body shows and deletes the saved scan', async () => {
  const f = fixture();
  await visionResult(f);
  expect(f.cancelled).toHaveLength(1);
  expect(screen.getByText('0.55–0.65')).toBeTruthy();
  expect(screen.getByTestId('scan-range-armSpanToHeight')).toBeTruthy();
  expectNoBuildLabels();
  expect(f.scans.save).not.toHaveBeenCalled();
  await press('scan-save');
  expect(f.scans.save).toHaveBeenCalledTimes(1);
  const [input, key] = f.scans.save.mock.calls[0]!;
  expect(key).toMatch(/^request-\d+$/);
  expect(input.ranges.torsoToLeg).toEqual({ value: 0.6, low: 0.55, high: 0.65 });
  expect(input.confidence).toBe('medium');
  expect(Number.isNaN(Date.parse(input.consentedAt))).toBe(false);
  expect(Object.keys(input).sort()).toEqual(['capture', 'confidence', 'consentedAt', 'disagreement', 'femurToTibiaRatio',
    'method', 'minimumConfidence', 'ranges', 'schema']);
  expect(JSON.stringify(input)).not.toMatch(/photo|image|joint|frame|lease|operation|preview|deviceModel/i);
  expect(screen.getByTestId('scan-saved')).toBeTruthy();
  expect(screen.queryByTestId('scan-save')).toBeNull();
  await press('scan-done');

  expect(screen.getByTestId('body-saved-scan')).toBeTruthy();
  expect(screen.getByText('0.55–0.65')).toBeTruthy();
  expectNoBuildLabels();
  await press('body-saved-scan-delete');
  await press('body-saved-scan-keep');
  expect(f.scans.remove).not.toHaveBeenCalled();
  await press('body-saved-scan-delete');
  await press('body-saved-scan-delete-confirm');
  expect(f.scans.remove).toHaveBeenCalledWith('synthetic-scan-1', expect.stringMatching(/^request-\d+$/));
  expect(screen.queryByTestId('body-saved-scan')).toBeNull();
  expect(globalThis.fetch).not.toHaveBeenCalled();
});

test('a failed save retries with the same key and payload and saves once', async () => {
  const f = fixture();
  const save = f.scans.save.getMockImplementation()!;
  f.scans.save.mockImplementationOnce(async () => { throw new Error('synthetic network'); });
  f.scans.save.mockImplementation(save);
  await visionResult(f);
  await press('scan-save');
  expect(screen.getByTestId('scan-save-failed')).toBeTruthy();
  await press('scan-save');
  expect(f.scans.save).toHaveBeenCalledTimes(2);
  expect(f.scans.save.mock.calls[1]).toEqual(f.scans.save.mock.calls[0]);
  expect(f.scans.saved).toHaveLength(1);
  expect(screen.getByTestId('scan-saved')).toBeTruthy();
});

test('saving is hidden when this server cannot keep scan results', async () => {
  const f = fixture();
  f.scans.latest.mockRejectedValue(new ApiError(501, 'body_scan_persistence_unavailable', 'unavailable'));
  await visionResult(f);
  expect(screen.queryByTestId('scan-save')).toBeNull();
  expect(screen.getByText(/Saving isn’t available right now/)).toBeTruthy();
  await press('scan-done');
  expect(screen.queryByTestId('body-saved-scan')).toBeNull();
  expect(f.scans.save).not.toHaveBeenCalled();
});

test('a saved scan from an earlier sign-in is never shown after a sign-in change', async () => {
  const f = fixture();
  let reply!: (scan: SavedBodyScan) => void;
  f.scans.latest.mockImplementationOnce(() => new Promise(resolve => { reply = resolve; }));
  const mounted = await render(f.body());
  const other = scanStore();
  await mounted.rerender(f.body({ ...f.session, sessionGeneration: 'another-sign-in' }, other));
  await act(async () => { reply(savedScan('earlier-sign-in')); });
  expect(other.latest).toHaveBeenCalled();
  expect(screen.queryByTestId('body-saved-scan')).toBeNull();
});

test('a save that finishes after a sign-in change is not shown to the next sign-in', async () => {
  const f = fixture();
  let reply!: () => void;
  const save = f.scans.save.getMockImplementation()!;
  f.scans.save.mockImplementation((input, key) => new Promise(resolve => { reply = () => resolve(save(input, key)); }));
  await visionResult(f);
  await press('scan-save');
  const other = scanStore();
  await screen.rerender(f.body({ ...f.session, sessionGeneration: 'another-sign-in' }, other));
  expect(screen.queryByTestId('scan-result')).toBeNull();
  await act(async () => { reply(); });
  expect(screen.queryByTestId('scan-saved')).toBeNull();
  expect(screen.queryByTestId('body-saved-scan')).toBeNull();
  expect(screen.getByTestId('body-overview')).toBeTruthy();
});

test('backgrounding clears a finished result from the screen', async () => {
  const f = fixture();
  await f.open();
  await takePhotos();
  await next();
  expect(screen.getByTestId('scan-result')).toBeTruthy();
  await f.appState('background');
  await f.appState('active');
  expect(screen.queryByTestId('scan-result')).toBeNull();
  expect(screen.getByTestId('body-overview')).toBeTruthy();
});

test('a saved scan that fails to load says so and loads on retry', async () => {
  const f = fixture();
  f.scans.saved.push(savedScan('synthetic-scan-1'));
  f.scans.latest.mockRejectedValueOnce(new ApiError(503, 'unavailable', 'synthetic outage'));
  await render(f.body());
  expect(screen.getByTestId('body-saved-scan-error')).toBeTruthy();
  expect(screen.queryByTestId('body-saved-scan')).toBeNull();
  await press('body-saved-scan-retry');
  expect(f.scans.latest).toHaveBeenCalledTimes(2);
  expect(screen.queryByTestId('body-saved-scan-error')).toBeNull();
  expect(screen.getByTestId('body-saved-scan')).toBeTruthy();
});

test('a confirmed delete is not reported as failed when the refresh after it fails', async () => {
  const f = fixture();
  f.scans.saved.push(savedScan('synthetic-scan-1'), savedScan('synthetic-scan-2'));
  await render(f.body());
  await press('body-saved-scan-delete');
  f.scans.latest.mockRejectedValueOnce(new ApiError(503, 'unavailable', 'synthetic outage'));
  await press('body-saved-scan-delete-confirm');
  expect(f.scans.remove).toHaveBeenCalledTimes(1);
  expect(screen.queryByTestId('body-saved-scan-delete-failed')).toBeNull();
  expect(screen.queryByTestId('body-saved-scan')).toBeNull();
  expect(screen.getByTestId('body-saved-scan-error')).toBeTruthy();
  await press('body-saved-scan-retry');
  expect(screen.getByTestId('body-saved-scan')).toBeTruthy();
});
