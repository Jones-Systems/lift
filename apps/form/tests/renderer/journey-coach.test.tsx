import React from 'react';
import { expect, jest, test } from '@jest/globals';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { FormApi } from '../../src/api/client';
import type { CitedStatement } from '../../src/api/groundedAnswer';
import { FormResources } from '../../src/api/resources';
import type { HomeSlotContext } from '../../src/features/contract';
import { Coach } from '../../src/journeys/coach';
import { Results } from '../../src/journeys/coach/Research';
import { coach } from '../../src/journeys/coach/tokens';
import type { Journey } from '../../src/journeys/model';
import type { Direction, JourneyPort } from '../../src/journeys/port';
import { initialPrefs, initialSetup, routineFor } from '../../src/journeys/sample/routine';

jest.mock('expo-crypto', () => ({
  ...jest.requireActual<typeof import('expo-crypto')>('expo-crypto'),
  randomUUID: () => require('node:crypto').randomUUID(),
}));

function journey(variant: Direction, patch: Partial<JourneyPort> = {}): Journey {
  const plan = routineFor(initialSetup);
  const noop = () => {};
  return {
    variant, quiet: true, large: false, run: null, tab: 'coach', route: { page: 'coach' },
    week: { days: [], completed: 2, target: 3, minutes: 40, label: 'Dec 7–13' },
    setup: initialSetup, preview: plan, setSetup: noop, acceptSetup: noop, begin: noop,
    go: jest.fn<Journey['go']>(), select: jest.fn<Journey['select']>(), back: noop, home: noop, leave: noop, notify: noop,
    data: {
      variant, name: '', prefs: initialPrefs, updatePrefs: noop, catalog: plan.moves,
      primary: {}, pin: noop, plans: [plan], plan, selectPlan: noop, history: [], historyLoading: false,
      active: null, paused: null, receipt: null, busy: false, locked: false, clearReceipt: noop,
      start: noop, resume: noop, leave: noop, save: noop, remove: noop, finish: noop, ...patch,
    },
  };
}

function account() {
  const resources = new FormResources(new FormApi());
  const request = jest.spyOn(resources.api, 'request').mockRejectedValue(new Error('synthetic private error'));
  const ctx: HomeSlotContext = {
    sessionGeneration: 'first', isCurrentSession: () => true, resources,
    account: {
      accountId: 'synthetic-account', appAccountToken: 'synthetic-only',
      profile: { revision: 3, name: 'Private name', age: null, heightCm: null, weightKg: null,
        trainingBackground: null, injuryHistory: '', goals: [] },
      preferences: { revision: 7, appMode: 'basic', mascot: 'none', animationStyle: 'short', loadUnit: 'kg',
        heightUnit: 'cm', coachVoice: 'calm', communication: 'concise', trainingDaysPerWeek: 3, sessionMinutes: 30,
        equipment: [], remindersEnabled: false },
      onboarding: { revision: 1, step: 'review', status: 'completed', answers: {}, preferences: {}, completedAt: null },
    },
    appMode: 'basic', exercises: [], entitlements: null, plans: [], storedPlans: [], activePlan: null,
    savedFirstPlanDestination: () => null, openAccount() {}, openPlans() {}, openPlan() {}, openCues() {},
    openSettings() {}, async reload() {},
  };
  return { ctx, request };
}

const button = (name: string) => screen.getByRole('button', { name });
const press = (name: string) => fireEvent.press(button(name));
const enter = (value: string) => fireEvent.changeText(screen.getByLabelText('Search terms'), value);

test('sample answers use the selected movement and only navigate, even if a context is supplied', async () => {
  const { ctx, request } = account();
  const changeToday = jest.fn();
  const j = journey('harbor', {
    sample: { setup: initialSetup, firstVisit: false, configure: jest.fn(), changeToday, reset: jest.fn() },
    primary: { 'goblet-squat': 'Keep your heels on the floor.' },
  });
  await render(<Coach j={j} ctx={ctx} />);
  expect(screen.getByText(/Keep your heels on the floor/)).toBeTruthy();
  expect(screen.getByText(j.preview.moves[0].constraints[0])).toBeTruthy();
  expect(screen.queryByLabelText('Search terms')).toBeNull();
  await press('Next movement');
  await press('How much rest is planned?');
  expect(screen.getByText(/One-arm row has 60 seconds/)).toBeTruthy();
  await press('Open movement guide');
  expect(j.go).toHaveBeenCalledWith('guide', { guide: j.preview.moves[1] });
  await press('Review a 5-minute workout');
  await press('Movement library');
  await press('Training research');
  await press('Settings');
  await press('How’s my week going?');
  expect(screen.getByText(/2 days marked complete/)).toBeTruthy();
  await press('View progress');
  for (const route of ['shorten', 'library', 'evidence', 'settings']) expect(j.go).toHaveBeenCalledWith(route);
  expect(j.select).toHaveBeenCalledWith('progress');
  expect(changeToday).not.toHaveBeenCalled();
  expect(request).not.toHaveBeenCalled();
  expect(globalThis.fetch).not.toHaveBeenCalled();
});

test('paused practice follows occurrence keys, preserves constraints and never invents reps or a suppressed cue', async () => {
  const first = { ...routineFor(initialSetup).moves[0], sets: 1 };
  const second = { ...first, kind: 'source-practice' as const, key: 'other', reps: null, restSeconds: 0, kg: null };
  const j = journey('tempo', { primary: { [first.id]: '' }, paused: {
    id: 'paused', startedAt: '2026-12-12T10:00:00Z', completedAt: null,
    routine: { id: 'practice', name: 'Practice session', moves: [first, second], minutes: 10 },
    sets: [{ id: 'saved', key: first.key, number: 1, reps: 5, kg: 10 }],
  } });
  const previous = { ...j.data.paused!, id: 'earlier', completedAt: '2026-12-12T10:15:00Z' };
  j.data.history = [previous];
  j.large = true;
  await render(<Coach j={j} />);
  expect(screen.getByText('1 set · Practice')).toBeTruthy();
  expect(screen.queryByText(first.cues[0])).toBeNull();
  expect(screen.getByText(first.constraints[0])).toBeTruthy();
  await press('How much rest is planned?');
  expect(screen.getByText('0 sets logged for this movement.')).toBeTruthy();
  await press('What did I log last time?');
  expect(screen.getByText('1 confirmed set in Practice session.')).toBeTruthy();
  await press('View workout');
  expect(j.go).toHaveBeenCalledWith('detail', { session: previous });
  expect(screen.queryByRole('button', { name: 'Review a 5-minute workout' })).toBeNull();
});

test('only an explicit send submits the exact reviewed words, once, and errors preserve the draft without diagnostics', async () => {
  const { ctx, request } = account();
  let fail!: () => void;
  request.mockReturnValueOnce(new Promise((_, reject) => { fail = () => reject(new Error('synthetic private error')); }));
  await render(<Coach j={journey('tempo')} ctx={ctx} />);
  await enter('strength');
  await fireEvent.changeText(screen.getByLabelText('Context (optional)'), 'Just comparing');
  await press('Review request');
  await press('Edit search');
  await enter('  balance  ');
  await press('Review request');
  expect(screen.getByText('Just comparing')).toBeTruthy();
  expect(request).not.toHaveBeenCalled();
  await press('Send request');
  expect(button('Send request').props.accessibilityState.disabled).toBe(true);
  await press('Send request');
  expect(request.mock.calls).toEqual([['/v1/grounded-answers', 'POST', {
    retrieval: { query: '  balance  ' },
    context: { revision: expect.any(String), supersedesRevision: null,
      facts: [{ id: 'note', text: 'Just comparing', origin: 'user_provided' }] },
  }]]);
  await act(async () => { fail(); });
  expect(screen.getByText(/couldn’t verify/)).toBeTruthy();
  expect(screen.queryByText(/synthetic private error|Private name/)).toBeNull();
  expect(screen.getByLabelText('Search terms').props.value).toBe('  balance  ');
});

test('changed documents invalidate review and a new sign-in never inherits a pending answer or draft', async () => {
  const { ctx, request } = account();
  let resolve!: () => void;
  request.mockReturnValueOnce(new Promise(done => { resolve = () => done({ invalid: true }); }));
  const j = journey('harbor');
  const view = await render(<Coach j={j} ctx={ctx} />);
  await enter('walking');
  await press('Review request');
  const changed = { ...ctx, account: { ...ctx.account, preferences: { ...ctx.account.preferences, revision: 8 } } };
  await view.rerender(<Coach j={j} ctx={changed} />);
  expect(screen.queryByRole('button', { name: 'Send request' })).toBeNull();
  expect(request).not.toHaveBeenCalled();
  await press('Review request');
  await press('Send request');
  expect(request).toHaveBeenCalledTimes(1);
  await view.rerender(<Coach j={j} ctx={{ ...changed, sessionGeneration: 'second' }} />);
  await enter('new search');
  await act(async () => { resolve(); });
  expect(screen.getByLabelText('Search terms').props.value).toBe('new search');
  expect(screen.queryByText(/couldn’t verify|walking/)).toBeNull();
});

test('citation drill-in preserves qualifications and excludes internal locations and provenance', async () => {
  const statement: CitedStatement = {
    id: 'sample', text: 'Example observation', evidenceKind: 'retained_source_observation', originalPassageVerified: false,
    citation: { source_path: 'internal-path', line: 1, source_packet_sha256: 'internal-hash',
      record: { id: 'sample', kind: 'source_observation', title: 'Example title', topic_ids: [], doi: null,
        pmid: '123', published: '2025', accessed: '2026-12-01', access_level: 'abstract', locator: 'Example section',
        url: 'https://example.invalid/observation', summary: 'Example observation', source_native_certainty: 'Uncertain',
        form_appraisal: 'Limited', applicability: 'Example group', rights_status: 'Unknown', freshness_status: 'Unknown',
        clinical_readiness: 'CL-0', provenance: 'internal-provenance', conflicts: ['other'] } },
  };
  const selectCitation = jest.fn(() => statement);
  await render(<Results t={coach.tempo} refresh={jest.fn()} selectCitation={selectCitation} answer={{
    status: 'informative', introduction: 'Test collection', evidence: { truncated: false, totalMatches: 1 },
    statements: [statement], choice: { decisionOwner: 'user', automaticAdoption: false, text: 'No change applied.' },
    conflicts: [{ observationId: 'sample', conflictingObservationId: 'other', referencedObservationIncluded: false,
      disposition: 'unresolved' }],
  }} />);
  expect(screen.getByText(/Uncertain/)).toBeTruthy();
  expect(screen.getByText(/unresolved difference/)).toBeTruthy();
  expect(screen.queryByText('Example section')).toBeNull();
  await press('View source 1');
  expect(selectCitation).toHaveBeenCalledWith(statement.id);
  expect(screen.getByText('Example section')).toBeTruthy();
  expect(screen.queryByText(/internal-/)).toBeNull();
  await press('Hide source 1');
  expect(screen.queryByText('Example section')).toBeNull();
});
