// FPL-07 voice sheet: the actions live in a bar outside the scrolling transcript and inside the keyboard-avoiding
// frame, the bar drops the home-indicator inset while the keyboard covers it, the partial transcript is read aloud only
// after a pause, and the listening halo breathes only with full motion. The Reanimated mock resolves animations to their
// targets, so the breathing loop is observed through the `withRepeat` call rather than on screen.
import React from 'react';
import { afterEach, beforeEach, expect, jest, test } from '@jest/globals';
import { AccessibilityInfo, DeviceEventEmitter, StyleSheet } from 'react-native';
import { withRepeat } from 'react-native-reanimated';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react-native';
import type { SpeechPort } from '../../src/features/contract';
import type { SpeechDraft } from '../../src/native/speech.types';
import { MotionProvider } from '../../src/features/shared/motionProvider';
import { PARTIAL_PAUSE_MS, VoiceSheet } from '../../src/features/onboarding/VoiceSheet';

jest.mock('react-native-reanimated', () => {
  const mock = jest.requireActual<Record<string, unknown>>('react-native-reanimated/mock');
  return { ...mock, withRepeat: jest.fn(mock.withRepeat as (...args: unknown[]) => unknown) };
});

const metrics = { frame: { x: 0, y: 0, width: 402, height: 874 }, insets: { top: 62, right: 0, bottom: 34, left: 0 } };

function speechFixture() {
  const observers = new Set<(draft: SpeechDraft | null) => void>();
  const speech: SpeechPort = {
    availability: async locale => ({ available: true, reason: 'available', locale, permissions: null, onDeviceSupported: true }),
    requestPermissions: async () => ({ speech: 'granted', microphone: 'granted' }),
    start: async () => 'current', stop: async () => {}, cancel: async () => {},
    subscribe: observer => { observers.add(observer); return { remove: () => { observers.delete(observer); } }; },
    acceptReview: review => ({ source: 'apple_on_device', sessionId: review.sessionId, locale: 'en-US', text: review.text, reviewed: true }),
    dispose: async () => {},
  };
  const emit = async (text: string, state: SpeechDraft['state'] = 'recording') => {
    await act(async () => {
      for (const observer of observers) observer({ sessionId: 'current', locale: 'en-US', text, state, isFinal: state === 'review', error: null });
    });
  };
  return { speech, emit };
}

async function mount(reduceMotion = false) {
  const fixture = speechFixture();
  const onUse = jest.fn();
  await render(
    <SafeAreaProvider initialMetrics={metrics}>
      <MotionProvider reduceMotion={reduceMotion}>
        <VoiceSheet visible speech={fixture.speech} onUse={onUse} onClose={jest.fn()} />
      </MotionProvider>
    </SafeAreaProvider>,
  );
  await act(async () => {});
  return { ...fixture, onUse };
}

function ancestry(element: { type: unknown; parent: unknown } | null): string[] {
  const names: string[] = [];
  for (let node = element; node; node = node.parent as typeof node) if (typeof node.type === 'string') names.push(node.type);
  return names;
}
const within = (id: string, ancestorId: string) => {
  for (let node: { props: { testID?: string }; parent: unknown } | null = screen.getByTestId(id); node; node = node.parent as typeof node) {
    if (node.props.testID === ancestorId) return true;
  }
  return false;
};

let announce: jest.SpiedFunction<typeof AccessibilityInfo.announceForAccessibility>;
beforeEach(() => {
  jest.mocked(withRepeat).mockClear();
  jest.spyOn(AccessibilityInfo, 'isScreenReaderEnabled').mockResolvedValue(true);
  announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibility').mockImplementation(() => undefined);
});
afterEach(async () => {
  jest.useRealTimers();
  await cleanup();
});

test('review keeps Use this in the anchored bar, outside the scrolling transcript, inside the keyboard-avoiding frame', async () => {
  const f = await mount();
  await f.emit('Three days a week', 'review');
  expect(screen.getByTestId('a-voice-transcript').props.autoFocus).toBe(true);
  expect(within('a-voice-transcript', 'a-voice-sheet')).toBe(true);
  expect(within('a-voice-use', 'a-voice-sheet')).toBe(false);
  expect(within('a-voice-use', 'a-voice-actions')).toBe(true);
  // The transcript scrolls; the bar does not, and both sit inside the one avoiding frame.
  expect(ancestry(screen.getByTestId('a-voice-transcript'))).toContain('RCTScrollView');
  expect(ancestry(screen.getByTestId('a-voice-use'))).not.toContain('RCTScrollView');
  await fireEvent.press(screen.getByTestId('a-voice-use'));
  expect(f.onUse).toHaveBeenCalledWith('Three days a week');
});

test('the action bar keeps the home-indicator inset until the keyboard covers it', async () => {
  const f = await mount();
  await f.emit('Knees', 'review');
  const padding = () => StyleSheet.flatten(screen.getByTestId('a-voice-actions').props.style).paddingBottom;
  const resting = padding();
  await act(async () => { DeviceEventEmitter.emit('keyboardWillShow', { endCoordinates: { screenY: 500, height: 336, screenX: 0, width: 402 }, duration: 250 }); });
  expect(resting - padding()).toBe(34);
  await act(async () => { DeviceEventEmitter.emit('keyboardWillHide', { endCoordinates: { screenY: 874, height: 0, screenX: 0, width: 402 }, duration: 250 }); });
  expect(padding()).toBe(resting);
});

test('a screen reader hears the partial transcript once the speaker pauses, not word by word', async () => {
  const f = await mount();
  jest.useFakeTimers();
  await f.emit('I');
  await act(async () => { jest.advanceTimersByTime(PARTIAL_PAUSE_MS / 3); });
  await f.emit('I train');
  await act(async () => { jest.advanceTimersByTime(PARTIAL_PAUSE_MS / 3); });
  await f.emit('I train three days');
  await act(async () => { jest.advanceTimersByTime(PARTIAL_PAUSE_MS - 1); });
  expect(announce).not.toHaveBeenCalled();
  await act(async () => { jest.advanceTimersByTime(1); });
  expect(announce.mock.calls).toEqual([['I train three days']]);
  // The same words again after another pause are not repeated.
  await f.emit('I train three days');
  await act(async () => { jest.advanceTimersByTime(PARTIAL_PAUSE_MS * 2); });
  expect(announce).toHaveBeenCalledTimes(1);
  // The partial text is not a live region, so the platform does not read each word either.
  expect(screen.getByTestId('a-voice-partial').props.accessibilityLiveRegion).toBeUndefined();
});

test('the listening halo breathes with full motion and is a still badge under Reduce Motion', async () => {
  const full = await mount(false);
  await full.emit('Hello');
  expect(withRepeat).toHaveBeenCalled();
  // The title says Listening; the line under the mic says what to do, not the same word again.
  expect(screen.getAllByText('Listening')).toHaveLength(1);
  expect(screen.getByText('Speak, then tap Done')).toBeTruthy();
  await cleanup();

  jest.mocked(withRepeat).mockClear();
  const reduced = await mount(true);
  await reduced.emit('Hello');
  expect(withRepeat).not.toHaveBeenCalled();
  const halo = StyleSheet.flatten(screen.getByTestId('a-voice-halo', { includeHiddenElements: true }).props.style);
  expect(halo.transform).toEqual([{ scale: (64 + 16) / 64 }]);
});
