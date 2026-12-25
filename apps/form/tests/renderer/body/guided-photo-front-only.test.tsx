// The side view is one setting in capture/limits.ts. This turns it off there and runs the whole visit.
import React from 'react';
import { afterEach, beforeEach, expect, jest, test } from '@jest/globals';
import { cleanup, render, screen } from '@testing-library/react-native';
import { BodyFlow } from '../../../src/body/BodyFlow';
import type { PhotoAnalysisConsent, PhotoCapturePort } from '../../../src/body/capture';
import * as binding from '../../../src/body/qualifiedCapture';
import { consent, frame, next, obey, press, scan, scanCamera } from './scanCamera';

jest.mock('../../../src/body/capture/limits', () => ({
  ...jest.requireActual<Record<string, unknown>>('../../../src/body/capture/limits'), SCAN_VIEWS: ['front'],
}));

beforeEach(() => { jest.useFakeTimers(); });
afterEach(async () => { await cleanup(); jest.useRealTimers(); });

const says = (pattern: RegExp) => screen.queryAllByText(pattern).map(node => node.props.children);

test('with the side view off, no screen, prompt, photo or decision mentions a side', async () => {
  const camera = scanCamera();
  camera.burstTakesTime();
  const analyses: PhotoAnalysisConsent[] = [];
  let request = 0;
  const port: PhotoCapturePort = { ...camera.port, synthetic: true,
    availability: async () => ({ ready: true, reason: 'ready' }),
    permissionStatus: async () => ({ status: 'not_determined' }),
    requestPermission: async (_, requestId) => ({ requestId, status: 'granted' }),
    permissionRetirement: operation => ({ operation, status: 'retired' }),
    acquire: async ({ leaseId, requestId }) => ({ leaseId, requestId, operationId: 'operation' }),
    cancel: async ({ leaseId }) => ({ leaseId, status: 'released' }),
    isAnalysisCurrent: () => true,
    analyze: async (_, decision) => { analyses.push(decision); return scan.pair(decision); } };
  jest.spyOn(binding, 'qualifiedCapture').mockReturnValue({ port, Preview: camera.Preview, Live: camera.Live });
  await render(<BodyFlow appMode="basic" onClose={() => {}} accountId="synthetic" scans={null} photoSession={{
    accountId: 'synthetic', sessionGeneration: 'sign-in', signal: new AbortController().signal, isCurrentSession: () => true,
    createRequestId: () => 'request-' + ++request, retainCleanup: () => {} }} />);
  await press('body-guided-photos');
  const twoViews = /\bside\b|sideways|\bviews\b/i;
  expect(says(twoViews)).toEqual([]);
  await consent();
  expect(says(twoViews)).toEqual([]);
  await next();
  await frame();
  expect(says(twoViews)).toEqual([]);
  await next();
  expect(screen.getByTestId('photo-step')).toHaveTextContent('Front · 1 of 2');
  await obey(camera, () => screen.queryByTestId('photo-review') !== null);
  expect(camera.calls.filter(call => /front|side/.test(call))).toEqual(['front', 'extend front']);
  expect(camera.said.filter(text => twoViews.test(text))).toEqual([]);
  expect(screen.getByText('Check your photo')).toBeTruthy();
  expect(says(twoViews)).toEqual([]);
  expect(screen.queryByTestId('photo-retake-side')).toBeNull();
  await next();
  expect(analyses).toEqual([expect.objectContaining({ frontFrameId: 'front2', sideFrameId: null })]);
  expect(screen.getByTestId('scan-result')).toBeTruthy();
});
