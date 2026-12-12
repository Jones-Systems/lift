import React, { useLayoutEffect } from 'react';
import { afterEach, expect, jest, test } from '@jest/globals';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react-native';
import { AppState, BackHandler, View, type AppStateStatus } from 'react-native';
import { BodyFlow } from '../../src/body/BodyFlow';
import type {
  CaptureCleanup, CaptureLease, CapturePreview, CaptureScope, CaptureView, PhotoAnalysisConsent,
  PhotoCapturePort, PhotoCapturePreviewRenderer,
} from '../../src/body/capture';
import * as capture from '../../src/body/qualifiedCapture';
import { MotionProvider } from '../../src/features/shared/motionProvider';
import * as native from '../../src/native/runtime';

afterEach(async () => { await cleanup(); });

function observation(view: CaptureView, frameId: string) {
  const point = (x: number, y: number) => ({ x: 0.5 + x, y, confidence: 0.9 });
  const joints: Record<string, ReturnType<typeof point>> = { nose: point(0, 0.1) };
  for (const [name, sign] of [['left', 1], ['right', -1]] as const) {
    const leg = sign * (view === 'front' ? 0.06 : 0.01);
    joints[name + 'Shoulder'] = point(sign * (view === 'front' ? 0.09 : 0.01), 0.2);
    joints[name + 'Hip'] = point(leg, 0.5);
    joints[name + 'Knee'] = point(leg, 0.7);
    joints[name + 'Ankle'] = point(leg, 0.9);
    if (view === 'front') {
      joints[name + 'Elbow'] = point(sign * 0.21, 0.2);
      joints[name + 'Wrist'] = point(sign * 0.31, 0.2);
    }
  }
  return { view, frameId, aspectRatio: 1, personAligned: true, personCount: 1, poseCount: 1, confidence: 0.9, joints };
}

function pair(decision: PhotoAnalysisConsent) {
  return { leaseId: decision.leaseId, operationId: decision.operationId,
    front: observation('front', decision.frontFrameId), side: observation('side', decision.sideFrameId) };
}

const press = (id: string) => fireEvent.press(screen.getByTestId(id));
const next = () => press('photo-next');

function fixture() {
  const controller = new AbortController();
  const onClose = jest.fn();
  const cleanups: Promise<CaptureCleanup>[] = [];
  const calls: string[] = [];
  const analyses: PhotoAnalysisConsent[] = [];
  const scopes: (CaptureScope | undefined)[] = [];
  const cancelled: CaptureLease[] = [];
  const shown: CapturePreview[] = [];
  let request = 0, frame = 0;
  const session: capture.PhotoSession = {
    accountId: 'synthetic-account', sessionGeneration: 'synthetic-sign-in', signal: controller.signal,
    isCurrentSession: () => !controller.signal.aborted, createRequestId: () => 'request-' + ++request,
    retainCleanup: receipt => { cleanups.push(receipt); },
  };
  const port: PhotoCapturePort = {
    synthetic: true,
    async availability() { calls.push('availability'); return { ready: true, reason: 'ready' }; },
    async permissionStatus(scope) { calls.push('permission'); scopes.push(scope); return { status: 'granted' }; },
    async requestPermission(scope, requestId) { calls.push('request'); scopes.push(scope); return { requestId, status: 'granted' }; },
    permissionRetirement: operation => ({ operation, status: 'retired' }),
    async acquire({ leaseId, requestId }, scope) {
      calls.push('acquire'); scopes.push(scope);
      return { leaseId, requestId, operationId: 'operation' };
    },
    async capture({ leaseId }, view) { calls.push(view); return { leaseId, view, frameId: view + ++frame }; },
    async preview(_, original) { return { ...original, previewId: 'preview-' + original.frameId }; },
    invalidatePreviews: ({ leaseId }) => ({ leaseId, status: 'invalidated' }),
    async retake({ leaseId }, old) {
      return { status: 'captured', leaseId, view: old.view, frameId: old.view + ++frame, replacedFrameId: old.frameId };
    },
    isAnalysisCurrent: () => true,
    async analyze(_, decision, scope) { analyses.push(decision); scopes.push(scope); return pair(decision); },
    async cancel(lease) { cancelled.push(lease); return { leaseId: lease.leaseId, status: 'released' }; },
  };
  const renderer: PhotoCapturePreviewRenderer = {
    async show(preview) { shown.push(preview); return { status: 'attached', previewId: preview.previewId }; },
    async clear() { calls.push('clear'); },
  };
  function Preview({ ref }: capture.PhotoPreviewProps) {
    useLayoutEffect(() => {
      ref.current = renderer;
      return () => { ref.current = null; };
    }, [ref]);
    return <View testID="synthetic-preview" />;
  }
  const body = (host = session) => (
    <MotionProvider reduceMotion>
      <BodyFlow appMode="basic" onClose={onClose} accountId={host.accountId} photoSession={host} />
    </MotionProvider>
  );
  const listeners = new Set<(value: AppStateStatus) => void>();
  async function open() {
    jest.spyOn(capture, 'qualifiedCapture').mockReturnValue({ port, Preview });
    jest.spyOn(AppState, 'addEventListener').mockImplementation((type, listener) => {
      if (type === 'change') listeners.add(listener);
      return { remove: () => { listeners.delete(listener); } };
    });
    const rendered = await render(body());
    await press('body-guided-photos');
    return rendered;
  }
  return { port, renderer, session, controller, cleanups, calls, analyses, scopes, cancelled, shown, open, body, onClose,
    appState: (state: AppStateStatus) => act(async () => { listeners.forEach(listener => listener(state)); }) };
}

async function consent() {
  await press('photo-choice-photos');
  await press('photo-choice-derived');
  await next();
}

async function confirmPair() {
  await consent();
  for (const view of ['front', 'side']) {
    expect(screen.getByTestId('photo-capture-' + view)).toBeTruthy();
    await next();
    expect(screen.getByTestId('photo-review-' + view)).toBeTruthy();
    await next();
  }
  expect(screen.getByTestId('photo-pair')).toBeTruthy();
}

test('a shell binding alone cannot probe the disabled camera or change manual entry', async () => {
  const bind = jest.spyOn(native, 'bindFormNativeModule');
  await render(fixture().body());
  expect(screen.queryByTestId('body-guided-photos')).toBeNull();
  expect(screen.getByTestId('body-unavailable-cameraCapture')).toBeTruthy();
  expect(screen.getByTestId('body-unavailable-automaticEstimates')).toBeTruthy();
  expect(screen.getByText(/Photo capture is off because Form hasn’t verified/)).toBeTruthy();
  expect(screen.getByText(/Form hasn’t verified a method for estimating measurements/)).toBeTruthy();
  await press('body-continue');
  await press('body-session-only');
  await press('body-purpose-continue');
  await press('body-protocol-enter');
  expect(screen.getByTestId('body-measure')).toBeTruthy();
  expect(bind).not.toHaveBeenCalledWith('FormPhotoCapture');
});

test('session choices, system permission, view confirmations and comparison are separate decisions', async () => {
  const f = fixture();
  f.port.permissionStatus = async () => ({ status: 'not_determined' });
  await f.open();
  await press('photo-choice-photos');
  expect(screen.getByTestId('photo-next').props.accessibilityState.disabled).toBe(true);
  expect(f.calls).toEqual([]);
  await press('photo-choice-derived');
  await next();
  expect(screen.getByTestId('photo-permission')).toBeTruthy();
  expect(f.calls).toEqual(['availability']);
  await next();
  expect(f.calls).toContain('request');
  expect(f.calls).not.toContain('acquire');
  await next();
  await press('photo-retake-front');
  expect(f.shown.map(p => p.frameId)).toEqual(['front1', 'front2']);
  await next();
  expect(f.calls).not.toContain('side');
  await next();
  await next();
  expect(f.analyses).toEqual([]);
  await next();
  expect(f.analyses).toEqual([{ purpose: 'on_device_ratios_v1', decision: 'allow', leaseId: 'request-2',
    operationId: 'operation', frontFrameId: 'front2', sideFrameId: 'side3' }]);
  const only = { choice: 'session_only', consentVersion: null };
  for (const scope of f.scopes) {
    expect(scope).toEqual({ accountId: f.session.accountId, generation: 0, shellSessionGeneration: f.session.sessionGeneration,
      choices: { photos: only, derived: only } });
  }
  expect(screen.getByText('Sample views')).toBeTruthy();
  expect(screen.getAllByText('0.7–0.8')).toHaveLength(2);
  expect(screen.queryByText(/\b(cm|mm|inches|kg)\b|front2|side3|request-2|preview-/i)).toBeNull();
  expect(globalThis.fetch).not.toHaveBeenCalled();
  await press('photo-done');
  expect(screen.getByTestId('body-overview')).toBeTruthy();
  expect(f.cancelled).toHaveLength(1);
  expect(await f.cleanups[0]).toMatchObject({ status: 'released', erasureConfirmed: false });
  await press('body-guided-photos');
  expect(screen.getByTestId('photo-choice-photos').props.accessibilityState.checked).toBe(false);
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
  expect(screen.getByTestId('body-session-only').props.accessibilityState.checked).toBe(false);
  expect(screen.getByTestId('body-purpose-continue').props.accessibilityState.disabled).toBe(true);
  expect(screen.getByTestId('body-choice-retainedPhotos')).toBeTruthy();
  await press('body-session-only');
  await press('body-purpose-continue');
  expect(screen.getByText('Step 2 of 4')).toBeTruthy();
  expect(screen.getByText(/Manual entry doesn’t use the camera/)).toBeTruthy();
  await press('body-session-pill');
  expect(screen.getByTestId('body-session-sheet')).toBeTruthy();
  await press('body-session-close');
  await press('body-protocol-enter');
  await press('body-construct-stature');
  await fireEvent.changeText(screen.getByTestId('body-value-input'), '170');
  await press('body-by-self');
  await press('body-measure-commit');
  await press('a-footer-secondary');
  expect(screen.getByTestId('body-result-stature:none')).toBeTruthy();
  expect(f.calls).toEqual(['availability']);
  expect(f.analyses).toEqual([]);
});

test('a mismatched preview cannot be confirmed and unknown cleanup blocks another camera attempt', async () => {
  const f = fixture();
  f.renderer.show = async () => ({ previewId: 'stale', status: 'attached' });
  f.port.cancel = async ({ leaseId }) => ({ leaseId, status: 'unknown' });
  await f.open();
  await consent();
  await next();
  expect(screen.getByText(/couldn’t confirm the camera session ended/)).toBeTruthy();
  expect(screen.getByTestId('body-guided-photos').props.onPress).toBeUndefined();
  await press('body-guided-photos');
  expect(screen.queryByTestId('photo-consent')).toBeNull();
  expect(f.calls).not.toContain('side');
  expect(await f.cleanups[0]).toMatchObject({ status: 'unknown', lease: { leaseId: 'request-1', operationId: 'operation' } });
});

test('an unusable side view withholds numbers and its replacement needs confirmation and fresh consent', async () => {
  const f = fixture();
  f.port.analyze = async (_, decision) => {
    f.analyses.push(decision);
    if (f.analyses.length > 1) return pair(decision);
    return { ...pair(decision), side: { view: 'side', frameId: decision.sideFrameId, poseCount: 2, personCount: 2 } };
  };
  await f.open();
  await confirmPair();
  await next();
  expect(screen.getByText(/Check the side view/)).toBeTruthy();
  expect(screen.queryByText(/\d–\d/)).toBeNull();
  await press('photo-retake-side');
  expect(screen.getByTestId('photo-review-side')).toBeTruthy();
  await next();
  expect(screen.getByTestId('photo-pair')).toBeTruthy();
  expect(f.analyses).toHaveLength(1);
  await next();
  expect(f.analyses[1]).toMatchObject({ frontFrameId: 'front1', sideFrameId: 'side3' });
  expect(screen.getByText('Ratios in the photos')).toBeTruthy();
});

test('a failed retake drops the previous result and requires a new front view without replacing the side', async () => {
  const f = fixture();
  f.port.retake = async ({ leaseId }, old) => ({
    status: 'failed', reason: 'capture_failed', leaseId, view: old.view, replacedFrameId: old.frameId,
  });
  await f.open();
  await confirmPair();
  await next();
  expect(screen.getByText('Ratios in the photos')).toBeTruthy();
  await press('photo-retake-front');
  expect(screen.getByText(/That retake failed/)).toBeTruthy();
  expect(screen.queryByTestId('photo-result')).toBeNull();
  await next();
  expect(screen.getByTestId('photo-review-front')).toBeTruthy();
  await next();
  expect(f.analyses).toHaveLength(1);
  await next();
  expect(f.analyses[1]).toMatchObject({ frontFrameId: 'front3', sideFrameId: 'side2' });
});

test.each(['back', 'hardware-back', 'background', 'abort', 'sign-in', 'unmount'])('late analysis after %s cannot restore a result', async action => {
  const f = fixture();
  const back = jest.spyOn(BackHandler, 'addEventListener');
  let reply!: () => void;
  f.port.analyze = async (_, decision) => new Promise(resolve => { reply = () => resolve(pair(decision)); });
  const mounted = await f.open();
  await confirmPair();
  await next();
  expect(screen.getByText('Comparing the two views…')).toBeTruthy();
  if (action === 'back') await press('a-back');
  if (action === 'hardware-back') {
    const handler = back.mock.calls.find(([event]) => event === 'hardwareBackPress')?.[1];
    await act(async () => { expect(handler?.({ type: 'hardwareBackPress', timeStamp: 1 })).toBe(true); });
  }
  if (action === 'background') { await f.appState('background'); await f.appState('active'); }
  if (action === 'abort') await act(async () => { f.controller.abort(); });
  if (action === 'sign-in') await mounted.rerender(f.body({ ...f.session, sessionGeneration: 'another-sign-in' }));
  if (action === 'unmount') await mounted.unmount();
  expect(f.onClose).not.toHaveBeenCalled();
  expect(f.cleanups).toHaveLength(1);
  await act(async () => { reply(); });
  expect(f.cancelled).toHaveLength(1);
  expect(f.cancelled[0]).toMatchObject({ leaseId: 'request-1', operationId: 'operation' });
  if (action !== 'unmount') {
    expect(screen.getByTestId('body-overview')).toBeTruthy();
    expect(screen.queryByTestId('photo-result')).toBeNull();
  }
});
