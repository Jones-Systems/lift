import React from 'react';
import { afterEach, beforeEach, expect, jest, test } from '@jest/globals';
import { AppState, Linking, type AppStateStatus } from 'react-native';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react-native';
import type { SpeechPort } from '../../src/features/contract';
import { VoiceSheet } from '../../src/features/onboarding/VoiceSheet';
import { COPY } from '../../src/features/shared/copy';
import { openAppSettings } from '../../src/native/openSettings';
import type { SpeechAvailability, SpeechDraft, SpeechPermission } from '../../src/native/speech.types';

// A denied or restricted microphone/speech permission must explain itself, offer Settings and typing,
// re-read permission when the app returns to the foreground, and never prompt on its own.

const availability = (microphone: SpeechPermission, speech: SpeechPermission): SpeechAvailability => ({
  available: microphone === 'granted' && speech === 'granted',
  reason: microphone === 'granted' && speech === 'granted' ? 'available' : 'permission_denied',
  locale: 'en-US', permissions: { microphone, speech }, onDeviceSupported: true,
});

function mountVoice(initial: SpeechAvailability) {
  let next = initial;
  const foreground: ((status: AppStateStatus) => void)[] = [];
  const observers: ((draft: SpeechDraft | null) => void)[] = [];
  jest.spyOn(AppState, 'addEventListener').mockImplementation((_type, listener) => {
    foreground.push(listener);
    const remove = () => { foreground.splice(foreground.indexOf(listener), 1); };
    return { remove } as ReturnType<typeof AppState.addEventListener>;
  });
  const port = {
    availability: jest.fn(async () => next),
    requestPermissions: jest.fn(async () => ({ microphone: 'denied', speech: 'denied' }) as const),
    start: jest.fn(async () => 'synthetic-session'),
    stop: jest.fn(async () => {}), cancel: jest.fn(async () => {}),
    subscribe: jest.fn((observer: (draft: SpeechDraft | null) => void) => { observers.push(observer); return { remove() {} }; }),
    acceptReview: jest.fn(), dispose: jest.fn(async () => {}),
  };
  const onOpenSettings = jest.fn(), onClose = jest.fn(), onUse = jest.fn();
  return {
    port, onOpenSettings, onClose, onUse,
    set(value: SpeechAvailability) { next = value; },
    async mount() {
      await render(<VoiceSheet visible speech={port as unknown as SpeechPort} onOpenSettings={onOpenSettings}
        onClose={onClose} onUse={onUse} />);
    },
    async returnToApp(status: AppStateStatus = 'active') {
      await act(async () => { [...foreground].forEach(listener => listener(status)); });
    },
    async draft(state: SpeechDraft['state'], text = '', sessionId = 'synthetic-session') {
      const draft: SpeechDraft = { sessionId, locale: 'en-US', text, isFinal: state === 'review', state, error: null };
      await act(async () => { observers.forEach(observer => observer(draft)); });
    },
    listeners: () => foreground.length,
  };
}

beforeEach(() => { jest.spyOn(Linking, 'openSettings').mockResolvedValue(); });
afterEach(async () => { await cleanup(); });

test('denied permission explains what voice needs and offers Settings and typing', async () => {
  const f = mountVoice(availability('denied', 'granted'));
  await f.mount();
  expect(screen.getByText('Microphone is off')).toBeTruthy();
  expect(screen.getByTestId('a-voice-off-copy')).toHaveTextContent(COPY.speechDenied);
  expect(COPY.speechDenied).toMatch(/microphone and speech recognition/);
  await fireEvent.press(screen.getByTestId('a-voice-settings'));
  expect(f.onOpenSettings).toHaveBeenCalledTimes(1);
  await fireEvent.press(screen.getByTestId('a-voice-type'));
  expect(f.onClose).toHaveBeenCalledTimes(1);
  // Neither the denial nor reaching either action prompts or records.
  expect(f.port.requestPermissions).not.toHaveBeenCalled();
  expect(f.port.start).not.toHaveBeenCalled();
});

test('a denied speech permission is treated the same as a denied microphone', async () => {
  const f = mountVoice(availability('granted', 'denied'));
  await f.mount();
  expect(screen.getByTestId('a-voice-off-copy')).toHaveTextContent(COPY.speechDenied);
  expect(screen.getByTestId('a-voice-settings')).toBeTruthy();
});

test('restricted permission says Form cannot change it, leads with typing and keeps Settings reachable', async () => {
  const f = mountVoice(availability('restricted', 'granted'));
  await f.mount();
  expect(screen.getByText('Voice is restricted')).toBeTruthy();
  expect(screen.getByTestId('a-voice-off-copy')).toHaveTextContent(COPY.speechRestricted);
  expect(COPY.speechRestricted).toMatch(/Screen Time or device management/);
  await fireEvent.press(screen.getByTestId('a-voice-settings'));
  expect(f.onOpenSettings).toHaveBeenCalledTimes(1);
  await fireEvent.press(screen.getByTestId('a-voice-type'));
  expect(f.onClose).toHaveBeenCalledTimes(1);
  expect(f.port.requestPermissions).not.toHaveBeenCalled();
  expect(f.port.start).not.toHaveBeenCalled();
});

test('a denial the person can undo outranks a restriction they cannot', async () => {
  const f = mountVoice(availability('denied', 'restricted'));
  await f.mount();
  expect(screen.getByTestId('a-voice-off-copy')).toHaveTextContent(COPY.speechDenied);
});

test('granted after returning from Settings starts listening without any permission prompt', async () => {
  const f = mountVoice(availability('denied', 'granted'));
  await f.mount();
  expect(screen.getByTestId('a-voice-settings')).toBeTruthy();
  expect(f.port.availability).toHaveBeenCalledTimes(1);

  f.set(availability('granted', 'granted'));
  await f.returnToApp();

  expect(f.port.availability).toHaveBeenCalledTimes(2);
  expect(f.port.start).toHaveBeenCalledTimes(1);
  expect(f.port.requestPermissions).not.toHaveBeenCalled();
  expect(screen.getByTestId('a-voice-live')).toBeTruthy();
  expect(screen.queryByTestId('a-voice-settings')).toBeNull();
  // Once listening, later foreground events no longer re-check.
  expect(f.listeners()).toBe(0);
});

test('restricted becomes listening after the restriction is lifted and the app returns', async () => {
  const f = mountVoice(availability('restricted', 'granted'));
  await f.mount();
  f.set(availability('granted', 'granted'));
  await f.returnToApp();
  expect(f.port.start).toHaveBeenCalledTimes(1);
  expect(screen.getByTestId('a-voice-live')).toBeTruthy();
});

test('still denied after returning keeps the recovery actions and never re-prompts, however often the app returns', async () => {
  const f = mountVoice(availability('denied', 'granted'));
  await f.mount();
  for (let i = 0; i < 3; i += 1) await f.returnToApp();
  expect(f.port.availability).toHaveBeenCalledTimes(4);
  expect(f.port.requestPermissions).not.toHaveBeenCalled();
  expect(f.port.start).not.toHaveBeenCalled();
  expect(screen.getByTestId('a-voice-settings')).toBeTruthy();
  expect(screen.getByTestId('a-voice-type')).toBeTruthy();
});

test('leaving the app does not re-check, and a failed re-check keeps the recovery actions', async () => {
  const f = mountVoice(availability('denied', 'granted'));
  await f.mount();
  await f.returnToApp('background');
  await f.returnToApp('inactive');
  expect(f.port.availability).toHaveBeenCalledTimes(1);
  f.port.availability.mockRejectedValueOnce(new Error('synthetic probe failure'));
  await f.returnToApp();
  expect(f.port.availability).toHaveBeenCalledTimes(2);
  expect(screen.getByText('Microphone is off')).toBeTruthy();
  expect(screen.getByTestId('a-voice-settings')).toBeTruthy();
});

test('voice that is granted on return but fails to start is reported, not left listening', async () => {
  const f = mountVoice(availability('denied', 'granted'));
  await f.mount();
  f.set(availability('granted', 'granted'));
  f.port.start.mockRejectedValueOnce(new Error('synthetic start failure'));
  await f.returnToApp();
  expect(f.port.start).toHaveBeenCalledTimes(1);
  expect(screen.queryByTestId('a-voice-live')).toBeNull();
  expect(screen.getByText('Voice isn’t available')).toBeTruthy();
  expect(screen.getByTestId('a-voice-type')).toBeTruthy();
});

test('a denied person who later restricts voice sees the restricted explanation on return', async () => {
  const f = mountVoice(availability('denied', 'granted'));
  await f.mount();
  f.set(availability('restricted', 'granted'));
  await f.returnToApp();
  expect(screen.getByTestId('a-voice-off-copy')).toHaveTextContent(COPY.speechRestricted);
  expect(f.port.requestPermissions).not.toHaveBeenCalled();
});

test('recording cut off by a phone call or by leaving the app stops showing Listening and can be tried again', async () => {
  const f = mountVoice(availability('granted', 'granted'));
  await f.mount();
  await f.draft('recording', 'I bench on');
  expect(screen.getByTestId('a-voice-partial')).toHaveTextContent('I bench on');
  // iOS ends the capture without an error, so the adapter reports only a discarded draft.
  await f.draft('discarded');
  expect(screen.queryByTestId('a-voice-live')).toBeNull();
  expect(screen.queryByTestId('a-voice-done')).toBeNull();
  expect(screen.getByText(COPY.speechMissed)).toBeTruthy();
  f.port.start.mockResolvedValueOnce('synthetic-retry');
  await fireEvent.press(screen.getByTestId('a-voice-retry'));
  // A late event from the ended capture does not disturb the new one.
  await f.draft('discarded');
  await f.draft('recording', 'I bench on Mondays', 'synthetic-retry');
  expect(screen.getByTestId('a-voice-partial')).toHaveTextContent('I bench on Mondays');
  expect(f.onUse).not.toHaveBeenCalled();
});

test('using a reviewed answer never flashes the missed message', async () => {
  const f = mountVoice(availability('granted', 'granted'));
  await f.mount();
  await f.draft('review', 'I bench on Mondays');
  await f.draft('discarded');
  expect(screen.getByTestId('a-voice-transcript')).toBeTruthy();
  expect(screen.queryByText(COPY.speechMissed)).toBeNull();
});

test('the app Settings opener targets iOS Settings and tolerates a refusal', async () => {
  openAppSettings();
  await act(async () => {});
  expect(Linking.openSettings).toHaveBeenCalledTimes(1);
  jest.mocked(Linking.openSettings).mockRejectedValueOnce(new Error('synthetic refusal'));
  expect(() => openAppSettings()).not.toThrow();
  await act(async () => {});
  expect(Linking.openSettings).toHaveBeenCalledTimes(2);
});
