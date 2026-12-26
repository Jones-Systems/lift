import { afterEach, expect, jest, test } from '@jest/globals';
import { Dimensions, StyleSheet } from 'react-native';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react-native';
import { MC } from '../../../src/features/movement/copy';
import { FormCheck, MovementCaptureFlow } from '../../../src/features/movement/MovementCaptureFlow';
import type { FormCheckTarget } from '../../../src/features/movement/ports';
import { CLIP, SAVED_PROPORTIONS, bodyScans, clipResult, deferred, fakeNative, fakeStore, ports } from './harness';

// Command keys come from expo-crypto; the renderer realm uses Node's generator.
jest.mock('expo-crypto', () => ({
  ...jest.requireActual<typeof import('expo-crypto')>('expo-crypto'),
  randomUUID: () => require('node:crypto').randomUUID(),
}));

afterEach(async () => { await cleanup(); });

const target: FormCheckTarget = {
  exerciseKind: 'squat', exerciseLabel: 'Back squat', workoutSessionId: 'session-1', exerciseOccurrenceId: 'occ-1', setId: 'set-3', setRevision: 4,
};
const press = (id: string, event?: Parameters<typeof fireEvent.press>[1]) => fireEvent.press(screen.getByTestId(id), event);

async function openAnchorStep(withScan = true) {
  const fake = fakeNative();
  const { store } = fakeStore();
  const scans = bodyScans(withScan ? SAVED_PROPORTIONS : null);
  const view = await render(<FormCheck target={target} ports={ports({ fake, assessments: store, bodyScans: scans })} onClose={() => {}} />);
  expect(screen.getByTestId('movement-bodyscan-status').props.children).toBe(withScan ? MC.bodyScan.found : MC.bodyScan.none);
  expect(screen.getByTestId('movement-exercise-squat').props.accessibilityState).toMatchObject({ checked: true });
  await press('movement-choose-video');
  expect(screen.getByTestId('movement-anchor')).toBeTruthy();
  return { fake, store, scans, view };
}

test('post-clip: preview → tap the plate → progress → critique with bar path → save derived data → clip disposed', async () => {
  const { fake, store } = await openAnchorStep();
  expect(fake.named('extractClipPreviewFrame')[0]!.args).toEqual([CLIP, 0]);
  expect(screen.getByTestId('movement-anchor-status').props.children).toBe(MC.anchorMissing);
  // The preview is drawn 216 × 384 (portrait, capped height): the centre tap is the middle of the frame.
  await press('movement-anchor-target', { nativeEvent: { locationX: 108, locationY: 192 } });
  expect(screen.getByTestId('movement-anchor-status').props.children).toBe(MC.anchorSet);
  expect(screen.getByTestId('movement-anchor-reticle')).toBeTruthy();

  await press('movement-analyze');
  const [clipId, options] = fake.named('analyzeClip')[0]!.args as [string, Record<string, unknown>];
  expect(clipId).toBe(CLIP);
  expect(options).toMatchObject({
    exerciseKind: 'squat', sampleFps: 30, includePoseFrames: true,
    plateAnchor: { x: 0.5, y: 0.5, diameterMm: 450, diameterConfirmed: true, frameTimeSec: 0 },
    proportions: { torsoToLeg: 0.55, femurToTibia: 1.15 },
  });
  await act(async () => { fake.emit('onAnalysisProgress', { clipId: CLIP, progress: 0.5, framesAnalyzed: 150 }); });
  expect(screen.getByTestId('movement-progress-text').props.children).toBe('50%');
  // Another clip's progress is never shown.
  await act(async () => { fake.emit('onAnalysisProgress', { clipId: '7c9e6679-7425-40de-944b-e07fc1f90ae7', progress: 0.9, framesAnalyzed: 1 }); });
  expect(screen.getByTestId('movement-progress-text').props.children).toBe('50%');
  expect(fake.named('disposeClip')).toHaveLength(0);

  await act(async () => { fake.analysis.pending!.resolve(clipResult(CLIP, 'squat', true)); });
  expect(screen.getByTestId('movement-review')).toBeTruthy();
  expect(fake.named('disposeClip').map(c => c.args[0])).toEqual([CLIP]);
  expect(screen.getByText(MC.postClipBadge)).toBeTruthy();
  expect(screen.getByText(MC.calibrated(450))).toBeTruthy();
  expect(screen.getByTestId('movement-badge-bodyscan')).toBeTruthy();
  expect(screen.getByTestId('movement-review-title').props.children).toBe('Back squat');

  // The SVG replay: both phases of rep 1, the plumb line, the depth line and the stick figure.
  expect(screen.getByTestId('movement-overlay-path-r1-eccentric')).toBeTruthy();
  expect(screen.getByTestId('movement-overlay-path-r1-concentric')).toBeTruthy();
  expect(screen.getByTestId('movement-overlay-plumb')).toBeTruthy();
  expect(screen.getByTestId('movement-overlay-depth')).toBeTruthy();
  expect(screen.getAllByTestId('movement-overlay-bone').length).toBeGreaterThan(2);
  // Rep pills jump to that rep's bottom: rep 3 is selected and its bottom frame is in the target zone.
  await press('movement-overlay-rep-3');
  expect(screen.getByTestId('movement-overlay-rep-3').props.accessibilityState).toMatchObject({ selected: true });
  expect(String(screen.getByTestId('movement-overlay-frame').props.children)).toContain(MC.inZone);
  // Layer toggles remove what they control.
  await press('movement-overlay-toggle-skeleton');
  expect(screen.queryAllByTestId('movement-overlay-bone')).toHaveLength(0);
  await press('movement-overlay-toggle-guides');
  expect(screen.queryByTestId('movement-overlay-plumb')).toBeNull();
  await press('movement-overlay-toggle-bar');
  expect(screen.queryByTestId('movement-overlay-path-r1-eccentric')).toBeNull();

  // Per-rep table with calibrated speed and pass / watch / issue pills, and the capability strip.
  expect(screen.getByTestId('movement-row-1-speed').props.children).toMatch(/^\d\.\d\d m\/s$/);
  expect(within(screen.getByTestId('movement-row-1-status')).getByText(/^(Pass|Watch|Issue)$/)).toBeTruthy();
  expect(screen.getByTestId('movement-scores-overall')).toBeTruthy();
  expect(screen.getByText(MC.wentWell)).toBeTruthy();

  await press('movement-save');
  expect(store.saveMovementAssessment).toHaveBeenCalledTimes(1);
  const [input, key] = store.saveMovementAssessment.mock.calls[0]!;
  expect(typeof key).toBe('string');
  expect(input).toMatchObject({
    exerciseKind: 'squat', exerciseLabel: 'Back squat', captureMode: 'post_clip', workoutSessionId: 'session-1',
    exerciseOccurrenceId: 'occ-1', setId: 'set-3', setRevision: 4, bodyScanId: 'scan-1',
    captureProtocol: { plateCalibrated: true, plateDiameterMm: 450, trackerMode: 'pose_and_plate', cameraView: 'side' },
    critique: { proportionAdjusted: true },
  });
  expect(JSON.stringify(input)).not.toMatch(/file:|joints|poseFrames|uri/);
  expect(screen.getByTestId('movement-saved')).toBeTruthy();
  expect(screen.queryByTestId('movement-save')).toBeNull();
});

test('post-clip: the plate sizes wrap at normal text size, because all four are wider than a phone', async () => {
  const window = Dimensions.get('window'), device = Dimensions.get('screen');
  Dimensions.set({ window: { ...window, fontScale: 1 }, screen: { ...device, fontScale: 1 } });
  try {
    await openAnchorStep();
    expect(StyleSheet.flatten(screen.getByTestId('movement-plate').props.style)).toMatchObject({ flexWrap: 'wrap', flexShrink: 1 });
  } finally { Dimensions.set({ window, screen: device }); }
});

test('post-clip: Path only sends an unconfirmed anchor and the review withholds speed', async () => {
  const { fake } = await openAnchorStep(false);
  await press('movement-plate-none');
  await press('movement-anchor-target', { nativeEvent: { locationX: 54, locationY: 96 } });
  await press('movement-analyze');
  const options = fake.named('analyzeClip')[0]!.args[1] as Record<string, unknown>;
  expect(options.plateAnchor).toEqual({ x: 0.25, y: 0.25, diameterConfirmed: false, frameTimeSec: 0 });
  expect(options.proportions).toBeNull();
  await act(async () => { fake.analysis.pending!.resolve(clipResult(CLIP, 'squat', false)); });
  expect(within(screen.getByTestId('movement-badge-calibration')).getByText(MC.uncalibrated)).toBeTruthy();
  expect(screen.queryByTestId('movement-badge-bodyscan')).toBeNull();
  expect(screen.getByTestId('movement-row-1-speed').props.children).toBe(MC.uncalibrated);
  expect(screen.getByTestId('movement-readout-speed').props.children).toBe(MC.uncalibrated);
});

test('post-clip: Cancel stops the analysis, deletes the clip and ignores a late result', async () => {
  const { fake } = await openAnchorStep();
  await press('movement-analyze');
  await press('movement-cancel');
  expect(fake.named('cancelClipAnalysis').map(c => c.args[0])).toEqual([CLIP]);
  expect(fake.named('disposeClip').map(c => c.args[0])).toEqual([CLIP]);
  expect(screen.getByText(MC.analysisCancelled)).toBeTruthy();
  await act(async () => { fake.analysis.pending!.resolve(clipResult(CLIP, 'squat', true)); });
  expect(screen.queryByTestId('movement-review')).toBeNull();
  expect(screen.getByTestId('movement-setup')).toBeTruthy();
});

test('post-clip: a failed analysis explains itself and still deletes the clip', async () => {
  const { fake } = await openAnchorStep();
  await press('movement-analyze');
  await act(async () => { fake.analysis.pending!.reject(new Error('synthetic failure')); });
  expect(screen.getByText(MC.analysisFailed)).toBeTruthy();
  expect(fake.named('disposeClip').map(c => c.args[0])).toEqual([CLIP]);
});

test('closing the flow mid-analysis cancels it and deletes the clip', async () => {
  const fake = fakeNative();
  const flow = (visible: boolean) => <MovementCaptureFlow visible={visible} target={target} ports={ports({ fake })} onClose={() => {}} />;
  const view = await render(flow(true));
  await press('movement-choose-video');
  await press('movement-analyze');
  await view.rerender(flow(false));
  expect(fake.named('cancelClipAnalysis').map(c => c.args[0])).toEqual([CLIP]);
  expect(fake.named('disposeClip').map(c => c.args[0])).toEqual([CLIP]);
});

test('a video still being copied when the person closes or moves on is deleted and never opens later', async () => {
  const fake = fakeNative();
  const pick = fake.native.pickVideoFromLibrary;
  let copying = deferred<void>();
  fake.native.pickVideoFromLibrary = async () => { const picked = await pick(); await copying.promise; return picked; };
  const flow = (visible: boolean) => <MovementCaptureFlow visible={visible} target={target} ports={ports({ fake })} onClose={() => {}} />;
  const view = await render(flow(true));
  await press('movement-choose-video');
  await view.rerender(flow(false));
  await act(async () => { copying.resolve(); });
  expect(fake.named('disposeClip').map(c => c.args[0])).toEqual([CLIP]);

  copying = deferred<void>();
  await view.rerender(flow(true));
  await press('movement-choose-video');
  await press('movement-sample');
  expect(screen.getByTestId('movement-review')).toBeTruthy();
  await act(async () => { copying.resolve(); });
  expect(screen.getByTestId('movement-review')).toBeTruthy();
  expect(screen.queryByTestId('movement-anchor')).toBeNull();
  expect(fake.named('disposeClip').map(c => c.args[0])).toEqual([CLIP, CLIP]);
});

test('without a mapped lift, the person must pick one before choosing a video', async () => {
  const fake = fakeNative();
  await render(<FormCheck target={{ exerciseKind: null }} ports={ports({ fake })} onClose={() => {}} />);
  expect(screen.getByText(MC.exercisePick)).toBeTruthy();
  expect(screen.getByTestId('movement-choose-video').props.accessibilityState).toMatchObject({ disabled: true });
  await press('movement-exercise-deadlift');
  expect(screen.getByTestId('movement-choose-video').props.accessibilityState).toMatchObject({ disabled: false });
  await press('movement-choose-video');
  await press('movement-analyze');
  expect((fake.named('analyzeClip')[0]!.args[1] as { exerciseKind: string }).exerciseKind).toBe('deadlift');
});
