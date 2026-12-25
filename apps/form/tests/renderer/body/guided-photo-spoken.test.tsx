// What VoiceOver hears while the camera works, when nobody may be close enough to see the screen.
import React, { useLayoutEffect } from 'react';
import { afterEach, expect, jest, test } from '@jest/globals';
import { AccessibilityInfo, View } from 'react-native';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react-native';
import type { CaptureView, PhotoCaptureLifecycle } from '../../../src/body/capture';
import { GuidedPhoto } from '../../../src/body/GuidedPhoto';
import type { PhotoPreviewProps } from '../../../src/body/qualifiedCapture';

afterEach(async () => { await cleanup(); jest.restoreAllMocks(); });

function Preview({ ref }: PhotoPreviewProps) {
  useLayoutEffect(() => {
    ref.current = { show: async preview => ({ status: 'attached', previewId: preview.previewId }), clear: async () => {} };
    return () => { ref.current = null; };
  }, [ref]);
  return <View />;
}

test('each wait is spoken, and so is a photo that is ready to check', async () => {
  const said: string[] = [];
  jest.spyOn(AccessibilityInfo, 'announceForAccessibility').mockImplementation(text => { said.push(text); });
  const frame = (view: CaptureView) => ({ leaseId: 'lease', view, frameId: view });
  const lifecycle = {
    identity: { shellSessionGeneration: 'shell', bodyFence: { accountId: 'synthetic', generation: 1 } },
    availability: async () => ({ ready: true, reason: 'ready' }),
    permissionStatus: async () => ({ status: 'granted' }),
    getScope: () => ({}), acquire: async () => ({}),
    capture: async (view: CaptureView) => frame(view),
    preview: async (view: CaptureView) => ({ ...frame(view), previewId: `preview-${view}` }),
  } as unknown as PhotoCaptureLifecycle;
  await render(<GuidedPhoto lifecycle={lifecycle} Preview={Preview} current={() => true} consented
    decide={() => {}} complete={() => {}} end={reason => { throw new Error(reason); }} />);
  const next = async () => { await act(async () => { fireEvent.press(screen.getByTestId('photo-next')); }); };
  await next();
  expect(said).toEqual(['Checking camera access…']);
  await next();
  expect(screen.getByTestId('photo-review-front')).toBeTruthy();
  expect(said.slice(1)).toEqual(['Taking the front photo…', 'The front photo is ready to check.']);
});
