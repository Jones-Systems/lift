import 'react-native-gesture-handler/jestSetup';
import React from 'react';
import { beforeEach, describe, expect, jest, test } from '@jest/globals';
import { Dimensions, StyleSheet } from 'react-native';
import { fireEvent, render, screen, within } from '@testing-library/react-native';
import { PermissionPrimer, StepProgress, resolveStep, stepText } from '../../src/features/shared/flow';
import { GalleryShell, parseRoute, routeQuery } from '../../src/GalleryShell';
import { findGalleryPage, galleryPages, GalleryPageView } from '../../src/gallery/registry';
import { MotionProvider } from '../../src/features/shared/motionProvider';
import { t } from '../../src/features/shared/tokens';
import * as ui from '../../src/features/shared/ui';

const hidden = { includeHiddenElements: true } as const;
const action = (name: string) => ({ nativeEvent: { actionName: name } });

// RN's Jest setup reports a system text scale of 2 (the large-text threshold); pin it to 1.
beforeEach(() => {
  jest.spyOn(Dimensions, 'get').mockImplementation(() => ({ width: 402, height: 874, scale: 3, fontScale: 1 }));
});

describe('StepProgress', () => {
  test('is one accessible "Step 3 of 9"', async () => {
    await render(<StepProgress testID="progress" step={3} total={9} />);
    const bar = screen.getByTestId('progress');
    expect(bar.props.accessible).toBe(true);
    expect(bar.props.accessibilityRole).toBe('progressbar');
    expect(bar.props.accessibilityLabel).toBe('Step 3 of 9');
    // The label says it once. A value carrying the same words (or a percentage) would be read out a second time.
    expect(bar.props.accessibilityValue).toBeUndefined();
    expect(screen.getByLabelText('Step 3 of 9')).toBeTruthy();
  });

  test('draws one thin segment per step, filled up to the current one', async () => {
    await render(<StepProgress testID="progress" step={3} total={9} />);
    const segment = (n: number) => StyleSheet.flatten(screen.getByTestId(`progress-segment-${n}`, hidden).props.style);
    for (let n = 1; n <= 9; n += 1) {
      expect(segment(n).backgroundColor).toBe(n <= 3 ? t.color.action : t.color.line);
      expect(segment(n).height).toBeLessThanOrEqual(t.space.s4);
    }
    expect(screen.queryByTestId('progress-segment-10', hidden)).toBeNull();
  });

  test('the segments are hidden from assistive tech: the bar is the one stop', async () => {
    await render(<StepProgress testID="progress" step={3} total={9} />);
    expect(screen.queryByTestId('progress-segment-1')).toBeNull();
    expect(screen.getByTestId('progress-segment-1', hidden)).toBeTruthy();
  });

  test('clamps a bad step or count instead of drawing nonsense', async () => {
    expect(resolveStep(0, 9)).toEqual({ step: 1, total: 9 });
    expect(resolveStep(99, 9)).toEqual({ step: 9, total: 9 });
    expect(resolveStep(3.7, 9.9)).toEqual({ step: 3, total: 9 });
    expect(resolveStep(2, 0)).toEqual({ step: 1, total: 1 });
    expect(resolveStep(Number.NaN, Number.NaN)).toEqual({ step: 1, total: 1 });
    expect(stepText(12, 9)).toBe('Step 9 of 9');
    await render(<StepProgress testID="progress" step={50} total={4} />);
    expect(screen.getByTestId('progress').props.accessibilityLabel).toBe('Step 4 of 4');
  });

  test('can print the step above the bar, and can be given other words', async () => {
    const view = await render(<StepProgress testID="progress" step={2} total={5} />);
    expect(screen.queryByText('Step 2 of 5', hidden)).toBeNull();
    await view.rerender(<StepProgress testID="progress" step={2} total={5} showLabel accessibilityLabel="Question 2 of 5" />);
    expect(screen.getByText('Step 2 of 5', hidden)).toBeTruthy();
    expect(screen.getByTestId('progress').props.accessibilityLabel).toBe('Question 2 of 5');
  });

  test('is re-exported from ui', () => {
    expect(ui.StepProgress).toBe(StepProgress);
  });
});

describe('PermissionPrimer', () => {
  const props = {
    title: 'Get a reminder on training days?',
    asking: 'Permission to send you notifications.',
    why: 'So a reminder reaches you when a session is due.',
  };

  test('says what is asked and why, and asks nothing by itself', async () => {
    const onAllow = jest.fn();
    const onNotNow = jest.fn();
    await render(<MotionProvider reduceMotion><PermissionPrimer testID="primer" {...props} note="You can change this in Settings." onAllow={onAllow} onNotNow={onNotNow} /></MotionProvider>);
    expect(screen.getByText('Get a reminder on training days?')).toBeTruthy();
    expect(screen.getByTestId('primer-title').props.accessibilityRole).toBe('header');
    expect(screen.getByText('What we’ll ask for')).toBeTruthy();
    expect(screen.getByText('Permission to send you notifications.')).toBeTruthy();
    expect(screen.getByText('Why')).toBeTruthy();
    expect(screen.getByText('So a reminder reaches you when a session is due.')).toBeTruthy();
    expect(screen.getByText('You can change this in Settings.')).toBeTruthy();
    expect(onAllow).not.toHaveBeenCalled();
    expect(onNotNow).not.toHaveBeenCalled();
  });

  test('Continue moves on to the system prompt; Not now leaves without asking', async () => {
    const onAllow = jest.fn();
    const onNotNow = jest.fn();
    await render(<MotionProvider reduceMotion><PermissionPrimer testID="primer" {...props} onAllow={onAllow} onNotNow={onNotNow} /></MotionProvider>);
    expect(screen.getByText('Continue')).toBeTruthy();
    expect(screen.getByText('Not now')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('primer-not-now'));
    expect(onNotNow).toHaveBeenCalledTimes(1);
    expect(onAllow).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByTestId('primer-allow'));
    expect(onAllow).toHaveBeenCalledTimes(1);
  });

  test('the text scrolls while both actions stay outside the scroll area, so large text cannot hide them', async () => {
    await render(<MotionProvider reduceMotion><PermissionPrimer testID="primer" {...props} note="Anything else." onAllow={() => undefined} onNotNow={() => undefined} /></MotionProvider>);
    const scroll = within(screen.getByTestId('primer-scroll'));
    expect(scroll.queryByTestId('primer-title')).toBeTruthy();
    expect(scroll.queryByTestId('primer-why')).toBeTruthy();
    expect(scroll.queryByTestId('primer-note')).toBeTruthy();
    expect(scroll.queryByTestId('primer-allow')).toBeNull();
    expect(scroll.queryByTestId('primer-not-now')).toBeNull();
    expect(screen.getByTestId('primer-allow')).toBeTruthy();
    expect(screen.getByTestId('primer-not-now')).toBeTruthy();
  });

  test('labels can be changed, and a note is optional', async () => {
    await render(<MotionProvider reduceMotion><PermissionPrimer {...props} allowLabel="Turn on reminders" notNowLabel="Maybe later" onAllow={() => undefined} onNotNow={() => undefined} /></MotionProvider>);
    expect(screen.getByText('Turn on reminders')).toBeTruthy();
    expect(screen.getByText('Maybe later')).toBeTruthy();
    expect(screen.queryByText('You can change this in Settings.')).toBeNull();
  });

  test('while the request is in flight the primary action is busy and Not now is unavailable', async () => {
    const onAllow = jest.fn();
    const onNotNow = jest.fn();
    await render(<MotionProvider reduceMotion><PermissionPrimer testID="primer" {...props} busy onAllow={onAllow} onNotNow={onNotNow} /></MotionProvider>);
    expect(screen.getByTestId('primer-allow').props.accessibilityState).toMatchObject({ busy: true, disabled: true });
    expect(screen.getByTestId('primer-not-now').props.accessibilityState).toMatchObject({ disabled: true });
    await fireEvent.press(screen.getByTestId('primer-allow'));
    await fireEvent.press(screen.getByTestId('primer-not-now'));
    expect(onAllow).not.toHaveBeenCalled();
    expect(onNotNow).not.toHaveBeenCalled();
  });

  test('takes no flow-specific props and is re-exported from ui', () => {
    expect(ui.PermissionPrimer).toBe(PermissionPrimer);
    const source = require('node:fs').readFileSync(require('node:path').join(__dirname, '../../src/features/shared/flow/PermissionPrimer.tsx'), 'utf8') as string;
    expect(source).not.toMatch(/onboarding|Onboarding/);
    const progress = require('node:fs').readFileSync(require('node:path').join(__dirname, '../../src/features/shared/flow/StepProgress.tsx'), 'utf8') as string;
    expect(progress).not.toMatch(/onboarding\b/);
  });
});

describe('entry gallery page', () => {
  test('is registered as `entry` and routes from ?gallery=1&page=entry', () => {
    expect(findGalleryPage('entry')?.title).toBe('Entry');
    expect(findGalleryPage(' Entry ')?.id).toBe('entry');
    expect(new Set(galleryPages.map((page) => page.id)).size).toBe(galleryPages.length);
    expect(parseRoute('http://localhost/?gallery=1&page=entry').page).toBe('entry');
    expect(routeQuery(parseRoute('http://localhost/?gallery=1&page=entry'))).toBe('?gallery=1&page=entry');
  });

  test('shows every control at Standard and Large, Basic and Advanced, the error state, the sheet and the flow parts', async () => {
    await render(<GalleryPageView id="entry" onOpen={() => undefined} />);
    for (const size of ['standard', 'large']) {
      expect(screen.getByTestId(`entry-age-${size}`, hidden).props.accessibilityRole).toBe('adjustable');
      expect(screen.getByTestId(`entry-height-${size}-feet`, hidden)).toBeTruthy();
      expect(screen.getByTestId(`entry-height-${size}-inches`, hidden)).toBeTruthy();
      expect(screen.getByTestId(`entry-weight-${size}`, hidden)).toBeTruthy();
      expect(screen.getByTestId(`entry-reps-${size}`)).toBeTruthy();
      expect(screen.getByTestId(`entry-load-${size}`)).toBeTruthy();
      expect(screen.getByTestId(`entry-load-${size}-chips`)).toBeTruthy();
      expect(screen.queryByTestId(`entry-reps-${size}-chips`)).toBeNull();
    }
    expect(screen.getByTestId('entry-error-external-error')).toBeTruthy();
    expect(screen.getByTestId('entry-progress')).toBeTruthy();
    expect(screen.getByTestId('entry-primer')).toBeTruthy();
    expect(screen.getByTestId('entry-sheet-open')).toBeTruthy();
  });

  test('the wheels, fields and toggles respond', async () => {
    await render(<GalleryPageView id="entry" onOpen={() => undefined} />);
    expect(screen.getByText(/Selected: 34\./)).toBeTruthy();
    await fireEvent(screen.getByTestId('entry-age-standard', hidden), 'accessibilityAction', action('increment'));
    expect(screen.getByText(/Selected: 35\./)).toBeTruthy();
    // The same age shows in the Large wheel, which is bound to the same state.
    expect(screen.getByTestId('entry-age-large', hidden).props.accessibilityValue.text).toBe('35 years');

    expect(screen.getByText(/Selected: 5′ 7″ \(170 cm\)/)).toBeTruthy();
    await fireEvent.press(screen.getByTestId('entry-height-units-standard-cm', hidden));
    expect(screen.queryByTestId('entry-height-standard-feet', hidden)).toBeNull();
    expect(screen.getByTestId('entry-height-standard', hidden).props.accessibilityValue.text).toBe('170 centimetres');
    await fireEvent(screen.getByTestId('entry-height-standard', hidden), 'accessibilityAction', action('increment'));
    await fireEvent.press(screen.getByTestId('entry-height-units-standard-ftin', hidden));
    expect(screen.getByTestId('entry-height-standard-feet', hidden).props.accessibilityValue.text).toBe('5 feet');
    expect(screen.getByTestId('entry-height-standard-inches', hidden).props.accessibilityValue.text).toBe('7 inches');

    await fireEvent.press(screen.getByTestId('entry-reps-standard-increase'));
    expect(screen.getByTestId('entry-reps-standard').props.accessibilityLabel).toBe('Reps, 9');
    await fireEvent.press(screen.getByTestId('entry-load-standard-chip-p10'));
    expect(screen.getByTestId('entry-load-large').props.accessibilityLabel).toBe('Weight, kg, 22.0 kg');

    await fireEvent.press(screen.getByTestId('entry-error-typed-value'));
    await fireEvent(screen.getByTestId('entry-error-typed-input'), 'submitEditing', { nativeEvent: { text: '500' } });
    expect(screen.getByText('Enter a number from 0 to 300 kg.')).toBeTruthy();
  });

  test('the step indicator and primer demos respond', async () => {
    await render(<GalleryPageView id="entry" onOpen={() => undefined} />);
    expect(screen.getByTestId('entry-progress').props.accessibilityLabel).toBe('Step 3 of 9');
    await fireEvent.press(screen.getByTestId('entry-step-next'));
    expect(screen.getByTestId('entry-progress').props.accessibilityLabel).toBe('Step 4 of 9');
    await fireEvent.press(screen.getByTestId('entry-primer-not-now'));
    expect(screen.getByText(/Not now pressed: nothing was asked\./)).toBeTruthy();
    await fireEvent.press(screen.getByTestId('entry-primer-allow'));
    expect(screen.getByText(/Continue pressed: the system prompt would follow\./)).toBeTruthy();
  });

  test('the wheel opens inside the shared Sheet', async () => {
    await render(<GalleryPageView id="entry" onOpen={() => undefined} />);
    expect(screen.queryByTestId('entry-sheet-age', hidden)).toBeNull();
    await fireEvent.press(screen.getByTestId('entry-sheet-open'));
    expect(screen.getByText('How old are you?')).toBeTruthy();
    expect(screen.getByTestId('entry-sheet-age', hidden).props.accessibilityValue.text).toBe('34 years');
    await fireEvent(screen.getByTestId('entry-sheet-age', hidden), 'accessibilityAction', action('increment'));
    expect(screen.getByTestId('entry-sheet-age', hidden).props.accessibilityValue.text).toBe('35 years');
  });

  test('the gallery shell still lists and opens the page by id', async () => {
    expect(typeof GalleryShell).toBe('function');
    const onOpen = jest.fn();
    await render(<GalleryPageView id="nope" onOpen={onOpen} />);
    await fireEvent.press(screen.getByTestId('gallery-page-entry'));
    expect(onOpen).toHaveBeenCalledWith('entry');
  });
});
