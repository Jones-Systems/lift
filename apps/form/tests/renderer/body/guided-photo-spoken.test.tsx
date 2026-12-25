// What VoiceOver says during a scan, when nobody may be close enough to see the screen.
import React from 'react';
import { afterEach, beforeEach, expect, jest, test } from '@jest/globals';
import { AccessibilityInfo } from 'react-native';
import { act, cleanup, render, screen } from '@testing-library/react-native';
import { createPhotoCaptureLifecycle, type CaptureView } from '../../../src/body/capture';
import { STEP } from '../../../src/body/capture/prompts';
import { GuidedPhoto } from '../../../src/body/GuidedPhoto';
import { next, obey, pass, scanCamera, standing, untilReview } from './scanCamera';

beforeEach(() => { jest.useFakeTimers(); });
afterEach(async () => { await cleanup(); jest.useRealTimers(); jest.restoreAllMocks(); });

async function open(views: readonly CaptureView[], reader: boolean) {
  const announced: string[] = [];
  jest.spyOn(AccessibilityInfo, 'announceForAccessibility').mockImplementation(text => { announced.push(text); });
  jest.spyOn(AccessibilityInfo, 'isScreenReaderEnabled').mockResolvedValue(reader);
  const camera = scanCamera();
  let request = 0;
  const lifecycle = createPhotoCaptureLifecycle({
    bodyFence: { accountId: 'synthetic', generation: 1 }, shellSessionGeneration: 'shell', signal: new AbortController().signal,
    createRequestId: () => 'request-' + ++request, isCurrentAuth: () => true, isCurrentShellSession: () => true,
    isCurrentBodySession: () => true, views,
  }, { ...camera.port, synthetic: true,
    availability: async () => ({ ready: true, reason: 'ready' }),
    permissionStatus: async () => ({ status: 'granted' }),
    acquire: async ({ leaseId, requestId }) => ({ leaseId, requestId, operationId: 'operation' }),
    cancel: async ({ leaseId }) => ({ leaseId, status: 'released' }) });
  await render(<GuidedPhoto lifecycle={lifecycle} Preview={camera.Preview} Live={camera.Live} views={views} current={() => true} consented
    decide={() => {}} complete={() => {}} end={reason => { throw new Error(reason); }} />);
  return { camera, announced };
}

test('VoiceOver speaks each wait, every step and the finished photos, and Form’s own voice stays quiet', async () => {
  const { camera, announced } = await open(['front', 'side'], true);
  camera.burstTakesTime();
  await next();
  expect(announced).toEqual(['Starting the camera…']);
  // The voice switch would do nothing here, so it is not offered.
  expect(screen.queryByTestId('photo-voice')).toBeNull();
  await camera.see(standing('front', { rollDeg: 9 }));
  await camera.see(standing('front'));
  await pass(1500);
  expect(announced.slice(1)).toEqual(['The phone is level.']);
  await next();
  expect(announced.at(-1)).toBe(STEP.front_start.say);
  await obey({ ...camera, said: announced }, () => screen.queryByTestId('photo-review') !== null);
  expect(announced.filter(text => /^\d$/.test(text)).join('')).toBe('321321321321');
  for (const line of [STEP.turn, STEP.step_away, STEP.done]) expect(announced).toContain(line.say);
  expect(announced.slice(-2)).toEqual(['Getting your photos ready…', 'Your photos are ready to check.']);
  expect(camera.said).toEqual([]);
  expect(camera.signals).toEqual(['done']);
});

test('without VoiceOver the waits are still announced and Form speaks the steps itself', async () => {
  const { camera, announced } = await open(['front'], false);
  await next();
  await act(async () => {});
  expect(screen.getByTestId('photo-voice')).toBeTruthy();
  await next();
  await camera.lose();
  await untilReview();
  expect(camera.said).toContain(STEP.timer_front.say);
  expect(announced).toEqual(['Starting the camera…', 'Getting your photos ready…', 'Your photo is ready to check.']);
});
