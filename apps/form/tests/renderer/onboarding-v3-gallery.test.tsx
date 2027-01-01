// The Onboarding v3 gallery page (`?gallery=1&page=onboarding-v3`): the real flow against a synthetic account, with
// text size, motion and device as live choices. These tests prove structure and wiring. The Reanimated mock jumps to
// final values, so they say nothing about how any of it feels, and web haptics are a no-op by design.
import React from 'react';
import { afterEach, beforeEach, describe, expect, jest, test } from '@jest/globals';
import { AccessibilityInfo, Dimensions, Platform, StyleSheet } from 'react-native';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react-native';
import { OnboardingV3Gallery } from '../../src/features/onboarding/v3/gallery/OnboardingV3Gallery';
import {
  GALLERY_PLAN, GALLERY_SCREENS, GALLERY_SOURCE_PLAN, createGalleryServer, galleryDraftAt, galleryMountFor, galleryStores,
} from '../../src/features/onboarding/v3/gallery/galleryFixtures';
import * as illustration from '../../src/features/shared/illustration';
import * as motion from '../../src/features/shared/motion';
import { tokens } from '../../src/variants/a/tokens';

const os = Platform.OS;
const setOs = (value: string) => Object.defineProperty(Platform, 'OS', { value, configurable: true });
const globals = globalThis as unknown as { window?: unknown };
const originalWindow = globals.window;

/** A window of this width. The system text scale is Standard so only the gallery's own override is in play. */
function windowOf(width: number) {
  jest.spyOn(Dimensions, 'get').mockImplementation(() => ({ width, height: 1000, scale: 2, fontScale: 1 }) as ReturnType<typeof Dimensions.get>);
}

beforeEach(() => {
  windowOf(1280);
  jest.spyOn(motion, 'haptic').mockImplementation(() => undefined);
  jest.spyOn(AccessibilityInfo, 'announceForAccessibility').mockImplementation(() => undefined);
});
afterEach(async () => {
  await cleanup();
  setOs(os);
  Object.defineProperty(globalThis, 'window', { value: originalWindow, configurable: true, writable: true });
});

const id = (value: string) => screen.getByTestId(value);
const maybe = (value: string) => screen.queryByTestId(value);
const press = (value: string) => fireEvent.press(id(value));
const text = (value: string) => {
  const children = id(value).props.children;
  return Array.isArray(children) ? children.join('') : String(children ?? '');
};
const chip = (control: string, value: string) => `onboarding-v3-gallery-${control}-${value}`;
const flat = (value: string) => StyleSheet.flatten(id(value).props.style) as Record<string, number | string | undefined>;
const checked = (value: string) => (id(value).props.accessibilityState as { checked?: boolean }).checked;
const caption = () => text('onboarding-v3-gallery-caption');
const noNetwork = () => expect(globalThis.fetch).not.toHaveBeenCalled();

async function mountGallery() {
  await render(<OnboardingV3Gallery />);
  return screen;
}
/** Jumps to a screen chip and waits for it; `ready` is the testID that says the screen is up. */
async function show(screenId: string, ready: string, settle?: string[]) {
  for (const control of settle ?? []) await press(control);
  await press(chip('screen', screenId));
  return screen.findByTestId(ready);
}

describe('the page', () => {
  test('opens on Welcome inside the device column, with its caption and every control', async () => {
    await mountGallery();
    expect(id('onboarding-v3-gallery')).toBeTruthy();
    const column = id('onboarding-v3-gallery-device-column');
    expect(await within(column).findByText('Step onto the mat.')).toBeTruthy();
    expect(caption()).toBe('Welcome · Standard · System motion · iPhone 17');
    expect(maybe('onboarding-v3-gallery-caption-scale')).toBeNull();
    for (const control of ['screen', 'text', 'motion', 'device', 'plan', 'pace', 'start']) {
      const group = id('onboarding-v3-gallery-controls');
      expect(within(group).getAllByTestId(new RegExp(`^onboarding-v3-gallery-${control}-`)).length).toBeGreaterThan(0);
    }
    expect(text('onboarding-v3-gallery-limits')).toMatch(/haptics, VoiceOver, spring feel, native Dynamic Type or real server behavior/);
    noNetwork();
  });

  test('the device column is 402 × 874 at iPhone 17 and 440 × 956 at Pro Max, and chips change it live', async () => {
    await mountGallery();
    await screen.findByTestId('a-start');
    expect(flat('onboarding-v3-gallery-device-column')).toMatchObject({ width: 402, height: 874 });
    await press(chip('device', '17-pro-max'));
    expect(flat('onboarding-v3-gallery-device-column')).toMatchObject({ width: 440, height: 956 });
    expect(caption()).toBe('Welcome · Standard · System motion · iPhone 17 Pro Max');
    expect(checked(chip('device', '17-pro-max'))).toBe(true);
    expect(checked(chip('device', '17'))).toBe(false);
    expect(maybe('a-start')).toBeTruthy();
  });

  test('every Screen chip mounts its screen', async () => {
    await mountGallery();
    const titles: Record<string, [string, string]> = {
      welcome: ['a-question', 'Step onto the mat.'],
      try: ['a-question', 'Try a practice set'],
      name: ['a-question', 'What should we call you?'],
      goals: ['a-question', 'Rowan, what do you want strength for?'],
      experience: ['a-question', 'How much have you trained?'],
      equipment: ['a-question', 'What can you train with?'],
      days: ['a-question', 'How many days a week?'],
      length: ['a-question', 'How long can each workout be?'],
      body: ['a-question', 'A few body details'],
      'work-around': ['a-question', 'Anything to work around?'],
      'work-around-check': ['a-question', 'Is any of it new, severe or getting worse?'],
      'work-around-pause': ['a-question', 'Let’s get that checked first.'],
      week: ['a-question', 'Here’s your week'],
      commit: ['a-question', 'Try it for four weeks?'],
      save: ['a-signin-title', 'Save your plan'],
      // Staged pace: the first server call waits, so Building holds still long enough to read.
      building: ['a-question', 'Building your plan'],
      ready: ['a-ready-title', 'Rowan, your first plan is ready.'],
      unavailable: ['a-ready-title', 'Your answers are saved, Rowan.'],
      existing: ['a-ready-title', 'You already have a plan, Rowan.'],
    };
    expect(Object.keys(titles)).toEqual(GALLERY_SCREENS.map(screenChoice => screenChoice.id));
    for (const screenChoice of GALLERY_SCREENS) {
      const [testID, expected] = titles[screenChoice.id];
      await press(chip('screen', screenChoice.id));
      await waitFor(() => expect(text(testID)).toBe(expected));
      expect(caption().startsWith(`${screenChoice.label} · `)).toBe(true);
    }
    noNetwork();
  });
});

describe('Text size', () => {
  test('Large emulates the large layout inside the column only, and flips back without a remount', async () => {
    await mountGallery();
    await show('name', 'a-name-field-input');
    await fireEvent.changeText(id('a-name-field-input'), 'Mia');
    await press(chip('text', 'large'));
    expect(caption()).toBe('Name · Large ×2.35 · System motion · iPhone 17');
    expect(text('onboarding-v3-gallery-caption-scale')).toBe('Text size is emulated on web. Text fields and sheets don’t scale; check them on a device.');
    // The step label now sits on its own line above the bar, and the title is scaled (display roles stop at ×1.5).
    expect(StyleSheet.flatten(id('a-step').parent!.props.style)).toMatchObject({ flexDirection: 'column' });
    expect(flat('a-question').fontSize).toBeCloseTo(tokens.type.pageTitle.fontSize * 1.5, 5);
    expect(flat('a-continue').minHeight).toBe(64);
    // The chip rows around the device are not scaled.
    const chipLabel = within(id(chip('text', 'large'))).getByText('Large ×2.35');
    expect(StyleSheet.flatten(chipLabel.props.style).fontSize).toBe(tokens.type.bodyStrong.fontSize);
    // Back to Standard: the same screen with the same typed answer (a remount would load the seeded "Rowan").
    await press(chip('text', 'standard'));
    expect(caption()).toBe('Name · Standard · System motion · iPhone 17');
    expect(maybe('onboarding-v3-gallery-caption-scale')).toBeNull();
    expect(id('a-name-field-input').props.value).toBe('Mia');
    expect(StyleSheet.flatten(id('a-step').parent!.props.style)).toMatchObject({ flexDirection: 'row' });
    expect(flat('a-question').fontSize).toBe(tokens.type.pageTitle.fontSize);
    expect(flat('a-continue').minHeight).not.toBe(64);
  });

  test('AX2 is the Standard layout with big text', async () => {
    await mountGallery();
    await show('name', 'a-name-field-input');
    await press(chip('text', 'ax2'));
    expect(caption()).toBe('Name · AX2 ×1.94 · System motion · iPhone 17');
    expect(StyleSheet.flatten(id('a-step').parent!.props.style)).toMatchObject({ flexDirection: 'row' });
    expect(flat('a-step').fontSize).toBeCloseTo(tokens.type.meta.fontSize * 1.94, 5);
    expect(flat('a-continue').minHeight).not.toBe(64);
  });
});

describe('Motion', () => {
  const figure = () => jest.spyOn(illustration, 'PaperFigure');

  test('Reduced stills the figure live, without a remount', async () => {
    const spy = figure();
    await mountGallery();
    await press(chip('motion', 'full'));
    await screen.findByTestId('a-start');
    expect(spy.mock.calls.at(-1)![0]).toMatchObject({ movement: 'squat', state: 'demo' });
    await press(chip('motion', 'reduced'));
    expect(caption()).toBe('Welcome · Standard · Reduced · iPhone 17');
    expect(spy.mock.calls.at(-1)![0]).toMatchObject({ movement: 'squat', state: 'still' });
    expect(maybe('a-start')).toBeTruthy();
  });

  test('Ready unfolds about its crease with motion on and does not rotate under Reduced; the screen is kept', async () => {
    await mountGallery();
    await press(chip('motion', 'full'));
    await show('ready', 'a-ready-plan');
    const cardStyle = () => StyleSheet.flatten(id('a-ready-plan').parent!.props.style) as { transform?: Record<string, unknown>[] };
    expect(JSON.stringify(cardStyle().transform ?? [])).toContain('rotateX');
    await press(chip('motion', 'reduced'));
    // Reduce Motion is live: the same Ready (no remount) now renders its card with no rotation.
    expect(maybe('a-ready-plan')).toBeTruthy();
    expect(text('a-ready-title')).toBe('Rowan, your first plan is ready.');
    await waitFor(() => expect(JSON.stringify(cardStyle().transform ?? [])).not.toContain('rotateX'));
  });
});

describe('Plan result, Build pace and the events', () => {
  test('Unavailable leads to the Unavailable exit', async () => {
    await mountGallery();
    await press(chip('plan', 'unavailable'));
    await show('building', 'a-ready-unavailable', [chip('pace', 'instant')]);
    expect(text('a-ready-title')).toBe('Your answers are saved, Rowan.');
    noNetwork();
  });

  test('Can’t confirm a row shows one Check again, and pressing it leads to Ready', async () => {
    await mountGallery();
    await press(chip('plan', 'unknown'));
    await show('building', 'a-build-check', [chip('pace', 'instant')]);
    expect(screen.getAllByTestId('a-build-check')).toHaveLength(1);
    expect(maybe('a-build-retry')).toBeNull();
    await press('a-build-check');
    expect(await screen.findByTestId('a-ready')).toBeTruthy();
    expect(text('a-ready-duration')).toBe('35 min');
  });

  test('Existing plan leads to the already-set-up exit', async () => {
    await mountGallery();
    await press(chip('plan', 'existing'));
    await show('building', 'a-ready-existing', [chip('pace', 'instant')]);
    expect(text('a-ready-title')).toBe('You already have a plan, Rowan.');
  });

  test('Source plan lists four movements and counts the one it cannot name', async () => {
    await mountGallery();
    await press(chip('plan', 'source'));
    await show('ready', 'a-ready');
    expect(text('a-ready-duration')).toBe('30–40 min');
    expect(screen.getByText('Goblet squat')).toBeTruthy();
    expect(screen.getByText('and 1 more')).toBeTruthy();
  });

  test('a built plan lists five movements and "and 1 more", the days and the knee', async () => {
    await mountGallery();
    await show('ready', 'a-ready');
    expect(text('a-ready-duration')).toBe('35 min');
    for (const name of ['Goblet squat', 'Dumbbell row', 'Romanian deadlift', 'Split squat', 'Push-up']) expect(screen.getByText(name)).toBeTruthy();
    expect(screen.getByText('and 1 more')).toBeTruthy();
    expect(text('a-ready-days')).toBe('Wed · Fri · Sun');
    expect(text('a-ready-injury')).toBe('Your knee is noted.');
  });

  test('the events list the latest callbacks, newest first, and Go to Today reports what Ready would hand back', async () => {
    await mountGallery();
    await show('ready', 'a-go-today');
    await press('a-go-today');
    await waitFor(() => expect(within(id('onboarding-v3-gallery-events')).getByText('onDone · next today · plan gallery-plan')).toBeTruthy());
    const lines = within(id('onboarding-v3-gallery-events')).getAllByText(/^on/).map(line => String(line.props.children));
    expect(lines[0]).toBe('onDone · next today · plan gallery-plan');
    expect(lines).toContain('onAccount · name Rowan');
  });

  test('Welcome’s sign-in link is reported and starts over at Welcome', async () => {
    await mountGallery();
    await show('name', 'a-name-field-input');
    await press(chip('screen', 'welcome'));
    await press('a-sign-in');
    await waitFor(() => expect(within(id('onboarding-v3-gallery-events')).getByText('onSignInInstead')).toBeTruthy());
    expect(await screen.findByTestId('a-start')).toBeTruthy();
  });

  test('Restart replays the current screen from its synthetic answers', async () => {
    await mountGallery();
    await show('name', 'a-name-field-input');
    expect(id('a-name-field-input').props.value).toBe('Rowan');
    await fireEvent.changeText(id('a-name-field-input'), 'Mia');
    expect(id('a-name-field-input').props.value).toBe('Mia');
    await press('onboarding-v3-gallery-restart');
    await waitFor(() => expect(id('a-name-field-input').props.value).toBe('Rowan'));
    expect(caption().startsWith('Name · ')).toBe(true);
  });
});

describe('Start (D5 PR-A)', () => {
  test('Start "Works": Ready offers Start my first workout, the event says what was handed over, and the stand-in holds the plan name inside a continuity target', async () => {
    await mountGallery();
    await show('ready', 'a-start-workout');
    expect(id('a-start-workout').props.accessibilityLabel).toBe('Start my first workout');
    expect(maybe('a-go-today')).toBeTruthy();
    await press('a-start-workout');
    await screen.findByTestId('onboarding-v3-gallery-stand-in');
    await waitFor(() => expect(within(id('onboarding-v3-gallery-events')).getByText(
      'onDone · next start-workout · plan gallery-plan · session gallery-session-1')).toBeTruthy());
    const target = id('onboarding-v3-gallery-stand-in-target');
    expect(within(target).getByText('Full body A')).toBeTruthy();
    expect(text('onboarding-v3-gallery-stand-in-note')).toBe('Gallery stand-in. In the app, the workout screen opens here.');
    expect(text('onboarding-v3-gallery-caption-stand-in')).toMatch(/stand-in for the workout screen.*not the real screen/);
    expect(maybe('a-ready')).toBeNull();
    // Back to Ready starts over at Ready with a fresh Start.
    await press('onboarding-v3-gallery-stand-in-back');
    expect(await screen.findByTestId('a-start-workout')).toBeTruthy();
    expect(maybe('onboarding-v3-gallery-stand-in')).toBeNull();
    noNetwork();
  });

  test('Start "Not offered": Ready shows Go to Today alone', async () => {
    await mountGallery();
    await show('ready', 'a-go-today', [chip('start', 'off')]);
    expect(maybe('a-start-workout')).toBeNull();
    expect(checked(chip('start', 'off'))).toBe(true);
  });

  test('Start "Can’t confirm": the first try can’t be confirmed, and Try again with the same key goes through', async () => {
    await mountGallery();
    await show('ready', 'a-start-workout', [chip('start', 'unknown')]);
    await press('a-start-workout');
    expect(await screen.findByTestId('a-start-status')).toBeTruthy();
    expect(screen.getByText('The result couldn’t be confirmed. Try again; it won’t be applied twice.')).toBeTruthy();
    await press('a-start-workout');
    await screen.findByTestId('onboarding-v3-gallery-stand-in');
  });

  test('Start "Fails" then "Plan archived": the first can be retried, the second ends at Go to Today', async () => {
    await mountGallery();
    await show('ready', 'a-start-workout', [chip('start', 'failed')]);
    await press('a-start-workout');
    expect(await screen.findByTestId('a-start-status')).toBeTruthy();
    expect(screen.getByText('Can’t reach Form. Check your connection and try again.')).toBeTruthy();
    await press('a-start-workout');
    await screen.findByTestId('onboarding-v3-gallery-stand-in');
    await press('onboarding-v3-gallery-stand-in-back');
    await press(chip('start', 'conflict'));
    await press(chip('screen', 'ready'));
    await press(await screen.findByTestId('a-start-workout').then(() => 'a-start-workout'));
    expect(await screen.findByText('This plan was archived. Choose another plan.')).toBeTruthy();
    expect(maybe('a-start-workout')).toBeNull();
    expect(maybe('a-go-today')).toBeTruthy();
  });
});

describe('Save', () => {
  test('renders the real AuthFlow, and Continue as Rowan signs in over the same stores and reaches Building', async () => {
    await mountGallery();
    await press(chip('pace', 'instant'));
    await show('save', 'a-signin-title');
    expect(text('a-signin-title')).toBe('Save your plan');
    expect(text('a-signin-title')).not.toBe('Step onto the mat.');
    // The name the flow was carrying is already in the account form; nothing is sent when it opens.
    await press('a-signin-email');
    expect((await screen.findByTestId('a-name-field-input')).props.value).toBe('Rowan');
    expect(await screen.findByTestId('onboarding-v3-gallery-continue')).toBeTruthy();
    await press('onboarding-v3-gallery-continue');
    expect(await screen.findByTestId('a-ready')).toBeTruthy();
    expect(maybe('onboarding-v3-gallery-continue')).toBeNull();
    expect(caption().startsWith('Building · ')).toBe(true);
    noNetwork();
  });

  test('Continue as Rowan is offered only while Save is up', async () => {
    await mountGallery();
    await show('goals', 'a-goal-1');
    expect(maybe('onboarding-v3-gallery-continue')).toBeNull();
    await show('save', 'a-signin-title');
    expect(await screen.findByTestId('onboarding-v3-gallery-continue')).toBeTruthy();
  });
});

describe('the address (web)', () => {
  function web(search: string) {
    setOs('web');
    const replaceState = jest.fn();
    Object.defineProperty(globalThis, 'window', {
      value: { location: { search, pathname: '/' }, history: { replaceState } }, configurable: true, writable: true,
    });
    return replaceState;
  }

  test('reads every choice on mount and caption follows', async () => {
    web('?gallery=1&page=onboarding-v3&screen=goals&text=large&motion=reduced&device=17-pro-max&plan=unknown&pace=instant');
    await mountGallery();
    await screen.findByTestId('a-goal-1');
    expect(caption()).toBe('Goals · Large ×2.35 · Reduced · iPhone 17 Pro Max');
    for (const [control, value] of [['text', 'large'], ['motion', 'reduced'], ['device', '17-pro-max'], ['plan', 'unknown'], ['pace', 'instant'], ['screen', 'goals']]) {
      expect(checked(chip(control, value))).toBe(true);
    }
  });

  test('each change rewrites the address with gallery=1&page first, keeps unrelated parameters and drops defaults', async () => {
    const replaceState = web('?gallery=1&page=onboarding-v3&capture=3');
    await mountGallery();
    await screen.findByTestId('a-start');
    await press(chip('text', 'ax2'));
    expect(replaceState).toHaveBeenLastCalledWith(null, '', '/?gallery=1&page=onboarding-v3&capture=3&text=ax2');
    await press(chip('screen', 'days'));
    expect(String(replaceState.mock.calls.at(-1)![2])).toBe('/?gallery=1&page=onboarding-v3&capture=3&screen=days&text=ax2');
    await press(chip('text', 'standard'));
    expect(String(replaceState.mock.calls.at(-1)![2])).toBe('/?gallery=1&page=onboarding-v3&capture=3&screen=days');
    for (const call of replaceState.mock.calls) expect(String(call[2]).startsWith('/?gallery=1&page=onboarding-v3')).toBe(true);
  });

  test('the Start choice is read from the address and written back', async () => {
    const replaceState = web('?gallery=1&page=onboarding-v3&start=conflict');
    await mountGallery();
    await screen.findByTestId('a-start');
    expect(checked(chip('start', 'conflict'))).toBe(true);
    await press(chip('start', 'off'));
    expect(String(replaceState.mock.calls.at(-1)![2])).toBe('/?gallery=1&page=onboarding-v3&start=off');
  });

  test('garbage values fall back to the defaults', async () => {
    web('?gallery=1&page=onboarding-v3&screen=nowhere&text=huge&motion=&device=iphone-99&plan=maybe&pace=slow&start=sometimes&chrome=2');
    await mountGallery();
    await screen.findByTestId('a-start');
    expect(caption()).toBe('Welcome · Standard · System motion · iPhone 17');
    expect(maybe('onboarding-v3-gallery-controls')).toBeTruthy();
    expect(checked(chip('start', 'ok'))).toBe(true);
  });

  test('chrome=0 hides every control and caption and the column fills the window', async () => {
    web('?gallery=1&page=onboarding-v3&chrome=0&screen=goals&text=large');
    await mountGallery();
    await screen.findByTestId('a-goal-1');
    expect(maybe('onboarding-v3-gallery')).toBeTruthy();
    expect(maybe('onboarding-v3-gallery-controls')).toBeNull();
    expect(maybe('onboarding-v3-gallery-caption')).toBeNull();
    expect(flat('onboarding-v3-gallery-device-column')).toMatchObject({ width: 1280, height: 1000 });
  });

  test('on native nothing reads or writes an address and the controls still work', async () => {
    await mountGallery();
    await press(chip('text', 'large'));
    expect(caption()).toBe('Welcome · Large ×2.35 · System motion · iPhone 17');
  });
});

describe('a narrow window', () => {
  test('the Device chips stay visible but disabled with the reason, and the column fills the width minus the gutters', async () => {
    windowOf(375);
    await mountGallery();
    await screen.findByTestId('a-start');
    for (const device of ['17', '17-pro-max']) {
      const state = id(chip('device', device)).props.accessibilityState as { disabled?: boolean };
      expect(state.disabled).toBe(true);
      expect(id(chip('device', device)).props.accessibilityHint).toBe('This window is narrower than the device; the preview fills the width.');
    }
    expect(text('onboarding-v3-gallery-device-description')).toBe('This window is narrower than the device; the preview fills the width.');
    expect(flat('onboarding-v3-gallery-device-column').width).toBe(375 - 32);
    // A disabled chip does nothing.
    await press(chip('device', '17-pro-max'));
    expect(caption()).toBe('Welcome · Standard · System motion · iPhone 17');
  });

  test('a wide window has enabled Device chips and no reason line', async () => {
    await mountGallery();
    await screen.findByTestId('a-start');
    expect((id(chip('device', '17')).props.accessibilityState as { disabled?: boolean }).disabled).toBe(false);
    expect(maybe('onboarding-v3-gallery-device-description')).toBeNull();
  });
});

describe('the fixtures', () => {
  test('each Screen chip mounts as the table in the spec says', () => {
    const controls = { plan: 'unknown', pace: 'staged' } as const;
    expect(galleryMountFor('welcome', controls)).toMatchObject({ identity: 'guest', draftScreen: null });
    expect(galleryMountFor('try', controls)).toMatchObject({ identity: 'guest', draftScreen: 'try' });
    expect(galleryMountFor('save', controls)).toMatchObject({ identity: 'guest', draftScreen: 'save' });
    expect(galleryMountFor('building', controls)).toEqual({ identity: 'signed-in', draftScreen: 'building', outcome: 'unknown', pace: 'staged' });
    expect(galleryMountFor('ready', controls)).toEqual({ identity: 'signed-in', draftScreen: 'building', outcome: 'plan', pace: 'instant' });
    expect(galleryMountFor('ready', { plan: 'source', pace: 'staged' }).outcome).toBe('source');
    expect(galleryMountFor('unavailable', controls)).toMatchObject({ outcome: 'unavailable', pace: 'instant' });
    expect(galleryMountFor('existing', controls)).toMatchObject({ outcome: 'existing', pace: 'instant' });
  });

  test('the synthetic drafts are complete, and the injury check follows the screen', async () => {
    const stores = galleryStores();
    for (const screenId of ['name', 'week', 'commit', 'save', 'building', 'work-around-check', 'work-around-pause'] as const) {
      await stores.drafts.save(galleryDraftAt(screenId));
      const saved = await stores.drafts.load();
      expect(saved).toMatchObject({ screen: screenId, answers: { name: 'Rowan', goals: ['less-pain', 'stronger'], age: 34, heightCm: 170, weightKg: 70 }, weekdays: [3, 5, 7] });
      expect(saved?.preferences).toMatchObject({ equipment: ['dumbbells', 'barbell'], trainingDaysPerWeek: 3, sessionMinutes: 35 });
    }
    expect((await stores.drafts.load())?.answers.injury).toEqual({ areas: ['knee'], worsening: 'yes', skipped: false });
    await stores.drafts.save(galleryDraftAt('work-around-check'));
    expect((await stores.drafts.load())?.answers.injury?.worsening).toBeNull();
    await stores.drafts.save(galleryDraftAt('try'));
    expect((await stores.drafts.load())?.answers).toEqual({});
  });

  test('the server applies the real merge rules: replays by key, stale revisions, and one lost schedule write', async () => {
    const server = createGalleryServer({ outcome: 'unknown', pace: 'instant' });
    const account = server.account();
    const patched = await server.resources.onboarding(account.onboarding, { step: 'review', answers: { name: 'Rowan' }, preferences: {} });
    await expect(server.resources.onboarding(account.onboarding, { step: 'review' })).rejects.toMatchObject({ status: 409, code: 'stale_revision' });
    const done = await server.resources.completeOnboarding(patched, 'k1');
    expect(await server.resources.completeOnboarding(patched, 'k1')).toEqual(done);
    const confirmation = { profileRevision: server.account().profile.revision, preferencesRevision: server.account().preferences.revision };
    const receipt = await server.storedFirstPlanCommand(confirmation as never, 'k2');
    expect(await server.storedFirstPlanCommand(confirmation as never, 'k2')).toEqual(receipt);
    expect((await server.resources.plans()).items).toHaveLength(1);
    const current = await server.schedule.current();
    await expect(server.schedule.saveTemplate(current, [])).rejects.toMatchObject({ code: 'network_unavailable', effectUnknown: true });
    expect((await server.schedule.saveTemplate(current, [])) as { revision: number }).toMatchObject({ revision: 1 });
    expect(GALLERY_PLAN.id).toBe('gallery-plan');
    expect((GALLERY_SOURCE_PLAN as { schema?: string }).schema).toBe('form.source-prescription-plan/v1');
  });

  test('the fake Start follows its scenario: lost once then same key, refused once then a new key, archived, or not offered', async () => {
    const plan = GALLERY_PLAN;
    const ok = createGalleryServer({ outcome: 'plan', pace: 'instant' });
    expect(ok.firstWorkout?.canStart(plan)).toBe(true);
    expect(ok.firstWorkout?.canStart({ ...plan, archived: true })).toBe(false);
    const first = await ok.firstWorkout!.start(plan, 'k1');
    const second = await ok.firstWorkout!.start(plan, 'k2');
    expect([first.id, second.id]).toEqual(['gallery-session-1', 'gallery-session-2']);
    expect(first).toMatchObject({ status: 'active', planId: 'gallery-plan', planSnapshot: { id: 'gallery-plan' } });

    const unknown = createGalleryServer({ outcome: 'plan', pace: 'instant', start: 'unknown' }).firstWorkout!;
    await expect(unknown.start(plan, 'k1')).rejects.toMatchObject({ code: 'network_unavailable', effectUnknown: true });
    expect((await unknown.start(plan, 'k1')).id).toBe('gallery-session-1');

    const failed = createGalleryServer({ outcome: 'plan', pace: 'instant', start: 'failed' }).firstWorkout!;
    await expect(failed.start(plan, 'k1')).rejects.toMatchObject({ status: 503, code: 'server_unavailable', effectUnknown: false });
    await expect(failed.start(plan, 'k1')).rejects.toMatchObject({ status: 503 });
    expect((await failed.start(plan, 'k2')).id).toBe('gallery-session-1');

    const conflict = createGalleryServer({ outcome: 'plan', pace: 'instant', start: 'conflict' }).firstWorkout!;
    await expect(conflict.start(plan, 'k1')).rejects.toMatchObject({ status: 409, code: 'plan_archived' });
    await expect(conflict.start(plan, 'k2')).rejects.toMatchObject({ status: 409, code: 'plan_archived' });

    expect(createGalleryServer({ outcome: 'plan', pace: 'instant', start: 'off' }).firstWorkout).toBeUndefined();
  });

  test('staged calls wait and dispose drops them', async () => {
    jest.useFakeTimers();
    try {
      const server = createGalleryServer({ outcome: 'plan', pace: 'staged' });
      let settled = false;
      void server.resources.plans().then(() => { settled = true; });
      await jest.advanceTimersByTimeAsync(899);
      expect(settled).toBe(false);
      await jest.advanceTimersByTimeAsync(1);
      expect(settled).toBe(true);
      let dropped = false;
      void server.resources.plans().then(() => { dropped = true; });
      server.dispose();
      await jest.advanceTimersByTimeAsync(5000);
      expect(dropped).toBe(false);
    } finally {
      jest.useRealTimers();
    }
  });
});
