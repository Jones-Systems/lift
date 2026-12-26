// A made-up camera for screen tests. It sends the numbers a phone would send; no image, body or person is involved.
import React, { useLayoutEffect } from 'react';
import { jest } from '@jest/globals';
import { act, fireEvent, screen } from '@testing-library/react-native';
import { View } from 'react-native';
import type {
  CaptureFrame, CaptureLease, CapturePreview, CaptureView, PhotoAnalysisConsent, PhotoCaptureLivePort, PhotoCaptureLiveRenderer,
  PhotoCapturePort, PhotoCapturePreviewRenderer,
} from '../../../src/body/capture';
import type { PhotoLiveProps, PhotoPreviewProps } from '../../../src/body/qualifiedCapture';

type ScanFixture = {
  capture(changes?: Record<string, unknown>): Record<string, unknown>;
  observation(view: CaptureView, options?: Record<string, unknown>): Record<string, unknown>;
  pair(decision: PhotoAnalysisConsent, options?: Record<string, unknown>): { side: Record<string, unknown> } & Record<string, unknown>;
  sideTorsoFor(ratio: number): number;
};
// The same synthetic geometry the engine suites use.
export const scan = require('../../../src/body/__tests__/scanFixture.cjs') as ScanFixture;

/** The scores real people got in testing: a typical weakest point is about 0.7, never above 0.8. */
const REAL_SCORE = 0.7;
const lens = { intrinsics: { fx: 2250, fy: 2250, cx: 600, cy: 800 } };
/** Someone in the right pose about 3 m away. */
export const standing = (view: CaptureView, capture: Record<string, unknown> = {}) =>
  scan.observation(view, { score: REAL_SCORE, capture: { ...lens, ...capture } });
export const nobody = () => ({ stand: 1, personCount: 0, poseCount: 0, capture: scan.capture() });

type Watch = { lease: CaptureLease; view: CaptureView; onReading(value: unknown): void; onError(): void };
const BURST = 10;

/** Like a phone, the native view exists only from the next frame. Calling it any earlier fails, as it does there. */
function nativeView<R extends object>(ref: { current: R | null }, renderer: R) {
  let exists = false;
  const checked = Object.fromEntries(Object.entries(renderer).map(([name, call]) => [name, async (...args: unknown[]) => {
    if (!exists) throw Object.assign(new Error('Unable to find the view'), { code: 'ERR_VIEW_NOT_FOUND' });
    return (call as (...values: unknown[]) => unknown)(...args);
  }])) as R;
  ref.current = checked;
  const frame = requestAnimationFrame(() => { exists = true; });
  return () => { cancelAnimationFrame(frame); ref.current = null; };
}

export function scanCamera() {
  const calls: string[] = [], said: string[] = [], signals: string[] = [], lives: string[] = [];
  const shown: CapturePreview[] = [];
  let watching: Watch | null = null, sequence = 0, frame = 0;
  let burst: { left: number; done(): void } | null = null;
  let hold = false;
  const taken = async <T,>(value: () => T): Promise<T> => {
    if (hold) await new Promise<void>(resolve => { burst = { left: BURST, done: resolve }; });
    return value();
  };
  const again = (call: string, { leaseId }: CaptureLease, old: CaptureFrame) => {
    calls.push(call + ' ' + old.view);
    return taken(() => ({ status: 'captured' as const, leaseId, view: old.view, frameId: old.view + ++frame, replacedFrameId: old.frameId }));
  };
  const port = {
    async capture({ leaseId }, view) { calls.push(view); return taken(() => ({ leaseId, view, frameId: view + ++frame })); },
    async preview(_, original) { return { ...original, previewId: 'preview-' + original.frameId }; },
    invalidatePreviews: ({ leaseId }) => ({ leaseId, status: 'invalidated' }),
    retake: (lease, old) => again('retake', lease, old),
    extend: (lease, old, _, replace) => again(replace ? 'replace' : 'extend', lease, old),
    watch(lease, view, _, onReading, onError) {
      const mine: Watch = { lease, view, onReading, onError };
      watching = mine;
      return () => { if (watching === mine) watching = null; };
    },
    say: (_, text) => { said.push(text); },
    signal: (_, kind) => { signals.push(kind); },
  } satisfies Partial<PhotoCapturePort> & PhotoCaptureLivePort;
  const previews: PhotoCapturePreviewRenderer = {
    async show(preview) { shown.push(preview); return { status: 'attached', previewId: preview.previewId }; },
    async clear() { calls.push('clear'); },
  };
  const live: PhotoCaptureLiveRenderer = {
    async show(lease) { lives.push(lease.leaseId); return { status: 'attached', leaseId: lease.leaseId }; },
    async clear() { lives.push('clear'); },
  };
  function Preview({ ref }: PhotoPreviewProps) {
    useLayoutEffect(() => nativeView(ref, previews), [ref]);
    return <View testID="synthetic-preview" />;
  }
  function Live({ ref }: PhotoLiveProps) {
    useLayoutEffect(() => nativeView(ref, live), [ref]);
    return <View testID="synthetic-camera" />;
  }
  /** One position check, which is also a burst frame while a burst is running. */
  function send(observation: Record<string, unknown>) {
    if (!watching) return;
    const held = burst !== null;
    watching.onReading({ leaseId: watching.lease.leaseId, operationId: watching.lease.operationId, view: watching.view,
      sequence: ++sequence, held, observation });
    if (burst && --burst.left === 0) { const { done } = burst; burst = null; done(); }
  }
  return {
    port, previews, live, Preview, Live, calls, said, signals, lives, shown, send,
    see: (observation: Record<string, unknown>) => act(async () => { send(observation); }),
    watched: () => watching?.view ?? null,
    lose: () => act(async () => { watching?.onError(); }),
    /** From now on each photo takes ten checks, as on a phone, instead of answering at once. */
    burstTakesTime() { hold = true; },
    instant() { hold = false; },
  };
}
export type ScanCamera = ReturnType<typeof scanCamera>;

export const press = (id: string) => fireEvent.press(screen.getByTestId(id));
export const next = () => press('photo-next');
export const pass = async (ms: number, step = 500) => {
  for (let at = 0; at < ms; at += step) await act(async () => { jest.advanceTimersByTime(step); });
};
/** Lets a new page's native views appear and connect. */
export const frame = () => pass(20, 20);
/** Both choices, then Continue. */
export async function consent() {
  await press('photo-choice-photos');
  await press('photo-choice-derived');
  await next();
  await frame();
}
/** Waits out the running timer until the photos are ready to check. */
export async function untilReview(limit = 60_000) {
  for (let at = 0; at < limit && !screen.queryByTestId('photo-review'); at += 500) await pass(500);
  if (!screen.queryByTestId('photo-review')) throw new Error('The scan never reached the review.');
  await frame();
}
/** Uses the timer, which needs no position checks. */
export async function timedScan() {
  await press('a-footer-secondary');
  await untilReview();
}
/** Someone who does what they are told: walks away when asked and otherwise holds the pose. */
export async function obey(camera: ScanCamera, until: () => boolean, limit = 120_000) {
  for (let at = 0; at < limit && !until(); at += 100) {
    const away = /step away/.test(camera.said.at(-1) ?? '');
    await act(async () => {
      const view = camera.watched();
      if (view) camera.send(away ? nobody() : standing(view));
      jest.advanceTimersByTime(100);
    });
  }
  await frame();
}
