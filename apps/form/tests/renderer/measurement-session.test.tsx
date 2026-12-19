import React from 'react';
import { afterEach, beforeEach, describe, expect, jest, test } from '@jest/globals';
import { AccessibilityInfo, AppState, Dimensions, Platform, StyleSheet, type AppStateStatus } from 'react-native';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react-native';
import { act } from 'react';
import type { AppMode } from '../../src/api/domain';
import { BodyFlow } from '../../src/body/BodyFlow';
import { BODY_GALLERY_FRAMES, BodyGalleryFrame } from '../../src/body/BodyGallery';
import { BodyGalleryPage } from '../../src/body/BodyGalleryPage';
import { BODY_COPY as C, DRAFT_ERROR_COPY } from '../../src/body/copy';
import { MotionProvider } from '../../src/features/shared/motionProvider';

// Text size is the one thing these tests drive from outside: `large` is what Body's layout branches on.
const mockTextScale = { fontScale: 1, large: false };
jest.mock('../../src/variants/a/theme', () => {
  const actual = jest.requireActual('../../src/variants/a/theme') as Record<string, unknown>;
  return {
    ...actual,
    useTextScale: () => ({ fontScale: mockTextScale.fontScale, large: mockTextScale.large, scaleFor: () => mockTextScale.fontScale }),
  };
});

const setLargeText = (large: boolean) => { mockTextScale.fontScale = large ? 2 : 1; mockTextScale.large = large; };

beforeEach(() => setLargeText(false));
afterEach(async () => { await cleanup(); });

/* ---------------- harness ---------------- */

// These tests assert settled content. A ratio card rolls its number up from zero the first time it is shown, which would
// make "1.01" appear a moment after the page; Reduce Motion shows it at once. The motion itself is covered in
// body-motion.test.tsx, which mounts with Reduce Motion off.
async function mount(options: { appMode?: AppMode; entry?: 'overview' | 'choices'; reduceMotion?: boolean } = {}) {
  const listeners = new Set<(state: AppStateStatus) => void>();
  jest.spyOn(AppState, 'addEventListener').mockImplementation((event, listener) => {
    const change = listener as (state: AppStateStatus) => void;
    if (event === 'change') listeners.add(change);
    return { remove: () => { listeners.delete(change); } };
  });
  jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(false);
  const announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibility').mockImplementation(() => undefined);
  const summary = jest.spyOn(AccessibilityInfo, 'announceForAccessibilityWithOptions').mockImplementation(() => undefined);
  const onClose = jest.fn();
  await render(
    <MotionProvider reduceMotion={options.reduceMotion ?? true}>
      <BodyFlow accountId="acct-synthetic" appMode={options.appMode ?? 'advanced'} entry={options.entry} onClose={onClose} />
    </MotionProvider>,
  );
  return {
    announce, summary, onClose,
    appState: async (next: AppStateStatus) => { await act(async () => { listeners.forEach((listener) => listener(next)); }); },
  };
}

const press = async (id: string) => { await fireEvent.press(screen.getByTestId(id)); };
const type = async (id: string, text: string) => { await fireEvent.changeText(screen.getByTestId(id), text); };

async function toMeasure() {
  await press('body-continue');
  await press('body-session-only');
  await press('body-purpose-continue');
  await press('body-protocol-enter');
}

async function addMeasurement(options: { construct: string; side?: 'left' | 'right'; value: string; unit?: 'cm' | 'mm' }) {
  await press(`body-construct-${options.construct}`);
  if (options.side) await press(`body-side-${options.side}`);
  if (options.unit) await press(`body-unit-${options.unit}`);
  await type('body-value-input', options.value);
  await press('body-by-self');
  await press('body-measure-commit');
}

type Node = { type?: string; props?: Record<string, unknown>; children?: unknown[] | null };
const asNodes = (value: unknown): Node[] => (Array.isArray(value) ? value : value ? [value] : []) as Node[];

function textOf(node: unknown): string {
  if (typeof node === 'string') return node;
  if (Array.isArray(node)) return node.map(textOf).join(' ');
  return ((node as Node | null)?.children ?? []).map(textOf).join(' ');
}

function findNode(id: string): Node | null {
  const visit = (node: unknown): Node | null => {
    if (!node || typeof node === 'string') return null;
    if (Array.isArray(node)) { for (const item of node) { const found = visit(item); if (found) return found; } return null; }
    const n = node as Node;
    if (n.props?.testID === id) return n;
    for (const child of n.children ?? []) { const found = visit(child); if (found) return found; }
    return null;
  };
  return visit(screen.toJSON());
}

const textIn = (id: string) => {
  const node = findNode(id);
  expect(node).not.toBeNull();
  return textOf(node).replace(/\s+/g, ' ').trim();
};

function testIdOrder(): string[] {
  const out: string[] = [];
  const visit = (node: unknown) => {
    if (!node || typeof node === 'string') return;
    if (Array.isArray(node)) { node.forEach(visit); return; }
    const n = node as Node;
    if (typeof n.props?.testID === 'string') out.push(n.props.testID);
    (n.children ?? []).forEach(visit);
  };
  visit(screen.toJSON());
  return out;
}

const checked = (id: string) => (screen.getByTestId(id).props.accessibilityState as { checked?: boolean } | undefined)?.checked === true;
const flat = (id: string) => StyleSheet.flatten(screen.getByTestId(id).props.style as never) as Record<string, unknown>;

// Whole words and a bare %, matching the claims guard in body/__tests__/entry.test.cjs.
const CLAIM_WORDS = /\b(?:normal|typical|average|averages|range|ranges|percentile|percentiles|healthy|short|long)\b|%/i;

/* ---------------- (a) empty commit ---------------- */

describe('field-level errors', () => {
  test('an empty commit shows each field error and the pointer, and no top notice', async () => {
    const { announce, summary } = await mount();
    await toMeasure();
    expect(screen.queryByTestId('body-draft-summary')).toBeNull();

    await press('body-measure-commit');
    // The summary is queued behind the focus move, which lands on the next frame.
    await act(async () => { await new Promise((resolve) => setTimeout(resolve, 20)); });

    expect(textIn('body-construct-error')).toBe(DRAFT_ERROR_COPY.construct_missing);
    expect(textIn('body-value-error')).toBe(DRAFT_ERROR_COPY.value_missing);
    expect(textIn('body-by-error')).toBe(DRAFT_ERROR_COPY.measured_by_missing);
    expect(screen.queryByTestId('body-side-error')).toBeNull();
    expect(screen.queryByTestId('body-draft-error')).toBeNull();
    expect(screen.getByText(C.measure.fixAbove(3)).props.testID).toBe('body-draft-summary');
    // One queued summary, led by the highest answer that needs attention; no field error speaks on its own and the
    // pointer is not announced.
    expect(summary).toHaveBeenCalledTimes(1);
    expect(summary).toHaveBeenCalledWith(C.measure.attention(3, DRAFT_ERROR_COPY.construct_missing), { queue: true });
    for (const message of Object.values(DRAFT_ERROR_COPY)) expect(announce).not.toHaveBeenCalledWith(message);
    expect(announce).not.toHaveBeenCalledWith(C.measure.fixAbove(3));
    expect(summary).not.toHaveBeenCalledWith(C.measure.fixAbove(3), expect.anything());
    // The label stays a plain label; the error renders under the chips.
    expect(screen.getByText(C.measure.measuredBy)).toBeTruthy();

    await press('body-construct-armSpan');
    expect(screen.queryByTestId('body-draft-summary')).toBeNull();
    expect(screen.queryByTestId('body-construct-error')).toBeNull();
  });

  test('a sided construct without a side gets its own error and counts in the pointer', async () => {
    await mount();
    await toMeasure();
    await press('body-construct-upperArm');
    await type('body-value-input', 'abc');
    await press('body-measure-commit');
    expect(textIn('body-side-error')).toBe(DRAFT_ERROR_COPY.side_missing);
    expect(textIn('body-value-error')).toBe(DRAFT_ERROR_COPY.value_not_number);
    expect(screen.queryByTestId('body-construct-error')).toBeNull();
    expect(screen.getByText(C.measure.fixAbove(3))).toBeTruthy();
    // One error left reads in the singular.
    await press('body-side-left');
    await type('body-value-input', '33.5');
    await press('body-measure-commit');
    expect(screen.getByText(C.measure.fixAbove(1))).toBeTruthy();
    expect(textIn('body-by-error')).toBe(DRAFT_ERROR_COPY.measured_by_missing);
  });
});

/* ---------------- (b) unit relabel ---------------- */

describe('unit switch', () => {
  test('relabels the typed text, and the echo shows the same length in the other unit', async () => {
    await mount();
    await toMeasure();
    await press('body-construct-armSpan');
    expect(screen.queryByTestId('body-value-echo')).toBeNull();

    await type('body-value-input', '178');
    expect(textIn('body-value-echo')).toBe('= 1780 mm');
    expect(screen.getByTestId('body-value-echo').props.accessibilityLabel).toBe('Same as 1780 millimetres');

    await press('body-unit-mm');
    expect(screen.getByTestId('body-value-input').props.value).toBe('178');
    expect(textIn('body-value-echo')).toBe('= 17.8 cm');
    expect(screen.getByTestId('body-value-echo').props.accessibilityLabel).toBe('Same as 17.8 centimetres');
    expect(checked('body-unit-mm')).toBe(true);

    await press('body-unit-cm');
    expect(screen.getByTestId('body-value-input').props.value).toBe('178');
    expect(textIn('body-value-echo')).toBe('= 1780 mm');
  });

  test('has no echo for text that is not a valid length', async () => {
    await mount();
    await toMeasure();
    await press('body-construct-armSpan');
    for (const text of ['abc', '12.34', '']) {
      await type('body-value-input', text);
      expect(screen.queryByTestId('body-value-echo')).toBeNull();
    }
    await type('body-value-input', '17.8');
    expect(textIn('body-value-echo')).toBe('= 178 mm');
  });
});

/* ---------------- (c) results ---------------- */

describe('results', () => {
  async function toResults(appMode: AppMode = 'advanced') {
    const mounted = await mount({ appMode });
    await toMeasure();
    await addMeasurement({ construct: 'armSpan', value: '178' });
    await addMeasurement({ construct: 'stature', value: '175.5' });
    await press('a-footer-secondary');
    return mounted;
  }

  test('lists the measurements first, then a ratio card with both bars and no claims', async () => {
    await toResults();
    expect(screen.getByTestId('body-results')).toBeTruthy();
    expect(screen.getByText(C.step(4))).toBeTruthy();
    expect(screen.getByText(C.results.eyebrow)).toBeTruthy();

    const card = within(screen.getByTestId('body-ratio-armSpanToStature'));
    expect(card.getByText('1.01')).toBeTruthy();
    expect(card.getByText('Arm span')).toBeTruthy();
    expect(card.getByText('178.0 cm')).toBeTruthy();
    expect(card.getByText('Standing height')).toBeTruthy();
    expect(card.getByText('175.5 cm')).toBeTruthy();
    expect(card.getByText('1780 mm ÷ 1755 mm. No unit. Uncertainty not estimated.')).toBeTruthy();

    const order = testIdOrder();
    const ratio = order.indexOf('body-ratio-armSpanToStature');
    expect(ratio).toBeGreaterThan(-1);
    for (const row of ['body-result-armSpan:none', 'body-result-stature:none']) {
      expect(order.indexOf(row)).toBeGreaterThan(-1);
      expect(order.indexOf(row)).toBeLessThan(ratio);
    }

    const cardText = textIn('body-ratio-armSpanToStature') + ' ' + textIn('body-ratio-forearmToUpperArm') + ' ' + C.step(4);
    expect(cardText).not.toMatch(CLAIM_WORDS);
  });

  test('shows the whole ratio card as one accessibility element', async () => {
    await toResults();
    const summary = screen.getByLabelText(/^Arm span ÷ standing height, 1\.01\./);
    expect(summary.props.accessibilityLabel).toBe(
      'Arm span ÷ standing height, 1.01. Arm span 178.0 cm, Standing height 175.5 cm. 1780 mm ÷ 1755 mm. No unit. Uncertainty not estimated.',
    );
    expect(summary.props.accessible).toBe(true);
  });

  test('Basic mode drops the millimetre line from the card', async () => {
    await toResults('basic');
    const card = within(screen.getByTestId('body-ratio-armSpanToStature'));
    expect(card.getByText(C.results.ratioDetail)).toBeTruthy();
    expect(card.queryByText(/1780 mm/)).toBeNull();
  });

  test('a missing ratio becomes a gap card with one add action per missing entry', async () => {
    await toResults();
    const gap = within(screen.getByTestId('body-ratio-forearmToUpperArm'));
    expect(gap.getByText('Forearm ÷ upper arm')).toBeTruthy();
    expect(gap.getByText('Add forearm and upper arm to see this.')).toBeTruthy();
    expect(screen.getByText('Add forearm')).toBeTruthy();
    expect(screen.getByText('Add upper arm')).toBeTruthy();
    expect(screen.getByTestId('body-ratio-add-forearm')).toBeTruthy();
    expect(screen.getByTestId('body-ratio-add-upperArm')).toBeTruthy();
  });
});

/* ---------------- (d) gap action ---------------- */

describe('ratio gap action', () => {
  test('lands on Measure with the missing movement and side preselected', async () => {
    await mount();
    await toMeasure();
    await addMeasurement({ construct: 'forearm', side: 'left', value: '26.5' });
    await press('a-footer-secondary');
    expect(screen.getByTestId('body-results')).toBeTruthy();
    const gap = within(screen.getByTestId('body-ratio-forearmToUpperArm-left'));
    expect(gap.getByText('Forearm ÷ upper arm · Left')).toBeTruthy();
    expect(gap.getByText('Add upper arm to see this.')).toBeTruthy();
    expect(screen.queryByTestId('body-ratio-add-forearm-left')).toBeNull();
    expect(screen.getByTestId('body-ratio-add-upperArm-left').props.accessibilityLabel).toBe('Add upper arm, left');

    await press('body-ratio-add-upperArm-left');

    expect(screen.getByTestId('body-measure')).toBeTruthy();
    expect(screen.getByText(C.measure.title)).toBeTruthy();
    expect(checked('body-construct-upperArm')).toBe(true);
    expect(checked('body-side-left')).toBe(true);
    expect(checked('body-side-right')).toBe(false);
    expect(screen.getByTestId('body-value-input').props.value).toBe('');
    // Back returns to the results the gap card was on.
    await press('a-back');
    expect(screen.getByTestId('body-results')).toBeTruthy();
  });

  test('an unsided gap action selects only the movement', async () => {
    await mount();
    await toMeasure();
    await addMeasurement({ construct: 'stature', value: '175.5' });
    await press('a-footer-secondary');
    await press('body-ratio-add-armSpan');
    expect(checked('body-construct-armSpan')).toBe(true);
    expect(screen.queryByTestId('body-side-left')).toBeNull();
  });
});

/* ---------------- (e) session-only pill ---------------- */

describe('session-only pill', () => {
  test('opens the sheet with the session-only detail and closes again', async () => {
    await mount();
    await toMeasure();
    expect(screen.queryByTestId('body-session-sheet')).toBeNull();
    expect(screen.getByText(C.pill)).toBeTruthy();

    await press('body-session-pill');
    expect(screen.getByTestId('body-session-sheet')).toBeTruthy();
    const sheet = within(screen.getByTestId('body-session-sheet'));
    expect(sheet.getByText(C.pillSheetTitle)).toBeTruthy();
    expect(sheet.getByText(C.purpose.sessionOnlyDetail)).toBeTruthy();

    await press('body-session-close');
    expect(screen.queryByTestId('body-session-sheet')).toBeNull();
  });

  test('shows on protocol, measure and results, in the nav at standard text', async () => {
    await mount();
    await press('body-continue');
    await press('body-session-only');
    // Choosing it is the purpose step itself, so the reminder isn't needed there yet.
    expect(screen.queryByTestId('body-session-pill')).toBeNull();
    await press('body-purpose-continue');
    expect(screen.getByTestId('body-protocol')).toBeTruthy();
    expect(screen.getByTestId('body-session-pill')).toBeTruthy();
    await press('body-protocol-enter');
    expect(screen.getByTestId('body-session-pill')).toBeTruthy();
    await addMeasurement({ construct: 'stature', value: '170' });
    await press('a-footer-secondary');
    expect(screen.getByTestId('body-results')).toBeTruthy();
    expect(screen.getByTestId('body-session-pill')).toBeTruthy();
  });

  test('is absent on Overview, Limits and before the choice, and after Form clears the session', async () => {
    const { appState } = await mount();
    expect(screen.getByTestId('body-overview')).toBeTruthy();
    expect(screen.queryByTestId('body-session-pill')).toBeNull();
    await press('body-limits');
    expect(screen.getByTestId('body-limits-page')).toBeTruthy();
    expect(screen.queryByTestId('body-session-pill')).toBeNull();
    await press('a-back');
    await press('body-continue');
    expect(screen.getByTestId('body-purpose')).toBeTruthy();
    expect(screen.queryByTestId('body-session-pill')).toBeNull();
    await press('body-session-only');
    await press('body-purpose-continue');
    expect(screen.getByTestId('body-session-pill')).toBeTruthy();

    // Open the sheet, then let Form go to the background: the session clears, so the pill and its sheet go too.
    await press('body-session-pill');
    expect(screen.getByTestId('body-session-sheet')).toBeTruthy();
    await appState('background');
    await appState('active');
    expect(screen.getByTestId('body-overview')).toBeTruthy();
    expect(screen.queryByTestId('body-session-pill')).toBeNull();
    expect(screen.queryByTestId('body-session-sheet')).toBeNull();
  });

  test('is absent on the read-only choices page', async () => {
    await mount({ entry: 'choices' });
    expect(screen.getByTestId('body-choices')).toBeTruthy();
    expect(screen.queryByTestId('body-session-pill')).toBeNull();
  });
});

/* ---------------- (f) large text ---------------- */

describe('large text', () => {
  const navHasPill = () => {
    const nav = screen.getByTestId('a-back').parent;
    expect(nav).toBeTruthy();
    return within(nav!).queryByTestId('body-session-pill') !== null;
  };

  test('puts the pill in the nav at standard text and under the header at large text', async () => {
    await mount();
    await toMeasure();
    expect(navHasPill()).toBe(true);
    expect(flat('body-session-pill').alignSelf).not.toBe('stretch');
    await cleanup();

    setLargeText(true);
    await mount();
    await toMeasure();
    expect(screen.getByTestId('body-session-pill')).toBeTruthy();
    expect(navHasPill()).toBe(false);
    expect(flat('body-session-pill').alignSelf).toBe('stretch');
    expect(Number(flat('body-session-pill').minHeight)).toBeGreaterThanOrEqual(56);
    // The pill follows the title and subtitle in reading order, and Back keeps its label.
    const order = testIdOrder();
    expect(order.indexOf('body-title')).toBeLessThan(order.indexOf('body-session-pill'));
    expect(screen.getByLabelText('Back to Setup')).toBeTruthy();

    await press('body-session-pill');
    expect(screen.getByTestId('body-session-sheet')).toBeTruthy();
  });

  test('puts the unit switch below the length field', async () => {
    await mount();
    await toMeasure();
    expect(flat('body-value-row').flexDirection).toBe('row');
    // Beside the unit switch the field keeps room for what it accepts, and the row wraps before it would squeeze shut.
    expect(flat('body-value-row').flexWrap).toBe('wrap');
    expect(flat('body-value-field').flexBasis).toBeGreaterThanOrEqual(100);
    await cleanup();

    setLargeText(true);
    await mount();
    await toMeasure();
    expect(flat('body-value-row').flexDirection).toBe('column');
    await press('body-construct-armSpan');
    await type('body-value-input', '178');
    expect(textIn('body-value-echo')).toBe('= 1780 mm');
  });

  test('stacks the ratio card value and bar text at large text', async () => {
    setLargeText(true);
    await mount();
    await toMeasure();
    await addMeasurement({ construct: 'armSpan', value: '178' });
    await addMeasurement({ construct: 'stature', value: '175.5' });
    await press('a-footer-secondary');
    const card = within(screen.getByTestId('body-ratio-armSpanToStature'));
    expect(card.getByText('1.01')).toBeTruthy();
    expect(card.getByText('178.0 cm')).toBeTruthy();
    expect(card.getByText('175.5 cm')).toBeTruthy();
    expect(screen.getByTestId('body-session-pill')).toBeTruthy();
  });
});

/* ---------------- (g) flow 07 identifiers ---------------- */

describe('flow 07 path', () => {
  test('keeps every testID and text the Maestro flow uses', async () => {
    const { onClose } = await mount();
    expect(screen.getByTestId('body-overview')).toBeTruthy();
    await toMeasure();

    expect(screen.getByTestId('body-measure')).toBeTruthy();
    await press('body-construct-stature');
    expect(screen.getByTestId('body-value-input')).toBeTruthy();
    await type('body-value-input', '170');
    // Flow 07 dismisses the keyboard by tapping this label, so it must stay plain, non-pressable text.
    const label = screen.getByText('Who measured?');
    expect(label.props.onPress).toBeUndefined();
    expect(screen.queryByRole('button', { name: 'Who measured?' })).toBeNull();
    expect(screen.getAllByText('Who measured?')).toHaveLength(1);
    await press('body-by-self');
    await press('body-tool-tape');
    await press('body-measure-commit');

    const added = within(screen.getByTestId('body-added-stature:none'));
    expect(added.getByText('Standing height')).toBeTruthy();
    expect(added.getByText('170.0 cm')).toBeTruthy();

    await press('a-footer-secondary');
    expect(screen.getByTestId('body-results')).toBeTruthy();
    const result = within(screen.getByTestId('body-result-stature:none'));
    expect(result.getByText('Standing height')).toBeTruthy();
    expect(result.getByText('170.0 cm')).toBeTruthy();
    expect(screen.getByTestId('body-done')).toBeTruthy();

    await press('body-done');
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  test('keeps the Measure footer secondary action: skip, then review', async () => {
    const { onClose } = await mount();
    await toMeasure();
    expect(screen.getByText(C.measure.skip)).toBeTruthy();
    await addMeasurement({ construct: 'stature', value: '170' });
    expect(screen.getByText(C.measure.review(1))).toBeTruthy();
    await press('a-footer-secondary');
    expect(screen.getByTestId('body-results')).toBeTruthy();
    expect(onClose).not.toHaveBeenCalled();
  });
});

/* ---------------- (h) background and cover ---------------- */

describe('background and cover', () => {
  test('a background shows the cleared notice on return and nothing the person entered', async () => {
    const { appState } = await mount();
    await toMeasure();
    await addMeasurement({ construct: 'stature', value: '170' });
    expect(screen.getByTestId('body-added-stature:none')).toBeTruthy();

    await appState('background');
    // While covered, only the cover renders: no page, no measurement, no title.
    expect(screen.getByTestId('body-covered')).toBeTruthy();
    expect(screen.queryByTestId('body-measure')).toBeNull();
    expect(screen.queryByTestId('body-title')).toBeNull();
    expect(screen.queryByTestId('body-added-stature:none')).toBeNull();
    expect(screen.queryByText('170.0 cm')).toBeNull();
    expect(screen.queryByTestId('body-session-pill')).toBeNull();

    await appState('active');
    expect(screen.queryByTestId('body-covered')).toBeNull();
    expect(screen.getByTestId('body-overview')).toBeTruthy();
    expect(screen.getByTestId('body-cleared')).toBeTruthy();
    expect(screen.getByText(C.cleared)).toBeTruthy();
    expect(screen.queryByTestId('body-added-stature:none')).toBeNull();
    expect(screen.queryByText('170.0 cm')).toBeNull();
  });

  test('inactive covers the screen without clearing what was entered', async () => {
    const { appState } = await mount();
    await toMeasure();
    await addMeasurement({ construct: 'stature', value: '170' });
    await appState('inactive');
    expect(screen.getByTestId('body-covered')).toBeTruthy();
    expect(screen.queryByTestId('body-measure')).toBeNull();
    await appState('active');
    expect(screen.queryByTestId('body-covered')).toBeNull();
    expect(screen.getByTestId('body-added-stature:none')).toBeTruthy();
    expect(screen.queryByTestId('body-cleared')).toBeNull();
  });

  test('the cover has no step eyebrow or pill', async () => {
    const { appState } = await mount();
    await toMeasure();
    await appState('inactive');
    expect(screen.queryByText(C.step(3))).toBeNull();
    expect(screen.getByText(C.covered)).toBeTruthy();
  });
});

/* ---------------- steps, progress and announcements ---------------- */

describe('step frame', () => {
  test('numbers purpose, protocol, measure and results, and leaves the other pages unnumbered', async () => {
    await mount();
    expect(screen.queryByText(/^Step \d of 4$/)).toBeNull();
    await press('body-continue');
    expect(screen.getByText(C.step(1))).toBeTruthy();
    await press('body-session-only');
    await press('body-purpose-continue');
    expect(screen.getByText(C.step(2))).toBeTruthy();
    await press('body-protocol-enter');
    expect(screen.getByText(C.step(3))).toBeTruthy();
    await addMeasurement({ construct: 'stature', value: '170' });
    await press('a-footer-secondary');
    expect(screen.getByText(C.step(4))).toBeTruthy();
    expect(screen.getByText(C.results.eyebrow)).toBeTruthy();
  });

  test('keeps the page title ids', async () => {
    await mount();
    expect(screen.getByTestId('body-title')).toBeTruthy();
    await toMeasure();
    expect(textIn('body-title')).toBe(C.measure.title);
  });
});

describe('ratio progress and announcements', () => {
  test('shows how many ratios are ready once one is computed', async () => {
    await mount();
    await toMeasure();
    await addMeasurement({ construct: 'armSpan', value: '178' });
    expect(screen.queryByTestId('body-ratio-progress')).toBeNull();
    await addMeasurement({ construct: 'stature', value: '175.5' });
    expect(textIn('body-ratio-progress')).toBe(C.measure.ratioProgress(1));
  });

  test('announces an added and then an updated measurement, and nothing for edits or removals', async () => {
    const { announce } = await mount();
    await toMeasure();
    announce.mockClear();

    await type('body-value-input', '170');
    expect(announce).not.toHaveBeenCalled();

    await addMeasurement({ construct: 'stature', value: '170' });
    expect(announce).toHaveBeenCalledTimes(1);
    expect(announce).toHaveBeenLastCalledWith('Added Standing height, 170.0 cm.');

    await press('body-added-stature:none');
    expect(announce).toHaveBeenCalledTimes(1);
    await type('body-value-input', '171');
    await press('body-measure-commit');
    expect(announce).toHaveBeenCalledTimes(2);
    expect(announce).toHaveBeenLastCalledWith('Updated Standing height, 171.0 cm.');

    await press('body-added-stature:none');
    await press('body-remove');
    expect(announce).toHaveBeenCalledTimes(2);
  });
});

/* ---------------- gallery frames ---------------- */

describe('gallery frames', () => {
  const frame = async (id: (typeof BODY_GALLERY_FRAMES)[number], advanced = true) => {
    await render(<MotionProvider reduceMotion={false}><BodyGalleryFrame frame={id} advanced={advanced} /></MotionProvider>);
  };

  test('body-measure-errors shows rejected answers, the pointer and the session pill', async () => {
    await frame('body-measure-errors');
    expect(screen.getByTestId('body-measure')).toBeTruthy();
    expect(textIn('body-side-error')).toBe(DRAFT_ERROR_COPY.side_missing);
    expect(textIn('body-value-error')).toBe(DRAFT_ERROR_COPY.value_not_number);
    expect(textIn('body-by-error')).toBe(DRAFT_ERROR_COPY.measured_by_missing);
    expect(screen.getByText(C.measure.fixAbove(3))).toBeTruthy();
    expect(screen.getByTestId('body-session-pill')).toBeTruthy();
    expect(screen.queryByTestId('body-value-echo')).toBeNull();
  });

  test('body-results shows the ratio card and a gap card with synthetic values', async () => {
    await frame('body-results');
    expect(screen.getByTestId('body-results')).toBeTruthy();
    expect(within(screen.getByTestId('body-ratio-armSpanToStature')).getByText('1.01')).toBeTruthy();
    expect(screen.getByTestId('body-ratio-forearmToUpperArm-left')).toBeTruthy();
    expect(screen.getByTestId('body-ratio-add-upperArm-left')).toBeTruthy();
    expect(screen.getByTestId('body-session-pill')).toBeTruthy();
  });

  test('both frames render at large text', async () => {
    setLargeText(true);
    for (const id of BODY_GALLERY_FRAMES) {
      await frame(id);
      expect(screen.getByTestId('body-session-pill')).toBeTruthy();
      await cleanup();
    }
  });
});

/* ---------------- gallery page (the shared preview controls around the frames) ---------------- */

describe('the body-assessment gallery page', () => {
  const os = Platform.OS;
  const setOs = (value: string) => Object.defineProperty(Platform, 'OS', { value, configurable: true });
  const originalWindow = Dimensions.get('window');
  const originalScreen = Dimensions.get('screen');
  const originalBrowser = (globalThis as { window?: unknown }).window;
  /** A window wide enough for the controls to sit beside the device. */
  const wideWindow = () => {
    const window = { width: 1280, height: 1000, scale: 2, fontScale: 1 };
    Dimensions.set({ window, screen: window });
  };
  afterEach(async () => {
    // Unmount first: resizing the window under a mounted page is a state update outside act.
    await cleanup();
    setOs(os);
    Dimensions.set({ window: originalWindow, screen: originalScreen });
    Object.defineProperty(globalThis, 'window', { value: originalBrowser, configurable: true, writable: true });
  });

  const chip = (control: string, value: string) => `body-assessment-gallery-${control}-${value}`;
  const checked = (id: string) => (screen.getByTestId(id).props.accessibilityState as { checked?: boolean }).checked;
  const caption = () => textIn('body-assessment-gallery-caption');
  const column = () => StyleSheet.flatten(screen.getByTestId('body-assessment-gallery-device-column').props.style) as Record<string, unknown>;
  const page = async () => { await render(<BodyGalleryPage />); };

  test('opens on the rejected-answers Measure frame inside the iPhone 17 column, with its caption, every control and the limits', async () => {
    wideWindow();
    await page();
    expect(within(screen.getByTestId('body-assessment-gallery-device-column')).getByTestId('body-measure')).toBeTruthy();
    expect(column()).toMatchObject({ width: 402, height: 874 });
    expect(caption()).toBe('Measure with errors · Basic · Standard · System motion · iPhone 17');
    expect(screen.queryByTestId('body-assessment-gallery-caption-scale')).toBeNull();
    expect(screen.getByTestId('body-assessment-gallery-limits')).toBeTruthy();
    const controls = within(screen.getByTestId('body-assessment-gallery-controls'));
    for (const control of ['frame', 'detail', 'text', 'motion', 'device']) {
      expect(controls.getAllByTestId(new RegExp(`^body-assessment-gallery-${control}-`)).length).toBeGreaterThan(0);
    }
    expect(controls.getAllByTestId(/^body-assessment-gallery-frame-/)).toHaveLength(BODY_GALLERY_FRAMES.length);
    expect(textIn('body-side-error')).toBe(DRAFT_ERROR_COPY.side_missing);
    expect(globalThis.fetch).not.toHaveBeenCalled();
  });

  test('the Frame chips switch between the two real pages, and the Device chips resize the column', async () => {
    wideWindow();
    await page();
    await press(chip('frame', 'body-results'));
    expect(screen.queryByTestId('body-measure')).toBeNull();
    expect(within(screen.getByTestId('body-assessment-gallery-device-column')).getByTestId('body-results')).toBeTruthy();
    expect(caption()).toBe('Results · Basic · Standard · System motion · iPhone 17');
    await press(chip('device', '17-pro-max'));
    expect(column()).toMatchObject({ width: 440, height: 956 });
    expect(caption()).toBe('Results · Basic · Standard · System motion · iPhone 17 Pro Max');
    expect(checked(chip('device', '17-pro-max'))).toBe(true);
    await press(chip('frame', 'body-measure-errors'));
    expect(screen.getByTestId('body-measure')).toBeTruthy();
  });

  test('the Detail chips show the Advanced lines on Results and take them away again', async () => {
    wideWindow();
    await page();
    await press(chip('frame', 'body-results'));
    expect(screen.queryAllByText(/Reported, not verified/)).toHaveLength(0);
    expect(screen.getAllByText(/^Measured by: /).length).toBeGreaterThan(0);
    await press(chip('detail', 'advanced'));
    expect(caption()).toBe('Results · Advanced · Standard · System motion · iPhone 17');
    expect(screen.getAllByText(/Reported, not verified/).length).toBeGreaterThan(0);
    expect(screen.queryAllByText(/^Measured by: /)).toHaveLength(0);
    await press(chip('detail', 'basic'));
    expect(screen.queryAllByText(/Reported, not verified/)).toHaveLength(0);
  });

  test('the Text size and Motion chips update the caption and the note about emulation', async () => {
    wideWindow();
    await page();
    await press(chip('text', 'large'));
    await press(chip('motion', 'reduced'));
    expect(caption()).toBe('Measure with errors · Basic · Large ×2.35 · Reduced · iPhone 17');
    expect(textIn('body-assessment-gallery-caption-scale')).toBe('Text size is emulated on web. Text fields and sheets don’t scale; check them on a device.');
    expect(checked(chip('text', 'large'))).toBe(true);
    expect(checked(chip('motion', 'reduced'))).toBe(true);
    await press(chip('text', 'standard'));
    expect(screen.queryByTestId('body-assessment-gallery-caption-scale')).toBeNull();
  });

  test('a narrow window fills the width minus the gutters and keeps the Device chips visible but disabled, with the reason', async () => {
    const window = { width: 375, height: 800, scale: 2, fontScale: 1 };
    Dimensions.set({ window, screen: window });
    await page();
    expect(column().width).toBe(375 - 32);
    const reason = 'This window is narrower than the device; the preview fills the width.';
    for (const device of ['17', '17-pro-max']) {
      expect((screen.getByTestId(chip('device', device)).props.accessibilityState as { disabled?: boolean }).disabled).toBe(true);
      expect(screen.getByTestId(chip('device', device)).props.accessibilityHint).toBe(reason);
    }
    expect(textIn('body-assessment-gallery-device-description')).toBe(reason);
    await press(chip('device', '17-pro-max'));
    expect(caption()).toBe('Measure with errors · Basic · Standard · System motion · iPhone 17');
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

    test('reads every choice on mount', async () => {
      wideWindow();
      web('?gallery=1&page=body-assessment&frame=body-results&detail=advanced&text=ax2&motion=full&device=17-pro-max');
      await page();
      expect(caption()).toBe('Results · Advanced · AX2 ×1.94 · Full · iPhone 17 Pro Max');
      for (const [control, value] of [['frame', 'body-results'], ['detail', 'advanced'], ['text', 'ax2'], ['motion', 'full'], ['device', '17-pro-max']]) {
        expect(checked(chip(control, value))).toBe(true);
      }
      expect(screen.getByTestId('body-results')).toBeTruthy();
    });

    test('each change rewrites the address with gallery=1&page first, keeps unrelated parameters and drops defaults', async () => {
      const replaceState = web('?gallery=1&page=body-assessment&capture=3');
      await page();
      await press(chip('frame', 'body-results'));
      expect(replaceState).toHaveBeenLastCalledWith(null, '', '/?gallery=1&page=body-assessment&capture=3&frame=body-results');
      await press(chip('detail', 'advanced'));
      expect(String(replaceState.mock.calls.at(-1)![2])).toBe('/?gallery=1&page=body-assessment&capture=3&frame=body-results&detail=advanced');
      await press(chip('frame', 'body-measure-errors'));
      await press(chip('detail', 'basic'));
      expect(String(replaceState.mock.calls.at(-1)![2])).toBe('/?gallery=1&page=body-assessment&capture=3');
    });

    test('garbage values fall back to the defaults, and chrome=0 leaves only the full-window column', async () => {
      wideWindow();
      web('?gallery=1&page=body-assessment&frame=nowhere&detail=expert&text=huge&motion=&device=iphone-99');
      await page();
      expect(caption()).toBe('Measure with errors · Basic · Standard · System motion · iPhone 17');
      await cleanup();
      web('?gallery=1&page=body-assessment&chrome=0&frame=body-results');
      await page();
      expect(screen.getByTestId('body-assessment-gallery')).toBeTruthy();
      expect(screen.queryByTestId('body-assessment-gallery-controls')).toBeNull();
      expect(screen.queryByTestId('body-assessment-gallery-caption')).toBeNull();
      expect(screen.getByTestId('body-results')).toBeTruthy();
      expect(column()).toMatchObject({ width: 1280, height: 1000 });
    });
  });
});
