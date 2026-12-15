import 'react-native-gesture-handler/jestSetup';
import React from 'react';
import { describe, expect, jest, test } from '@jest/globals';
import { AccessibilityInfo, AppState } from 'react-native';
import { act, fireEvent, render, screen, within } from '@testing-library/react-native';
import { FormRuntime } from '../../src/FormRuntime';
import { FormResources } from '../../src/api/resources';
import * as scheduleCodec from '../../src/api/schedule';
import { createSourceTrainingResources } from '../../src/api/sourceTrainingResources';
import { ApiError, FormTransport, type SessionStorage } from '../../src/api/transport';
import { SettingsScreen } from '../../src/settings/SettingsScreen';

// The Settings rows, driven through the real shell: every Profile and Training row opens its own editor sheet over
// Settings (never the Account screen), and each editor validates, saves through the revision-guarded writers and
// reports the server's answer the way the spec says.

// Jest cannot run the lazy `import()` the resources use for the schedule codec and source training, so the same modules
// are handed over synchronously; everything else is the production class.
class JestResources extends FormResources {
  constructor(api: FormTransport, private readonly alive?: () => boolean) {
    super(api, alive);
    Object.assign(this, { scheduleCodec: async () => scheduleCodec });
  }
  override boundTo(isCurrent: () => boolean): FormResources {
    const auth = this.api.captureAuthContext();
    return new JestResources(this.api as FormTransport, () => auth.isCurrent() && isCurrent() && (this.alive?.() ?? true));
  }
  override async sourceTraining() {
    const assertCurrent = (write = false) => {
      if (!this.alive || !this.alive()) throw new ApiError(409, 'session_changed', 'Source training requires the original bound account session.', write, write);
    };
    assertCurrent();
    return createSourceTrainingResources((path, method, body, key) => (this as unknown as { request(...args: unknown[]): Promise<never> })
      .request(path, method, body, key), assertCurrent);
  }
}

const origin = 'https://form.renderer.invalid';
const stamp = '2026-12-01T00:00:00.000Z';
const TODAY = '2026-12-09';
// `Response.json()` builds its objects in Node's realm; the strict wire decoders only accept this realm's plain objects.
const json = (value: unknown, status = 200, headers = {}) => {
  const text = JSON.stringify(value);
  const response = new Response(text, { status, headers });
  Object.defineProperty(response, 'json', { value: async () => JSON.parse(text) });
  return response;
};
const problem = (status: number, code: string) => json({ error: { code, message: `Synthetic ${code}` } }, status);

const planWire = (id: string, name: string) => ({
  id, revision: 1, archived: false, createdAt: stamp, updatedAt: stamp, name, minutes: 40,
  items: [{ id: `${id}-item`, exerciseId: 'squat', setTarget: 3, repMin: 6, repMax: 10, targetKg: 0 }],
});
const PLANS = [planWire('pa', 'Full body A'), planWire('pb', 'Full body B')];

type Wire = Record<string, any>;
type Call = { method: string; path: string; body: Wire | undefined };
type Responder = (call: Call) => Response | Promise<Response>;

function makeServer() {
  const state = {
    profile: { revision: 4, name: 'Sam', age: 40 as number | null, heightCm: null, weightKg: null, trainingBackground: 'returning', injuryHistory: '', goals: ['stronger'] } as Wire,
    preferences: { revision: 7, appMode: 'basic', mascot: 'none', animationStyle: 'short', loadUnit: 'kg', heightUnit: 'cm', coachVoice: 'direct',
      communication: 'concise', trainingDaysPerWeek: 3, sessionMinutes: 35, equipment: ['dumbbells'], remindersEnabled: false } as Wire,
    schedule: { revision: 3, template: [{ weekday: 1, planId: 'pa' }, { weekday: 3, planId: 'pb' }, { weekday: 5, planId: 'pa' }] } as Wire,
  };
  const calls: Call[] = [];
  const overrides = new Map<string, Responder>();
  const account = () => ({ accountId: 'sam', appAccountToken: 'synthetic-sam',
    onboarding: { revision: 1, step: 'review', answers: {}, preferences: {}, status: 'completed', completedAt: null },
    profile: state.profile, preferences: state.preferences });
  const week = () => ({ revision: state.schedule.revision, derived: false, zone: 'America/New_York', today: TODAY,
    template: state.schedule.template, changes: [], days: [] });
  function respond(call: Call): Response {
    const { method, path } = call;
    const body: Wire = call.body ?? {};
    const key = `${method} ${path}`;
    if (path === '/api/auth/get-session') return json({ session: { id: 's', token: 'synthetic-token', userId: 'sam', expiresAt: new Date(Date.now() + 3_600_000).toISOString() }, user: { id: 'sam' } });
    if (path === '/api/auth/sign-out') return json({ success: true });
    switch (key) {
      case 'GET /v1/capabilities': return json({ authentication: { emailPassword: { status: 'configured', registration: 'closed', passwordRecovery: 'unconfigured' },
        apple: { status: 'unconfigured' }, google: { status: 'unconfigured' }, phone: { status: 'unconfigured' }, session: { transport: 'bearer', expiresInSeconds: 3600 } } });
      case 'GET /v1/me': return json(account());
      case 'GET /v1/me/settings': return json({ accountId: 'sam', identity: { displayName: state.profile.name, email: 'sam@example.invalid',
        signInMethods: ['emailPassword'], displayNameSource: 'formProfile', phoneNumber: null, emailVerified: true }, capabilities: {}, policies: {} });
      case 'GET /v1/entitlements': return json({ accountId: 'sam', grants: [], active: [] });
      case 'GET /v1/plans': return json({ items: PLANS });
      case 'GET /v1/exercises': return json({ items: [] });
      case 'GET /v1/schedule': return json(week());
      case 'PATCH /v1/me/profile': {
        if (body.expectedRevision !== state.profile.revision) return problem(409, 'stale_revision');
        const { expectedRevision: _expected, ...changes } = body;
        state.profile = { ...state.profile, ...changes, revision: state.profile.revision + 1 };
        return json(state.profile);
      }
      case 'PATCH /v1/me/preferences': {
        if (body.expectedRevision !== state.preferences.revision) return problem(409, 'stale_revision');
        const { expectedRevision: _expected, ...changes } = body;
        state.preferences = { ...state.preferences, ...changes, revision: state.preferences.revision + 1 };
        return json(state.preferences);
      }
      case 'PUT /v1/schedule/template': {
        if (body.expectedRevision !== state.schedule.revision) return problem(409, 'stale_revision');
        state.schedule = { revision: state.schedule.revision + 1, template: body.template };
        return json({ revision: state.schedule.revision, zone: body.zone, template: body.template });
      }
      default: return problem(404, 'not_found');
    }
  }
  const handle = async (url: unknown, init?: RequestInit) => {
    const parsed = new URL(String(url));
    const call: Call = { method: String(init?.method ?? 'GET').toUpperCase(), path: parsed.pathname, body: init?.body ? JSON.parse(String(init.body)) : undefined };
    calls.push(call);
    const override = overrides.get(`${call.method} ${call.path}`);
    if (override) return override(call);
    return respond(call);
  };
  return { state, calls, overrides, handle,
    writes: (method: string, path: string) => calls.filter(call => call.method === method && call.path === path) };
}

let server: ReturnType<typeof makeServer>;

async function mountSettings(setup?: (server: ReturnType<typeof makeServer>) => void) {
  jest.spyOn(AppState, 'addEventListener').mockImplementation(() => ({ remove() {} }) as ReturnType<typeof AppState.addEventListener>);
  jest.spyOn(AccessibilityInfo, 'addEventListener').mockImplementation(() => ({ remove() {} }) as ReturnType<typeof AccessibilityInfo.addEventListener>);
  jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(true);
  server = makeServer();
  setup?.(server);
  let stored: string | null = JSON.stringify({ version: 1, baseURL: origin, token: 'synthetic-token' });
  const storage: SessionStorage = { async load() { return stored; }, async save(value) { stored = value; }, async clear() { stored = null; } };
  const api = new FormTransport(origin, storage, server.handle);
  await render(<FormRuntime resources={new JestResources(api)} renderSettings={ctx => <SettingsScreen {...ctx} />} />);
  await screen.findByTestId('screen-today');
  await fireEvent.press(screen.getByTestId('a-account-entry'));
  await screen.findByTestId('screen-settings');
  await flush();
}

const flush = async () => { await act(async () => { await new Promise(resolve => setImmediate(resolve)); }); };
const tap = async (testID: string) => { await fireEvent.press(screen.getByTestId(testID)); await flush(); };
const rowValue = (testID: string, text: string) => within(screen.getByTestId(testID)).getByText(text);
const save = async (target: string) => { await tap(`a-edit-${target}-save`); await flush(); };
const expectSheetClosed = (target: string) => expect(screen.queryByTestId(`a-edit-${target}-sheet`)).toBeNull();
const profileWrites = () => server.writes('PATCH', '/v1/me/profile');
const preferenceWrites = () => server.writes('PATCH', '/v1/me/preferences');

describe('every Profile and Training row opens its own editor', () => {
  const ROWS: { row: string; sheet: { testID?: string; title?: string }; close: string }[] = [
    { row: 'a-row-name', sheet: { testID: 'a-edit-name-sheet' }, close: 'a-edit-name-close' },
    { row: 'a-row-age', sheet: { testID: 'a-edit-age-sheet' }, close: 'a-edit-age-close' },
    { row: 'a-row-body', sheet: { title: 'Body details' }, close: 'a-body-close' },
    { row: 'a-row-experience', sheet: { testID: 'a-edit-experience-sheet' }, close: 'a-edit-experience-close' },
    { row: 'a-row-goals', sheet: { testID: 'a-edit-goals-sheet' }, close: 'a-edit-goals-close' },
    { row: 'a-row-injury', sheet: { title: 'Anything we should work around?' }, close: 'a-injury-close' },
    { row: 'a-row-schedule', sheet: { testID: 'a-edit-schedule-sheet' }, close: 'a-edit-schedule-close' },
    { row: 'a-row-equipment', sheet: { testID: 'a-edit-equipment-sheet' }, close: 'a-edit-equipment-close' },
    { row: 'a-row-coach', sheet: { title: 'How should your coach talk to you?' }, close: 'a-coach-close' },
  ];

  test.each(ROWS)('$row opens its sheet over Settings, never the Account screen, and closes back to Settings', async ({ row, sheet, close }) => {
    await mountSettings();
    await tap(row);
    if (sheet.testID) expect(screen.getByTestId(sheet.testID)).toBeTruthy();
    else expect(screen.getByTestId(close)).toBeTruthy();
    expect(screen.queryByTestId('screen-account')).toBeNull();
    expect(screen.getByTestId('screen-settings')).toBeTruthy();
    await tap(close);
    if (sheet.testID) expect(screen.queryByTestId(sheet.testID)).toBeNull();
    else expect(screen.queryByTestId(close)).toBeNull();
    expect(screen.queryByTestId('screen-account')).toBeNull();
    expect(screen.getByTestId('screen-settings')).toBeTruthy();
    expect(server.calls.filter(call => call.method !== 'GET')).toEqual([]);
  });
});

describe('Name', () => {
  test('trims and saves the name, closes, and the row shows it', async () => {
    await mountSettings();
    await tap('a-row-name');
    expect(screen.getByTestId('a-edit-name-field-input').props.value).toBe('Sam');
    await fireEvent.changeText(screen.getByTestId('a-edit-name-field-input'), '  Alex  ');
    await save('name');
    expect(profileWrites()).toHaveLength(1);
    expect(profileWrites()[0].body).toEqual({ name: 'Alex', expectedRevision: 4 });
    expectSheetClosed('name');
    rowValue('a-row-name', 'Alex');
  });

  test('an unchanged name cannot be saved', async () => {
    await mountSettings();
    await tap('a-row-name');
    expect(screen.getByTestId('a-edit-name-save').props.accessibilityState).toMatchObject({ disabled: true });
    await tap('a-edit-name-save');
    expect(profileWrites()).toHaveLength(0);
    expect(screen.getByTestId('a-edit-name-sheet')).toBeTruthy();
  });

  test('a blank name says Enter a name. and saves nothing', async () => {
    await mountSettings();
    await tap('a-row-name');
    await fireEvent.changeText(screen.getByTestId('a-edit-name-field-input'), '   ');
    await save('name');
    expect(screen.getByText('Enter a name.')).toBeTruthy();
    expect(profileWrites()).toHaveLength(0);
    expect(screen.getByTestId('a-edit-name-sheet')).toBeTruthy();
    await fireEvent.changeText(screen.getByTestId('a-edit-name-field-input'), 'Kim');
    expect(screen.queryByText('Enter a name.')).toBeNull();
  });

  test('closing without saving drops the draft', async () => {
    await mountSettings();
    await tap('a-row-name');
    await fireEvent.changeText(screen.getByTestId('a-edit-name-field-input'), 'Someone else');
    await tap('a-edit-name-close');
    await tap('a-row-name');
    expect(screen.getByTestId('a-edit-name-field-input').props.value).toBe('Sam');
  });
});

describe('Age', () => {
  test('an age under 13 is refused with the range and nothing is sent; a valid age saves', async () => {
    await mountSettings();
    await tap('a-row-age');
    await fireEvent.changeText(screen.getByTestId('a-edit-age-field-input'), '12');
    await save('age');
    expect(screen.getByText('Enter an age from 13 to 120.')).toBeTruthy();
    expect(profileWrites()).toHaveLength(0);
    await fireEvent.changeText(screen.getByTestId('a-edit-age-field-input'), '34');
    await save('age');
    expect(profileWrites()[0].body).toEqual({ age: 34, expectedRevision: 4 });
    expectSheetClosed('age');
    rowValue('a-row-age', '34');
  });

  test('only digits are accepted while typing', async () => {
    await mountSettings();
    await tap('a-row-age');
    await fireEvent.changeText(screen.getByTestId('a-edit-age-field-input'), '3a4');
    expect(screen.getByTestId('a-edit-age-field-input').props.value).toBe('34');
  });

  test('I’d rather not say clears the age (null), and the row reads Not shared', async () => {
    await mountSettings();
    await tap('a-row-age');
    await tap('a-edit-age-skip');
    expect(profileWrites()[0].body).toEqual({ age: null, expectedRevision: 4 });
    expectSheetClosed('age');
    rowValue('a-row-age', 'Not shared');
    await tap('a-row-age');
    expect(screen.getByTestId('a-edit-age-skip').props.accessibilityState).toMatchObject({ disabled: true });
  });
});

describe('Experience and Goals', () => {
  test('Experience saves the chosen level', async () => {
    await mountSettings();
    await tap('a-row-experience');
    expect(screen.getByTestId('a-edit-experience-save').props.accessibilityState).toMatchObject({ disabled: true });
    await tap('a-edit-experience-regular');
    await save('experience');
    expect(profileWrites()[0].body).toEqual({ trainingBackground: 'regular', expectedRevision: 4 });
    expectSheetClosed('experience');
    rowValue('a-row-experience', 'Regular, most weeks');
  });

  test('a fourth goal is refused with the limit message, nothing is sent, and a swap saves', async () => {
    await mountSettings();
    await tap('a-row-goals');
    expect(screen.getByTestId('a-edit-goals-count').props.children).toBe('1 of 3 picked');
    await tap('a-edit-goals-build-muscle');
    await tap('a-edit-goals-independent');
    expect(screen.getByTestId('a-edit-goals-count').props.children).toBe('3 of 3 picked');
    await tap('a-edit-goals-keep-up-family');
    expect(screen.getByTestId('a-edit-goals-count').props.children).toBe('3 of 3 picked');
    expect(within(screen.getByTestId('a-edit-goals-limit')).getByText('You can pick up to 3. Deselect one first.')).toBeTruthy();
    expect(profileWrites()).toHaveLength(0);
    await tap('a-edit-goals-independent');
    expect(screen.queryByTestId('a-edit-goals-limit')).toBeNull();
    await tap('a-edit-goals-keep-up-family');
    await save('goals');
    expect(profileWrites()).toHaveLength(1);
    expect(profileWrites()[0].body).toEqual({ goals: ['stronger', 'build-muscle', 'keep-up-family'], expectedRevision: 4 });
    expectSheetClosed('goals');
  });

  test('deselecting every goal asks for at least one', async () => {
    await mountSettings();
    await tap('a-row-goals');
    await tap('a-edit-goals-stronger');
    await save('goals');
    expect(screen.getByText('Pick at least one goal.')).toBeTruthy();
    expect(profileWrites()).toHaveLength(0);
  });
});

describe('Equipment', () => {
  const selected = (key: string) => screen.getByTestId(`a-edit-equipment-${key}`).props.accessibilityState?.checked === true;

  test('Body weight only excludes everything else, and picking equipment clears Body weight only', async () => {
    await mountSettings();
    await tap('a-row-equipment');
    expect(selected('dumbbells')).toBe(true);
    await tap('a-edit-equipment-bodyweight');
    expect(selected('bodyweight')).toBe(true);
    expect(selected('dumbbells')).toBe(false);
    await tap('a-edit-equipment-barbell');
    expect(selected('barbell')).toBe(true);
    expect(selected('bodyweight')).toBe(false);
    await tap('a-edit-equipment-bands');
    expect(selected('barbell')).toBe(true);
    expect(selected('bands')).toBe(true);
    await tap('a-edit-equipment-bodyweight');
    expect(selected('bodyweight')).toBe(true);
    expect(selected('barbell')).toBe(false);
    expect(selected('bands')).toBe(false);
  });

  test('saves the selection, and refuses an empty one', async () => {
    await mountSettings();
    await tap('a-row-equipment');
    await tap('a-edit-equipment-dumbbells');
    await save('equipment');
    expect(screen.getByText('Pick at least one, or Body weight only.')).toBeTruthy();
    expect(preferenceWrites()).toHaveLength(0);
    await tap('a-edit-equipment-machines');
    await tap('a-edit-equipment-bands');
    await save('equipment');
    expect(preferenceWrites()[0].body).toEqual({ equipment: ['machines', 'bands'], expectedRevision: 7 });
    expectSheetClosed('equipment');
    rowValue('a-row-equipment', 'Machines, Bands');
  });
});

describe('Weekly schedule', () => {
  const openWeekly = async () => {
    await mountSettings();
    await tap('a-row-schedule');
    expect(screen.getByTestId('a-edit-schedule-day-1')).toBeTruthy();
  };
  const dayOn = (weekday: number) => screen.getByTestId(`a-edit-schedule-day-${weekday}`).props.accessibilityState?.checked === true;

  test('opens with the loaded template; Save waits for a change', async () => {
    await openWeekly();
    expect([1, 2, 3, 4, 5, 6, 7].map(dayOn)).toEqual([true, false, true, false, true, false, false]);
    expect(screen.getByTestId('a-edit-schedule-save').props.accessibilityState).toMatchObject({ disabled: true });
  });

  test('saves the template first and the preferences second, then closes and offers Undo', async () => {
    await openWeekly();
    await tap('a-edit-schedule-day-2');
    await save('schedule');
    const writes = server.calls.filter(call => call.method !== 'GET').map(call => `${call.method} ${call.path}`);
    expect(writes).toEqual(['PUT /v1/schedule/template', 'PATCH /v1/me/preferences']);
    const put = server.writes('PUT', '/v1/schedule/template')[0].body!;
    expect(put.expectedRevision).toBe(3);
    expect(put.template.map((entry: Wire) => entry.weekday)).toEqual([1, 2, 3, 5]);
    expect(preferenceWrites()[0].body).toEqual({ trainingDaysPerWeek: 4, sessionMinutes: 35, expectedRevision: 7 });
    expectSheetClosed('schedule');
    await act(async () => { await new Promise(resolve => setTimeout(resolve, 700)); });
    expect(screen.getByText('Weekly schedule updated')).toBeTruthy();
    expect(screen.getByTestId('toast-action')).toBeTruthy();
    rowValue('a-row-schedule', 'Mon, Tue, Wed, Fri · 35 min');
  });

  test('session length alone saves only the preferences, with no template write', async () => {
    await openWeekly();
    await tap('a-edit-schedule-minutes-45');
    await save('schedule');
    expect(server.writes('PUT', '/v1/schedule/template')).toHaveLength(0);
    expect(preferenceWrites()[0].body).toEqual({ trainingDaysPerWeek: 3, sessionMinutes: 45, expectedRevision: 7 });
    expectSheetClosed('schedule');
  });

  test('no days chosen asks for at least one and sends nothing', async () => {
    await openWeekly();
    for (const weekday of [1, 3, 5]) await tap(`a-edit-schedule-day-${weekday}`);
    await save('schedule');
    expect(screen.getByText('Pick at least one day.')).toBeTruthy();
    expect(server.calls.filter(call => call.method !== 'GET')).toEqual([]);
  });

  test('the days saved but the session length did not: says so, keeps the sheet, and Try again sends only the preferences', async () => {
    await openWeekly();
    server.overrides.set('PATCH /v1/me/preferences', () => problem(422, 'validation_failed'));
    await tap('a-edit-schedule-day-2');
    await save('schedule');
    expect(screen.getByText('Your days are saved. Session length didn’t save.')).toBeTruthy();
    expect(screen.getByTestId('a-edit-schedule-sheet')).toBeTruthy();
    expect(server.writes('PUT', '/v1/schedule/template')).toHaveLength(1);
    expect(preferenceWrites()).toHaveLength(1);
    server.overrides.delete('PATCH /v1/me/preferences');
    await fireEvent.press(screen.getByText('Try again'));
    await flush();
    expect(server.writes('PUT', '/v1/schedule/template')).toHaveLength(1);
    expect(preferenceWrites()).toHaveLength(2);
    expect(preferenceWrites()[1].body).toEqual({ trainingDaysPerWeek: 4, sessionMinutes: 35, expectedRevision: 7 });
    expectSheetClosed('schedule');
  });

  test('a stale preferences revision reloads the latest and says it changed elsewhere', async () => {
    await openWeekly();
    server.state.preferences = { ...server.state.preferences, revision: 8 };
    await tap('a-edit-schedule-minutes-60');
    await save('schedule');
    expect(screen.getByText('This changed on another device. We’ve loaded the latest, so check it and save again.')).toBeTruthy();
    expect(screen.getByTestId('a-edit-schedule-sheet')).toBeTruthy();
    expect(server.calls.filter(call => call.method === 'GET' && call.path === '/v1/me').length).toBeGreaterThan(1);
  });

  test('an unconfirmed preferences result keeps the same retry, and the retry resends the same request', async () => {
    await openWeekly();
    let first = true;
    server.overrides.set('PATCH /v1/me/preferences', call => { if (first) { first = false; throw new Error('offline'); } return respondNormally(call); });
    const respondNormally = (call: Call) => json({ ...server.state.preferences, ...(call.body ?? {}), revision: server.state.preferences.revision + 1 });
    await tap('a-edit-schedule-minutes-45');
    await save('schedule');
    expect(screen.getByText('The result could not be confirmed. Retry this same action without changing it.')).toBeTruthy();
    expect(screen.getByTestId('a-edit-schedule-sheet')).toBeTruthy();
    await fireEvent.press(screen.getByText('Try again'));
    await flush();
    expect(preferenceWrites()).toHaveLength(2);
    expect(preferenceWrites()[1].body).toEqual(preferenceWrites()[0].body);
    expectSheetClosed('schedule');
  });

  test('a template rejected as stale reloads the draft with the week-changed note and writes nothing else', async () => {
    await openWeekly();
    server.state.schedule = { ...server.state.schedule, revision: 4 };
    await tap('a-edit-schedule-day-2');
    await save('schedule');
    expect(screen.getByText('Your week changed. Check the day and try again.')).toBeTruthy();
    expect(screen.getByTestId('a-edit-schedule-sheet')).toBeTruthy();
    expect(preferenceWrites()).toHaveLength(0);
  });

  test('a week that cannot load shows the error with Retry instead of the days, and Retry brings them back', async () => {
    await mountSettings(fresh => { fresh.overrides.set('GET /v1/schedule', () => problem(503, 'unavailable')); });
    await tap('a-row-schedule');
    expect(within(screen.getByTestId('a-edit-schedule-error')).getByText('Couldn’t load your week.')).toBeTruthy();
    expect(screen.queryByTestId('a-edit-schedule-day-1')).toBeNull();
    expect(screen.getByTestId('a-edit-schedule-save').props.accessibilityState).toMatchObject({ disabled: true });
    server.overrides.delete('GET /v1/schedule');
    await tap('a-edit-schedule-error-retry');
    expect(screen.getByTestId('a-edit-schedule-day-1')).toBeTruthy();
    expect(screen.queryByTestId('a-edit-schedule-error')).toBeNull();
  });
});

describe('Coach style', () => {
  test('saves the chosen voice and detail together', async () => {
    await mountSettings();
    await tap('a-row-coach');
    await fireEvent.press(screen.getByText('Explain the why'));
    await flush();
    await fireEvent.press(screen.getByText('Save changes'));
    await flush();
    expect(preferenceWrites()[0].body).toMatchObject({ coachVoice: 'calm', communication: 'detailed', expectedRevision: 7 });
    expect(screen.queryByText('How should your coach talk to you?')).toBeNull();
    rowValue('a-row-coach', 'Explain the why');
  });
});

describe('unknown and stale results on a profile sheet', () => {
  test('a stale revision reloads the sheet’s fields from the latest and says it changed elsewhere', async () => {
    await mountSettings();
    await tap('a-row-name');
    server.state.profile = { ...server.state.profile, name: 'Taylor', revision: 5 };
    await fireEvent.changeText(screen.getByTestId('a-edit-name-field-input'), 'Alex');
    await save('name');
    expect(screen.getByText('This changed on another device. We’ve loaded the latest, so check it and save again.')).toBeTruthy();
    expect(screen.getByTestId('a-edit-name-sheet')).toBeTruthy();
    expect(screen.getByTestId('a-edit-name-field-input').props.value).toBe('Taylor');
  });

  test('an unconfirmed save keeps the sheet and retries the same request', async () => {
    await mountSettings();
    let first = true;
    server.overrides.set('PATCH /v1/me/profile', call => {
      if (first) { first = false; throw new Error('offline'); }
      server.state.profile = { ...server.state.profile, ...call.body, revision: 5 };
      delete server.state.profile.expectedRevision;
      return json(server.state.profile);
    });
    await tap('a-row-name');
    await fireEvent.changeText(screen.getByTestId('a-edit-name-field-input'), 'Alex');
    await save('name');
    // The unconfirmed notice also names the value the account still holds.
    expect(screen.getByText('The result could not be confirmed. Retry this same action without changing it. Your saved name is still “Sam”.')).toBeTruthy();
    expect(screen.getByTestId('a-edit-name-sheet')).toBeTruthy();
    await fireEvent.press(screen.getByText('Try again'));
    await flush();
    expect(profileWrites()).toHaveLength(2);
    expect(profileWrites()[1].body).toEqual(profileWrites()[0].body);
    expectSheetClosed('name');
    rowValue('a-row-name', 'Alex');
  });

  test('a refused save shows the server’s message and keeps the draft', async () => {
    await mountSettings();
    server.overrides.set('PATCH /v1/me/profile', () => problem(422, 'validation_failed'));
    await tap('a-row-name');
    await fireEvent.changeText(screen.getByTestId('a-edit-name-field-input'), 'Alex');
    await save('name');
    expect(screen.getByTestId('a-edit-name-sheet')).toBeTruthy();
    expect(screen.getByTestId('a-edit-name-field-input').props.value).toBe('Alex');
    expect(screen.queryByText('Enter a name.')).toBeNull();
    // The error keeps showing the value the account still holds (Open Mat V3 verification).
    expect(screen.getByText(/Your saved name is still “Sam”\./)).toBeTruthy();
    expect(profileWrites()).toHaveLength(1);
    rowValue('a-row-name', 'Sam');
  });
});
