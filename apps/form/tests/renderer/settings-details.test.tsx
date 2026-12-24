import React from 'react';
import { afterEach, beforeEach, expect, jest, test } from '@jest/globals';
import { AccessibilityInfo } from 'react-native';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react-native';
import type { Account } from '../../src/api/domain';
import { FormResources } from '../../src/api/resources';
import { FormTransport } from '../../src/api/transport';
import { FormRuntime } from '../../src/FormRuntime';
import { SettingsSlot } from '../../src/settings';

// The real shell, resources and Settings run against an in-memory account that checks revisions like the server.
const origin = 'https://form.renderer.invalid';
const json = (value: unknown, status = 200) => new Response(JSON.stringify(value), { status });
const failure = (status: number, code: string, message = 'Synthetic failure') => json({ error: { code, message } }, status);
type Write = { path: string; body: Record<string, unknown> };
type Reply = 'refuse' | 'lose-request' | 'lose-reply';

beforeEach(() => { jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(false); });
afterEach(async () => { await cleanup(); });

async function openSettings() {
  const account: Account = {
    accountId: 'synthetic', appAccountToken: 'synthetic-token',
    onboarding: { revision: 1, step: 'review', answers: {}, preferences: {}, status: 'completed', completedAt: null },
    profile: { revision: 4, name: 'Rowan', age: 40, heightCm: null, weightKg: null, trainingBackground: 'new',
      trainingContext: 'Rowing', injuryHistory: '', goals: ['stronger'] },
    preferences: { revision: 7, appMode: 'basic', mascot: 'none', animationStyle: 'short', loadUnit: 'kg', heightUnit: 'cm',
      coachVoice: 'direct', communication: 'concise', trainingDaysPerWeek: 3, sessionMinutes: 35,
      equipment: ['dumbbells'], remindersEnabled: false },
  };
  const writes: Write[] = [];
  const replies: Reply[] = [];
  const holds: Promise<void>[] = [];
  const api = new FormTransport(origin, {
    async load() { return JSON.stringify({ version: 1, baseURL: origin, token: 'synthetic' }); }, async save() {}, async clear() {},
  }, async (url, init) => {
    const path = new URL(String(url)).pathname;
    if (init?.method === 'PATCH' && (path === '/v1/me/profile' || path === '/v1/me/preferences')) {
      const body = JSON.parse(String(init.body)) as Write['body'];
      writes.push({ path, body });
      const reply = replies.shift();
      await holds.shift();
      if (reply === 'refuse') return failure(422, 'invalid_request', 'That answer was refused.');
      if (reply === 'lose-request') return failure(503, 'unavailable');
      const key = path === '/v1/me/profile' ? 'profile' : 'preferences';
      const { expectedRevision, ...changes } = body;
      if (expectedRevision !== account[key].revision) return failure(409, 'stale_revision');
      Object.assign(account, { [key]: { ...account[key], ...changes, revision: account[key].revision + 1 } });
      return reply === 'lose-reply' ? failure(503, 'unavailable') : json(account[key]);
    }
    switch (path) {
      case '/api/auth/get-session': return json({ session: { id: 'synthetic-session', token: 'synthetic', userId: account.accountId,
        expiresAt: new Date(Date.now() + 3_600_000).toISOString() }, user: { id: account.accountId } });
      case '/v1/capabilities': return json({ authentication: {
        emailPassword: { status: 'configured', registration: 'closed', passwordRecovery: 'unconfigured' },
        apple: { status: 'unconfigured' }, google: { status: 'unconfigured' }, phone: { status: 'unconfigured' },
        session: { transport: 'bearer', expiresInSeconds: 3600 } } });
      case '/v1/me': return json(account);
      case '/v1/me/settings': return json({ accountId: account.accountId, identity: { displayName: account.profile.name,
        email: 'rowan@example.invalid', signInMethods: ['emailPassword'], displayNameSource: 'formProfile', phoneNumber: null,
        emailVerified: true }, capabilities: {}, policies: {} });
      case '/v1/entitlements': return json({ accountId: account.accountId, grants: [], active: [], purchases: { status: 'unconfigured' } });
      case '/v1/plans': case '/v1/exercises': return json({ items: [] });
      default: throw new Error(`Unexpected synthetic request: ${path}`);
    }
  });
  await render(<FormRuntime resources={new FormResources(api)} renderSettings={ctx => <SettingsSlot {...ctx} />} />);
  await screen.findByTestId('screen-today');
  await fireEvent.press(screen.getByTestId('a-account-entry'));
  return { account, writes, replies, holds };
}

const press = async (id: string) => { await fireEvent.press(screen.getByTestId(id)); };
const add = async (label: string) => { await fireEvent.press(screen.getByLabelText(`Increase ${label}`)); };
const shows = (row: string, value: string) => expect(screen.getByTestId(row)).toHaveTextContent(value, { exact: false });
const closed = (detail: string) => expect(screen.queryByTestId(`a-${detail}-sheet`)).toBeNull();

const PROFILE = '/v1/me/profile', PREFERENCES = '/v1/me/preferences';
const cases: { detail: string; edit: () => Promise<void>; path: string; body: Write['body']; value: string }[] = [
  { detail: 'name', path: PROFILE, body: { name: 'Robin', expectedRevision: 4 }, value: 'Robin',
    edit: async () => { await fireEvent.changeText(screen.getByTestId('a-name-field-input'), '  Robin '); } },
  { detail: 'age', path: PROFILE, body: { age: 41, expectedRevision: 4 }, value: '41', edit: () => add('Age, years') },
  { detail: 'experience', path: PROFILE, value: 'Regular, most weeks',
    body: { trainingBackground: 'regular', trainingContext: 'Rowing and climbing', expectedRevision: 4 },
    edit: async () => { await press('a-exp-regular'); await fireEvent.changeText(screen.getByTestId('a-exp-notes-input'), 'Rowing and climbing'); } },
  { detail: 'goals', path: PROFILE, body: { goals: ['stronger', 'build-muscle'], expectedRevision: 4 }, value: 'Get stronger, Build muscle',
    edit: () => press('a-goal-4') },
  { detail: 'schedule', path: PREFERENCES, body: { trainingDaysPerWeek: 4, sessionMinutes: 60, expectedRevision: 7 }, value: '4 days · 60 min',
    edit: async () => { await press('a-days-4'); await press('a-minutes-60'); } },
  { detail: 'equipment', path: PREFERENCES, body: { equipment: ['dumbbells', 'bands'], expectedRevision: 7 }, value: 'Dumbbells, Bands',
    edit: () => press('a-equipment-bands') },
];

test.each(cases)('$detail saves only its own field and Settings shows the new value', async ({ detail, edit, path, body, value }) => {
  const f = await openSettings();
  await press(`a-row-${detail}`);
  expect(screen.queryByTestId('screen-account')).toBeNull();
  await edit();
  expect(f.writes).toEqual([]);
  await press(`a-${detail}-save`);
  expect(f.writes).toEqual([{ path, body }]);
  closed(detail);
  shows(`a-row-${detail}`, value);
});

test.each(cases)('closing $detail saves nothing and forgets the edit', async ({ detail, edit }) => {
  const f = await openSettings();
  const before = JSON.stringify(f.account);
  await press(`a-row-${detail}`);
  await edit();
  await press(`a-${detail}-close`);
  closed(detail);
  await press(`a-row-${detail}`);
  await press(`a-${detail}-save`); // Nothing differs from the saved answer, so nothing is sent.
  closed(detail);
  expect(f.writes).toEqual([]);
  expect(JSON.stringify(f.account)).toBe(before);
});

test('the saved name also replaces the name in the Settings heading', async () => {
  await openSettings();
  await press('a-row-name');
  await fireEvent.changeText(screen.getByTestId('a-name-field-input'), 'Robin');
  await press('a-name-save');
  expect(screen.getByText('Robin · rowan@example.invalid')).toBeTruthy();
});

test('age can be withdrawn, and an empty name or no goals cannot be saved', async () => {
  const f = await openSettings();
  await press('a-row-age'); await press('a-age-clear'); await press('a-age-save');
  expect(f.writes).toEqual([{ path: PROFILE, body: { age: null, expectedRevision: 4 } }]);
  shows('a-row-age', 'Not shared');
  await press('a-row-name');
  await fireEvent.changeText(screen.getByTestId('a-name-field-input'), '   ');
  expect(screen.getByTestId('a-name-save')).toBeDisabled();
  await press('a-name-close');
  await press('a-row-goals'); await press('a-goal-1');
  expect(screen.getByTestId('a-goals-save')).toBeDisabled();
  expect(f.writes).toHaveLength(1);
});

test('an edit made against an older answer loads the latest, keeps the edit and saves on confirmation', async () => {
  const f = await openSettings();
  await press('a-row-schedule');
  await press('a-days-5');
  f.account.preferences = { ...f.account.preferences, sessionMinutes: 45, revision: 8 }; // another device
  await press('a-schedule-save');
  expect(screen.getByText('This changed on another device. We’ve loaded the latest, so check it and save again.')).toBeTruthy();
  expect(screen.getByTestId('a-days-5')).toBeChecked();
  expect(screen.getByTestId('a-minutes-45')).toBeChecked();
  await press('a-schedule-save');
  expect(f.writes.map(write => write.body)).toEqual([
    { trainingDaysPerWeek: 5, expectedRevision: 7 }, { trainingDaysPerWeek: 5, expectedRevision: 8 }]);
  closed('schedule');
  shows('a-row-schedule', '5 days · 45 min');
});

test.each(['lose-request', 'lose-reply'] as const)('an unconfirmed save (%s) is retried unchanged and settles once', async (reply) => {
  const f = await openSettings();
  f.replies.push(reply);
  await press('a-row-age'); await add('Age, years'); await press('a-age-save');
  expect(screen.getByTestId('a-age-sheet')).toBeTruthy();
  expect(screen.getByText(/could not be confirmed/)).toBeTruthy();
  await fireEvent.press(screen.getByRole('button', { name: 'Try again' }));
  expect(f.writes.map(write => write.body)).toEqual([{ age: 41, expectedRevision: 4 }, { age: 41, expectedRevision: 4 }]);
  closed('age');
  shows('a-row-age', '41');
  expect(f.account.profile).toMatchObject({ age: 41, revision: 5 });
});

test('closing an unconfirmed save shows what the account really holds', async () => {
  const f = await openSettings();
  f.replies.push('lose-reply');
  await press('a-row-age'); await add('Age, years'); await press('a-age-save');
  shows('a-row-age', '40');
  await press('a-age-close');
  closed('age');
  shows('a-row-age', '41');
  expect(f.writes).toHaveLength(1);
});

test('a refused save explains itself, keeps the edit and leaves the saved answer alone', async () => {
  const f = await openSettings();
  f.replies.push('refuse');
  await press('a-row-equipment'); await press('a-equipment-barbell'); await press('a-equipment-save');
  expect(screen.getByText('That answer was refused.')).toBeTruthy();
  expect(screen.getByTestId('a-equipment-barbell')).toBeChecked();
  shows('a-row-equipment', 'Dumbbells');
  expect(f.account.preferences.equipment).toEqual(['dumbbells']);
  await press('a-equipment-save');
  closed('equipment');
  shows('a-row-equipment', 'Dumbbells, Barbell');
});

test('an answer changed while its save is in flight stays open for another save', async () => {
  const f = await openSettings();
  let release!: () => void;
  f.holds.push(new Promise(resolve => { release = resolve; }));
  await press('a-row-age'); await add('Age, years'); await press('a-age-save');
  await add('Age, years');
  await act(async () => { release(); });
  expect(screen.getByTestId('a-age-sheet')).toBeTruthy();
  await press('a-age-save');
  expect(f.writes.map(write => write.body)).toEqual([{ age: 41, expectedRevision: 4 }, { age: 42, expectedRevision: 5 }]);
  closed('age');
  shows('a-row-age', '42');
});

test('Body details, Work around and Coach style open and save on Settings, not on another page', async () => {
  const f = await openSettings();
  const stillOnSettings = () => {
    expect(screen.queryByTestId('screen-account')).toBeNull();
    expect(screen.getByTestId('screen-settings')).toBeTruthy();
  };
  await press('a-row-body');
  stillOnSettings();
  await add('Height, cm'); await add('Weight, kg');
  await press('a-edit-body-save');
  expect(screen.queryByTestId('a-edit-body-sheet')).toBeNull();
  shows('a-row-body', '170 cm');

  await press('a-row-injury');
  stillOnSettings();
  await fireEvent.press(screen.getByText('Knee'));
  await fireEvent.press(screen.getByText('Save changes'));
  expect(screen.queryByTestId('a-injury-close')).toBeNull();
  shows('a-row-injury', 'Knee');

  await press('a-row-coach');
  stillOnSettings();
  await fireEvent.press(screen.getByText('Explain the why'));
  await fireEvent.press(screen.getByText('Save changes'));
  expect(screen.queryByTestId('a-coach-close')).toBeNull();
  shows('a-row-coach', 'Explain the why');
  expect(f.writes.map(write => write.path)).toEqual([PROFILE, PROFILE, PREFERENCES]);
});

test('Back on Form access names Settings, the page it returns to', async () => {
  await openSettings();
  await press('a-row-access');
  expect(screen.getByTestId('screen-access')).toBeTruthy();
  await fireEvent.press(screen.getByLabelText('Back to Settings'));
  expect(screen.getByTestId('screen-settings')).toBeTruthy();
});
