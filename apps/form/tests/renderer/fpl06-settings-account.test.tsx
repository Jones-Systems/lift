import 'react-native-gesture-handler/jestSetup';
import React from 'react';
import { describe, expect, jest, test } from '@jest/globals';
import { AccessibilityInfo, AppState } from 'react-native';
import { act, fireEvent, render, screen, within } from '@testing-library/react-native';
import type { Account, Preferences, Profile, Schedule, ScheduleTemplateEntry } from '../../src/api/domain';
import { FormResources } from '../../src/api/resources';
import { ApiError, FormTransport, type SessionStorage } from '../../src/api/transport';
import type { SaveResult, SettingsSlotContext } from '../../src/features/contract';
import {
  BodySheet, bodyOutcomeReport, recoverBodyDetails, saveBodyDetails, type BodySaveOutcome,
} from '../../src/features/account/AccountScreens';
import { WeeklyScheduleSheet } from '../../src/features/account/EditSheets';
import { createScheduleController } from '../../src/features/schedule/controller';
import { FoundationProvider } from '../../src/features/shared/foundation';
import { SettingsScreen } from '../../src/settings/SettingsScreen';

// Lane FPL-06: Settings hierarchy, busy unit controls, the Privacy sub-page hand-off, session copy, and the body editor's
// two-phase (units, then measurements) save with distinct partial and unknown outcomes.

// The test renderer has no native tags, so findNodeHandle would return null and focus could never be observed.
jest.mock('react-native/Libraries/ReactNative/RendererProxy', () => ({
  ...jest.requireActual<object>('react-native/Libraries/ReactNative/RendererProxy'),
  findNodeHandle: (ref: unknown) => (ref ? 7 : null),
}));

const flush = async () => { await act(async () => { await new Promise(resolve => setImmediate(resolve)); }); };
const frame = async () => { await act(async () => { await new Promise(resolve => setTimeout(resolve, 20)); }); };
const tap = async (testID: string) => { await fireEvent.press(screen.getByTestId(testID)); await flush(); };
const state = (testID: string) => screen.getByTestId(testID).props.accessibilityState as Record<string, unknown> | undefined;
/** All text at or under a node: its own children when it is a Text, plus every Text inside it. */
const text = (testID: string) => {
  const node = screen.getByTestId(testID);
  const own = typeof node.props.children === 'string' ? [node.props.children] : [];
  return [...own, ...within(node).queryAllByText(/./).map(child => child.props.children)].flat().join(' ');
};
function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>(res => { resolve = res; });
  return { promise, resolve };
}

const profile = (over: Partial<Profile> = {}): Profile => ({ revision: 4, name: 'Sam', age: 40, heightCm: 170, weightKg: 70,
  trainingBackground: 'returning', injuryHistory: '', goals: ['stronger'], ...over });
const preferences = (over: Partial<Preferences> = {}): Preferences => ({ revision: 7, appMode: 'basic', mascot: 'none',
  animationStyle: 'short', loadUnit: 'kg', heightUnit: 'cm', coachVoice: 'direct', communication: 'concise', trainingDaysPerWeek: 3,
  sessionMinutes: 35, equipment: ['dumbbells'], remindersEnabled: false, ...over });
const refused = () => new ApiError(422, 'validation_failed', 'Synthetic refusal');

/* ---------------- body details: units first, then measurements ---------------- */

type Ports = {
  savePreferences: jest.Mock<(changes: Partial<Omit<Preferences, 'revision'>>) => Promise<SaveResult<Preferences>>>;
  saveProfile: jest.Mock<(changes: Partial<Omit<Profile, 'revision'>>) => Promise<SaveResult<Profile>>>;
};
const savedPrefs = (changes: Partial<Preferences>): SaveResult<Preferences> => ({ status: 'saved', value: preferences({ ...changes, revision: 8 }) });
const savedProfile = (changes: Partial<Profile>): SaveResult<Profile> => ({ status: 'saved', value: profile({ ...changes, revision: 5 }) });

function ports(prefs: (changes: Partial<Preferences>) => Promise<SaveResult<Preferences>>,
  prof: (changes: Partial<Profile>) => Promise<SaveResult<Profile>> = async changes => savedProfile(changes)): Ports {
  return { savePreferences: jest.fn(prefs), saveProfile: jest.fn(prof) };
}

describe('saveBodyDetails keeps the unit and measurement outcomes apart', () => {
  const units = { heightUnit: 'ft-in', loadUnit: 'lb' } as const;
  const measurements = { heightCm: 172.7, weightKg: 69.9 };

  test('an unknown unit result is never flattened into a failure: nothing else is sent and the exact retry is kept', async () => {
    const exactRetry = jest.fn(async (): Promise<SaveResult<Preferences>> => savedPrefs(units));
    const p = ports(async () => ({ status: 'unknown', retry: exactRetry }));
    const outcome = await saveBodyDetails(units, measurements, p);
    expect(outcome).toMatchObject({ phase: 'units', status: 'unknown', units, measurements });
    expect(outcome.phase === 'units' && outcome.status === 'unknown' && outcome.retry).toBe(exactRetry);
    expect(p.saveProfile).not.toHaveBeenCalled();
    const recovered = await recoverBodyDetails(outcome, p);
    expect(exactRetry).toHaveBeenCalledTimes(1);
    expect(p.savePreferences).toHaveBeenCalledTimes(1);
    expect(p.saveProfile).toHaveBeenCalledWith(measurements);
    expect(recovered).toEqual({ phase: 'complete', unitsSaved: units });
  });

  test('units saved but measurements unknown: the profile retry is replayed and the units are never resent', async () => {
    const profileRetry = jest.fn(async (): Promise<SaveResult<Profile>> => savedProfile(measurements));
    const p = ports(async changes => savedPrefs(changes), async () => ({ status: 'unknown', retry: profileRetry }));
    const outcome = await saveBodyDetails(units, measurements, p);
    expect(outcome).toMatchObject({ phase: 'measurements', status: 'unknown', unitsSaved: units });
    expect(bodyOutcomeReport(outcome as Exclude<BodySaveOutcome, { phase: 'complete' }>).units)
      .toEqual({ tone: 'success', message: 'Units: saved as feet and pounds' });
    await recoverBodyDetails(outcome, p);
    expect(profileRetry).toHaveBeenCalledTimes(1);
    expect(p.savePreferences).toHaveBeenCalledTimes(1);
    expect(p.saveProfile).toHaveBeenCalledTimes(1);
  });

  test('units saved but measurements refused: Try again resends only the captured measurements', async () => {
    let first = true;
    const p = ports(async changes => savedPrefs(changes), async changes => {
      if (first) { first = false; return { status: 'failed', error: refused() }; }
      return savedProfile(changes);
    });
    const outcome = await saveBodyDetails(units, measurements, p);
    expect(outcome).toMatchObject({ phase: 'measurements', status: 'failed', unitsSaved: units });
    expect(await recoverBodyDetails(outcome, p)).toEqual({ phase: 'complete', unitsSaved: units });
    expect(p.savePreferences).toHaveBeenCalledTimes(1);
    expect(p.saveProfile.mock.calls).toEqual([[measurements], [measurements]]);
  });

  test('a refused or stale unit change sends no measurements; stale has no retry action', async () => {
    const failed = await saveBodyDetails(units, measurements, ports(async () => ({ status: 'failed', error: refused() })));
    expect(failed).toMatchObject({ phase: 'units', status: 'failed' });
    const stale = await saveBodyDetails(units, measurements, ports(async () => ({ status: 'stale', latest: preferences() })));
    expect(stale).toMatchObject({ phase: 'units', status: 'stale' });
    expect(bodyOutcomeReport(stale as Exclude<BodySaveOutcome, { phase: 'complete' }>).notice.action).toBeNull();
    expect(bodyOutcomeReport(failed as Exclude<BodySaveOutcome, { phase: 'complete' }>).measurements.message)
      .toBe('Height and weight: not sent yet');
  });

  test('without a unit change only the measurements are written', async () => {
    const p = ports(async changes => savedPrefs(changes));
    expect(await saveBodyDetails(null, measurements, p)).toEqual({ phase: 'complete', unitsSaved: null });
    expect(p.savePreferences).not.toHaveBeenCalled();
  });
});

function renderBody(p: Ports, over: { onClose?: () => void; onSaved?: () => void } = {}) {
  const onClose = over.onClose ?? jest.fn();
  const onSaved = over.onSaved ?? jest.fn();
  return render(
    <FoundationProvider reduceMotion scopeKey="body">
      <BodySheet visible profile={profile()} preferences={preferences()} onClose={onClose} onSaved={onSaved}
        savePreferences={p.savePreferences} saveProfile={p.saveProfile} />
    </FoundationProvider>,
  );
}

describe('BodySheet partial and unknown saves', () => {
  test('Save waits for a change', async () => {
    const p = ports(async changes => savedPrefs(changes));
    await renderBody(p);
    expect(state('a-edit-body-save')).toMatchObject({ disabled: true });
    await tap('a-edit-body-units-imperial');
    expect(state('a-edit-body-save')).toMatchObject({ disabled: false });
    await tap('a-edit-body-units-metric');
    expect(state('a-edit-body-save')).toMatchObject({ disabled: true });
  });

  test('an unconfirmed unit change says so per phase, holds Save, and Try again replays the exact unit retry', async () => {
    const exactRetry = jest.fn(async (): Promise<SaveResult<Preferences>> => savedPrefs({ heightUnit: 'ft-in', loadUnit: 'lb' }));
    const p = ports(async () => ({ status: 'unknown', retry: exactRetry }));
    const onClose = jest.fn(); const onSaved = jest.fn();
    await renderBody(p, { onClose, onSaved });
    await tap('a-edit-body-units-imperial');
    await tap('a-edit-body-save');
    expect(p.savePreferences.mock.calls).toEqual([[{ heightUnit: 'ft-in', loadUnit: 'lb' }]]);
    expect(p.saveProfile).not.toHaveBeenCalled();
    expect(text('a-edit-body-units-status')).toContain('Units: change to feet and pounds not confirmed');
    expect(text('a-edit-body-measurements-status')).toContain('Height and weight: not sent yet');
    expect(text('a-edit-body-notice')).toContain('We couldn’t confirm your unit change');
    expect(screen.queryByText(/changed on another device/)).toBeNull();
    // While the unit change is unconfirmed, a new Save cannot send a second, different write.
    expect(state('a-edit-body-save')).toMatchObject({ disabled: true });
    await tap('a-edit-body-retry');
    expect(exactRetry).toHaveBeenCalledTimes(1);
    expect(p.savePreferences).toHaveBeenCalledTimes(1);
    expect(p.saveProfile.mock.calls).toEqual([[{ heightCm: 170, weightKg: 70 }]]);
    expect(onSaved).toHaveBeenCalledTimes(1);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  test('units saved, measurements unknown: the units line confirms the save and Try again replays only the profile retry', async () => {
    const profileRetry = jest.fn(async (): Promise<SaveResult<Profile>> => savedProfile({}));
    const p = ports(async changes => savedPrefs(changes), async () => ({ status: 'unknown', retry: profileRetry }));
    const onClose = jest.fn();
    await renderBody(p, { onClose });
    await tap('a-edit-body-units-imperial');
    await tap('a-edit-body-save');
    expect(text('a-edit-body-units-status')).toContain('Units: saved as feet and pounds');
    expect(text('a-edit-body-measurements-status')).toContain('Height and weight: not confirmed');
    expect(text('a-edit-body-notice')).toContain('Your units are saved. We couldn’t confirm your height and weight.');
    await tap('a-edit-body-retry');
    expect(profileRetry).toHaveBeenCalledTimes(1);
    expect(p.savePreferences).toHaveBeenCalledTimes(1);
    expect(p.saveProfile).toHaveBeenCalledTimes(1);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  test('units saved, measurements refused: the sheet stays, says what saved, and a new Save never resends the units', async () => {
    let first = true;
    const p = ports(async changes => savedPrefs(changes), async changes => {
      if (first) { first = false; return { status: 'failed', error: refused() }; }
      return savedProfile(changes);
    });
    const onClose = jest.fn();
    await renderBody(p, { onClose });
    await tap('a-edit-body-units-imperial');
    await tap('a-edit-body-save');
    expect(text('a-edit-body-units-status')).toContain('Units: saved as feet and pounds');
    expect(text('a-edit-body-measurements-status')).toContain('Height and weight: didn’t save');
    expect(onClose).not.toHaveBeenCalled();
    await tap('a-edit-body-retry');
    expect(p.savePreferences).toHaveBeenCalledTimes(1);
    expect(p.saveProfile).toHaveBeenCalledTimes(2);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  test('a unit change rejected as stale reloads the units and sends no measurements', async () => {
    const p = ports(async () => ({ status: 'stale', latest: preferences({ revision: 9 }) }));
    await renderBody(p);
    await tap('a-edit-body-units-imperial');
    await tap('a-edit-body-save');
    expect(p.saveProfile).not.toHaveBeenCalled();
    expect(text('a-edit-body-units-status')).toContain('Units: changed on another device');
    expect(screen.queryByTestId('a-edit-body-retry')).toBeNull();
    expect(screen.getByTestId('a-edit-body-units-metric').props.accessibilityState).toMatchObject({ checked: true });
  });
});

/* ---------------- Settings screen ---------------- */

function settingsContext(over: Partial<SettingsSlotContext> = {}) {
  const storage: SessionStorage = { async load() { return null; }, async save() {}, async clear() {} };
  const resources = new FormResources(new FormTransport('https://form.renderer.invalid', storage, async () => {
    throw new Error('Settings renderer tests send no network requests');
  }));
  const account: Account = { accountId: 'sam', appAccountToken: 'synthetic-sam', profile: profile(), preferences: preferences(),
    onboarding: { revision: 1, step: 'review', answers: {}, preferences: {}, status: 'completed', completedAt: null } };
  const ctx: SettingsSlotContext = {
    account, appMode: 'basic', resources, capabilities: null, entitlements: null,
    settings: { accountId: 'sam', identity: { displayName: 'Sam', displayNameSource: 'formProfile', email: 'sam@example.invalid',
      emailVerified: true, phoneNumber: null, signInMethods: ['emailPassword'] },
    capabilities: {
      signOut: { supported: true, method: 'POST', path: '/x', scope: 'currentFormSession', authentication: 'currentFormSession', requestBody: 'emptyObject' },
      revokeSession: { supported: true, method: 'POST', path: '/x', scope: 'selectedOwnFormSession', authentication: 'currentFormSession', requestBody: 'emptyObject' },
      revokeOtherSessions: { supported: true, method: 'POST', path: '/x', scope: 'otherFormSessions', authentication: 'currentFormSession', requestBody: 'emptyObject' },
      revokeAllSessions: { supported: true, method: 'POST', path: '/x', scope: 'allFormSessions', authentication: 'currentFormSession', requestBody: 'emptyObject' },
      accountDeletion: { supported: false, status: 'unavailable', reason: 'retentionCleanupNotImplemented' },
    },
    policies: {
      sessions: { providerLogout: 'notClaimed', billingCancellation: 'notIncluded', deviceDataErasure: 'notIncluded' },
      reminders: { preferenceField: 'remindersEnabled', preferencePath: '/v1/me/preferences', effect: 'preferenceOnly',
        osPermission: 'unverified', scheduling: 'unverified', delivery: 'unverified' },
      privacy: { status: 'pendingIntegration', contractOwner: 'rootBodyContract', bodyRetention: 'unavailable', accountDataDeletion: 'unavailable' },
    } },
    savePreferences: jest.fn(async (changes: Partial<Omit<Preferences, 'revision'>>) => savedPrefs(changes)),
    saveProfile: jest.fn(async (changes: Partial<Omit<Profile, 'revision'>>) => savedProfile(changes)),
    signOut: jest.fn(async (): Promise<SaveResult<null>> => ({ status: 'saved', value: null })),
    sessionAction: jest.fn(async (): Promise<SaveResult<null>> => ({ status: 'saved', value: null })),
    openAccess: jest.fn(), openPlans: jest.fn(), openAccount: jest.fn(), close: jest.fn(), reload: jest.fn(async () => {}),
    ...over,
  };
  return ctx;
}

async function mountSettings(ctx: SettingsSlotContext, reduceMotion = true) {
  jest.spyOn(AppState, 'addEventListener').mockImplementation(() => ({ remove() {} }) as ReturnType<typeof AppState.addEventListener>);
  const focus = jest.spyOn(AccessibilityInfo, 'setAccessibilityFocus').mockImplementation(() => undefined);
  // The spy can outlive restoreAllMocks between tests; each test counts only its own focus moves.
  focus.mockClear();
  const view = await render(<FoundationProvider reduceMotion={reduceMotion} scopeKey="settings"><SettingsScreen {...ctx} /></FoundationProvider>);
  await flush();
  return { view, focus };
}

describe('Settings hierarchy', () => {
  test('rows are grouped into scannable sections in a stable reading order', async () => {
    await mountSettings(settingsContext());
    const order = ['a-mode-group', 'a-group-profile', 'a-group-schedule', 'a-group-units', 'a-group-privacy', 'a-group-access'];
    for (const id of order) expect(screen.getByTestId(id)).toBeTruthy();
    const headings = screen.getAllByRole('header').map(node => node.props.children);
    const sections = ['App experience', 'Profile & training', 'Schedule & reminders', 'Preferences & units', 'Privacy & security', 'Access & sessions'];
    expect(headings.filter(heading => sections.includes(heading))).toEqual(sections);
    expect(within(screen.getByTestId('a-group-profile')).getByTestId('a-row-name')).toBeTruthy();
    expect(within(screen.getByTestId('a-group-schedule')).getByTestId('a-reminders')).toBeTruthy();
    expect(within(screen.getByTestId('a-group-units')).getByTestId('a-unit-load')).toBeTruthy();
    expect(within(screen.getByTestId('a-group-privacy')).getByTestId('a-row-privacy')).toBeTruthy();
    expect(within(screen.getByTestId('a-group-access')).getByTestId('a-sign-out')).toBeTruthy();
  });

  test('the Reminders row previews its saved value with an honest status line', async () => {
    await mountSettings(settingsContext());
    expect(text('a-reminders')).toContain('Off');
    expect(text('a-reminders')).toContain('Saved as an account preference');
    expect(text('a-reminders-footnote')).toContain('delivery are not verified');
  });
});

describe('busy unit controls look and report busy', () => {
  test('while a unit write is in flight every segment is disabled, the saving one is busy with progress, and taps send nothing', async () => {
    const write = deferred<SaveResult<Preferences>>();
    const savePreferences = jest.fn((_changes: Partial<Omit<Preferences, 'revision'>>) => write.promise);
    await mountSettings(settingsContext({ savePreferences }));
    expect(state('a-unit-load')).toMatchObject({ disabled: false, busy: false });
    await tap('a-unit-load-lb');
    expect(savePreferences.mock.calls).toEqual([[{ loadUnit: 'lb' }]]);
    expect(state('a-unit-load')).toMatchObject({ disabled: true, busy: true });
    expect(state('a-unit-load-kg')).toMatchObject({ checked: true, disabled: true, busy: true });
    expect(state('a-unit-load-lb')).toMatchObject({ checked: false, disabled: true, busy: true });
    expect(state('a-unit-height')).toMatchObject({ disabled: true, busy: false });
    expect(state('a-unit-height-ft-in')).toMatchObject({ disabled: true, busy: false });
    expect(screen.getByTestId('a-unit-load-saving').props.accessibilityLabel).toBe('Saving weight unit');
    expect(screen.queryByTestId('a-unit-height-saving')).toBeNull();
    await tap('a-unit-height-ft-in');
    await tap('a-unit-load-kg');
    expect(savePreferences).toHaveBeenCalledTimes(1);
    write.resolve(savedPrefs({ loadUnit: 'lb' }));
    await flush();
    expect(state('a-unit-load')).toMatchObject({ disabled: false, busy: false });
    expect(state('a-unit-load-lb')).toMatchObject({ checked: true, disabled: false });
    expect(screen.queryByTestId('a-unit-load-saving')).toBeNull();
  });

  test('an unconfirmed unit write keeps the controls held and offers the exact retry', async () => {
    const exactRetry = jest.fn(async (): Promise<SaveResult<Preferences>> => savedPrefs({ heightUnit: 'ft-in' }));
    const savePreferences = jest.fn(async (): Promise<SaveResult<Preferences>> => ({ status: 'unknown', retry: exactRetry }));
    await mountSettings(settingsContext({ savePreferences }));
    await tap('a-unit-height-ft-in');
    expect(state('a-unit-height')).toMatchObject({ disabled: true, busy: false });
    expect(text('a-unit-notice')).toContain('We couldn\'t confirm the change.');
    await tap('a-unit-retry');
    expect(exactRetry).toHaveBeenCalledTimes(1);
    expect(savePreferences).toHaveBeenCalledTimes(1);
    expect(state('a-unit-height-ft-in')).toMatchObject({ checked: true, disabled: false });
  });

  test('choosing the unit already shown sends no write', async () => {
    const ctx = settingsContext();
    await mountSettings(ctx);
    await tap('a-unit-load-kg');
    await tap('a-unit-height-cm');
    expect(ctx.savePreferences).not.toHaveBeenCalled();
  });
});

describe('Privacy & data sub-page', () => {
  test.each([true, false])('entering moves focus to the sub-page title and Back returns focus to the Privacy row (Reduce Motion %s)', async reduceMotion => {
    const { focus } = await mountSettings(settingsContext(), reduceMotion);
    await frame();
    expect(focus).not.toHaveBeenCalled();
    await tap('a-row-privacy');
    expect(screen.getByTestId('screen-settings-privacy')).toBeTruthy();
    expect(screen.queryByTestId('screen-settings')).toBeNull();
    await frame();
    expect(focus).toHaveBeenCalledTimes(1);
    await tap('a-back');
    expect(screen.getByTestId('screen-settings')).toBeTruthy();
    expect(screen.queryByTestId('screen-settings-privacy')).toBeNull();
    await frame();
    expect(focus).toHaveBeenCalledTimes(2);
    expect(screen.getByTestId('a-row-privacy')).toBeTruthy();
  });
});

describe('session confirmations', () => {
  test('each command names the devices it affects, and Cancel is held while the command is in flight', async () => {
    const pending = deferred<SaveResult<null>>();
    const sessionAction = jest.fn(() => pending.promise);
    await mountSettings(settingsContext({ sessionAction }));
    await tap('a-revoke-others');
    expect(screen.getByText('Sign out of your other devices?')).toBeTruthy();
    expect(text('a-signout-detail')).toContain('You’ll stay signed in here.');
    await tap('a-signout-confirm');
    expect(sessionAction).toHaveBeenCalledWith('revokeOtherSessions');
    expect(state('a-signout-cancel')).toMatchObject({ disabled: true });
    expect(state('a-signout-confirm')).toMatchObject({ busy: true });
    pending.resolve({ status: 'saved', value: null });
    await flush();
    expect(text('a-revoke-others-done')).toContain('Signed out of your other devices.');
  });

  test('an unconfirmed revocation keeps the sheet open with the retained retry', async () => {
    const exactRetry = jest.fn(async (): Promise<SaveResult<null>> => ({ status: 'saved', value: null }));
    const sessionAction = jest.fn(async (): Promise<SaveResult<null>> => ({ status: 'unknown', retry: exactRetry }));
    await mountSettings(settingsContext({ sessionAction }));
    await tap('a-revoke-all');
    expect(screen.getByText('Sign out of Form everywhere?')).toBeTruthy();
    await tap('a-signout-confirm');
    expect(text('a-signout-notice')).toContain('You may still be signed in on some devices.');
    await tap('a-signout-retry');
    expect(exactRetry).toHaveBeenCalledTimes(1);
    expect(sessionAction).toHaveBeenCalledTimes(1);
  });
});

/* ---------------- weekly schedule: an unconfirmed template keeps its retry ---------------- */

describe('WeeklyScheduleSheet', () => {
  test('a template that stays unconfirmed keeps the same held retry until it is confirmed, then saves the preferences', async () => {
    const template: ScheduleTemplateEntry[] = [{ weekday: 1, planId: 'pa' }, { weekday: 3, planId: 'pa' }, { weekday: 5, planId: 'pa' }];
    const week: Schedule = { revision: 3, derived: false, zone: 'America/New_York', today: '2026-12-09', template, changes: [], days: [] };
    const writes: unknown[][] = [];
    let unconfirmed = 2;
    const resources = {
      schedule: async () => JSON.parse(JSON.stringify(week)) as Schedule,
      saveScheduleTemplate: async (current: unknown, next: ScheduleTemplateEntry[]) => {
        writes.push([current, next]);
        if (unconfirmed-- > 0) throw new ApiError(0, 'network_unavailable', 'Synthetic lost acknowledgement', true);
        return { revision: 4, zone: week.zone, template: next };
      },
      changeSchedule: async () => { throw new Error('unused'); },
      undoScheduleChange: async () => { throw new Error('unused'); },
    };
    const schedule = createScheduleController({ resources: resources as never, isCurrent: () => true, onUnauthenticated: () => undefined,
      newKey: () => 'key-1', zone: () => week.zone, today: () => '2026-12-09' });
    await schedule.refresh();
    const savePreferences = jest.fn(async (changes: Partial<Omit<Preferences, 'revision'>>) => savedPrefs(changes));
    const onClose = jest.fn();
    await render(
      <FoundationProvider reduceMotion scopeKey="weekly">
        <WeeklyScheduleSheet visible preferences={preferences()} plans={[{ id: 'pa', revision: 1, archived: false, createdAt: '2026-12-01T00:00:00.000Z',
          updatedAt: '2026-12-01T00:00:00.000Z', name: 'Full body A', minutes: 40, items: [] }]}
        schedule={schedule} savePreferences={savePreferences} onClose={onClose} onAcknowledged={jest.fn()} />
      </FoundationProvider>,
    );
    await flush();
    await tap('a-edit-schedule-day-2');
    await tap('a-edit-schedule-save');
    expect(text('a-edit-schedule-notice')).toContain('We couldn’t confirm your schedule.');
    await tap('a-edit-schedule-retry');
    // Still unconfirmed: the notice keeps a retry (previously it lost it), and nothing else was written.
    expect(text('a-edit-schedule-notice')).toContain('We couldn’t confirm your schedule.');
    expect(savePreferences).not.toHaveBeenCalled();
    await tap('a-edit-schedule-retry');
    expect(writes).toHaveLength(3);
    expect(writes[1]).toEqual(writes[0]);
    expect(writes[2]).toEqual(writes[0]);
    expect(savePreferences.mock.calls).toEqual([[{ trainingDaysPerWeek: 4, sessionMinutes: 35 }]]);
    expect(onClose).toHaveBeenCalledTimes(1);
    schedule.dispose();
  });
});
