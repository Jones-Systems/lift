// FPL-09 Body assessment polish: grouped answer cards and their active states, one prioritized screen-reader summary
// with scroll and focus to the first answer that needs attention, explicit add/update/replace wording, the
// session-local Undo after a removal (and that it never outlives the session), measurements-first results, raised
// computed and recessed gap cards across every build-time theme, ratio bar choreography and Reduce Motion cancellation.
// Values are synthetic. The Reanimated mock resolves animations to their targets, so motion is checked through what Body
// asks its motion leaf for, not how it looks; nothing here proves VoiceOver speech or how a device scrolls.
import React from 'react';
import { afterEach, beforeEach, describe, expect, jest, test } from '@jest/globals';
import { AccessibilityInfo, AppState, ScrollView, StyleSheet, type AppStateStatus } from 'react-native';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react-native';
import type { AppMode } from '../../src/api/domain';
import { BodyFlow } from '../../src/body/BodyFlow';
import { BODY_GALLERY_FRAMES, BodyGalleryFrame } from '../../src/body/BodyGallery';
import { BodyGalleryPage } from '../../src/body/BodyGalleryPage';
import { RatioFill } from '../../src/body/bodyMotion';
import { BODY_COPY as C, DRAFT_ERROR_COPY } from '../../src/body/copy';
import { contrastRatio } from '../../src/features/shared/contrast';
import { MotionProvider } from '../../src/features/shared/motionProvider';
import { light, resolveTheme, t } from '../../src/features/shared/tokens';

// The test renderer has no native tags, so findNodeHandle would return null and focus could never be observed.
jest.mock('react-native/Libraries/ReactNative/RendererProxy', () => ({
  ...jest.requireActual<object>('react-native/Libraries/ReactNative/RendererProxy'),
  findNodeHandle: (ref: unknown) => (ref ? 7 : null),
}));

type FillProps = { fraction: number; index: number; animate: boolean };

// Recorded by the bodyMotion wrappers below. Named `mock*` so the jest.mock factory may reference them.
const mockFocus: string[] = [];
const mockFills: FillProps[] = [];

jest.mock('../../src/body/bodyMotion', () => {
  const React = require('react') as typeof import('react');
  const actual = jest.requireActual<typeof import('../../src/body/bodyMotion')>('../../src/body/bodyMotion');
  return {
    ...actual,
    focusTitle: (id: string) => { mockFocus.push(id); actual.focusTitle(id); },
    RatioFill: (props: FillProps & { color: string }) => {
      mockFills.push({ fraction: props.fraction, index: props.index, animate: props.animate });
      return React.createElement(actual.RatioFill, props as never);
    },
  };
});

const BOTH_TEXT_SIZES = [false, true] as const;
const mockTextScale = { fontScale: 1, large: false };
jest.mock('../../src/variants/a/theme', () => {
  const actual = jest.requireActual('../../src/variants/a/theme') as Record<string, unknown>;
  return {
    ...actual,
    useTextScale: () => ({ fontScale: mockTextScale.fontScale, large: mockTextScale.large, scaleFor: () => mockTextScale.fontScale }),
  };
});
const setLargeText = (large: boolean) => { mockTextScale.fontScale = large ? 2 : 1; mockTextScale.large = large; };

beforeEach(() => {
  // The preset's AccessibilityInfo functions are shared mocks: spying on them returns the same mock, so clear its calls.
  jest.clearAllMocks();
  setLargeText(false);
  mockFocus.length = 0;
  mockFills.length = 0;
});
afterEach(async () => {
  await cleanup();
  jest.restoreAllMocks();
});

/* ---------------- harness ---------------- */

async function mount(options: { appMode?: AppMode; reduceMotion?: boolean } = {}) {
  const listeners = new Set<(state: AppStateStatus) => void>();
  jest.spyOn(AppState, 'addEventListener').mockImplementation((event, listener) => {
    const change = listener as (state: AppStateStatus) => void;
    if (event === 'change') listeners.add(change);
    return { remove: () => { listeners.delete(change); } };
  });
  jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(false);
  jest.spyOn(AccessibilityInfo, 'isScreenReaderEnabled').mockResolvedValue(false);
  const announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibility').mockImplementation(() => undefined);
  const summary = jest.spyOn(AccessibilityInfo, 'announceForAccessibilityWithOptions').mockImplementation(() => undefined);
  const onClose = jest.fn();
  const tree = (reduceMotion: boolean) => (
    <MotionProvider reduceMotion={reduceMotion}>
      <BodyFlow accountId="acct-synthetic" appMode={options.appMode ?? 'basic'} onClose={onClose} />
    </MotionProvider>
  );
  const view = await render(tree(options.reduceMotion ?? true));
  return {
    announce, summary, onClose,
    setReduceMotion: async (reduce: boolean) => { await view.rerender(tree(reduce)); },
    appState: async (next: AppStateStatus) => { await act(async () => { listeners.forEach((listener) => listener(next)); }); },
  };
}

const press = async (id: string) => { await fireEvent.press(screen.getByTestId(id)); };
const type = async (id: string, text: string) => { await fireEvent.changeText(screen.getByTestId(id), text); };
const flat = (id: string) => StyleSheet.flatten(screen.getByTestId(id).props.style as never) as Record<string, unknown>;
const textIn = (id: string) => {
  const collect = (node: unknown): string => {
    if (typeof node === 'string') return node;
    if (Array.isArray(node)) return node.map(collect).join(' ');
    const children = (node as { children?: unknown[] } | null)?.children ?? [];
    return children.map(collect).join(' ');
  };
  return collect(screen.getByTestId(id).children).replace(/\s+/g, ' ').trim();
};
const commitLabel = () => textIn('body-measure-commit');
const added = () => screen.queryAllByTestId(/^body-added-/).map((node) => String(node.props.testID));
/** A frame for the step and summary callbacks, which wait one animation frame for the focus move. */
const nextFrame = async () => { await act(async () => { await new Promise((resolve) => setTimeout(resolve, 20)); }); };

async function toMeasure() {
  await press('body-continue');
  await press('body-session-only');
  await press('body-purpose-continue');
  await press('body-protocol-enter');
}

async function addMeasurement(options: { construct: string; side?: 'left' | 'right'; value: string }) {
  await press(`body-construct-${options.construct}`);
  if (options.side) await press(`body-side-${options.side}`);
  await type('body-value-input', options.value);
  await press('body-by-self');
  await press('body-measure-commit');
}

/** Places a card on the page: its y as the scroll content reports it. */
async function layoutCard(id: string, y: number) {
  await fireEvent(screen.getByTestId(id), 'layout', { nativeEvent: { layout: { x: 0, y, width: 354, height: 160 } } });
}
async function scrollTo(y: number) {
  await fireEvent.scroll(screen.getByTestId('body-title'), { nativeEvent: { contentOffset: { x: 0, y } } });
}

/* ---------------- one prioritized summary, focus and scroll ---------------- */

describe('a rejected commit', () => {
  test('announces one summary, led by the highest answer that needs attention, and no field speaks on its own', async () => {
    const { announce, summary } = await mount();
    await toMeasure();
    announce.mockClear();
    await press('body-measure-commit');
    await nextFrame();

    expect(summary).toHaveBeenCalledTimes(1);
    expect(summary).toHaveBeenCalledWith(`3 answers need attention. ${DRAFT_ERROR_COPY.construct_missing}`, { queue: true });
    for (const message of Object.values(DRAFT_ERROR_COPY)) expect(announce).not.toHaveBeenCalledWith(message);
    expect(announce).not.toHaveBeenCalled();
    // The field messages still show under their fields, and the pointer still counts them.
    expect(textIn('body-construct-error')).toBe(DRAFT_ERROR_COPY.construct_missing);
    expect(textIn('body-value-error')).toBe(DRAFT_ERROR_COPY.value_missing);
    expect(textIn('body-by-error')).toBe(DRAFT_ERROR_COPY.measured_by_missing);
    expect(textIn('body-draft-summary')).toBe(C.measure.fixAbove(3));
  });

  test('field errors are quiet text: no alert role and no live region', async () => {
    await mount();
    await toMeasure();
    await press('body-measure-commit');
    for (const id of ['body-construct-error', 'body-value-error', 'body-by-error']) {
      const node = screen.getByTestId(id);
      expect(node.props.accessibilityRole).not.toBe('alert');
      expect(node.props.accessibilityLiveRegion).toBeUndefined();
      let parent = node.parent;
      while (parent && parent.props.testID !== 'body-measure') {
        expect(parent.props.accessibilityRole).not.toBe('alert');
        expect(parent.props.accessibilityLiveRegion).toBeUndefined();
        parent = parent.parent;
      }
    }
  });

  test('focus goes to the highest answer on the page, which is the side even though the reducer reports the length first', async () => {
    const { summary } = await mount();
    await toMeasure();
    await press('body-construct-upperArm');
    await type('body-value-input', 'abc');
    await press('body-measure-commit');
    await nextFrame();
    expect(mockFocus).toEqual(['body-field-side']);
    expect(summary).toHaveBeenCalledTimes(1);
    expect(summary).toHaveBeenLastCalledWith(`3 answers need attention. ${DRAFT_ERROR_COPY.side_missing}`, { queue: true });
    // The focus target is the side label itself, so VoiceOver lands on the answer, not a summary somewhere else.
    expect(screen.getByTestId('body-field-side').props.children).toBe(C.measure.side);

    // Fixing everything but who measured: one answer, so the summary is just its message.
    await press('body-side-left');
    await type('body-value-input', '33.5');
    await press('body-measure-commit');
    await nextFrame();
    expect(mockFocus).toEqual(['body-field-side', 'body-field-measuredBy']);
    expect(summary).toHaveBeenLastCalledWith(DRAFT_ERROR_COPY.measured_by_missing, { queue: true });
    expect(summary).toHaveBeenCalledTimes(2);
  });

  test('the summary posts after the focus move, so it queues behind what the focus reads', async () => {
    const order: string[] = [];
    const { summary } = await mount();
    summary.mockImplementation(() => { order.push('summary'); });
    jest.spyOn(AccessibilityInfo, 'setAccessibilityFocus').mockImplementation(() => { order.push('focus'); });
    await toMeasure();
    // Each page change moved focus to its title; only the commit matters here.
    await nextFrame();
    order.length = 0;
    await press('body-measure-commit');
    await nextFrame();
    expect(order).toEqual(['focus', 'summary']);
  });

  test('scrolls back to the top when the page has scrolled past the answer that needs attention, and only then', async () => {
    const scroll = jest.spyOn(ScrollView.prototype as unknown as { scrollTo: (options: unknown) => void }, 'scrollTo');
    await mount();
    await toMeasure();
    await layoutCard('body-card-what', 220);
    await layoutCard('body-card-value', 470);
    await layoutCard('body-card-by', 640);

    // At the top, with the movement card in view: nothing scrolls.
    await press('body-measure-commit');
    expect(scroll).not.toHaveBeenCalled();

    // Scrolled down past the movement card (to the list of entries, say): the page returns to the top. Reduce Motion is on
    // in this harness, so the scroll is not animated.
    await scrollTo(600);
    await press('body-measure-commit');
    expect(scroll).toHaveBeenCalledTimes(1);
    expect(scroll).toHaveBeenLastCalledWith({ y: 0, animated: false });

    // The length is the first answer that needs attention and it is still in view: no scroll.
    await press('body-construct-armSpan');
    await layoutCard('body-card-value', 470);
    await scrollTo(300);
    await press('body-measure-commit');
    expect(scroll).toHaveBeenCalledTimes(1);
  });

  test('a commit that succeeds, an edit and a remount announce no summary and move no focus', async () => {
    const { summary } = await mount();
    await toMeasure();
    await addMeasurement({ construct: 'stature', value: '170' });
    await press('a-footer-secondary');
    await press('a-back');
    await type('body-value-input', '1');
    await nextFrame();
    expect(summary).not.toHaveBeenCalled();
    expect(mockFocus).toEqual([]);
  });
});

/* ---------------- grouped cards and active states ---------------- */

describe('grouped answer cards', () => {
  const border = (id: string) => flat(id).borderColor;

  test('the next answer to give is the active card, and a card that needs attention turns to the error colour', async () => {
    await mount();
    await toMeasure();
    expect(border('body-card-what')).toBe(t.color.ink);
    expect(border('body-card-value')).toBe(t.color.line);

    await press('body-construct-upperArm');
    // A sided movement still needs its side, so the first card stays active.
    expect(border('body-card-what')).toBe(t.color.ink);
    await press('body-side-left');
    expect(border('body-card-what')).toBe(t.color.line);
    expect(border('body-card-value')).toBe(t.color.ink);
    await type('body-value-input', '30');
    expect(border('body-card-by')).toBe(t.color.ink);
    await press('body-by-self');
    for (const id of ['body-card-what', 'body-card-value', 'body-card-by', 'body-card-tool']) expect(border(id)).toBe(t.color.line);

    await type('body-value-input', 'abc');
    await press('body-measure-commit');
    expect(border('body-card-value')).toBe(t.color.error);
    expect(border('body-card-what')).toBe(t.color.line);
  });

  test('a state change never moves the controls: the wider border comes out of the padding', async () => {
    await mount();
    await toMeasure();
    const box = (id: string) => {
      const style = flat(id);
      return Number(style.padding) + Number(style.borderWidth);
    };
    const idle = box('body-card-value');
    expect(box('body-card-what')).toBe(idle);
    await press('body-measure-commit');
    expect(box('body-card-what')).toBe(idle);
  });

  test('choosing a movement folds the list to that row and its how-to; Change opens it again', async () => {
    await mount();
    await toMeasure();
    expect(screen.queryByTestId('body-construct-change')).toBeNull();
    expect(screen.getAllByTestId(/^body-construct-(stature|armSpan|upperArm|forearm)$/)).toHaveLength(4);

    await press('body-construct-armSpan');
    expect(screen.getAllByTestId(/^body-construct-(stature|armSpan|upperArm|forearm)$/)).toHaveLength(1);
    expect(screen.getByText(/Fingertip to fingertip/)).toBeTruthy();
    expect(screen.getByTestId('body-construct-change').props.accessibilityLabel).toBe(C.measure.changeA11y);

    await press('body-construct-change');
    expect(screen.getAllByTestId(/^body-construct-(stature|armSpan|upperArm|forearm)$/)).toHaveLength(4);
    expect((screen.getByTestId('body-construct-armSpan').props.accessibilityState as { checked: boolean }).checked).toBe(true);
    await press('body-construct-forearm');
    expect(screen.getAllByTestId(/^body-construct-(stature|armSpan|upperArm|forearm)$/)).toHaveLength(1);
    expect(screen.getByTestId('body-side-left')).toBeTruthy();
  });

  test('the length field is named with its unit and keeps its echo; Who measured? stays a plain label', async () => {
    await mount();
    await toMeasure();
    expect(screen.getByTestId('body-value-input').props.accessibilityLabel).toBe('Length in cm');
    await press('body-unit-mm');
    expect(screen.getByTestId('body-value-input').props.accessibilityLabel).toBe('Length in mm');
    await type('body-value-input', '178');
    expect(textIn('body-value-echo')).toBe('= 17.8 cm');
    expect(screen.getAllByText(C.measure.measuredBy)).toHaveLength(1);
    expect(screen.queryByRole('button', { name: C.measure.measuredBy })).toBeNull();
  });
});

/* ---------------- add versus update ---------------- */

describe('add, update and replace wording', () => {
  test('a new entry adds; opening one names it in the title area and on the button; the row says it is being edited', async () => {
    await mount();
    await toMeasure();
    expect(commitLabel()).toBe(C.measure.add);
    await addMeasurement({ construct: 'stature', value: '170' });
    expect(commitLabel()).toBe(C.measure.add);

    await press('body-added-stature:none');
    expect(textIn('body-title')).toBe(C.measure.editTitle);
    expect(screen.getByText(C.measure.editSubtitle('Standing height', '170.0 cm'))).toBeTruthy();
    expect(commitLabel()).toBe('Update standing height');
    expect(within(screen.getByTestId('body-added-stature:none')).getByText(C.measure.editingRow)).toBeTruthy();

    await type('body-value-input', '171');
    await press('body-measure-commit');
    expect(commitLabel()).toBe(C.measure.add);
    expect(screen.queryByText(C.measure.editingRow)).toBeNull();
    expect(textIn('body-title')).toBe(C.measure.title);
  });

  test('entering a movement and side that already has an entry says it will replace it, instead of looking like a second one', async () => {
    await mount();
    await toMeasure();
    await addMeasurement({ construct: 'upperArm', side: 'left', value: '30' });
    await press('body-construct-upperArm');
    expect(screen.queryByTestId('body-replace-note')).toBeNull();
    expect(commitLabel()).toBe(C.measure.add);
    await press('body-side-left');
    expect(commitLabel()).toBe('Replace upper arm · left');
    expect(textIn('body-replace-note')).toBe(C.measure.replaceNote('Upper arm · Left', '30.0 cm'));
    await press('body-side-right');
    expect(commitLabel()).toBe(C.measure.add);
    expect(screen.queryByTestId('body-replace-note')).toBeNull();
  });
});

/* ---------------- session-local Undo ---------------- */

describe('Undo after removing an entry', () => {
  async function removeStature() {
    const mounted = await mount();
    await toMeasure();
    await addMeasurement({ construct: 'armSpan', value: '178' });
    await addMeasurement({ construct: 'stature', value: '170' });
    await addMeasurement({ construct: 'forearm', side: 'left', value: '26.5' });
    await press('body-added-stature:none');
    mounted.announce.mockClear();
    await press('body-remove');
    return mounted;
  }

  test('offers Undo with what was removed, moves focus to it, and says nothing out loud', async () => {
    const { announce } = await removeStature();
    expect(added()).toEqual(['body-added-armSpan:none', 'body-added-forearm:left']);
    expect(textIn('body-undo-message')).toBe('Removed standing height, 170.0 cm.');
    expect(screen.getByTestId('body-undo').props.accessibilityLabel).toBe('Undo removing standing height');
    expect(mockFocus).toEqual(['body-undo-message']);
    expect(announce).not.toHaveBeenCalled();
    expect(textIn('body-title')).toBe(C.measure.title);
  });

  test('Undo puts the same entry back where it was, says so once and takes the offer away', async () => {
    const { announce } = await removeStature();
    await press('body-undo');
    expect(added()).toEqual(['body-added-armSpan:none', 'body-added-stature:none', 'body-added-forearm:left']);
    expect(within(screen.getByTestId('body-added-stature:none')).getByText('170.0 cm')).toBeTruthy();
    expect(announce).toHaveBeenCalledTimes(1);
    expect(announce).toHaveBeenCalledWith('Restored Standing height, 170.0 cm.');
    expect(screen.queryByTestId('body-undo-bar')).toBeNull();
  });

  test('the offer stays through draft edits and ends when the page or the list changes', async () => {
    await removeStature();
    await type('body-value-input', '12');
    expect(screen.getByTestId('body-undo-bar')).toBeTruthy();
    await press('a-footer-secondary');
    expect(screen.getByTestId('body-results')).toBeTruthy();
    await press('a-back');
    expect(screen.queryByTestId('body-undo-bar')).toBeNull();
    expect(added()).toEqual(['body-added-armSpan:none', 'body-added-forearm:left']);
  });

  test('going to the background clears the removed entry with everything else, and the page shows the cleared notice', async () => {
    const mounted = await mount();
    await toMeasure();
    await addMeasurement({ construct: 'stature', value: '170' });
    await press('body-added-stature:none');
    await press('body-remove');
    // Nothing is left in the list, but the removed entry is still held for Undo: that is session data too.
    expect(added()).toEqual([]);
    expect(screen.getByTestId('body-undo-bar')).toBeTruthy();

    await mounted.appState('background');
    expect(screen.queryByTestId('body-undo-bar')).toBeNull();
    expect(screen.queryByText(/170\.0 cm/)).toBeNull();
    await mounted.appState('active');
    expect(screen.getByTestId('body-cleared')).toBeTruthy();
    await toMeasure();
    expect(screen.queryByTestId('body-undo-bar')).toBeNull();
    expect(screen.queryByText(/170\.0 cm/)).toBeNull();
  });

  test('the bar stacks at large text and keeps a full-size target', async () => {
    setLargeText(true);
    await removeStature();
    expect(flat('body-undo-bar').flexDirection).toBe('column');
    expect(Number(flat('body-undo').minHeight ?? t.layout.plainAction.minHeight)).toBeGreaterThanOrEqual(44);
  });
});

/* ---------------- results ---------------- */

describe('results', () => {
  async function toResults(appMode: AppMode = 'basic') {
    const mounted = await mount({ appMode });
    await toMeasure();
    await addMeasurement({ construct: 'forearm', side: 'left', value: '26.5' });
    await addMeasurement({ construct: 'armSpan', value: '178' });
    await addMeasurement({ construct: 'stature', value: '175.5' });
    await press('a-footer-secondary');
    return mounted;
  }

  const order = () => screen.queryAllByTestId(/^body-(result|ratio)-[a-zA-Z]+(:|-|$)/).map((node) => String(node.props.testID))
    .filter((id) => !id.startsWith('body-ratio-add-'));

  test('measurements come first with the length as the largest text, read as one element', async () => {
    await toResults();
    const row = screen.getByTestId('body-result-stature:none');
    expect(row.props.accessibilityLabel).toBe('Standing height, Measured by: i did, 175.5 cm');
    const value = within(row).getByText('175.5 cm');
    expect(StyleSheet.flatten(value.props.style).fontSize).toBe(t.type.value.fontSize);
    expect(Number(StyleSheet.flatten(within(row).getByText('Standing height').props.style).fontSize)).toBeLessThan(t.type.value.fontSize);
  });

  test('a computed ratio comes before the ones still waiting for an entry, and every result row comes before both', async () => {
    await toResults();
    expect(order()).toEqual([
      'body-result-forearm:left', 'body-result-armSpan:none', 'body-result-stature:none',
      'body-ratio-armSpanToStature', 'body-ratio-forearmToUpperArm-left',
    ]);
  });

  test('a computed card is raised and a gap card is a recessed slot with a dashed control-weight border', async () => {
    await toResults();
    expect(flat('body-ratio-armSpanToStature').boxShadow).toBe(light.elevation.e1);
    const gap = flat('body-ratio-forearmToUpperArm-left');
    expect(gap).toMatchObject({ backgroundColor: light.color.surfaceSunken, borderStyle: 'dashed', borderColor: t.color.controlBorder });
    expect(gap.boxShadow).toBeUndefined();
    // The gap still offers its action and says what is missing.
    expect(screen.getByTestId('body-ratio-add-upperArm-left')).toBeTruthy();
  });

  test.each(BOTH_TEXT_SIZES)('rows stack at large text (%s) and stay readable', async (large) => {
    setLargeText(large);
    await toResults();
    expect(flat('body-result-armSpan:none').flexDirection).toBe(large ? 'column' : 'row');
  });
});

/* ---------------- every theme: contrast of the new surfaces ---------------- */

describe('contrast in Open Mat and all ten build-time themes', () => {
  const themes = [undefined, ...Object.keys(require('../../src/features/shared/variant-themes.json') as Record<string, unknown>)];

  test('there are eleven themes to check', () => {
    expect(themes).toHaveLength(11);
  });

  test.each(themes.map((id) => [id ?? 'open-mat', id] as const))('%s: gap slot, field cards, errors and the Undo bar meet WCAG AA', (_name, id) => {
    const theme = resolveTheme(id);
    const color = theme.t.color;
    const action = theme.variant?.color.actionText ?? color.action;
    const sunken = theme.light.color.surfaceSunken;
    // The gap slot: its text and action on the sunken fill, and its dashed border against the fill and the page.
    for (const text of [color.ink, color.secondary, action]) expect(contrastRatio(text, sunken)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(color.controlBorder, sunken)).toBeGreaterThanOrEqual(3);
    for (const page of [color.canvas, theme.light.color.paper]) expect(contrastRatio(color.controlBorder, page)).toBeGreaterThanOrEqual(3);
    // Field cards: error text and the error and active borders on the card surface.
    expect(contrastRatio(color.error, color.surface)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(color.ink, color.surface)).toBeGreaterThanOrEqual(4.5);
    // The Undo bar: its message and action on the selection fill.
    expect(contrastRatio(color.ink, color.selection)).toBeGreaterThanOrEqual(4.5);
  });

  test('the dashed border is the control colour, not the line colour, which is below 3:1 against the page in Open Mat', () => {
    const openMat = resolveTheme(undefined);
    expect(contrastRatio(openMat.t.color.line, openMat.t.color.canvas)).toBeLessThan(3);
    expect(contrastRatio(openMat.t.color.controlBorder, openMat.t.color.canvas)).toBeGreaterThanOrEqual(3);
  });
});

/* ---------------- motion ---------------- */

describe('ratio bar choreography and Reduce Motion', () => {
  test('bars are numbered across cards, so the second card fills after the first', async () => {
    await mount({ reduceMotion: false });
    await act(async () => { await new Promise((resolve) => setTimeout(resolve, 10)); });
    await toMeasure();
    await addMeasurement({ construct: 'armSpan', value: '178' });
    await addMeasurement({ construct: 'stature', value: '175.5' });
    await addMeasurement({ construct: 'forearm', side: 'left', value: '26.5' });
    await addMeasurement({ construct: 'upperArm', side: 'left', value: '30' });
    mockFills.length = 0;
    await press('a-footer-secondary');
    const indexes = [...new Set(mockFills.filter((fill) => fill.animate).map((fill) => fill.index))].sort();
    expect(indexes).toEqual([0, 1, 2, 3]);
    // Let the number rolls finish inside act.
    await act(async () => { await new Promise((resolve) => setTimeout(resolve, 900)); });
  });

  test('Reduce Motion switched on mid-grow cancels the fill and lands it on its final width at once', async () => {
    const Reanimated = jest.requireMock('react-native-reanimated') as { cancelAnimation: (value: unknown) => void; useSharedValue: (initial: unknown) => { value: unknown } };
    const writes: unknown[] = [];
    jest.spyOn(Reanimated, 'useSharedValue').mockImplementation(((initial: unknown) => {
      const holder = React.useRef<{ value: unknown } | null>(null);
      if (!holder.current) {
        let current = initial;
        holder.current = { get value() { return current; }, set value(next: unknown) { current = next; writes.push(next); } };
      }
      return holder.current;
    }) as never);
    const cancel = jest.spyOn(Reanimated, 'cancelAnimation');
    const fill = (reduce: boolean) => (
      <MotionProvider reduceMotion={reduce}><RatioFill fraction={0.6} color={t.color.chart} animate index={1} /></MotionProvider>
    );
    const view = await render(fill(false));
    expect(cancel).not.toHaveBeenCalled();
    await view.rerender(fill(true));
    expect(cancel).toHaveBeenCalledTimes(1);
    expect(writes[writes.length - 1]).toBe(0.6);
  });

  test('Reduce Motion switched on while a page is entering cancels the step travel and fade at once', async () => {
    const Reanimated = jest.requireMock('react-native-reanimated') as { cancelAnimation: (value: unknown) => void };
    const f = await mount({ reduceMotion: false });
    await act(async () => { await new Promise((resolve) => setTimeout(resolve, 10)); });
    await press('body-continue');
    const cancel = jest.spyOn(Reanimated, 'cancelAnimation');
    await f.setReduceMotion(true);
    expect(cancel.mock.calls.length).toBeGreaterThanOrEqual(2);
    expect(screen.getByTestId('body-purpose')).toBeTruthy();
  });
});

/* ---------------- gallery specimens ---------------- */

describe('gallery specimens', () => {
  const frame = async (id: (typeof BODY_GALLERY_FRAMES)[number]) => {
    await render(<MotionProvider reduceMotion><BodyGalleryFrame frame={id} /></MotionProvider>);
  };

  test('there are error, edit, Undo and results frames, each on the real page with the session pill', async () => {
    expect([...BODY_GALLERY_FRAMES]).toEqual(['body-measure-errors', 'body-measure-edit', 'body-measure-undo', 'body-results']);
    for (const id of BODY_GALLERY_FRAMES) {
      await frame(id);
      expect(screen.getByTestId(id === 'body-results' ? 'body-results' : 'body-measure')).toBeTruthy();
      expect(screen.getByTestId('body-session-pill')).toBeTruthy();
      await cleanup();
    }
  });

  test('the edit frame names the entry it updates, and the Undo frame shows the offer without any announcement or focus', async () => {
    const announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibility').mockImplementation(() => undefined);
    const summary = jest.spyOn(AccessibilityInfo, 'announceForAccessibilityWithOptions').mockImplementation(() => undefined);
    await frame('body-measure-edit');
    expect(textIn('body-measure-commit')).toBe('Update standing height');
    expect(textIn('body-title')).toBe(C.measure.editTitle);
    await cleanup();
    await frame('body-measure-undo');
    expect(textIn('body-undo-message')).toBe('Removed forearm · left, 26.5 cm.');
    await frame('body-measure-errors');
    await nextFrame();
    expect(announce).not.toHaveBeenCalled();
    expect(summary).not.toHaveBeenCalled();
    expect(mockFocus).toEqual([]);
  });

  test('the gallery page offers every frame by name and still opens on the errors frame', async () => {
    await render(<BodyGalleryPage />);
    expect(screen.getByTestId('body-assessment-gallery-frame-body-measure-undo')).toBeTruthy();
    expect(screen.getByText('Undo after removing')).toBeTruthy();
    expect(screen.getByText('Editing an entry')).toBeTruthy();
    expect(textIn('body-assessment-gallery-caption')).toMatch(/^Measure with errors · /);
    await fireEvent.press(screen.getByTestId('body-assessment-gallery-frame-body-measure-undo'));
    expect(screen.getByTestId('body-undo-bar')).toBeTruthy();
    await waitFor(() => expect(textIn('body-assessment-gallery-caption')).toMatch(/^Undo after removing · /));
  });
});
