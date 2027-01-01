import 'react-native-gesture-handler/jestSetup';
import React from 'react';
import { afterEach, beforeEach, describe, expect, jest, test } from '@jest/globals';
import { AccessibilityInfo, Dimensions, StyleSheet } from 'react-native';
import { act, fireEvent, render, screen, within } from '@testing-library/react-native';
import type {
  FeatureQuery, FeatureSubmission, FeatureSubmissionInput, FeatureView,
} from '../../src/api/featureBoard';
import { ApiError } from '../../src/api/transport';
import { FoundationProvider } from '../../src/features/shared/foundation';
import { FeatureBoardController, type FeatureBoardControllerOptions } from '../../src/features/feature-board/controller';
import { FeatureBoardScreen } from '../../src/features/feature-board/FeatureBoardScreen';

// Synthetic, public-safe board: three requests with distinct statuses, no account or device data.
const A = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const B = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const C = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
const S = 'dddddddd-dddd-4ddd-8ddd-dddddddddddd';
const at = '2026-12-01T10:00:00.000Z';
const view = (id: string, over: Partial<FeatureView>): FeatureView => ({
  id, title: 'Rest timer presets', description: 'Save the rest lengths I use most so each set starts faster.', category: 'workouts',
  status: 'planned', statusReason: null, revision: 1, createdAt: at, visibility: 'published', authorLabel: 'Form member', voteCount: 4,
  supported: false, ...over,
});

type Outcome = 'ok' | 'unknown';
function makeBoard() {
  const features = new Map<string, FeatureView>([
    [A, view(A, {})],
    [B, view(B, { title: 'Plate math helper', status: 'in_progress', category: 'plans', voteCount: 9 })],
    [C, view(C, { title: 'Bigger timer digits', status: 'released', category: 'accessibility', voteCount: 21 })],
  ]);
  const calls = {
    browse: [] as FeatureQuery[],
    vote: [] as { id: string; active: boolean; expectedRevision: number; key: string }[],
    submit: [] as { input: FeatureSubmissionInput; key: string }[],
  };
  const plan = { vote: [] as Outcome[], submit: [] as Outcome[] };
  const submissions: FeatureSubmission[] = [];
  const lost = () => new ApiError(0, 'network_unavailable', 'The result could not be confirmed. Retry this same action without changing it.', true);
  const unused = () => Promise.reject(new ApiError(404, 'not_used', 'Not used by this test.'));
  const resources: FeatureBoardControllerOptions['resources'] = {
    browse: async (query = {}) => {
      calls.browse.push({ ...query });
      const list = [...features.values()].filter((feature) => !query.status || feature.status === query.status);
      return { features: list, page: 1, pageSize: 20, hasMore: false };
    },
    detail: async (id) => {
      const feature = features.get(id);
      if (!feature) throw new ApiError(404, 'board_not_found', 'This request is unavailable.');
      return { requestedId: id, canonicalId: id, combined: false, feature };
    },
    setVote: async (id, active, expectedRevision, key) => {
      calls.vote.push({ id, active, expectedRevision, key });
      if ((plan.vote.shift() ?? 'ok') === 'unknown') throw lost();
      const feature = features.get(id);
      if (!feature) throw new ApiError(404, 'board_not_found', 'This request is unavailable.');
      const next = { ...feature, supported: active, voteCount: feature.voteCount + (active === feature.supported ? 0 : active ? 1 : -1), revision: feature.revision + 1 };
      features.set(id, next);
      return { featureId: id, active, revision: next.revision };
    },
    ownSubmissions: async () => ({ submissions }),
    withdraw: unused,
    capabilities: unused,
    submit: async (input, key) => {
      calls.submit.push({ input, key });
      if ((plan.submit.shift() ?? 'ok') === 'unknown') throw lost();
      const submission: FeatureSubmission = { id: S, featureId: S, canonicalFeatureId: S, title: input.title, description: input.description,
        category: input.category, revision: 1, visibility: 'pending', createdAt: at };
      submissions.push(submission);
      return submission;
    },
    report: async () => ({ receiptId: 'receipt-1', status: 'pending' }),
    ownVotes: async () => ({ votes: [] }),
    correct: unused,
  };
  let keys = 0;
  const controller = new FeatureBoardController({ resources, sessionGeneration: 'generation-1', isCurrentSession: () => true,
    keyFactory: () => `board-key-${++keys}` });
  return { controller, calls, plan };
}

const flush = async () => { await act(async () => { await new Promise((resolve) => setImmediate(resolve)); }); };
const settle = async () => { for (let i = 0; i < 4; i++) await flush(); };
const tap = async (testID: string) => { await fireEvent.press(screen.getByTestId(testID)); await settle(); };
const label = (testID: string) => screen.getByTestId(testID).props.accessibilityLabel as string;
const shown = (testID: string) => String(screen.getByTestId(testID).props.children);
// The rolling count runs on animation frames for the shared value duration (600 ms); let it land inside act.
const finishRoll = async () => { await act(async () => { await new Promise((resolve) => setTimeout(resolve, 700)); }); };

beforeEach(() => {
  jest.spyOn(Dimensions, 'get').mockReturnValue({ width: 390, height: 844, scale: 3, fontScale: 1 });
  jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(false);
});
afterEach(() => { jest.restoreAllMocks(); });

describe.each([false, true])('Feature board (reduceMotion %s)', (reduceMotion) => {
  async function mount() {
    const board = makeBoard();
    const close = jest.fn();
    await render(
      <FoundationProvider reduceMotion={reduceMotion} scopeKey="fpl17-board">
        <FeatureBoardScreen controller={board.controller} close={close} />
      </FoundationProvider>,
    );
    await settle();
    return { ...board, close };
  }

  test('lists requests with status pills and re-browses when the filter changes', async () => {
    const { calls } = await mount();
    expect(calls.browse[0]).toEqual({ sort: 'most_supported' });
    expect(within(screen.getByTestId(`board-card-${A}-status`)).getByText('Planned')).toBeTruthy();
    expect(within(screen.getByTestId(`board-card-${B}-status`)).getByText('In progress')).toBeTruthy();
    expect(within(screen.getByTestId(`board-card-${C}-status`)).getByText('Shipped')).toBeTruthy();

    await tap('board-filter-planned');
    expect(calls.browse.at(-1)).toEqual({ status: 'planned', sort: 'most_supported' });
    expect(screen.getByTestId(`board-card-${A}`)).toBeTruthy();
    expect(screen.queryByTestId(`board-card-${B}`)).toBeNull();
    expect(screen.getByTestId('board-filter-planned').props.accessibilityState).toEqual(expect.objectContaining({ checked: true }));

    await tap('board-sort-newest');
    expect(calls.browse.at(-1)).toEqual({ status: 'planned', sort: 'newest' });
  });

  test('a filter row a little too wide tightens to fit between the gutters; one that cannot fit keeps its room and scrolls', async () => {
    await mount();
    const room = () => (StyleSheet.flatten(screen.getByTestId('board-filter-all').props.style) as { paddingHorizontal: number }).paddingHorizontal;
    const lay = async (testID: string, width: number) => {
      await act(async () => { fireEvent(screen.getByTestId(testID), 'layout', { nativeEvent: { layout: { x: 0, y: 0, width, height: 52 } } }); });
    };
    expect(room()).toBe(16);
    // Four filters measure 366 across on a 390 pt phone, 24 more than its gutters leave.
    await lay('board-filter', 390);
    await lay('board-filter-track', 366);
    expect(room()).toBe(12);
    // Measured again at the tighter room the choice holds: it settles in one step.
    await lay('board-filter-track', 334);
    expect(room()).toBe(12);
    await lay('board-filter', 375);
    expect(room()).toBe(8);
    // Nothing fits a 320 pt phone, so the row keeps its room and scrolls.
    await lay('board-filter', 320);
    expect(room()).toBe(16);
  });

  test('support toggles with a rolling count and settles on the server value', async () => {
    const { calls } = await mount();
    await tap(`board-card-${A}`);
    expect(label('board-detail-vote-count')).toBe('4');
    expect(screen.getByTestId('board-detail-vote').props.accessibilityState).toEqual(expect.objectContaining({ checked: false }));

    await tap('board-detail-vote');
    expect(calls.vote).toEqual([{ id: A, active: true, expectedRevision: 1, key: 'board-key-1' }]);
    expect(label('board-detail-vote-count')).toBe('5');
    // Reduce Motion lands on the new count at once; otherwise the digits roll there.
    if (reduceMotion) expect(shown('board-detail-vote-count')).toBe('5');
    await finishRoll();
    expect(shown('board-detail-vote-count')).toBe('5');
    expect(screen.getByText('5 supporters')).toBeTruthy();
    expect(screen.getByTestId('board-detail-vote').props.accessibilityState).toEqual(expect.objectContaining({ checked: true }));
    expect(screen.queryByTestId('board-detail-vote-unknown')).toBeNull();
  });

  test('an unconfirmed vote keeps the intent and Retry re-sends the original key and revision', async () => {
    const { calls, plan } = await mount();
    plan.vote.push('unknown');
    await tap(`board-card-${A}`);
    await tap('board-detail-vote');
    expect(screen.getByTestId('board-detail-vote-unknown')).toBeTruthy();
    // The optimistic intent stays visible while the outcome is unconfirmed, and the toggle is locked.
    expect(label('board-detail-vote-count')).toBe('5');
    expect(screen.getByTestId('board-detail-vote').props.accessibilityState).toEqual(expect.objectContaining({ disabled: true }));

    await tap('board-detail-vote-unknown-retry');
    expect(calls.vote).toHaveLength(2);
    expect(calls.vote[1]).toEqual(calls.vote[0]);
    expect(screen.queryByTestId('board-detail-vote-unknown')).toBeNull();
    expect(label('board-detail-vote-count')).toBe('5');
    await finishRoll();
    expect(shown('board-detail-vote-count')).toBe('5');
  });

  test('an unconfirmed submission locks the form and Retry sends the same request and key', async () => {
    const { calls, plan } = await mount();
    plan.submit.push('unknown');
    await tap('board-suggest');
    await fireEvent.changeText(screen.getByTestId('board-submit-title-input'), '  Superset rest presets ');
    await fireEvent.changeText(screen.getByTestId('board-submit-description'), 'Let me save one rest length for each superset pair.');
    await tap('board-submit-category-workouts');
    await tap('board-submit-consent');
    await tap('board-submit-send');

    expect(calls.submit).toHaveLength(1);
    expect(calls.submit[0].key).toBe('board-key-1');
    expect(calls.submit[0].input).toEqual({ title: 'Superset rest presets', description: 'Let me save one rest length for each superset pair.',
      category: 'workouts', policyVersion: 'form_feature_board_v1', policyAccepted: true, audienceAccepted: true, voteOnSubmit: true });
    expect(screen.getByTestId('board-submit-unknown')).toBeTruthy();
    expect(screen.queryByTestId('board-submit-send')).toBeNull();
    expect(screen.getByTestId('board-submit-description').props.editable).toBe(false);

    await tap('board-submit-unknown-retry');
    expect(calls.submit).toHaveLength(2);
    expect(calls.submit[1]).toEqual(calls.submit[0]);
    expect(screen.getByTestId('board-submit-receipt')).toBeTruthy();
    expect(screen.getByText('Only you for now')).toBeTruthy();
  });

  test('a request is checked before sending: short fields block the submission', async () => {
    const { calls } = await mount();
    await tap('board-suggest');
    await fireEvent.changeText(screen.getByTestId('board-submit-title-input'), 'Hi');
    await fireEvent.changeText(screen.getByTestId('board-submit-description'), 'Too short');
    await tap('board-submit-consent');
    await tap('board-submit-send');
    expect(calls.submit).toHaveLength(0);
    expect(screen.getByTestId('board-submit-description-error')).toBeTruthy();
  });
});
